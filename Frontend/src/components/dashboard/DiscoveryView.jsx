import { useEffect, useState } from 'react'
import { useCart } from '../../context/AppContext'
import { cartApi, dishApi, restaurantApi } from '../../services/api'
import './dashboard.css'

const money = (value) => `₹${Number(value || 0).toLocaleString('en-IN')}`

export default function DiscoveryView({ mode }) {
  const cart = useCart()
  const [q, setQ] = useState('')
  const [items, setItems] = useState([])
  const [total, setTotal] = useState(0)
  const [names, setNames] = useState({})
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const [selected, setSelected] = useState(null)
  const [menu, setMenu] = useState([])
  const [menuLoading, setMenuLoading] = useState(false)
  const [adding, setAdding] = useState({})

  useEffect(() => {
    let active = true
    setLoading(true)
    setError('')
    const params = { q: q || undefined, sort: 'rating', order: 'desc', limit: 24 }
    const request = mode === 'restaurants' ? restaurantApi.list(params) : dishApi.list(params)
    Promise.all([request, mode === 'explore' ? restaurantApi.list({ limit: 100, sort: 'name' }) : Promise.resolve(null)])
      .then(([page, namePage]) => {
        if (!active) return
        setItems(page.items || [])
        setTotal(page.total || 0)
        const map = {}
        ;(namePage?.items || []).forEach((r) => { map[r.id] = r.name })
        setNames(map)
      })
      .catch((err) => active && setError(err.message || 'Could not load results'))
      .finally(() => active && setLoading(false))
    return () => { active = false }
  }, [mode, q])

  const openMenu = async (restaurant) => {
    setSelected(restaurant)
    setMenuLoading(true)
    try {
      const page = await restaurantApi.dishes(restaurant.id, { limit: 50, sort: 'rating', order: 'desc' })
      setMenu(page.items || [])
    } catch (err) {
      setError(err.message || 'Could not load menu')
      setMenu([])
    } finally {
      setMenuLoading(false)
    }
  }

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

  if (selected) {
    return (
      <section className="dashboard discovery">
        <header className="dash-head">
          <div><h1>{selected.name}</h1><p className="dash-muted">{selected.cuisine} · ★ {Number(selected.rating).toFixed(1)} · {selected.is_open ? 'Open' : 'Closed'}</p></div>
          <button className="dash-pill" onClick={() => { setSelected(null); setMenu([]) }}>Back</button>
        </header>
        {menuLoading && <p className="dash-muted">Loading menu…</p>}
        <div className="card-grid">
          {menu.map((d) => (
            <div className="food-card" key={d.id}>
              <div className="food-media dish">{d.veg_type === 'veg' ? 'V' : d.veg_type === 'egg' ? 'E' : 'N'}</div>
              <div>
                <strong>{d.name}</strong>
                <span>{money(d.price)} · spice {d.spice_level}/5 · {d.prep_minutes} min</span>
                <span>{d.allergens?.length ? d.allergens.join(', ') : 'No declared allergens'}</span>
              </div>
              <button className="dash-pill primary" disabled={adding[d.id]} onClick={() => addDish(d.id)}>{adding[d.id] ? '…' : 'Add'}</button>
            </div>
          ))}
        </div>
      </section>
    )
  }

  return (
    <section className="dashboard discovery">
      <header className="dash-head">
        <div><h1>{mode === 'restaurants' ? 'Restaurants' : 'Explore Food'}</h1><p className="dash-muted">{num(total)} result{total === 1 ? '' : 's'}</p></div>
        <input className="dash-search" value={q} onChange={(e) => setQ(e.target.value)} placeholder={mode === 'restaurants' ? 'Search restaurants…' : 'Search dishes…'} />
      </header>
      {loading && <p className="dash-muted">Loading…</p>}
      {error && <p className="dash-error">{error}</p>}
      {!loading && !error && (
        <div className="card-grid">
          {mode === 'restaurants' && items.map((r) => (
            <div className="food-card" key={r.id}>
              <div className="food-media" style={{ background: `linear-gradient(135deg, #e0e7ff, #c7d2fe)` }}>{(r.cuisine || 'F').slice(0, 1)}</div>
              <div>
                <strong>{r.name}</strong>
                <span>{r.city} · {r.cuisine} · ★ {Number(r.rating).toFixed(1)}</span>
                <span>{r.is_open ? 'Open now' : 'Closed'} · Band {r.price_band}</span>
              </div>
              <button className="dash-pill primary" onClick={() => openMenu(r)}>Menu</button>
            </div>
          ))}
          {mode === 'explore' && items.map((d) => (
            <div className="food-card" key={d.id}>
              <div className="food-media dish">{d.veg_type === 'veg' ? 'V' : d.veg_type === 'egg' ? 'E' : 'N'}</div>
              <div>
                <strong>{d.name}</strong>
                <span>{names[d.restaurant_id] || d.restaurant_id} · {money(d.price)}</span>
                <span>{d.veg_type}{d.jain_friendly ? ' · Jain' : ''} · spice {d.spice_level}/5</span>
              </div>
              <button className="dash-pill primary" disabled={adding[d.id]} onClick={() => addDish(d.id)}>{adding[d.id] ? '…' : 'Add'}</button>
            </div>
          ))}
          {!items.length && <p className="dash-muted">No results found.</p>}
        </div>
      )}
    </section>
  )
}

function num(value) {
  return Number(value || 0).toLocaleString('en-IN')
}
