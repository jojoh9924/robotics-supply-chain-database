import cities from 'cities.json'
import { readFile } from 'node:fs/promises'
import { country, type Row, type Headquarters } from './schema'

type City = (typeof cities)[number]
const key = (s: string) =>
  s
    .normalize('NFD')
    .replace(/\p{Mark}/gu, '')
    .toLowerCase()
    .replace(/[^\p{L}0-9]/gu, '')
const regions = new Intl.DisplayNames(['en'], { type: 'region' })
const codes = new Map<string, string>()
const index = new Map<string, City[]>()
for (const city of cities) {
  const iso = city.country
  if (!codes.has(iso)) {
    codes.set(iso, iso)
    codes.set(key(regions.of(iso) || iso), iso)
  }
  const name = iso + key(city.name)
  const matches = index.get(name)
  if (matches) matches.push(city)
  else index.set(name, [city])
}
export function countryCode(hq: string) {
  const name = country(hq)
  return codes.get(name.toUpperCase()) || codes.get(key(name))
}

// Prefer an unambiguous municipality, using state codes where names repeat.
const aliases: Record<string, string> = {
  DEcologne: 'Köln',
  DEgerlingenschillerhohe: 'Gerlingen',
  DKodenses: 'Odense',
}
const divisions: Record<string, string> = {
  AUWA: '08',
  AUVIC: '07',
  CABC: '02',
  CAON: '08',
  CAQC: '10',
  CNjiangxi: '03',
  CNjiangsu: '04',
  CNguangdong: '30',
  JPtokyo: '40',
  JPkyoto: '22',
}
export function cityLocation(
  address: string,
  hq: string,
): Headquarters | undefined {
  const parts = address
    .split(',')
    .map((v) => v.trim())
    .filter(Boolean)
  const code = countryCode(hq) || countryCode(parts.at(-1) || '')
  if (
    !code ||
    !parts.length ||
    (parts.length === 1 && countryCode(parts[0]) === code)
  )
    return
  if (
    parts.length > 1 &&
    countryCode(parts.at(-1)!.replace(/\s*\(.*\)$/, '')) === code
  )
    parts.pop()
  const region =
    parts
      .at(-1)
      ?.replace(/\s*\d.*$/, '')
      .trim() || ''
  const state = /^[A-Z]{2,3}\b/.exec(parts.at(-1) || '')?.[0] || ''
  const division =
    code === 'US'
      ? state
      : divisions[code + state] || divisions[code + key(region)]
  const fields = parts.slice(-2).reverse()
  if (['US', 'CA', 'AU'].includes(code) && state) fields.shift()
  if (['JP', 'CH'].includes(code)) fields.reverse()
  for (const part of fields) {
    const name = part
      .replace(/^(?:[A-Z]-)?\d[\d -]*\s+/, '')
      .replace(/\s+(?:[A-Z]{1,2}\d[\dA-Z]?\s+\d[A-Z]{2}|\d[\d -]*)$/, '')
      .replace(/\s+City$/i, (match) => (code === 'TW' ? '' : match))
    if (!name) continue
    const normalized = code + key(name)
    if (normalized === 'CNhongkong')
      return { city: 'Hong Kong', lat: 22.32, lng: 114.17, precision: 'city' }
    const lookup = aliases[normalized] || name
    let matches = index.get(code + key(lookup)) || []
    if (division) matches = matches.filter((c) => c.admin1 === division)
    // GeoNames also lists a small town named Shenzhen in western Guangdong.
    if (normalized === 'CNshenzhen' && division === '30')
      matches = matches.filter((c) => Number(c.lng) > 113)
    if (matches.length !== 1) continue
    const city = matches[0]
    return {
      city: city.name,
      lat: Number(city.lat),
      lng: Number(city.lng),
      precision: 'city',
    }
  }
}

export type AddressCache = Record<string, Headquarters | null>
export const cachePath = 'private/geocodes.json'
export async function readLocations(): Promise<AddressCache> {
  try {
    return JSON.parse(await readFile(cachePath, 'utf8'))
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === 'ENOENT') return {}
    throw error
  }
}
function valid(lat: number, lng: number) {
  return (
    Number.isFinite(lat) &&
    Number.isFinite(lng) &&
    Math.abs(lat) <= 90 &&
    Math.abs(lng) <= 180
  )
}
export function locate(
  v: Row['v'],
  cache: AddressCache,
): Headquarters | undefined {
  const city = cityLocation(v.address || '', v.hq)
  const lat = Number(v.latitude),
    lng = Number(v.longitude)
  if (v.latitude?.trim() && v.longitude?.trim() && valid(lat, lng))
    return { lat, lng, city: city?.city || '', precision: 'coordinates' }
  const point = cache[v.address]
  if (point && valid(point.lat, point.lng)) return point
  return city
}
