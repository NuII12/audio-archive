import { useEffect, useRef, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { LayoutGrid, List, SlidersHorizontal } from 'lucide-react'
import { Search } from 'lucide-react'
import { cn, useDebounced } from '../lib/util'
import type { Kind } from '../lib/types'
import { SORT_LABELS, useAudios, type Sort } from '../hooks/useAudios'
import { useLibrary } from '../context/Library'
import { usePrefs } from '../context/Prefs'
import { AudioList } from '../components/AudioList'

/** Shared by /browse and category pages. `fixedCategory` locks the category filter. */
export function BrowseView({ fixedCategory, defaultSort = 'trending' }: { fixedCategory?: string; defaultSort?: Sort }) {
  const [sp, setSp] = useSearchParams(), { categories } = useLibrary(), { prefs, set, t } = usePrefs()
  const [text, setText] = useState(sp.get('q') ?? ''), [filters, setFilters] = useState(false)
  const dq = useDebounced(text, 250)
  const kind = (sp.get('kind') as Kind | null) ?? 'all', sort = (sp.get('sort') as Sort | null) ?? defaultSort
  const category = fixedCategory ?? sp.get('cat') ?? undefined, loud = sp.get('loud') === '1', playable = sp.get('playable') === '1'
  const upd = (k: string, v: string | null) => setSp((p) => { const n = new URLSearchParams(p); v ? n.set(k, v) : n.delete(k); return n }, { replace: true })
  const pushed = useRef(sp.get('q') ?? '')
  useEffect(() => { pushed.current = dq.trim(); upd('q', dq.trim() || null) /* eslint-disable-next-line */ }, [dq])
  // external navigation (e.g. navbar search) updates the box; our own pushes are ignored so typing is never overwritten
  useEffect(() => { const u = sp.get('q') ?? ''; if (u !== pushed.current) { pushed.current = u; setText(u) } /* eslint-disable-next-line */ }, [sp.get('q')])
  const { items, total, loading, error, hasMore, more } = useAudios({ q: dq, kind, category, sort, loud, playable })
  const tab = (k: string, label: string) => <button key={k} onClick={() => upd('kind', k === 'all' ? null : k)} className={cn('rounded-lg px-3 py-1.5 text-sm font-medium transition', kind === k ? 'bg-accent text-accentink' : 'text-mute hover:text-ink')}>{label}</button>
  return (
    <div>
      <div className="relative mb-4"><Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-mute" /><input className="input pl-9" placeholder={t('search')} value={text} onChange={(e) => setText(e.target.value)} aria-label="Filter results" /></div>
      <div className="mb-4 flex flex-wrap items-center gap-2">
        <div className="flex rounded-xl border border-line bg-surface p-1">{tab('all', 'All')}{tab('music', t('songs'))}{tab('sfx', t('sfx'))}</div>
        <span className="text-sm text-mute">{loading && !items.length ? 'Loading…' : `${total.toLocaleString()} result${total === 1 ? '' : 's'}`}</span>
        <div className="ml-auto flex items-center gap-2">
          <select aria-label="Sort" className="input w-auto" value={sort} onChange={(e) => upd('sort', e.target.value)}>{Object.entries(SORT_LABELS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select>
          <button className={cn('btn', filters && 'border-accent/50')} onClick={() => setFilters((v) => !v)}><SlidersHorizontal className="h-4 w-4" />Filters</button>
          <div className="flex rounded-lg border border-line bg-surface p-0.5">{(['grid', 'list'] as const).map((v) => <button key={v} aria-label={`${v} view`} onClick={() => set({ view: v })} className={cn('rounded-md p-1.5', prefs.view === v ? 'bg-surface2 text-ink' : 'text-mute')}>{v === 'grid' ? <LayoutGrid className="h-4 w-4" /> : <List className="h-4 w-4" />}</button>)}</div>
        </div>
      </div>
      {filters && (
        <div className="panel mb-4 flex animate-up flex-wrap items-center gap-4 p-3 text-sm">
          {!fixedCategory && <select aria-label="Category" className="input w-auto" value={category ?? ''} onChange={(e) => upd('cat', e.target.value || null)}><option value="">All categories</option>{categories.filter((c) => kind === 'all' || c.kind === kind).map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}</select>}
          <label className="flex items-center gap-2"><input type="checkbox" checked={loud} onChange={(e) => upd('loud', e.target.checked ? '1' : null)} />Loud only</label>
          <label className="flex items-center gap-2"><input type="checkbox" checked={playable} onChange={(e) => upd('playable', e.target.checked ? '1' : null)} />With playable preview</label>
        </div>)}
      <AudioList items={items} loading={loading} error={error} view={prefs.view} term={dq} hasMore={hasMore} onMore={more}
        emptyTitle={dq ? `No results for “${dq}”` : 'Nothing here yet'} emptyHint={dq ? 'Check the spelling, search by Roblox ID, or add it yourself.' : 'Be the first to contribute.'} emptyAction={{ to: '/add', label: 'Add a sound' }} />
    </div>
  )
}
export default function Browse() { return <BrowseView /> }
