// The Companies sheet reports USD millions, sometimes with thousands separators.
export function revenueMillions(raw = '') {
  const value = raw.trim().replace(/^\$\s*/, '')
  if (!/^(?:\d+|\d{1,3}(?:,\d{3})+)(?:\.\d+)?$/.test(value)) return null
  const amount = Number(value.replaceAll(',', ''))
  return Number.isFinite(amount) ? amount : null
}

export function revenueLabel(millions: number | null) {
  if (millions === null) return 'N/A'
  const billions = millions >= 1000
  const value = billions ? millions / 1000 : millions
  return (
    '$' +
    value.toLocaleString('en-US', { maximumFractionDigits: 2 }) +
    (billions ? 'B' : 'M')
  )
}

export function revenueDetail(millions: number | null) {
  return millions === null
    ? 'N/A'
    : '$' + millions.toLocaleString('en-US') + ' million'
}

// Each numeric range includes its lower bound and excludes its upper bound.
export const revenueBands = [
  { id: 'under10m', label: 'Under $10M', upper: 10 },
  { id: '10m', label: '$10M to under $100M', upper: 100 },
  { id: '100m', label: '$100M to under $1B', upper: 1000 },
  { id: '1b', label: '$1B to under $10B', upper: 10000 },
  { id: '10b', label: '$10B to under $100B', upper: 100000 },
  { id: '100b', label: '$100B or more', upper: Infinity },
  { id: 'na', label: 'N/A', upper: null },
]

export function revenueBand(millions: number | null) {
  return revenueBands.find(({ upper }) =>
    upper === null ? millions === null : millions !== null && millions < upper,
  )!.id
}
