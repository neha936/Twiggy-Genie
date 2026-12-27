import { useState } from 'react'
import { useAuth } from '../../context/AppContext'

export default function AuthModal({ open, onClose }) {
  const { login, register } = useAuth()
  const [mode, setMode] = useState('login')
  const [name, setName] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)

  if (!open) return null

  const submit = async (e) => {
    e.preventDefault()
    setBusy(true)
    setError('')
    try {
      if (mode === 'register') await register({ name: name || email.split('@')[0], email, password })
      else await login(email, password)
      onClose()
    } catch (err) {
      setError(err.message || 'Authentication failed')
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="fp-modal-overlay" onClick={onClose}>
      <div className="fp-modal" onClick={(e) => e.stopPropagation()}>
        <h2>{mode === 'login' ? 'Welcome back' : 'Create account'}</h2>
        <p className="sub">{mode === 'login' ? 'Sign in to order and chat with your AI co-pilot.' : 'Join FoodPilot AI in seconds.'}</p>
        <div className="fp-auth-tabs">
          <button type="button" className={mode === 'login' ? 'active' : ''} onClick={() => { setMode('login'); setError('') }}>Sign In</button>
          <button type="button" className={mode === 'register' ? 'active' : ''} onClick={() => { setMode('register'); setError('') }}>Register</button>
        </div>
        <form onSubmit={submit}>
          {mode === 'register' && (
            <div className="fp-field">
              <label>Name</label>
              <input value={name} onChange={(e) => setName(e.target.value)} placeholder="Your name" minLength={2} />
            </div>
          )}
          <div className="fp-field">
            <label>Email</label>
            <input type="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="you@example.com" required />
          </div>
          <div className="fp-field">
            <label>Password</label>
            <input type="password" value={password} onChange={(e) => setPassword(e.target.value)} placeholder="••••••••" minLength={mode === 'register' ? 8 : 1} required />
          </div>
          {error && <div className="fp-err" style={{ marginBottom: 12 }}>{error}</div>}
          <button className="fp-btn-block" disabled={busy}>{busy ? 'Please wait…' : mode === 'login' ? 'Sign In' : 'Create Account'}</button>
        </form>
      </div>
    </div>
  )
}
