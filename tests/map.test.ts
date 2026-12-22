import assert from 'node:assert/strict'
import test from 'node:test'
import {
  centerOn,
  pinDiameter,
  projection,
  streetScale,
  visibleTiles,
} from '../lib/map'
import { locate } from '../lib/locations'
import { revenueMillions } from '../lib/revenue'
import { aliases } from '../lib/schema'

test('map reads annual revenue in USD millions and reserves the baseline for unavailable values', () => {
  assert.ok(
    aliases.revenue.split('|').includes('Annual revenue (USD millions)'),
  )
  assert.equal(revenueMillions(' 12,345.67 '), 12345.67)
  assert.equal(revenueMillions('$100.00'), 100)
  assert.equal(revenueMillions('0.00'), 0)
  for (const raw of [
    undefined,
    '',
    ' na ',
    'N/A',
    '—',
    '1,2',
    '-1',
    'unknown',
  ]) {
    assert.equal(revenueMillions(raw), null)
    assert.equal(pinDiameter(revenueMillions(raw)), 8)
  }
  const sizes = [null, 0, 1, 10, 1000, 100000, 500000].map(pinDiameter)
  assert.ok(sizes.every((n, i) => i === 0 || n > sizes[i - 1]))
  assert.ok(pinDiameter(1e12) <= 32)
})

test('a pin and its street tile center on the same sheet location at every screen size', () => {
  for (const [lng, lat] of [
    [-122.41942, 37.77491],
    [139.6503, 35.6762],
    [115.86, -31.95],
    [0, 0],
  ]) {
    const [x, y] = projection([lng, lat])!
    const tileX = ((lng + 180) / 360) * 2 ** 17
    const tileY =
      ((1 - Math.asinh(Math.tan((lat * Math.PI) / 180)) / Math.PI) / 2) *
      2 ** 17
    for (const [w, h] of [
      [355, 340],
      [1200, 709],
    ]) {
      const view = centerOn(x, y, w, h, streetScale)
      const tiles = visibleTiles(view, w, h)
      const center = tiles.find(
        (t) =>
          t.path ===
          '17/' + Math.floor(tileX) + '/' + Math.floor(tileY) + '.png',
      )
      assert.ok(center)
      assert.ok(
        Math.abs(view.applyX(center.x) + (tileX % 1) * 256 - w / 2) < 1e-6,
      )
      assert.ok(
        Math.abs(view.applyY(center.y) + (tileY % 1) * 256 - h / 2) < 1e-6,
      )
      for (const tile of tiles) {
        assert.ok(
          view.applyX(tile.x) < w && view.applyX(tile.x + tile.step) > 0,
        )
        assert.ok(
          view.applyY(tile.y) < h && view.applyY(tile.y + tile.step) > 0,
        )
      }
    }
  }
})

test('two offices in the same city keep distinct pins without rounding', () => {
  const rows = ['-80.003521', '-80.003519'].map((longitude) =>
    locate(
      {
        hq: 'US',
        address: 'Pittsburgh, PA, USA',
        latitude: '40.442589',
        longitude,
      },
      {},
    ),
  )
  assert.deepEqual(
    rows.map((p) => p?.lng),
    [-80.003521, -80.003519],
  )
  assert.ok(
    rows.every((p) => p?.precision === 'coordinates' && p.lat === 40.442589),
  )
})
