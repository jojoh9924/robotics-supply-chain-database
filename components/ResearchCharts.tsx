import {
  Bar,
  BarChart,
  CartesianGrid,
  LabelList,
  Line,
  LineChart,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts'
import { Download } from 'lucide-react'
import { story } from '@/lib/config'
import { lookup } from '@/lib/research'
import { download, useApp } from './shared'
import { Metric, Sources } from './Evidence'
import { Button } from './ui/button'

function chartContent(demo: boolean) {
  if (!demo) return story
  const captions = [
    'Cart B charges in ten minutes. Cart A needs thirty.',
    'Over a full day, Cart B could run for 3.2 more hours than Cart A.',
    'Ten extra minutes of waiting per cycle erase Cart B’s advantage.',
  ]
  return {
    ...story,
    title: 'Demo · How much time could faster charging save?',
    charts: story.charts.map((chart, i) => ({
      ...chart,
      title: 'Demo · ' + chart.title,
      caption: captions[i],
      period: 'Fictional scenario',
    })),
  }
}

function exportChart(index: number, demo: boolean) {
  const svg = document.querySelector(
    '#chart' + index + ' svg.recharts-surface',
  ) as SVGSVGElement
  const copy = svg.cloneNode(true) as SVGSVGElement
  const width = svg.getBoundingClientRect().width
  const root = document.createElementNS(svg.namespaceURI, 'svg')
  root.setAttribute('width', '670')
  root.setAttribute('height', '435')
  copy.setAttribute('x', '20')
  copy.setAttribute('y', '72')
  copy.setAttribute('width', '630')
  copy.setAttribute('height', '240')
  copy.setAttribute('viewBox', '0 0 ' + width + ' 226')
  root.appendChild(copy)
  const chart = chartContent(demo).charts[index]
  function add(text: string, y: number, size = 14) {
    const el = document.createElementNS(svg.namespaceURI, 'text')
    el.setAttribute('x', '20')
    el.setAttribute('y', String(y))
    el.setAttribute('font-size', String(size))
    el.textContent = text
    root.appendChild(el)
  }
  root.setAttribute('font-family', 'Arial, sans-serif')
  root.setAttribute('style', 'background:white;color:#172339;font-size:12px')
  add(chart.title, 28, 20)
  add(
    chart.unit +
      ' · ' +
      chart.period +
      (index === 0 ? ' · Blue = run / Teal = charge' : ''),
    54,
  )
  chart.caption
    .match(/.{1,78}(?:\s|$)/g)
    ?.forEach((line, i) => add(line, 335 + i * 19))
  add('Source · ' + chart.refs.map((k) => story.metrics[k]).join(', '), 418, 12)
  download(
    (demo ? 'demo-' : 'digit-') + (index + 1) + '.svg',
    new XMLSerializer().serializeToString(root),
    'image/svg+xml',
  )
}
const palette = ['#2965d9', '#0c998d']
export default function ResearchCharts() {
  const { db } = useApp(),
    demo = db.data.mode === 'Demo',
    content = chartContent(demo),
    first = demo ? 'Cart A' : 'Digit 4',
    second = demo ? 'Cart B' : 'Digit 5',
    metrics = lookup(db.b.Metrics)
  const entries = Object.entries(story.metrics)
  const nums = Object.fromEntries(
    entries.map(([k, id]) => [
      k,
      Number(metrics.get(id)?.v.value?.replaceAll(',', '') || NaN),
    ]),
  )
  if (Object.values(nums).some((v) => !Number.isFinite(v)))
    return (
      <div className="panel empty">
        Story metrics missing or nonnumeric ·{' '}
        {entries
          .filter(([k]) => !Number.isFinite(nums[k]))
          .map(([, id]) => id)
          .join(', ')}
      </div>
    )
  const round = (v: number) => Math.round(v * 100) / 100
  const data: Record<string, string | number>[][] = [
    [
      { name: first + ' · calculated', Run: nums.run4, Charge: nums.charge4 },
      { name: second + ' · target', Run: nums.run5, Charge: nums.charge5 },
    ],
    [
      { name: first, Hours: round(nums.ceiling4) },
      { name: second, Hours: round(nums.ceiling5) },
    ],
    [
      { name: 0, Hours: round(nums.ceiling5) },
      { name: nums.budget, Hours: nums.floor },
      { name: nums.test, Hours: round(nums.tested) },
      { name: nums.parity, Hours: round(nums.ceiling4) },
    ].sort((a, b) => a.name - b.name),
  ]
  const count = [
    content.title,
    ...content.charts.flatMap((c) => [c.title, c.caption]),
  ]
    .join(' ')
    .split(/\s+/).length
  const period = [
    metrics.get(story.metrics.run4)?.v.period,
    metrics.get(story.metrics.run5)?.v.period,
  ].join(' / ')
  return (
    <section className="story">
      <div className="flex justify-between items-center gap-2">
        <h2>{content.title}</h2>
        <small>{count} editorial words</small>
      </div>
      <div className="charts">
        {content.charts.map((cfg, i) => {
          const refs = cfg.refs.map((k) => metrics.get(story.metrics[k])!)
          const axes = (
            <>
              <CartesianGrid vertical={false} stroke="#e1e6ef" />
              <XAxis
                padding={i === 2 ? { left: 17 } : undefined}
                dataKey="name"
                type={i === 2 ? 'number' : 'category'}
                domain={i === 2 ? [0, 'dataMax'] : undefined}
                ticks={i === 2 ? data[2].map((x) => x.name) : undefined}
                tickLine={false}
                axisLine={false}
              />
              <YAxis
                width={31}
                domain={[0, i === 0 ? 'auto' : nums.window]}
                axisLine={false}
                tickLine={false}
              />
              <Tooltip />
            </>
          )
          return (
            <div className="panel chart" key={cfg.title} id={'chart' + i}>
              <div className="flex items-center gap-2">
                <strong>0{i + 1}</strong>
                <h3>{cfg.title}</h3>
                <Button
                  className="ml-auto"
                  size="icon"
                  title="Export SVG"
                  aria-label={'Export ' + cfg.title}
                  onClick={() => exportChart(i, demo)}
                >
                  <Download />
                </Button>
              </div>
              <small>
                {cfg.unit} · {i === 0 && !demo ? period : cfg.period}
              </small>
              <div className="legend">
                {cfg.series.map((key, n) => (
                  <span key={key} style={{ color: palette[n] }}>
                    {key}
                  </span>
                ))}
                {i > 0 && (
                  <span>
                    – –{' '}
                    {i === 1
                      ? 'Target floor · ' + nums.floor + ' h'
                      : first + ' ceiling · ' + nums.ceiling4 + ' h'}
                  </span>
                )}
              </div>
              <ResponsiveContainer width="100%" height={226} minWidth={0}>
                {i < 2 ? (
                  <BarChart data={data[i]} margin={{ top: 25, right: 10 }}>
                    {axes}
                    {cfg.series.map((key, n) => (
                      <Bar
                        key={key}
                        dataKey={key}
                        fill={palette[n]}
                        maxBarSize={54}
                        radius={[4, 4, 0, 0]}
                        isAnimationActive={false}
                      >
                        <LabelList position="top" dataKey={key} />
                      </Bar>
                    ))}
                    {i === 1 && (
                      <ReferenceLine
                        y={nums.floor}
                        stroke="#485879"
                        strokeDasharray="5 4"
                      />
                    )}
                  </BarChart>
                ) : (
                  <LineChart
                    data={data[i]}
                    margin={{ top: 25, right: 22, left: 6 }}
                  >
                    {axes}
                    <ReferenceLine
                      y={nums.ceiling4}
                      stroke="#485879"
                      strokeDasharray="5 4"
                    />
                    <Line
                      dataKey="Hours"
                      stroke={palette[0]}
                      strokeWidth={3}
                      isAnimationActive={false}
                    >
                      <LabelList dataKey="Hours" position="top" offset={9} />
                    </Line>
                  </LineChart>
                )}
              </ResponsiveContainer>
              <p>{cfg.caption}</p>
              <details>
                <summary>Sources · {refs.map((r) => r.id).join(', ')}</summary>
                {refs.map((r) => (
                  <Metric r={r} key={r.id} />
                ))}
                <Sources rows={refs} />
              </details>
            </div>
          )
        })}
      </div>
      <details className="panel study">
        <summary>Methodology and limits</summary>
        {demo ? (
          <p>
            All values are fictional. Daily run time equals 24 hours multiplied
            by run minutes divided by the sum of run, charge and waiting minutes
            per cycle.
          </p>
        ) : (
          <p>
            Daily ceiling = hours in a day × run minutes ÷ (run + charge +
            additional idle minutes). The first chart uses the reported Digit 4
            runtime and run-to-charge ratio to calculate minutes. Digit 5 values
            are design targets. The last panel models waiting outside powered
            runs with no energy loss. It connects workbook scenarios, not field
            measurements. Compare accepted totes per scheduled robot-hour under
            matched loads and docking conditions.
          </p>
        )}
      </details>
    </section>
  )
}
