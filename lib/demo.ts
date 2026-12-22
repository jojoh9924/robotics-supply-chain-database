import { parse } from './adapter'
import { story } from './config'
import { fields, label, tabs, type Row, type Tab } from './schema'

// Fictional records for a local checkout with no research source.
export function demo() {
  const records: Record<Tab, Row['v'][]> = {
    Companies: [],
    Roles: [],
    Layers: [],
    Categories: [],
    Relationships: [],
    Metrics: [],
    Evidence: [
      {
        evidence: 'DEMO',
        title: 'Fictional training scenario',
        url: 'https://github.com/jojoh9924/robotics-supply-chain-database/blob/main/lib/demo.ts',
        finding:
          'These companies, relationships and operating times illustrate a warehouse robot supply chain.',
        limits: 'Invented examples for local testing only.',
      },
    ],
  }
  const sources = 'DEMO'
  for (const [
    company,
    name,
    hq,
    group,
    layerName,
    categoryName,
    product,
    industryRole,
  ] of [
    [
      'OEM',
      'Juniper Demo Robotics',
      'US',
      'Robots',
      'Mobile robots',
      'Warehouse robots',
      'Cart A and Cart B',
      'Builds two carts with different charging cycles.',
    ],
    [
      'PACK',
      'Lumen Demo Energy',
      'Japan',
      'Components',
      'Power',
      'Battery packs',
      'P8 pack',
      'Assembles packs for both carts.',
    ],
    [
      'CELL',
      'Brook Demo Cells',
      'South Korea',
      'Components',
      'Power',
      'Battery cells',
      'C2 cell',
      'Provides cells for the P8 pack.',
    ],
    [
      'VISION',
      'Pine Demo Optics',
      'Germany',
      'Components',
      'Perception',
      'Depth cameras',
      'D6 camera',
      'Supplies the depth camera for Cart B.',
    ],
    [
      'SITE',
      'Delta Demo Logistics',
      'Canada',
      'Operators',
      'Logistics',
      'Fulfillment',
      'Warehouse operations',
      'Tests Cart B on a picking line.',
    ],
  ]) {
    const layer = layerName === 'Power' ? 'POWER' : company
    const address = (
      {
        OEM: 'Pittsburgh, PA, USA',
        PACK: 'Tokyo, Japan',
        CELL: 'Seoul, South Korea',
        VISION: 'Berlin, Germany',
        SITE: 'Toronto, ON, Canada',
      } as Record<string, string>
    )[company]
    records.Companies.push({
      address,
      company,
      name,
      hq,
      decision: 'Core',
      industryRole,
      sources,
    })
    if (!records.Layers.some((r) => r.layer === layer))
      records.Layers.push({ layer, layerName, group })
    const category = 'K-' + company
    records.Categories.push({ category, layer, categoryName })
    records.Roles.push({
      role: 'R-' + company,
      company,
      layer,
      category,
      product,
      make: 'Make',
      sources,
    })
  }
  for (const [from, to, type, product, model] of [
    ['CELL', 'PACK', 'supplies', 'C2 cell', 'P8'],
    ['PACK', 'OEM', 'supplies', 'P8 pack', 'Cart A'],
    ['PACK', 'OEM', 'supplies', 'P8 pack', 'Cart B'],
    ['VISION', 'OEM', 'supplies', 'D6 camera', 'Cart B'],
    ['SITE', 'OEM', 'deploys', 'Warehouse robot', 'Cart B'],
  ]) {
    records.Relationships.push({
      link: 'L' + records.Relationships.length,
      from,
      to,
      type,
      product,
      model,
      status: type === 'deploys' ? 'Observed' : 'Confirmed production',
      sources,
    })
  }
  // A runs 60 of every 90 minutes. B runs 40 of every 50.
  for (const [key, value, unit] of [
    ['run4', 60, 'min'],
    ['charge4', 30, 'min'],
    ['run5', 40, 'min'],
    ['charge5', 10, 'min'],
    ['window', 24, 'h'],
    ['ceiling4', 16, 'h'],
    ['ceiling5', 19.2, 'h'],
    ['budget', 10 / 3, 'min'],
    ['floor', 18, 'h'],
    ['test', 5, 'min'],
    ['tested', (24 * 40) / 55, 'h'],
    ['parity', 10, 'min'],
  ] as const) {
    records.Metrics.push({
      metric: story.metrics[key],
      company: 'OEM',
      measure: key,
      value: String(value),
      unit,
      period: 'Demo',
      basis: 'Fictional scenario',
      sources,
    })
  }
  return parse(
    tabs.map((name) => ({
      name,
      rows: [
        fields[name].map(label),
        ...records[name].map((r) => fields[name].map((k) => r[k] || '')),
      ],
    })),
    'Demo',
  )
}
