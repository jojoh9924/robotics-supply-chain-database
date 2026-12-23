// Canonical fields. First spelling is used in examples, other spellings are aliases.
export const ids = {
  Companies: 'company',
  Roles: 'role',
  Layers: 'layer',
  Categories: 'category',
  Relationships: 'link',
  Metrics: 'metric',
  Evidence: 'evidence',
} as const
export type Tab = keyof typeof ids
export const tabs = Object.keys(ids) as Tab[]
export const aliases: Record<string, string> = {
  company: 'Company ID|Entity ID',
  role: 'Role ID',
  layer: 'Layer ID',
  category: 'Category ID|Subcategory ID',
  metric: 'Metric ID|Observation ID',
  evidence: 'Evidence ID|Source ID',
  link: 'Link ID|Relationship ID',
  name: 'Name|Company|Company name|Operating entity|Entity|Company / operating entity',
  alias: 'Local name or alias|Aliases|Alias|Other names',
  parent: 'Parent|Parent company',
  ticker: 'Ticker|Listing|Listing / ticker|Ticker / exchange|Exchange: ticker',
  hq: 'HQ country|HQ|Headquarters country',
  address: 'Headquarters address|HQ address|Head office address',
  latitude: 'HQ latitude|Headquarters latitude|Latitude|Lat',
  longitude: 'HQ longitude|Headquarters longitude|Longitude|Lon|Lng',
  revenue: 'Annual revenue (USD millions)|Annual revenue',
  sites: 'Production sites|Production locations|Manufacturing sites',
  decision: 'Decision|Company decision',
  exposure: 'Robotics exposure|Exposure',
  industryRole:
    'Role in the robotics industry|Role in the robotics supply chain',
  why: 'Why it matters|Strategic relevance',
  scenario:
    'Six-month disruption scenario|6 month disruption scenario|6m disruption|6-month disruption|Six month disruption|6 month scenario',
  next: 'Next check|Next checks',
  sources: 'Evidence IDs|Evidence ID(s)|Source IDs|Evidence ID|Evidence',
  date: 'Last checked|Last checked date|Checked on',
  product:
    'Product / service|Product|Product or service|Component|Product / component|Product / component / service',
  make: 'Make or buy|Make / buy|Make / buy status|Make vs buy|Make or buy status',
  scope: 'Role and scope|Scope and limits|Scope|Scope notes|Geographic scope',
  group: 'Group|Group name|Layer group|Supply chain group',
  layerName: 'Layer|Layer name|Supply chain layer',
  categoryName:
    'Component type|Component name|Subcategory|Category|Category name|Subcategory name',
  screen: 'Screening decision|Category decision|Decision',
  from: 'From ID|From company ID',
  to: 'To ID|To company ID',
  type: 'Relationship|Relationship type|Verb',
  model: 'Robot model and revision|Robot model|Model|Robot / model',
  revision: 'Revision|Robot revision|Model revision|Version',
  quantity: 'Quantity|Qty per robot|Qty|Quantity per robot',
  status: 'Evidence status|Status|Evidence tier',
  confidence: 'Confidence|Confidence level',
  asof: 'As of|As of date|Observation date',
  measure: 'Metric|Metric name|Measure',
  value: 'Value|Metric value|Amount',
  unit: 'Units|Unit',
  period: 'Period|Time period',
  segment: 'Reported segment|Original segment|Segment',
  geo: 'Geography or denominator|Geography|Region',
  denominator: 'Denominator',
  basis: 'Basis|Data basis',
  calc: 'Scope or calculation|Calculation notes|Calculation|Formula',
  title: 'Title|Source title|Source',
  url: 'Source URL|URL|Source link|Link',
  issuer: 'Issuer|Publisher|Source issuer',
  locator: 'Document or section|Locator|Page / section|Source locator',
  finding: 'Finding|Findings|What it establishes|What it proves|Key finding',
  limits: 'Limits and uncertainties|Limits|Limitations|What it does not prove',
  published: 'Publication date|Published|Source date|Date published',
  accessed: 'Checked|Accessed|Date accessed|Access date',
  linked: 'Linked IDs|Linked record IDs|Linked company IDs',
  policy: 'Policy|Policy exposure|Policy instrument',
  policyStatus:
    'Jurisdiction and status|Policy status|Rule status|Legal status',
  transaction:
    'Transaction and consequence|Affected transactions|Affected transaction',
  washington: 'Washington|Washington watch',
  beijing: 'Beijing|Beijing watch',
  technology: 'Technology',
  milestones: 'Execution milestones|Milestones',
  competition: 'Competition|Competitors',
  partners: 'Partners',
  effective: 'Effective date',
  topic: 'Topic|Research topic|Evidence type',
}
export const fields: Record<Tab, string[]> = {
  Companies:
    'company name alias parent ticker hq address latitude longitude revenue sites decision exposure industryRole why scenario next sources date technology milestones competition partners policy transaction washington beijing'.split(
      ' ',
    ),
  Roles: 'role company product layer category make scope model sources'.split(
    ' ',
  ),
  Layers: ['layer', 'group', 'layerName'],
  Categories: ['category', 'layer', 'categoryName', 'screen'],
  Relationships:
    'link from type to product model revision quantity status confidence scope sources asof'.split(
      ' ',
    ),
  Metrics:
    'metric company measure value unit period segment geo denominator basis calc sources asof'.split(
      ' ',
    ),
  Evidence:
    'evidence title url issuer locator finding limits published accessed date linked policy policyStatus effective transaction washington beijing topic'.split(
      ' ',
    ),
}
export type Headquarters = {
  city: string
  lat: number
  lng: number
  precision: 'coordinates' | 'building' | 'street' | 'city'
}
export type Row = {
  location?: Headquarters
  id: string
  tab: Tab
  v: Record<string, string>
  row: number
}
export type Book = Record<Tab, Row[]>
export type Meta = {
  gid?: number
  headers: string[]
  keys: string[]
  start: number
}
export type Issue = { tab: Tab; id: string; row: number; message: string }
export type Data = {
  book: Book
  issues?: Issue[]
  meta?: Record<Tab, Meta>
  mode: string
  synced: string
  snapshot?: string
  stale?: boolean
  problem?: string
  limited: string[]
  analyst: boolean
}
export const norm = (s = '') => s.toLowerCase().replace(/[^a-z0-9]/g, '')
export const split = (s = '') => s.split(/[,;|\s]+/).filter(Boolean)
export const unique = (list: string[]) => [...new Set(list.filter(Boolean))]
export const isCore = (r: Row) => r.v.decision?.trim().toLowerCase() === 'core'
export const country = (s = '') =>
  (
    ({
      us: 'United States',
      usa: 'United States',
      unitedstatesofamerica: 'United States',
      uk: 'United Kingdom',
      prc: 'China',
      korearepublicof: 'South Korea',
      southkorea: 'South Korea',
      unitedstates: 'United States',
    }) as Record<string, string>
  )[norm(s)] || (/^(unknown|n\/?a|tbd|[-—?])?$/i.test(s) ? '' : s)
export const label = (key: string) => aliases[key]?.split('|')[0] || key
export function iso(s: string) {
  const match = /^(\d{4})[-/](\d{1,2})[-/](\d{1,2})$/.exec(s)
  const usa = /^(\d{1,2})\/(\d{1,2})\/(\d{4})$/.exec(s)
  const parts = match ? match.slice(1) : usa ? [usa[3], usa[1], usa[2]] : null
  if (!parts) return ''
  const d = parts.map((x) => x.padStart(2, '0')).join('-')
  return Number.isFinite(Date.parse(d)) &&
    new Date(d).toISOString().startsWith(d)
    ? d
    : ''
}
