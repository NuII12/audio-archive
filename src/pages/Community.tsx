import { useEffect, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { supabase } from '../lib/supabase'
import type { Audio } from '../lib/types'
import { fmtNum } from '../lib/util'
import { useAuth } from '../context/Auth'
import { useLibrary } from '../context/Library'
import { usePrefs } from '../context/Prefs'
import { useAudios } from '../hooks/useAudios'
import { AudioList } from '../components/AudioList'
import { Empty, PageHead, Stat } from '../components/ui'
import { useStats } from './Home'

export default function Community() {
  const stats = useStats(), { user } = useAuth(), { version } = useLibrary(), { prefs } = usePrefs()
  const [top, setTop] = useState<{ username: string; submissions: number; plays: number }[]>([]), [mine, setMine] = useState<Audio[]>([])
  const recent = useAudios({ sort: 'newest' }, 12)
  useEffect(() => { supabase.rpc('top_contributors', { lim: 10 }).then(({ data }) => data && setTop(data as any)) }, [version])
  useEffect(() => {
    if (!user) return setMine([])
    supabase.from('audios').select('*').eq('submitted_by', user.id).order('created_at', { ascending: false }).limit(50).then(({ data }) => setMine((data ?? []) as Audio[]))
  }, [user, version])
  return (
    <>
      <PageHead title="Community" sub="AudioArchive is built by players. Add sounds, report problems and help keep the library clean." />
      {stats && <div className="mb-8 grid grid-cols-2 gap-3 sm:grid-cols-4 lg:grid-cols-7">
        <Stat label="Songs" value={fmtNum(stats.songs)} /><Stat label="Sound effects" value={fmtNum(stats.sfx)} /><Stat label="Submissions" value={fmtNum(stats.submissions)} />
        <Stat label="Contributors" value={fmtNum(stats.contributors)} /><Stat label="Categories" value={stats.categories} /><Stat label="Total plays" value={fmtNum(stats.plays)} /><Stat label="In review" value={stats.pending} /></div>}
      <div className="grid gap-8 lg:grid-cols-[1fr_320px]">
        <section><h2 className="mb-3 text-xl font-semibold">Recently submitted</h2><AudioList items={recent.items} loading={recent.loading} view="list" /></section>
        <aside className="space-y-8">
          <section><h2 className="mb-3 text-xl font-semibold">Top contributors</h2>
            {top.length ? <ol className="panel divide-y divide-line">{top.map((t, i) => <li key={t.username}><Link to={`/u/${t.username}`} className="flex items-center gap-3 px-3 py-2.5 text-sm hover:bg-surface2"><span className="w-5 text-mute">{i + 1}</span><span className="flex-1 truncate font-medium">{t.username}</span><span className="text-xs text-mute">{t.submissions} sounds</span></Link></li>)}</ol> : <p className="text-sm text-mute">No contributors yet.</p>}</section>
          <section className="panel p-4 text-sm text-mute"><h2 className="mb-2 font-display text-base font-semibold text-ink">Community rules</h2><ul className="list-disc space-y-1 pl-4"><li>Only add audio that is appropriate for all ages.</li><li>Mark very loud audio as “Loud”.</li><li>Search first. Duplicates are blocked, and you can report any you spot.</li><li>No spam or misleading names.</li></ul></section>
        </aside>
      </div>
      {user && <section className="mt-10"><h2 className="mb-3 text-xl font-semibold">Your submissions</h2>{mine.length ? <div className="space-y-1">{mine.map((a) => <Link key={a.id} to={`/audio/${a.roblox_id}`} className="panel flex items-center gap-3 px-3 py-2 text-sm hover:bg-surface2"><span className="flex-1 truncate">{a.name}</span><span className="font-mono text-xs text-mute">{a.roblox_id}</span><span className={`chip ${a.status === 'approved' ? 'text-emerald-400' : a.status === 'pending' ? 'text-amber-400' : 'text-red-400'}`}>{a.status}</span></Link>)}</div> : <Empty title="No submissions yet" hint="Share your first sound with the community." action={{ to: '/add', label: 'Add a sound' }} />}</section>}
    </>
  )
}

export function ProfilePage() {
  const { username } = useParams(), { version } = useLibrary(), { prefs } = usePrefs()
  const [uid, setUid] = useState<string | null | undefined>(undefined), [items, setItems] = useState<Audio[]>([]), [joined, setJoined] = useState('')
  useEffect(() => { supabase.from('profiles').select('id,created_at').ilike('username', username ?? '').maybeSingle().then(({ data }) => { setUid(data?.id ?? null); setJoined(data?.created_at ?? '') }) }, [username])
  useEffect(() => { if (uid) supabase.from('audios').select('*').eq('submitted_by', uid).eq('status', 'approved').order('created_at', { ascending: false }).limit(200).then(({ data }) => setItems((data ?? []) as Audio[])) }, [uid, version])
  if (uid === null) return <Empty title="User not found" action={{ to: '/community', label: 'Community' }} />
  const plays = items.reduce((n, a) => n + a.play_count, 0)
  return (<><PageHead title={username ?? ''} sub={joined ? `Member since ${new Date(joined).toLocaleDateString()}` : ''} />
    <div className="mb-6 grid max-w-md grid-cols-2 gap-3"><Stat label="Submissions" value={items.length} /><Stat label="Plays on their audio" value={fmtNum(plays)} /></div>
    <AudioList items={items} loading={uid === undefined} view={prefs.view} emptyTitle="No approved submissions yet" /></>)
}
