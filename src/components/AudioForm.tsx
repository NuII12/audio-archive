import { useState } from 'react'
import { Link } from 'react-router-dom'
import { Download } from 'lucide-react'
import { supabase } from '../lib/supabase'
import type { Audio } from '../lib/types'
import { checkIds } from '../lib/roblox'
import { parseTags } from '../lib/util'
import { useLibrary } from '../context/Library'
import { useToast } from '../context/Toast'
import { Spinner } from './ui'

const isHttps = (s: string) => { try { return new URL(s).protocol === 'https:' } catch { return false } }

/** Used for community submissions (Add page) and for admin create/edit. */
export function AudioForm({ initial, admin, onDone, onCancel }: { initial?: Audio; admin?: boolean; onDone: (a: Audio) => void; onCancel?: () => void }) {
  const { categories } = useLibrary(), toast = useToast()
  const q = new URLSearchParams(location.hash.split('?')[1] ?? '')
  const [f, setF] = useState({
    name: initial?.name ?? '', rid: String(initial?.roblox_id ?? q.get('id') ?? ''), artist: initial?.artist ?? '', cat: initial?.category_id ?? '',
    tags: initial?.tags.join(', ') ?? '', thumb: initial?.thumbnail_url ?? '', desc: initial?.description ?? '', preview: initial?.preview_url ?? '',
    dur: initial?.duration_seconds != null ? String(initial.duration_seconds) : '', loud: initial?.loud ?? false, featured: initial?.featured ?? false, status: initial?.status ?? 'approved',
  })
  const [err, setErr] = useState<Record<string, string>>({}), [busy, setBusy] = useState(false), [fetching, setFetching] = useState(false), [note, setNote] = useState('')
  const set = (k: keyof typeof f, v: string | boolean) => setF((x) => ({ ...x, [k]: v }))

  const validate = () => {
    const e: Record<string, string> = {}
    if (!f.name.trim()) e.name = 'Enter a name.'
    else if (f.name.length > 120) e.name = 'Keep the name under 120 characters.'
    if (!/^\d{3,19}$/.test(f.rid.trim())) e.rid = 'Enter the numeric Roblox audio ID (digits only).'
    else if (!Number.isSafeInteger(Number(f.rid))) e.rid = 'That ID is too large.'
    if (!f.cat) e.cat = 'Pick a category.'
    if (f.thumb && !isHttps(f.thumb)) e.thumb = 'Use a full https:// link.'
    if (f.preview && !isHttps(f.preview)) e.preview = 'Use a full https:// link to an audio file.'
    if (f.dur && !/^\d{1,5}$/.test(f.dur)) e.dur = 'Whole seconds, for example 185.'
    if (f.desc.length > 1000) e.desc = 'Keep the description under 1000 characters.'
    setErr(e); return !Object.keys(e).length
  }

  const fetchDetails = async () => {
    if (!/^\d{3,19}$/.test(f.rid.trim())) return setErr({ rid: 'Enter a valid ID first.' })
    setFetching(true); const [r] = await checkIds([f.rid.trim()]); setFetching(false)
    setNote(`${r.verified ? 'Verified' : 'Not verified'}: ${r.note ?? r.status}`)
    if (r.name || r.creator) setF((x) => ({ ...x, name: x.name || r.name || '', artist: x.artist || r.creator || '' }))
  }

  const submit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!validate()) return
    setBusy(true)
    try {
      const id = Number(f.rid)
      if (!initial) {
        const { data: dup } = await supabase.from('audios').select('name,roblox_id').eq('roblox_id', id).maybeSingle()
        if (dup) { setErr({ rid: `Already in the archive as “${dup.name}”.` }); return }
        const [r] = await checkIds([String(id)])
        if (r.status === 'deleted' || r.status === 'invalid') { setErr({ rid: `Roblox check failed: ${r.note}` }); return }
        if (!r.verified) toast.info('Saved, but Roblox could not verify this ID right now.')
      }
      const row = {
        roblox_id: id, name: f.name.trim(), artist: f.artist.trim() || null, category_id: f.cat, tags: parseTags(f.tags),
        thumbnail_url: f.thumb.trim() || null, preview_url: f.preview.trim() || null, description: f.desc.trim() || null,
        duration_seconds: f.dur ? Number(f.dur) : null, loud: f.loud,
        ...(admin ? { featured: f.featured, status: f.status } : {}),
      }
      const res = initial ? await supabase.from('audios').update(row).eq('id', initial.id).select().single() : await supabase.from('audios').insert(row).select().single()
      if (res.error) {
        if (res.error.code === '23505') setErr({ rid: 'Someone just added this ID (it may be awaiting review).' })
        else toast.err(res.error.message)
        return
      }
      const saved = res.data as Audio
      toast.ok(initial ? 'Changes saved' : saved.status === 'pending' ? 'Submitted. It will appear after review.' : 'Added. It is live for everyone now.')
      onDone(saved)
    } finally { setBusy(false) }
  }
  const field = (k: string, label: string, el: React.ReactNode, hint?: string) => (
    <div><label className="label" htmlFor={`f-${k}`}>{label}</label>{el}{err[k] ? <p className="mt-1 text-xs text-red-400" role="alert">{err[k]}</p> : hint && <p className="mt-1 text-xs text-mute">{hint}</p>}</div>)
  const inp = (k: keyof typeof f, p: React.InputHTMLAttributes<HTMLInputElement> = {}) => <input id={`f-${k}`} className="input" value={f[k] as string} onChange={(e) => set(k, e.target.value)} {...p} />
  return (
    <form onSubmit={submit} className="space-y-4" noValidate>
      <div className="grid gap-4 sm:grid-cols-2">
        {field('rid', 'Roblox audio ID *', <div className="flex gap-2">{inp('rid', { inputMode: 'numeric', placeholder: '1837879082', className: 'input font-mono' })}<button type="button" className="btn shrink-0" onClick={fetchDetails} disabled={fetching}>{fetching ? <Spinner /> : <Download className="h-4 w-4" />}Fetch</button></div>, note || 'Fetch looks the ID up on Roblox and fills in name and creator when it can.')}
        {field('name', 'Audio name *', inp('name', { maxLength: 120 }))}
        {field('artist', 'Artist', inp('artist', { maxLength: 120 }))}
        {field('cat', 'Category *', <select id="f-cat" className="input" value={f.cat} onChange={(e) => set('cat', e.target.value)}><option value="">Choose a category</option>{(['music', 'sfx'] as const).map((k) => <optgroup key={k} label={k === 'music' ? 'Music' : 'Sound effects'}>{categories.filter((c) => c.kind === k).map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}</optgroup>)}</select>)}
      </div>
      {field('tags', 'Tags', inp('tags', { placeholder: 'drift, bass, cowbell' }), 'Comma separated, up to 8.')}
      {field('desc', 'Description', <textarea id="f-desc" className="input" rows={3} maxLength={1000} value={f.desc} onChange={(e) => set('desc', e.target.value)} />)}
      {field('thumb', 'Thumbnail URL', inp('thumb', { placeholder: 'https://…' }), 'Optional. Without one, artwork is generated from the ID.')}
      <details className="panel p-3" open={Boolean(initial?.preview_url)}>
        <summary className="cursor-pointer text-sm font-medium">Playback preview (optional)</summary>
        <div className="mt-3 grid gap-4 sm:grid-cols-2">
          {field('preview', 'Preview audio URL', inp('preview', { placeholder: 'https://…/preview.mp3' }), 'Direct https link to an audio file you are allowed to share. Enables the in-site player.')}
          {field('dur', 'Duration (seconds)', inp('dur', { inputMode: 'numeric' }))}
        </div>
      </details>
      <div className="flex flex-wrap items-center gap-5 text-sm">
        <label className="flex items-center gap-2"><input type="checkbox" checked={f.loud} onChange={(e) => set('loud', e.target.checked)} />Loud or distorted</label>
        {admin && <><label className="flex items-center gap-2"><input type="checkbox" checked={f.featured} onChange={(e) => set('featured', e.target.checked)} />Featured</label>
          <select aria-label="Status" className="input w-auto" value={f.status} onChange={(e) => set('status', e.target.value)}><option value="approved">Approved</option><option value="pending">Pending</option><option value="rejected">Rejected</option></select></>}
      </div>
      <div className="flex items-center justify-end gap-2 border-t border-line pt-4">
        {!admin && <span className="mr-auto text-xs text-mute">By submitting you confirm this is appropriate for all ages. <Link to="/community" className="underline">Community rules</Link></span>}
        {onCancel && <button type="button" className="btn" onClick={onCancel}>Cancel</button>}
        <button className="btn btn-primary" disabled={busy}>{busy && <Spinner />}{busy ? 'Saving…' : initial ? 'Save changes' : admin ? 'Add audio' : 'Submit sound'}</button>
      </div>
    </form>
  )
}
