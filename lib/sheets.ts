import { GoogleAuth } from 'google-auth-library'
import { request } from 'gaxios'
import { tabs } from './schema'
import { parse } from './adapter'

// Only these messages can cross the server boundary. Google errors can contain
// signed download URLs, authorization headers or workbook contents.
const messages = {
  config: 'Check the Google workbook ID and access mode.',
  credentials:
    'Google credentials are missing or invalid. Configure an authorized read-only identity.',
  network: 'The network blocked the Google request. Check the cloud allowlist.',
  permissions:
    'Google requires access to this workbook. Check the reader identity and permissions.',
  disabled: 'Enable the Sheets API for the Google Cloud project.',
  quota: 'The Sheets request limit was reached. Retry later.',
  timeout: 'The Google request timed out. Retry later.',
  invalid:
    'The workbook response is incomplete. Check tab names, ID headers and Core rows.',
  unavailable:
    'The data source could not be reached. Check the server configuration.',
}
export class SourceError extends Error {
  constructor(readonly reason: keyof typeof messages) {
    super(messages[reason])
  }
}

export function sourceError(error: unknown): SourceError {
  if (error instanceof SourceError) return error
  const e = error as {
    code?: string
    message?: string
    response?: {
      status: number
      headers?: Headers
      data?: { error?: { details?: { reason?: string }[] } }
    }
  }
  const status = e?.response?.status
  if (status === 403 && e.response?.headers?.get?.('server') === 'envoy')
    return new SourceError('network')
  if (
    e?.response?.data?.error?.details?.some(
      (d) => d.reason === 'SERVICE_DISABLED',
    )
  )
    return new SourceError('disabled')
  if (status === 429) return new SourceError('quota')
  if (status === 401 || status === 403 || status === 404)
    return new SourceError('permissions')
  if (/timeout|timed out/i.test(e?.message || ''))
    return new SourceError('timeout')
  if (['EAI_AGAIN', 'ENOTFOUND', 'ECONNREFUSED'].includes(e?.code || ''))
    return new SourceError('network')
  if (
    /client_email|private_key|invalid_grant|credential/i.test(e?.message || '')
  )
    return new SourceError('credentials')
  return new SourceError('unavailable')
}

export function sheetId(raw = process.env.GOOGLE_SHEET_ID || '') {
  const value = raw.trim()
  const id =
    /^https:\/\/docs\.google\.com\/spreadsheets\/d\/([\w-]+)(?:[/?#]|$)/.exec(
      value,
    )?.[1] || value
  if (id && !/^[\w-]+$/.test(id)) throw new SourceError('config')
  return id
}

const options = { timeout: 20000, retry: false, redirect: 'manual' as const }
export async function downloadExport(id: string) {
  // No Google cookies or authorization sent. Follow only Google's own XLSX
  // download redirect, never a login page or an arbitrary Location.
  let url = new URL(
    'https://docs.google.com/spreadsheets/d/' +
      encodeURIComponent(id) +
      '/export?format=xlsx',
  )
  for (let i = 0; i < 3; i++) {
    const result = await request<ArrayBuffer>({
      ...options,
      url: url.href,
      responseType: 'arraybuffer',
      maxContentLength: 32 * 1024 * 1024,
      headers: { 'Cache-Control': 'no-cache' },
      validateStatus: (code) => code >= 200 && code < 400,
    })
    if (result.status === 200) {
      const bytes = Buffer.from(result.data)
      if (bytes.length < 4 || bytes.readUInt32LE(0) !== 0x04034b50)
        throw new SourceError('permissions')
      return bytes
    }
    const location = result.headers.get('location')
    if (!location) throw new SourceError('invalid')
    url = new URL(location, url)
    if (
      url.protocol !== 'https:' ||
      url.username ||
      url.password ||
      url.port ||
      !(
        url.hostname === 'docs.google.com' ||
        url.hostname.endsWith('.googleusercontent.com')
      )
    )
      throw new SourceError('permissions')
  }
  throw new SourceError('invalid')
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
export async function readApi(id: string) {
  const credentials = process.env.GOOGLE_SERVICE_ACCOUNT_JSON

  const url = new URL(
    'https://sheets.googleapis.com/v4/spreadsheets/' + encodeURIComponent(id),
  )
  for (const t of tabs) url.searchParams.append('ranges', "'" + t + "'")
  url.searchParams.set(
    'fields',
    'sheets(properties(sheetId,title),data(rowData(values(formattedValue,hyperlink,textFormatRuns(format(link)),effectiveValue(numberValue),effectiveFormat(numberFormat(type))))))',
  )
  const key = process.env.GOOGLE_SHEETS_API_KEY
  if (key) {
    const { data } = await request<ResponseBook>({
      ...options,
      url: url.href,
      headers: { 'X-Goog-Api-Key': key },
    })
    return parseApi(data)
  }
  let auth: GoogleAuth
  try {
    auth = new GoogleAuth({
      credentials: credentials ? JSON.parse(credentials) : undefined,
      scopes: ['https://www.googleapis.com/auth/spreadsheets.readonly'],
    })
    await auth.getClient()
  } catch {
    throw new SourceError('credentials')
  }
  const { data } = await auth.request<ResponseBook>({
    ...options,
    url: url.href,
  })
  return parseApi(data)
}
export function parseApi(data: ResponseBook) {
  try {
    return parse(
      data.sheets.map((s) => ({
        name: s.properties.title,
        gid: s.properties.sheetId,
        links: (s.data?.[0]?.rowData || []).map(
          (r) =>
            r.values?.map(
              (cell) =>
                cell.hyperlink ||
                cell.textFormatRuns?.find((run) => run.format?.link?.uri)
                  ?.format?.link?.uri ||
                '',
            ) || [],
        ),
        rows: (s.data?.[0]?.rowData || []).map(
          (r) => r.values?.map(googleText) || [],
        ),
      })),
      'Live',
    )
  } catch {
    throw new SourceError('invalid')
  }
}
