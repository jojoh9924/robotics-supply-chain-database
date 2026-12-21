import { useEffect, useMemo, useState } from 'react'
import {
  ReactFlow,
  Controls,
  Background,
  Position,
  MarkerType,
  type Node,
  type Edge,
  useReactFlow,
  ReactFlowProvider,
} from '@xyflow/react'
import ELK from 'elkjs/lib/elk.bundled.js'
import { ArrowLeft, RotateCcw, Scan, ArrowRight } from 'lucide-react'
import { unique, type Row } from '@/lib/schema'
import { styles } from '@/lib/config'
import {
  flow,
  kind,
  model,
  style,
  confirmed,
  compare,
  comparable,
  exposure,
  type Research,
} from '@/lib/research'
import { Sheet, useApp, CompanyLink } from './shared'
import { Button } from './ui/button'
import { RelationshipDetails, Sources } from './Evidence'
const engine = new ELK()
function CompanySelect({
  value,
  change,
  label,
}: {
  value: string
  change: (id: string) => void
  label: string
}) {
  const { db } = useApp()
  return (
    <select
      aria-label={label}
      value={value}
      onChange={(e) => change(e.target.value)}
    >
      {[...db.all]
        .sort((a, b) => a.name.localeCompare(b.name))
        .map((c) => (
          <option key={c.id} value={c.id}>
            {c.name}
          </option>
        ))}
    </select>
  )
}
function Comparison({ id, rows }: { id: string; rows: Row[] }) {
  const { db, s, set } = useApp()
  const other =
    s.compare ||
    db.all.find((c) => c.id !== id && comparable(rows, c.id, '').length)?.id ||
    id
  const options = (key: string) => unique(comparable(rows, key, '').map(model))
  const left = options(id).includes(s.left) ? s.left : '',
    right = options(other).includes(s.right) ? s.right : ''
  const groups = compare(rows, id, other, left, right)
  return (
    <section className="panel study">
      <div className="flex items-center gap-3 flex-wrap">
        {[id, other].map((key, i) => (
          <div key={i} className="flex gap-2 flex-wrap">
            <CompanySelect
              label={i ? 'Second company' : 'First company'}
              value={key}
              change={(v) =>
                set(i ? { compare: v, right: '' } : { focus: v, left: '' })
              }
            />
            <select
              aria-label={'Input model ' + (i + 1)}
              value={i ? right : left}
              onChange={(e) => set({ [i ? 'right' : 'left']: e.target.value })}
            >
              <option value="">All documented models</option>
              {options(key).map((x) => (
                <option key={x}>{x}</option>
              ))}
            </select>
          </div>
        ))}
      </div>
      <p>
        Shared inputs require the same named counterparty. Integration,
        compatibility and supply are different claims. A missing match may
        reflect incomplete evidence.
      </p>
      <div className="comparison">
        {groups.map((group, i) => (
          <div key={i}>
            <h3>
              {
                [
                  'Shared inputs',
                  (left || db.name(id)) + ' only',
                  (right || db.name(other)) + ' only',
                ][i]
              }
            </h3>
            {group.length === 0 && <p>No matching inputs documented</p>}
            {group.map((key) => (
              <div className="section" key={key}>
                <CompanyLink id={key} />
                {[
                  ...comparable(rows, id, left),
                  ...comparable(rows, other, right),
                ]
                  .filter((r) => flow(r)[0] === key)
                  .map((r, j) => (
                    <RelationshipDetails r={r} key={j} />
                  ))}
              </div>
            ))}
          </div>
        ))}
      </div>
    </section>
  )
}
type Graph = { nodes: Node[]; edges: Edge[] }
async function layout(
  db: Research,
  focus: string,
  rows: Row[],
  indirect: Row[],
): Promise<Graph> {
  const ids = unique([focus, ...rows.flatMap(flow)])
  const nodes: Node[] = ids.map((id) => {
    const models = unique(rows.filter((r) => flow(r).includes(id)).map(model))
    const center = id === focus
    return {
      id,
      position: { x: 0, y: 0 },
      sourcePosition: Position.Right,
      targetPosition: Position.Left,
      width: 210,
      height: center ? 128 : 84,
      className: center ? 'focusNode' : 'companyNode',
      data: {
        label: (
          <>
            <small>
              {center
                ? 'Selected company'
                : rows.some((r) => flow(r)[0] === id && flow(r)[1] === focus)
                  ? 'Upstream'
                  : rows.some((r) => flow(r)[1] === id && flow(r)[0] === focus)
                    ? 'Downstream'
                    : 'Second tier'}
            </small>
            <b>{db.name(id)}</b>
            {center && (
              <span title={models.join(', ')}>
                {models.join(', ') || 'No models in view'}
              </span>
            )}
          </>
        ),
      },
    }
  })
  const edges: Edge[] = []
  // Give every relationship its own layout box so parallel claims never share a label.
  for (const r of rows) {
    const [from, to] = flow(r),
      mid = 'edge:' + r.id
    const color = style(r) === styles[3] ? '#65748a' : kind(r).color
    const text = kind(r).kind + ' · ' + (r.v.status || 'Unknown')
    nodes.push({
      id: mid,
      position: { x: 0, y: 0 },
      width: 222,
      height: 88,
      sourcePosition: Position.Right,
      targetPosition: Position.Left,
      className: 'edgeLabel',
      style: { borderColor: color },
      data: {
        label: (
          <>
            <b title={r.v.product}>{r.v.product || r.v.type}</b>
            <span className="truncate text-xs" title={model(r)}>
              {model(r)}
            </span>
            <small style={{ color }}>
              {indirect.includes(r) ? 'Plausible indirect · ' : ''}
              {text}
            </small>
          </>
        ),
      },
    })
    for (const [source, target] of [
      [from, mid],
      [mid, to],
    ])
      edges.push({
        id: mid + source,
        source,
        target,
        ariaLabel: text,
        type: 'default',
        interactionWidth: 20,
        data: { row: r.id },
        style: {
          stroke: color,
          strokeWidth: 2,
          strokeDasharray: style(r).dash,
        },
        markerEnd:
          target === to ? { type: MarkerType.ArrowClosed, color } : undefined,
      })
  }
  const result = await engine.layout({
    id: 'root',
    layoutOptions: {
      'elk.algorithm': 'layered',
      'elk.direction': 'RIGHT',
      'elk.layered.spacing.nodeNodeBetweenLayers': '65',
      'elk.spacing.nodeNode': '18',
    },
    children: nodes.map(({ id, width, height }) => ({ id, width, height })),
    edges: edges.map((e) => ({
      id: e.id,
      sources: [e.source],
      targets: [e.target],
    })),
  })
  for (const n of nodes) {
    const p = result.children!.find((p) => p.id === n.id)!
    n.position = { x: p.x!, y: p.y! }
  }
  return { nodes, edges }
}
function DependencyGraph({
  focus,
  rows,
  indirect,
}: {
  focus: string
  rows: Row[]
  indirect: Row[]
}) {
  const { db, set } = useApp(),
    [graph, draw] = useState<Graph>(),
    [selected, select] = useState('')
  const flowApi = useReactFlow()
  useEffect(() => {
    let active = true
    layout(db, focus, rows, indirect).then((g) => {
      if (active) {
        draw(g)
        requestAnimationFrame(() =>
          flowApi.fitView({ nodes: g.nodes, padding: 0.1, maxZoom: 1 }),
        )
      }
    })
    return () => {
      active = false
    }
  }, [db, focus, rows, indirect, flowApi])
  const current = rows.find((r) => r.id === selected)
  return (
    <>
      <div className="canvas">
        <ReactFlow
          nodes={graph?.nodes || []}
          edges={graph?.edges || []}
          minZoom={0.15}
          maxZoom={2}
          nodesDraggable={false}
          nodesConnectable={false}
          onNodeClick={(_, n) =>
            n.id.startsWith('edge:')
              ? select(n.id.slice(5))
              : n.id === focus
                ? set({ company: focus }, true)
                : set({ focus: n.id }, true)
          }
          onEdgeClick={(_, e) => select(String(e.data?.row))}
          fitView
        >
          <Background color="#bdcadb" gap={19} />
          <Controls showInteractive={false} />
        </ReactFlow>
        <Button
          className="recenter"
          onClick={() => flowApi.fitView({ padding: 0.1, maxZoom: 1 })}
        >
          <Scan />
          Recenter
        </Button>
      </div>
      {current && (
        <Sheet close={() => select('')} title="Relationship evidence">
          <RelationshipDetails key={current.id} r={current} open />
        </Sheet>
      )}
    </>
  )
}
function visible(rows: Row[], id: string, direction: string, tier: boolean) {
  const direct = rows.filter((r) => {
    const [a, b] = flow(r)
    return (
      (direction !== 'Upstream' && a === id) ||
      (direction !== 'Downstream' && b === id)
    )
  })
  if (!tier) return direct
  const next = rows.filter(
    (r) =>
      !flow(r).includes(id) &&
      direct.some((d) => {
        const [a, b] = flow(d)
        return a === id ? flow(r)[0] === b : flow(r)[1] === a
      }),
  )
  return [...direct, ...next]
}
export default function NetworkView() {
  const { db, s, set } = useApp()
  const c =
    db.all.find((c) => c.id === s.focus) ||
    [...db.all].sort((a, b) => b.links.length - a.links.length)[0]
  const id = c.id,
    direction = s.direction || 'Both',
    mode = s.mode || 'Map'
  const rows = useMemo(
    () => db.b.Relationships.filter((r) => !s.confirmed || confirmed(r)),
    [db, s.confirmed],
  )
  const scenario = useMemo(() => exposure(rows, id), [rows, id])
  const shown = useMemo(
    () =>
      mode === 'Interruption'
        ? [...scenario.direct, ...scenario.indirect]
        : visible(rows, id, direction, !!s.tier),
    [mode, scenario, rows, id, direction, s.tier],
  )
  return (
    <>
      <section className="panel networkTools">
        <div className="flex items-center gap-2 flex-wrap">
          <Button variant="ghost" onClick={() => set({ view: '' })}>
            <ArrowLeft />
            Directory
          </Button>
          {mode !== 'Compare' && (
            <CompanySelect
              label="Focused company"
              value={id}
              change={(focus) => set({ focus }, true)}
            />
          )}
          <div className="tabs">
            {['Map', 'Compare', 'Interruption'].map((x) => (
              <button
                key={x}
                aria-pressed={mode === x}
                onClick={() => set({ mode: x, focus: id })}
              >
                {x}
              </button>
            ))}
          </div>
          {mode === 'Map' && (
            <>
              <select
                aria-label="Direction"
                value={direction}
                onChange={(e) => set({ direction: e.target.value })}
              >
                {['Both', 'Upstream', 'Downstream'].map((d) => (
                  <option key={d}>{d}</option>
                ))}
              </select>
              <label>
                <input
                  type="checkbox"
                  checked={!!s.tier}
                  onChange={() => set({ tier: s.tier ? '' : '2' })}
                />
                Second tier
              </label>
            </>
          )}
          <label>
            <input
              type="checkbox"
              checked={!!s.confirmed}
              onChange={() => set({ confirmed: s.confirmed ? '' : '1' })}
            />
            Confirmed production only
          </label>
          <Button
            className="ml-auto"
            onClick={() =>
              set({
                tier: '',
                confirmed: '',
                direction: '',
                mode: '',
                left: '',
                right: '',
                compare: '',
              })
            }
          >
            <RotateCcw />
            Reset
          </Button>
        </div>
      </section>
      {mode === 'Compare' ? (
        <Comparison id={id} rows={rows} />
      ) : (
        <>
          {mode === 'Interruption' && (
            <section className="panel study">
              <h3>Six-month interruption · hypothetical</h3>
              <p>{c.record.v.scenario || 'No scenario recorded.'}</p>
              <Sources rows={[c.record]} />
              <p>
                Documented direct links · {scenario.direct.length} &nbsp; /
                &nbsp; Plausible indirect links · {scenario.indirect.length}.
                Paths stop without matching product and model revision.
                Announcements indicate planned exposure only.
              </p>
            </section>
          )}
          <section className="panel graph">
            <div className="legend">
              <b>
                Inputs <ArrowRight size={14} /> {c.name}{' '}
                <ArrowRight size={14} /> Users
              </b>
              {styles.map((t) => (
                <span key={t.label}>
                  <svg width="28" height="6">
                    <path
                      d="M0 3h28"
                      stroke="#486a96"
                      strokeWidth="2"
                      strokeDasharray={t.dash}
                    />
                  </svg>
                  {t.label}
                </span>
              ))}
            </div>
            {shown.length ? (
              <ReactFlowProvider>
                <DependencyGraph
                  focus={id}
                  rows={shown}
                  indirect={mode === 'Interruption' ? scenario.indirect : empty}
                />
              </ReactFlowProvider>
            ) : (
              <div className="empty">
                No documented links in this view. <CompanyLink id={id} />
              </div>
            )}
            <footer>
              {c.limited &&
                'Limited coverage · some endpoints are outside the directory. '}
              Select a company to refocus or a relationship to inspect evidence.
              Connections do not establish a purchase contract.
            </footer>
          </section>
          <div className="panel study">
            <h3>Relationships in view · {shown.length}</h3>
            {shown.map((r) => (
              <RelationshipDetails key={r.id} r={r} />
            ))}
          </div>
        </>
      )}
    </>
  )
}
const empty: Row[] = []
