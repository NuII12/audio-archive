import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react'
import type { User } from '@supabase/supabase-js'
import { supabase, configured } from '../lib/supabase'
import type { Profile } from '../lib/types'

interface Ctx {
  user: User | null; profile: Profile | null; loading: boolean; isAdmin: boolean
  signIn: (e: string, p: string) => Promise<string | null>
  signUp: (e: string, p: string, u: string) => Promise<string | null>
  signOut: () => Promise<void>; refresh: () => Promise<void>
}
const C = createContext<Ctx>(null as unknown as Ctx)
export const useAuth = () => useContext(C)

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null)
  const [profile, setProfile] = useState<Profile | null>(null)
  const [loading, setLoading] = useState(configured)

  const loadProfile = useCallback(async (id: string | undefined) => {
    if (!id) return setProfile(null)
    const { data } = await supabase.from('profiles').select('*').eq('id', id).maybeSingle()
    setProfile(data as Profile | null)
  }, [])

  useEffect(() => {
    if (!configured) return
    supabase.auth.getSession().then(({ data }) => { setUser(data.session?.user ?? null); setLoading(false) })
    const { data: sub } = supabase.auth.onAuthStateChange((_e, s) => setUser(s?.user ?? null))
    return () => sub.subscription.unsubscribe()
  }, [])
  useEffect(() => { loadProfile(user?.id) }, [user?.id, loadProfile])

  const value = useMemo<Ctx>(() => ({
    user, profile, loading, isAdmin: profile?.role === 'admin' && !profile.banned,
    signIn: async (email, password) => (await supabase.auth.signInWithPassword({ email, password })).error?.message ?? null,
    signUp: async (email, password, username) => {
      const { data, error } = await supabase.auth.signUp({ email, password, options: { data: { username } } })
      if (error) return error.message
      return data.session ? null : 'CONFIRM'
    },
    signOut: async () => { await supabase.auth.signOut() },
    refresh: () => loadProfile(user?.id),
  }), [user, profile, loading, loadProfile])
  return <C.Provider value={value}>{children}</C.Provider>
}
