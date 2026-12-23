import test from 'node:test'
import assert from 'node:assert/strict'
import { fields, label, tabs, type Tab, type Row } from '../lib/schema'
import { parse, project, type Grid } from '../lib/adapter'
import { cache, editUrl, snapshot } from '../lib/source'
import { revenueDetail, revenueLabel } from '../lib/revenue'
import { supplyChain } from '../lib/supply-chain'
import {
  compare,
  confirmed,
  exposure,
  flow,
  research,
  summary,
} from '../lib/research'
import { existsSync } from 'node:fs'

function fixture() {
  const grids = tabs.map((name, gid): Grid => ({
    name,
    gid,
    rows: [[], ['Title'], [], [], ['', ...fields[name].map(label)]],
  }))
  function add(tab: Tab, v: Row['v']) {
    grids
      .find((g) => g.name === tab)!
      .rows.push(['', ...fields[tab].map((k) => v[k] || '')])
  }
  add('Companies', {
    company: 'X',
    name: 'Main',
    decision: ' CORE ',
    next: 'Internal check',
    hq: 'US',
    date: '2026-02-30',
  })
  add('Companies', { company: 'W', name: 'Hidden', decision: 'Watch' })
  add('Companies', { company: 'Y', name: 'Excluded', decision: 'Context' })
  add('Relationships', { link: 'outside', from: 'X', to: 'Y' })
  add('Metrics', { metric: 'M', company: 'X', value: '0' })
  return { grids, add }
}
test('supply chain groups count distinct Core companies across roles and layers', () => {
  const { grids, add } = fixture()
  const read = () => supplyChain(research(project(parse(grids))))
  assert.equal(read().unassigned.companies.length, 1)
  add('Companies', { company: 'Z', name: 'Another', decision: 'Core' })
  add('Companies', { company: 'U', name: 'Unmapped', decision: 'Core' })
  add('Layers', { layer: 'B', group: 'Parts', layerName: 'Motors' })
  add('Layers', { layer: 'A', group: 'Parts', layerName: 'Drives' })
  add('Layers', { layer: 'F', group: 'Assembly', layerName: 'Robots' })
  add('Layers', { layer: 'G', group: 'Assembly', layerName: 'Tools' })
  add('Categories', { category: 'D', layer: 'A' })
  add('Roles', { role: '1', company: 'X', layer: 'B' })
  add('Roles', { role: '2', company: 'X', layer: 'B' })
  add('Roles', { role: '3', company: 'X', category: 'D' })
  add('Roles', { role: '4', company: 'X', layer: 'F' })
  add('Roles', { role: '5', company: 'Z', layer: 'B' })
  add('Roles', { role: '6', company: 'U', layer: 'missing' })
  add('Roles', { role: '7', company: 'W', layer: 'G' })
  const chain = read()
  assert.deepEqual(
    chain.groups.map((g) => g.name),
    ['Parts', 'Assembly'],
  )
  assert.deepEqual(
    chain.groups[0].layers.map((l) => l.id),
    ['B', 'A'],
  )
  assert.deepEqual(
    chain.groups.map((g) => g.companies.length),
    [2, 1],
  )
  assert.deepEqual(
    chain.layers.map((l) => l.companies.length),
    [2, 1, 1, 0],
  )
  assert.equal(chain.peak, 2)
  assert.deepEqual(chain.memberships.get('X'), new Set(['B', 'A', 'F']))
  assert.deepEqual(
    chain.unassigned.companies.map((c) => c.id),
    ['U'],
  )
  add('Roles', { role: '8', company: 'U', layer: 'G' })
  assert.equal(read().unassigned.companies.length, 0)
})

test('HQ selections filter supply chain members and counts while keeping empty layers', () => {
  const { grids, add } = fixture()
  add('Companies', { company: 'J', name: 'Tokyo', decision: 'Core', hq: 'Japan' })
  add('Companies', { company: 'U', name: 'Unknown', decision: 'Core' })
  add('Layers', { layer: 'A', group: 'Parts' })
  add('Layers', { layer: 'B', group: 'Parts' })
  add('Roles', { role: '1', company: 'X', layer: 'A' })
  add('Roles', { role: '2', company: 'J', layer: 'A' })
  add('Roles', { role: '3', company: 'J', layer: 'B' })
  const db = research(project(parse(grids)))
  const us = supplyChain(db, 'United States')
  assert.deepEqual(us.companies.map((c) => c.id), ['X'])
  assert.deepEqual(us.layers.map((l) => l.companies.length), [1, 0])
  assert.equal(us.peak, 1)
  assert.equal(us.memberships.has('J'), false)
  const both = supplyChain(db, 'United States|Japan')
  assert.equal(both.groups[0].companies.length, 2)
  assert.equal(both.peak, 2)
  assert.equal(both.unassigned.companies.length, 0)
  const unknown = supplyChain(db, 'Unknown')
  assert.equal(unknown.unassigned.companies[0].id, 'U')
  assert.equal(unknown.peak, 1)
  assert.equal(supplyChain(db, '').companies.length, 3)
})

test('annual revenue ranges include lower bounds and separate zero from missing data', () => {
  const { grids, add } = fixture()
  for (const revenue of [
    'na',
    '0',
    '9.99',
    '10',
    '100',
    '1,000',
    '10,000',
    '100,000',
  ]) {
    add('Companies', {
      company: 'C' + revenue,
      name: 'Demo ' + revenue,
      decision: 'Core',
      hq: 'Japan',
      revenue,
    })
  }
  const db = research(project(parse(grids)))
  const amounts = (revenue: string) =>
    db.results({ revenue }).map((c) => c.revenue)
  assert.deepEqual(amounts('under10m'), [0, 9.99])
  assert.deepEqual(amounts('10m'), [10])
  assert.deepEqual(amounts('100m'), [100])
  assert.deepEqual(amounts('1b'), [1000])
  assert.deepEqual(amounts('10b'), [10000])
  assert.deepEqual(amounts('100b'), [100000])
  assert.deepEqual(amounts('na'), [null, null])
  assert.deepEqual(amounts('10m|100b'), [10, 100000])
  assert.equal(db.results({ revenue: 'na', hq: 'Japan' }).length, 1)
  assert.equal(db.valid({ revenue: 'na|unknown|100b' }).revenue, 'na|100b')
  assert.equal(revenueLabel(0), '$0M')
  assert.equal(revenueLabel(null), 'N/A')
  assert.equal(revenueLabel(1234.56), '$1.23B')
  assert.equal(revenueDetail(1234.56), '$1,234.56 million')
})

test('Directory reads and searches the company role independently of strategic relevance', () => {
  for (const header of [
    'Role in the robotics supply chain',
    'Role in the robotics industry',
  ]) {
    const { grids, add } = fixture()
    const headers = grids.find((g) => g.name === 'Companies')!.rows[4]
    headers[headers.indexOf(label('industryRole'))] = header
    add('Companies', {
      company: 'Z',
      name: 'Demo',
      decision: 'Core',
      industryRole: 'Builds motion controllers',
      why: 'Strategic supplier',
    })
    const db = research(project(parse(grids)))
    const matches = db.results({ q: 'MOTION CONTROLLERS' })
    assert.equal(matches.length, 1)
    assert.equal(matches[0].industryRole, 'Builds motion controllers')
    assert.equal(matches[0].record.v.why, 'Strategic supplier')
  }
})

test('refresh additions, stable edits, role and link conjunction, atomic stale fallback', async () => {
  const { grids, add } = fixture()
  const read = cache(async () => parse(grids, 'Live'))
  const first = (await read()).last!
  const initial = project(first)
  assert.deepEqual(initial.limited, ['X'])
  assert.equal(initial.book.Metrics[0].v.value, '0')
  assert.equal(initial.book.Companies.length, 1)
  assert.doesNotMatch(JSON.stringify(initial), /Internal check|Hidden|Excluded/)
  assert.equal(research(initial).results({}).length, 1)
  assert.ok(first.issues.some((i) => i.message.includes('date')))
  assert.equal(project(first, true).book.Companies[0].v.next, 'Internal check')
  add('Companies', {
    company: 'Z',
    name: 'New',
    decision: 'Core',
    hq: 'United States',
  })
  add('Roles', {
    role: 'P',
    company: 'Z',
    category: 'C',
    make: 'buy',
    product: 'Camera',
    sources: 'E',
  })
  add('Roles', { role: 'P2', company: 'Z', category: 'D', make: 'make' })
  add('Evidence', { evidence: 'E', finding: 'Attached' })
  add('Relationships', {
    link: 'A',
    from: 'X',
    to: 'Z',
    type: 'supplies',
    status: 'announced',
    sources: 'E',
  })
  add('Relationships', {
    link: 'B',
    from: 'Z',
    to: 'X',
    type: 'deploys',
    status: 'confirmed in production',
  })
  const next = research(project((await read(true)).last!))
  assert.equal(next.b.Evidence[0].v.finding, 'Attached')
  assert.deepEqual(summary(next.results({})), [2, 2, 1, 2, 0, 0, 1])
  assert.deepEqual(next.options('make'), ['buy', 'make'])
  assert.equal(next.results({ category: 'C', make: 'make' }).length, 0)
  assert.equal(
    next.results({ type: 'supplies', status: 'confirmed in production' })
      .length,
    0,
  )
  assert.equal(next.results({ q: 'Camera' })[0].id, 'Z')
  const g = grids.find((g) => g.name === 'Relationships')!
  g.rows[6][g.rows[4].indexOf(label('status'))] = 'confirmed in production'
  for (const sheet of grids) {
    sheet.rows.splice(5, Infinity, ...sheet.rows.slice(5).reverse())
    sheet.rows.forEach((row) => row.reverse())
  }
  const changed = (await read(true)).last!
  assert.match(editUrl(changed, 'Companies', 'X', 'test'), /range=9:9/)
  assert.equal(summary(research(project(changed)).results({}))[6], 2)
  grids.pop()
  const failed = await read(true)
  assert.equal(failed.stale, true)
  assert.equal(failed.last, changed)
})
test(
  'workbook joins and scope boundaries',
  { skip: !existsSync('private/research.xlsx') },
  async () => {
    const data = await snapshot('private/research.xlsx')
    const db = research(project(data))
    const all = data.book.Relationships
    const row = (id: string) => all.find((r) => r.id === id)!
    assert.equal(confirmed(row('R063')), true)
    assert.equal(confirmed(row('R029')), false)
    assert.deepEqual(flow(row('R025')), ['C026', 'C028'])
    assert.equal(
      exposure(all, 'C027').indirect.some((r) => /Digit (v)?4/.test(r.v.model)),
      false,
    )
    assert.deepEqual(compare(all, 'C002', 'C002', 'M20 Pro', 'X30 Pro'), [
      ['C032'],
      ['C001'],
      ['C003'],
    ])
    assert.ok(db.all.every((c) => !/^https?:/.test(c.name + c.hq)))
    assert.ok(
      [row('R034'), row('R035')].every((r) => r.v.product.includes('RK3588')),
    )
    assert.ok(!db.all.some((c) => ['C002', 'C032'].includes(c.id)))
    assert.ok(db.all.some((c) => !c.roles.length))
    assert.ok(db.results({ q: 'AGLT' }).some((c) => c.id === 'C026'))
    assert.equal(db.b.Metrics.find((r) => r.id === 'M104')?.v.value, '240')
    console.log('Summary', summary(db.results({})))
  },
)

test('component filters display names and keep IDs for matching companies', () => {
  const { grids, add } = fixture()
  add('Categories', {
    category: 'L12-03',
    layer: 'L12',
    categoryName: 'LiDAR',
  })
  add('Roles', { role: 'R1', company: 'X', category: 'L12-03' })
  const headers = grids.find((g) => g.name === 'Categories')!.rows[4]
  const column = headers.indexOf(label('categoryName'))
  for (const header of ['Component type', 'Component name', 'Subcategory']) {
    headers[column] = header
    const db = research(project(parse(grids, 'Live')))
    assert.deepEqual(db.options('category'), ['L12-03'])
    assert.equal(db.title('category', 'L12-03'), 'LiDAR')
    assert.equal(db.results({ category: 'L12-03', q: 'lidar' })[0].id, 'X')
  }
})

test('group, layer and subcategory work separately and narrow dependent choices', () => {
  const { grids, add } = fixture()
  for (const [group, layer, category] of [
    ['Parts', 'A', 'C1'],
    ['Parts', 'B', 'C2'],
    ['Systems', 'D', 'C3'],
  ]) {
    add('Layers', { layer, group })
    add('Categories', { category, layer })
    add('Roles', { role: 'R' + category, company: 'X', category })
  }
  const db = research(project(parse(grids, 'Live')))
  assert.deepEqual(db.options('layer', { group: 'Parts' }), ['A', 'B'])
  assert.deepEqual(db.options('category', { layer: 'A' }), ['C1'])
  assert.equal(db.results({ category: 'C3' })[0].matching.length, 1)
  const selected = { group: 'Parts|Systems', layer: 'A|D', category: 'C1|C3' }
  assert.equal(db.results(selected)[0].matching.length, 2)
  assert.deepEqual(db.valid({ ...selected, group: 'Parts' }), {
    group: 'Parts',
    layer: 'A',
    category: 'C1',
  })
})

test('local demo has a complete fictional directory, network and chart inputs', async () => {
  const { demo } = await import('../lib/demo')
  const { story } = await import('../lib/config')
  const sample = demo()
  assert.equal(sample.mode, 'Demo')
  assert.deepEqual(sample.issues, [])
  const db = research(project(sample))
  assert.equal(db.all.length, 5)
  assert.ok(db.all.every((c) => c.name.includes('Demo') && c.links.length))
  for (const id of Object.values(story.metrics)) {
    const metric = db.b.Metrics.find((r) => r.id === id)
    assert.ok(metric?.v.value && Number.isFinite(Number(metric.v.value)))
  }
})
