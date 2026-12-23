import type { Company, Research } from './research'
import { readable } from './research'

export type ChainEntry = {
  key: string
  name: string
  description: string
  companies: Company[]
}

export function supplyChain(db: Research, hq = '') {
  // Preserve workbook order and include layers with no recorded companies.
  const companies = db
    .results({ hq })
    .sort((a, b) => a.name.localeCompare(b.name))
  const memberships = new Map(
    companies.map((c) => [
      c.id,
      new Set(
        c.roles.map((role) => role.layer).filter((id) => db.layers.has(id)),
      ),
    ]),
  )
  const layers = db.b.Layers.map(({ id, v }) => {
    const group = v.group || 'Other'
    return {
      key: 'layer:' + id,
      id,
      group,
      name: v.layerName || id,
      description: id + ' · ' + readable(group),
      companies: companies.filter((c) => memberships.get(c.id)!.has(id)),
    }
  })
  const groups = Array.from(new Set(layers.map((l) => l.group)), (group) => {
    const children = layers.filter((l) => l.group === group)
    const members = new Set(children.flatMap((l) => l.companies))
    return {
      key: 'group:' + group,
      name: readable(group),
      description:
        children.length + (children.length === 1 ? ' layer' : ' layers'),
      layers: children,
      companies: companies.filter((c) => members.has(c)),
    }
  })
  const unassigned: ChainEntry = {
    key: 'unassigned',
    name: 'Unassigned companies',
    description: 'No matching layer',
    companies: companies.filter((c) => !memberships.get(c.id)!.size),
  }
  return {
    groups,
    layers,
    companies,
    unassigned,
    memberships,
    peak: Math.max(1, ...layers.map((l) => l.companies.length)),
  }
}
