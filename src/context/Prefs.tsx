import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react'
import { translate, type Lang } from '../lib/i18n'

export interface Prefs { theme: 'dark' | 'light' | 'system'; lang: Lang; view: 'grid' | 'list'; autoNext: boolean; volume: number; speed: number; notify: boolean }
const DEF: Prefs = { theme: 'dark', lang: 'en', view: 'grid', autoNext: true, volume: 0.8, speed: 1, notify: true }
interface Ctx { prefs: Prefs; set: (p: Partial<Prefs>) => void; t: (k: string) => string }
const C = createContext<Ctx>(null as unknown as Ctx)
export const usePrefs = () => useContext(C)

export function PrefsProvider({ children }: { children: ReactNode }) {
  const [prefs, setPrefs] = useState<Prefs>(() => {
    try { return { ...DEF, ...JSON.parse(localStorage.getItem('aa:prefs') || '{}') } } catch { return DEF }
  })
  useEffect(() => {
    try { localStorage.setItem('aa:prefs', JSON.stringify(prefs)) } catch { /* storage blocked */ }
    const mq = matchMedia('(prefers-color-scheme: light)')
    const apply = () => {
      document.documentElement.classList.toggle('light', prefs.theme === 'light' || (prefs.theme === 'system' && mq.matches))
      document.documentElement.lang = prefs.lang
    }
    apply(); mq.addEventListener('change', apply)
    return () => mq.removeEventListener('change', apply)
  }, [prefs])
  const set = useCallback((p: Partial<Prefs>) => setPrefs((x) => ({ ...x, ...p })), [])
  const t = useCallback((k: string) => translate(prefs.lang, k), [prefs.lang])
  return <C.Provider value={useMemo(() => ({ prefs, set, t }), [prefs, set, t])}>{children}</C.Provider>
}
