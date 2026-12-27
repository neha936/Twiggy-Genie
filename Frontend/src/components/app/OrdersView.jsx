import { useCallback, useEffect, useState } from 'react'
import { useCart } from '../../context/AppContext'
import { cartApi, orderApi } from '../../services/api'
import { OrderTracker, statusPill } from './Overview'
import DishImage from './DishImage'

const inr = (v) => `₹${Number(v || 0).toLocaleString('en-IN')}`
const TERMINAL = ['delivered', 'completed', 'cancelled', 'canceled']

export default function OrdersView({ refreshKey }) {
  const cart = useCart()
  const [orders, setOrders] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [expanded, setExpanded] = useState(null)

  const load = useCallback(async () => {
    setLoading(true)
    setError('')
    try {
      const page = await orderApi.list()
      setOrders(page.items || [])
    } catch (err) {
      setError(err.message || 'Could not load orders')
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => { load() }, [load, refreshKey])

  const reorder = async (order) => {
    try {
      for (const it of order.items || []) await cartApi.add(it.dish_id, it.quantity || 1)
      await cart.refresh()
    } catch { /* noop */ }
  }

  return (
    <div style={{ maxWidth: 860 }}>
      {loading && <div className="fp-skel" style={{ height: 160 }} />}
      {error && <div className="fp-err">{error}</div>}
      {!loading && !error && !orders.length && <div className="fp-empty">No orders yet.</div>}
      {orders.map((o) => {
        const open = expanded === o.id
        const active = !TERMINAL.includes(String(o.status).toLowerCase())
        return (
          <div className="fp-panel" key={o.id} style={{ marginBottom: 14, cursor: 'pointer' }} onClick={() => setExpanded(open ? null : o.id)}>
            <div className="fp-flex" style={{ justifyContent: 'space-between' }}>
              <div>
                <strong>Order #{String(o.id).slice(0, 8)}</strong>{' '}
                <span className={`fp-status-pill ${statusPill(o.status)}`}>{o.status}</span>
                <div className="fp-muted" style={{ fontSize: 12, marginTop: 4 }}>
                  {o.items?.length || 0} item(s) • {inr(o.total_amount)} • {new Date(o.created_at).toLocaleString('en-IN', { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' })}
                </div>
              </div>
              <div className="fp-flex" onClick={(e) => e.stopPropagation()}>
                <button className="fp-reorder" onClick={() => reorder(o)}>Reorder</button>
              </div>
            </div>
            {open && (
              <div style={{ marginTop: 14 }}>
                {active && <OrderTracker order={o} />}
                {(o.items || []).map((it, i) => (
                  <div className="fp-mini-item" key={i}>
                    <span className="fp-flex">
                      <span className="fp-thumb" style={{ width: 34, height: 34, borderRadius: 9 }}>
                        <DishImage dish={{ name: it.dish_name, dish_id: it.dish_id }} />
                      </span>
                      {it.quantity}× {it.dish_name} <span className="fp-muted">• {it.restaurant_name}</span>
                    </span>
                    <span>{inr(it.subtotal)}</span>
                  </div>
                ))}
                <div className="fp-muted" style={{ fontSize: 12, marginTop: 8 }}>Delivering to: {o.delivery_address}</div>
              </div>
            )}
          </div>
        )
      })}
    </div>
  )
}
