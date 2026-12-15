import { Link } from 'react-router-dom'
import { Gauge, Info, Pause, Play, SkipBack, SkipForward, Volume1, Volume2, VolumeX, X } from 'lucide-react'
import type { Audio } from '../lib/types'
import { fmtDur } from '../lib/util'
import { usePlayer } from '../context/Player'
import { Artwork } from './Artwork'
import { Spinner } from './ui'

const SPEEDS = [0.5, 0.75, 1, 1.25, 1.5, 2]

export function PlayerControls({ audio, queue }: { audio: Audio; queue?: Audio[] }) {
  const p = usePlayer()
  const active = p.current?.id === audio.id, playing = active && p.playing
  const dur = (active && p.duration) || audio.duration_seconds || 0
  const time = active ? p.time : 0
  if (!audio.preview_url)
    return (
      <div className="flex items-start gap-2 rounded-lg border border-line bg-surface2 p-3 text-sm text-mute">
        <Info className="mt-0.5 h-4 w-4 shrink-0" />
        <span>No playable preview was submitted for this entry. Roblox audio can only be played inside Roblox, so copy the ID and use it in-game.</span>
      </div>
    )
  const multi = (active ? p.queue : queue ?? []).length > 1
  return (
    <div className="space-y-2">
      <div className="flex items-center gap-3">
        <button disabled={!multi || !active} onClick={p.prev} aria-label="Previous" className="btn btn-sm border-transparent"><SkipBack className="h-4 w-4" /></button>
        <button onClick={() => p.play(audio, queue)} aria-label={playing ? 'Pause' : 'Play'} className="flex h-11 w-11 items-center justify-center rounded-full bg-accent text-accentink transition hover:scale-105 active:scale-95">
          {active && p.loading ? <Spinner /> : playing ? <Pause className="h-5 w-5 fill-current" /> : <Play className="ml-0.5 h-5 w-5 fill-current" />}
        </button>
        <button disabled={!multi || !active} onClick={p.next} aria-label="Next" className="btn btn-sm border-transparent"><SkipForward className="h-4 w-4" /></button>
        <span className="w-10 text-right font-mono text-xs tabular-nums text-mute">{fmtDur(time)}</span>
        <input aria-label="Seek" type="range" min={0} max={dur || 1} step={0.1} value={Math.min(time, dur || 1)} disabled={!active || !dur} onChange={(e) => p.seek(+e.target.value)} className="min-w-0 flex-1" />
        <span className="w-10 font-mono text-xs tabular-nums text-mute">{fmtDur(dur || null)}</span>
      </div>
      <div className="flex flex-wrap items-center gap-x-4 gap-y-2 pl-1">
        <div className="flex items-center gap-2">
          <button aria-label={p.muted ? 'Unmute' : 'Mute'} onClick={() => p.setMuted(!p.muted)} className="text-mute hover:text-ink">
            {p.muted || p.volume === 0 ? <VolumeX className="h-4 w-4" /> : p.volume < 0.5 ? <Volume1 className="h-4 w-4" /> : <Volume2 className="h-4 w-4" />}
          </button>
          <input aria-label="Volume" type="range" min={0} max={1} step={0.01} value={p.muted ? 0 : p.volume} onChange={(e) => p.setVolume(+e.target.value)} className="w-24" />
        </div>
        <label className="flex items-center gap-1.5 text-xs text-mute"><Gauge className="h-4 w-4" />
          <select aria-label="Playback speed" value={p.rate} onChange={(e) => p.setRate(+e.target.value)} className="rounded-md border border-line bg-surface px-1.5 py-1 text-xs text-ink">
            {SPEEDS.map((s) => <option key={s} value={s}>{s}x</option>)}
          </select>
        </label>
        {active && p.error && <span className="text-xs text-red-400">{p.error}</span>}
      </div>
    </div>
  )
}

export function PlayerBar() {
  const p = usePlayer()
  if (!p.current) return null
  return (
    <div className="fixed inset-x-0 bottom-0 z-50 animate-up border-t border-line bg-surface/95 backdrop-blur">
      <div className="mx-auto flex max-w-[1400px] items-center gap-4 px-4 py-2.5">
        <Link to={`/audio/${p.current.roblox_id}`} className="flex w-40 min-w-0 shrink-0 items-center gap-3 sm:w-64">
          <Artwork a={p.current} playing={p.playing} className="h-11 w-11 shrink-0 rounded-md" />
          <div className="min-w-0"><div className="truncate text-sm font-semibold">{p.current.name}</div><div className="truncate text-xs text-mute">{p.current.artist || p.current.uploader_name}</div></div>
        </Link>
        <div className="min-w-0 flex-1"><PlayerControls audio={p.current} queue={p.queue} /></div>
        <button onClick={p.stop} aria-label="Close player" className="btn btn-sm border-transparent"><X className="h-4 w-4" /></button>
      </div>
    </div>
  )
}
