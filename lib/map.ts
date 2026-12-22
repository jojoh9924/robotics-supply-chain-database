import { geoMercator } from 'd3-geo'
import { zoomIdentity, type ZoomTransform } from 'd3-zoom'

// Both the local atlas and the XYZ street tiles use the same Web Mercator plane.
const world = 1000
const tileSize = 256
export const projection = geoMercator()
  .scale(world / (2 * Math.PI))
  .translate([world / 2, world / 2])

export const mapScale = (level: number) => (tileSize * 2 ** level) / world
export const maxScale = mapScale(19)
export const streetScale = mapScale(17)

// The Companies sheet reports USD millions, sometimes with thousands separators.
export function revenueMillions(raw = '') {
  const value = raw.trim().replace(/^\$\s*/, '')
  if (!/^(?:\d+|\d{1,3}(?:,\d{3})+)(?:\.\d+)?$/.test(value)) return null
  const amount = Number(value.replaceAll(',', ''))
  return Number.isFinite(amount) ? amount : null
}

// Keep the scale fixed across filters. A reported zero is distinct from N/A.
export function pinDiameter(millions: number | null) {
  if (millions === null) return 8
  return Math.min(32, 10 + 3 * Math.log10(1 + millions))
}

export function centerOn(
  x: number,
  y: number,
  w: number,
  h: number,
  scale: number,
) {
  return zoomIdentity
    .translate(w / 2, h / 2)
    .scale(scale)
    .translate(-x, -y)
}

export function visibleTiles(
  view: ZoomTransform,
  width: number,
  height: number,
) {
  const level = Math.min(
    19,
    Math.max(0, Math.round(Math.log2((view.k * world) / tileSize))),
  )
  const count = 2 ** level
  const step = world / count
  const size = step * view.k
  const tiles = []
  const right = Math.min(count, Math.ceil((width - view.x) / size))
  const bottom = Math.min(count, Math.ceil((height - view.y) / size))
  for (let x = Math.max(0, Math.floor(-view.x / size)); x < right; x++) {
    for (let y = Math.max(0, Math.floor(-view.y / size)); y < bottom; y++) {
      tiles.push({
        path: level + '/' + x + '/' + y + '.png',
        x: x * step,
        y: y * step,
        step,
      })
    }
  }
  return tiles
}
