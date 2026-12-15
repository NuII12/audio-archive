import { Link, useNavigate } from 'react-router-dom'
import { useAuth } from '../context/Auth'
import { AudioForm } from '../components/AudioForm'
import { PageHead, Spinner } from '../components/ui'

export default function Add() {
  const { user, loading } = useAuth(), nav = useNavigate()
  if (loading) return <Spinner />
  return (
    <div className="mx-auto max-w-3xl">
      <PageHead title="Add a sound" sub="Share a Roblox audio ID with everyone. Duplicates are blocked and the ID is checked against Roblox when possible." />
      {!user ? (
        <div className="panel p-6"><p className="text-sm text-mute">You need a free account to submit sounds, so we can credit you and stop spam.</p><Link to="/auth?next=/add" className="btn btn-primary mt-4">Sign in or create an account</Link></div>
      ) : <div className="panel p-5"><AudioForm onDone={(a) => nav(a.status === 'approved' ? `/audio/${a.roblox_id}` : '/community')} /></div>}
    </div>
  )
}
