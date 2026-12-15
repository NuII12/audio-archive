import { useEffect, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { Bookmark, Calendar, Check, Copy, Flag, Link2, Play, User } from 'lucide-react'
import { supabase } from '../lib/supabase'
import type { Audio } from '../lib/types'
import { cn, copyText, fmtDur, fmtNum, timeAgo } from '../lib/util'
import { useLibrary } from '../context/Library'
import { useSaved } from '../context/Saved'
import { useAuth } from '../context/Auth'
import { useToast } from '../context/Toast'
import { useAudios } from '../hooks/useAudios'
import { Artwork } from '../components/Artwork'
import { PlayerControls } from '../components/PlayerBar'
import { AudioCard } from '../components/AudioCard'
import { Empty, Modal, Spinner } from '../components/ui'

const REASONS = [['duplicate', 'Duplicate of another entry'], ['broken', 'Wrong or broken ID'], ['inappropriate', 'Inappropriate content'], ['spam', 'Spam'], ['other', 'Something else']]

function ReportModal({ a, open, onClose }: { a: Audio; open: boolean; onClose: () => void }) {
  const { user } = useAuth(), toast = useToast()
  const [reason, setReason] = useState('duplicate'), [details, setDetails] = useState(''), [busy, setBusy] = useState(false)
  const send = async () => {
    setBusy(true)
    const { error } = await supabase.from('reports').insert({ audio_id: a.id, user_id: user!.id, reason, details: details.trim() || null })
    setBusy(false)
    if (error) return toast.err(error.code === '23505' ? 'You already reported this for that reason.' : error.message)
    toast.ok('Report sent. Thank you.'); onClose(); setDetails('')
  }
  return (
    <Modal open={open} onClose={onClose} title="Report this audio">
      {!user ? <p className="text-sm text-mute">Please <Link className="text-accent underline" to="/auth">sign in</Link> to send a report.</p> : (
        <div className="space-y-3">
          <div><label className="label" htmlFor="rr">Reason</label><select id="rr" className="input" value={reason} onChange={(e) => setReason(e.target.value)}>{REASONS.map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select></div>
          <div><label className="label" htmlFor="rd">Details (optional)</label><textarea id="rd" className="input" rows={3} maxLength={500} value={details} onChange={(e) => setDetails(e.target.value)} placeholder={reason === 'duplicate' ? 'Which ID is it a duplicate of?' : ''} /></div>
          <div className="flex justify-end gap-2"><button className="btn" onClick={onClose}>Cancel</button><button className="btn btn-primary" disabled={busy} onClick={send}>{busy && <Spinner />}Send report</button></div>
        </div>)}
    </Modal>
  )
}

export default function Detail() {
  const { rid } = useParams(), { version, catById } = useLibrary(), saved = useSaved(), toast = useToast()
  const [a, setA] = useState<Audio | null>(null), [state, setState] = useState<'loading' | 'ok' | 'missing'>('loading')
  const [copied, setCopied] = useState(false), [report, setReport] = useState(false)
  useEffect(() => {
    let dead = false
    if (!/^\d+$/.test(rid ?? '')) { setState('missing'); return }
    supabase.from('audios').select('*').eq('roblox_id', rid!).maybeSingle().then(({ data }) => {
      if (dead) return
      if (data) { setA(data as Audio); setState('ok') } else setState('missing')
    })
    return () => { dead = true }
  }, [rid, version])
  const related = useAudios({ sort: 'played', category: a?.category_id ?? '00000000-0000-0000-0000-000000000000', exclude: a?.id }, 6)

  if (state === 'loading') return <div className="grid gap-8 md:grid-cols-[320px_1fr]"><div className="skeleton aspect-square" /><div className="skeleton h-64" /></div>
  if (state === 'missing' || !a) return <Empty title="This audio is not in the archive" hint="It may have been removed, or it is waiting for review." action={{ to: '/browse', label: 'Browse audio' }} />
  const cat = catById(a.category_id), isSaved = saved.has(a.id)
  const copy = async () => { if (await copyText(String(a.roblox_id))) { setCopied(true); toast.ok(`Copied ${a.roblox_id}`); setTimeout(() => setCopied(false), 1500) } }
  const row = (icon: React.ReactNode, label: string, val: React.ReactNode) => <div className="flex items-center gap-2 text-sm text-mute">{icon}<span>{label}</span><span className="ml-auto text-ink">{val}</span></div>
  return (
    <>
      <div className="grid gap-8 md:grid-cols-[320px_1fr]">
        <Artwork a={a} className="aspect-square w-full rounded-2xl" />
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            {a.status !== 'approved' && <span className="chip border-amber-500/40 text-amber-400">{a.status === 'pending' ? 'Awaiting review' : 'Rejected'}</span>}
            {a.featured && <span className="rounded-md bg-accent px-1.5 py-0.5 text-[11px] font-semibold text-accentink">Featured</span>}
            {a.loud && <span className="rounded-md border border-red-500/40 bg-red-500/15 px-1.5 py-0.5 text-[11px] font-medium text-red-400">Loud</span>}
            {cat && <Link to={`/category/${cat.slug}`} className="chip hover:text-ink">{cat.name}</Link>}
          </div>
          <h1 className="mt-2 text-3xl font-bold sm:text-5xl">{a.name}</h1>
          <p className="mt-1 text-mute">{a.artist || 'Unknown artist'}</p>
          <div className="mt-5 flex flex-wrap items-center gap-2">
            <button onClick={copy} className="btn btn-primary font-mono text-base">{copied ? <Check className="h-4 w-4" /> : <Copy className="h-4 w-4" />}{a.roblox_id}</button>
            <button onClick={() => saved.toggle(a.id)} className={cn('btn', isSaved && 'border-accent/50 text-accent')} aria-pressed={isSaved}><Bookmark className={cn('h-4 w-4', isSaved && 'fill-current')} />{isSaved ? 'Saved' : 'Save'}</button>
            <button onClick={async () => (await copyText(location.href)) && toast.ok('Link copied')} className="btn"><Link2 className="h-4 w-4" />Share</button>
            <button onClick={() => setReport(true)} className="btn border-transparent text-mute"><Flag className="h-4 w-4" />Report</button>
          </div>
          <div className="panel mt-6 p-4"><PlayerControls audio={a} queue={[a, ...related.items.filter((r) => r.preview_url)]} /></div>
          {a.description && <p className="mt-5 max-w-2xl whitespace-pre-line text-sm leading-relaxed">{a.description}</p>}
          {a.tags.length > 0 && <div className="mt-4 flex flex-wrap gap-1.5">{a.tags.map((t) => <Link key={t} to={`/browse?q=${encodeURIComponent(t)}`} className="chip hover:text-ink">#{t}</Link>)}</div>}
          <div className="panel mt-6 grid max-w-md gap-2.5 p-4">
            {row(<Play className="h-4 w-4" />, 'Plays', fmtNum(a.play_count))}
            {row(<Bookmark className="h-4 w-4" />, 'Saved by', `${fmtNum(a.save_count)} people`)}
            {row(<Calendar className="h-4 w-4" />, 'Added', timeAgo(a.created_at))}
            {row(<User className="h-4 w-4" />, 'Uploader', a.uploader_name ? <Link className="text-accent hover:underline" to={`/u/${a.uploader_name}`}>{a.uploader_name}</Link> : 'Unknown')}
            {row(<span className="h-4 w-4 text-center text-xs">⏱</span>, 'Duration', fmtDur(a.duration_seconds))}
          </div>
        </div>
      </div>
      {related.items.length > 0 && <section className="mt-12"><h2 className="mb-2 text-xl font-semibold">More in {cat?.name ?? 'this category'}</h2><div className="-mx-2 flex gap-1 overflow-x-auto px-2 pb-2">{related.items.map((r) => <AudioCard key={r.id} a={r} list={related.items} className="w-40 shrink-0 sm:w-44" />)}</div></section>}
      <ReportModal a={a} open={report} onClose={() => setReport(false)} />
    </>
  )
}
