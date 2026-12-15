import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { configured, supabase } from '../lib/supabase'
import type { Category } from '../lib/types'
import { useAuth } from './Auth'
import { usePrefs } from './Prefs'
import { useToast } from './Toast'

interface Ctx { categories: Category[]; catById: (id: string | null) => Category | undefined; version: number; live: boolean }
const C = createContext<Ctx>(null as unknown as Ctx)
export const useLibrary = () => useContext(C)

/**
 * One realtime channel for the shared library. Any change to `audios` or `categories` (from any user)
 * bumps `version` (debounced ~0.6s), which makes every data hook refetch. After a dropped connection
 * Supabase re-joins automatically; on re-subscribe we bump again so nothing is missed.
 */
export function LibraryProvider({ children }: { children: ReactNode }) {
  const [categories, setCategories] = useState<Category[]>([])
  const [version, setVersion] = useState(0)
  const [live, setLive] = useState(false)
  const { prefs } = usePrefs(); const { user } = useAuth(); const toast = useToast()
  const ref = useRef({ notify: prefs.notify, uid: user?.id, info: toast.info })
  ref.current = { notify: prefs.notify, uid: user?.id, info: toast.info }

  const loadCats = useCallback(async () => {
    const { data } = await supabase.from('categories').select('*').order('kind').order('sort_order').order('name')
    if (data) setCategories(data as Category[])
  }, [])

  useEffect(() => {
    if (!configured) return
    loadCats()
    let timer: ReturnType<typeof setTimeout>, first = true
    const bump = () => { clearTimeout(timer); timer = setTimeout(() => setVersion((v) => v + 1), 600) }
    const ch = supabase.channel('aa-live')
      .on('postgres_changes', { event: '*', schema: 'public', table: 'audios' }, (p: any) => {
        if (p.eventType === 'INSERT' && p.new?.status === 'approved' && p.new.submitted_by !== ref.current.uid && ref.current.notify)
          ref.current.info(`New ${p.new.kind === 'sfx' ? 'sound effect' : 'song'}: ${p.new.name}`)
        bump()
      })
      .on('postgres_changes', { event: '*', schema: 'public', table: 'categories' }, () => { loadCats(); bump() })
      .subscribe((s) => {
        setLive(s === 'SUBSCRIBED')
        if (s === 'SUBSCRIBED') { if (!first) { loadCats(); bump() } first = false }
      })
    return () => { clearTimeout(timer); supabase.removeChannel(ch) }
  }, [loadCats])

  const value = useMemo(() => ({ categories, catById: (id: string | null) => categories.find((c) => c.id === id), version, live }), [categories, version, live])
  return <C.Provider value={value}>{children}</C.Provider>
}
