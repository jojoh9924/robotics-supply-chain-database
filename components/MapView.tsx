import { useEffect, useMemo, useRef, useState } from 'react'
import { geoPath, geoGraticule } from 'd3-geo'
import { select } from 'd3-selection'
import { zoom, zoomIdentity } from 'd3-zoom'
import { feature } from 'topojson-client'
import type { Topology, GeometryCollection } from 'topojson-specification'
import atlas from 'world-atlas/countries-50m.json'
import {
  Crosshair,
  Globe2,
  Minus,
  Plus,
  Scan,
  X,
  ExternalLink,
} from 'lucide-react'
import { FilterBar } from './Directory'
import { Avatar, useApp } from './shared'
import { Button } from './ui/button'
import { clear, type Result } from '@/lib/research'
import { country, unique, type Headquarters } from '@/lib/schema'
import {
  centerOn,
  mapScale,
  maxScale,
  pinDiameter,
  projection,
  revenueMillions,
  streetScale,
} from '@/lib/map'
import { StreetTiles } from './StreetTiles'
import './map.css'

const topology = atlas as unknown as Topology<{
  countries: GeometryCollection<{ name: string }>
}>
const countries = feature(topology, topology.objects.countries)
const draw = geoPath(projection)
const land = countries.features
  .filter((f) => f.properties.name !== 'Antarctica')
  .map((f) => ({
    name: country(f.properties.name),
    path: draw(f) || '',
  }))
const grid = draw(geoGraticule().step([30, 20])())!
const labels: [string, number, number][] = [
  ['NORTH AMERICA', -106, 58],
  ['SOUTH AMERICA', -60, -13],
  ['EUROPE', 16, 63],
  ['AFRICA', 17, 10],
  ['ASIA', 89, 51],
  ['AUSTRALIA', 134, -24],
]
const precision = {
  city: 'City estimate',
  street: 'Street',
  building: 'Building',
  coordinates: 'Sheet coordinates',
}
const revenueExamples = [null, 10, 1000, 100000]
function revenueLabel(millions: number | null) {
  if (millions === null) return 'N/A'
  const billions = millions >= 1000
  const value = billions ? millions / 1000 : millions
  return (
    '$' +
    value.toLocaleString('en-US', { maximumFractionDigits: 2 }) +
    (billions ? 'B' : 'M')
  )
}
function annualRevenue(millions: number | null) {
  return (
    'Annual revenue · ' +
    (millions === null
      ? 'N/A'
      : '$' + millions.toLocaleString('en-US') + ' million')
  )
}
function pinSize(millions: number | null) {
  const size = 'calc(' + pinDiameter(millions) + 'px * var(--pin-scale))'
  return { width: size, height: size }
}
type Point = {
  row: Result
  location: Headquarters
  x: number
  y: number
  revenue: number | null
}
type Cluster = { x: number; y: number; items: Point[] }
function clusters(points: Point[], scale: number) {
  const groups: Cluster[] = []
  // Merging shifts the center. Recheck nearby groups so count badges never overlap.
  for (const point of points) {
    const group: Cluster = { x: point.x, y: point.y, items: [point] }
    let i = 0
    while (i < groups.length) {
      const other = groups[i]
      if (Math.hypot(other.x - group.x, other.y - group.y) * scale >= 40) {
        i++
        continue
      }
      const weight =
        other.items.length / (other.items.length + group.items.length)
      group.x += (other.x - group.x) * weight
      group.y += (other.y - group.y) * weight
      group.items.push(...other.items)
      groups.splice(i, 1)
      i = 0
    }
    groups.push(group)
  }
  return groups
}

function describe(items: Point[]) {
  const { row, location, revenue } = items[0]
  if (items.length === 1)
    return [
      row.name,
      annualRevenue(revenue),
      row.record.v.address || row.hq,
    ].join(' · ')
  const cities = unique(items.map((p) => p.location.city))
  const countries = unique(items.map((p) => p.row.hq))
  return (
    items.length +
    ' companies · ' +
    (cities.length === 1 ? location.city + ', ' + row.hq : countries.join(', '))
  )
}

export default function MapView() {
  const { db, s } = useApp()
  const rows = useMemo(
    () => db.results(s).sort((a, b) => a.name.localeCompare(b.name)),
    [db, s],
  )
  return (
    <>
      <FilterBar total={rows.length} showColumns={false} />
      <HeadquartersMap
        key={rows
          .map(({ id, record: { location } }) =>
            [id, location?.lat, location?.lng].join(','),
          )
          .join('|')}
        rows={rows}
      />
    </>
  )
}

function HeadquartersMap({ rows }: { rows: Result[] }) {
  const { s, set } = useApp()
  const groupPins = s.cluster === '1'
  const canvas = useRef<HTMLDivElement>(null)
  const [size, resize] = useState({ w: 0, h: 0 })
  const [transform, move] = useState(zoomIdentity)
  const [selection, choose] = useState<string[]>([])
  const [hover, highlight] = useState('')
  const points = useMemo(
    () =>
      rows
        .flatMap((row) => {
          const location = row.record.location
          if (!location) return []
          const [x, y] = projection([location.lng, location.lat])!
          return [
            {
              row,
              location,
              x,
              y,
              revenue: revenueMillions(row.record.v.revenue),
            },
          ]
        })
        // Draw smaller pins last so large neighbors do not cover them.
        .sort((a, b) => (b.revenue ?? -1) - (a.revenue ?? -1)),
    [rows],
  )
  const { w, h } = size
  const base = Math.min(w / 1000, h / 555) || 1
  const detailed = transform.k >= mapScale(6)
  const home = useMemo(() => centerOn(500, 427, w, h, base), [w, h, base])
  const behavior = useMemo(
    () =>
      zoom<HTMLDivElement, unknown>()
        .scaleExtent([base, maxScale])
        .translateExtent([
          [0, 0],
          [1000, 1000],
        ])
        .filter(
          (e) =>
            !e.button && (e.type === 'wheel' || !e.target.closest('button,a')),
        )
        .on('zoom', (e) => move(e.transform)),
    [base],
  )
  useEffect(() => {
    const node = canvas.current!
    const observer = new ResizeObserver(([entry]) =>
      resize({ w: entry.contentRect.width, h: entry.contentRect.height }),
    )
    observer.observe(node)
    return () => observer.disconnect()
  }, [])
  useEffect(() => {
    const node = select(canvas.current!)
    node.call(behavior).call(behavior.transform, home)
    return () => {
      node.on('.zoom', null)
    }
  }, [behavior, home])
  const groups = useMemo(
    () =>
      groupPins && transform.k < streetScale
        ? clusters(points, transform.k)
        : points.map((p) => ({ x: p.x, y: p.y, items: [p] })),
    [points, transform.k, groupPins],
  )
  const listed = selection.length
    ? rows.filter((r) => selection.includes(r.id))
    : rows
  const cityCount = points.filter((p) => p.location.precision === 'city').length
  const coordinateCount = points.filter(
    (p) => p.location.precision === 'coordinates',
  ).length
  const addressCount = points.length - coordinateCount - cityCount
  const countries = unique(points.map((p) => p.row.hq))
  const unmapped = rows.filter((c) => !c.record.location)
  function reset() {
    choose([])
    select(canvas.current!).call(behavior.transform, home)
  }
  function focus(items: Point[]) {
    choose(items.map((p) => p.row.id))
    const xs = items.map((p) => p.x),
      ys = items.map((p) => p.y)
    const width = Math.max(...xs) - Math.min(...xs),
      height = Math.max(...ys) - Math.min(...ys)
    const cityOnly = items.every((p) => p.location.precision === 'city')
    const limit = cityOnly ? mapScale(12) : streetScale
    const scale = Math.max(
      base,
      Math.min((w * 0.64) / width, (h * 0.64) / height, limit),
    )
    const t = centerOn(
      Math.min(...xs) + width / 2,
      Math.min(...ys) + height / 2,
      w,
      h,
      scale,
    )
    select(canvas.current!).call(behavior.transform, t)
  }
  const open = (id: string) => set({ company: id }, true)
  const changeZoom = (factor: number) =>
    select(canvas.current!).call(behavior.scaleBy, factor)
  return (
    <section className="panel mapPanel">
      <header className="mapHeading">
        <Globe2 size={19} />
        <h2>Company headquarters</h2>
        <label className="pinGrouping">
          <input
            type="checkbox"
            checked={groupPins}
            onChange={() => set({ cluster: groupPins ? '' : '1' })}
          />
          Group nearby pins
        </label>
        <span>
          {points.length} mapped · {countries.length}{' '}
          {countries.length === 1 ? 'country' : 'countries'}
        </span>
        {unmapped.length > 0 && (
          <button
            className="link"
            onClick={() => choose(unmapped.map((c) => c.id))}
          >
            {unmapped.length} unmapped
          </button>
        )}
      </header>
      <div className="mapContent">
        <div className="mapStage">
          <div
            className="worldMap"
            ref={canvas}
            role="region"
            aria-label="Interactive world map of headquarters"
          >
            {w > 0 && (
              <>
                {detailed && <StreetTiles view={transform} w={w} h={h} />}
                {transform.k < mapScale(10) && (
                  <svg width={w} height={h} aria-hidden="true">
                    <g transform={transform.toString()}>
                      <path
                        d={grid}
                        fill="none"
                        stroke="#cddfeb"
                        strokeWidth={0.6 / transform.k}
                      />
                      {land.map((d) => (
                        <path
                          key={d.name}
                          d={d.path}
                          fill={
                            countries.includes(d.name) ? '#d0e1f3' : '#f9fbfd'
                          }
                          stroke="#a9bfd1"
                          strokeWidth={0.7 / transform.k}
                        />
                      ))}
                    </g>
                    {transform.k <= base * 2 &&
                      w > 550 &&
                      labels.map(([name, lng, lat]) => {
                        const [x, y] = transform.apply(projection([lng, lat])!)
                        return (
                          <text
                            className="regionLabel"
                            key={name}
                            x={x}
                            y={y}
                            textAnchor="middle"
                          >
                            {name}
                          </text>
                        )
                      })}
                  </svg>
                )}
                {groups.map(({ x, y, items }) => {
                  const [left, top] = transform.apply([x, y])
                  const { row, location, revenue } = items[0]
                  const single = items.length === 1
                  const label = describe(items)
                  const selected = items.some((p) =>
                    selection.includes(p.row.id),
                  )
                  const hot = items.some((p) => hover === p.row.id)
                  if (left < 0 || top < 0 || left > w || top > h) return null
                  return (
                    <button
                      key={row.id}
                      type="button"
                      style={{ left, top, ...(single && pinSize(revenue)) }}
                      title={label}
                      aria-label={label}
                      data-count={items.length}
                      data-company={single ? row.id : undefined}
                      data-precision={single ? location.precision : undefined}
                      className={[
                        'hqPin',
                        single ? 'single' : 'cluster',
                        single && location.precision === 'city'
                          ? 'estimate'
                          : '',
                        !detailed && single && !groupPins ? 'compact' : '',
                        selected ? 'selected' : '',
                        hot ? 'hot' : '',
                      ].join(' ')}
                      onClick={() =>
                        single && selected && selection.length === 1
                          ? open(row.id)
                          : focus(items)
                      }
                    >
                      {single ? null : items.length}
                      {single && (
                        <span
                          className={
                            hot || (selected && selection.length === 1)
                              ? 'showLabel'
                              : ''
                          }
                        >
                          {row.name} · {revenueLabel(revenue)}
                        </span>
                      )}
                    </button>
                  )
                })}
              </>
            )}
          </div>
          <div className="mapControls">
            <Button
              size="icon"
              title="Zoom in"
              aria-label="Zoom in"
              onClick={() => changeZoom(2)}
            >
              <Plus />
            </Button>
            <Button
              size="icon"
              title="Zoom out"
              aria-label="Zoom out"
              onClick={() => changeZoom(0.5)}
            >
              <Minus />
            </Button>
            <Button
              size="icon"
              title="Reset world view"
              aria-label="Reset world view"
              onClick={reset}
            >
              <Scan />
            </Button>
          </div>
          {!points.length && (
            <div className="mapEmpty">
              {rows.length
                ? 'No matching headquarters could be located.'
                : 'No companies match.'}{' '}
              <button className="link" onClick={() => set(clear)}>
                Clear filters
              </button>
            </div>
          )}
          <div className="mapAttribution">
            Natural Earth ·{' '}
            <a
              href="https://www.geonames.org/"
              target="_blank"
              rel="noreferrer"
            >
              GeoNames
            </a>{' '}
            ·{' '}
            <a
              href="https://www.openstreetmap.org/copyright"
              rel="noreferrer"
              target="_blank"
            >
              © OpenStreetMap contributors
            </a>
          </div>
        </div>
        <aside className="hqList">
          <div className="hqHeading">
            <b>{selection.length ? 'Selected companies' : 'All companies'}</b>
            <span>{listed.length}</span>
            {selection.length > 0 && (
              <button className="link" onClick={reset}>
                <X size={13} />
                Clear
              </button>
            )}
          </div>
          <div className="hqRows" key={selection.join('|')}>
            {listed.map((row) => {
              const p = points.find((p) => p.row.id === row.id)
              const loc = p?.location
              return (
                <div
                  className="hqRow"
                  key={row.id}
                  onMouseEnter={() => highlight(row.id)}
                  onMouseLeave={() => highlight('')}
                >
                  <button
                    onClick={() => open(row.id)}
                    className="hqCompany"
                    title={row.record.v.address}
                  >
                    <Avatar name={row.name} />
                    <span>
                      <b>{row.name}</b>
                      <small>
                        {[loc?.city, row.hq].filter(Boolean).join(', ') ||
                          'Unknown location'}
                      </small>
                    </span>
                  </button>
                  {p && (
                    <button
                      aria-label={'Locate ' + row.name}
                      title="Zoom to headquarters"
                      className="locate"
                      onClick={() => focus([p])}
                    >
                      <Crosshair size={16} />
                    </button>
                  )}
                  {(selection.length > 0 || rows.length === 1 || !p) && (
                    <div className="hqAddress">
                      <div className="hqRevenue">
                        {annualRevenue(
                          p ? p.revenue : revenueMillions(row.record.v.revenue),
                        )}
                      </div>
                      {row.record.v.address || 'No headquarters address'}
                      {loc?.precision === 'coordinates' && (
                        <div className="hqCoords">
                          {loc.lat}, {loc.lng}
                        </div>
                      )}
                      <div>
                        {loc ? (
                          <a
                            href={
                              'https://www.openstreetmap.org/?mlat=' +
                              loc.lat +
                              '&mlon=' +
                              loc.lng +
                              '#map=' +
                              (loc.precision === 'city' ? 11 : 17) +
                              '/' +
                              loc.lat +
                              '/' +
                              loc.lng
                            }
                            target="_blank"
                            rel="noreferrer"
                          >
                            {loc.precision === 'coordinates'
                              ? 'Open street map'
                              : precision[loc.precision]}{' '}
                            <ExternalLink size={11} />
                          </a>
                        ) : (
                          'Unmapped'
                        )}
                      </div>
                    </div>
                  )}
                </div>
              )
            })}
            {!listed.length && <p className="empty">No companies match</p>}
          </div>
        </aside>
      </div>
      <div className="mapLegend">
        <div className="revenueLegend">
          <b>Annual revenue (USD)</b>
          {revenueExamples.map((amount) => (
            <span key={amount ?? 'na'}>
              <i className="exampleStreet" style={pinSize(amount)} />
              {revenueLabel(amount)}
            </span>
          ))}
        </div>
        {groupPins && (
          <span>
            <i className="exampleCluster">3</i> Nearby companies
          </span>
        )}
        {coordinateCount > 0 && (
          <span>
            <i className="exampleStreet" />
            {coordinateCount} {coordinateCount === 1 ? 'pin' : 'pins'} from
            sheet coordinates
          </span>
        )}
        {cityCount > 0 && (
          <span>
            <i className="exampleCity" />
            {cityCount} {cityCount === 1 ? 'city estimate' : 'city estimates'}
          </span>
        )}
        {addressCount > 0 && (
          <span>
            <i className="exampleStreet" />
            {addressCount} {addressCount === 1 ? 'address pin' : 'address pins'}
          </span>
        )}
        <small>
          Select a pin or use the crosshair beside a company to zoom to its
          headquarters.
        </small>
      </div>
    </section>
  )
}
