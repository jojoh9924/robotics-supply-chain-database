import { request } from 'gaxios'
import { DomUtils, parseDocument } from 'htmlparser2'
import { parse, type Grid } from './adapter'
import { norm, tabs, type Tab } from './schema'
import { SourceError } from './sheets'

// The shared HTML view preserves mixed-type headers and physical row numbers.
// Only extract text and link targets. Never render or run Google's markup.
async function readPage(url: string) {
  const response = await request<string>({
    url,
    responseType: 'text',
    redirect: 'manual',
    retry: false,
    timeout: 20000,
    headers: { 'Cache-Control': 'no-cache' },
    validateStatus: (code) => code >= 200 && code < 400,
  })
  if (response.status !== 200) throw new SourceError('permissions')
  if (!response.data.includes('</html>')) throw new SourceError('invalid')
  return response.data
}

function linkTarget(href: string) {
  try {
    let target = new URL(href)
    if (target.hostname === 'www.google.com' && target.pathname === '/url') {
      target = new URL(target.searchParams.get('q') || '')
    }
    return ['http:', 'https:'].includes(target.protocol) ? target.href : ''
  } catch {
    return ''
  }
}

export function sharedGrid(name: Tab, gid: number, html: string): Grid {
  const rows: string[][] = [],
    links: string[][] = []
  const doc = parseDocument(html)
  for (const tr of DomUtils.getElementsByTagName('tr', doc.children)) {
    const header = DomUtils.getElementsByTagName('th', tr.children, false)[0]
    const match = /^(\d+)R(\d+)$/.exec(header?.attribs.id || '')
    if (!match) continue // column letters or frozen-pane separator
    const index = Number(match[2])
    if (
      Number(match[1]) !== gid ||
      index >= 10000000 ||
      rows[index] ||
      Number(DomUtils.textContent(header)) !== index + 1
    )
      throw new SourceError('invalid')
    const values: string[] = [],
      urls: string[] = []
    for (const td of DomUtils.getElementsByTagName('td', tr.children, false)) {
      if (td.attribs.class?.split(' ').includes('freezebar-cell')) continue
      const link = DomUtils.getElementsByTagName('a', td.children)[0]
      if (link?.attribs.href)
        urls[values.length] = linkTarget(link.attribs.href)
      values.push(DomUtils.getText(td))
      const span = Number(td.attribs.colspan || 1)
      if (!Number.isInteger(span) || span < 1 || span > 18278)
        throw new SourceError('invalid')
      for (let i = 1; i < span; i++) values.push('')
    }
    rows[index] = values
    links[index] = urls
  }
  return { name, gid, rows, links }
}

export async function readSharedSheet(id: string) {
  const base =
    'https://docs.google.com/spreadsheets/d/' +
    encodeURIComponent(id) +
    '/htmlview'
  const index = await readPage(base)
  // Read only numeric IDs and names. Build requests on our fixed origin,
  // ignoring any supplied destination URL or spreadsheet cell content.
  const entries = [
    ...index.matchAll(
      /items\.push\(\{name:\s*"([^"]+)",\s*pageUrl:\s*"[^"]+",\s*gid:\s*"(\d+)"/g,
    ),
  ]
  const sheets = tabs.map((name) => {
    const matches = entries.filter((m) => norm(m[1]) === norm(name))
    if (matches.length !== 1) throw new SourceError('invalid')
    return { name, gid: Number(matches[0][2]) }
  })
  const grids = await Promise.all(
    sheets.map(async ({ name, gid }) => {
      const page = await readPage(base + '/sheet?headers=true&gid=' + gid)
      return sharedGrid(name, gid, page)
    }),
  )
  try {
    return parse(grids, 'Live')
  } catch {
    throw new SourceError('invalid')
  }
}
