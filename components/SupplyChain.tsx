import {
  Fragment,
  useEffect,
  useMemo,
  useRef,
  useState,
  type CSSProperties,
} from 'react'
import * as Dialog from '@radix-ui/react-dialog'
import {
  Boxes,
  Cog,
  Cpu,
  BrainCircuit,
  Factory,
  PackageCheck,
  ChevronRight,
  ChevronLeft,
  Search,
  X,
  MoveRight,
  Users,
  ArrowUpRight,
} from 'lucide-react'
import { supplyChain, type ChainEntry } from '@/lib/supply-chain'
import { FilterChips, FilterMenu } from './Directory'
import { useApp } from './shared'
import styles from './supply-chain.module.css'

const icons = [Boxes, Cog, Cpu, BrainCircuit, Factory, PackageCheck]
const colors = [
  '#2465ba',
  '#087969',
  '#4856bd',
  '#8749b7',
  '#1767af',
  '#b45b16',
]
const companyCount = (n: number) => n + (n === 1 ? ' company' : ' companies')
type Chain = ReturnType<typeof supplyChain>

function ChainSearch({
  chain,
  select,
  highlight,
}: {
  chain: Chain
  select: (key: string) => void
  highlight: (id: string) => void
}) {
  const [query, change] = useState('')
  const [open, toggle] = useState(false)
  const input = useRef<HTMLInputElement>(null)
  const term = query.trim().toLowerCase()
  const matches = (value: string) => value.toLowerCase().includes(term)
  const hits =
    term && open
      ? [
          ...chain.groups
            .filter((g) => matches(g.name))
            .map((g) => ({
              name: g.name,
              detail: 'Group',
              choose: () => select(g.key),
            })),
          ...chain.layers
            .filter((l) => matches(l.id + ' ' + l.name))
            .map((l) => ({
              name: l.name,
              detail: l.id,
              choose: () => select(l.key),
            })),
          ...chain.companies
            .filter((c) =>
              matches(
                [c.name, c.id, c.record.v.alias, c.record.v.ticker].join(' '),
              ),
            )
            .map((c) => ({
              name: c.name,
              detail: chain.memberships.get(c.id)?.size
                ? 'Company'
                : 'Unassigned',
              choose: () => highlight(c.id),
            })),
        ]
      : []
  function close() {
    change('')
    toggle(false)
  }
  return (
    <div
      className={styles.search}
      onBlur={(e) => {
        if (!e.currentTarget.contains(e.relatedTarget)) toggle(false)
      }}
      onKeyDown={(e) => {
        if (e.key === 'Escape') {
          close()
          input.current?.focus()
        }
        if (e.key === 'Enter' && e.target === input.current && hits.length) {
          // The result may move focus to a dialog button before keyup.
          e.preventDefault()
          close()
          hits[0].choose()
        }
        if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
          const buttons = Array.from(e.currentTarget.querySelectorAll('button'))
          if (!buttons.length) return
          e.preventDefault()
          const index =
            buttons.findIndex((el) => el === e.target) +
            (e.key === 'ArrowDown' ? 1 : -1)
          if (index < 0) input.current?.focus()
          else buttons[index % buttons.length].focus()
        }
      }}
    >
      <Search size={16} />
      <input
        ref={input}
        type="search"
        aria-label="Find a company or layer"
        placeholder="Find a company or layer"
        value={query}
        onFocus={() => toggle(true)}
        onChange={(e) => {
          change(e.target.value)
          toggle(true)
        }}
      />
      {open && term && (
        <div className={styles.results}>
          {!hits.length && <p>No matches found.</p>}
          {hits.map((hit, i) => (
            <button
              key={i}
              onMouseDown={(e) => e.preventDefault()}
              onClick={() => {
                close()
                hit.choose()
              }}
            >
              {hit.name}
              <small>{hit.detail}</small>
            </button>
          ))}
        </div>
      )}
    </div>
  )
}

function Members({
  entry,
  chain,
  close,
  highlight,
}: {
  entry: ChainEntry
  chain: Chain
  close: () => void
  highlight: (id: string) => void
}) {
  const group = chain.groups.find((g) => g.key === entry.key)
  return (
    <Dialog.Root
      open
      onOpenChange={(open) => {
        if (!open) close()
      }}
    >
      <Dialog.Portal>
        <Dialog.Overlay className="overlay" />
        <Dialog.Content className={styles.dialog}>
          <div className={styles.dialogTop}>
            <div>
              <strong>{entry.description}</strong>
              <Dialog.Title>{entry.name}</Dialog.Title>
            </div>
            <Dialog.Close aria-label="Close">
              <X size={19} />
            </Dialog.Close>
          </div>
          <Dialog.Description>
            {companyCount(entry.companies.length)}
            {entry.companies.length > 0 &&
              (entry === chain.unassigned
                ? ' · Select a company to open its profile.'
                : ' · Select a company to highlight its layers.')}
          </Dialog.Description>
          <div className={styles.members}>
            {entry.companies.map((c) => (
              <button key={c.id} onClick={() => highlight(c.id)}>
                {c.name}
                {group ? (
                  <small>
                    {group.layers
                      .filter((l) => chain.memberships.get(c.id)?.has(l.id))
                      .map((l) => l.id)
                      .join(', ')}
                  </small>
                ) : (
                  <ChevronRight size={15} />
                )}
              </button>
            ))}
          </div>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  )
}

export default function SupplyChain() {
  const { db, s, set } = useApp()
  const chain = useMemo(() => supplyChain(db, s.hq), [db, s.hq])
  const { groups, layers, companies, unassigned, memberships, peak } = chain
  const [selection, select] = useState('')
  const [highlighted, mark] = useState('')
  const chosen = companies.find((c) => c.id === highlighted)
  const active = chosen && memberships.get(chosen.id)
  const entry = [...groups, ...layers, unassigned].find(
    (item) => item.key === selection,
  )
  const rail = useRef<HTMLDivElement>(null)
  const [visible, show] = useState({ first: 0, last: groups.length - 1 })
  useEffect(() => {
    const node = rail.current!
    function measure() {
      const bounds = node.getBoundingClientRect()
      const cards = Array.from(node.querySelectorAll('section'))
      const indices = cards.flatMap((card, i) => {
        const r = card.getBoundingClientRect()
        return r.left >= bounds.left - 1 && r.right <= bounds.right + 1
          ? [i]
          : []
      })
      if (indices.length)
        show((prev) =>
          prev.first === indices[0] && prev.last === indices.at(-1)
            ? prev
            : { first: indices[0], last: indices.at(-1)! },
        )
    }
    const observer = new ResizeObserver(measure)
    observer.observe(node)
    node.addEventListener('scroll', measure)
    return () => {
      observer.disconnect()
      node.removeEventListener('scroll', measure)
    }
  }, [groups])
  function jump(i: number) {
    const cards = rail.current!.querySelectorAll('section')
    if (cards[i])
      rail.current!.scrollTo({
        left: cards[i].offsetLeft - cards[0].offsetLeft,
        behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches
          ? 'instant'
          : 'smooth',
      })
  }
  function highlight(id: string) {
    select('')
    const ids = memberships.get(id)
    if (!ids?.size) {
      set({ company: id }, true)
      return
    }
    mark(id)
    jump(groups.findIndex((g) => g.layers.some((l) => ids.has(l.id))))
  }
  const mapped = companies.length - unassigned.companies.length
  return (
    <section
      className={'panel ' + styles.board}
      aria-label="Supply chain overview"
    >
      <div className={styles.tools}>
        <div>
          <h2>Supply chain overview</h2>
          <p>Select a group or layer to see its companies.</p>
        </div>
        <div className={styles.stats} aria-live="polite">
          <span>
            <b>{groups.length}</b> groups
          </span>
          <span>
            <b>{layers.length}</b> layers
          </span>
          <span>
            <b>{mapped}</b> {mapped === 1 ? 'company' : 'companies'} mapped
          </span>
          {!!unassigned.companies.length && (
            <button onClick={() => select(unassigned.key)}>
              {unassigned.companies.length} unassigned{' '}
              <ChevronRight size={15} />
            </button>
          )}
        </div>
        <div className={styles.actions}>
          <ChainSearch chain={chain} select={select} highlight={highlight} />
          <FilterMenu field="hq" />
        </div>
        <FilterChips fields={['hq']} onClear={() => set({ hq: '' })} />
      </div>
      {chosen && active && (
        <div className={styles.focus}>
          <button
            onClick={() => set({ company: chosen.id }, true)}
            title="Open company profile"
          >
            {chosen.name} <ArrowUpRight size={15} />
          </button>
          <span>
            {active.size
              ? layers
                  .filter((l) => active.has(l.id))
                  .map((l) => l.id)
                  .join(' · ')
              : 'No layer assigned'}
          </span>
          <button onClick={() => mark('')}>
            Clear <X size={15} />
          </button>
        </div>
      )}
      {groups.length > 0 &&
        (visible.first > 0 || visible.last < groups.length - 1) && (
          <nav className={styles.navigator} aria-label="Supply chain groups">
            <button
              aria-label="Previous group"
              disabled={!visible.first}
              onClick={() => jump(visible.first - 1)}
            >
              <ChevronLeft size={18} />
            </button>
            <div>
              {groups.map((g, i) => (
                <button
                  key={g.key}
                  title={g.name}
                  aria-label={'Go to ' + g.name}
                  aria-current={visible.first <= i && i <= visible.last}
                  onClick={() => jump(i)}
                >
                  {i + 1}
                </button>
              ))}
            </div>
            <button
              aria-label="Next group"
              disabled={visible.last === groups.length - 1}
              onClick={() => jump(visible.first + 1)}
            >
              <ChevronRight size={18} />
            </button>
          </nav>
        )}
      <div
        className={styles.chart}
        ref={rail}
        tabIndex={0}
        role="region"
        aria-label="Supply chain groups from left to right"
      >
        {!groups.length && (
          <div className="empty">No supply chain layers recorded.</div>
        )}
        {groups.map((g, i) => {
          const Icon = icons[i % icons.length]
          return (
            <Fragment key={g.key}>
              {i > 0 && <MoveRight className={styles.arrow} size={20} />}
              <section
                className={styles.group}
                style={
                  { '--accent': colors[i % colors.length] } as CSSProperties
                }
              >
                <h3>
                  <button className={styles.head} onClick={() => select(g.key)}>
                    <span className={styles.ico}>
                      <Icon size={19} />
                    </span>
                    <span className={styles.number}>
                      <b>{g.companies.length}</b>{' '}
                      {g.companies.length === 1 ? 'company' : 'companies'}
                    </span>
                    <span className={styles.title}>{g.name}</span>
                  </button>
                </h3>
                <div className={styles.layers}>
                  {g.layers.map((l) => (
                    <button
                      key={l.id}
                      data-layer={l.id}
                      aria-label={
                        l.id +
                        ' · ' +
                        l.name +
                        ', ' +
                        companyCount(l.companies.length)
                      }
                      className={styles.layer}
                      data-match={active?.size ? active.has(l.id) : undefined}
                      onClick={() => select(l.key)}
                    >
                      <span className={styles.id}>{l.id}</span>
                      <span className={styles.bar}>
                        <i
                          style={{
                            width: (100 * l.companies.length) / peak + '%',
                          }}
                        />
                      </span>
                      <span className={styles.count}>{l.companies.length}</span>
                      <span className={styles.label}>{l.name}</span>
                    </button>
                  ))}
                </div>
              </section>
            </Fragment>
          )
        })}
      </div>
      <footer>
        <span>
          <Users size={16} /> Counts show distinct companies. A company can
          appear in multiple layers.
        </span>
        <span>
          <MoveRight size={17} /> Read left to right from manufacturing inputs
          to end users.
        </span>
      </footer>
      {entry && (
        <Members
          entry={entry}
          chain={chain}
          close={() => select('')}
          highlight={highlight}
        />
      )}
    </section>
  )
}
