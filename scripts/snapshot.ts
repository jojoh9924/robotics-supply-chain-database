import { existsSync } from 'node:fs'
import { mkdir, rename, writeFile } from 'node:fs/promises'
import { loadEnvFile } from 'node:process'
import { bundlePath, createBundle, parseBundle } from '../lib/bundle'
import { load, snapshot } from '../lib/source'
import { sheetId } from '../lib/sheets'
import { tabs } from '../lib/schema'

async function main() {
  if (existsSync('.env.local')) loadEnvFile('.env.local')
  const file = process.argv[2]
  if (!file && !sheetId())
    throw Error('Configure Google Sheets or pass an Excel export path.')
  const source = file ? await snapshot(file) : await load()
  const bundle = createBundle(source)
  const checked = parseBundle(bundle)
  for (const tab of tabs) {
    const count = checked.book[tab].length
    if (source.book[tab].length && !count)
      throw Error('No visible records for ' + tab)
    console.log(tab, count)
  }
  const output = JSON.stringify(bundle, null, 2) + '\n'
  const id = sheetId()
  if (
    (id && output.includes(id)) ||
    /(?:docs|drive)\.google\.com\/|-----BEGIN .*PRIVATE KEY-----/i.test(output)
  )
    throw Error('Review source references before exporting a public snapshot.')
  await mkdir('data', { recursive: true })
  await writeFile(bundlePath + '.tmp', output)
  await rename(bundlePath + '.tmp', bundlePath)
  console.log(
    'Review',
    bundlePath,
    'before committing. It will be public in Git.',
  )
}

main().catch((error) => {
  console.error(error.message)
  process.exitCode = 1
})
