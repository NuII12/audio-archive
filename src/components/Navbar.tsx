import { useEffect, useRef, useState } from 'react'
import { Link, NavLink, useLocation, useNavigate } from 'react-router-dom'
import { Globe, LogOut, Menu, Plus, Search, Settings, Shield, User as UserIcon, X } from 'lucide-react'
import { cn, useDebounced } from '../lib/util'
import { LANGS, type Lang } from '../lib/i18n'
import { usePrefs } from '../context/Prefs'
import { useAuth } from '../context/Auth'
import { useLibrary } from '../context/Library'
import { fetchAudios } from '../hooks/useAudios'
import type { Audio } from '../lib/types'
import { Artwork } from './Artwork'
import { Highlight } from './ui'

export const Logo = () => (
  <Link to="/" className="flex items-center gap-2 font-display text-lg font-bold tracking-tight">
    <span className="flex h-8 w-8 items-end justify-center gap-[3px] rounded-lg bg-accent pb-2 text-accentink">
      {[10, 17, 12, 6].map((h, i) => <span key={i} className="w-[3px] rounded-full bg-accentink" style={{ height: h }} />)}
    </span>AudioArchive
  </Link>
)

function SearchBox({ className, autoFocus }: { className?: string; autoFocus?: boolean }) {
  const nav = useNavigate(), { categories } = useLibrary(), { t } = usePrefs()
  const [q, setQ] = useState(''), [open, setOpen] = useState(false), [res, setRes] = useState<Audio[]>([]), [hi, setHi] = useState(-1)
  const d = useDebounced(q, 180), box = useRef<HTMLDivElement>(null)
  useEffect(() => {
    if (d.trim().length < 2) { setRes([]); return }
    let dead = false
    fetchAudios({ q: d, sort: 'trending' }, categories, 0, 5).then((r) => !dead && setRes(r.data)).catch(() => {})
    return () => { dead = true }
  }, [d, categories])
  useEffect(() => { const f = (e: MouseEvent) => !box.current?.contains(e.target as Node) && setOpen(false); addEventListener('mousedown', f); return () => removeEventListener('mousedown', f) }, [])
  const submit = () => { if (q.trim()) { nav(`/browse?q=${encodeURIComponent(q.trim())}`); setOpen(false) } }
  return (
    <div ref={box} className={cn('relative', className)}>
      <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-mute" />
      <input autoFocus={autoFocus} className="input pl-9" placeholder={t('search')} value={q} aria-label="Search" role="combobox" aria-expanded={open}
        onChange={(e) => { setQ(e.target.value); setOpen(true); setHi(-1) }} onFocus={() => setOpen(true)}
        onKeyDown={(e) => {
          if (e.key === 'ArrowDown') { e.preventDefault(); setHi((h) => Math.min(h + 1, res.length - 1)) }
          else if (e.key === 'ArrowUp') { e.preventDefault(); setHi((h) => Math.max(h - 1, -1)) }
          else if (e.key === 'Enter') { hi >= 0 ? (nav(`/audio/${res[hi].roblox_id}`), setOpen(false)) : submit() }
          else if (e.key === 'Escape') setOpen(false)
        }} />
      {open && d.trim().length >= 2 && (
        <div className="absolute left-0 right-0 top-full z-50 mt-2 animate-pop overflow-hidden rounded-xl border border-line bg-surface shadow-2xl">
          {res.length ? res.map((a, i) => (
            <Link key={a.id} to={`/audio/${a.roblox_id}`} onClick={() => setOpen(false)} className={cn('flex items-center gap-3 px-3 py-2 text-sm hover:bg-surface2', i === hi && 'bg-surface2')}>
              <Artwork a={a} className="h-9 w-9 shrink-0 rounded-md" />
              <span className="min-w-0 flex-1"><span className="block truncate font-medium"><Highlight text={a.name} term={d} /></span><span className="block truncate text-xs text-mute">{a.artist || a.uploader_name}</span></span>
              <span className="font-mono text-xs text-mute"><Highlight text={String(a.roblox_id)} term={d} /></span>
            </Link>
          )) : <div className="px-3 py-3 text-sm text-mute">No quick matches. Press Enter to search everything.</div>}
          <button onClick={submit} className="w-full border-t border-line px-3 py-2 text-left text-sm text-accent hover:bg-surface2">See all results for “{q}”</button>
        </div>
      )}
    </div>
  )
}

export function Navbar() {
  const { t, prefs, set } = usePrefs(), { user, profile, isAdmin, signOut } = useAuth(), { live } = useLibrary()
  const [menu, setMenu] = useState(false), [userMenu, setUserMenu] = useState(false), [find, setFind] = useState(false)
  const loc = useLocation()
  useEffect(() => { setMenu(false); setFind(false); setUserMenu(false) }, [loc.pathname])
  const links: [string, string][] = [['/', 'discover'], ['/categories', 'categories'], ['/saved', 'saved'], ['/check', 'check'], ['/community', 'community']]
  const lnk = ({ isActive }: { isActive: boolean }) => cn('rounded-lg px-3 py-2 text-sm font-medium transition', isActive ? 'bg-surface2 text-ink' : 'text-mute hover:text-ink')
  return (
    <header className="sticky top-0 z-40 border-b border-line bg-bg/85 backdrop-blur">
      <div className="mx-auto flex h-16 max-w-[1400px] items-center gap-3 px-4">
        <Logo />
        <SearchBox className="ml-2 hidden max-w-md flex-1 md:block" />
        <nav className="ml-auto hidden items-center gap-1 lg:flex">{links.map(([to, k]) => <NavLink key={to} to={to} end={to === '/'} className={lnk}>{t(k)}</NavLink>)}</nav>
        <Link to="/add" className="btn btn-primary hidden sm:inline-flex"><Plus className="h-4 w-4" />{t('add')}</Link>
        <label className="relative hidden items-center xl:flex" title="Language"><Globe className="pointer-events-none absolute left-2 h-4 w-4 text-mute" />
          <select aria-label="Language" value={prefs.lang} onChange={(e) => set({ lang: e.target.value as Lang })} className="h-9 appearance-none rounded-lg border border-line bg-surface pl-8 pr-2 text-sm">
            {Object.entries(LANGS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
          </select></label>
        <span title={live ? 'Live: changes appear instantly' : 'Reconnecting…'} className="hidden items-center gap-1.5 text-xs text-mute sm:flex"><span className={cn('h-2 w-2 rounded-full', live ? 'bg-emerald-400' : 'animate-pulse bg-amber-400')} />{live ? 'Live' : 'Offline'}</span>
        <Link to="/settings" aria-label="Settings" className="btn btn-sm hidden border-transparent sm:inline-flex"><Settings className="h-4 w-4" /></Link>
        {user ? (
          <div className="relative">
            <button onClick={() => setUserMenu((v) => !v)} className="flex h-9 w-9 items-center justify-center rounded-full bg-surface2 text-sm font-bold uppercase" aria-label="Account">{profile?.username?.[0] ?? '?'}</button>
            {userMenu && (
              <div className="absolute right-0 top-11 z-50 w-48 animate-pop rounded-xl border border-line bg-surface p-1 text-sm shadow-2xl">
                <div className="px-3 py-2 text-xs text-mute">Signed in as <b className="text-ink">{profile?.username}</b></div>
                <Link className="flex items-center gap-2 rounded-lg px-3 py-2 hover:bg-surface2" to={`/u/${profile?.username}`}><UserIcon className="h-4 w-4" />My profile</Link>
                {isAdmin && <Link className="flex items-center gap-2 rounded-lg px-3 py-2 hover:bg-surface2" to="/admin"><Shield className="h-4 w-4" />Admin</Link>}
                <button className="flex w-full items-center gap-2 rounded-lg px-3 py-2 hover:bg-surface2" onClick={signOut}><LogOut className="h-4 w-4" />{t('signout')}</button>
              </div>)}
          </div>
        ) : <Link to="/auth" className="btn hidden sm:inline-flex">{t('signin')}</Link>}
        <button className="btn btn-sm md:hidden" aria-label="Search" onClick={() => setFind((v) => !v)}><Search className="h-4 w-4" /></button>
        <button className="btn btn-sm lg:hidden" aria-label="Menu" onClick={() => setMenu((v) => !v)}>{menu ? <X className="h-4 w-4" /> : <Menu className="h-4 w-4" />}</button>
      </div>
      {find && <div className="animate-up border-t border-line p-3 md:hidden"><SearchBox autoFocus /></div>}
      {menu && (
        <nav className="animate-up border-t border-line p-3 lg:hidden">
          <div className="grid gap-1">{links.map(([to, k]) => <NavLink key={to} to={to} end={to === '/'} className={lnk}>{t(k)}</NavLink>)}
            <NavLink to="/add" className={lnk}>{t('add')}</NavLink><NavLink to="/settings" className={lnk}>Settings</NavLink>
            {!user && <NavLink to="/auth" className={lnk}>{t('signin')}</NavLink>}</div>
          <select aria-label="Language" value={prefs.lang} onChange={(e) => set({ lang: e.target.value as Lang })} className="input mt-3">{Object.entries(LANGS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select>
        </nav>
      )}
    </header>
  )
}
