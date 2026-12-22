// Explicit one-time batch for public business addresses only. Never called by the web app.
import { existsSync } from 'node:fs'
import { mkdir, rename, writeFile } from 'node:fs/promises'
import { loadEnvFile } from 'node:process'
import { setTimeout as pause } from 'node:timers/promises'
import { request } from 'gaxios'
import { project } from '../lib/adapter'
import { load } from '../lib/source'
import { cachePath, countryCode, locate, readLocations } from '../lib/locations'
import type { Headquarters } from '../lib/schema'

import { selectMatch, type Match } from '../lib/geocoder'

async function search(address: string, code: string, center?: Headquarters) {
  const query = address
    .replace(/\s*\([^()]*\)\s*$/, '')
    .split(',')
    .map((x) => x.trim())
    .filter(
      (x) =>
        !/^(?:suite |level |unit |floor |#|\d+(?:st|nd|rd|th) floor)/i.test(x),
    )
    .join(', ')
  const { data } = await request<Match[]>({
    url: 'https://nominatim.openstreetmap.org/search',
    params: {
      q: query,
      format: 'jsonv2',
      addressdetails: 1,
      limit: 3,
      countrycodes: code.toLowerCase(),
      'accept-language': 'en',
    },
    headers: {
      'User-Agent':
        'RoboticsSupplyChainDirectory/1.0 (+https://github.com/jojoh9924/robotics-supply-chain-database)',
    },
    timeout: 20000,
    retry: false,
    redirect: 'error',
  })
  return selectMatch(data, query, code, center)
}
async function main() {
  if (!process.argv.includes('--public-addresses'))
    throw Error(
      'Confirm public business addresses only with npm run geocode -- --public-addresses',
    )
  if (existsSync('.env.local')) loadEnvFile('.env.local')
  const cache = await readLocations()
  const data = project(await load())
  await mkdir('private', { recursive: true })
  let requests = 0,
    matches = 0
  for (const { v } of data.book.Companies) {
    const code = countryCode(v.hq)
    if (
      !v.address ||
      !code ||
      Object.hasOwn(cache, v.address) ||
      /city only/i.test(v.address)
    )
      continue
    const center = locate(v, {})
    if (center?.precision === 'coordinates') continue
    if (requests >= 150) break
    if (requests++) await pause(1200)
    const point = await search(v.address, code, center)
    if (point) matches++
    cache[v.address] = point
    await writeFile(cachePath + '.tmp', JSON.stringify(cache), { mode: 0o600 })
    await rename(cachePath + '.tmp', cachePath)
    if (requests % 10 === 0)
      console.log(requests, 'checked,', matches, 'street or building matches')
  }
  console.log(
    requests,
    'checked,',
    matches,
    'new matches. Refresh the app to see updated pins.',
  )
}
main().catch((error) => {
  console.error(
    'Geocoding stopped.',
    error.response?.status ||
      error.code ||
      'Check configuration and --public-addresses confirmation.',
  )
  process.exitCode = 1
})
