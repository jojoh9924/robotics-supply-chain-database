import type { Headquarters } from './schema'

export type Match = {
  lat: string
  lon: string
  place_rank: number
  address: {
    house_number?: string
    road?: string
    city?: string
    town?: string
    country_code?: string
  }
}

export function selectMatch(
  data: Match[],
  query: string,
  code: string,
  center?: Headquarters,
): Headquarters | null {
  for (const hit of data) {
    const lat = Number(hit.lat),
      lng = Number(hit.lon)
    if (
      !Number.isFinite(lat) ||
      Math.abs(lat) > 90 ||
      Math.abs(lng) > 180 ||
      !Number.isFinite(lng) ||
      hit.address?.country_code?.toUpperCase() !== code
    )
      continue
    if (
      center &&
      Math.hypot(
        lat - center.lat,
        (lng - center.lng) * Math.cos((center.lat * Math.PI) / 180),
      ) > 0.65
    )
      continue
    const house = hit.address.house_number
    if (
      house &&
      !query
        .toLowerCase()
        .split(/[^\p{L}0-9-]+/u)
        .includes(house.toLowerCase())
    )
      continue
    const building = Boolean(house && hit.place_rank === 30)
    if (!building && (!hit.address.road || hit.place_rank < 26)) continue
    return {
      lat,
      lng,
      city: center?.city || hit.address.city || hit.address.town || '',
      precision: building ? 'building' : 'street',
    }
  }
  return null
}
