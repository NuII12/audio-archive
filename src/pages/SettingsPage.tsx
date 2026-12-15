import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { supabase } from '../lib/supabase'
import { LANGS, type Lang } from '../lib/i18n'
import { usePrefs } from '../context/Prefs'
import { useAuth } from '../context/Auth'
import { useToast } from '../context/Toast'
import { PageHead, Spinner } from '../components/ui'

const Sec = ({ title, children }: { title: string; children: React.ReactNode }) => <section className="panel mb-4 p-4"><h2 className="mb-3 font-display text-lg font-semibold">{title}</h2><div className="space-y-3">{children}</div></section>
const Row = ({ label, children }: { label: string; children: React.ReactNode }) => <label className="flex items-center justify-between gap-4 text-sm"><span>{label}</span>{children}</label>

export default function SettingsPage() {
  const { prefs, set } = usePrefs(), { user, profile, refresh, signOut } = useAuth(), toast = useToast()
  const [name, setName] = useState(''), [pw, setPw] = useState(''), [busy, setBusy] = useState(false)
  useEffect(() => setName(profile?.username ?? ''), [profile?.username])
  const saveName = async () => {
    if (!/^[A-Za-z0-9_]{3,20}$/.test(name)) return toast.err('Username: 3 to 20 letters, numbers or underscores.')
    setBusy(true); const { error } = await supabase.from('profiles').update({ username: name }).eq('id', user!.id); setBusy(false)
    error ? toast.err(error.code === '23505' ? 'That username is taken.' : error.message) : (toast.ok('Username updated'), refresh())
  }
  const savePw = async () => {
    if (pw.length < 8) return toast.err('Password must be at least 8 characters.')
    setBusy(true); const { error } = await supabase.auth.updateUser({ password: pw }); setBusy(false)
    error ? toast.err(error.message) : (toast.ok('Password changed'), setPw(''))
  }
  return (
    <div className="mx-auto max-w-2xl">
      <PageHead title="Settings" sub="Appearance and playback preferences are stored on this device." />
      <Sec title="Appearance">
        <Row label="Theme"><select className="input w-auto" value={prefs.theme} onChange={(e) => set({ theme: e.target.value as any })}><option value="dark">Dark</option><option value="light">Light</option><option value="system">Match system</option></select></Row>
        <Row label="Language"><select className="input w-auto" value={prefs.lang} onChange={(e) => set({ lang: e.target.value as Lang })}>{Object.entries(LANGS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select></Row>
        <Row label="Default browsing mode"><select className="input w-auto" value={prefs.view} onChange={(e) => set({ view: e.target.value as any })}><option value="grid">Grid</option><option value="list">List</option></select></Row>
        <p className="text-xs text-mute">Navigation and key labels are translated. Other screens are English for now.</p>
      </Sec>
      <Sec title="Audio player">
        <Row label="Play next track automatically"><input type="checkbox" checked={prefs.autoNext} onChange={(e) => set({ autoNext: e.target.checked })} /></Row>
        <Row label={`Default volume (${Math.round(prefs.volume * 100)}%)`}><input type="range" min={0} max={1} step={0.01} value={prefs.volume} onChange={(e) => set({ volume: +e.target.value })} /></Row>
        <Row label="Default speed"><select className="input w-auto" value={prefs.speed} onChange={(e) => set({ speed: +e.target.value })}>{[0.5, 0.75, 1, 1.25, 1.5, 2].map((s) => <option key={s} value={s}>{s}x</option>)}</select></Row>
      </Sec>
      <Sec title="Notifications"><Row label="Show a toast when someone adds new audio"><input type="checkbox" checked={prefs.notify} onChange={(e) => set({ notify: e.target.checked })} /></Row></Sec>
      <Sec title="Account">
        {!user ? <p className="text-sm text-mute"><Link to="/auth" className="text-accent underline">Sign in</Link> to manage your account.</p> : <>
          <p className="text-sm text-mute">Signed in as {user.email}</p>
          <div className="flex gap-2"><input className="input" value={name} onChange={(e) => setName(e.target.value)} aria-label="Username" /><button className="btn" onClick={saveName} disabled={busy || name === profile?.username}>{busy && <Spinner />}Save username</button></div>
          <div className="flex gap-2"><input className="input" type="password" placeholder="New password" value={pw} onChange={(e) => setPw(e.target.value)} autoComplete="new-password" aria-label="New password" /><button className="btn" onClick={savePw} disabled={busy || !pw}>Change password</button></div>
          <button className="btn btn-danger" onClick={signOut}>Sign out</button></>}
      </Sec>
    </div>
  )
}
