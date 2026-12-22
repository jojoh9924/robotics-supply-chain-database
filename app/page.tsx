'use client'
import { useCallback, useEffect, useMemo, useState } from 'react'
import {
  QueryClient,
  QueryClientProvider,
  useQuery,
} from '@tanstack/react-query'
import dynamic from 'next/dynamic'
import {
  RefreshCw,
  Table2,
  Workflow,
  Map as MapIcon,
  Network,
  Plus,
  ListChecks,
  LogOut,
  Box,
} from 'lucide-react'
import { type Data } from '@/lib/schema'
import { research, type State, type Change } from '@/lib/research'
import { Context, useApp } from '@/components/shared'
import { Button } from '@/components/ui/button'
import { Directory } from '@/components/Directory'
import { CompanyDrawer } from '@/components/Evidence'
import { Analyst } from '@/components/Analyst'
const loading = () => <div className="panel empty">Loading view…</div>
const SupplyChain = dynamic(() => import('@/components/SupplyChain'), {
  loading,
})
const NetworkView = dynamic(() => import('@/components/Network'), {
  ssr: false,
  loading,
})
const MapView = dynamic(() => import('@/components/MapView'), {
  ssr: false,
  loading,
})
async function request(force = false): Promise<Data> {
  const response = await fetch('/api/data', {
    method: force ? 'POST' : 'GET',
    cache: 'no-store',
  })
  if (!response.ok) throw Error('Sync failed')
  return response.json()
}
function state() {
  const params = Object.fromEntries(new URLSearchParams(location.search))
  if (params.view === 'Story') params.view = 'Map'
  return params
}
function useUrl() {
  const [s, update] = useState<State>({})
  useEffect(() => {
    const pop = () => update(state())
    pop()
    window.addEventListener('popstate', pop)
    return () => window.removeEventListener('popstate', pop)
  }, [])
  const set = useCallback<Change>((patch, push = false) => {
    const prev = state(),
      next = { ...prev, ...patch }
    if (!prev.view && next.view)
      sessionStorage.setItem(
        'scroll',
        String(document.getElementById('results')?.scrollTop || 0),
      )
    if (patch.focus && patch.view === 'Network' && !patch.mode) {
      delete next.mode
      delete next.direction
      delete next.tier
      delete next.confirmed
    }
    const url = new URL(location.href)
    url.search = new URLSearchParams(
      Object.entries(next).filter(([, v]) => v),
    ).toString()
    if (url.href !== location.href) {
      if (push) history.pushState({ research: true }, '', url)
      else history.replaceState(history.state, '', url)
      update(state())
    }
  }, [])
  return { s, set }
}
const views = ['Directory', 'Supply Chain', 'Network', 'Map'],
  icons = [Table2, Workflow, Network, MapIcon]
function Header({
  refresh,
  busy,
  open,
}: {
  refresh: () => void
  busy: boolean
  open: (x: string) => void
}) {
  const { db, s, set } = useApp(),
    { data } = db
  return (
    <header className="top">
      <h1>
        <span className="brand">
          <Box size={21} />
        </span>
        Robotics supply chain
      </h1>
      <div className="controls">
        <span
          className="sync"
          title={
            'Last successful sync ' + new Date(data.synced).toLocaleString()
          }
        >
          <i />
          {data.mode === 'Demo'
            ? 'Demo · Fictional data'
            : data.snapshot
              ? 'Snapshot · ' +
                new Date(data.snapshot).toLocaleDateString('en-US', {
                  month: 'short',
                  day: 'numeric',
                  year: 'numeric',
                  timeZone: 'UTC',
                })
              : data.mode + ' · ' + new Date(data.synced).toLocaleTimeString()}
        </span>
        <Button onClick={refresh} disabled={busy}>
          <RefreshCw className={busy ? 'animate-spin' : ''} />
          Refresh data
        </Button>
        <nav className="tabs">
          {views.map((x, i) => {
            const Icon = icons[i]
            return (
              <button
                key={x}
                aria-pressed={(s.view || 'Directory') === x}
                onClick={() => set({ view: i ? x : '' }, true)}
              >
                <Icon size={16} />
                {x}
              </button>
            )
          })}
        </nav>
        {data.analyst && (
          <>
            <Button onClick={() => open('add')}>
              <Plus />
              Add record
            </Button>
            <Button onClick={() => open('quality')}>
              <ListChecks />
              Data quality
            </Button>
            <form method="post" action="/api/session">
              <button className="btn" aria-label="Sign out" name="logout">
                <LogOut />
              </button>
            </form>
          </>
        )}
      </div>
    </header>
  )
}
function App({ client }: { client: QueryClient }) {
  const { s, set } = useUrl(),
    [modal, open] = useState(''),
    [refreshing, busy] = useState(false),
    [error, fail] = useState(false)
  const query = useQuery({
    queryKey: ['data'],
    queryFn: () => request(),
    retry: false,
    staleTime: 60000,
    refetchOnWindowFocus: false,
  })
  const db = useMemo(
    () => (query.data ? research(query.data) : null),
    [query.data],
  )
  useEffect(() => {
    if (db) set(db.valid(state()))
  }, [db, set])
  const ready = !!db
  useEffect(() => {
    if (ready && !s.view) {
      const results = document.getElementById('results')
      if (results)
        results.scrollTop = Number(sessionStorage.getItem('scroll') || 0)
    }
  }, [s.view, ready])
  async function refresh() {
    busy(true)
    try {
      client.setQueryData(['data'], await request(true))
      fail(false)
    } catch {
      fail(true)
    } finally {
      busy(false)
    }
  }
  if (!db)
    return (
      <main>
        <h1>Robotics supply chain</h1>
        <div className="empty panel">
          {query.isPending ? (
            'Reading research data…'
          ) : (
            <>
              Unable to load research. Check the server workbook or Sheets
              connection.{' '}
              <Button onClick={refresh} disabled={refreshing}>
                Retry
              </Button>
            </>
          )}
        </div>
      </main>
    )
  const c = db.all.find((c) => c.id === s.company)
  return (
    <Context.Provider value={{ db, s, set }}>
      <main>
        <Header refresh={refresh} busy={refreshing} open={open} />
        {(error || db.data.stale) && (
          <div className="warning" role="alert">
            {db.data.problem || 'Refresh failed.'} Showing{' '}
            {db.data.snapshot ? 'the saved snapshot' : 'stale data'} from{' '}
            {new Date(db.data.snapshot || db.data.synced).toLocaleString()}
          </div>
        )}
        {s.view === 'Supply Chain' ? (
          <SupplyChain />
        ) : s.view === 'Network' ? (
          <NetworkView />
        ) : s.view === 'Map' ? (
          <MapView />
        ) : (
          <Directory />
        )}
        {c && (
          <CompanyDrawer
            key={c.id}
            c={c}
            close={() =>
              history.state?.research ? history.back() : set({ company: '' })
            }
          />
        )}
        {modal && db.data.analyst && (
          <Analyst quality={modal === 'quality'} close={() => open('')} />
        )}
      </main>
    </Context.Provider>
  )
}
export default function Page() {
  const [client] = useState(() => new QueryClient())
  return (
    <QueryClientProvider client={client}>
      <App client={client} />
    </QueryClientProvider>
  )
}
