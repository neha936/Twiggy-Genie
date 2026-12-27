import { useEffect, useMemo, useState } from 'react'
import { useAuth, useCart } from '../../context/AppContext'
import { cartApi, dishApi, restaurantApi } from '../../services/api'
import { CatalogGrid } from './Catalog'
import { useFavorites } from '../../utils/favorites'

export default function Explore() {
  const { user } = useAuth()
  const cart = useCart()
  const favs = useFavorites()
  const [city, setCity] = useState('All')
  const [search, setSearch] = useState('')
  const [budget, setBudget] = useState('')
  const [debounced, setDebounced] = useState('')
  const [dishes, setDishes] = useState([])
  const [restaurants, setRestaurants] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  useEffect(() => {
    const t = setTimeout(() => setDebounced(search.trim()), 350)
    return () => clearTimeout(t)
  }, [search])

  useEffect(() => {
    restaurantApi.list({ limit: 100 }).then((p) => setRestaurants(p.items || [])).catch(() => {})
  }, [])

  const restById = useMemo(() => {
    const m = {}
    restaurants.forEach((r) => { m[r.id] = r })
    return m
  }, [restaurants])

  useEffect(() => {
    if (!user) return
    let alive = true
    setLoading(true)
    setError('')
    dishApi
      .list({ limit: 96, q: debounced || undefined, max_price: budget ? Number(budget) : undefined, sort: 'rating', order: 'desc' })
      .then((page) => {
        if (!alive) return
        let items = page.items || []
        if (city !== 'All') items = items.filter((d) => restById[d.restaurant_id]?.city === city)
        setDishes(items)
      })
      .catch((err) => alive && setError(err.message || 'Could not load dishes'))
      .finally(() => alive && setLoading(false))
    return () => { alive = false }
  }, [user, debounced, budget, city, restById])

  const cartQty = useMemo(() => {
    const m = {}
    ;(cart.cart?.items || []).forEach((it) => { m[it.dish_id] = it.quantity })
    return m
  }, [cart.cart])

  const addDish = async (dishId) => {
    try { await cartApi.add(dishId, 1); await cart.refresh() } catch { /* noop */ }
  }
  const stepDish = async (dishId, nextQty) => {
    const item = (cart.cart?.items || []).find((it) => it.dish_id === dishId)
    try {
      if (!item) { if (nextQty > 0) await cartApi.add(dishId, nextQty) }
      else if (nextQty <= 0) await cartApi.remove(item.id)
      else await cartApi.update(item.id, nextQty)
      await cart.refresh()
    } catch { /* noop */ }
  }

  const cities = useMemo(() => {
    const set = new Set(restaurants.map((r) => r.city).filter(Boolean))
    return ['All', ...Array.from(set).sort()]
  }, [restaurants])

  return (
    <div>
      <div className="fp-flex" style={{ marginBottom: 18, flexWrap: 'wrap', gap: 10 }}>
        <input
          className="fp-addr"
          style={{ maxWidth: 320 }}
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Search dishes…"
        />
        <select className="fp-select" value={city} onChange={(e) => setCity(e.target.value)}>
          {cities.map((c) => <option key={c} value={c}>{c === 'All' ? 'All cities' : c}</option>)}
        </select>
        <select className="fp-select" value={budget} onChange={(e) => setBudget(e.target.value)}>
          <option value="">Any budget</option>
          <option value="250">Under ₹250</option>
          <option value="500">Under ₹500</option>
          <option value="1000">Under ₹1000</option>
        </select>
      </div>
      <CatalogGrid
        dishes={dishes}
        restaurants={restaurants}
        restById={restById}
        cartQty={cartQty}
        loading={loading}
        error={error}
        user={user}
        onAddDish={addDish}
        onStepDish={stepDish}
        favs={user ? favs : undefined}
      />
    </div>
  )
}
