import { stat } from 'node:fs/promises'
import { Workbook, ValueType, type Cell } from 'exceljs'
import { format } from 'ssf'
import { GoogleAuth } from 'google-auth-library'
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
  return parse(grids, 'Snapshot', (await stat(file)).mtime.toISOString())
}

type GoogleCell = {
  formattedValue?: string
  hyperlink?: string
  textFormatRuns?: { format?: { link?: { uri?: string } } }[]
  effectiveValue?: { numberValue?: number }
  effectiveFormat?: { numberFormat?: { type?: string } }
}
function googleText(cell: GoogleCell) {
  const date = cell.effectiveValue?.numberValue
  if (
    date !== undefined &&
    cell.effectiveFormat?.numberFormat?.type?.startsWith('DATE')
  )
    return new Date((date - 25569) * 86400000).toISOString().slice(0, 10)
  return cell.formattedValue || ''
}
type ResponseBook = {
  sheets: {
    properties: { sheetId: number; title: string }
    data: { rowData?: { values?: GoogleCell[] }[] }[]
  }[]
}
async function live(id: string) {
  const credentials = process.env.GOOGLE_SERVICE_ACCOUNT_JSON
  const auth = new GoogleAuth({
    credentials: credentials ? JSON.parse(credentials) : undefined,
    scopes: ['https://www.googleapis.com/auth/spreadsheets.readonly'],
  })
  const url = new URL(
    'https://sheets.googleapis.com/v4/spreadsheets/' + encodeURIComponent(id),
  )
  for (const t of tabs) url.searchParams.append('ranges', "'" + t + "'")
  url.searchParams.set(
    'fields',
    'sheets(properties(sheetId,title),data(rowData(values(formattedValue,hyperlink,textFormatRuns(format(link)),effectiveValue(numberValue),effectiveFormat(numberFormat(type))))))',
  )
  const { data } = await auth.request<ResponseBook>({
    url: url.href,
    timeout: 20000,
    retry: false,
  })
  return parse(
    data.sheets.map((s) => ({
      name: s.properties.title,
      gid: s.properties.sheetId,
      links: (s.data[0]?.rowData || []).map(
        (r) =>
          r.values?.map(
            (cell) =>
              cell.hyperlink ||
              cell.textFormatRuns?.find((run) => run.format?.link?.uri)?.format
                ?.link?.uri ||
              '',
          ) || [],
      ),
      rows: (s.data[0]?.rowData || []).map(
        (r) => r.values?.map(googleText) || [],
      ),
    })),
    'Live',
  )
}
export function load() {
  return process.env.GOOGLE_SHEET_ID
    ? live(process.env.GOOGLE_SHEET_ID)
    : snapshot(process.env.WORKBOOK_PATH || 'private/research.xlsx')
}
export function cache(reader: () => Promise<Loaded>) {
  let last: Loaded | undefined,
    pending: Promise<Loaded> | undefined,
    stale = false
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
              throw Error('Empty tab')
            return data
          })
          .finally(() => {
            pending = undefined
          })
        last = await pending
        stale = false
      } catch {
        stale = true
      }
    }
    return { last, stale }
  }
}
export const read = cache(load)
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
