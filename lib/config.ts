export const columns = {
  name: 'Company',
  hq: 'HQ',
  revenue: 'Annual revenue',
  layer: 'Supply chain layer',
  product: 'Products / components',
  industryRole: 'Role in the robotics industry',
  count: 'Connections',
}
export type Column = keyof typeof columns
export const defaults = { sort: 'name', hidden: [] as string[] }
export const filters = {
  group: 'Group',
  layer: 'Layer',
  category: 'Component type',
  hq: 'HQ country',
  revenue: 'Annual revenue',
  make: 'Make or buy',
  type: 'Relationship type',
  status: 'Evidence status',
}
export type Filter = keyof typeof filters
export const cards = [
  'Core companies',
  'Components covered',
  'HQ countries',
  'Documented relationships',
]
export const colors = [
  '#2563eb',
  '#07846a',
  '#8549c7',
  '#b65a12',
  '#087da8',
  '#b93b6b',
  '#536588',
]
export const relations = [
  {
    kind: 'Ownership',
    match: /own|subsidiar|invest|parent|acqui/i,
    color: '#64748b',
  },
  { kind: 'Deployment', match: /deploy|operat|uses?\b/i, color: '#087da8' },
  {
    kind: 'Integration',
    match: /integrat|incorporat|feature/i,
    color: '#7945cb',
  },
  {
    kind: 'Manufacturing',
    match: /manufactur|assembl|produc/i,
    color: '#bd6415',
  },
  { kind: 'Distribution', match: /distribut|resell/i, color: '#ac4278' },
  { kind: 'Service', match: /servic|maintain|support/i, color: '#00846b' },
  {
    kind: 'Supply',
    match: /suppl|provid|buy|purchas|source|sell/i,
    color: '#2563eb',
  },
  { kind: 'Other', match: /.*/, color: '#64748b' },
]
export const styles = [
  {
    match: /confirm.*prod|prod.*confirm/i,
    dash: '',
    label: 'Confirmed production',
  },
  { match: /announc/i, dash: '8 4', label: 'Announced' },
  { match: /observ/i, dash: '2 4', label: 'Observed' },
  { match: /.*/, dash: '4 5', label: 'Inferred / other' },
]
export const story = {
  title: 'Can shorter battery cycles keep Digit working longer?',
  metrics: {
    run4: 'M104',
    charge4: 'M105',
    run5: 'M100',
    charge5: 'M101',
    floor: 'M102',
    window: 'M103',
    ceiling4: 'M106',
    ceiling5: 'M107',
    budget: 'M110',
    parity: 'M111',
    test: 'M112',
    tested: 'M113',
  },
  charts: [
    {
      title: 'Shorter runs, faster charging',
      caption:
        'Digit 5 targets a shorter run than Digit 4. Its charging target falls even faster.',
      unit: 'Minutes per cycle',
      period: 'Filing and design targets',
      series: ['Run', 'Charge'],
      refs: ['run4', 'charge4', 'run5', 'charge5'],
    },
    {
      title: 'More time on the floor',
      caption:
        'If every powered minute produces work, faster charging raises the modeled daily ceiling.',
      unit: 'Hours per day',
      period: 'Steady-state scenario',
      series: ['Hours'],
      refs: ['ceiling4', 'ceiling5', 'floor', 'window'],
    },
    {
      title: 'The cost of waiting',
      caption:
        'Each extra minute at the dock erodes that advantage. Matched shifts would show whether faster charging moves more totes.',
      unit: 'Hours per day',
      period: 'Extra minutes per cycle · scenario',
      series: ['Hours'],
      refs: [
        'budget',
        'parity',
        'test',
        'tested',
        'ceiling4',
        'ceiling5',
        'floor',
      ],
    },
  ],
} as const
