import assert from 'node:assert/strict'
import test from 'node:test'
import { Workbook } from 'exceljs'
import { instance } from 'gaxios'
import { tabs, ids, label } from '../lib/schema'
import { cache, editUrl, load } from '../lib/source'
import { sheetId, sourceError, SourceError, parseApi } from '../lib/sheets'

function table(name: (typeof tabs)[number]) {
  return name === 'Companies'
    ? [
        ['Company ID', 'Name', 'Decision', 'Last checked'],
        ['C1', 'Example', 'Core', ''],
      ]
    : [[label(ids[name])]]
}
function apiFixture() {
  return {
    sheets: tabs.map((title, sheetId) => ({
      properties: { title, sheetId },
      data: [
        {
          rowData: [
            ...Array.from({ length: 4 }, () => ({})),
            ...table(title).map((row, i) => ({
              values: row.map((text, j) =>
                title === 'Companies' && i === 1 && j === 3
                  ? {
                      effectiveValue: { numberValue: 25569 },
                      effectiveFormat: { numberFormat: { type: 'DATE' } },
                    }
                  : {
                      formattedValue: text,
                      hyperlink:
                        text === 'Example' ? 'https://example.org/' : undefined,
                    },
              ),
            })),
          ],
        },
      ],
    })),
  }
}

test('read-only Sheets API preserves row numbers, tab zero, labels, rich links and native dates', () => {
  const book = parseApi(apiFixture())
  assert.equal(book.mode, 'Live')
  const company = book.book.Companies[0]
  assert.equal(company.v.date, '1970-01-01')
  assert.equal(company.v.name, 'Example')
  assert.equal(company.v.website, 'https://example.org/')
  assert.match(editUrl(book, 'Companies', 'C1', 'test'), /gid=0&range=6:6/)
  assert.equal(
    sheetId('https://docs.google.com/spreadsheets/d/a_test-1/edit?gid=8'),
    'a_test-1',
  )
  assert.throws(() => sheetId('https://example.org/file'), SourceError)
  assert.throws(() => parseApi({ sheets: [] }), SourceError)
})
test('link mode follows only Google downloads and rejects login or incomplete responses', async (t) => {
  const previous = process.env
  process.env = {
    ...previous,
    GOOGLE_SHEET_ID: 'test',
    GOOGLE_SHEETS_ACCESS: 'link',
  }
  const original = instance.defaults.fetchImplementation
  t.after(() => {
    process.env = previous
    instance.defaults.fetchImplementation = original
  })
  const workbook = new Workbook()
  for (const name of tabs) workbook.addWorksheet(name).addRows(table(name))
  const bytes = await workbook.xlsx.writeBuffer()
  const hosts: string[] = []
  instance.defaults.fetchImplementation = async (input, init) => {
    const url = new URL(String(input))
    hosts.push(url.hostname)
    assert.equal(init?.redirect, 'manual')
    assert.equal(new Headers(init?.headers).has('authorization'), false)
    if (hosts.length === 1)
      return Response.redirect(
        'https://doc-test-sheets.googleusercontent.com/export',
      )
    return new Response(bytes)
  }
  const data = await load()
  assert.deepEqual(hosts, [
    'docs.google.com',
    'doc-test-sheets.googleusercontent.com',
  ])
  assert.equal(data.mode, 'Live export')
  assert.equal(data.book.Companies[0].id, 'C1')
  assert.throws(() => editUrl(data, 'Companies', 'C1', 'test'))
  instance.defaults.fetchImplementation = async () =>
    Response.redirect('https://accounts.google.com/login')
  await assert.rejects(load(), { reason: 'permissions' })
  instance.defaults.fetchImplementation = async () =>
    new Response('<html>sign in</html>')
  await assert.rejects(load(), { reason: 'permissions' })
})
test('failed first read shows a flagged backup, then recovers and preserves live data', async () => {
  const live = parseApi(apiFixture()),
    backup = { ...live, mode: 'Snapshot', snapshot: '2026-12-21' }
  let allowed = false
  const read = cache(
    async () => {
      if (!allowed) throw new Error('secret data')
      return live
    },
    async () => backup,
  )
  const first = await read()
  assert.equal(first.last, backup)
  assert.equal(first.stale, true)
  assert.doesNotMatch(first.problem!, /secret/)
  allowed = true
  assert.deepEqual(await read(true), {
    last: live,
    stale: false,
    problem: undefined,
  })
  allowed = false
  const failed = await read(true)
  assert.equal(failed.last, live)
  assert.equal(failed.stale, true)
  assert.equal(
    sourceError({
      response: { status: 403, headers: new Headers({ server: 'envoy' }) },
    }).reason,
    'network',
  )
  assert.equal(sourceError({ response: { status: 403 } }).reason, 'permissions')
})
