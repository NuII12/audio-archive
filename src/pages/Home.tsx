import { Link } from 'react-router-dom'
import { ArrowRight } from 'lucide-react'
import { useEffect, useState } from 'react'
import { supabase } from '../lib/supabase'
import type { SiteStats } from '../lib/types'
import { fmtNum } from '../lib/util'
import { useAudios, type Query } from '../hooks/useAudios'
import { useLibrary } from '../context/Library'
import { usePrefs } from '../context/Prefs'
import { AudioCard } from '../components/AudioCard'
import { Empty } from '../components/ui'

export function useStats() {
  const { version } = useLibrary()
  const [s, setS] = useState<SiteStats | null>(null)
  useEffect(() => { supabase.rpc('site_stats').then(({ data }) => data && setS(data as SiteStats)) }, [version])
  return s
}

function Row({ title, q, to, hideEmpty }: { title: string; q: Query; to: string; hideEmpty?: boolean }) {
  const { items, loading, error } = useAudios(q, 12)
  if (hideEmpty && !loading && !items.length) return null
  return (
    <section className="mt-10">
      <div className="mb-2 flex items-center justify-between"><h2 className="text-xl font-semibold">{title}</h2><Link to={to} className="flex items-center gap-1 text-sm text-mute hover:text-ink">See all<ArrowRight className="h-4 w-4" /></Link></div>
      {error ? <p className="text-sm text-red-400">{error}</p> : (
        <div className="-mx-2 flex snap-x gap-1 overflow-x-auto px-2 pb-2">
          {loading && !items.length ? Array.from({ length: 6 }, (_, i) => <div key={i} className="skeleton h-60 w-40 shrink-0 sm:w-44" />)
            : items.length ? items.map((a) => <AudioCard key={a.id} a={a} list={items} className="w-40 shrink-0 snap-start sm:w-44" />)
            : <div className="w-full"><Empty title="Nothing here yet" hint="Be the first to add one." action={{ to: '/add', label: 'Add a sound' }} /></div>}
        </div>)}
    </section>
  )
}

export default function Home() {
  const { t } = usePrefs(), stats = useStats()
  return (
    <>
      <section className="py-6 sm:py-10">
        <h1 className="max-w-3xl text-5xl font-bold leading-[1.02] sm:text-7xl">{t('headline')}</h1>
        <p className="mt-4 max-w-xl text-mute">A shared library of Roblox song and sound effect IDs. Everything you see is added by players and updates live.</p>
        <div className="mt-6 flex flex-wrap gap-3"><Link to="/browse" className="btn btn-primary">Browse everything</Link><Link to="/add" className="btn">{t('add')}</Link><Link to="/check" className="btn">{t('check')}</Link></div>
        {stats && <p className="mt-6 text-sm text-mute"><b className="text-ink">{fmtNum(stats.songs)}</b> songs, <b className="text-ink">{fmtNum(stats.sfx)}</b> sound effects, <b className="text-ink">{fmtNum(stats.plays)}</b> plays from <b className="text-ink">{fmtNum(stats.contributors)}</b> contributors.</p>}
      </section>
      <Row title="Featured audio" q={{ sort: 'newest', featured: true }} to="/browse?sort=newest" hideEmpty />
      <Row title="Trending songs" q={{ sort: 'trending', kind: 'music' }} to="/browse?kind=music&sort=trending" />
      <Row title="Recently added" q={{ sort: 'newest', kind: 'music' }} to="/browse?kind=music&sort=newest" />
      <Row title="Popular this week" q={{ sort: 'week' }} to="/browse?sort=trending" />
      <Row title="Most played" q={{ sort: 'played' }} to="/browse?sort=played" />
      <Row title="Recently added sound effects" q={{ sort: 'newest', kind: 'sfx' }} to="/browse?kind=sfx&sort=newest" />
    </>
  )
}
