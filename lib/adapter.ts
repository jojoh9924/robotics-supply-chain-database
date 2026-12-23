import {
  aliases,
  fields,
  ids,
  isCore,
  iso,
  label,
  norm,
  split,
  tabs,
  unique,
  type Book,
  type Data,
  type Issue,
  type Meta,
  type Row,
  type Tab,
} from './schema'
export type Grid = {
  name: string
  gid?: number
  rows: string[][]
  links?: string[][]
}
export type Loaded = {
  // Public snapshots omit relationships with hidden companies.
  limited?: string[]
  book: Book
  issues: Issue[]
  meta: Record<Tab, Meta>
  snapshot?: string
  mode: string
  synced: string
}
function keyFor(tab: Tab, header: string) {
  return (
    fields[tab].find((k) =>
      aliases[k].split('|').some((a) => norm(a) === norm(header)),
    ) || ''
  )
}
export function parse(
  grids: Grid[],
  mode = 'Snapshot',
  snapshot?: string,
): Loaded {
  const book = {} as Book,
    meta = {} as Loaded['meta'],
    issues: Issue[] = []
  for (const tab of tabs) {
    const grid = grids.find((g) => norm(g.name) === norm(tab))
    if (!grid) throw Error('Missing tab ' + tab)
    const index = grid.rows.findIndex((row) =>
      row?.some((h) => keyFor(tab, h) === ids[tab]),
    )
    if (index < 0) throw Error('Missing ' + label(ids[tab]) + ' in ' + tab)
    const line = Array.from(grid.rows[index], (x) => x?.trim() || '')
    const start = line.findIndex(Boolean),
      headers = line.slice(start, line.findLastIndex(Boolean) + 1)
    const keys = headers.map((h) => keyFor(tab, h))
    if (
      tab === 'Companies' &&
      (!keys.includes('decision') || !keys.includes('name'))
    )
      throw Error('Companies requires Decision and Name')
    meta[tab] = { gid: grid.gid, headers, keys, start }
    for (const key of fields[tab])
      if (
        !keys.includes(key) &&
        [
          'company',
          'from',
          'to',
          'type',
          'category',
          'layer',
          'sources',
          'status',
          'url',
          'value',
          'layerName',
          'categoryName',
          'product',
        ].includes(key)
      )
        issues.push({
          tab,
          row: index + 1,
          id: '',
          message: 'Missing header ' + label(key),
        })
    book[tab] = []
    grid.rows.forEach((line, i) => {
      if (i <= index || !line) return
      const v: Row['v'] = {}
      keys.forEach((k, j) => {
        if (k) {
          const href = grid.links?.[i]?.[start + j]
          v[k] = String(line[start + j] ?? '').trim()
          if (k === 'url' && href) v.url = href
          if (k === 'name' && href) v.website = href
        }
      })
      if (!Object.values(v).some(Boolean)) return
      const id = v[ids[tab]]
      book[tab].push({ id, tab, row: i + 1, v })
    })
  }
  if (!book.Companies.some(isCore)) throw Error('No Core records received')
  for (const tab of tabs) {
    const seen = new Set<string>()
    for (const { v, id, row } of book[tab]) {
      const issue = (message: string) => issues.push({ tab, id, row, message })
      if (!id) issue('Missing ID')
      else if (seen.has(id)) issue('Duplicate ID')
      seen.add(id)
      for (const key of ['date', 'asof', 'published', 'accessed', 'effective'])
        if (v[key] && !iso(v[key]))
          issue('Check date · ' + label(key) + ' · ' + v[key])
      for (const [key, target] of Object.entries({
        company: 'Companies',
        from: 'Companies',
        to: 'Companies',
        category: 'Categories',
        layer: 'Layers',
      }) as [string, Tab][]) {
        if (
          tab !== target &&
          fields[tab].includes(key) &&
          !book[target].some((r) => r.id && r.id === v[key])
        )
          issue('Broken ' + label(key) + ' · ' + (v[key] || 'blank'))
      }
      if (fields[tab].includes('sources') && !split(v.sources).length)
        issue('Missing evidence')
      for (const source of split(v.sources))
        if (!book.Evidence.some((r) => r.id === source))
          issue('Missing evidence · ' + source)
      if (tab === 'Evidence') {
        if (!/^https?:\/\//i.test(v.url)) issue('Missing source URL')
        for (const ref of split(v.linked))
          if (!tabs.some((t) => book[t].some((r) => r.id === ref)))
            issue('Unresolved linked ID · ' + ref)
      }
      if (
        tab === 'Companies' &&
        (!v.decision || !book.Roles.some((r) => r.v.company === id))
      )
        issue('Unclassified company')
      if (
        tab === 'Roles' &&
        book.Categories.some(
          (c) => c.id === v.category && c.v.layer !== v.layer,
        )
      )
        issue('Category and layer disagree')
    }
  }
  return {
    book,
    meta,
    issues,
    snapshot,
    mode,
    synced: new Date().toISOString(),
  }
}
export function project(data: Loaded, analyst = false): Data {
  const { book, mode, synced, snapshot } = data
  const companies = book.Companies.filter((r) => r.id && isCore(r))
  const eligible = new Set(companies.map((r) => r.id))
  const names = new Set(
    book.Companies.filter((r) => !eligible.has(r.id))
      .map((r) => r.v.name)
      .filter(Boolean),
  )
  const publicBook: Book = {
    ...book,
    Companies: companies,
    Roles: book.Roles.filter((r) => eligible.has(r.v.company)),
    Metrics: book.Metrics.filter((r) => eligible.has(r.v.company)),
    Relationships: book.Relationships.filter(
      (r) => eligible.has(r.v.from) && eligible.has(r.v.to),
    ),
  }
  const limited =
    data.limited ??
    unique(
      book.Relationships.flatMap(({ v }) =>
        [v.from, v.to].filter(
          (id) =>
            eligible.has(id) && (!eligible.has(v.from) || !eligible.has(v.to)),
        ),
      ),
    )
  const refs = new Set(
    [
      ...companies,
      ...publicBook.Roles,
      ...publicBook.Relationships,
      ...publicBook.Metrics,
    ].map((r) => r.id),
  )
  const sources = new Set(
    [
      ...companies,
      ...publicBook.Roles,
      ...publicBook.Relationships,
      ...publicBook.Metrics,
    ].flatMap((r) => split(r.v.sources)),
  )
  publicBook.Evidence = book.Evidence.filter(
    (r) => sources.has(r.id) || split(r.v.linked).some((id) => refs.has(id)),
  )
  // Preserve factual source prose, but never return hidden entity records or their ID lists.
  for (const tab of tabs) {
    const seen = new Set<string>()
    publicBook[tab] = publicBook[tab]
      .filter((r) => {
        if (!r.id || seen.has(r.id)) return false
        seen.add(r.id)
        return true
      })
      .map((r) => {
        const v = { ...r.v }
        if (!analyst) {
          delete v.next
          delete v.screen
          delete v.decision
          if (names.has(v.parent)) delete v.parent
          if (v.linked)
            v.linked = split(v.linked)
              .filter((id) => refs.has(id))
              .join(', ')
        }
        return { ...r, row: analyst ? r.row : 0, v }
      })
  }
  return {
    book: publicBook,
    mode,
    synced,
    snapshot,
    limited,
    analyst,
    ...(analyst ? { meta: data.meta, issues: data.issues } : {}),
  }
}
