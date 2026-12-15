import { createContext, useCallback, useContext, useMemo, useState, type ReactNode } from 'react'
import { CheckCircle2, Info, XCircle } from 'lucide-react'

type T = { id: number; type: 'success' | 'error' | 'info'; msg: string }
interface Ctx { ok: (m: string) => void; err: (m: string) => void; info: (m: string) => void }
const C = createContext<Ctx>(null as unknown as Ctx)
export const useToast = () => useContext(C)
let n = 0

export function ToastProvider({ children }: { children: ReactNode }) {
  const [items, setItems] = useState<T[]>([])
  const push = useCallback((type: T['type'], msg: string) => {
    const id = ++n
    setItems((x) => [...x.slice(-3), { id, type, msg }])
    setTimeout(() => setItems((x) => x.filter((i) => i.id !== id)), type === 'error' ? 6000 : 3500)
  }, [])
  const api = useMemo(() => ({ ok: (m: string) => push('success', m), err: (m: string) => push('error', m), info: (m: string) => push('info', m) }), [push])
  return (
    <C.Provider value={api}>
      {children}
      <div className="pointer-events-none fixed bottom-24 right-4 z-[100] flex w-[min(92vw,22rem)] flex-col gap-2" role="status" aria-live="polite">
        {items.map((i) => (
          <div key={i.id} className="pointer-events-auto flex animate-pop items-start gap-2.5 rounded-xl border border-line bg-surface2 p-3 text-sm shadow-xl">
            {i.type === 'success' ? <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-400" /> : i.type === 'error' ? <XCircle className="mt-0.5 h-4 w-4 shrink-0 text-red-400" /> : <Info className="mt-0.5 h-4 w-4 shrink-0 text-accent" />}
            <span>{i.msg}</span>
          </div>
        ))}
      </div>
    </C.Provider>
  )
}
