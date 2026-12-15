import { useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { Copy, Download, HelpCircle, Plus, ShieldCheck } from 'lucide-react'
import { checkIds, parseIds, STATUS_META, type CheckResult } from '../lib/roblox'
import { cn, copyText, download } from '../lib/util'
import { useToast } from '../context/Toast'
import { PageHead, Spinner } from '../components/ui'

export default function Check() {
  const [text, setText] = useState(''), [res, setRes] = useState<CheckResult[]>([]), [busy, setBusy] = useState(false), [info, setInfo] = useState(''), toast = useToast()
  const parsed = useMemo(() => parseIds(text), [text])
  const run = async () => {
    if (!parsed.valid.length && !parsed.invalid.length) return toast.err('Paste at least one ID.')
    setBusy(true)
    const bad: CheckResult[] = parsed.invalid.map((id) => ({ id, status: 'invalid', verified: true, note: 'Not a valid Roblox asset ID. Use digits only.' }))
    const real = await checkIds(parsed.valid)
    setRes([...real, ...bad]); setBusy(false)
    setInfo(`${parsed.valid.length + parsed.invalid.length} checked${parsed.dups ? `, ${parsed.dups} duplicate${parsed.dups > 1 ? 's' : ''} removed` : ''}.`)
  }
  const counts = res.reduce<Record<string, number>>((m, r) => ((m[r.status] = (m[r.status] || 0) + 1), m), {})
  const csv = () => download('audio-id-check.csv', ['id,status,verified,name,creator,note', ...res.map((r) => [r.id, r.status, r.verified, r.name ?? '', r.creator ?? '', r.note ?? ''].map((v) => `"${String(v).replace(/"/g, '""')}"`).join(','))].join('\n'))
  return (
    <div className="mx-auto max-w-4xl">
      <PageHead title="Check IDs" sub="Paste one or many Roblox audio IDs, separated by commas, spaces or new lines." />
      <div className="panel p-4">
        <textarea className="input min-h-36 font-mono" value={text} onChange={(e) => setText(e.target.value)} placeholder={'1837879082\n142376088, 9120386436'} aria-label="Audio IDs" />
        <div className="mt-3 flex flex-wrap items-center gap-3"><button className="btn btn-primary" onClick={run} disabled={busy}>{busy ? <Spinner /> : <ShieldCheck className="h-4 w-4" />}{busy ? 'Checking…' : 'Check IDs'}</button>
          <span className="text-xs text-mute">{parsed.valid.length} valid{parsed.invalid.length ? `, ${parsed.invalid.length} invalid` : ''}{parsed.dups ? `, ${parsed.dups} duplicate${parsed.dups > 1 ? 's' : ''} will be removed` : ''}. Up to 50 per batch are checked at once.</span></div>
      </div>
      <p className="mt-3 flex gap-2 text-xs text-mute"><HelpCircle className="h-4 w-4 shrink-0" />Results come from Roblox’s public endpoints. “Verified” means Roblox gave a clear answer. When it did not, the result says Unknown instead of guessing. Whether an audio is usable in <i>your</i> experience depends on permissions that cannot be checked from outside Roblox.</p>
      {res.length > 0 && (
        <section className="mt-6 animate-up">
          <div className="mb-3 flex flex-wrap items-center gap-2"><span className="text-sm text-mute">{info}</span>
            {Object.entries(counts).map(([k, n]) => <span key={k} className={cn('chip', STATUS_META[k as keyof typeof STATUS_META].cls)}>{n} {STATUS_META[k as keyof typeof STATUS_META].label}</span>)}
            <div className="ml-auto flex gap-2"><button className="btn btn-sm" onClick={async () => (await copyText(res.filter((r) => r.status === 'available').map((r) => r.id).join('\n'))) && toast.ok('Copied available IDs')}><Copy className="h-3.5 w-3.5" />Copy available</button><button className="btn btn-sm" onClick={csv}><Download className="h-3.5 w-3.5" />Export CSV</button></div></div>
          <div className="space-y-2">
            {res.map((r) => (
              <div key={r.id} className="panel flex flex-wrap items-center gap-3 p-3 text-sm">
                <button className="btn btn-sm font-mono" onClick={async () => (await copyText(r.id)) && toast.ok(`Copied ${r.id}`)}><Copy className="h-3.5 w-3.5" />{r.id}</button>
                <div className="min-w-0 flex-1"><div className="truncate font-medium">{r.name ?? 'Name not available'}{r.creator && <span className="font-normal text-mute"> by {r.creator}</span>}</div><div className="text-xs text-mute">{r.note}{r.duration != null && ` Duration ${r.duration}s.`}</div></div>
                <span className={cn('chip', STATUS_META[r.status].cls)}>{STATUS_META[r.status].label}</span>
                <span className="text-xs text-mute">{r.verified ? 'Verified' : 'Unverified'}</span>
                {(r.status === 'available' || r.status === 'restricted') && <Link to={`/add?id=${r.id}`} className="btn btn-sm"><Plus className="h-3.5 w-3.5" />Add to archive</Link>}
              </div>))}
          </div>
        </section>)}
    </div>
  )
}
