import { useCallback, useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { Check, Pencil, Plus, Star, Trash2, X } from 'lucide-react'
import { supabase } from '../lib/supabase'
import type { Audio, Category, Profile } from '../lib/types'
import { cn, fmtNum, timeAgo, useDebounced } from '../lib/util'
import { useAuth } from '../context/Auth'
import { useLibrary } from '../context/Library'
import { useToast } from '../context/Toast'
import { AudioForm } from '../components/AudioForm'
import { Confirm, Empty, Modal, PageHead, Spinner, Stat } from '../components/ui'
import { useStats } from './Home'

// NOTE: this page only hides UI. Every write below is enforced by Row Level Security / is_admin() in the database.
const TABS = ['Overview', 'Review', 'Audio', 'Categories', 'Tags', 'Reports', 'Users', 'Settings'] as const
type Tab = (typeof TABS)[number]
type Ask = { title: string; text: string; yes?: string; fn: () => Promise<unknown> } | null

function useAdminAudios(status: string, q: string, limit = 50) {
  const { version } = useLibrary()
  const [rows, setRows] = useState<Audio[] | null>(null)
  const load = useCallback(async () => {
    let r = supabase.from('audios').select('*').order('created_at', { ascending: false }).limit(limit)
    if (status !== 'all') r = r.eq('status', status)
    const t = q.trim().replace(/[,()%"*]/g, ' ')
    if (t) r = r.or(`name.ilike.%${t}%,artist.ilike.%${t}%,uploader_name.ilike.%${t}%${/^\d+$/.test(t) ? `,roblox_id.eq.${t}` : ''}`)
    const { data } = await r
    setRows((data ?? []) as Audio[])
  }, [status, q, limit])
  useEffect(() => { load() }, [load, version])
  return { rows, reload: load }
}

export default function Admin() {
  const { isAdmin, loading } = useAuth(), toast = useToast()
  const [tab, setTab] = useState<Tab>('Overview'), [ask, setAsk] = useState<Ask>(null)
  const run = async (fn: () => Promise<{ error: { message: string } | null } | unknown>, ok: string) => {
    const r = (await fn()) as { error?: { message: string } | null }
    r?.error ? toast.err(r.error.message) : toast.ok(ok)
  }
  const confirm = (title: string, text: string, fn: () => Promise<unknown>, yes = 'Delete') => setAsk({ title, text, fn, yes })
  if (loading) return <Spinner />
  if (!isAdmin) return <Empty title="Admins only" hint="You need an administrator account to see this page." action={{ to: '/', label: 'Back home' }} />
  const P = { run, confirm }
  return (
    <>
      <PageHead title="Admin" sub="Changes apply to everyone instantly." />
      <div className="mb-6 flex flex-wrap gap-1 rounded-xl border border-line bg-surface p-1">{TABS.map((t) => <button key={t} onClick={() => setTab(t)} className={cn('rounded-lg px-3 py-1.5 text-sm font-medium transition', tab === t ? 'bg-accent text-accentink' : 'text-mute hover:text-ink')}>{t}</button>)}</div>
      {tab === 'Overview' && <Overview />}
      {tab === 'Review' && <AudioTable {...P} status="pending" review />}
      {tab === 'Audio' && <AudioTable {...P} status="all" />}
      {tab === 'Categories' && <Cats {...P} />}
      {tab === 'Tags' && <Tags {...P} />}
      {tab === 'Reports' && <Reports {...P} />}
      {tab === 'Users' && <Users {...P} />}
      {tab === 'Settings' && <Settings {...P} />}
      <Confirm open={!!ask} title={ask?.title ?? ''} text={ask?.text ?? ''} yes={ask?.yes} onNo={() => setAsk(null)} onYes={async () => { const f = ask!.fn; setAsk(null); await f() }} />
    </>
  )
}
type PP = { run: (fn: () => Promise<any>, ok: string) => Promise<void>; confirm: (t: string, x: string, fn: () => Promise<unknown>, yes?: string) => void }

function Overview() {
  const s = useStats(), { rows } = useAdminAudios('all', '', 10)
  return (<>
    {s && <div className="grid grid-cols-2 gap-3 sm:grid-cols-4"><Stat label="Songs" value={fmtNum(s.songs)} /><Stat label="Sound effects" value={fmtNum(s.sfx)} /><Stat label="Pending review" value={s.pending} /><Stat label="Total plays" value={fmtNum(s.plays)} /><Stat label="Contributors" value={s.contributors} /><Stat label="Categories" value={s.categories} /><Stat label="All submissions" value={fmtNum(s.submissions)} /></div>}
    <h2 className="mb-2 mt-8 text-lg font-semibold">Latest activity</h2>
    <div className="panel divide-y divide-line">{rows?.map((a) => <div key={a.id} className="flex items-center gap-3 px-3 py-2 text-sm"><span className="flex-1 truncate">{a.name}</span><span className="text-mute">{a.uploader_name}</span><span className="chip">{a.status}</span><span className="text-xs text-mute">{timeAgo(a.created_at)}</span></div>)}</div>
  </>)
}

function AudioTable({ run, confirm, status: fixed, review }: PP & { status: string; review?: boolean }) {
  const [status, setStatus] = useState(fixed), [q, setQ] = useState(''), dq = useDebounced(q), { rows, reload } = useAdminAudios(status, dq)
  const { catById } = useLibrary(), [edit, setEdit] = useState<Audio | 'new' | null>(null)
  const upd = (id: string, patch: Partial<Audio>, ok: string) => run(async () => supabase.from('audios').update(patch).eq('id', id), ok)
  return (<>
    <div className="mb-3 flex flex-wrap gap-2">
      <input className="input max-w-xs" placeholder="Search name, artist, uploader or ID" value={q} onChange={(e) => setQ(e.target.value)} aria-label="Search" />
      {!review && <select className="input w-auto" value={status} onChange={(e) => setStatus(e.target.value)} aria-label="Status"><option value="all">All statuses</option><option value="approved">Approved</option><option value="pending">Pending</option><option value="rejected">Rejected</option></select>}
      <button className="btn btn-primary ml-auto" onClick={() => setEdit('new')}><Plus className="h-4 w-4" />Add audio</button>
    </div>
    {!rows ? <Spinner /> : !rows.length ? <Empty title={review ? 'Nothing to review' : 'No audio found'} hint={review ? 'New submissions appear here when “Require review” is on (Settings tab).' : undefined} /> : (
      <div className="panel divide-y divide-line">
        {rows.map((a) => (
          <div key={a.id} className="flex flex-wrap items-center gap-3 px-3 py-2.5 text-sm">
            <div className="min-w-0 flex-1"><Link to={`/audio/${a.roblox_id}`} className="block truncate font-medium hover:underline">{a.name}</Link><div className="truncate text-xs text-mute">{a.artist || '-'} · {catById(a.category_id)?.name ?? 'No category'} · by {a.uploader_name ?? 'unknown'} · {timeAgo(a.created_at)}</div></div>
            <span className="font-mono text-xs text-mute">{a.roblox_id}</span>
            <span className={cn('chip', a.status === 'approved' ? 'text-emerald-400' : a.status === 'pending' ? 'text-amber-400' : 'text-red-400')}>{a.status}</span>
            {a.status !== 'approved' && <button className="btn btn-sm" onClick={() => upd(a.id, { status: 'approved' }, 'Approved')}><Check className="h-3.5 w-3.5" />Approve</button>}
            {a.status !== 'rejected' && <button className="btn btn-sm" onClick={() => upd(a.id, { status: 'rejected' }, 'Rejected')}><X className="h-3.5 w-3.5" />Reject</button>}
            <button className={cn('btn btn-sm', a.featured && 'border-accent/50 text-accent')} aria-pressed={a.featured} onClick={() => upd(a.id, { featured: !a.featured }, a.featured ? 'Unfeatured' : 'Featured')}><Star className={cn('h-3.5 w-3.5', a.featured && 'fill-current')} /></button>
            <button className="btn btn-sm" aria-label="Edit" onClick={() => setEdit(a)}><Pencil className="h-3.5 w-3.5" /></button>
            <button className="btn btn-sm btn-danger" aria-label="Delete" onClick={() => confirm('Delete this audio?', `“${a.name}” (${a.roblox_id}) will be removed for everyone, including from users’ saved lists.`, () => run(async () => supabase.from('audios').delete().eq('id', a.id), 'Deleted'))}><Trash2 className="h-3.5 w-3.5" /></button>
          </div>))}
      </div>)}
    <Modal open={!!edit} onClose={() => setEdit(null)} title={edit === 'new' ? 'Add audio' : 'Edit audio'} wide>
      {edit && <AudioForm admin initial={edit === 'new' ? undefined : edit} onCancel={() => setEdit(null)} onDone={() => { setEdit(null); reload() }} />}
    </Modal>
  </>)
}

function Cats({ run, confirm }: PP) {
  const { categories } = useLibrary(), [e, setE] = useState<Partial<Category> | null>(null), [busy, setBusy] = useState(false)
  const save = async (ev: React.FormEvent) => {
    ev.preventDefault(); if (!e) return
    const slug = (e.slug || e.name || '').toLowerCase().trim().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '')
    if (!e.name?.trim() || !slug) return
    setBusy(true)
    const row = { name: e.name.trim(), slug, kind: e.kind ?? 'music', description: e.description || null, sort_order: e.sort_order ?? 0 }
    await run(async () => (e.id ? supabase.from('categories').update(row).eq('id', e.id) : supabase.from('categories').insert(row)), 'Category saved')
    setBusy(false); setE(null)
  }
  return (<>
    <div className="mb-3 flex justify-end"><button className="btn btn-primary" onClick={() => setE({ kind: 'music', sort_order: 50 })}><Plus className="h-4 w-4" />New category</button></div>
    <div className="panel divide-y divide-line">{categories.map((c) => (
      <div key={c.id} className="flex items-center gap-3 px-3 py-2.5 text-sm"><div className="min-w-0 flex-1"><div className="font-medium">{c.name} <span className="chip ml-1">{c.kind}</span></div><div className="truncate text-xs text-mute">{c.description}</div></div>
        <button className="btn btn-sm" onClick={() => setE(c)}><Pencil className="h-3.5 w-3.5" /></button>
        <button className="btn btn-sm btn-danger" onClick={() => confirm('Delete category?', `“${c.name}” will be removed. Its audio stays but becomes uncategorised.`, () => run(async () => supabase.from('categories').delete().eq('id', c.id), 'Category deleted'))}><Trash2 className="h-3.5 w-3.5" /></button></div>))}</div>
    <Modal open={!!e} onClose={() => setE(null)} title={e?.id ? 'Edit category' : 'New category'}>
      {e && <form onSubmit={save} className="space-y-3">
        <div><label className="label" htmlFor="cn">Name</label><input id="cn" className="input" required maxLength={40} value={e.name ?? ''} onChange={(x) => setE({ ...e, name: x.target.value })} /></div>
        <div><label className="label" htmlFor="ck">Type</label><select id="ck" className="input" value={e.kind} onChange={(x) => setE({ ...e, kind: x.target.value as any })}><option value="music">Music</option><option value="sfx">Sound effects</option></select></div>
        <div><label className="label" htmlFor="cd">Description</label><textarea id="cd" className="input" rows={2} value={e.description ?? ''} onChange={(x) => setE({ ...e, description: x.target.value })} /></div>
        <div><label className="label" htmlFor="co">Sort order</label><input id="co" type="number" className="input" value={e.sort_order ?? 0} onChange={(x) => setE({ ...e, sort_order: +x.target.value })} /></div>
        <div className="flex justify-end gap-2"><button type="button" className="btn" onClick={() => setE(null)}>Cancel</button><button className="btn btn-primary" disabled={busy}>{busy && <Spinner />}Save</button></div></form>}
    </Modal></>)
}

function Tags({ run, confirm }: PP) {
  const { version } = useLibrary(), [tags, setTags] = useState<{ tag: string; n: number }[]>([]), [ren, setRen] = useState<string | null>(null), [val, setVal] = useState('')
  const load = useCallback(() => { supabase.rpc('tag_counts').then(({ data }) => setTags(((data ?? []) as any[]).map((r) => ({ tag: r.tag, n: Number(r.n) })))) }, [])
  useEffect(load, [load, version])
  return !tags.length ? <Empty title="No tags yet" hint="Tags appear once audio is submitted with tags." /> : (
    <div className="panel divide-y divide-line">{tags.map((t) => (
      <div key={t.tag} className="flex items-center gap-3 px-3 py-2 text-sm">
        {ren === t.tag ? <form className="flex flex-1 gap-2" onSubmit={async (e) => { e.preventDefault(); await run(async () => supabase.rpc('admin_rename_tag', { old_tag: t.tag, new_tag: val }), 'Tag renamed (or merged)'); setRen(null); load() }}><input autoFocus className="input" value={val} onChange={(e) => setVal(e.target.value)} aria-label="New tag name" /><button className="btn btn-sm">Save</button><button type="button" className="btn btn-sm" onClick={() => setRen(null)}>Cancel</button></form>
          : <><span className="flex-1">#{t.tag}</span><span className="text-xs text-mute">{t.n} audio</span><button className="btn btn-sm" onClick={() => { setRen(t.tag); setVal(t.tag) }}><Pencil className="h-3.5 w-3.5" /></button>
            <button className="btn btn-sm btn-danger" onClick={() => confirm('Remove tag?', `#${t.tag} will be removed from ${t.n} audio.`, async () => { await run(async () => supabase.rpc('admin_rename_tag', { old_tag: t.tag, new_tag: '' }), 'Tag removed'); load() }, 'Remove')}><Trash2 className="h-3.5 w-3.5" /></button></>}
      </div>))}</div>)
}

function Reports({ run, confirm }: PP) {
  const { version } = useLibrary(), [rows, setRows] = useState<any[] | null>(null), [open, setOpen] = useState(true)
  const load = useCallback(async () => { const { data } = await supabase.from('reports').select('*, audio:audios(id,name,roblox_id), reporter:profiles(username)').eq('resolved', !open).order('created_at', { ascending: false }).limit(100); setRows(data ?? []) }, [open])
  useEffect(() => { load() }, [load, version])
  useEffect(() => { const ch = supabase.channel('aa-reports').on('postgres_changes', { event: '*', schema: 'public', table: 'reports' }, load).subscribe(); return () => { supabase.removeChannel(ch) } }, [load])
  return (<>
    <div className="mb-3 flex gap-2"><button className={cn('btn btn-sm', open && 'border-accent/50')} onClick={() => setOpen(true)}>Open</button><button className={cn('btn btn-sm', !open && 'border-accent/50')} onClick={() => setOpen(false)}>Resolved</button></div>
    {!rows ? <Spinner /> : !rows.length ? <Empty title={open ? 'No open reports' : 'No resolved reports'} /> : <div className="panel divide-y divide-line">{rows.map((r) => (
      <div key={r.id} className="flex flex-wrap items-center gap-3 px-3 py-2.5 text-sm">
        <div className="min-w-0 flex-1"><div className="truncate"><span className="chip mr-2">{r.reason}</span>{r.audio ? <Link className="font-medium hover:underline" to={`/audio/${r.audio.roblox_id}`}>{r.audio.name}</Link> : 'Deleted audio'}</div><div className="truncate text-xs text-mute">by {r.reporter?.username ?? 'unknown'} · {timeAgo(r.created_at)}{r.details ? ` · ${r.details}` : ''}</div></div>
        {open && <button className="btn btn-sm" onClick={() => run(async () => supabase.from('reports').update({ resolved: true }).eq('id', r.id), 'Report resolved').then(load)}>Dismiss</button>}
        {r.audio && <button className="btn btn-sm btn-danger" onClick={() => confirm('Delete reported audio?', `“${r.audio.name}” will be removed for everyone.`, async () => { await run(async () => supabase.from('audios').delete().eq('id', r.audio.id), 'Audio deleted'); load() })}><Trash2 className="h-3.5 w-3.5" />Delete audio</button>}
      </div>))}</div>}
  </>)
}

function Users({ run, confirm }: PP) {
  const { profile: me } = useAuth(), [q, setQ] = useState(''), dq = useDebounced(q), [rows, setRows] = useState<Profile[] | null>(null)
  const load = useCallback(async () => { let r = supabase.from('profiles').select('*').order('created_at', { ascending: false }).limit(100); if (dq.trim()) r = r.ilike('username', `%${dq.trim().replace(/[%,]/g, '')}%`); const { data } = await r; setRows((data ?? []) as Profile[]) }, [dq])
  useEffect(() => { load() }, [load])
  const patch = (u: Profile, p: Partial<Profile>, ok: string) => run(async () => supabase.from('profiles').update(p).eq('id', u.id), ok).then(load)
  return (<>
    <input className="input mb-3 max-w-xs" placeholder="Search username" value={q} onChange={(e) => setQ(e.target.value)} aria-label="Search users" />
    {!rows ? <Spinner /> : <div className="panel divide-y divide-line">{rows.map((u) => (
      <div key={u.id} className="flex flex-wrap items-center gap-3 px-3 py-2.5 text-sm"><span className="flex-1 font-medium">{u.username} {u.id === me?.id && <span className="text-xs text-mute">(you)</span>}</span><span className="text-xs text-mute">joined {timeAgo(u.created_at)}</span>
        {u.role === 'admin' && <span className="chip text-accent">admin</span>}{u.banned && <span className="chip text-red-400">banned</span>}
        {u.id !== me?.id && <>
          <button className="btn btn-sm" onClick={() => confirm(u.role === 'admin' ? 'Remove admin?' : 'Make admin?', `${u.username} will ${u.role === 'admin' ? 'lose' : 'get'} full administrator access.`, () => patch(u, { role: u.role === 'admin' ? 'user' : 'admin' }, 'Role updated'), 'Confirm')}>{u.role === 'admin' ? 'Remove admin' : 'Make admin'}</button>
          <button className={cn('btn btn-sm', !u.banned && 'btn-danger')} onClick={() => confirm(u.banned ? 'Unban user?' : 'Ban user?', u.banned ? `${u.username} can submit and report again.` : `${u.username} will no longer be able to submit audio.`, () => patch(u, { banned: !u.banned }, u.banned ? 'Unbanned' : 'Banned'), 'Confirm')}>{u.banned ? 'Unban' : 'Ban'}</button></>}
      </div>))}</div>}
  </>)
}

function Settings({ run }: PP) {
  const [req, setReq] = useState<boolean | null>(null)
  useEffect(() => { supabase.from('app_settings').select('require_review').eq('id', 1).maybeSingle().then(({ data }) => setReq(data?.require_review ?? false)) }, [])
  return (
    <div className="panel max-w-xl p-4 text-sm">
      <label className="flex items-center justify-between gap-4"><span><b>Require review for new submissions</b><br /><span className="text-mute">Off: community submissions go live immediately (10 per hour per user limit). On: they wait in the Review tab.</span></span>
        <input type="checkbox" disabled={req === null} checked={!!req} onChange={async (e) => { const v = e.target.checked; setReq(v); await run(async () => supabase.from('app_settings').update({ require_review: v }).eq('id', 1), 'Setting saved') }} /></label>
    </div>)
}
