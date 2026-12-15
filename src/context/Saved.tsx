import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { configured, supabase } from '../lib/supabase'
import type { Collection } from '../lib/types'
import { useAuth } from './Auth'
import { useToast } from './Toast'

interface Ctx {
  ids: string[]; has: (id: string) => boolean; toggle: (id: string) => Promise<void>
  collections: Collection[]; items: Record<string, string[]>
  createCollection: (n: string) => Promise<void>; deleteCollection: (id: string) => Promise<void>
  addTo: (cid: string, aid: string) => Promise<void>; removeFrom: (cid: string, aid: string) => Promise<void>
}
const C = createContext<Ctx>(null as unknown as Ctx)
export const useSaved = () => useContext(C)
const KEY = 'aa:saved'
const readLocal = (): string[] => { try { return JSON.parse(localStorage.getItem(KEY) || '[]') } catch { return [] } }

/** Signed-in: saved audio lives in Postgres (private via RLS) and syncs live across devices. Anonymous: localStorage fallback, merged into the account on sign-in. */
export function SavedProvider({ children }: { children: ReactNode }) {
  const { user } = useAuth(); const toast = useToast()
  const [ids, setIds] = useState<string[]>([])
  const [collections, setCollections] = useState<Collection[]>([])
  const [items, setItems] = useState<Record<string, string[]>>({})
  const uid = user?.id
  const idsRef = useRef(ids); idsRef.current = ids

  const load = useCallback(async () => {
    if (!uid) { setIds(readLocal()); setCollections([]); setItems({}); return }
    const [s, c, ci] = await Promise.all([
      supabase.from('saved_audios').select('audio_id').order('created_at', { ascending: false }),
      supabase.from('collections').select('id,name').order('created_at'),
      supabase.from('collection_items').select('collection_id,audio_id'),
    ])
    if (s.data) setIds(s.data.map((r: any) => r.audio_id))
    if (c.data) setCollections(c.data as Collection[])
    if (ci.data) { const m: Record<string, string[]> = {}; ci.data.forEach((r: any) => (m[r.collection_id] ||= []).push(r.audio_id)); setItems(m) }
  }, [uid])

  useEffect(() => {
    if (!configured) return
    let cancelled = false
    ;(async () => {
      const local = readLocal()
      if (uid && local.length) {
        await supabase.from('saved_audios').upsert(local.map((audio_id) => ({ user_id: uid, audio_id })), { onConflict: 'user_id,audio_id', ignoreDuplicates: true })
        localStorage.removeItem(KEY)
      }
      if (!cancelled) load()
    })()
    if (!uid) return () => { cancelled = true }
    const ch = supabase.channel(`aa-saved-${uid}`)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'saved_audios', filter: `user_id=eq.${uid}` }, load)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'collections', filter: `user_id=eq.${uid}` }, load)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'collection_items' }, load)
      .subscribe()
    return () => { cancelled = true; supabase.removeChannel(ch) }
  }, [uid, load])

  const fail = (e: { message: string } | null, revert: () => void) => { if (e) { revert(); toast.err(e.message) } }

  const toggle = useCallback(async (id: string) => {
    const was = idsRef.current.includes(id)
    const prev = idsRef.current
    const next = was ? prev.filter((x) => x !== id) : [id, ...prev]
    setIds(next)
    if (!uid) { localStorage.setItem(KEY, JSON.stringify(next)); toast.ok(was ? 'Removed from saved' : 'Saved on this device. Sign in to keep it across devices.'); return }
    const { error } = was
      ? await supabase.from('saved_audios').delete().eq('user_id', uid).eq('audio_id', id)
      : await supabase.from('saved_audios').insert({ user_id: uid, audio_id: id })
    fail(error, () => setIds(prev))
    if (!error) toast.ok(was ? 'Removed from saved' : 'Saved')
  }, [uid, toast])

  const value = useMemo<Ctx>(() => ({
    ids, has: (id) => ids.includes(id), toggle, collections, items,
    createCollection: async (name) => {
      if (!uid) return toast.err('Sign in to create collections')
      const { error } = await supabase.from('collections').insert({ user_id: uid, name: name.trim() })
      error ? toast.err(error.message) : (toast.ok('Collection created'), load())
    },
    deleteCollection: async (id) => { const { error } = await supabase.from('collections').delete().eq('id', id); error ? toast.err(error.message) : (toast.ok('Collection deleted'), load()) },
    addTo: async (cid, aid) => { const { error } = await supabase.from('collection_items').upsert({ collection_id: cid, audio_id: aid }, { onConflict: 'collection_id,audio_id', ignoreDuplicates: true }); error ? toast.err(error.message) : (toast.ok('Added to collection'), load()) },
    removeFrom: async (cid, aid) => { const { error } = await supabase.from('collection_items').delete().eq('collection_id', cid).eq('audio_id', aid); error ? toast.err(error.message) : load() },
  }), [ids, toggle, collections, items, uid, load, toast])
  return <C.Provider value={value}>{children}</C.Provider>
}
