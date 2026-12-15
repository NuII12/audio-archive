import { useState } from 'react'
import { Link, Navigate, useNavigate, useSearchParams } from 'react-router-dom'
import { useAuth } from '../context/Auth'
import { useToast } from '../context/Toast'
import { Spinner } from '../components/ui'

export default function AuthPage() {
  const { user, signIn, signUp } = useAuth(), nav = useNavigate(), toast = useToast(), [sp] = useSearchParams()
  const next = sp.get('next') || '/'
  const [mode, setMode] = useState<'in' | 'up'>('in'), [email, setEmail] = useState(''), [pw, setPw] = useState(''), [name, setName] = useState(''), [busy, setBusy] = useState(false), [err, setErr] = useState('')
  if (user) return <Navigate to={next} replace />
  const submit = async (e: React.FormEvent) => {
    e.preventDefault(); setErr('')
    if (mode === 'up' && !/^[A-Za-z0-9_]{3,20}$/.test(name)) return setErr('Username: 3 to 20 letters, numbers or underscores.')
    if (pw.length < 8) return setErr('Password must be at least 8 characters.')
    setBusy(true)
    const r = mode === 'in' ? await signIn(email, pw) : await signUp(email, pw, name)
    setBusy(false)
    if (r === 'CONFIRM') { toast.ok('Check your email to confirm your account, then sign in.'); setMode('in') }
    else if (r) setErr(r)
    else { toast.ok(mode === 'in' ? 'Welcome back' : 'Account created'); nav(next, { replace: true }) }
  }
  return (
    <div className="mx-auto max-w-sm py-10">
      <h1 className="text-3xl font-bold">{mode === 'in' ? 'Sign in' : 'Create your account'}</h1>
      <p className="mt-1 text-sm text-mute">{mode === 'in' ? 'Sync saved audio and submit sounds.' : 'Free. Takes a few seconds.'}</p>
      <form onSubmit={submit} className="mt-6 space-y-4">
        {mode === 'up' && <div><label className="label" htmlFor="u">Username</label><input id="u" className="input" value={name} onChange={(e) => setName(e.target.value)} autoComplete="username" /></div>}
        <div><label className="label" htmlFor="e">Email</label><input id="e" type="email" required className="input" value={email} onChange={(e) => setEmail(e.target.value)} autoComplete="email" /></div>
        <div><label className="label" htmlFor="p">Password</label><input id="p" type="password" required className="input" value={pw} onChange={(e) => setPw(e.target.value)} autoComplete={mode === 'in' ? 'current-password' : 'new-password'} /></div>
        {err && <p className="text-sm text-red-400" role="alert">{err}</p>}
        <button className="btn btn-primary w-full" disabled={busy}>{busy && <Spinner />}{mode === 'in' ? 'Sign in' : 'Create account'}</button>
      </form>
      <p className="mt-4 text-sm text-mute">{mode === 'in' ? 'New here?' : 'Already have an account?'} <button className="text-accent underline" onClick={() => { setMode(mode === 'in' ? 'up' : 'in'); setErr('') }}>{mode === 'in' ? 'Create an account' : 'Sign in'}</button></p>
      <p className="mt-6 text-xs text-mute"><Link to="/" className="underline">Continue without an account</Link>. You can browse and save on this device.</p>
    </div>
  )
}
