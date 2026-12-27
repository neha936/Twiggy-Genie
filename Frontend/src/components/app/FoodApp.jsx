import { useEffect, useRef, useState } from 'react'
import { useAuth } from '../../context/AppContext'
import AuthModal from './AuthModal'
import Landing from './Landing'
import Shell from './Shell'
import './app.css'

export default function FoodApp() {
  const { user, loading: authLoading } = useAuth()
  const [authOpen, setAuthOpen] = useState(false)
  const [seedPrompt, setSeedPrompt] = useState(null)
  const [initialSection, setInitialSection] = useState('overview')
  const pending = useRef(null)
  const wasUser = useRef(false)

  useEffect(() => {
    if (!user && wasUser.current) {
      setSeedPrompt(null)
      setInitialSection('overview')
      pending.current = null
    }
    wasUser.current = !!user
  }, [user])

  const openAuth = () => setAuthOpen(true)

  const handleCraving = (text) => {
    pending.current = { id: Date.now(), text }
    setAuthOpen(true)
  }

  // Once authenticated, route any pending craving into the AI agent
  const effectiveSeed = user ? seedPrompt : null
  const effectiveSection = user ? initialSection : 'overview'

  const onAuthClose = () => {
    setAuthOpen(false)
    if (user && pending.current) {
      setSeedPrompt(pending.current)
      setInitialSection('copilot')
      pending.current = null
    }
  }

  // Wait for the stored-JWT /me check before choosing a surface, so a fresh
  // session (or post-sign-out) can never flash the dashboard.
  if (authLoading) {
    return <div className="fp-app" style={{ display: 'grid', placeItems: 'center', minHeight: '100vh' }}><span className="fp-muted">Loading…</span></div>
  }

  if (user) {
    return (
      <>
        <Shell seedPrompt={effectiveSeed} initialSection={effectiveSection} />
        <AuthModal open={authOpen} onClose={onAuthClose} />
      </>
    )
  }

  return (
    <>
      <Landing onSignIn={openAuth} onCraving={handleCraving} />
      <AuthModal open={authOpen} onClose={() => setAuthOpen(false)} />
    </>
  )
}
