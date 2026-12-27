import { useEffect, useMemo, useRef, useState } from 'react'
import { dishApi, restaurantApi } from '../../services/api'
import { DishCard } from './Catalog'
import heroFeast from '../../assets/dishes/veg-thali.jpg'

const HERO_IMG = heroFeast

const CATS = [
  { label: 'All', re: null },
  { label: 'Biryani', re: /biryani|pulao|tehari/i },
  { label: 'Dosa & South', re: /dosa|idli|vada|upma|sambar|uttapam/i },
  { label: 'Curries', re: /curry|masala|butter chicken|paneer|chettinad|kadai|rogan|dal|bhaji|makhani/i },
  { label: 'Rice', re: /rice|khichdi|fried/i },
  { label: 'Street Food', re: /chaat|puri|pav|dabeli|samosa|vada|fries|snack/i },
  { label: 'Desserts', re: /brownie|jamun|custard|rasmalai|chikki|sweet|cake|pastry/i },
  { label: 'Healthy', re: /millet|quinoa|sprouts|salad|oats|healthy/i },
]

// Detailed SVG: Santa on his golden sleigh (sawari) led by a galloping reindeer
function SantaRunner() {
  return (
    <div className="fp-runner" aria-hidden="true">
      <i className="fp-trail" />
      <svg className="fp-santa-svg" viewBox="0 0 150 96">
        <g className="s-sleigh">
          {/* reindeer — leads on the right */}
          <g className="r-deer">
            <g className="r-leg r-leg-a"><rect x="126" y="60" width="5" height="18" rx="2.5" fill="#6b3d0d" /></g>
            <g className="r-leg r-leg-b"><rect x="136" y="60" width="5" height="18" rx="2.5" fill="#54300a" /></g>
            <ellipse cx="112" cy="50" rx="21" ry="11" fill="#8a5a1d" />
            <path d="M124 44 Q134 30 140 34 L138 42 Q130 40 122 48 Z" fill="#8a5a1d" />
            <ellipse cx="141" cy="36" rx="8" ry="5.5" fill="#8a5a1d" transform="rotate(-18 141 36)" />
            <circle cx="147" cy="33" r="3" fill="#6b4423" />
            <path d="M144 30 L140 20 M146 30 L148 19 M143 29 L136 22" stroke="#d6c7a8" strokeWidth="1.6" fill="none" strokeLinecap="round" />
            <circle cx="104" cy="46" r="1.8" fill="#1f2937" />
            <ellipse cx="98" cy="54" rx="5" ry="3" fill="#f5e6c8" opacity=".5" />
          </g>
          {/* sleigh */}
          <path d="M18 66 Q30 78 55 76 Q85 74 96 62 L92 56 Q60 66 30 60 Z" fill="#b45309" />
          <path d="M18 66 Q30 78 55 76 Q85 74 96 62" fill="none" stroke="#fbbf24" strokeWidth="3" strokeLinecap="round" />
          <rect x="26" y="52" width="34" height="10" rx="5" fill="#dc2626" />
          <rect x="60" y="48" width="12" height="9" rx="3" fill="#16a34a" />
          <rect x="72" y="50" width="11" height="8" rx="3" fill="#2563eb" />
          {/* santa seated */}
          <g className="s-santa">
            <circle cx="46" cy="44" r="7" fill="#b45309" />
            <rect x="34" y="30" width="24" height="22" rx="9" fill="#dc2626" />
            <rect x="34" y="44" width="24" height="5" rx="2.5" fill="#fff" />
            <circle cx="46" cy="24" r="8" fill="#f2c9a0" />
            <path d="M38.5 27 Q46 36 53.5 27 Q51 32 46 32 Q41 32 38.5 27 Z" fill="#fff" />
            <circle cx="43" cy="23" r="1.4" fill="#1f2937" />
            <circle cx="49" cy="23" r="1.4" fill="#1f2937" />
            <circle cx="46" cy="26.5" r="1.8" fill="#d97706" />
            <path d="M38 19 L46 10 L54 19 Z" fill="#dc2626" />
            <rect x="37" y="17.5" width="18" height="4.5" rx="2.2" fill="#fff" />
            <circle cx="46" cy="9.5" r="2.8" fill="#fff" />
            <g className="s-wave"><rect x="56" y="32" width="5" height="14" rx="2.5" fill="#dc2626" transform="rotate(-30 58 34)" /></g>
          </g>
        </g>
      </svg>
    </div>
  )
}

// HTML5-canvas patakha burst: radial embers + gravity + flash ring
function PatakhaBurst({ burstKey }) {
  const ref = useRef(null)
  useEffect(() => {
    if (!burstKey) return undefined
    const canvas = ref.current
    const parent = canvas?.parentElement
    if (!canvas || !parent) return undefined
    const w = parent.clientWidth
    const h = parent.clientHeight
    canvas.width = w
    canvas.height = h
    const ctx = canvas.getContext('2d')
    const pr = parent.getBoundingClientRect()
    const card = parent.querySelector('.fp-how-grid .fp-how-card:last-child')
    const cr = card ? card.getBoundingClientRect() : pr
    const ox = cr.left - pr.left + cr.width / 2
    const oy = cr.top - pr.top + cr.height * 0.3
    const COLORS = ['#ffb35c', '#ff6b1a', '#e11d2e', '#16a34a', '#ffd166', '#fff3d6']
    const parts = []
    for (let i = 0; i < 170; i++) {
      const a = Math.random() * Math.PI * 2
      const sp = 2 + Math.random() * 7.5
      parts.push({
        x: ox, y: oy,
        vx: Math.cos(a) * sp, vy: Math.sin(a) * sp - 2.5,
        r: 1.4 + Math.random() * 2.6,
        c: COLORS[i % COLORS.length],
        life: 1, decay: 0.007 + Math.random() * 0.013,
      })
    }
    const start = performance.now()
    const DUR = 1800
    let raf = 0
    const tick = (t) => {
      const el = t - start
      ctx.clearRect(0, 0, w, h)
      const flash = Math.max(0, 1 - el / 380)
      if (flash > 0) {
        ctx.save()
        ctx.globalAlpha = flash * 0.45
        ctx.fillStyle = '#ffe9c4'
        ctx.beginPath()
        ctx.arc(ox, oy, 60 + el * 0.2, 0, Math.PI * 2)
        ctx.fill()
        ctx.restore()
      }
      if (el < 950) {
        ctx.save()
        ctx.globalAlpha = Math.max(0, 1 - el / 950) * 0.85
        ctx.strokeStyle = '#ffb35c'
        ctx.lineWidth = 3
        ctx.beginPath()
        ctx.arc(ox, oy, 10 + el * 0.6, 0, Math.PI * 2)
        ctx.stroke()
        ctx.restore()
      }
      for (const p of parts) {
        p.x += p.vx; p.y += p.vy; p.vy += 0.16; p.vx *= 0.985; p.life -= p.decay
        if (p.life <= 0) continue
        ctx.globalAlpha = Math.max(0, p.life)
        ctx.fillStyle = p.c
        ctx.beginPath()
        ctx.arc(p.x, p.y, Math.max(0.4, p.r * p.life), 0, Math.PI * 2)
        ctx.fill()
      }
      ctx.globalAlpha = 1
      if (el < DUR) raf = requestAnimationFrame(tick)
    }
    raf = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(raf)
  }, [burstKey])
  return <canvas ref={ref} className="fp-burst" />
}


const HOW = [
  { n: '01', icon: '🎙', title: 'Speak or Type', text: 'Tell FoodPilot what you crave in English, Hinglish, or Hindi.' },
  { n: '02', icon: '🧠', title: 'Smart Match', text: 'AI filters by your city, budget, diet, and allergens automatically.' },
  { n: '03', icon: '⚡', title: 'Instant Order', text: 'Cart fills & confirms hands-free with live order tracking.' },
]

const TRUST = [
  '✨ AI Voice Ordering',
  '🥗 Budget & Allergen Smart',
  '⚡ Live ETA Tracking',
]

// Festive sparkle positions for the "How it works" band (pure CSS twinkle)
const HOW_SPARKS = [
  { left: '4%', top: '16%', size: 5, delay: '0s', dur: '3.4s' },
  { left: '12%', top: '70%', size: 4, delay: '.7s', dur: '3.9s' },
  { left: '22%', top: '30%', size: 6, delay: '1.2s', dur: '4.2s' },
  { left: '31%', top: '82%', size: 4, delay: '.4s', dur: '3.6s' },
  { left: '43%', top: '12%', size: 5, delay: '1.7s', dur: '4s' },
  { left: '50%', top: '58%', size: 4, delay: '1s', dur: '3.5s' },
  { left: '58%', top: '24%', size: 6, delay: '2.1s', dur: '4.4s' },
  { left: '67%', top: '74%', size: 5, delay: '.5s', dur: '3.7s' },
  { left: '76%', top: '18%', size: 4, delay: '1.4s', dur: '3.8s' },
  { left: '84%', top: '62%', size: 6, delay: '2.3s', dur: '4.1s' },
  { left: '93%', top: '34%', size: 4, delay: '.9s', dur: '3.5s' },
  { left: '17%', top: '48%', size: 3, delay: '2s', dur: '4.3s' },
  { left: '38%', top: '90%', size: 4, delay: '1.1s', dur: '3.6s' },
  { left: '71%', top: '88%', size: 5, delay: '.2s', dur: '3.9s' },
]

// Subtle golden twinkles scattered across the midnight-navy trending zone
const TZ_SPARKS = [
  { left: '5%', top: '14%', size: 4, delay: '0s', dur: '4.2s' },
  { left: '13%', top: '68%', size: 3, delay: '.8s', dur: '4.8s' },
  { left: '22%', top: '32%', size: 5, delay: '1.4s', dur: '4.4s' },
  { left: '31%', top: '84%', size: 3, delay: '.4s', dur: '5s' },
  { left: '42%', top: '16%', size: 4, delay: '1.9s', dur: '4.6s' },
  { left: '51%', top: '60%', size: 3, delay: '1.1s', dur: '4.3s' },
  { left: '59%', top: '26%', size: 5, delay: '2.3s', dur: '4.9s' },
  { left: '68%', top: '76%', size: 4, delay: '.6s', dur: '4.5s' },
  { left: '77%', top: '18%', size: 3, delay: '1.6s', dur: '4.7s' },
  { left: '85%', top: '64%', size: 5, delay: '2.6s', dur: '4.1s' },
  { left: '93%', top: '38%', size: 3, delay: '1s', dur: '4.8s' },
  { left: '17%', top: '48%', size: 4, delay: '2.8s', dur: '5.2s' },
  { left: '36%', top: '92%', size: 3, delay: '2s', dur: '4.4s' },
  { left: '72%', top: '90%', size: 4, delay: '.2s', dur: '4.6s' },
]

// Deterministic sparkle positions (pure CSS animation, zero JS per frame)
const SPARKS = [
  { left: '6%', top: '18%', size: 5, delay: '0s', dur: '3.2s' },
  { left: '14%', top: '64%', size: 4, delay: '.6s', dur: '3.8s' },
  { left: '24%', top: '30%', size: 6, delay: '1.1s', dur: '4.1s' },
  { left: '33%', top: '78%', size: 4, delay: '.3s', dur: '3.5s' },
  { left: '44%', top: '14%', size: 5, delay: '1.6s', dur: '3.9s' },
  { left: '52%', top: '52%', size: 4, delay: '.9s', dur: '3.3s' },
  { left: '61%', top: '26%', size: 6, delay: '2s', dur: '4.4s' },
  { left: '70%', top: '70%', size: 5, delay: '.4s', dur: '3.6s' },
  { left: '78%', top: '20%', size: 4, delay: '1.3s', dur: '3.7s' },
  { left: '86%', top: '58%', size: 6, delay: '2.2s', dur: '4s' },
  { left: '92%', top: '36%', size: 4, delay: '.8s', dur: '3.4s' },
  { left: '18%', top: '44%', size: 3, delay: '1.9s', dur: '4.2s' },
  { left: '57%', top: '84%', size: 4, delay: '1.4s', dur: '3.8s' },
  { left: '40%', top: '42%', size: 3, delay: '2.4s', dur: '4.5s' },
]

export default function Landing({ onSignIn, onCraving }) {
  const [city, setCity] = useState('All')
  const [search, setSearch] = useState('')
  const [debounced, setDebounced] = useState('')
  const [cat, setCat] = useState(CATS[0])
  const [dishes, setDishes] = useState([])
  const [restaurants, setRestaurants] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [command, setCommand] = useState('')
  const [listening, setListening] = useState(false)
  const recogRef = useRef(null)
  const recogBase = useRef('')
  const bandRef = useRef(null)
  const [bandLive, setBandLive] = useState(false)
  const [burstKey, setBurstKey] = useState(0)
  const [reduced] = useState(() => typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches)

  // Auto-play the Santa relay once when the band scrolls into view
  useEffect(() => {
    const el = bandRef.current
    if (!el || reduced) return undefined
    const io = new IntersectionObserver((entries) => {
      entries.forEach((en) => {
        if (en.isIntersecting) { setBandLive(true); io.disconnect() }
      })
    }, { threshold: 0.25 })
    io.observe(el)
    return () => io.disconnect()
  }, [reduced])

  // Infinite patakha loop: burst fires as the gift box blasts (~7.3s into each 8s cycle)
  useEffect(() => {
    if (!bandLive || reduced) return undefined
    let id = 0
    const loop = () => { setBurstKey((k) => k + 1); id = window.setTimeout(loop, 8000) }
    id = window.setTimeout(loop, 7300)
    return () => window.clearTimeout(id)
  }, [bandLive, reduced])

  useEffect(() => {
    const t = setTimeout(() => setDebounced(search.trim()), 350)
    return () => clearTimeout(t)
  }, [search])

  useEffect(() => {
    restaurantApi.list({ limit: 100 }).then((p) => setRestaurants(p.items || [])).catch(() => {})
  }, [])

  useEffect(() => {
    let alive = true
    setLoading(true)
    setError('')
    dishApi
      .list({ limit: 100, q: debounced || undefined, sort: 'rating', order: 'desc' })
      .then((page) => {
        if (!alive) return
        let items = page.items || []
        if (city !== 'All') items = items.filter((d) => restaurants.find((r) => r.id === d.restaurant_id)?.city === city)
        if (cat.re) items = items.filter((d) => cat.re.test(d.name))
        setDishes(items.slice(0, 8))
      })
      .catch((err) => alive && setError(err.message || 'Could not load dishes'))
      .finally(() => alive && setLoading(false))
    return () => { alive = false }
  }, [debounced, city, cat, restaurants])

  const restById = useMemo(() => {
    const m = {}
    restaurants.forEach((r) => { m[r.id] = r })
    return m
  }, [restaurants])

  const cities = useMemo(() => {
    const set = new Set(restaurants.map((r) => r.city).filter(Boolean))
    return ['All', ...Array.from(set).sort()]
  }, [restaurants])

  const submit = (e) => {
    e.preventDefault()
    const text = command.trim()
    if (!text) return
    setCommand('')
    onCraving?.(text)
  }

  const toggleMic = () => {
    const SR = window.SpeechRecognition || window.webkitSpeechRecognition
    if (!SR) return
    if (listening) { recogRef.current?.stop(); return }
    const rec = new SR()
    rec.lang = 'en-IN'
    rec.interimResults = true
    rec.continuous = false
    recogBase.current = command ? `${command} ` : ''
    rec.onresult = (ev) => {
      let text = ''
      for (const res of ev.results) text += res[0].transcript
      setCommand(recogBase.current + text)
    }
    rec.onend = () => setListening(false)
    rec.onerror = () => setListening(false)
    recogRef.current = rec
    setListening(true)
    rec.start()
  }

  const micSupported = Boolean(window.SpeechRecognition || window.webkitSpeechRecognition)

  return (
    <div className="fp-land">
      {/* Dark festive navbar */}
      <header className="fp-nav">
        <i className="fp-nav-spark" style={{ left: '12%', top: '30%', animationDelay: '0s' }} />
        <i className="fp-nav-spark" style={{ left: '38%', top: '65%', animationDelay: '.9s' }} />
        <i className="fp-nav-spark" style={{ left: '63%', top: '25%', animationDelay: '1.7s' }} />
        <i className="fp-nav-spark" style={{ left: '84%', top: '60%', animationDelay: '.5s' }} />
        <div className="fp-nav-inner">
          <button className="fp-brand" onClick={() => window.scrollTo({ top: 0, behavior: 'smooth' })}>
            <span className="fp-brand-mark">
              <svg viewBox="0 0 24 24" width="17" height="17" fill="none" aria-hidden="true">
                <path d="M8 8.5c.6-1 .6-1.9 0-2.8M12 8.5c.6-1 .6-1.9 0-2.8M16 8.5c.6-1 .6-1.9 0-2.8" stroke="#ffd166" strokeWidth="1.6" strokeLinecap="round" />
                <path d="M12 5.4c1.1 0 2 .9 2 2s-.9 2-2 2-2-.9-2-2 .9-2 2-2Z" fill="#ffd166" />
                <path d="M3.5 13.2a8.5 6.4 0 0 1 17 0Z" fill="#fff" />
                <path d="M2.5 14.6h19l-1.7 4.5a2.2 2.2 0 0 1-2.1 1.5H6.3a2.2 2.2 0 0 1-2.1-1.5L2.5 14.6Z" fill="#fff" />
                <path d="M18.2 2.6l.7 1.7 1.7.7-1.7.7-.7 1.7-.7-1.7-1.7-.7 1.7-.7.7-1.7Z" fill="#ffe9c4" />
              </svg>
            </span> FoodPilot <span style={{ color: '#ff7324' }}>AI</span>
          </button>
          <div className="fp-nav-pill">
            <span className="fp-pill-pin">📍</span>
            <select className="fp-pill-city" value={city} onChange={(e) => setCity(e.target.value)} aria-label="City">
              {cities.map((c) => <option key={c} value={c}>{c === 'All' ? 'All cities' : c}</option>)}
            </select>
            <i className="fp-pill-arrow" aria-hidden="true">▾</i>
            <i className="fp-pill-div" />
            <div className="fp-nav-search">
              <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><circle cx="11" cy="11" r="7" /><path d="m21 21-4.3-4.3" /></svg>
              <input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search biryani, dosa, paneer…" />
            </div>
            <button type="button" className="fp-nav-micbtn" aria-label="Voice search" title="Voice search">
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><rect x="9" y="3" width="6" height="11" rx="3" /><path d="M5 11a7 7 0 0 0 14 0M12 18v3" /></svg>
            </button>
          </div>
          <div className="fp-nav-right">
            <button className="fp-btn-grad fp-signin" onClick={onSignIn}>Sign In</button>
          </div>
        </div>
      </header>

      {/* Full-cover cinematic hero */}
      <section className="fp-hero3">
        <div className="fp-hero3-bg" style={{ backgroundImage: `url(${HERO_IMG})` }} />
        <div className="fp-hero3-scrim" />
        <div className="fp-hero3-sparks">
          {SPARKS.map((s, i) => (
            <span key={i} className="fp-spark" style={{ left: s.left, top: s.top, width: s.size, height: s.size, animationDelay: s.delay, animationDuration: s.dur }} />
          ))}
        </div>
        <div className="fp-hero3-inner">
          <h1>Crave it. Say it. ✨{' '}<span>Order it.</span></h1>
          <p>India's AI-powered voice food assistant — order in English, Hinglish, or Hindi in seconds.</p>
          <form className="fp-crave-bar" onSubmit={submit}>
            <input
              value={command}
              onChange={(e) => setCommand(e.target.value)}
              placeholder='Try: "Spicy biryani under 350"'
            />
            <button type="button" className={`fp-crave-mic ${listening ? 'listening' : ''}`} onClick={toggleMic} disabled={!micSupported} title="Voice search (EN / HI)">
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M12 2a3 3 0 0 0-3 3v7a3 3 0 0 0 6 0V5a3 3 0 0 0-3-3Z" /><path d="M19 10v2a7 7 0 0 1-14 0v-2" /><line x1="12" x2="12" y1="19" y2="22" /></svg>
            </button>
            <button type="submit" className="fp-crave-go" disabled={!command.trim()}>Find Food</button>
          </form>
          <div className="fp-trust">
            {TRUST.map((t) => (
              <span key={t} className="fp-trust-badge">{t}</span>
            ))}
          </div>
        </div>
      </section>

      {/* Midnight-navy zone: filter bar + trending dishes */}
      <div className="fp-tz">
        <div className="fp-tz-sparks" aria-hidden="true">
          {TZ_SPARKS.map((s, i) => (
            <i key={i} className="fp-spark" style={{ left: s.left, top: s.top, width: s.size, height: s.size, animationDelay: s.delay, animationDuration: s.dur }} />
          ))}
        </div>

      {/* Category strip */}
      <section className="fp-catstrip">
        <div className="fp-catstrip-inner">
          <span className="fp-catstrip-label">What's on your mind?</span>
          {CATS.map((c) => (
            <button key={c.label} className={`fp-chip ${cat.label === c.label ? 'active' : ''}`} onClick={() => setCat(c)}>
              {c.label}
            </button>
          ))}
        </div>
      </section>

      {/* Trending dishes */}
      <section className="fp-land-section">
        <div className="fp-section-head2">
          <div>
            <h2>Trending near you</h2>
            <p>Real dishes from real restaurants — straight from the live FoodPilot catalog.</p>
          </div>
          <button className="fp-link-btn" onClick={onSignIn}>Sign in to order →</button>
        </div>
        {loading && <div className="fp-grid">{Array.from({ length: 8 }).map((_, i) => <div key={i} className="fp-skel fp-skel-card" />)}</div>}
        {error && <div className="fp-err">{error}</div>}
        {!loading && !error && (
          <div className="fp-grid">
            {dishes.map((d) => (
              <DishCard
                key={d.id}
                dish={d}
                restaurantName={restById[d.restaurant_id]?.name}
                qty={0}
                inCart={0}
                authed={false}
                compact
                onRequireAuth={onSignIn}
              />
            ))}
          </div>
        )}
        {!loading && !error && !dishes.length && <div className="fp-empty">No dishes found{debounced ? ` for "${debounced}"` : ''} in this category.</div>}
      </section>
      </div>

      {/* How it works band — Santa relay choreography */}
      <section ref={bandRef} className={`fp-band fp-band-festive ${reduced ? 'fp-band-done' : bandLive ? 'fp-band-live' : ''}`}>
        <div className="fp-band-inner">
          {/* winter scenery: bokeh, snow hills, snowfall layers */}
          <div className="fp-bokeh b1" /><div className="fp-bokeh b2" /><div className="fp-bokeh b3" /><div className="fp-bokeh b4" />
          <svg className="fp-hills" viewBox="0 0 1200 120" preserveAspectRatio="none" aria-hidden="true">
            <path d="M0 120 L0 70 Q200 20 420 62 Q640 100 820 55 Q1000 15 1200 66 L1200 120 Z" fill="#16224d" />
            <path d="M0 120 L0 92 Q260 52 520 84 Q780 112 980 78 Q1100 62 1200 84 L1200 120 Z" fill="#0d1836" />
            <path d="M0 120 L0 104 Q300 82 620 100 Q920 116 1200 96 L1200 120 Z" fill="#0a1330" />
          </svg>
          <div className="fp-snow" aria-hidden="true"><i className="sn1" /><i className="sn2" /><i className="sn3" /></div>
          {HOW_SPARKS.map((s, i) => (
            <span key={i} className="fp-spark fp-band-spark" style={{ left: s.left, top: s.top, width: s.size, height: s.size, animationDelay: s.delay, animationDuration: s.dur }} />
          ))}
          <PatakhaBurst burstKey={burstKey} />
          <h2>From craving to doorstep in 3 steps</h2>
          <p>FoodPilot AI does the scrolling, filtering, and ordering for you.</p>
          <div className="fp-how-grid">
            {HOW.map((s) => (
              <div className="fp-how-card" key={s.n}>
                <b className="fp-step-check">✓</b>
                <div className="fp-how-num2">{s.n}</div>
                <div className="fp-how-icon2"><span className="fp-how-icon-glow" />{s.icon}</div>
                <h3>{s.title}</h3>
                <p>{s.text}</p>
              </div>
            ))}
            <div className="fp-rail"><i className="fp-rail-fill" /></div>
            {/* gift box finale — pops over card 03, shakes, blasts open */}
            <div className="fp-gift" aria-hidden="true">
              <i className="fp-gift-lid" />
              <i className="fp-gift-box" />
              <i className="fp-gift-bow" />
            </div>
            <SantaRunner />
          </div>
        </div>
        <div className="fp-snow fp-snow-front" aria-hidden="true"><i className="sn2" /><i className="sn3" /></div>
      </section>

      {/* Voice spotlight — split floating cards */}
      <section className="fp-voice">
        <div className="fp-voice-inner">
          <div className="fp-voice-card">
            <h2>Just say it. We order it.</h2>
            <p>Hands-free voice ordering in English, Hinglish &amp; Hindi — powered by Sarvam AI.</p>
          </div>
          <div className="fp-voice-demo">
            <div className="fp-voice-chip">"350 ke andar spicy paneer bowl order kar do"</div>
            <button className="fp-btn-voice" onClick={onSignIn}>✨ Sign In &amp; Try Voice</button>
          </div>
        </div>
      </section>

      {/* Footer */}
      <footer className="fp-footer">
        <div className="fp-footer-inner">
          <div>
            <div className="brand-line"><span className="fp-brand-mark"><svg viewBox="0 0 24 24" width="17" height="17" fill="none" aria-hidden="true"><path d="M8 8.5c.6-1 .6-1.9 0-2.8M12 8.5c.6-1 .6-1.9 0-2.8M16 8.5c.6-1 .6-1.9 0-2.8" stroke="#ffd166" strokeWidth="1.6" strokeLinecap="round" /><path d="M12 5.4c1.1 0 2 .9 2 2s-.9 2-2 2-2-.9-2-2 .9-2 2-2Z" fill="#ffd166" /><path d="M3.5 13.2a8.5 6.4 0 0 1 17 0Z" fill="#fff" /><path d="M2.5 14.6h19l-1.7 4.5a2.2 2.2 0 0 1-2.1 1.5H6.3a2.2 2.2 0 0 1-2.1-1.5L2.5 14.6Z" fill="#fff" /><path d="M18.2 2.6l.7 1.7 1.7.7-1.7.7-.7 1.7-.7-1.7-1.7-.7 1.7-.7.7-1.7Z" fill="#ffe9c4" /></svg></span> FoodPilot AI</div>
            <p>India's AI craving co-pilot. Speak your order in English, Hinglish, or Hindi — we find real dishes, respect your budget &amp; allergies, and place the order for you.</p>
          </div>
          <div>
            <h4>Company</h4>
            <a href="#">About us</a><a href="#">Careers</a><a href="#">Partner with us</a><a href="#">Blog</a>
          </div>
          <div>
            <h4>Legal</h4>
            <a href="#">Terms of service</a><a href="#">Privacy policy</a><a href="#">Refund policy</a><a href="#">Food safety</a>
          </div>
          <div>
            <h4>Cities served</h4>
            {cities.filter((c) => c !== 'All').map((c) => <a key={c} href="#">{c}</a>)}
          </div>
          <div>
            <h4>Contact</h4>
            <a href="#">support@foodpilot.ai</a><a href="#">Twitter / X</a><a href="#">Instagram</a><a href="#">LinkedIn</a>
          </div>
        </div>
        <div className="fp-footer-bottom">© {new Date().getFullYear()} FoodPilot AI. Crave it. Say it. Order it.</div>
      </footer>
    </div>
  )
}
