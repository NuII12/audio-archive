import { supabase } from './supabase'

export type CheckStatus = 'available' | 'restricted' | 'private' | 'deleted' | 'invalid' | 'unknown'
export interface CheckResult { id: string; status: CheckStatus; verified: boolean; name?: string; creator?: string; duration?: number; note?: string }

export const STATUS_META: Record<CheckStatus, { label: string; cls: string }> = {
  available: { label: 'Available', cls: 'border-emerald-500/40 bg-emerald-500/10 text-emerald-400' },
  restricted: { label: 'Restricted / permission required', cls: 'border-amber-500/40 bg-amber-500/10 text-amber-400' },
  private: { label: 'Private', cls: 'border-orange-500/40 bg-orange-500/10 text-orange-400' },
  deleted: { label: 'Deleted or unavailable', cls: 'border-red-500/40 bg-red-500/10 text-red-400' },
  invalid: { label: 'Invalid ID', cls: 'border-red-500/40 bg-red-500/10 text-red-400' },
  unknown: { label: 'Unknown / could not verify', cls: 'border-line bg-surface2 text-mute' },
}

export function parseIds(text: string) {
  const valid: string[] = [], invalid: string[] = [], seen = new Set<string>()
  let dups = 0
  for (const t of text.split(/[\s,;]+/).filter(Boolean)) {
    if (!/^\d{1,19}$/.test(t) || /^0+$/.test(t)) { if (!invalid.includes(t)) invalid.push(t); continue }
    const n = t.replace(/^0+/, '')
    if (seen.has(n)) { dups++; continue }
    seen.add(n); valid.push(n)
  }
  return { valid, invalid, dups }
}

/** Calls the `check-ids` Edge Function (Roblox blocks direct browser requests via CORS). Never reports success on failure. */
export async function checkIds(ids: string[]): Promise<CheckResult[]> {
  const out: CheckResult[] = []
  for (let i = 0; i < ids.length; i += 50) {
    const chunk = ids.slice(i, i + 50)
    try {
      const { data, error } = await supabase.functions.invoke('check-ids', { body: { ids: chunk } })
      if (error || !data?.results) throw new Error(error?.message || 'No response')
      out.push(...(data.results as CheckResult[]))
    } catch (e) {
      out.push(...chunk.map((id) => ({ id, status: 'unknown' as const, verified: false, note: `Checker unavailable (${(e as Error).message}). Is the check-ids function deployed?` })))
    }
  }
  return out
}

export type ResolveResult = { ok: true; url: string } | { ok: false; reason: string; message: string }

/** Asks the `resolve-audio` Edge Function for Roblox's temporary CDN link (links expire, so resolve on every play). */
export async function resolveAudioUrl(robloxId: number | string): Promise<ResolveResult> {
  try {
    const { data, error } = await supabase.functions.invoke('resolve-audio', { body: { id: String(robloxId) } })
    if (error || !data) throw new Error(error?.message || 'No response')
    return data as ResolveResult
  } catch (e) {
    return { ok: false, reason: 'function', message: `Audio resolver unavailable (${(e as Error).message}). Is resolve-audio deployed?` }
  }
}
