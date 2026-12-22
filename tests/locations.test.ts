import assert from 'node:assert/strict'
import test from 'node:test'
import { project } from '../lib/adapter'
import { demo } from '../lib/demo'
import { cityLocation, locate } from '../lib/locations'
import { research } from '../lib/research'

test('each demo company is locatable and searchable by headquarters', () => {
  const data = project(demo())
  for (const row of data.book.Companies) {
    row.location = locate(row.v, {})
    assert.equal(row.location?.precision, 'city')
  }
  const db = research(data)
  assert.equal(db.results({ q: 'Pittsburgh' })[0].id, 'OEM')
  assert.equal(db.results({ q: 'Pittsburgh', hq: 'Germany' }).length, 0)
})

test('headquarters matching distinguishes states, postal codes, and similar names', () => {
  const west = cityLocation('Example Road, Newark, CA 94560, USA', 'US')!
  const east = cityLocation('Newark, NJ 07102, USA', 'USA')!
  assert.ok(west.lng < -120 && east.lng > -80)
  assert.equal(
    cityLocation('8001 Zürich, Switzerland', 'Switzerland')?.city,
    'Zürich',
  )
  assert.equal(cityLocation('Union City, CA, USA', 'US')?.city, 'Union City')
  assert.equal(
    cityLocation('Suzhou, Jiangsu 215000, China', 'China')?.city,
    'Suzhou',
  )
  assert.equal(cityLocation('Unrecognized location', 'US'), undefined)
  assert.equal(locate({ hq: 'Japan', sites: 'Tokyo' }, {}), undefined)
})

test('sheet coordinates override the address cache, stale addresses cannot reuse pins', () => {
  const v = { address: 'Demo Way, San Jose, CA, USA', hq: 'US' }
  const point = {
    city: 'San Jose',
    lat: 37.33,
    lng: -121.9,
    precision: 'street',
  } as const
  const cache = { [v.address]: point }
  assert.deepEqual(locate(v, cache), point)
  assert.equal(
    locate({ ...v, address: 'Other Road, San Jose, CA, USA' }, cache)
      ?.precision,
    'city',
  )
  assert.equal(
    locate({ ...v, latitude: '91', longitude: '-121.8' }, cache),
    point,
  )
  assert.equal(
    locate({ ...v, latitude: '37.2', longitude: '-121.8' }, cache)?.precision,
    'coordinates',
  )
})

test('street and building matches must pass country, distance, rank and house number checks', async () => {
  const { selectMatch } = await import('../lib/geocoder')
  const center = cityLocation('San Jose, CA, USA', 'United States')
  const query = '123 Demo Road, San Jose, CA'
  const hit = {
    lat: '37.34',
    lon: '-121.89',
    place_rank: 30,
    address: { country_code: 'us', road: 'Demo Road', house_number: '123' },
  }
  assert.equal(selectMatch([hit], query, 'US', center)?.precision, 'building')
  assert.equal(
    selectMatch(
      [
        {
          ...hit,
          place_rank: 26,
          address: { country_code: 'us', road: 'Demo Road' },
        },
      ],
      query,
      'US',
      center,
    )?.precision,
    'street',
  )
  assert.equal(
    selectMatch([{ ...hit, place_rank: 16 }], query, 'US', center),
    null,
  )
  assert.equal(selectMatch([{ ...hit, lat: '40' }], query, 'US', center), null)
  assert.equal(selectMatch([hit], query, 'CA', center), null)
  assert.equal(selectMatch([hit], '1234 Demo Road', 'US', center), null)
})
