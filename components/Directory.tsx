import { useState, useMemo, Fragment } from 'react'
import {
  useReactTable,
  getCoreRowModel,
  getSortedRowModel,
  type ColumnDef,
} from '@tanstack/react-table'
import {
  Building2,
  Boxes,
  Earth,
  Waypoints,
  Search,
  ChevronDown,
  ChevronRight,
  SlidersHorizontal,
  Columns3,
  ArrowUp,
  ArrowDown,
  X,
  ArrowRight,
  Network,
} from 'lucide-react'
import {
  cards,
  colors,
  columns,
  defaults,
  filters,
  type Column,
  type Filter,
} from '@/lib/config'
import {
  clear,
  flow,
  keys,
  list,
  model,
  summary,
  type Result,
} from '@/lib/research'
import { unique } from '@/lib/schema'
import { revenueDetail, revenueLabel } from '@/lib/revenue'
import { Avatar, CompanyLink, Menu, useApp } from './shared'
import { Button } from './ui/button'
import { RelationshipDetails } from './Evidence'
const icons = [Building2, Boxes, Earth, Waypoints]
export function SummaryCards({ rows }: { rows: Result[] }) {
  const counts = summary(rows)
  const descriptions = [
    'Distinct companies in view',
    'Across ' + counts[4] + ' supply chain layers',
    counts[5] + ' with unknown HQ',
    counts[6] + ' confirmed in production',
  ]
  return (
    <section className="cards">
      {cards.map((title, i) => {
        const Icon = icons[i]
        return (
          <div className="panel card" key={title}>
            <div className="cardlabel">{title}</div>
            <span className="staticon">
              <Icon size={20} />
            </span>
            <strong>{counts[i]}</strong>
            <p>{descriptions[i]}</p>
          </div>
        )
      })}
    </section>
  )
}
const columnKeys = Object.keys(columns) as Column[]
const directoryFilters = [
  'group',
  'layer',
  'category',
  'hq',
  'revenue',
] as const
function useToggleFilter() {
  const { db, s, set } = useApp()
  return (key: Filter, value: string) => {
    const values = list(s[key])
    const next = (
      values.includes(value)
        ? values.filter((v) => v !== value)
        : values.concat(value)
    ).join('|')
    set({ ...db.valid({ ...s, [key]: next }), [key]: next })
  }
}
function Picker({
  fields,
  searchLabel,
}: {
  fields: Filter[]
  searchLabel?: string
}) {
  const { db, s } = useApp()
  const toggle = useToggleFilter()
  const [q, search] = useState('')
  return (
    <div className="picker">
      {searchLabel && (
        <input
          placeholder={searchLabel}
          aria-label={searchLabel}
          value={q}
          onChange={(e) => search(e.target.value)}
        />
      )}
      <div className="options">
        {fields.map((k) => {
          const options = db
            .options(k, s)
            .filter((x) =>
              db.title(k, x).toLowerCase().includes(q.toLowerCase()),
            )
          return (
            <fieldset key={k}>
              <legend>{filters[k]}</legend>
              {options.length === 0 && <small>No matching options</small>}
              {options.map((x) => (
                <label key={x}>
                  <input
                    type="checkbox"
                    checked={list(s[k]).includes(x)}
                    onChange={() => toggle(k, x)}
                  />
                  {db.title(k, x)}
                </label>
              ))}
            </fieldset>
          )
        })}
      </div>
    </div>
  )
}
export function FilterMenu({ field }: { field: Filter }) {
  const { s } = useApp()
  return (
    <Menu
      trigger={
        <Button
          className={s[field] ? 'filtered' : undefined}
          aria-label={filters[field]}
        >
          {field === 'revenue' ? (
            <span>
              <span className="annualPrefix">Annual </span>revenue
            </span>
          ) : (
            filters[field]
          )}
          <ChevronDown />
        </Button>
      }
    >
      <Picker
        fields={[field]}
        searchLabel={
          field === 'hq' || field === 'revenue'
            ? undefined
            : 'Find a ' + filters[field].toLowerCase()
        }
      />
    </Menu>
  )
}

export function FilterChips({
  fields,
  onClear,
  showClear = false,
}: {
  fields: Filter[]
  onClear: () => void
  showClear?: boolean
}) {
  const { db, s } = useApp()
  const toggle = useToggleFilter()
  const chips = fields.flatMap((k) => list(s[k]).map((value) => ({ k, value })))
  if (!chips.length && !showClear) return null
  return (
    <div className="chips">
      {chips.map(({ k, value }) => (
        <button
          className="chip"
          key={k + value}
          onClick={() => toggle(k, value)}
        >
          {k === 'revenue' && 'Revenue · '}
          {db.title(k, value)}
          <X size={13} />
        </button>
      ))}
      <button className="link" onClick={onClear}>
        Clear all
      </button>
    </div>
  )
}

export function FilterBar({
  total,
  showColumns = true,
}: {
  total: number
  showColumns?: boolean
}) {
  const { db, s, set } = useApp()
  const hidden = list(s.hide || defaults.hidden.join('|'))
  return (
    <div className={showColumns ? 'panel toolbar' : 'panel toolbar mapToolbar'}>
      <div className="tools">
        <label className="search">
          <Search size={17} />
          <input
            type="search"
            placeholder={
              showColumns
                ? 'Search company, ticker, product or model'
                : 'Search company, product or address'
            }
            aria-label="Search company, ticker, product or model"
            value={s.q || ''}
            onChange={(e) => set({ q: e.target.value })}
          />
        </label>
        {directoryFilters.map((field) => (
          <FilterMenu key={field} field={field} />
        ))}
        <Menu
          trigger={
            <Button>
              <SlidersHorizontal />
              More filters
            </Button>
          }
        >
          <Picker fields={['make', 'type', 'status']} />
        </Menu>
        <span className="total" aria-live="polite">
          <b>{total}</b> of {db.all.length} Core companies
        </span>
        {showColumns && (
          <Menu
            trigger={
              <Button
                aria-label="Choose columns"
                title="Choose columns"
                size="icon"
              >
                <Columns3 />
              </Button>
            }
          >
            <fieldset>
              <legend>Visible columns</legend>
              {columnKeys.slice(1).map((k) => (
                <label key={k}>
                  <input
                    type="checkbox"
                    checked={!hidden.includes(k)}
                    onChange={() =>
                      set({
                        hide: (hidden.includes(k)
                          ? hidden.filter((x) => x !== k)
                          : hidden.concat(k)
                        ).join('|'),
                      })
                    }
                  />
                  {columns[k]}
                </label>
              ))}
            </fieldset>
          </Menu>
        )}
      </div>
      <FilterChips fields={keys} showClear={!!s.q} onClear={() => set(clear)} />
    </div>
  )
}
function ExpandedRow({ c }: { c: Result }) {
  const { db, set } = useApp()
  const ends = [0, 1].map((i) =>
    unique(c.links.map((l) => flow(l)[i]).filter((id) => id !== c.id)),
  )
  return (
    <div className="expanded">
      <div className="flex items-center gap-3 flex-wrap">
        <b>{c.name}</b>
        <span>
          {c.hq || 'HQ unknown'} · {c.date || 'Date unknown'}
        </span>
        <button
          className="link ml-auto"
          onClick={() => set({ view: 'Network', focus: c.id }, true)}
        >
          <Network size={15} />
          Explore network
        </button>
      </div>
      <p>{c.industryRole}</p>
      <div className="diagram">
        {['Upstream', 'Selected company', 'Downstream'].map((text, i) => (
          <Fragment key={text}>
            {i !== 0 && <ArrowRight size={17} />}
            <div>
              <small>{text}</small>
              {i === 1 ? (
                <b>{c.name}</b>
              ) : ends[i / 2].length ? (
                ends[i / 2].map((id) => <CompanyLink key={id} id={id} />)
              ) : (
                'No documented links'
              )}
            </div>
          </Fragment>
        ))}
      </div>
      <div className="preview">
        <section>
          <h3>Products and layers</h3>
          {!c.roles.length && 'No roles recorded'}
          {c.roles.map((r) => (
            <p key={r.id}>
              <b>{r.v.product || 'Unknown'}</b> · {db.title('layer', r.layer)} /{' '}
              {db.title('category', r.category)}
            </p>
          ))}
        </section>
        <section>
          <h3>Relationship evidence</h3>
          {c.links.map((r) => (
            <RelationshipDetails key={r.id} r={r} />
          ))}
          {c.limited && (
            <p>Limited coverage · some endpoints are outside the directory.</p>
          )}
          {!c.links.length && (
            <p>No documented links in view. Other dependencies may exist.</p>
          )}
        </section>
      </div>
    </div>
  )
}
export function CompanyTable({ rows }: { rows: Result[] }) {
  const { s, set, db } = useApp()
  const sort = Object.hasOwn(columns, s.sort?.replace(/^-/, ''))
      ? s.sort
      : defaults.sort,
    desc = sort.startsWith('-'),
    column = sort.replace(/^-/, '')
  const defs = useMemo<ColumnDef<Result>[]>(
    () =>
      columnKeys.map((k) => ({
        id: k,
        accessorFn: (r) => r[k] ?? undefined,
        sortingFn: k === 'count' || k === 'revenue' ? 'basic' : 'text',
        sortUndefined: 'last',
      })),
    [],
  )
  // TanStack owns row memoization.
  // eslint-disable-next-line react-hooks/incompatible-library
  const table = useReactTable({
    autoResetPageIndex: false,
    data: rows,
    columns: defs,
    state: {
      sorting: [{ id: column, desc }],
      columnVisibility: Object.fromEntries(
        list(s.hide)
          .filter((k) => k !== 'name')
          .map((k) => [k, false]),
      ),
    },
    getRowId: (r) => r.id,
    getCoreRowModel: getCoreRowModel(),
    getSortedRowModel: getSortedRowModel(),
  })
  function render(c: Result, k: Column) {
    switch (k) {
      case 'revenue':
        return (
          <span title={revenueDetail(c.revenue)}>
            {revenueLabel(c.revenue)}
          </span>
        )
      case 'name':
        return (
          <div className="entity">
            <button
              aria-label={'Expand ' + c.name}
              aria-expanded={s.expand === c.id}
              onClick={() => set({ expand: s.expand === c.id ? '' : c.id })}
            >
              <ChevronRight size={15} />
            </button>
            <Avatar name={c.name} />
            <button
              className="company"
              onClick={() => set({ company: c.id }, true)}
              title={c.name}
            >
              {c.name}
            </button>
            {c.record.v.ticker && (
              <span className="ticker">{c.record.v.ticker}</span>
            )}
          </div>
        )
      case 'layer': {
        const color =
          colors[
            Math.max(
              0,
              db.b.Layers.findIndex((l) => l.id === c.layerIds[0]),
            ) % colors.length
          ]
        return c.layer ? (
          <div className="flex gap-1 items-center">
            <span
              className="layer"
              style={{ color, background: color + '10' }}
              title={c.layer}
            >
              <i />
              {c.layer}
            </span>
            {c.layerIds.length > 1 && (
              <button className="more" onClick={() => set({ expand: c.id })}>
                +{c.layerIds.length - 1}
              </button>
            )}
          </div>
        ) : (
          '—'
        )
      }
      case 'count':
        return (
          <button
            className={c.count ? 'connections' : 'unknown'}
            title={
              c.limited
                ? 'Limited coverage · other connections outside directory'
                : 'Explore network'
            }
            onClick={() => set({ focus: c.id, view: 'Network' }, true)}
          >
            {c.count ? (
              <>
                <Waypoints size={15} />
                {c.count}
              </>
            ) : (
              'No documented links'
            )}
            {c.limited && <sup aria-label="Limited coverage">*</sup>}
          </button>
        )
      case 'product':
        return (
          c.product ||
          unique(c.links.flatMap((r) => [r.v.product, model(r)])).join(', ') ||
          '—'
        )
      default:
        return c[k] || '—'
    }
  }
  return (
    <div className="panel tablebox" id="results">
      <table>
        <thead>
          <tr>
            {table.getVisibleLeafColumns().map(({ id }) => (
              <th
                key={id}
                className={id}
                aria-sort={
                  column === id ? (desc ? 'descending' : 'ascending') : 'none'
                }
              >
                <button
                  onClick={() =>
                    set({ sort: (column === id && !desc ? '-' : '') + id })
                  }
                >
                  {columns[id as Column]}
                  {column === id ? (
                    desc ? (
                      <ArrowDown />
                    ) : (
                      <ArrowUp />
                    )
                  ) : (
                    <ChevronDown className="hoverSort" />
                  )}
                </button>
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {table.getRowModel().rows.map((row) => {
            const c = row.original
            return (
              <Fragment key={c.id}>
                <tr className={s.expand === c.id ? 'open' : ''}>
                  {row.getVisibleCells().map(({ column: { id } }) => (
                    <td
                      key={id}
                      className={id}
                      title={
                        id === 'product' || id === 'industryRole'
                          ? c[id]
                          : undefined
                      }
                    >
                      {render(c, id as Column)}
                    </td>
                  ))}
                </tr>
                {s.expand === c.id && (
                  <tr>
                    <td
                      colSpan={row.getVisibleCells().length}
                      className="detail"
                    >
                      <ExpandedRow c={c} />
                    </td>
                  </tr>
                )}
              </Fragment>
            )
          })}
        </tbody>
      </table>
      {!rows.length && (
        <div className="empty">
          No companies match.{' '}
          <button className="link" onClick={() => set(clear)}>
            Clear all filters
          </button>
        </div>
      )}
      <footer>
        * Limited coverage. Connections show Core counterparties only. Missing
        links do not rule out dependencies.
      </footer>
    </div>
  )
}
export function Directory() {
  const { db, s } = useApp(),
    rows = db.results(s)
  return (
    <>
      <SummaryCards rows={rows} />
      <FilterBar total={rows.length} />
      <CompanyTable rows={rows} />
    </>
  )
}
