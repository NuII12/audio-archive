import { useEffect, useRef, useState } from 'react'
import { supabase } from '../lib/supabase'
import type { Audio, Category, Kind } from '../lib/types'
import { useLibrary } from '../context/Library'

export type Sort = 'trending' | 'popular' | 'played' | 'newest' | 'oldest' | 'alpha' | 'week'
export const SORT_LABELS: Record<Exclude<Sort, 'week'>, string> = { trending: 'Trending', popular: 'Most popular', played: 'Most played', newest: 'Recently added', oldest: 'Oldest first', alpha: 'Alphabetical' }
const SORTS: Record<Sort, [string, boolean]> = {
  trending: ['trend_rank', false], week: ['week_rank', false], popular: ['save_count', false],
  played: ['play_count', false], newest: ['created_at', false], oldest: ['created_at', true], alpha: ['name', true],
}
export interface Query { q?: string; kind?: Kind | 'all'; category?: string; sort: Sort; loud?: boolean; playable?: boolean; featured?: boolean; ids?: string[]; exclude?: string }

const clean = (s: string) => s.replace(/[,()"\\%{}*:]/g, ' ').replace(/\s+/g, ' ').trim()

export async function fetchAudios(q: Query, cats: Category[], from = 0, to = 23): Promise<{ data: Audio[]; count: number }> {
  if (q.ids && !q.ids.length) return { data: [], count: 0 }
  let r = supabase.from('audios').select('*', { count: 'exact' }).eq('status', 'approved')
  if (q.kind && q.kind !== 'all') r = r.eq('kind', q.kind)
  if (q.category) r = r.eq('category_id', q.category)
  if (q.loud) r = r.eq('loud', true)
  if (q.featured) r = r.eq('featured', true)
  if (q.playable) r = r.not('preview_url', 'is', null)
  if (q.ids) r = r.in('id', q.ids)
  if (q.exclude) r = r.neq('id', q.exclude)
  const term = clean(q.q ?? '')
  if (term) {
    const p = `%${term}%`
    const parts = [`name.ilike.${p}`, `artist.ilike.${p}`, `uploader_name.ilike.${p}`, `tags.cs.{${term.toLowerCase().replace(/\s+/g, '-')}}`]
    if (/^\d+$/.test(term)) parts.push(`roblox_id.eq.${term}`)
    const catIds = cats.filter((c) => c.name.toLowerCase().includes(term.toLowerCase())).map((c) => c.id)
    if (catIds.length) parts.push(`category_id.in.(${catIds.join(',')})`)
    r = r.or(parts.join(','))
  }
  const [col, asc] = SORTS[q.sort]
  const { data, error, count } = await r.order(col, { ascending: asc }).order('id').range(from, to)
  if (error) throw new Error(error.message)
  return { data: (data ?? []) as Audio[], count: count ?? 0 }
}

/** Server-side query + paging; refetches silently whenever the realtime channel signals a change. */
export function useAudios(q: Query, pageSize = 24) {
  const { version, categories } = useLibrary()
  const [items, setItems] = useState<Audio[]>([])
  const [total, setTotal] = useState(0)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [limit, setLimit] = useState(pageSize)
  const key = JSON.stringify(q)
  const last = useRef('')
  useEffect(() => { setLimit(pageSize) }, [key, pageSize])
  useEffect(() => {
    let dead = false
    if (last.current !== key) { setLoading(true); last.current = key }
    fetchAudios(q, categories, 0, limit - 1)
      .then((r) => { if (!dead) { setItems(r.data); setTotal(r.count); setError(null); setLoading(false) } })
      .catch((e) => { if (!dead) { setError(e.message); setLoading(false) } })
    return () => { dead = true }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key, limit, version, categories.length])
  return { items, total, loading, error, hasMore: items.length < total, more: () => setLimit((l) => l + pageSize) }
}
