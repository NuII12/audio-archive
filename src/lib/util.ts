import clsx, { type ClassValue } from 'clsx'
import { useEffect, useState } from 'react'
export const cn = (...a: ClassValue[]) => clsx(a)

export const fmtDur = (s?: number | null) => (s == null ? '--:--' : `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`)
export const fmtNum = (n: number) => new Intl.NumberFormat('en', { notation: n >= 10000 ? 'compact' : 'standard', maximumFractionDigits: 1 }).format(n)
export const timeAgo = (iso: string) => {
  const m = (Date.now() - new Date(iso).getTime()) / 60000, h = m / 60, d = h / 24
  if (m < 1) return 'just now'
  if (m < 60) return `${Math.floor(m)} min ago`
  if (h < 24) return `${Math.floor(h)} h ago`
  if (d < 30) return `${Math.floor(d)} d ago`
  return new Date(iso).toLocaleDateString()
}
export const hash = (s: string) => { let h = 0; for (const c of s) h = (h * 31 + c.charCodeAt(0)) | 0; return Math.abs(h) }
export async function copyText(t: string) {
  try { await navigator.clipboard.writeText(t); return true } catch {
    const el = document.createElement('textarea'); el.value = t; document.body.appendChild(el); el.select()
    const ok = document.execCommand('copy'); el.remove(); return ok
  }
}
export function useDebounced<T>(v: T, ms = 250) {
  const [d, setD] = useState(v)
  useEffect(() => { const t = setTimeout(() => setD(v), ms); return () => clearTimeout(t) }, [v, ms])
  return d
}
export const parseTags = (s: string) =>
  [...new Set(s.split(/[,\n]/).map((t) => t.trim().toLowerCase().replace(/\s+/g, '-').replace(/[^a-z0-9-]/g, '')).filter(Boolean))].slice(0, 8)
export const download = (name: string, text: string, type = 'text/csv') => {
  const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([text], { type })); a.download = name; a.click(); URL.revokeObjectURL(a.href)
}
