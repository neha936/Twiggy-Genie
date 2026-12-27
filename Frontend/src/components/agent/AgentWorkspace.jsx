import { useEffect, useRef, useState } from 'react'
import { useAuth, useCart } from '../../context/AppContext'
import { useAgentChat } from '../../hooks/useAgentChat'
import { orderApi } from '../../services/api'
import { ParticleAgent } from './ParticleAgent'
import DashboardPage from '../dashboard/DashboardPage'
import DiscoveryView from '../dashboard/DiscoveryView'

const PROMPTS = [
  'Find vegetarian food in Delhi.',
  'Show me South Indian restaurants.',
  'Find Jain food under ₹500.',
  'Show me the cheapest dosa.',
  'Add two Mysore Masala Dosas to my cart.',
  'Order 1 paneer tikka bowl',
  'Paneer tikka order kar do',
  'मुझे एक plain dosa order करना है',
  'दक्षिण भारतीय शाकाहारी खाना दिखाओ',
]

const LANGUAGES = [
  { id: 'auto', label: 'Auto' },
  { id: 'english', label: 'English' },
  { id: 'hinglish', label: 'Hinglish' },
  { id: 'hindi', label: 'हिंदी' },
]

const TOOL_META = {
  search_restaurants: { label: 'Searching restaurants', done: 'Found matching restaurants.' },
  get_menu: { label: 'Fetching menu', done: 'Menu loaded.' },
  add_to_cart: { label: 'Adding dishes to cart', done: 'Cart updated.' },
  view_cart: { label: 'Viewing cart', done: 'Cart loaded.' },
  preview_order: { label: 'Preparing order preview', done: 'Waiting for your confirmation.' },
  place_order: { label: 'Placing order', done: 'Order placed.' },
  track_order: { label: 'Tracking order', done: 'Order status loaded.' },
  cancel_order: { label: 'Cancelling order', done: 'Order cancelled.' },
}

const STATUS_TEXT = {
  idle: 'Ready when you are',
  listening: 'Listening',
  thinking: 'Thinking',
  research: 'Researching',
  reading: 'Reading',
  review: 'Reviewing',
  analyse: 'Analysing',
  voice: 'Voice mode',
  speaking: 'Speaking',
  streaming: 'Streaming',
  error: 'Something went wrong',
  asleep: 'Asleep',
}

function money(value) {
  return `₹${Number(value || 0).toLocaleString('en-IN')}`
}

function LoginForm() {
  const { login, register } = useAuth()
  const [mode, setMode] = useState('login')
  const [name, setName] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)

  const submit = async (event) => {
    event.preventDefault()
    setBusy(true)
    setError('')
    try {
      if (mode === 'register') await register({ name, email, password })
      else await login(email, password)
    } catch (err) {
      setError(err.message || 'Authentication failed')
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="auth-screen">
      <form className="auth-card" onSubmit={submit}>
        <div className="brand-mark">F</div>
        <h1>FoodPilot AI</h1>
        <p className="muted">Your premium food-ordering agent</p>
        <div className="auth-tabs">
          <button type="button" className={mode === 'login' ? 'active' : ''} onClick={() => setMode('login')}>Login</button>
          <button type="button" className={mode === 'register' ? 'active' : ''} onClick={() => setMode('register')}>Register</button>
        </div>
        {mode === 'register' && (
          <label>
            Name
            <input value={name} onChange={(e) => setName(e.target.value)} minLength={2} required />
          </label>
        )}
        <label>
          Email
          <input type="email" value={email} onChange={(e) => setEmail(e.target.value)} required />
        </label>
        <label>
          Password
          <input type="password" value={password} onChange={(e) => setPassword(e.target.value)} minLength={mode === 'register' ? 8 : 1} required />
        </label>
        {error && <div className="form-error">{error}</div>}
        <button className="primary-btn" disabled={busy}>{busy ? 'Please wait…' : mode === 'register' ? 'Create account' : 'Continue'}</button>
      </form>
    </div>
  )
}

function ToolTrace({ summary }) {
  const meta = TOOL_META[summary.tool] || { label: summary.tool, done: summary.summary || 'Done.' }
  const failed = summary.status === 'failed' || summary.status === 'error'
  return (
    <details className={`tool-trace ${failed ? 'failed' : ''}`}>
      <summary>
        <span className="trace-icon">{failed ? '!' : '✓'}</span>
        <span>{failed ? meta.label : meta.done}</span>
        {summary.duration_ms != null && <em>{summary.duration_ms}ms</em>}
      </summary>
      <div className="trace-body">
        <strong>{summary.tool}</strong>
        <p>{summary.summary || meta.done}</p>
        {failed && <p className="form-error">Tool execution failed.</p>}
      </div>
    </details>
  )
}

function OrderConfirmationCard({ order }) {
  if (!order?.id) return null
  const items = order.items || []
  return (
    <div className="order-confirm-card">
      <div className="order-confirm-head">
        <strong>Order placed</strong>
        <span className="pill">{order.status || 'pending'}</span>
      </div>
      <p className="muted">Order ID: {String(order.id).slice(0, 8)}</p>
      <ul>
        {items.map((item) => (
          <li key={item.id || item.dish_id}>
            {item.dish_name} × {item.quantity}
          </li>
        ))}
      </ul>
      <div className="order-confirm-foot">
        <span>Total {money(order.total_amount)}</span>
        {order.eta_minutes != null && <span>ETA ≈ {order.eta_minutes} min</span>}
      </div>
    </div>
  )
}

function ChatMessage({ message }) {
  const time = message.created_at ? new Date(message.created_at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) : ''
  const traces = message.tool_summaries || []
  return (
    <article className={`message ${message.role}`}>
      <div className="bubble">
        <p>{message.content}</p>
        {message.order && <OrderConfirmationCard order={message.order} />}
        {traces.length > 0 && (
          <div className="traces">
            {traces.map((t, i) => <ToolTrace key={`${t.tool}-${i}`} summary={t} />)}
          </div>
        )}
        {message.needs_confirmation && <div className="confirm-note">Waiting for your explicit confirmation.</div>}
        <time>{time}</time>
      </div>
    </article>
  )
}

function MessageComposer({ onSend, disabled }) {
  const [value, setValue] = useState('')
  const submit = () => {
    const text = value.trim()
    if (!text || disabled) return
    onSend(text)
    setValue('')
  }
  return (
    <div className="composer">
      <textarea
        value={value}
        onChange={(e) => setValue(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === 'Enter' && !e.shiftKey) {
            e.preventDefault()
            submit()
          }
        }}
        placeholder="Ask FoodPilot AI…"
        rows={1}
        disabled={disabled}
        aria-label="Message FoodPilot AI"
      />
      <button className="primary-btn" onClick={submit} disabled={disabled || !value.trim()}>{disabled ? '…' : 'Send'}</button>
    </div>
  )
}

function CartPanel({ cart, onReview, reviewing }) {
  const c = cart.cart
  const items = c?.items || []
  return (
    <section className="panel cart-panel">
      <div className="panel-head">
        <h2>Live cart</h2>
        <span className="pill">{cart.itemCount}</span>
      </div>
      {cart.loading && <p className="muted">Loading cart…</p>}
      {cart.error && <p className="form-error">{cart.error}</p>}
      {!cart.loading && !cart.error && items.length === 0 && <p className="muted">Your cart is empty. Ask the agent to add dishes.</p>}
      <div className="cart-items">
        {items.map((item) => (
          <div className="cart-item" key={item.id}>
            <div>
              <strong>{item.dish_name}</strong>
              <span>{item.restaurant_name}</span>
              {item.allergen_conflicts?.length > 0 && <em className="warn">Allergen conflict</em>}
            </div>
            <div className="qty">
              <button onClick={() => cart.update(item.id, item.quantity - 1)} disabled={item.quantity <= 1} aria-label="Decrease quantity">−</button>
              <b>{item.quantity}</b>
              <button onClick={() => cart.update(item.id, item.quantity + 1)} aria-label="Increase quantity">+</button>
            </div>
            <div className="cart-right">
              <span>{money(item.subtotal)}</span>
              <button className="ghost-btn" onClick={() => cart.remove(item.id)} aria-label="Remove item">Remove</button>
            </div>
          </div>
        ))}
      </div>
      {items.length > 0 && (
        <div className="cart-summary">
          <div><span>Subtotal</span><b>{money(cart.subtotal)}</b></div>
          <div><span>Delivery fee</span><b>{money(cart.deliveryFee)}</b></div>
          <div className="total"><span>Grand total</span><b>{money(cart.grandTotal)}</b></div>
          {c?.budget_exceeded && <p className="form-error">Budget exceeded{c.budget ? ` (₹${c.budget})` : ''}.</p>}
          <button className="primary-btn block" onClick={onReview} disabled={reviewing}>{reviewing ? 'Preparing…' : 'Review order'}</button>
        </div>
      )}
    </section>
  )
}

function OrderPreviewPanel({ preview, onConfirm, onCancel, busy }) {
  if (!preview) return null
  return (
    <div className="preview-overlay" role="dialog" aria-modal="true" aria-label="Order preview">
      <div className="preview-card">
        <h2>Order preview</h2>
        <p className="muted">{preview.delivery_address}</p>
        <div className="preview-items">
          {preview.items.map((item) => (
            <div className="preview-item" key={item.id}>
              <div><strong>{item.dish_name}</strong><span>{item.restaurant_name} · Qty {item.quantity}</span></div>
              <b>{money(item.subtotal)}</b>
            </div>
          ))}
        </div>
        <div className="cart-summary">
          <div><span>Subtotal</span><b>{money(preview.subtotal)}</b></div>
          <div><span>Delivery fee</span><b>{money(preview.delivery_fee)}</b></div>
          <div className="total"><span>Final amount</span><b>{money(preview.grand_total)}</b></div>
        </div>
        {preview.eta && <p className="muted">ETA ≈ {preview.eta.overall_total_minutes} min (approximate)</p>}
        {preview.errors?.length > 0 && preview.errors.map((e) => <p className="form-error" key={e}>{e}</p>)}
        {preview.warnings?.length > 0 && preview.warnings.map((w) => <p className="warn" key={w}>{w}</p>)}
        <div className="preview-actions">
          <button className="ghost-btn" onClick={onCancel}>Go back</button>
          <button className="primary-btn" onClick={onConfirm} disabled={busy || !preview.ready}>Confirm order</button>
        </div>
      </div>
    </div>
  )
}

function OrdersPanel({ orders, loading, error }) {
  return (
    <section className="panel orders-panel">
      <h2>My orders</h2>
      {loading && <p className="muted">Loading orders…</p>}
      {error && <p className="form-error">{error}</p>}
      {!loading && !error && orders.length === 0 && <p className="muted">No orders yet.</p>}
      {orders.map((order) => (
        <div className="order-card" key={order.id}>
          <div className="order-head"><strong>{money(order.total_amount)}</strong><span className="pill">{order.status}</span></div>
          <p className="muted">{order.delivery_address}</p>
          <p className="muted">{order.items?.length || 0} items · {new Date(order.created_at).toLocaleString()}</p>
        </div>
      ))}
    </section>
  )
}

function ProfilePanel() {
  const { user } = useAuth()
  const p = user?.profile
  return (
    <section className="panel">
      <h2>Profile</h2>
      <div className="profile-grid">
        <div><span>Name</span><b>{p?.full_name || user?.email}</b></div>
        <div><span>Email</span><b>{user?.email}</b></div>
        <div><span>Diet</span><b>{p?.diet || '—'}</b></div>
        <div><span>City</span><b>{p?.city || '—'}</b></div>
        <div><span>Budget</span><b>{p?.budget ? money(p.budget) : '—'}</b></div>
        <div><span>Address</span><b>{p?.address || '—'}</b></div>
      </div>
    </section>
  )
}

export default function AgentWorkspace({ pendingPrompt, onPendingPromptConsumed } = {}) {
  const { user, loading: authLoading, logout } = useAuth()
  const cart = useCart()
  const [language, setLanguage] = useState('auto')
  const [ordersVersion, setOrdersVersion] = useState(0)
  const chat = useAgentChat({
    onCartChanged: cart.refresh,
    onOrderPlaced: () => setOrdersVersion((v) => v + 1),
  })
  const [view, setView] = useState('dashboard')
  const [orders, setOrders] = useState([])
  const [ordersLoading, setOrdersLoading] = useState(false)
  const [ordersError, setOrdersError] = useState('')
  const endRef = useRef(null)
  const lastPromptRef = useRef(null)

  useEffect(() => {
    if (!user || !pendingPrompt || lastPromptRef.current === pendingPrompt) return
    lastPromptRef.current = pendingPrompt
    setView('agent')
    chat.sendMessage(pendingPrompt, { language })
    onPendingPromptConsumed?.()
  }, [user, pendingPrompt, chat, onPendingPromptConsumed, language])

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: 'smooth' })
  }, [chat.messages, chat.loading])

  useEffect(() => {
    if (view !== 'orders') return
    let active = true
    setOrdersLoading(true)
    setOrdersError('')
    orderApi.list()
      .then((res) => active && setOrders(res.items || []))
      .catch((err) => active && setOrdersError(err.message || 'Could not load orders'))
      .finally(() => active && setOrdersLoading(false))
    return () => { active = false }
  }, [view, ordersVersion])

  if (authLoading) return <div className="auth-screen"><div className="auth-card"><p className="muted">Loading…</p></div></div>
  if (!user) return <LoginForm />

  const ask = (text) => {
    setView('agent')
    chat.sendMessage(text, { language })
  }

  const nav = [
    ['dashboard', 'Dashboard'],
    ['restaurants', 'Restaurants'],
    ['explore', 'Explore Food'],
    ['orders', 'My Orders'],
    ['cart', 'Cart'],
    ['agent', 'AI Agent'],
    ['more', 'More'],
  ]

  return (
    <div className="shell">
      <aside className="sidebar">
        <div className="brand"><div className="brand-mark">F</div><div><strong>FoodPilot</strong><span>AI</span></div></div>
        <button className="side-btn primary" onClick={() => { chat.reset(); setView('agent') }}>+ New conversation</button>
        <nav>
          {nav.map(([key, label]) => (
            <button key={key} className={view === key ? 'side-btn active' : 'side-btn'} onClick={() => setView(key)}>{label}</button>
          ))}
        </nav>
        <div className="side-footer">
          <div className="user-chip">{user.email}</div>
          <button className="ghost-btn" onClick={logout}>Logout</button>
        </div>
      </aside>

      <main className="center">
        {view === 'dashboard' && <DashboardPage chat={chat} onAsk={ask} onNavigate={setView} refreshKey={ordersVersion} />}
        {view === 'restaurants' && <DiscoveryView mode="restaurants" />}
        {view === 'explore' && <DiscoveryView mode="explore" />}
        {view === 'agent' && (
          <>
            <header className="agent-header">
              <div className="particle-wrap"><ParticleAgent state={chat.particleState} /></div>
              <div>
                <h1>FoodPilot AI</h1>
                <p className="status">{STATUS_TEXT[chat.particleState] || 'Ready'}</p>
              </div>
              <div className="lang-pill" role="group" aria-label="Reply language">
                {LANGUAGES.map((lang) => (
                  <button
                    key={lang.id}
                    type="button"
                    className={language === lang.id ? 'active' : ''}
                    onClick={() => setLanguage(lang.id)}
                  >
                    {lang.label}
                  </button>
                ))}
              </div>
            </header>
            <section className="chat" aria-live="polite">
              {chat.messages.length === 0 && (
                <div className="welcome">
                  <h2>What are you craving?</h2>
                  <p className="muted">I can search restaurants, check menus, manage your cart, and preview orders safely.</p>
                  <div className="prompt-grid">
                    {PROMPTS.map((p) => <button key={p} className="prompt-chip" onClick={() => ask(p)}>{p}</button>)}
                  </div>
                </div>
              )}
              {chat.messages.map((m) => <ChatMessage key={m.id} message={m} />)}
              {chat.loading && <div className="message assistant"><div className="bubble muted">Thinking…</div></div>}
              {chat.error && <div className="form-error center-error">{chat.error}</div>}
              <div ref={endRef} />
            </section>
            <MessageComposer onSend={(text) => chat.sendMessage(text, { language })} disabled={chat.loading} />
          </>
        )}
        {view === 'orders' && <OrdersPanel orders={orders} loading={ordersLoading} error={ordersError} />}
        {view === 'cart' && <CartPanel cart={cart} onReview={() => chat.sendMessage('Please preview my order', { language })} reviewing={chat.loading} />}
        {view === 'more' && <div className="stack"><ProfilePanel /><section className="panel"><h2>Settings</h2><p className="muted">Preferences are managed from your profile. Agent conversations are kept for this session.</p></section></div>}
      </main>

      {view !== 'cart' && (
        <aside className="right">
          <CartPanel cart={cart} onReview={() => chat.sendMessage('Please preview my order', { language })} reviewing={chat.loading} />
        </aside>
      )}

      <OrderPreviewPanel preview={chat.pendingConfirmation} onConfirm={chat.confirmOrder} onCancel={chat.clearPending} busy={chat.loading} />
    </div>
  )
}
