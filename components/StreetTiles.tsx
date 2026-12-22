import { useEffect, useState } from 'react'
import type { ZoomTransform } from 'd3-zoom'
import { visibleTiles } from '@/lib/map'

export function StreetTiles({
  view,
  w,
  h,
}: {
  view: ZoomTransform
  w: number
  h: number
}) {
  const [tiles, setTiles] = useState<ReturnType<typeof visibleTiles>>([])
  const [failed, fail] = useState(false)
  useEffect(() => {
    // Wait until movement stops. Request only the visible tiles, never prefetch.
    const timer = setTimeout(() => setTiles(visibleTiles(view, w, h)), 200)
    return () => clearTimeout(timer)
  }, [view, w, h])

  if (failed)
    return (
      <div className="tileWarning" role="status">
        Street tiles unavailable.{' '}
        <button className="link" onClick={() => fail(false)}>
          Retry
        </button>
      </div>
    )
  return (
    <div aria-hidden="true" className="streetTiles">
      {tiles.map(({ x, y, step, path }) => {
        const left = Math.round(view.applyX(x)),
          top = Math.round(view.applyY(y))
        const width = Math.round(view.applyX(x + step)) - left
        const height = Math.round(view.applyY(y + step)) - top
        if (
          width > 512 ||
          width < 96 ||
          left >= w ||
          top >= h ||
          left + width <= 0 ||
          top + height <= 0
        )
          return null
        return (
          // Native map tiles are already sized and cached by the browser.
          // eslint-disable-next-line @next/next/no-img-element
          <img
            key={path}
            src={'https://tile.openstreetmap.org/' + path}
            referrerPolicy="origin"
            alt=""
            draggable={false}
            onError={() => fail(true)}
            style={{ left, top, width, height }}
          />
        )
      })}
    </div>
  )
}
