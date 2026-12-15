import { Link, Route, Routes, useLocation } from 'react-router-dom'
import { Navbar } from './components/Navbar'
import { PlayerBar } from './components/PlayerBar'
import { usePlayer } from './context/Player'
import { configured } from './lib/supabase'
import Home from './pages/Home'
import Browse from './pages/Browse'
import Categories, { CategoryPage } from './pages/Categories'
import Detail from './pages/Detail'
import Add from './pages/Add'
import Check from './pages/Check'
import SavedPage from './pages/SavedPage'
import Community, { ProfilePage } from './pages/Community'
import Admin from './pages/Admin'
import SettingsPage from './pages/SettingsPage'
import AuthPage from './pages/AuthPage'

function Setup() {
  return (
    <div className="mx-auto max-w-xl px-4 py-24">
      <h1 className="text-3xl font-bold">Connect your database</h1>
      <p className="mt-3 text-mute">AudioArchive needs a Supabase project. Copy <code className="font-mono text-ink">.env.example</code> to <code className="font-mono text-ink">.env</code>, add your project URL and anon key, run <code className="font-mono text-ink">supabase/schema.sql</code> in the SQL editor, then restart. The README has the full walkthrough.</p>
    </div>
  )
}

export default function App() {
  const loc = useLocation(), { current } = usePlayer()
  if (!configured) return <Setup />
  return (
    <div className="flex min-h-screen flex-col">
      <Navbar />
      <main key={loc.pathname} className="mx-auto w-full max-w-[1400px] flex-1 animate-up px-4 py-8" style={{ paddingBottom: current ? '7rem' : undefined }}>
        <Routes>
          <Route path="/" element={<Home />} />
          <Route path="/browse" element={<Browse />} />
          <Route path="/categories" element={<Categories />} />
          <Route path="/category/:slug" element={<CategoryPage />} />
          <Route path="/audio/:rid" element={<Detail />} />
          <Route path="/add" element={<Add />} />
          <Route path="/check" element={<Check />} />
          <Route path="/saved" element={<SavedPage />} />
          <Route path="/community" element={<Community />} />
          <Route path="/u/:username" element={<ProfilePage />} />
          <Route path="/admin" element={<Admin />} />
          <Route path="/settings" element={<SettingsPage />} />
          <Route path="/auth" element={<AuthPage />} />
          <Route path="*" element={<div className="py-24 text-center"><h1 className="text-3xl font-bold">Page not found</h1><Link to="/" className="btn btn-primary mt-5">Back to Discover</Link></div>} />
        </Routes>
      </main>
      <footer className="border-t border-line py-6 text-center text-xs text-mute">AudioArchive is a community project and is not affiliated with Roblox Corporation.</footer>
      <PlayerBar />
    </div>
  )
}
