import { useEffect, useMemo, useState } from 'react'
import { useCart } from '../../context/AppContext'
import { cartApi, dishApi, orderApi, restaurantApi } from '../../services/api'
import { ParticleAgent } from '../agent/ParticleAgent'
import './dashboard.css'

const money = (value) => `₹${Number(value || 0).toLocaleString('en-IN')}`
const num = (value) => Number(value || 0).toLocaleString('en-IN')

function dayKey(date) {
  return date.toISOString().slice(0, 10)
}

function last7Days() {
  const days = []
  for (let i = 6; i >= 0; i--) {
    const d = new Date()
    d.setDate(d.getDate() - i)
    days.push({ key: dayKey(d), label: d.toLocaleDateString('en-IN', { weekday: 'short' }) })
  }
  return days
}

function MiniBars({ values, color = '#f97316' }) {
  const max = Math.max(1, ...values)
  return (
    <div className="mini-bars" aria-hidden="true">
      {values.map((v, i) => <span key={i} style={{ height: `${Math.max(6, (v / max) * 100)}%`, background: color }} />)}
    </div>
  )
}

function MiniLine({ values, color = '#0ea5e9' }) {
  const max = Math.max(1, ...values)
  const points = values.map((v, i) => `${(i / Math.max(1, values.length - 1)) * 100},${28 - (v / max) * 24}`).join(' ')
  return (
    <svg className="mini-line" viewBox="0 0 100 30" preserveAspectRatio="none" aria-hidden="true">
      <polyline points={points} fill="none" stroke={color} strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  )
}

function Gauge({ value }) {
  const pct = Math.max(0, Math.min(100, value))
  const r = 42
  const c = 2 * Math.PI * r
  return (
    <div className="gauge">
      <svg viewBox="0 0 100 100">
        <circle cx="50" cy="50" r={r} fill="none" stroke="#e4e4e7" strokeWidth="9" />
        <circle cx="50" cy="50" r={r} fill="none" stroke="#f97316" strokeWidth="9" strokeLinecap="round" strokeDasharray={c} strokeDashoffset={c - (pct / 100) * c} transform="rotate(-90 50 50)" />
      </svg>
      <b>{Math.round(pct)}%</b>
    </div>
  )
}

export default function DashboardPage({ chat, onAsk, onNavigate, refreshKey }) {
  const cart = useCart()
  const [state, setState] = useState({ loading: true, error: '', restaurantTotal: 0, openRestaurants: 0, restaurantNames: {}, recommended: [], etas: {}, dishes: [], orders: [] })
  const [adding, setAdding] = useState({})

  useEffect(() => {
    let active = true
    ;(async () => {
      const [meta, open, rec, names, dishes, orders] = await Promise.allSettled([
        restaurantApi.list({ limit: 1 }),
        restaurantApi.list({ limit: 1, is_open: true }),
        restaurantApi.list({ limit: 4, sort: 'rating', order: 'desc', is_open: true }),
        restaurantApi.list({ limit: 100, sort: 'name', order: 'asc' }),
        dishApi.list({ limit: 6, sort: 'rating', order: 'desc' }),
        orderApi.list(),
      ])
      if (!active) return
      const restaurantNames = {}
      ;(names.value?.items || []).forEach((r) => { restaurantNames[r.id] = r.name })
      const recommended = rec.value?.items || []
      let etas = {}
      if (recommended.length) {
        const etaResults = await Promise.allSettled(recommended.map((r) => restaurantApi.eta(r.id)))
        etas = etaResults.reduce((acc, res, i) => {
          if (res.status === 'fulfilled') acc[recommended[i].id] = res.value?.overall_total_minutes ?? res.value?.total_minutes
          return acc
        }, {})
      }
      if (!active) return
      setState({
        loading: false,
        error: meta.status === 'rejected' && orders.status === 'rejected' ? 'Could not load dashboard data' : '',
        restaurantTotal: meta.value?.total || 0,
        openRestaurants: open.value?.total || 0,
        restaurantNames,
        recommended,
        etas,
        dishes: dishes.value?.items || [],
        orders: orders.value?.items || [],
      })
    })()
    return () => { active = false }
  }, [refreshKey])

  const addDish = async (dishId) => {
    if (adding[dishId]) return
    setAdding((prev) => ({ ...prev, [dishId]: true }))
    try {
      await cartApi.add(dishId, 1)
      await cart.refresh()
    } finally {
      setAdding((prev) => ({ ...prev, [dishId]: false }))
    }
  }

  const days = useMemo(() => last7Days(), [])
  const stats = useMemo(() => {
    const orderCounts = Object.fromEntries(days.map((d) => [d.key, 0]))
    const orderTotals = Object.fromEntries(days.map((d) => [d.key, 0]))
    let spending = 0
    const dishCounts = {}
    state.orders.forEach((order) => {
      spending += order.total_amount || 0
      const key = dayKey(new Date(order.created_at))
      if (key in orderCounts) {
        orderCounts[key] += 1
        orderTotals[key] += order.total_amount || 0
      }
      ;(order.items || []).forEach((item) => {
        dishCounts[item.dish_name] = (dishCounts[item.dish_name] || 0) + (item.quantity || 0)
      })
    })
    const topDish = Object.entries(dishCounts).sort((a, b) => b[1] - a[1])[0]?.[0] || ''
    const weekOrders = state.orders.filter((o) => days.some((d) => d.key === dayKey(new Date(o.created_at)))).length
    const weekSpend = Object.values(orderTotals).reduce((a, b) => a + b, 0)
    return {
      orderCounts: days.map((d) => orderCounts[d.key]),
      orderTotals: days.map((d) => orderTotals[d.key]),
      spending,
      weekOrders,
      weekSpend,
      topDish,
      recent: state.orders.slice(0, 5),
      openRatio: state.restaurantTotal ? (state.openRestaurants / state.restaurantTotal) * 100 : 0,
    }
  }, [days, state.orders, state.restaurantTotal, state.openRestaurants])

  const suggestions = ['Find vegetarian food in Delhi.', 'Recommend food under my budget.', 'Find Jain-friendly restaurants.', 'Track my recent order.']

  if (state.loading) return <section className="dashboard"><p className="dash-muted">Loading dashboard…</p></section>

  return (
    <section className="dashboard">
      <header className="dash-head">
        <div>
          <h1>Food Dashboard</h1>
          <p className="dash-muted">Your food ordering overview</p>
        </div>
        <div className="dash-actions">
          <button className="dash-pill" onClick={() => onNavigate?.('restaurants')}>Restaurants</button>
          <button className="dash-pill" onClick={() => onNavigate?.('orders')}>View Orders</button>
          <button className="dash-pill primary" onClick={() => onNavigate?.('cart')}>Open Cart</button>
        </div>
      </header>
      {state.error && <p className="dash-error">{state.error}</p>}

      <div className="kpi-grid">
        <article className="kpi-card">
          <span>Total Orders</span>
          <strong>{num(state.orders.length ? stats.weekOrders : 0)}</strong>
          <small>this week · {num(state.orders.length)} recent</small>
          <MiniBars values={stats.orderCounts} />
        </article>
        <article className="kpi-card">
          <span>Total Spending</span>
          <strong>{money(stats.spending)}</strong>
          <small>{money(stats.weekSpend)} this week</small>
          <MiniLine values={stats.orderTotals} />
        </article>
        <article className="kpi-card">
          <span>Restaurants</span>
          <strong>{num(state.restaurantTotal)}</strong>
          <small>{num(state.openRestaurants)} open now</small>
          <div className="ring-mini"><i style={{ width: `${Math.min(100, stats.openRatio)}%` }} /></div>
        </article>
        <article className="kpi-card">
          <span>Cart Items</span>
          <strong>{num(cart.itemCount)}</strong>
          <small>{money(cart.grandTotal)} · {cart.itemCount ? 'active' : 'empty'}</small>
          <MiniBars values={(cart.cart?.items || []).map((i) => i.quantity)} color="#16a34a" />
        </article>
      </div>

      <div className="dash-grid">
        <article className="analytics-card">
          <div className="analytics-top">
            <div>
              <h2>Food Ordering Performance</h2>
              <p className="dash-muted">Live totals from your account and catalogue.</p>
            </div>
            <Gauge value={stats.openRatio} />
          </div>
          <div className="analytics-stats">
            <div><span>Orders</span><b>{num(state.orders.length)}</b><small>{num(stats.weekOrders)} this week</small></div>
            <div><span>Spending</span><b>{money(stats.spending)}</b><small>{money(stats.weekSpend)} this week</small></div>
            <div><span>Top dish</span><b>{stats.topDish || '—'}</b><small>from recent orders</small></div>
          </div>
          <div className="insights">
            {state.orders.length === 0 && <p>No orders yet — ask the agent to find food and build your first cart.</p>}
            {stats.weekOrders > 0 && <p>You placed {stats.weekOrders} order{stats.weekOrders === 1 ? '' : 's'} this week.</p>}
            {stats.topDish && <p>Most ordered recently: {stats.topDish}.</p>}
            {state.restaurantTotal > state.openRestaurants && <p>{num(state.restaurantTotal - state.openRestaurants)} restaurants are currently closed.</p>}
          </div>
        </article>

        <article className="assistant-card">
          <ParticleAgent state={chat?.particleState || 'idle'} />
          <h2>AI Food Assistant</h2>
          <p className="dash-muted">Ask FoodPilot AI anything about food, carts and orders.</p>
          <div className="suggestions">
            {suggestions.map((s) => <button key={s} onClick={() => onAsk?.(s)}>{s}</button>)}
          </div>
          <button className="dash-pill primary block" onClick={() => onNavigate?.('agent')}>Open AI Agent</button>
        </article>
      </div>

      <div className="dash-grid two">
        <article className="section-card">
          <div className="section-head"><h2>Recommended Restaurants</h2><button className="dash-pill" onClick={() => onNavigate?.('restaurants')}>See all</button></div>
          <div className="card-grid">
            {state.recommended.map((r) => (
              <div className="food-card" key={r.id}>
                <div className="food-media" style={{ background: `linear-gradient(135deg, #fed7aa, #fdba74)` }}>{(r.cuisine || 'F').slice(0, 1)}</div>
                <div>
                  <strong>{r.name}</strong>
                  <span>{r.cuisine} · ★ {Number(r.rating).toFixed(1)}</span>
                  <span>{r.is_open ? `ETA ≈ ${state.etas[r.id] ?? '—'} min` : 'Closed'}</span>
                </div>
                <button className="dash-pill" onClick={() => onNavigate?.('restaurants')}>View Menu</button>
              </div>
            ))}
            {!state.recommended.length && <p className="dash-muted">No restaurants found.</p>}
          </div>
        </article>

        <article className="section-card">
          <div className="section-head"><h2>Popular Dishes</h2><button className="dash-pill" onClick={() => onNavigate?.('explore')}>Explore</button></div>
          <div className="card-grid">
            {state.dishes.map((d) => (
              <div className="food-card" key={d.id}>
                <div className="food-media dish">{d.veg_type === 'veg' ? 'V' : d.veg_type === 'egg' ? 'E' : 'N'}</div>
                <div>
                  <strong>{d.name}</strong>
                  <span>{state.restaurantNames[d.restaurant_id] || d.restaurant_id} · {money(d.price)}</span>
                  <span>{d.veg_type}{d.jain_friendly ? ' · Jain' : ''}{d.allergens?.length ? ` · ${d.allergens.join(', ')}` : ''}</span>
                </div>
                <button className="dash-pill primary" disabled={adding[d.id]} onClick={() => addDish(d.id)}>{adding[d.id] ? '…' : 'Add'}</button>
              </div>
            ))}
            {!state.dishes.length && <p className="dash-muted">No dishes found.</p>}
          </div>
        </article>
      </div>

      <article className="section-card">
        <div className="section-head"><h2>Recent Orders</h2><button className="dash-pill" onClick={() => onNavigate?.('orders')}>View all</button></div>
        <div className="order-list">
          {stats.recent.map((o) => (
            <div className="order-row" key={o.id}>
              <div><strong>{money(o.total_amount)}</strong><span>{o.status} · {new Date(o.created_at).toLocaleString()}</span></div>
              <span>{o.items?.length || 0} items</span>
              <span className="dash-pill">{o.status}</span>
            </div>
          ))}
          {!stats.recent.length && <p className="dash-muted">No recent orders.</p>}
        </div>
      </article>
    </section>
  )
}
