import { useState } from 'react'
import { useAuth, useCart } from '../../context/AppContext'
import { orderApi } from '../../services/api'
import DishImage from './DishImage'

const inr = (v) => `₹${Number(v || 0).toLocaleString('en-IN')}`

export default function CartView({ onOrdered }) {
  const { user } = useAuth()
  const cart = useCart()
  const [address, setAddress] = useState(() => localStorage.getItem('fp_address') || '')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [done, setDone] = useState('')

  const items = cart.cart?.items || []

  const placeOrder = async () => {
    const addr = address.trim()
    if (!addr) { setError('Please enter a delivery address.'); return }
    setBusy(true)
    setError('')
    try {
      const order = await orderApi.create({ delivery_address: addr })
      localStorage.setItem('fp_address', addr)
      await cart.clear()
      setDone(order.id)
      onOrdered?.(order)
    } catch (err) {
      setError(err.message || 'Could not place order')
    } finally {
      setBusy(false)
    }
  }

  return (
    <div style={{ maxWidth: 720 }}>
      <div className="fp-panel">
        <h3>Your cart {cart.itemCount ? `(${cart.itemCount})` : ''}</h3>
        {cart.loading && <div className="fp-skel" style={{ height: 140 }} />}
        {!cart.loading && items.length === 0 && <p className="fp-muted" style={{ margin: 0 }}>Your cart is empty.</p>}
        {items.map((item) => (
          <div className="fp-mini-item" key={item.id} style={{ alignItems: 'flex-start' }}>
            <div>
              <strong className="fp-flex">
                <span className="fp-thumb" style={{ width: 40, height: 40, borderRadius: 11 }}>
                  <DishImage dish={{ name: item.dish_name, dish_id: item.dish_id }} />
                </span>
                {item.dish_name}
              </strong>
              <div className="fp-muted" style={{ fontSize: 12 }}>{item.restaurant_name} • {inr(item.unit_price)} each</div>
              {item.allergen_conflicts?.length > 0 && <div style={{ color: 'var(--red)', fontSize: 12, fontWeight: 600 }}>Allergen conflict</div>}
            </div>
            <span className="fp-flex">
              <b>{inr(item.subtotal)}</b>
              <button className="fp-reorder" onClick={() => cart.update(item.id, Math.max(0, item.quantity - 1))} disabled={item.quantity <= 1}>−</button>
              <b style={{ minWidth: 18, textAlign: 'center' }}>{item.quantity}</b>
              <button className="fp-reorder" onClick={() => cart.update(item.id, item.quantity + 1)}>+</button>
              <button className="fp-reorder" style={{ color: 'var(--red)', borderColor: '#fecaca' }} onClick={() => cart.remove(item.id)}>✕</button>
            </span>
          </div>
        ))}
        {items.length > 0 && (
          <>
            <div className="fp-bill-row" style={{ marginTop: 14 }}><span>Item total</span><span>{inr(cart.subtotal)}</span></div>
            <div className="fp-bill-row"><span>Delivery fee</span><span>{cart.deliveryFee ? inr(cart.deliveryFee) : 'Free'}</span></div>
            <div className="fp-bill-row total"><span>To pay</span><span>{inr(cart.grandTotal)}</span></div>
            {cart.cart?.budget_exceeded && <div className="fp-err" style={{ marginTop: 10 }}>This cart exceeds your budget ({inr(cart.cart?.budget)}).</div>}
            <input
              className="fp-addr"
              style={{ marginTop: 14 }}
              value={address}
              onChange={(e) => setAddress(e.target.value)}
              placeholder="Delivery address"
            />
            {error && <div className="fp-err" style={{ marginTop: 10 }}>{error}</div>}
            {done && <div className="fp-ok" style={{ marginTop: 10 }}>Order placed! ID {String(done).slice(0, 8)}</div>}
            <button className="fp-ctabtn" onClick={placeOrder} disabled={busy || !address.trim() || !user}>
              {busy ? 'Placing order…' : !user ? 'Sign in to order' : 'Confirm Order'}
            </button>
          </>
        )}
      </div>
    </div>
  )
}
