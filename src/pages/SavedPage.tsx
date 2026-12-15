import { useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { FolderPlus, Play, Search, Trash2, X } from 'lucide-react'
import { supabase } from '../lib/supabase'
import type { Audio } from '../lib/types'
import { cn } from '../lib/util'
import { useSaved } from '../context/Saved'
import { useAuth } from '../context/Auth'
import { useLibrary } from '../context/Library'
import { usePlayer } from '../context/Player'
import { usePrefs } from '../context/Prefs'
import { AudioList } from '../components/AudioList'
import { Confirm, PageHead } from '../components/ui'

export default function SavedPage() {
  const s = useSaved(), { user } = useAuth(), { version } = useLibrary(), p = usePlayer(), { prefs } = usePrefs()
  const [all, setAll] = useState<Audio[]>([]), [loading, setLoading] = useState(true)
  const [tab, setTab] = useState<string>('all'), [q, setQ] = useState(''), [sort, setSort] = useState('recent'), [name, setName] = useState(''), [del, setDel] = useState<string | null>(null)
  useEffect(() => {
    let dead = false
    if (!s.ids.length) { setAll([]); setLoading(false); return }
    supabase.from('audios').select('*').in('id', s.ids.slice(0, 500)).then(({ data }) => { if (!dead) { setAll((data ?? []) as Audio[]); setLoading(false) } })
    return () => { dead = true }
  }, [s.ids, version])
  const shown = useMemo(() => {
    const pool = tab === 'all' ? s.ids : s.items[tab] ?? []
    let list = pool.map((id) => all.find((a) => a.id === id)).filter(Boolean) as Audio[]
    const t = q.trim().toLowerCase()
    if (t) list = list.filter((a) => [a.name, a.artist, String(a.roblox_id), ...a.tags].some((v) => v?.toLowerCase().includes(t)))
    if (sort === 'name') list = [...list].sort((a, b) => a.name.localeCompare(b.name))
    if (sort === 'plays') list = [...list].sort((a, b) => b.play_count - a.play_count)
    return list
  }, [all, s.ids, s.items, tab, q, sort])
  const col = s.collections.find((c) => c.id === tab)
  return (
    <>
      <PageHead title="Saved" sub={`${s.ids.length} saved audio${user ? ' · synced to your account' : ' · stored on this device'}`}
        right={shown.some((a) => a.preview_url) && <button className="btn" onClick={() => p.play(shown.find((a) => a.preview_url)!, shown)}><Play className="h-4 w-4" />Play all</button>} />
      {!user && <div className="panel mb-4 flex flex-wrap items-center gap-3 p-3 text-sm text-mute">Saved on this device only. <Link to="/auth?next=/saved" className="text-accent underline">Sign in</Link> to sync across devices and create collections.</div>}
      <div className="grid gap-6 md:grid-cols-[220px_1fr]">
        <aside className="space-y-1">
          <button onClick={() => setTab('all')} className={cn('flex w-full justify-between rounded-lg px-3 py-2 text-sm', tab === 'all' ? 'bg-surface2' : 'text-mute hover:text-ink')}>All saved<span>{s.ids.length}</span></button>
          {s.collections.map((c) => (
            <div key={c.id} className={cn('group flex items-center rounded-lg pr-1', tab === c.id ? 'bg-surface2' : 'text-mute hover:text-ink')}>
              <button onClick={() => setTab(c.id)} className="flex flex-1 justify-between truncate px-3 py-2 text-sm"><span className="truncate">{c.name}</span><span>{s.items[c.id]?.length ?? 0}</span></button>
              <button aria-label={`Delete ${c.name}`} onClick={() => setDel(c.id)} className="p-1 opacity-0 hover:text-red-400 group-hover:opacity-100"><Trash2 className="h-3.5 w-3.5" /></button>
            </div>))}
          {user && <form className="flex gap-1 pt-2" onSubmit={(e) => { e.preventDefault(); if (name.trim()) { s.createCollection(name); setName('') } }}>
            <input className="input" placeholder="New collection" value={name} maxLength={40} onChange={(e) => setName(e.target.value)} aria-label="New collection name" />
            <button className="btn btn-sm" aria-label="Create collection"><FolderPlus className="h-4 w-4" /></button></form>}
        </aside>
        <div>
          <div className="mb-4 flex gap-2">
            <div className="relative flex-1"><Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-mute" /><input className="input pl-9" placeholder="Search saved" value={q} onChange={(e) => setQ(e.target.value)} aria-label="Search saved" /></div>
            <select className="input w-auto" value={sort} onChange={(e) => setSort(e.target.value)} aria-label="Sort saved"><option value="recent">Recently saved</option><option value="name">Name</option><option value="plays">Most played</option></select>
          </div>
          <AudioList items={shown} loading={loading} view={prefs.view} term={q} emptyTitle={s.ids.length ? 'No matches' : 'Nothing saved yet'} emptyHint={s.ids.length ? 'Try another search or collection.' : 'Tap the bookmark on any audio to keep it here.'} emptyAction={{ to: '/browse', label: 'Browse audio' }}
            extra={(a) => (
              <span className="mt-2 flex items-center gap-1" onClick={(e) => e.stopPropagation()}>
                {col ? <button className="btn btn-sm" onClick={() => s.removeFrom(col.id, a.id)}><X className="h-3 w-3" />Remove from collection</button>
                  : s.collections.length > 0 && <select aria-label="Add to collection" className="rounded-md border border-line bg-surface px-1 py-1 text-xs" value="" onChange={(e) => e.target.value && s.addTo(e.target.value, a.id)}><option value="">Add to collection…</option>{s.collections.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}</select>}
              </span>)} />
        </div>
      </div>
      <Confirm open={!!del} title="Delete collection?" text="The collection is removed. The audio stays in your saved list." onNo={() => setDel(null)} onYes={() => { s.deleteCollection(del!); setTab('all'); setDel(null) }} />
    </>
  )
}
