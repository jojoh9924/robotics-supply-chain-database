import { country, unique, iso, split, type Row, type Data } from './schema'
import { relations, styles, filters, type Filter } from './config'
import { revenueBand, revenueBands, revenueMillions } from './revenue'
export type State = Record<string, string>
export type Change = (patch: State, push?: boolean) => void
export const list = (s = '') => s.split('|').filter(Boolean)
export const readable = (s = '') => s.replaceAll('_', ' ')
export const kind = (r: Row) => relations.find((x) => x.match.test(r.v.type))!
export const style = (r: Row) => styles.find((x) => x.match.test(r.v.status))!
export const confirmed = (r: Row) =>
  style(r) === styles[0] && !/^low$/i.test(r.v.confidence)
export const flow = ({ v }: Row) =>
  /^(deploys?|uses?|operates?|buys?|purchases?|sources?|distributes?|resells?|integrates$)/i.test(
    v.type,
  )
    ? [v.to, v.from]
    : [v.from, v.to]
export const model = ({ v }: Row) =>
  [v.model, v.revision].filter(Boolean).join(' · ')
export const lookup = (rows: Row[]) => new Map(rows.map((r) => [r.id, r]))
export const keys = Object.keys(filters) as Filter[]
export const clear = Object.fromEntries([...keys, 'q'].map((k) => [k, '']))
export function research(data: Data) {
  const b = data.book,
    layers = lookup(b.Layers),
    cats = lookup(b.Categories)
  const all = b.Companies.map((record) => {
    const { id, v } = record
    const roles = b.Roles.filter((r) => r.v.company === id).map((r) => {
      const layer = r.v.layer || cats.get(r.v.category)?.v.layer || ''
      return {
        ...r,
        layer,
        group: layers.get(layer)?.v.group,
        category: r.v.category,
        make: r.v.make,
      }
    })
    const links = b.Relationships.filter((r) => flow(r).includes(id))
    const hq = country(v.hq)
    const search = [
      id,
      v.name,
      v.alias,
      v.ticker,
      v.address,
      record.location?.city,
      hq,
      v.parent,
      v.exposure,
      v.industryRole,
      v.why,
      ...roles.flatMap((r) => [
        r.v.product,
        r.v.model,
        cats.get(r.category)?.v.categoryName,
        layers.get(r.layer)?.v.layerName,
      ]),
      ...links.flatMap((r) => [r.v.product, model(r)]),
    ]
      .join(' ')
      .toLowerCase()
    return {
      record,
      id,
      name: v.name || id,
      hq,
      revenue: revenueMillions(v.revenue),
      roles,
      links,
      search,
      industryRole: v.industryRole || '',
      date: iso(v.date),
      count: unique(links.flatMap(flow).filter((key) => key !== id)).length,
      limited: data.limited.includes(id),
    }
  })
  const name = (id: string) => all.find((c) => c.id === id)?.name || id
  const title = (k: Filter, id: string) => {
    if (k === 'revenue')
      return revenueBands.find((band) => band.id === id)?.label ?? id
    return (
      (k === 'layer'
        ? layers.get(id)?.v.layerName
        : k === 'category'
          ? cats.get(id)?.v.categoryName
          : readable(id)) || id
    )
  }
  const options = (k: Filter, s: State = {}) => {
    if (k === 'revenue') return revenueBands.map((band) => band.id)
    const roles = all.flatMap((c) => c.roles)
    const values =
      k === 'hq'
        ? all.map((c) => c.hq || 'Unknown')
        : k === 'type' || k === 'status'
          ? b.Relationships.map((r) => r.v[k])
          : roles
              .filter(
                (r) =>
                  ((k !== 'layer' && k !== 'category') ||
                    !s.group ||
                    list(s.group).includes(r.group || '')) &&
                  (k !== 'category' ||
                    !s.layer ||
                    list(s.layer).includes(r.layer)),
              )
              .map((r) => r[k] || '')
    return unique(values).sort((a, b) => title(k, a).localeCompare(title(k, b)))
  }
  const valid = (s: State) => {
    const patch: State = {}
    for (const k of keys)
      if (s[k])
        patch[k] = list(s[k])
          .filter((v) => options(k, { ...s, ...patch }).includes(v))
          .join('|')
    for (const k of ['company', 'focus', 'compare', 'expand'])
      if (s[k] && !all.some((c) => c.id === s[k])) patch[k] = ''
    return patch
  }
  const results = (s: State) => {
    const ok = (k: Filter, x = '') => !s[k] || list(s[k]).includes(x)
    return all.flatMap((c) => {
      if (
        !ok('hq', c.hq || 'Unknown') ||
        !ok('revenue', revenueBand(c.revenue)) ||
        !c.search.includes((s.q || '').trim().toLowerCase())
      )
        return []
      const roles = c.roles.filter(
        (r) =>
          ok('group', r.group) &&
          ok('layer', r.layer) &&
          ok('category', r.category) &&
          ok('make', r.make),
      )
      if (!roles.length && (s.group || s.layer || s.category || s.make))
        return []
      if (
        (s.type || s.status) &&
        !c.links.some((r) => ok('status', r.v.status) && ok('type', r.v.type))
      )
        return []
      const layerIds = unique(roles.map((r) => r.layer))
      return [
        {
          ...c,
          matching: roles,
          layerIds,
          layer: title('layer', layerIds[0]),
          product: unique(roles.map((r) => r.v.product)).join(', '),
        },
      ]
    })
  }
  return { data, b, all, name, title, options, results, valid, layers, cats }
}
export type Research = ReturnType<typeof research>
export type Company = Research['all'][number]
export type Result = ReturnType<Research['results']>[number]
export function summary(rows: Result[]) {
  const links = [...lookup(rows.flatMap((c) => c.links)).values()]
  return [
    rows.length,
    unique(rows.flatMap((c) => c.matching.map((r) => r.category))).length,
    unique(rows.map((c) => c.hq)).length,
    links.length,
    unique(rows.flatMap((c) => c.layerIds)).length,
    rows.filter((c) => !c.hq).length,
    links.filter(confirmed).length,
  ]
}
export function evidence(b: Data['book'], rows: Row[]) {
  const ids = new Set(rows.map((r) => r.id)),
    explicit = new Set(rows.flatMap((r) => split(r.v.sources)))
  return b.Evidence.filter(
    (e) => explicit.has(e.id) || split(e.v.linked).some((id) => ids.has(id)),
  )
}
// A base model selection may include a comma-qualified observation (e.g. a lab).
// Keep the full source text on each claim and never broaden interruption paths.
export const comparable = (rows: Row[], id: string, selection: string) =>
  rows.filter(
    (r) =>
      flow(r)[1] === id &&
      (!selection ||
        model(r) === selection ||
        model(r).startsWith(selection + ', ')) &&
      !['Ownership', 'Other'].includes(kind(r).kind),
  )
export function compare(
  rows: Row[],
  a: string,
  b: string,
  left = '',
  right = '',
) {
  const inputs = (id: string, m: string) =>
    unique(comparable(rows, id, m).map((r) => flow(r)[0]))
  const first = inputs(a, left),
    second = inputs(b, right)
  return [
    first.filter((id) => second.includes(id)),
    first.filter((id) => !second.includes(id)),
    second.filter((id) => !first.includes(id)),
  ]
}
export function exposure(rows: Row[], id: string) {
  const paths = rows.filter(
    (r) =>
      !['Ownership', 'Other'].includes(kind(r).kind) &&
      !/(compatibility|inferred|historical|termination|unverified|optional)/i.test(
        r.v.status,
      ) &&
      r.v.sources &&
      r.v.confidence?.toLowerCase() !== 'low',
  )
  const direct = paths.filter((r) => flow(r)[0] === id)
  const indirect = paths.filter(
    (r) =>
      flow(r)[1] !== id &&
      direct.some(
        (d) =>
          flow(d)[1] === flow(r)[0] &&
          d.v.product &&
          d.v.product === r.v.product &&
          model(d) &&
          model(d) === model(r) &&
          !/(unknown|unspecified|undisclosed)/i.test(model(r)) &&
          (d.v.revision || /\d/.test(model(d))),
      ),
  )
  return { direct, indirect }
}
