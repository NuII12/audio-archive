import { useEffect, type ReactNode } from 'react'
import { Link } from 'react-router-dom'
import { Loader2, SearchX, X } from 'lucide-react'
import { cn } from '../lib/util'

export function Highlight({ text, term }: { text: string; term?: string }) {
  const t = term?.trim()
  if (!t) return <>{text}</>
  const i = text.toLowerCase().indexOf(t.toLowerCase())
  if (i < 0) return <>{text}</>
  return <>{text.slice(0, i)}<mark>{text.slice(i, i + t.length)}</mark>{text.slice(i + t.length)}</>
}

export function Modal({ open, onClose, title, children, wide }: { open: boolean; onClose: () => void; title: string; children: ReactNode; wide?: boolean }) {
  useEffect(() => {
    if (!open) return
    const f = (e: KeyboardEvent) => e.key === 'Escape' && onClose()
    addEventListener('keydown', f); return () => removeEventListener('keydown', f)
  }, [open, onClose])
  if (!open) return null
  return (
    <div className="fixed inset-0 z-[90] flex items-end justify-center bg-black/60 p-0 backdrop-blur-sm sm:items-center sm:p-4" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <div role="dialog" aria-modal="true" aria-label={title} className={cn('panel max-h-[92vh] w-full animate-pop overflow-y-auto rounded-b-none p-5 shadow-2xl sm:rounded-xl', wide ? 'sm:max-w-2xl' : 'sm:max-w-md')}>
        <div className="mb-4 flex items-center justify-between"><h2 className="text-lg font-semibold">{title}</h2><button className="btn btn-sm border-transparent" onClick={onClose} aria-label="Close"><X className="h-4 w-4" /></button></div>
        {children}
      </div>
    </div>
  )
}

export function Confirm({ open, title, text, yes = 'Delete', onYes, onNo }: { open: boolean; title: string; text: string; yes?: string; onYes: () => void; onNo: () => void }) {
  return (
    <Modal open={open} onClose={onNo} title={title}>
      <p className="text-sm text-mute">{text}</p>
      <div className="mt-5 flex justify-end gap-2"><button className="btn" onClick={onNo}>Cancel</button><button className="btn btn-danger" onClick={onYes}>{yes}</button></div>
    </Modal>
  )
}

export const Spinner = ({ className }: { className?: string }) => <Loader2 className={cn('h-4 w-4 animate-spin', className)} />

export function Empty({ title, hint, action }: { title: string; hint?: string; action?: { to: string; label: string } }) {
  return (
    <div className="flex flex-col items-center rounded-xl border border-dashed border-line px-6 py-16 text-center">
      <SearchX className="mb-3 h-9 w-9 text-mute" />
      <h3 className="text-lg font-semibold">{title}</h3>
      {hint && <p className="mt-1 max-w-sm text-sm text-mute">{hint}</p>}
      {action && <Link to={action.to} className="btn btn-primary mt-5">{action.label}</Link>}
    </div>
  )
}

export const PageHead = ({ title, sub, right }: { title: string; sub?: string; right?: ReactNode }) => (
  <div className="mb-6 flex flex-wrap items-end justify-between gap-3">
    <div><h1 className="text-3xl font-bold sm:text-4xl">{title}</h1>{sub && <p className="mt-1 max-w-2xl text-sm text-mute">{sub}</p>}</div>{right}
  </div>
)
export const Stat = ({ label, value }: { label: string; value: ReactNode }) => (
  <div className="panel px-4 py-3"><div className="font-display text-2xl font-bold tabular-nums">{value}</div><div className="text-xs text-mute">{label}</div></div>
)
