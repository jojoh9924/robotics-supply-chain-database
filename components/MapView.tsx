import { useEffect, useMemo, useRef, useState } from 'react'
import { geoMercator, geoPath, geoGraticule } from 'd3-geo'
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
import './map.css'

const topology = atlas as unknown as Topology<{
  countries: GeometryCollection<{ name: string }>
}>
const countries = feature(topology, topology.objects.countries)
const projection = geoMercator()
  .scale(1000 / (2 * Math.PI))
  .translate([500, 500])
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
type Point = { row: Result; location: Headquarters; x: number; y: number }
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
  const { row, location } = items[0]
  if (items.length === 1)
    return row.name + ' · ' + (row.record.v.address || row.hq)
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
      <HeadquartersMap key={rows.map((c) => c.id).join('|')} rows={rows} />
    </>
  )
}

function HeadquartersMap({ rows }: { rows: Result[] }) {
  const { set } = useApp()
  const canvas = useRef<HTMLDivElement>(null)
  const [size, resize] = useState({ w: 0, h: 0 })
  const [transform, move] = useState(zoomIdentity)
  const [selection, choose] = useState<string[]>([])
  const [hover, highlight] = useState('')
  const points = useMemo(
    () =>
      rows.flatMap((row) => {
        const location = row.record.location
        if (!location) return []
        const [x, y] = projection([location.lng, location.lat])!
        return [{ row, location, x, y }]
      }),
    [rows],
  )
  const { w, h } = size
  const base = Math.min(w / 1000, h / 555) || 1
  const home = useMemo(
    () =>
      zoomIdentity
        .translate(w / 2, h / 2)
        .scale(base)
        .translate(-500, -427),
    [w, h, base],
  )
  const behavior = useMemo(
    () =>
      zoom<HTMLDivElement, unknown>()
        .scaleExtent([base, base * 4096])
        .translateExtent([
          [0, 0],
          [1000, 1000],
        ])
        .filter((e) => !e.button && !e.target.closest('button,a'))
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
    () => clusters(points, transform.k),
    [points, transform.k],
  )
  const listed = selection.length
    ? rows.filter((r) => selection.includes(r.id))
    : rows
  const cityCount = points.filter((p) => p.location.precision === 'city').length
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
    const limit = cityOnly ? (width || height ? 128 : 32) : 2048
    const scale = Math.max(
      base,
      Math.min((w * 0.64) / width, (h * 0.64) / height, base * limit),
    )
    const t = zoomIdentity
      .translate(w / 2, h / 2)
      .scale(scale)
      .translate(-Math.min(...xs) - width / 2, -Math.min(...ys) - height / 2)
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
                {groups.map(({ x, y, items }) => {
                  const [left, top] = transform.apply([x, y])
                  const { row, location } = items[0]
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
                      style={{ left, top }}
                      title={label}
                      aria-label={label}
                      data-count={items.length}
                      className={[
                        'hqPin',
                        single ? 'single' : 'cluster',
                        single && location.precision === 'city'
                          ? 'estimate'
                          : '',
                        selected ? 'selected' : '',
                        hot ? 'hot' : '',
                      ].join(' ')}
                      onClick={() => (single ? open(row.id) : focus(items))}
                    >
                      {single ? null : items.length}
                      {selected && selection.length === 1 ? (
                        <span>
                          {
                            items.find((p) => p.row.id === selection[0])
                              ?.location.city
                          }
                        </span>
                      ) : (
                        transform.k > base * 2 &&
                        (single ||
                          items.every(
                            (p) => p.location.city === location.city,
                          )) && <span>{location.city}</span>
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
                      title="Locate on map"
                      className="locate"
                      onClick={() => focus([p])}
                    >
                      <Crosshair size={16} />
                    </button>
                  )}
                  {(selection.length > 0 || rows.length === 1 || !p) && (
                    <div className="hqAddress">
                      {row.record.v.address || 'No headquarters address'}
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
                            {precision[loc.precision]}{' '}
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
        <span>
          <i className="exampleCluster">3</i> Nearby companies
        </span>
        {cityCount > 0 && (
          <span>
            <i className="exampleCity" />
            {cityCount} {cityCount === 1 ? 'city estimate' : 'city estimates'}
          </span>
        )}
        {points.length > cityCount && (
          <span>
            <i className="exampleStreet" />
            {points.length - cityCount}{' '}
            {points.length - cityCount === 1 ? 'address pin' : 'address pins'}
          </span>
        )}
        <small>
          Choose a cluster to zoom in or a company to view its address.
        </small>
      </div>
    </section>
  )
}
