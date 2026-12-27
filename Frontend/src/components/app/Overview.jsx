import { useEffect, useMemo, useState } from 'react'
import { useAuth, useCart } from '../../context/AppContext'
import { cartApi, dishApi, orderApi, profileApi, restaurantApi } from '../../services/api'
import DishImage from './DishImage'

const inr = (v) => `₹${Number(v || 0).toLocaleString('en-IN')}`
const STEPS = ['pending', 'confirmed', 'preparing', 'out_for_delivery', 'delivered']
const STEP_LABEL = { pending: 'Placed', confirmed: 'Confirmed', preparing: 'Preparing', out_for_delivery: 'On the way', delivered: 'Delivered' }
const TERMINAL = ['delivered', 'completed', 'cancelled', 'canceled']

export function OrderTracker({ order }) {
  const s = String(order?.status || 'pending').toLowerCase()
  if (s === 'cancelled' || s === 'canceled') {
    return <span className="fp-status-pill cancelled">Cancelled</span>
  }
  const idx = STEPS.indexOf(s)
  const current = idx === -1 ? 0 : idx
  return (
    <div className="fp-track-steps">
      {STEPS.map((step, i) => (
        <div key={step} className={`fp-tstep ${i < current ? 'reached' : i === current ? 'now' : ''}`}>
          <div className="tdot" />
          <label>{STEP_LABEL[step]}</label>
        </div>
      ))}
    </div>
  )
}

export function statusPill(status) {
  const s = String(status || '').toLowerCase()
  if (TERMINAL.includes(s)) return s.startsWith('cancel') ? 'cancelled' : 'done'
  return s === 'pending' ? 'pending' : 'active'
}

export default function Overview({ orders, ordersLoading, ordersError, refreshOrders, onCartChanged, onOpenCopilot, onBrowse }) {
  const { user } = useAuth()
  const cart = useCart()
  const [profile, setProfile] = useState(null)
  const [eta, setEta] = useState(null)
  const [crave, setCrave] = useState([])
  const [restById, setRestById] = useState({})
  const [address, setAddress] = useState(() => localStorage.getItem('fp_address') || '')
  const [placing, setPlacing] = useState(false)
  const [placeErr, setPlaceErr] = useState('')
  const [placed, setPlaced] = useState('')

  useEffect(() => {
    profileApi.get().then(setProfile).catch(() => {})
    dishApi.list({ limit: 12, sort: 'rating', order: 'desc' }).then((p) => setCrave(p.items || [])).catch(() => {})
    restaurantApi.list({ limit: 100 }).then((p) => {
      const m = {}
      ;(p.items || []).forEach((r) => { m[r.id] = r })
      setRestById(m)
    }).catch(() => {})
  }, [])

  const activeOrder = useMemo(
    () => (orders || []).find((o) => !TERMINAL.includes(String(o.status).toLowerCase())),
    [orders],
  )
  const recent = useMemo(() => (orders || []).slice(0, 6), [orders])

  const stats = useMemo(() => {
    const active = (orders || []).filter((o) => !TERMINAL.includes(String(o.status).toLowerCase())).length
    const spent = (orders || []).reduce((sum, o) => sum + (o.total_amount || 0), 0)
    return { active, spent, count: (orders || []).length }
  }, [orders])

  // ETA for the active order's first restaurant
  useEffect(() => {
    setEta(null)
    const rid = activeOrder?.items?.[0]?.restaurant_id
    if (!rid) return
    let alive = true
    restaurantApi.eta(rid).then((e) => alive && setEta(e.total_minutes)).catch(() => {})
    return () => { alive = false }
  }, [activeOrder?.id]) // eslint-disable-line react-hooks/exhaustive-deps

  const reorder = async (order) => {
    try {
      for (const it of order.items || []) await cartApi.add(it.dish_id, it.quantity || 1)
      await cart.refresh()
      onCartChanged?.()
    } catch { /* noop */ }
  }

  const addDish = async (dishId) => {
    try { await cartApi.add(dishId, 1); await cart.refresh(); onCartChanged?.() } catch { /* noop */ }
  }

  const placeOrder = async () => {
    const addr = address.trim()
    if (!addr) { setPlaceErr('Please enter a delivery address.'); return }
    setPlacing(true)
    setPlaceErr('')
    try {
      const order = await orderApi.create({ delivery_address: addr })
      localStorage.setItem('fp_address', addr)
      await cart.clear()
      await cart.refresh()
      setPlaced(order.id)
      refreshOrders?.()
    } catch (err) {
      setPlaceErr(err.message || 'Could not place order')
    } finally {
      setPlacing(false)
    }
  }

  const pills = []
  if (profile?.city) pills.push(profile.city)
  if (profile?.budget) pills.push(`Budget ${inr(profile.budget)}`)
  if (profile?.diet) pills.push(profile.diet)
  ;(profile?.allergens || []).slice(0, 3).forEach((a) => pills.push(`No ${a}`))

  const cartItems = cart.cart?.items || []

  return (
    <div>
      {/* Gradient banner */}
      <div className="fp-banner">
        <div>
          <h1>Namaste{user?.name ? `, ${user.name.split(' ')[0]}` : ''}!</h1>
          <p className="sub">Your cart, orders and AI co-pilot — all in one place.</p>
          {pills.length > 0 && (
            <div className="fp-banner-pills">
              {pills.map((p) => <span key={p} className="fp-banner-pill">{p}</span>)}
            </div>
          )}
        </div>
        <div className="fp-banner-cta">
          <div className="fp-stats">
            <div className="fp-stat"><b>{stats.active}</b><span>Active orders</span></div>
            <div className="fp-stat"><b>{inr(stats.spent)}</b><span>Total spent</span></div>
            <div className="fp-stat"><b>{eta ? `~${eta}m` : '—'}</b><span>Avg ETA</span></div>
          </div>
          <button className="fp-banner-btn" onClick={onOpenCopilot}>✨ Open AI Co-Pilot</button>
        </div>
      </div>

      {/* Live order tracker */}
      {activeOrder && (
        <div className="fp-track">
          <div className="fp-track-head">
            <h3>Live order #{String(activeOrder.id).slice(0, 8)}</h3>
            <span className="fp-flex" style={{ gap: 8 }}>
              {eta ? <span className="fp-eta-pill">~{eta} min ETA</span> : null}
              <span className="fp-status-pill active">{activeOrder.status}</span>
            </span>
          </div>
          <div className="fp-track-items">
            {(activeOrder.items || []).slice(0, 5).map((it, i) => (
              <div key={i} className="fp-thumb">
                <DishImage dish={{ name: it.dish_name, dish_id: it.dish_id }} />
              </div>
            ))}
            {(activeOrder.items || []).length > 5 && <div className="fp-track-thumb" style={{ background: '#f3e2d0', color: 'var(--muted)' }}>+{activeOrder.items.length - 5}</div>}
          </div>
          <OrderTracker order={activeOrder} />
          <div className="fp-track-note">Delivering to: {activeOrder.delivery_address} • {inr(activeOrder.total_amount)}</div>
        </div>
      )}

      {/* Bento: cart + recent orders */}
      <div className="fp-bento">
        <div className="fp-panel tint span-7">
          <h3>Your cart {cart.itemCount ? `(${cart.itemCount})` : ''}</h3>
          {cart.loading && <div className="fp-skel" style={{ height: 140 }} />}
          {!cart.loading && cartItems.length === 0 && (
            <div style={{ textAlign: 'center', padding: '26px 0' }}>
              <p className="fp-muted" style={{ margin: '0 0 14px' }}>Your cart is empty — craving something?</p>
              <button className="fp-ctabtn" style={{ maxWidth: 260, margin: '0 auto' }} onClick={onBrowse}>Browse the menu</button>
            </div>
          )}
          {!cart.loading && cartItems.length > 0 && (
            <>
              {cartItems.slice(0, 6).map((it) => (
                <div className="fp-mini-item" key={it.id}>
                  <span className="fp-flex">
                    <span className="fp-thumb" style={{ width: 36, height: 36, borderRadius: 10 }}>
                      <DishImage dish={{ name: it.dish_name, dish_id: it.dish_id }} />
                    </span>
                    {it.quantity}× {it.dish_name} <span className="fp-muted">• {it.restaurant_name}</span>
                  </span>
                  <span className="fp-flex">
                    <b>{inr(it.subtotal)}</b>
                    <button className="fp-reorder" onClick={() => cart.update(it.id, it.quantity + 1)}>+</button>
                    <button className="fp-reorder" onClick={() => cart.update(it.id, Math.max(0, it.quantity - 1))} disabled={it.quantity <= 1}>−</button>
                  </span>
                </div>
              ))}
              <div className="fp-bill-row" style={{ marginTop: 12 }}><span>Item total</span><span>{inr(cart.subtotal)}</span></div>
              <div className="fp-bill-row"><span>Delivery fee</span><span>{cart.deliveryFee ? inr(cart.deliveryFee) : 'Free'}</span></div>
              <div className="fp-bill-row total"><span>To pay</span><span>{inr(cart.grandTotal)}</span></div>
              {cart.cart?.budget_exceeded && <div className="fp-err" style={{ marginTop: 8 }}>Cart exceeds your budget ({inr(cart.cart?.budget)}).</div>}
              <input
                className="fp-addr"
                style={{ marginTop: 12 }}
                value={address}
                onChange={(e) => setAddress(e.target.value)}
                placeholder="Delivery address"
              />
              {placeErr && <div className="fp-err" style={{ marginTop: 8 }}>{placeErr}</div>}
              {placed && <div className="fp-ok" style={{ marginTop: 8 }}>Order placed! ID {String(placed).slice(0, 8)}</div>}
              <button className="fp-ctabtn" onClick={placeOrder} disabled={placing || !address.trim()}>
                {placing ? 'Placing order…' : 'Confirm Order'}
              </button>
            </>
          )}
        </div>

        <div className="fp-panel span-5">
          <h3>Recent orders</h3>
          {ordersLoading && <div className="fp-skel" style={{ height: 120 }} />}
          {ordersError && <div className="fp-err">{ordersError}</div>}
          {!ordersLoading && !ordersError && !recent.length && <p className="fp-muted" style={{ margin: 0, fontSize: 14 }}>No orders yet — your AI co-pilot is ready when you are.</p>}
          {recent.map((o) => (
            <div className="fp-mini-item" key={o.id} style={{ alignItems: 'flex-start' }}>
              <div>
                <strong>#{String(o.id).slice(0, 8)}</strong>{' '}
                <span className={`fp-status-pill ${statusPill(o.status)}`}>{o.status}</span>
                <div className="fp-muted" style={{ fontSize: 12, marginTop: 3 }}>
                  {o.items?.length || 0} item(s) • {inr(o.total_amount)} • {new Date(o.created_at).toLocaleDateString('en-IN', { day: 'numeric', month: 'short' })}
                </div>
              </div>
              <button className="fp-reorder" onClick={() => reorder(o)}>Reorder</button>
            </div>
          ))}
        </div>
      </div>

      {/* Crave again */}
      {crave.length > 0 && (
        <div className="fp-crave">
          <div className="fp-section-head" style={{ margin: '0 0 14px' }}>
            <h2 style={{ fontSize: 20 }}>Crave again</h2>
            <button className="more" onClick={onBrowse}>See all →</button>
          </div>
          <div className="fp-crave-track">
            {crave.map((d) => (
              <div className="fp-crave-card" key={d.id}>
                <div className="fp-card-media fp-card-photo" style={{ height: 110, aspectRatio: 'auto' }}>
                  <DishImage dish={d} />
                  <div className="fp-card-scrim" />
                </div>
                <div className="fp-card-body">
                  <h4>{d.name}</h4>
                  <span className="rest">{restById[d.restaurant_id]?.name || ''}</span>
                  <div className="fp-card-foot">
                    <span className="fp-price">{inr(d.price)}</span>
                    <button className="fp-add" onClick={() => addDish(d.id)}>+ Add</button>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  )
}
