import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { supabase } from '../lib/supabase'
import type { Audio } from '../lib/types'
import { usePrefs } from './Prefs'
import { useToast } from './Toast'

interface Ctx {
  current: Audio | null; queue: Audio[]; playing: boolean; loading: boolean; time: number; duration: number
  volume: number; muted: boolean; rate: number; error: string | null
  play: (a: Audio, queue?: Audio[]) => void; toggle: () => void; next: () => void; prev: () => void
  seek: (s: number) => void; setVolume: (v: number) => void; setMuted: (m: boolean) => void; setRate: (r: number) => void; stop: () => void
}
const C = createContext<Ctx>(null as unknown as Ctx)
export const usePlayer = () => useContext(C)

/** Plays only real, user-provided https preview URLs. Roblox asset IDs cannot be streamed outside Roblox. */
export function PlayerProvider({ children }: { children: ReactNode }) {
  const { prefs, set } = usePrefs(); const toast = useToast()
  const el = useRef<HTMLAudioElement | null>(null)
  if (!el.current && typeof Audio !== 'undefined') el.current = new Audio()
  const [current, setCurrent] = useState<Audio | null>(null)
  const [queue, setQueue] = useState<Audio[]>([])
  const [playing, setPlaying] = useState(false)
  const [loading, setLoading] = useState(false)
  const [time, setTime] = useState(0)
  const [duration, setDuration] = useState(0)
  const [muted, setMuted] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const counted = useRef<Record<string, number>>({})
  const st = useRef({ queue, current, autoNext: prefs.autoNext })
  st.current = { queue, current, autoNext: prefs.autoNext }

  const load = useCallback((a: Audio, q: Audio[]) => {
    const e = el.current!
    setCurrent(a); setQueue(q); setError(null); setTime(0); setDuration(a.duration_seconds ?? 0); setLoading(true)
    e.src = a.preview_url!; e.playbackRate = prefs.speed
    e.play().catch(() => { setLoading(false); setPlaying(false) })
    if (!counted.current[a.id] || Date.now() - counted.current[a.id] > 60000) {
      counted.current[a.id] = Date.now()
      supabase.rpc('increment_play', { p_id: a.id }).then(() => {})
    }
  }, [prefs.speed])

  const step = useCallback((dir: 1 | -1) => {
    const { queue: q, current: c } = st.current
    if (!c) return false
    let i = q.findIndex((x) => x.id === c.id)
    while ((i += dir) >= 0 && i < q.length) if (q[i].preview_url) { load(q[i], q); return true }
    return false
  }, [load])

  useEffect(() => {
    const e = el.current; if (!e) return
    const on: [string, () => void][] = [
      ['timeupdate', () => setTime(e.currentTime)],
      ['durationchange', () => isFinite(e.duration) && setDuration(e.duration)],
      ['play', () => setPlaying(true)], ['pause', () => setPlaying(false)],
      ['waiting', () => setLoading(true)], ['canplay', () => setLoading(false)], ['playing', () => setLoading(false)],
      ['ended', () => { if (!(st.current.autoNext && step(1))) setPlaying(false) }],
      ['error', () => { setLoading(false); setPlaying(false); setError('This preview could not be loaded. The link may be broken or blocked.') }],
    ]
    on.forEach(([n, f]) => e.addEventListener(n, f))
    return () => on.forEach(([n, f]) => e.removeEventListener(n, f))
  }, [step])
  useEffect(() => { if (el.current) el.current.volume = prefs.volume }, [prefs.volume])
  useEffect(() => { if (el.current) el.current.muted = muted }, [muted])
  useEffect(() => { if (el.current) el.current.playbackRate = prefs.speed }, [prefs.speed])

  const value = useMemo<Ctx>(() => ({
    current, queue, playing, loading, time, duration, volume: prefs.volume, muted, rate: prefs.speed, error,
    play: (a, q) => {
      if (!a.preview_url) return toast.info('No playable preview for this entry. Roblox audio only plays inside Roblox, so copy the ID instead.')
      if (current?.id === a.id) { playing ? el.current?.pause() : el.current?.play(); return }
      load(a, q?.length ? q : [a])
    },
    toggle: () => { if (!current) return; playing ? el.current?.pause() : el.current?.play() },
    next: () => { if (!step(1)) toast.info('End of queue') },
    prev: () => { if (time > 3 && el.current) { el.current.currentTime = 0 } else if (!step(-1) && el.current) el.current.currentTime = 0 },
    seek: (s) => { if (el.current) { el.current.currentTime = s; setTime(s) } },
    setVolume: (v) => { set({ volume: v }); if (v > 0) setMuted(false) },
    setMuted, setRate: (r) => set({ speed: r }),
    stop: () => { el.current?.pause(); setCurrent(null); setQueue([]) },
  }), [current, queue, playing, loading, time, duration, prefs.volume, prefs.speed, muted, error, load, step, set, toast])
  return <C.Provider value={value}>{children}</C.Provider>
}
