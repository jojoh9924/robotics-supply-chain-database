import { useState } from 'react'
import { Download, ExternalLink, Network } from 'lucide-react'
import { type Row, label, split, unique } from '@/lib/schema'
import {
  evidence,
  kind,
  model,
  readable,
  style,
  type Company,
} from '@/lib/research'
import { download, Edit, Sheet, useApp } from './shared'
import { Button } from './ui/button'
export function EvidencePanel({ r }: { r: Row }) {
  const { v } = r
  return (
    <div className="evidenceSource">
      <b>
        {r.id} · {v.issuer || v.title || 'Unknown issuer'}
      </b>{' '}
      <Edit r={r} />
      <p>
        {v.locator} {v.published && ' · ' + v.published}
      </p>
      <p>{v.finding || 'No finding recorded'}</p>
      <p className="muted">Limits · {v.limits || 'Not recorded'}</p>
      {(v.policyStatus || v.transaction) && (
        <p>
          <b>{v.policyStatus || 'Status unclear'}</b>{' '}
          {v.effective && ' · Effective ' + v.effective}
          <br />
          {v.transaction}
        </p>
      )}
      <div className="flex flex-wrap items-center gap-2">
        {/^https?:\/\//i.test(v.url) &&
        !/^https?:\/\/(docs|sheets)\.google\.com/i.test(v.url) ? (
          <a href={v.url} target="_blank" rel="noreferrer">
            View source <ExternalLink size={12} />
          </a>
        ) : (
          'Source unavailable'
        )}
        <small>Checked {v.accessed || v.date || '—'}</small>
      </div>
    </div>
  )
}
export function Sources({ rows }: { rows: Row[] }) {
  const { db } = useApp()
  const refs = evidence(db.b, rows)
  const missing = unique(rows.flatMap((r) => split(r.v.sources))).filter(
    (id) => !refs.some((r) => r.id === id),
  )
  return refs.length || missing.length ? (
    <details className="references">
      <summary>
        Evidence ({refs.length}) ·{' '}
        {refs
          .slice(0, 4)
          .map((r) => r.id)
          .join(', ')}
        {refs.length > 4 && '…'}
      </summary>
      {missing.length > 0 && <p>Unresolved · {missing.join(', ')}</p>}
      {refs.map((r) => (
        <EvidencePanel key={r.id} r={r} />
      ))}
    </details>
  ) : (
    <small>No evidence attached</small>
  )
}
export function RelationshipDetails({
  r,
  open = false,
}: {
  r: Row
  open?: boolean
}) {
  const { db } = useApp(),
    { v } = r
  return (
    <details className="relation" open={open}>
      <summary>
        <b>{v.product || r.id}</b> · {model(r) || 'Model unknown'}{' '}
        <span style={{ color: kind(r).color }}>
          {v.status || style(r).label}
        </span>
      </summary>
      <div className="inset">
        <p>
          <b>
            {db.name(v.from)} ({v.from}) {v.type} {db.name(v.to)} ({v.to})
          </b>
        </p>
        <p>
          {r.id} · {kind(r).kind} · {v.asof || 'Date unknown'}
        </p>
        <p>
          Quantity per robot · {v.quantity || 'Unknown'} &nbsp; Confidence ·{' '}
          {v.confidence || 'Unknown'}
        </p>
        <p>{v.scope || 'Scope not recorded'}</p>
        {kind(r).kind === 'Integration' && (
          <small>
            Integration alone does not establish a purchase agreement.
          </small>
        )}
        <Sources rows={[r]} />
        <Edit r={r} />
      </div>
    </details>
  )
}
export function Metric({ r }: { r: Row }) {
  const { v } = r
  return (
    <details className="relation">
      <summary>
        <b>
          {v.measure || r.id} · {v.value || 'Unknown'} {v.unit}
        </b>{' '}
        · {v.period} · {v.basis}
      </summary>
      <div className="inset">
        <p>
          {[r.id, v.segment, v.geo, v.denominator, v.asof]
            .filter(Boolean)
            .join(' · ')}
        </p>
        <p>{v.calc}</p>
        <Sources rows={[r]} />
        <Edit r={r} />
      </div>
    </details>
  )
}
function researchSections(
  c: Company,
  refs: Row[],
  name: (id: string) => string,
) {
  const { v } = c.record
  const policies = refs.filter((e) => e.v.policyStatus || e.v.transaction)
  const region = (pattern: RegExp) =>
    policies
      .filter((e) => pattern.test(e.v.policyStatus))
      .map((e) =>
        [e.id, e.v.policyStatus, e.v.effective, e.v.transaction]
          .filter(Boolean)
          .join(' · '),
      )
      .join('\n')
  const findings = (pattern: RegExp) =>
    refs
      .filter((r) => pattern.test(r.v.topic || ''))
      .map((r) => r.id + ' · ' + r.v.finding)
      .join('\n')
  return {
    Technology: v.technology || v.exposure,
    'Execution milestones': v.milestones || findings(/milestone|execution/i),
    Competition: v.competition || findings(/competit/i),
    'Partners and documented links':
      v.partners ||
      c.links
        .map((l) =>
          [
            l.id,
            name(l.v.from),
            readable(l.v.type),
            name(l.v.to),
            l.v.product,
            model(l),
            l.v.status,
          ].join(' · '),
        )
        .join('\n'),
    'Washington · status and affected transactions':
      v.washington || region(/\bUS\b|United States|Washington/i),
    'Beijing · status and affected transactions':
      v.beijing || region(/China|PRC|Beijing/i),
    'Other policy exposure':
      v.policy ||
      region(/^(?!.*(\bUS\b|United States|Washington|China|PRC|Beijing)).+/i),
    'Analyst judgment · strategic relevance': v.why,
    'Hypothesis · six-month disruption': v.scenario,
  }
}
function Note({ c, rows }: { c: Company; rows: Row[] }) {
  const { db } = useApp(),
    refs = evidence(db.b, rows),
    sections = researchSections(c, refs, db.name)
  const gap = 'Gap · no dedicated evidence recorded'
  function save() {
    const body = Object.entries(sections).map(
      ([key, value]) => '## ' + key + '\n' + (value || gap),
    )
    const records = [...rows, ...refs].map(
      (r) =>
        '### ' +
        r.id +
        ' · ' +
        r.tab +
        '\n' +
        Object.entries(r.v)
          .filter(([k, v]) => k !== 'next' && v)
          .map(([k, v]) => '- ' + label(k) + ' — ' + v)
          .join('\n'),
    )
    download(
      c.id + '-research.md',
      [
        '# ' + c.name,
        ...body,
        '## Source records and limitations',
        ...records,
      ].join('\n\n'),
    )
  }
  return (
    <>
      <Button onClick={save}>
        <Download />
        Export research and sources
      </Button>
      <p>
        Read each rule’s status and effective date before assuming a transaction
        is covered.
      </p>
      {Object.entries(sections).map(([key, value]) => (
        <div className="section" key={key}>
          <h3>{key}</h3>
          <p className="whitespace-pre-line">{value || gap}</p>
        </div>
      ))}
      <h3>Evidence and policy details</h3>
      {refs.map((r) => (
        <EvidencePanel key={r.id} r={r} />
      ))}
    </>
  )
}
export function CompanyDrawer({ c, close }: { c: Company; close: () => void }) {
  const { db, set } = useApp(),
    { v } = c.record
  const [tab, change] = useState('Overview')
  const metrics = db.b.Metrics.filter((r) => r.v.company === c.id)
  const rows = [c.record, ...c.roles, ...c.links, ...metrics]
  return (
    <Sheet title={c.name} close={close}>
      <div className="flex gap-2 items-center flex-wrap">
        <span>
          {[c.id, v.ticker, c.hq, v.date].filter(Boolean).join(' · ')}
        </span>
        <Edit r={c.record} />
        <Button
          className="ml-auto"
          variant="primary"
          onClick={() =>
            set({ company: '', view: 'Network', focus: c.id }, true)
          }
        >
          <Network />
          Explore network
        </Button>
      </div>
      <div className="tabs">
        {['Overview', 'Roles', 'Metrics', 'Research'].map((t) => (
          <button key={t} aria-pressed={tab === t} onClick={() => change(t)}>
            {t}
          </button>
        ))}
      </div>
      {tab === 'Overview' && (
        <>
          <h3>{label('industryRole')}</h3>
          <p>{c.industryRole || 'Not recorded'}</p>
          {v.why && (
            <>
              <h3>{label('why')}</h3>
              <p>{v.why}</p>
            </>
          )}
          <h3>Robotics exposure</h3>
          <p>{v.exposure || 'Unknown'}</p>
          <Sources rows={[c.record]} />
          <div className="section">
            <h3>Six-month interruption · analyst scenario</h3>
            {v.scenario || 'No scenario recorded'}
          </div>
          <p>Aliases · {v.alias || '—'}</p>
          <p>Parent · {v.parent || '—'}</p>
          <p>HQ as reported · {v.hq || '—'}</p>
          {v.address && <p>Headquarters address · {v.address}</p>}
          <p>Production sites · {v.sites || 'Unknown'}</p>
          <h3>Models and relationships</h3>
          {c.links.map((r) => (
            <RelationshipDetails key={r.id} r={r} />
          ))}
          {c.limited && (
            <p>
              Limited coverage · some counterparties are outside the directory.
            </p>
          )}
          {!c.links.length && (
            <p>No documented links in view. Dependencies may still exist.</p>
          )}
          {db.data.analyst && (
            <>
              <h3>Next check</h3>
              <p>{v.next || '—'}</p>
            </>
          )}
        </>
      )}
      {tab === 'Roles' && (
        <>
          {!c.roles.length && 'No roles recorded'}
          {c.roles.map((r) => (
            <div className="section" key={r.id}>
              <b>
                {r.v.product || 'Unknown product'} · {r.make || 'Unknown'}
              </b>
              <p>
                {[
                  r.group,
                  db.title('layer', r.layer),
                  db.title('category', r.category),
                ]
                  .filter(Boolean)
                  .join(' / ')}
              </p>
              <p>{r.v.scope}</p>
              <Sources rows={[r]} />
              <Edit r={r} />
              {db.layers.has(r.layer) && <Edit r={db.layers.get(r.layer)} />}
              {db.cats.has(r.category) && <Edit r={db.cats.get(r.category)} />}
            </div>
          ))}
        </>
      )}
      {tab === 'Metrics' && (
        <>
          {!metrics.length && 'No metrics recorded'}
          {metrics.map((r) => (
            <Metric r={r} key={r.id} />
          ))}
        </>
      )}
      {tab === 'Research' && <Note c={c} rows={rows} />}
    </Sheet>
  )
}
