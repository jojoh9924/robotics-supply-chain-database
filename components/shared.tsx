import * as Popover from '@radix-ui/react-popover'
import * as Dialog from '@radix-ui/react-dialog'
import { X, ExternalLink, ArrowUpRight } from 'lucide-react'
import { createContext, useContext, useState, type ReactNode } from 'react'
import { colors } from '@/lib/config'
import { type Row, type Tab } from '@/lib/schema'
import { type State, type Change, type Research } from '@/lib/research'
import { Button } from './ui/button'
export const Context = createContext<{ db: Research; s: State; set: Change }>(
  null!,
)
export const useApp = () => useContext(Context)
export function Menu({
  trigger,
  children,
}: {
  trigger: ReactNode
  children: ReactNode
}) {
  return (
    <Popover.Root>
      <Popover.Trigger asChild>{trigger}</Popover.Trigger>
      <Popover.Portal>
        <Popover.Content
          className="menu panel"
          sideOffset={6}
          align="start"
          collisionPadding={12}
        >
          {children}
        </Popover.Content>
      </Popover.Portal>
    </Popover.Root>
  )
}
export function Sheet({
  title,
  close,
  children,
}: {
  title: string
  close: () => void
  children: ReactNode
}) {
  const [width, resize] = useState(590)
  return (
    <Dialog.Root
      open
      onOpenChange={(o) => {
        if (!o) close()
      }}
    >
      <Dialog.Portal>
        <Dialog.Overlay className="overlay" />
        <Dialog.Content
          aria-describedby={undefined}
          className="sheet"
          style={{ width }}
        >
          <div
            className="grip"
            role="separator"
            aria-label="Resize panel"
            aria-valuenow={width}
            aria-orientation="vertical"
            tabIndex={0}
            onKeyDown={(e) => {
              if (e.key.startsWith('Arrow'))
                resize(
                  Math.max(
                    360,
                    Math.min(
                      window.innerWidth,
                      width + (e.key === 'ArrowLeft' ? 30 : -30),
                    ),
                  ),
                )
            }}
            onPointerDown={(e) =>
              e.currentTarget.setPointerCapture(e.pointerId)
            }
            onPointerMove={(e) => {
              if (e.currentTarget.hasPointerCapture(e.pointerId))
                resize(Math.max(360, window.innerWidth - e.clientX))
            }}
          />
          <header>
            <Dialog.Title>{title}</Dialog.Title>
            <Dialog.Close asChild>
              <Button size="icon" variant="ghost" aria-label="Close">
                <X />
              </Button>
            </Dialog.Close>
          </header>
          <article>{children}</article>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  )
}
export function Edit({ r, tab, id }: { r?: Row; tab?: Tab; id?: string }) {
  const { db } = useApp()
  if (!db.data.analyst) return null
  const t = r?.tab || tab!,
    key = r?.id || id || ''
  if (db.data.mode !== 'Live')
    return (
      <small>
        {t} {key} {r && '· row ' + r.row}
      </small>
    )
  return (
    <a
      className="edit"
      href={'/api/edit?' + new URLSearchParams({ tab: t, id: key })}
      target="_blank"
      rel="noreferrer"
    >
      {key ? 'Edit in Sheets · ' + key : 'Open ' + t}
      <ExternalLink size={12} />
    </a>
  )
}
export function download(name: string, text: string, type = 'text/plain') {
  const a = document.createElement('a')
  a.href = URL.createObjectURL(new Blob([text], { type }))
  a.download = name
  a.click()
  setTimeout(() => URL.revokeObjectURL(a.href), 1000)
}
export function Avatar({ name }: { name: string }) {
  const initials = name
    .replace(/[.,()]/g, '')
    .split(/\s+/)
    .slice(0, 2)
    .map((t) => t[0])
    .join('')
    .toUpperCase()
  const color =
    colors[
      Array.from(name).reduce((n, l) => n + l.charCodeAt(0), 0) % colors.length
    ]
  return (
    <span
      className="avatar"
      style={{ color, background: color + '12', borderColor: color + '28' }}
    >
      {initials}
    </span>
  )
}
export function CompanyLink({ id }: { id: string }) {
  const { db, set } = useApp()
  return (
    <button className="link" onClick={() => set({ company: id }, true)}>
      {db.name(id)} <ArrowUpRight size={13} />
    </button>
  )
}
