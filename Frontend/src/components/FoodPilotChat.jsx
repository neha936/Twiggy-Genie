import { useState } from 'react'

const PROD_API_BASE = 'https://twiggy-genie-i1e0.onrender.com';
const API = (
  import.meta.env.VITE_API_BASE_URL ||
  import.meta.env.VITE_BACKEND_URL ||
  (import.meta.env.PROD ? PROD_API_BASE : '')
).replace(/\/+$/, '');
const TOKEN_KEY = 'foodpilot_token'

async function api(path, { method = 'GET', body, token } = {}) {
  const res = await fetch(`${API}${path}`, {
    method,
    headers: {
      'Content-Type': 'application/json',
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    },
    body: body ? JSON.stringify(body) : undefined,
  })
  const data = await res.json().catch(() => ({}))
  if (!res.ok) throw new Error(data.detail || `Request failed (${res.status})`)
  return data
}

function Bubble({ role, children }) {
  return <div style={{ display: 'flex', justifyContent: role === 'user' ? 'flex-end' : 'flex-start', margin: '8px 0' }}>
    <div style={{
      maxWidth: '78%', padding: '10px 12px', borderRadius: 12,
      background: role === 'user' ? '#2563eb' : '#f1f5f9',
      color: role === 'user' ? '#fff' : '#0f172a', whiteSpace: 'pre-wrap',
    }}>{children}</div>
  </div>
}

export default function FoodPilotChat() {
  const [token, setToken] = useState(() => localStorage.getItem(TOKEN_KEY) || '')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [authMode, setAuthMode] = useState('login')
  const [messages, setMessages] = useState([])
  const [input, setInput] = useState('')
  const [conversationId, setConversationId] = useState(null)
  const [confirmation, setConfirmation] = useState(null)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')

  async function authenticate() {
    setError('')
    try {
      const path = authMode === 'login' ? '/api/v1/auth/login' : '/api/v1/auth/register'
      const body = authMode === 'login' ? { email, password } : { name: email.split('@')[0] || 'FoodPilot User', email, password }
      const data = await api(path, { method: 'POST', body })
      const next = data.access_token || data.token
      localStorage.setItem(TOKEN_KEY, next)
      setToken(next)
      setMessages([{ role: 'assistant', text: 'Signed in. Ask me to find food, build a cart, preview an order, or track one.' }])
    } catch (err) {
      setError(err.message)
    }
  }

  function logout() {
    localStorage.removeItem(TOKEN_KEY)
    setToken('')
    setMessages([])
    setConversationId(null)
    setConfirmation(null)
  }

  async function send(text) {
    const message = (text ?? input).trim()
    if (!message || loading) return
    setError('')
    setInput('')
    setMessages((m) => [...m, { role: 'user', text: message }])
    setLoading(true)
    try {
      const data = await api('/api/v1/agent/chat', {
        method: 'POST',
        token,
        body: { message, conversation_id: conversationId },
      })
      setConversationId(data.conversation_id)
      setConfirmation(data.confirmation || null)
      const tools = (data.tool_calls || []).map((t) => `${t.name}:${t.status}`).join(', ')
      setMessages((m) => [...m, { role: 'assistant', text: data.message + (tools ? `\n\nTools: ${tools}` : '') }])
    } catch (err) {
      setError(err.message)
      setMessages((m) => [...m, { role: 'assistant', text: `Sorry, I could not complete that: ${err.message}` }])
    } finally {
      setLoading(false)
    }
  }

  if (!token) {
    return (
      <section style={{ maxWidth: 420, margin: '60px auto', fontFamily: 'system-ui, sans-serif' }}>
        <h1>FoodPilot AI</h1>
        <p>Sign in to chat with the food-ordering assistant.</p>
        <div style={{ display: 'flex', gap: 8, marginBottom: 12 }}>
          <button onClick={() => setAuthMode('login')} style={{ fontWeight: authMode === 'login' ? 700 : 400 }}>Login</button>
          <button onClick={() => setAuthMode('register')} style={{ fontWeight: authMode === 'register' ? 700 : 400 }}>Register</button>
        </div>
        <input value={email} onChange={(e) => setEmail(e.target.value)} placeholder="Email" style={{ width: '100%', padding: 10, marginBottom: 8 }} />
        <input value={password} onChange={(e) => setPassword(e.target.value)} placeholder="Password" type="password" style={{ width: '100%', padding: 10, marginBottom: 8 }} />
        <button onClick={authenticate} style={{ padding: '10px 16px' }}>{authMode === 'login' ? 'Login' : 'Register'}</button>
        {error && <p style={{ color: '#dc2626' }}>{error}</p>}
      </section>
    )
  }

  return (
    <section style={{ maxWidth: 720, margin: '40px auto', fontFamily: 'system-ui, sans-serif' }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
        <h1>FoodPilot AI</h1>
        <button onClick={logout}>Logout</button>
      </div>
      <div style={{ border: '1px solid #cbd5e1', borderRadius: 12, minHeight: 420, padding: 12, background: '#fff' }}>
        {messages.map((m, i) => <Bubble key={i} role={m.role}>{m.text}</Bubble>)}
        {loading && <Bubble role="assistant">Thinking…</Bubble>}
        {confirmation && (
          <div style={{ border: '1px solid #f59e0b', borderRadius: 10, padding: 12, margin: '10px 0', background: '#fffbeb' }}>
            <strong>Order preview</strong>
            <div>Total: ₹{confirmation.grand_total} • Items: {confirmation.item_count}</div>
            <div style={{ fontSize: 12, color: '#64748b' }}>{confirmation.delivery_address}</div>
            <button onClick={() => send(`Confirm order total ${confirmation.grand_total}`)} disabled={loading} style={{ marginTop: 8 }}>
              Confirm order
            </button>
          </div>
        )}
        {error && <p style={{ color: '#dc2626' }}>{error}</p>}
      </div>
      <div style={{ display: 'flex', gap: 8, marginTop: 10 }}>
        <input value={input} onChange={(e) => setInput(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && send()} placeholder="Ask FoodPilot…" style={{ flex: 1, padding: 10 }} />
        <button onClick={() => send()} disabled={loading}>Send</button>
      </div>
    </section>
  )
}
