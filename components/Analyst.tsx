import { useState } from 'react'
import { type Tab, tabs } from '@/lib/schema'
import { Edit, Sheet, useApp } from './shared'
import { Button } from './ui/button'
const examples: Record<Tab, string> = {
  Companies: 'C### · Name, Decision, HQ country, Evidence IDs',
  Roles:
    'P### · Company ID, product, Layer ID, Category ID, make or buy, evidence',
  Layers: 'L## · Group and layer name',
  Categories: 'L##-## · Layer ID, subcategory and screening decision',
  Metrics: 'M### · Company ID, metric, period, value, unit, basis, evidence',
  Evidence:
    'E### · Issuer, URL, locator, finding, limits, linked IDs, checked date',
  Relationships:
    'R### · From ID, relationship, To ID, product, revision, status, evidence',
}
export function Analyst({
  quality,
  close,
}: {
  quality: boolean
  close: () => void
}) {
  const { db } = useApp(),
    { issues, meta } = db.data
  const [manual, show] = useState(false)
  const [tab, select] = useState<Tab>('Companies'),
    [from, left] = useState(db.all[0]?.id),
    [to, right] = useState(db.all[1]?.id),
    [type, verb] = useState('supplies'),
    [copied, copy] = useState(false)
  if (!issues || !meta) return null
  const values: Record<string, string> = { from, to, type }
  const template = meta[tab].keys.map((k) => values[k] || '').join('\t')
  return (
    <Sheet title={quality ? 'Data quality' : 'Add record'} close={close}>
      {db.data.mode === 'Snapshot' && (
        <p>
          Snapshot · row numbers refer to the imported file. Enable live sync
          for edit links.
        </p>
      )}
      {quality ? (
        <>
          <p>{issues.length} issues across the workbook</p>
          {issues.map((i, n) => (
            <div key={n} className="section">
              {i.message} · {i.tab} · {i.id || 'No ID'} · row {i.row}
              <br />
              <Edit tab={i.tab} id={/Duplicate/.test(i.message) ? '' : i.id} />
            </div>
          ))}
        </>
      ) : (
        <>
          <select
            aria-label="Record type"
            value={tab}
            onChange={(e) => select(e.target.value as Tab)}
          >
            {tabs.map((t) => (
              <option key={t}>{t}</option>
            ))}
          </select>
          <p>{examples[tab]}</p>
          <p>
            Use a new unique ID. Append inside the table, starting at “
            {meta[tab].headers[0]}”.
          </p>
          {tab === 'Relationships' && (
            <div className="grid gap-2">
              {[from, to].map((id, i) => (
                <label key={i}>
                  {i ? 'To' : 'From'} ID
                  <select
                    value={id}
                    onChange={(e) => {
                      ;(i ? right : left)(e.target.value)
                      copy(false)
                    }}
                  >
                    {db.all.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.id} · {c.name}
                      </option>
                    ))}
                  </select>
                </label>
              ))}
              <select
                aria-label="Verb"
                value={type}
                onChange={(e) => {
                  verb(e.target.value)
                  copy(false)
                }}
              >
                {db.options('type').map((x) => (
                  <option key={x}>{x}</option>
                ))}
              </select>
              <p>
                {db.name(from)} ({from}) {type.replaceAll('_', ' ')}{' '}
                {db.name(to)} ({to})
              </p>
              <Button
                disabled={from === to}
                onClick={async () => {
                  try {
                    await navigator.clipboard.writeText(template)
                    copy(true)
                  } catch {
                    show(true)
                  }
                }}
              >
                {copied
                  ? 'Copied · fill in the remaining cells'
                  : 'Copy aligned row template'}
              </Button>
              {manual && (
                <textarea
                  aria-label="Aligned template"
                  readOnly
                  onFocus={(e) => e.target.select()}
                  value={template}
                />
              )}
            </div>
          )}
          <p>{meta[tab].headers.join(' · ')}</p>
          <Edit tab={tab} />
        </>
      )}
    </Sheet>
  )
}
