import React from 'react'
import ReactDOM from 'react-dom/client'
import { HashRouter } from 'react-router-dom'
import App from './App'
import './index.css'
import { PrefsProvider } from './context/Prefs'
import { ToastProvider } from './context/Toast'
import { AuthProvider } from './context/Auth'
import { LibraryProvider } from './context/Library'
import { SavedProvider } from './context/Saved'
import { PlayerProvider } from './context/Player'

ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <HashRouter>
      <PrefsProvider><ToastProvider><AuthProvider><LibraryProvider><SavedProvider><PlayerProvider>
        <App />
      </PlayerProvider></SavedProvider></LibraryProvider></AuthProvider></ToastProvider></PrefsProvider>
    </HashRouter>
  </React.StrictMode>,
)
