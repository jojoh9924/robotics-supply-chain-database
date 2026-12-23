import assert from 'node:assert/strict'
import test from 'node:test'
import { project } from '../lib/adapter'
import { createBundle, parseBundle, readBundle } from '../lib/bundle'
import { demo } from '../lib/demo'
import { research } from '../lib/research'
import { tabs } from '../lib/schema'

test('the snapshot excludes hidden records, review fields and workbook metadata', () => {
  const source = demo()
  const first = source.book.Companies[0]
  first.v.next = 'Analyst TODO'
  first.v.website = 'https://example.org/test'
  first.v.latitude = '12.3456'
  first.v.longitude = '34.5678'
  first.v.revenue = '12,345.60'
  source.book.Categories[0].v.screen = 'Private assessment'
  source.meta.Companies.headers.push('Internal instructions')
  source.book.Companies.push({
    ...first,
    id: 'X',
    v: { company: 'X', name: 'Hidden', decision: 'Watch' },
  })
  source.book.Relationships.push({
    id: 'secret',
    tab: 'Relationships',
    row: 99,
    v: { from: first.id, to: 'X', type: 'supplies' },
  })
  const bundle = createBundle(source)
  assert.doesNotMatch(
    JSON.stringify(bundle),
    /Hidden|secret|Private assessment|Analyst TODO|Internal instructions|"decision"|"meta"|"issues"/,
  )
  const data = project(parseBundle(bundle))
  assert.equal(data.mode, 'Snapshot')
  assert.equal(data.snapshot, source.synced)
  assert.deepEqual(data.limited, [first.id])
  assert.equal(data.book.Companies[0].v.website, first.v.website)
  assert.equal(data.book.Companies[0].v.latitude, first.v.latitude)
  assert.equal(research(data).all[0].revenue, 12345.6)
  assert.deepEqual(createBundle(parseBundle(bundle)), bundle)
})

test('the bundled file provides a populated subscriber directory without any workbook', async () => {
  const source = await readBundle()
  const data = project(source)
  assert.ok(data.snapshot && Number.isFinite(Date.parse(data.snapshot)))
  assert.equal(data.mode, 'Snapshot')
  assert.equal(data.analyst, false)
  assert.ok(research(data).results({}).length > 0)
  for (const tab of tabs) {
    assert.ok(data.book[tab].length, tab)
    assert.equal(data.book[tab].length, source.book[tab].length)
  }
})
