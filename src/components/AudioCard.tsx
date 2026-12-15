import type { ReactNode } from 'react'
import { useNavigate } from 'react-router-dom'
import { Bookmark, Check, Copy, Pause, Play } from 'lucide-react'
import { useState } from 'react'
import type { Audio } from '../lib/types'
import { cn, copyText, fmtDur, fmtNum } from '../lib/util'
import { usePlayer } from '../context/Player'
import { useSaved } from '../context/Saved'
import { useLibrary } from '../context/Library'
import { useToast } from '../context/Toast'
import { Artwork } from './Artwork'
import { Highlight } from './ui'

interface P { a: Audio; list?: Audio[]; view?: 'grid' | 'list'; term?: string; extra?: ReactNode; className?: string }

export function AudioCard({ a, list, view = 'grid', term, extra, className }: P) {
  const nav = useNavigate(), p = usePlayer(), s = useSaved(), { catById } = useLibrary(), toast = useToast()
  const [copied, setCopied] = useState(false)
  const active = p.current?.id === a.id, playing = active && p.playing, saved = s.has(a.id), cat = catById(a.category_id)
  const stop = (f: () => void) => (e: React.MouseEvent) => { e.stopPropagation(); f() }
  const copy = stop(async () => { if (await copyText(String(a.roblox_id))) { setCopied(true); toast.ok(`Copied ${a.roblox_id}`); setTimeout(() => setCopied(false), 1400) } })
  const go = () => nav(`/audio/${a.roblox_id}`)
  const playBtn = (cls: string) => (
    <button aria-label={playing ? 'Pause' : 'Play'} onClick={stop(() => p.play(a, list))} className={cn('flex items-center justify-center rounded-full bg-accent text-accentink shadow-lg transition hover:scale-105', cls)}>
      {playing ? <Pause className="h-4 w-4 fill-current" /> : <Play className="ml-0.5 h-4 w-4 fill-current" />}
    </button>
  )
  const save = (
    <button aria-label={saved ? 'Remove from saved' : 'Save'} aria-pressed={saved} onClick={stop(() => s.toggle(a.id))}
      className={cn('flex h-8 w-8 items-center justify-center rounded-lg border transition active:scale-90', saved ? 'border-accent/50 bg-accent/15 text-accent' : 'border-line bg-surface/80 text-mute hover:text-ink')}>
      <Bookmark className={cn('h-4 w-4 transition', saved && 'scale-110 fill-current')} />
    </button>
  )
  const badges = (
    <div className="flex flex-wrap gap-1">
      {a.featured && <span className="rounded-md bg-accent px-1.5 py-0.5 text-[11px] font-semibold text-accentink">Featured</span>}
      {a.loud && <span className="rounded-md border border-red-500/40 bg-red-500/15 px-1.5 py-0.5 text-[11px] font-medium text-red-400">Loud</span>}
    </div>
  )
  const meta = <>{a.artist || a.uploader_name || 'Unknown'} · {fmtDur(a.duration_seconds)} · {fmtNum(a.play_count)} plays</>

  if (view === 'list')
    return (
      <div onClick={go} className={cn('group flex cursor-pointer items-center gap-3 rounded-xl border border-transparent p-2 transition hover:border-line hover:bg-surface', active && 'border-accent/30 bg-surface', className)}>
        <div className="relative h-14 w-14 shrink-0">
          <Artwork a={a} playing={playing} className="h-full w-full rounded-lg" />
          <div className="absolute inset-0 flex items-center justify-center rounded-lg bg-black/45 opacity-0 transition group-hover:opacity-100">{playBtn('h-8 w-8')}</div>
        </div>
        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-2"><span className="truncate font-medium"><Highlight text={a.name} term={term} /></span>{badges}</div>
          <div className="truncate text-xs text-mute">{meta}</div>
        </div>
        {cat && <span className="chip hidden md:inline-flex">{cat.name}</span>}
        <button onClick={copy} className="btn btn-sm hidden font-mono sm:inline-flex">{copied ? <Check className="h-3.5 w-3.5 text-emerald-400" /> : <Copy className="h-3.5 w-3.5" />}{a.roblox_id}</button>
        {extra}{save}
      </div>
    )

  return (
    <div onClick={go} className={cn('group flex cursor-pointer flex-col rounded-xl border border-transparent p-2 transition duration-200 hover:-translate-y-0.5 hover:border-line hover:bg-surface', active && 'border-accent/30 bg-surface', className)}>
      <div className="relative">
        <Artwork a={a} playing={playing} className="aspect-square w-full rounded-lg" />
        <div className="absolute left-2 top-2">{badges}</div>
        <div className={cn('absolute right-2 top-2 transition', !saved && 'sm:opacity-0 sm:group-hover:opacity-100')}>{save}</div>
        <div className={cn('absolute bottom-2 right-2 transition sm:translate-y-1 sm:opacity-0 sm:group-hover:translate-y-0 sm:group-hover:opacity-100', playing && '!translate-y-0 !opacity-100')}>{playBtn('h-10 w-10')}</div>
      </div>
      <div className="mt-2.5 min-w-0 px-0.5">
        <div className="line-clamp-2 text-sm font-semibold leading-snug"><Highlight text={a.name} term={term} /></div>
        <div className="mt-0.5 truncate text-xs text-mute">{meta}</div>
        <div className="mt-2 flex items-center gap-1.5">
          <button onClick={copy} title="Copy Roblox audio ID" className="inline-flex min-w-0 flex-1 items-center gap-1.5 rounded-md border border-line bg-bg px-2 py-1 font-mono text-xs transition hover:border-accent/50">
            {copied ? <Check className="h-3 w-3 shrink-0 text-emerald-400" /> : <Copy className="h-3 w-3 shrink-0 text-mute" />}<span className="truncate"><Highlight text={String(a.roblox_id)} term={term} /></span>
          </button>
          {cat && <span className="chip max-w-[45%] truncate">{cat.name}</span>}
        </div>
        {extra}
      </div>
    </div>
  )
}
