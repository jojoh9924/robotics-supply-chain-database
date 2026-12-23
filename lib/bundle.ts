import { readFile } from 'node:fs/promises'
import { parse, project, type Loaded } from './adapter'
import { fields, ids, label, tabs, type Row, type Tab } from './schema'

export const bundlePath = 'data/research.json'

type Bundle = {
  snapshot: string
  limited: string[]
  tables: Record<Tab, Row['v'][]>
}

// Export the subscriber projection only. Never serialize workbook metadata,
// hidden rows, issue reports, original row numbers, or analyst-only columns.
export function createBundle(source: Loaded): Bundle {
  const { book, limited } = project(source)
  const tables = {} as Bundle['tables']
  for (const tab of tabs) {
    tables[tab] = book[tab].map(({ v }) =>
      Object.fromEntries(Object.entries(v).filter(([, value]) => value !== '')),
    )
  }
  return { snapshot: source.snapshot || source.synced, limited, tables }
}

export function parseBundle({ snapshot, limited, tables }: Bundle): Loaded {
  if (!Number.isFinite(Date.parse(snapshot)) || !Array.isArray(limited))
    throw Error('Invalid snapshot metadata')
  const grids = tabs.map((name) => {
    const keys = fields[name]
    const records = tables[name]
    if (!Array.isArray(records) || records.some((v) => !v[ids[name]]))
      throw Error('Invalid snapshot table: ' + name)
    // Only Core companies were exported. Restore their classification for the
    // same validation and joins used by the workbook and Sheets readers.
    const rows = records.map((v) =>
      keys.map((key) => (key === 'decision' ? 'Core' : v[key] || '')),
    )
    const links =
      name === 'Companies'
        ? [
            [],
            ...records.map((v) =>
              keys.map((key) => (key === 'name' ? v.website || '' : '')),
            ),
          ]
        : undefined
    return { name, rows: [keys.map(label), ...rows], links }
  })
  return { ...parse(grids, 'Snapshot', snapshot), limited }
}

export async function readBundle() {
  return parseBundle(JSON.parse(await readFile(bundlePath, 'utf8')))
}
