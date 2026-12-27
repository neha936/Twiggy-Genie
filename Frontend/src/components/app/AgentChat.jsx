import { useEffect, useRef, useState } from 'react'
import { useAgentChat } from '../../hooks/useAgentChat'
import { useAuth, useCart } from '../../context/AppContext'
import { cartApi } from '../../services/api'
import DishImage from './DishImage'

const LANGS = [
  { id: 'auto', label: 'Auto', rec: 'en-IN' },
  { id: 'english', label: 'EN', rec: 'en-IN' },
  { id: 'hinglish', label: 'Hinglish', rec: 'en-IN' },
  { id: 'hindi', label: 'हिंदी', rec: 'hi-IN' },
]

const QUICK = [
  'Find healthy dinner under ₹350',
  '₹400 ke andar spicy biryani order karo',
  'Paneer tikka salad add karke order confirm kar do',
  'मुझे 1 dosa ऑर्डर करना है',
]

const inr = (v) => `₹${Number(v || 0).toLocaleString('en-IN')}`
const shortId = (id) => String(id || '').slice(0, 8)

function OrderCard({ order }) {
  if (!order) return null
  const items = order.items || []
  return (
    <div className="fp-agent-order">
      <div className="fp-flex" style={{ justifyContent: 'space-between' }}>
        <strong>Order confirmed</strong>
        <span className="fp-status-pill done">{order.status || 'placed'}</span>
      </div>
      <div className="fp-muted" style={{ fontSize: 12, marginTop: 4 }}>
        Order #{shortId(order.id)} • ETA ~{order.estimated_delivery_minutes ?? '—'} min
      </div>
      {items.slice(0, 4).map((it, i) => (
        <div key={i} style={{ fontSize: 13, marginTop: 4 }} className="fp-flex">
          <span className="fp-thumb" style={{ width: 30, height: 30, borderRadius: 8 }}>
            <DishImage dish={{ name: it.dish_name || it.name, dish_id: it.dish_id }} />
          </span>
          <span>{it.quantity}× {it.dish_name || it.name} <span className="fp-muted">{inr(it.unit_price ?? it.price)}</span></span>
        </div>
      ))}
      {items.length > 4 && <div className="fp-muted" style={{ fontSize: 12 }}>+{items.length - 4} more</div>}
      <div className="row"><span>Total</span><span>{inr(order.total_amount ?? order.total)}</span></div>
    </div>
  )
}

export default function AgentChat({ seedPrompt, onCartChanged, onOrderPlaced }) {
  const { user } = useAuth()
  const cart = useCart()
  const { messages, sendMessage, pendingConfirmation, confirmOrder, clearPending, loading, error } = useAgentChat({
    onCartChanged,
    onOrderPlaced,
  })
  const [input, setInput] = useState('')
  const [lang, setLang] = useState('auto')
  const [listening, setListening] = useState(false)
  const [muted, setMuted] = useState(false)
  const bottomRef = useRef(null)
  const seeded = useRef(null)
  const recogRef = useRef(null)
  const spokenRef = useRef(0)
  const inputRef = useRef('')

  useEffect(() => { inputRef.current = input }, [input])

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' })
  }, [messages, loading])

  useEffect(() => {
    const text = seedPrompt?.text
    if (text && seedPrompt.id !== seeded.current) {
      seeded.current = seedPrompt.id
      sendMessage(text, { language: lang })
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [seedPrompt])

  // Auto-speak the latest assistant reply
  useEffect(() => {
    const last = messages[messages.length - 1]
    if (!last || last.role !== 'assistant' || !last.content) return
    if (muted || spokenRef.current === messages.length - 1) return
    spokenRef.current = messages.length - 1
    try {
      const synth = window.speechSynthesis
      if (!synth) return
      synth.cancel()
      const u = new SpeechSynthesisUtterance(last.content.slice(0, 400))
      const recLang = LANGS.find((l) => l.id === (last.language || lang))?.rec || 'en-IN'
      u.lang = recLang
      const voice = synth.getVoices().find((v) => v.lang?.startsWith(recLang.split('-')[0]))
      if (voice) u.voice = voice
      synth.speak(u)
    } catch { /* speech unavailable */ }
  }, [messages, muted, lang])

  const submit = (e) => {
    e.preventDefault()
    const text = input.trim()
    if (!text || loading) return
    setInput('')
    sendMessage(text, { language: lang })
  }

  const toggleMic = () => {
    const SR = window.SpeechRecognition || window.webkitSpeechRecognition
    if (!SR) return
    if (listening) { recogRef.current?.stop(); return }
    const rec = new SR()
    const recLang = LANGS.find((l) => l.id === lang)?.rec || 'en-IN'
    rec.lang = recLang
    rec.interimResults = true
    rec.continuous = false
    const base = inputRef.current ? `${inputRef.current} ` : ''
    rec.onresult = (ev) => {
      let text = ''
      for (const res of ev.results) text += res[0].transcript
      setInput(base + text)
    }
    rec.onend = () => setListening(false)
    rec.onerror = () => setListening(false)
    recogRef.current = rec
    setListening(true)
    rec.start()
  }

  const micSupported = Boolean(window.SpeechRecognition || window.webkitSpeechRecognition)

  const addSuggested = async (dish) => {
    try {
      await cartApi.add(dish.dish_id || dish.id, 1)
      await cart.refresh()
      onCartChanged?.()
    } catch { /* surfaced via cart refresh */ }
  }

  return (
    <div className="fp-agent" style={{ minHeight: '70vh' }}>
      <div className="fp-agent-head">
        <h3>AI Co-Pilot</h3>
        <div className="fp-lang">
          {LANGS.map((l) => (
            <button key={l.id} type="button" className={lang === l.id ? 'active' : ''} onClick={() => setLang(l.id)}>{l.label}</button>
          ))}
        </div>
        <button
          className="fp-pill-btn fp-agent-mute"
          onClick={() => { setMuted((m) => !m); if (!muted) window.speechSynthesis?.cancel() }}
          aria-label={muted ? 'Unmute voice replies' : 'Mute voice replies'}
          title={muted ? 'Unmute voice replies' : 'Mute voice replies'}
        >
          {muted ? (
            <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <path d="M11 5 6 9H3v6h3l5 4z" />
              <line x1="22" y1="9" x2="16" y2="15" />
              <line x1="16" y1="9" x2="22" y2="15" />
            </svg>
          ) : (
            <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <path d="M11 5 6 9H3v6h3l5 4z" />
              <path d="M15.5 8.5a5 5 0 0 1 0 7" />
              <path d="M18.5 5.5a9 9 0 0 1 0 13" />
            </svg>
          )}
        </button>
      </div>
      <div className="fp-agent-msgs" style={{ maxHeight: 'none', flex: 1 }}>
        {messages.length === 0 && (
          <div className="fp-msg bot">
            Hi{user?.name ? ` ${user.name.split(' ')[0]}` : ''}! Speak or type your craving — English, Hinglish, or Hindi — and I'll find real dishes, fill your cart, and place the order.
          </div>
        )}
        {messages.map((m) => {
          const actions = Array.isArray(m.action_taken) ? m.action_taken.filter((a) => a && a !== 'none') : []
          return (
            <div key={m.id} className={`fp-msg ${m.role === 'user' ? 'user' : 'bot'}`}>
              {m.content}
              {actions.length > 0 && (
                <div className="fp-msg-tools">
                  <details><summary>Did: {actions.join(' → ')}</summary></details>
                </div>
              )}
              {m.suggested_dishes?.length > 0 && (
                <div className="fp-msg-tools" style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
                  {m.suggested_dishes.slice(0, 4).map((d) => (
                    <button key={d.dish_id || d.id} className="fp-agent-chip fp-flex" onClick={() => addSuggested(d)}>
                      <span className="fp-suggest-thumb"><DishImage dish={d} /></span>
                      + {d.name} • {inr(d.price)}
                    </button>
                  ))}
                </div>
              )}
              {m.order && <OrderCard order={m.order} />}
            </div>
          )
        })}
        {loading && <div className="fp-typing"><i /><i /><i /></div>}
        {error && <div className="fp-err" style={{ alignSelf: 'flex-start' }}>{error}</div>}
        <div ref={bottomRef} />
      </div>
      <div className="fp-agent-chips">
        {QUICK.map((q) => (
          <button key={q} className="fp-agent-chip" onClick={() => sendMessage(q, { language: lang })} disabled={loading}>{q}</button>
        ))}
      </div>
      {pendingConfirmation && (
        <div style={{ padding: '0 18px 10px', display: 'grid', gap: 8 }}>
          <div className="fp-ok">Ready to place order — total {inr(pendingConfirmation.grand_total ?? pendingConfirmation.total)}</div>
          <div className="fp-flex">
            <button className="fp-btn-block" style={{ padding: '10px' }} onClick={confirmOrder} disabled={loading}>Confirm Order</button>
            <button className="fp-btn-ghost" style={{ width: 'auto', padding: '10px 16px' }} onClick={clearPending}>Cancel</button>
          </div>
        </div>
      )}
      <form className="fp-agent-input" onSubmit={submit}>
        <input
          value={input}
          onChange={(e) => setInput(e.target.value)}
          placeholder={user ? 'Ask or speak to FoodPilot AI…' : 'Sign in to chat'}
          disabled={!user}
        />
        <button
          type="button"
          className={`fp-agent-mic ${listening ? 'on' : ''}`}
          onClick={toggleMic}
          disabled={!micSupported || !user}
          aria-label={listening ? 'Stop recording' : 'Start voice input'}
          title={micSupported ? (listening ? 'Stop recording' : 'Start voice input') : 'Speech recognition not supported in this browser'}
        >
          {listening ? (
            <svg className="fp-agent-wave" viewBox="0 0 24 24" width="28" height="28" fill="currentColor" aria-hidden="true">
              <rect x="2.5" y="9" width="3" height="6" rx="1.5" className="fp-w1" />
              <rect x="7" y="5" width="3" height="14" rx="1.5" className="fp-w2" />
              <rect x="11.5" y="3" width="3" height="18" rx="1.5" className="fp-w3" />
              <rect x="16" y="6" width="3" height="12" rx="1.5" className="fp-w4" />
              <rect x="20.5" y="9.5" width="3" height="5" rx="1.5" className="fp-w5" />
            </svg>
          ) : (
            <svg viewBox="0 0 24 24" width="28" height="28" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <rect x="9" y="2" width="6" height="12" rx="3" />
              <path d="M5 10a7 7 0 0 0 14 0" />
              <line x1="12" y1="17" x2="12" y2="21" />
              <line x1="8" y1="21" x2="16" y2="21" />
            </svg>
          )}
        </button>
        <button type="submit" disabled={loading || !input.trim() || !user}>Send</button>
      </form>
    </div>
  )
}
