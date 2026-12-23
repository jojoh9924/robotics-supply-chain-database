import { readBundle } from './bundle'
import { readSharedSheet } from './shared-sheet'
import { existsSync } from 'node:fs'
import { stat } from 'node:fs/promises'
import { Workbook, ValueType, type Cell } from 'exceljs'
import { format } from 'ssf'
import {
  downloadExport,
  readApi,
  sheetId,
  sourceError,
  SourceError,
} from './sheets'
import { parse, type Loaded, type Grid } from './adapter'
import { tabs, norm, type Tab } from './schema'

function cellText(cell: Cell) {
  const value = cell.type === ValueType.Formula ? cell.result : cell.value
  if (value == null) return ''
  if (value instanceof Date) return value.toISOString().slice(0, 10)
  if (typeof value === 'object' && 'hyperlink' in value) return value.text
  if (typeof value === 'number' && cell.numFmt && cell.numFmt !== 'General') {
    try {
      return format(cell.numFmt, value)
    } catch {
      return String(value)
    }
  }
  return typeof value === 'object' ? cell.text : String(value)
}
export async function snapshot(file: string) {
  const workbook = await new Workbook().xlsx.readFile(file)
  return parse(
    gridsFrom(workbook),
    'Snapshot',
    (await stat(file)).mtime.toISOString(),
  )
}

function gridsFrom(workbook: Workbook) {
  const grids: Grid[] = []
  workbook.eachSheet((sheet) => {
    if (!tabs.some((t) => norm(t) === norm(sheet.name))) return
    const rows: string[][] = [],
      links: string[][] = []
    sheet.eachRow((row, i) => {
      const values: string[] = []
      links[i - 1] = []
      row.eachCell((cell, j) => {
        values[j - 1] = cellText(cell)
        if (cell.hyperlink) links[i - 1][j - 1] = cell.hyperlink
      })
      rows[i - 1] = values
    })
    grids.push({ name: sheet.name, rows, links })
  })
  return grids
}

const workbookPath = () => process.env.WORKBOOK_PATH || 'private/research.xlsx'

// Choose the source at startup. A failed live or private read must not silently
// switch the app to the bundled dataset.
const hasLocalWorkbook = existsSync(workbookPath())

export async function load() {
  const id = sheetId()
  if (!id) {
    if (process.env.WORKBOOK_PATH || hasLocalWorkbook)
      return snapshot(workbookPath())
    return readBundle()
  }
  try {
    const access = process.env.GOOGLE_SHEETS_ACCESS || 'api'
    if (access === 'api') return await readApi(id)
    if (access === 'shared') return await readSharedSheet(id)
    if (access !== 'link') throw new SourceError('config')
    const bytes = await downloadExport(id)
    return await parseExport(bytes)
  } catch (error) {
    throw sourceError(error)
  }
}

export async function parseExport(bytes: Buffer) {
  try {
    const workbook = await new Workbook().xlsx.load(
      Uint8Array.from(bytes).buffer,
    )
    return parse(gridsFrom(workbook), 'Live export')
  } catch {
    throw new SourceError('invalid')
  }
}

export function cache(
  reader: () => Promise<Loaded>,
  fallback?: () => Promise<Loaded>,
) {
  let last: Loaded | undefined,
    pending: Promise<Loaded> | undefined,
    stale = false,
    problem: string | undefined
  return async (force = false) => {
    if (
      force ||
      !last ||
      stale ||
      Date.now() - Date.parse(last.synced) > 60000
    ) {
      try {
        pending ??= reader()
          .then((data) => {
            if (
              last &&
              tabs.some((t) => last!.book[t].length && !data.book[t].length)
            )
              throw new SourceError('invalid')
            return data
          })
          .finally(() => {
            pending = undefined
          })
        last = await pending
        stale = false
        problem = undefined
      } catch (error) {
        stale = true
        problem = sourceError(error).message
        if (!last && fallback) {
          const backup = await fallback().catch(() => undefined)
          last ??= backup
        }
      }
    }
    return { last, stale, problem }
  }
}
export const read = cache(
  load,
  process.env.GOOGLE_SHEET_ID && process.env.SHEETS_SNAPSHOT_FALLBACK === 'true'
    ? () => snapshot(workbookPath())
    : undefined,
)
export function editUrl(data: Loaded, tab: Tab, id: string, doc: string) {
  const meta = data.meta[tab]
  if (meta?.gid === undefined || !doc) throw Error('Live data required')
  const url = new URL(
    'https://docs.google.com/spreadsheets/d/' +
      encodeURIComponent(doc) +
      '/edit',
  )
  const matches = data.book[tab].filter((r) => r.id === id)
  if (id && matches.length !== 1) throw Error('Missing or ambiguous ID')
  url.hash =
    'gid=' +
    meta.gid +
    (id ? '&range=' + matches[0].row + ':' + matches[0].row : '')
  return url.href
}
