import { useEffect, useMemo, useRef, useState } from 'react'
import {
  Bell,
  Bike,
  ChevronRight,
  Compass,
  Home,
  LogOut,
  MapPin,
  Minus,
  Plus,
  Receipt,
  Search,
  Send,
  Settings,
  ShoppingBag,
  Sparkles,
  Star,
  Store,
  Timer,
  Trash2,
  TrendingUp,
  User,
  UtensilsCrossed,
  Wallet,
  X,
} from 'lucide-react'
import { agentApi, cartApi, dishApi, orderApi, profileApi, restaurantApi } from '../../services/api'
import { useAuth, useCart } from '../../context/AppContext'
import { useAgentChat } from '../../hooks/useAgentChat'
import { ParticleAgent } from '../agent/ParticleAgent'

const inr = (value) => `₹${Number(value || 0).toLocaleString('en-IN')}`
const dishDot = (vegType) => (vegType === 'veg' ? 'veg-dot' : 'nonveg-dot')
const asItems = (data) => (Array.isArray(data) ? data : data?.items || [])
const ACTIVE_STATUSES = new Set(['pending', 'confirmed', 'preparing', 'out_for_delivery', 'ready'])

function VegDot({ type }) {
  return <span className={dishDot(type)} aria-hidden="true" />
}

function Stars({ rating }) {
  return (
    <span className="inline-flex items-center gap-1 text-sm font-bold text-[#172033]">
      <Star className="h-4 w-4 fill-amber-400 text-amber-400" />
      {Number(rating || 0).toFixed(1)}
    </span>
  )
}

function DishCard({ dish, onAdd, adding }) {
  return (
    <article className="rounded-3xl border border-slate-200 bg-white p-4 shadow-[0_2px_12px_rgba(28,28,28,0.04)]">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <div className="flex items-center gap-2">
            <VegDot type={dish.veg_type} />
            <h3 className="truncate text-base font-extrabold text-[#172033]">{dish.name}</h3>
          </div>
          <p className="mt-1 text-xs font-semibold text-[#7A8494]">
            {dish.restaurant_id} • Spice {dish.spice_level}/5 • {dish.prep_minutes} min
          </p>
          {dish.allergens?.length > 0 && <p className="mt-1 text-xs text-[#7A8494]">Allergens: {dish.allergens.join(', ')}</p>}
        </div>
        <Stars rating={dish.rating} />
      </div>
      <div className="mt-4 flex items-center justify-between">
        <p className="text-lg font-extrabold text-[#172033]">{inr(dish.price)}</p>
        <button
          type="button"
          onClick={() => onAdd(dish.id)}
          disabled={adding}
          className="rounded-2xl bg-gradient-to-r from-brand-orange to-brand-red px-4 py-2 text-sm font-bold text-white transition hover:opacity-90 disabled:opacity-60"
        >
          {adding ? 'Adding…' : 'Add'}
        </button>
      </div>
    </article>
  )
}

function RestaurantCard({ restaurant, onSelect, selected }) {
  return (
    <button
      type="button"
      onClick={() => onSelect(restaurant)}
      className={`w-full rounded-3xl border bg-white p-4 text-left shadow-[0_2px_12px_rgba(28,28,28,0.04)] transition hover:shadow-[0_14px_32px_rgba(28,28,28,0.10)] ${selected ? 'border-brand-orange ring-2 ring-brand-orange/20' : 'border-slate-200'}`}
    >
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <h3 className="truncate text-base font-extrabold text-[#172033]">{restaurant.name}</h3>
          <p className="mt-1 text-xs font-semibold text-[#7A8494]">{restaurant.cuisine} • {restaurant.city}</p>
          <p className="mt-1 text-xs text-[#7A8494]">{restaurant.open_hours} • Price band {restaurant.price_band}</p>
        </div>
        <div className="text-right">
          <Stars rating={restaurant.rating} />
          <p className={`mt-1 text-xs font-bold ${restaurant.is_open ? 'text-emerald-600' : 'text-brand-red'}`}>{restaurant.is_open ? 'Open' : 'Closed'}</p>
        </div>
      </div>
      {restaurant.description && <p className="mt-3 line-clamp-2 text-sm text-[#7A8494]">{restaurant.description}</p>}
    </button>
  )
}

function OrderCard({ order }) {
  const active = ACTIVE_STATUSES.has(order.status)
  return (
    <article className={`rounded-3xl border bg-white p-4 shadow-[0_2px_12px_rgba(28,28,28,0.04)] ${active ? 'border-brand-orange/40' : 'border-slate-200'}`}>
      <div className="flex items-start justify-between gap-3">
        <div>
          <p className="text-xs font-bold uppercase tracking-[0.16em] text-[#7A8494]">Order {String(order.id).slice(0, 8)}</p>
          <h3 className="mt-1 text-base font-extrabold capitalize text-[#172033]">{order.status.replaceAll('_', ' ')}</h3>
          <p className="mt-1 text-xs text-[#7A8494]">{new Date(order.created_at).toLocaleString('en-IN')}</p>
        </div>
        <p className="text-lg font-extrabold text-[#172033]">{inr(order.total_amount)}</p>
      </div>
      <p className="mt-3 line-clamp-1 text-sm font-semibold text-[#7A8494]">{order.items?.map((item) => item.dish_name).join(', ')}</p>
      <p className="mt-2 text-xs text-[#7A8494]">{order.delivery_address}</p>
    </article>
  )
}

function Kpi({ icon: Icon, label, value, note }) {
  return (
    <div className="rounded-3xl border border-slate-200 bg-white p-5 shadow-[0_2px_12px_rgba(28,28,28,0.04)]">
      <div className="flex items-center justify-between">
        <p className="text-sm font-bold text-[#7A8494]">{label}</p>
        <span className="grid h-10 w-10 place-items-center rounded-2xl bg-orange-50 text-brand-orange"><Icon className="h-5 w-5" /></span>
      </div>
      <p className="mt-3 text-3xl font-extrabold text-[#172033]">{value}</p>
      <p className="mt-1 text-xs text-[#7A8494]">{note}</p>
    </div>
  )
}

const AGENT_LANGUAGES = [
  { id: 'auto', label: 'Auto' },
  { id: 'english', label: 'English' },
  { id: 'hinglish', label: 'Hinglish' },
  { id: 'hindi', label: 'हिंदी' },
]

const AGENT_PROMPTS = [
  'Find vegetarian food in Delhi.',
  'Order 1 paneer tikka bowl',
  'Paneer tikka order kar do',
  'मुझे एक plain dosa order करना है',
  'दक्षिण भारतीय शाकाहारी खाना दिखाओ',
]

function AgentOrderCard({ order }) {
  if (!order?.id) return null
  return (
    <div className="mt-3 rounded-2xl border border-emerald-200 bg-emerald-50 p-3 text-xs text-emerald-900">
      <div className="flex items-center justify-between gap-2">
        <strong>Order placed</strong>
        <span className="rounded-full bg-emerald-600 px-2 py-0.5 text-[10px] font-extrabold uppercase text-white">{order.status || 'pending'}</span>
      </div>
      <p className="mt-1 font-semibold">Order ID: {String(order.id).slice(0, 8)}</p>
      <p className="mt-1">{(order.items || []).map((item) => `${item.dish_name} ×${item.quantity}`).join(', ')}</p>
      <div className="mt-2 flex justify-between border-t border-emerald-200 pt-2 font-extrabold">
        <span>Total {inr(order.total_amount)}</span>
        {order.eta_minutes != null && <span>ETA ≈ {order.eta_minutes} min</span>}
      </div>
    </div>
  )
}

function AgentView({ seed, onSeedConsumed, refreshCart, onOrderPlaced }) {
  const [language, setLanguage] = useState('auto')
  const agent = useAgentChat({ onCartChanged: refreshCart, onOrderPlaced })
  const [input, setInput] = useState('')
  const [addingDish, setAddingDish] = useState('')
  const lastSeed = useRef(null)
  const chatEndRef = useRef(null)

  useEffect(() => {
    chatEndRef.current?.scrollIntoView({ behavior: 'smooth' })
  }, [agent.messages, agent.loading])

  const addSuggested = async (dish) => {
    if (!dish?.id || addingDish) return
    setAddingDish(dish.id)
    try {
      await cartApi.add(dish.id, 1)
      await refreshCart()
    } finally {
      setAddingDish('')
    }
  }

  useEffect(() => {
    if (!seed) { lastSeed.current = null; return }
    if (seed === lastSeed.current) return
    lastSeed.current = seed
    agent.sendMessage(seed, { language })
    onSeedConsumed?.()
  }, [seed, agent.sendMessage, onSeedConsumed, language])

  const submit = (event) => {
    event.preventDefault()
    const text = input.trim()
    if (!text) return
    setInput('')
    agent.sendMessage(text, { language })
  }

  return (
    <div className="grid gap-5 xl:grid-cols-[0.9fr_1.1fr]">
      <div className="rounded-3xl border border-slate-200 bg-white p-5 shadow-[0_2px_12px_rgba(28,28,28,0.04)]">
        <div className="flex items-center gap-4">
          <div className="relative h-32 w-32 shrink-0">
            <ParticleAgent state={agent.particleState} />
          </div>
          <div>
            <p className="text-xs font-bold uppercase tracking-[0.18em] text-brand-orange">FoodPilot AI</p>
            <h2 className="font-display text-2xl font-extrabold text-[#172033]">Your craving co-pilot</h2>
            <p className="mt-1 text-sm text-[#7A8494]">Ask for restaurants, menus, cart changes or order help.</p>
            <div className="mt-3 flex flex-wrap items-center gap-1.5">
              {AGENT_LANGUAGES.map((lang) => (
                <button
                  key={lang.id}
                  type="button"
                  onClick={() => setLanguage(lang.id)}
                  className={`rounded-full px-3 py-1 text-[11px] font-bold transition ${language === lang.id ? 'bg-gradient-to-r from-brand-orange to-brand-red text-white' : 'bg-slate-100 text-[#7A8494] hover:bg-slate-200'}`}
                >
                  {lang.label}
                </button>
              ))}
            </div>
          </div>
        </div>
        {agent.error && <p className="mt-4 rounded-2xl bg-red-50 px-4 py-3 text-sm font-semibold text-brand-red">{agent.error}</p>}
        {agent.pendingConfirmation && (
          <div className="mt-4 rounded-3xl border border-brand-orange/30 bg-orange-50 p-4">
            <p className="text-sm font-extrabold text-[#172033]">Order preview ready</p>
            <p className="mt-1 text-sm text-[#7A8494]">Total {inr(agent.pendingConfirmation.grand_total ?? agent.pendingConfirmation.total)}</p>
            <div className="mt-3 flex gap-2">
              <button type="button" onClick={agent.confirmOrder} className="rounded-2xl bg-gradient-to-r from-brand-orange to-brand-red px-4 py-2 text-sm font-bold text-white">Confirm order</button>
              <button type="button" onClick={agent.clearPending} className="rounded-2xl border border-slate-200 bg-white px-4 py-2 text-sm font-bold text-[#172033]">Go back</button>
            </div>
          </div>
        )}
      </div>
      <div className="flex min-h-[520px] flex-col rounded-3xl border border-slate-200 bg-white shadow-[0_2px_12px_rgba(28,28,28,0.04)]">
        <div className="flex-1 space-y-4 overflow-y-auto p-5">
          {agent.messages.length === 0 && (
            <div className="flex h-full flex-col items-center justify-center text-center text-[#7A8494]">
              <Sparkles className="mb-3 h-10 w-10 text-brand-orange" />
              <p className="font-bold text-[#172033]">Start a conversation</p>
              <p className="mt-1 text-sm">Try “order 1 paneer tikka bowl”, “paneer tikka order kar do” or “मुझे एक dosa चाहिए”.</p>
              <div className="mt-4 flex flex-wrap justify-center gap-2">
                {AGENT_PROMPTS.map((prompt) => (
                  <button
                    key={prompt}
                    type="button"
                    onClick={() => agent.sendMessage(prompt, { language })}
                    className="rounded-full border border-slate-200 bg-white px-3 py-1.5 text-xs font-bold text-[#172033] transition hover:border-brand-orange hover:text-brand-orange"
                  >
                    {prompt}
                  </button>
                ))}
              </div>
            </div>
          )}
          {agent.messages.map((message) => (
            <div key={message.id} className={`max-w-[85%] rounded-3xl px-4 py-3 text-sm leading-6 ${message.role === 'user' ? 'ml-auto bg-gradient-to-r from-brand-orange to-brand-red text-white' : 'bg-slate-100 text-[#172033]'}`}>
              <p className="whitespace-pre-wrap">{message.content}</p>
              {message.tool_summaries?.length > 0 && (
                <div className="mt-3 space-y-2">
                  {message.tool_summaries.map((tool, index) => (
                    <details key={`${message.id}-${index}`} className="rounded-2xl bg-white/80 p-3 text-xs text-[#172033]">
                      <summary className="cursor-pointer font-bold">{tool.tool} • {tool.status}</summary>
                      <p className="mt-2 text-[#7A8494]">{tool.summary || 'Completed'}</p>
                    </details>
                  ))}
                </div>
              )}
              {message.preview_order && (
                <div className="mt-3 rounded-2xl bg-white p-3 text-xs text-[#172033]">
                  <p className="font-bold">Preview: {inr(message.preview_order.grand_total ?? message.preview_order.total)}</p>
                  <p className="text-[#7A8494]">{message.preview_order.items?.length || 0} item(s)</p>
                </div>
              )}
              {message.order && <AgentOrderCard order={message.order} />}
              {message.suggested_dishes?.length > 0 && (
                <div className="mt-3 flex flex-wrap gap-2">
                  {message.suggested_dishes.map((dish) => (
                    <button
                      key={dish.id}
                      type="button"
                      onClick={() => addSuggested(dish)}
                      disabled={addingDish === dish.id || dish.can_order === false}
                      className="rounded-full border border-brand-orange/40 bg-orange-50 px-3 py-1.5 text-[11px] font-bold text-brand-orange transition hover:bg-orange-100 disabled:opacity-50"
                    >
                      {addingDish === dish.id ? 'Adding…' : `+ ${dish.name} • ${inr(dish.price)}`}
                    </button>
                  ))}
                </div>
              )}
            </div>
          ))}
          {agent.loading && <div className="w-fit rounded-3xl bg-slate-100 px-4 py-3 text-sm text-[#7A8494]">Thinking…</div>}
          <div ref={chatEndRef} />
        </div>
        <form onSubmit={submit} className="border-t border-slate-100 p-4">
          <div className="flex gap-2">
            <input value={input} onChange={(event) => setInput(event.target.value)} placeholder="Ask FoodPilot AI…" className="w-full rounded-2xl border border-slate-200 px-4 py-3 text-sm outline-none focus:border-brand-orange" />
            <button type="submit" disabled={agent.loading} className="grid h-12 w-12 place-items-center rounded-2xl bg-gradient-to-r from-brand-orange to-brand-red text-white disabled:opacity-60"><Send className="h-5 w-5" /></button>
          </div>
        </form>
      </div>
    </div>
  )
}

function RestaurantsView({ onExploreRestaurant, onAddDish }) {
  const [items, setItems] = useState([])
  const [q, setQ] = useState('')
  const [cuisine, setCuisine] = useState('')
  const [city, setCity] = useState('')
  const [selected, setSelected] = useState(null)
  const [menu, setMenu] = useState([])
  const [error, setError] = useState('')

  useEffect(() => {
    let active = true
    restaurantApi.list({ q, cuisine, city, is_open: true, limit: 60 })
      .then((data) => { if (active) setItems(asItems(data)) })
      .catch((err) => { if (active) setError(err.message || 'Could not load restaurants') })
    return () => { active = false }
  }, [q, cuisine, city])

  useEffect(() => {
    if (!selected) { setMenu([]); return }
    let active = true
    restaurantApi.dishes(selected.id, { limit: 60 })
      .then((data) => { if (active) setMenu(asItems(data)) })
      .catch(() => { if (active) setMenu([]) })
    return () => { active = false }
  }, [selected])

  return (
    <div className="space-y-5">
      <div className="grid gap-3 rounded-3xl border border-slate-200 bg-white p-4 shadow-[0_2px_12px_rgba(28,28,28,0.04)] md:grid-cols-3">
        <input value={q} onChange={(event) => setQ(event.target.value)} placeholder="Search restaurants" className="rounded-2xl border border-slate-200 px-4 py-3 text-sm outline-none focus:border-brand-orange" />
        <input value={cuisine} onChange={(event) => setCuisine(event.target.value)} placeholder="Cuisine" className="rounded-2xl border border-slate-200 px-4 py-3 text-sm outline-none focus:border-brand-orange" />
        <input value={city} onChange={(event) => setCity(event.target.value)} placeholder="City" className="rounded-2xl border border-slate-200 px-4 py-3 text-sm outline-none focus:border-brand-orange" />
      </div>
      {error && <p className="rounded-2xl bg-red-50 px-4 py-3 text-sm font-semibold text-brand-red">{error}</p>}
      <div className="grid gap-4 lg:grid-cols-2">
        {items.map((restaurant) => <RestaurantCard key={restaurant.id} restaurant={restaurant} selected={selected?.id === restaurant.id} onSelect={setSelected} />)}
      </div>
      {items.length === 0 && <p className="rounded-3xl border border-dashed border-slate-300 bg-white p-8 text-center text-[#7A8494]">No restaurants found.</p>}
      {selected && (
        <div className="rounded-3xl border border-slate-200 bg-white p-5 shadow-[0_2px_12px_rgba(28,28,28,0.04)]">
          <div className="flex items-center justify-between gap-3">
            <div>
              <h3 className="text-xl font-extrabold text-[#172033]">{selected.name} menu</h3>
              <p className="text-sm text-[#7A8494]">{selected.cuisine} • {selected.city}</p>
            </div>
            <button type="button" onClick={() => onExploreRestaurant(selected.name)} className="rounded-2xl border border-slate-200 px-4 py-2 text-sm font-bold text-[#172033]">Explore in dishes</button>
          </div>
          <div className="mt-4 grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
            {menu.map((dish) => <DishCard key={dish.id} dish={{ ...dish, restaurant_id: selected.name }} onAdd={() => onAddDish(dish.id)} adding={false} />)}
          </div>
        </div>
      )}
    </div>
  )
}

function ExploreView({ presetQuery, presetCuisine }) {
  const { refresh } = useCart()
  const [q, setQ] = useState(presetQuery || '')
  const [diet, setDiet] = useState('')
  const [vegType, setVegType] = useState('')
  const [maxPrice, setMaxPrice] = useState('')
  const [items, setItems] = useState([])
  const [restaurants, setRestaurants] = useState([])
  const [error, setError] = useState('')
  const [adding, setAdding] = useState('')

  useEffect(() => { setQ(presetQuery || '') }, [presetQuery])

  useEffect(() => {
    let active = true
    dishApi.list({ q, diet, veg_type: vegType, max_price: maxPrice || undefined, limit: 60 })
      .then((data) => { if (active) { setItems(asItems(data)); setError('') } })
      .catch((err) => { if (active) setError(err.message || 'Could not load dishes') })
    return () => { active = false }
  }, [q, diet, vegType, maxPrice])

  useEffect(() => {
    if (items.length > 0 || !q.trim()) { setRestaurants([]); return }
    let active = true
    restaurantApi.list({ q, cuisine: presetCuisine || undefined, limit: 12 })
      .then((data) => { if (active) setRestaurants(asItems(data)) })
      .catch(() => { if (active) setRestaurants([]) })
    return () => { active = false }
  }, [items.length, q, presetCuisine])

  const add = async (dishId) => {
    setAdding(dishId)
    try { await cartApi.add(dishId, 1); await refresh() } catch (err) { setError(err.message || 'Could not add item') } finally { setAdding('') }
  }

  return (
    <div className="space-y-5">
      <div className="grid gap-3 rounded-3xl border border-slate-200 bg-white p-4 shadow-[0_2px_12px_rgba(28,28,28,0.04)] md:grid-cols-4">
        <input value={q} onChange={(event) => setQ(event.target.value)} placeholder="Search dishes, cravings, cuisines" className="rounded-2xl border border-slate-200 px-4 py-3 text-sm outline-none focus:border-brand-orange" />
        <select value={diet} onChange={(event) => setDiet(event.target.value)} className="rounded-2xl border border-slate-200 px-4 py-3 text-sm outline-none focus:border-brand-orange">
          <option value="">Any diet</option><option value="veg">Veg</option><option value="jain">Jain</option><option value="eggetarian">Eggetarian</option><option value="nonveg">Non-veg</option>
        </select>
        <select value={vegType} onChange={(event) => setVegType(event.target.value)} className="rounded-2xl border border-slate-200 px-4 py-3 text-sm outline-none focus:border-brand-orange">
          <option value="">Any type</option><option value="veg">Veg</option><option value="egg">Egg</option><option value="nonveg">Non-veg</option>
        </select>
        <input value={maxPrice} onChange={(event) => setMaxPrice(event.target.value.replace(/\D/g, ''))} placeholder="Max price ₹" className="rounded-2xl border border-slate-200 px-4 py-3 text-sm outline-none focus:border-brand-orange" />
      </div>
      {error && <p className="rounded-2xl bg-red-50 px-4 py-3 text-sm font-semibold text-brand-red">{error}</p>}
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
        {items.map((dish) => <DishCard key={dish.id} dish={dish} onAdd={add} adding={adding === dish.id} />)}
      </div>
      {items.length === 0 && restaurants.length > 0 && (
        <div className="space-y-3">
          <p className="text-sm font-bold text-[#7A8494]">No dishes matched — restaurants matching your craving:</p>
          <div className="grid gap-4 lg:grid-cols-2">{restaurants.map((restaurant) => <RestaurantCard key={restaurant.id} restaurant={restaurant} onSelect={() => {}} />)}</div>
        </div>
      )}
      {items.length === 0 && restaurants.length === 0 && <p className="rounded-3xl border border-dashed border-slate-300 bg-white p-8 text-center text-[#7A8494]">No dishes found for these filters.</p>}
    </div>
  )
}

function CartView({ address, setAddress, onOrdered }) {
  const { cart, update, remove, clear, refresh } = useCart()
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const items = cart?.items || []

  const placeOrder = async () => {
    if (!address.trim() || items.length === 0) return
    setBusy(true); setError('')
    try {
      await orderApi.create({ delivery_address: address.trim() })
      await clear()
      await refresh()
      setAddress('')
      onOrdered?.()
    } catch (err) { setError(err.message || 'Checkout failed') } finally { setBusy(false) }
  }

  return (
    <div className="grid gap-5 lg:grid-cols-[1.2fr_0.8fr]">
      <div className="space-y-3">
        {items.length === 0 && <p className="rounded-3xl border border-dashed border-slate-300 bg-white p-8 text-center text-[#7A8494]">Your cart is empty.</p>}
        {items.map((item) => (
          <div key={item.id} className="flex items-center gap-4 rounded-3xl border border-slate-200 bg-white p-4 shadow-[0_2px_12px_rgba(28,28,28,0.04)]">
            <div className="min-w-0 flex-1">
              <div className="flex items-center gap-2"><VegDot type={item.veg_type} /><h3 className="truncate font-extrabold text-[#172033]">{item.dish_name}</h3></div>
              <p className="mt-1 text-xs text-[#7A8494]">{item.restaurant_name} • {inr(item.unit_price)} each</p>
              {item.allergen_conflicts?.length > 0 && <p className="mt-1 text-xs font-semibold text-brand-red">Allergen conflict: {item.allergen_conflicts.join(', ')}</p>}
            </div>
            <div className="flex items-center gap-2">
              <button type="button" onClick={() => update(item.id, item.quantity - 1)} className="grid h-8 w-8 place-items-center rounded-full border border-slate-200"><Minus className="h-4 w-4" /></button>
              <span className="w-6 text-center text-sm font-extrabold">{item.quantity}</span>
              <button type="button" onClick={() => update(item.id, item.quantity + 1)} className="grid h-8 w-8 place-items-center rounded-full border border-slate-200"><Plus className="h-4 w-4" /></button>
              <button type="button" onClick={() => remove(item.id)} className="ml-2 grid h-8 w-8 place-items-center rounded-full text-brand-red hover:bg-red-50"><Trash2 className="h-4 w-4" /></button>
            </div>
            <p className="w-20 text-right font-extrabold text-[#172033]">{inr(item.subtotal)}</p>
          </div>
        ))}
      </div>
      <div className="h-fit rounded-3xl border border-slate-200 bg-white p-5 shadow-[0_2px_12px_rgba(28,28,28,0.04)]">
        <h3 className="text-lg font-extrabold text-[#172033]">Bill details</h3>
        <div className="mt-4 space-y-2 text-sm">
          <div className="flex justify-between"><span className="text-[#7A8494]">Item total</span><span className="font-bold">{inr(cart?.subtotal)}</span></div>
          <div className="flex justify-between"><span className="text-[#7A8494]">Delivery fee</span><span className="font-bold">{cart?.delivery_fee ? inr(cart.delivery_fee) : 'Free'}</span></div>
          <div className="flex justify-between border-t border-slate-100 pt-3 text-base"><span className="font-extrabold">To pay</span><span className="font-extrabold">{inr(cart?.grand_total)}</span></div>
        </div>
        {cart?.budget_exceeded && <p className="mt-3 rounded-2xl bg-red-50 px-3 py-2 text-sm font-semibold text-brand-red">This cart exceeds your budget.</p>}
        <input value={address} onChange={(event) => setAddress(event.target.value)} placeholder="Delivery address" className="mt-4 w-full rounded-2xl border border-slate-200 px-4 py-3 text-sm outline-none focus:border-brand-orange" />
        {error && <p className="mt-3 text-sm font-semibold text-brand-red">{error}</p>}
        <button type="button" onClick={placeOrder} disabled={busy || items.length === 0 || !address.trim()} className="mt-4 flex w-full items-center justify-center gap-2 rounded-2xl bg-gradient-to-r from-brand-orange to-brand-red py-3 text-sm font-bold text-white disabled:opacity-60">
          <Bike className="h-5 w-5" /> {busy ? 'Placing order…' : 'Place order'}
        </button>
      </div>
    </div>
  )
}

function ProfileView({ user, profile }) {
  const fields = [
    ['Name', user?.full_name], ['Email', user?.email], ['City', profile?.city],
    ['Diet', profile?.diet], ['Allergens', profile?.allergens?.join?.(', ')], ['Budget', profile?.budget ? inr(profile.budget) : null],
  ]
  return (
    <div className="rounded-3xl border border-slate-200 bg-white p-6 shadow-[0_2px_12px_rgba(28,28,28,0.04)]">
      <h3 className="text-xl font-extrabold text-[#172033]">Profile</h3>
      <div className="mt-4 grid gap-3 sm:grid-cols-2">
        {fields.map(([label, value]) => (
          <div key={label} className="rounded-2xl bg-slate-50 px-4 py-3">
            <p className="text-xs font-bold uppercase tracking-[0.14em] text-[#7A8494]">{label}</p>
            <p className="mt-1 text-sm font-bold text-[#172033]">{value || '—'}</p>
          </div>
        ))}
      </div>
    </div>
  )
}

function SettingsView() {
  const { logout } = useAuth()
  const [health, setHealth] = useState(null)
  useEffect(() => { agentApi.health().then(setHealth).catch(() => setHealth(null)) }, [])
  return (
    <div className="grid gap-4 md:grid-cols-2">
      <div className="rounded-3xl border border-slate-200 bg-white p-6 shadow-[0_2px_12px_rgba(28,28,28,0.04)]">
        <h3 className="text-xl font-extrabold text-[#172033]">AI Agent</h3>
        <p className="mt-2 text-sm text-[#7A8494]">Status: <span className="font-bold text-emerald-600">{health?.status || health?.ok ? 'Available' : 'Checking…'}</span></p>
      </div>
      <div className="rounded-3xl border border-slate-200 bg-white p-6 shadow-[0_2px_12px_rgba(28,28,28,0.04)]">
        <h3 className="text-xl font-extrabold text-[#172033]">Session</h3>
        <button type="button" onClick={logout} className="mt-4 inline-flex items-center gap-2 rounded-2xl bg-[#172033] px-4 py-2 text-sm font-bold text-white"><LogOut className="h-4 w-4" /> Log out</button>
      </div>
    </div>
  )
}

export default function SuperApp({ pendingPrompt, onPendingPromptConsumed }) {
  const { user } = useAuth()
  const cartCtx = useCart()
  const [tab, setTab] = useState('dashboard')
  const [search, setSearch] = useState('')
  const [heroPrompt, setHeroPrompt] = useState('')
  const [agentSeed, setAgentSeed] = useState(null)
  const [exploreQuery, setExploreQuery] = useState('')
  const [exploreCuisine, setExploreCuisine] = useState('')
  const [address, setAddress] = useState('')
  const [profile, setProfile] = useState(null)
  const [orders, setOrders] = useState({ items: [], total: 0 })
  const [restaurants, setRestaurants] = useState([])
  const [dishes, setDishes] = useState([])
  const [error, setError] = useState('')
  const [ordersVersion, setOrdersVersion] = useState(0)

  const loadCore = async () => {
    const [profileData, ordersData, restaurantsData, dishesData] = await Promise.allSettled([
      profileApi.get(), orderApi.list(), restaurantApi.list({ is_open: true, limit: 12 }), dishApi.list({ limit: 12 }),
    ])
    if (profileData.status === 'fulfilled') setProfile(profileData.value)
    if (ordersData.status === 'fulfilled') {
      const value = ordersData.value
      setOrders({ items: asItems(value), total: value?.total ?? asItems(value).length })
    }
    if (restaurantsData.status === 'fulfilled') setRestaurants(asItems(restaurantsData.value))
    if (dishesData.status === 'fulfilled') setDishes(asItems(dishesData.value))
    if (ordersData.status === 'rejected') setError(ordersData.reason?.message || 'Could not load orders')
  }

  useEffect(() => { loadCore() }, [ordersVersion])
  useEffect(() => {
    if (pendingPrompt) { setAgentSeed(pendingPrompt); setTab('agent'); onPendingPromptConsumed?.() }
  }, [pendingPrompt, onPendingPromptConsumed])

  const cuisines = useMemo(() => Array.from(new Set(restaurants.map((item) => item.cuisine).filter(Boolean))).slice(0, 10), [restaurants])
  const orderItems = orders.items || []
  const activeOrder = orderItems.find((order) => ACTIVE_STATUSES.has(order.status))
  const totalSpend = orderItems.reduce((sum, order) => sum + Number(order.total_amount || 0), 0)
  const monthlySpend = useMemo(() => {
    const map = new Map()
    orderItems.forEach((order) => {
      const key = new Date(order.created_at).toLocaleDateString('en-IN', { month: 'short', year: 'numeric' })
      map.set(key, (map.get(key) || 0) + Number(order.total_amount || 0))
    })
    return Array.from(map.entries()).slice(-6)
  }, [orderItems])
  const quickReorder = orderItems[0]?.items || []
  const recommended = useMemo(() => [...restaurants].sort((a, b) => Number(b.rating || 0) - Number(a.rating || 0)).slice(0, 6), [restaurants])
  const popular = useMemo(() => [...dishes].sort((a, b) => Number(b.rating || 0) - Number(a.rating || 0)).slice(0, 8), [dishes])

  const goExplore = (value, cuisine = '') => { setExploreQuery(value); setExploreCuisine(cuisine); setTab('explore') }
  const askAgent = (value) => { setAgentSeed(value); setTab('agent') }
  const refreshCart = () => cartCtx.refresh()
  const addDish = async (dishId) => { await cartApi.add(dishId, 1); await cartCtx.refresh() }

  const nav = [
    { id: 'dashboard', label: 'Dashboard', icon: Home },
    { id: 'agent', label: 'AI Agent', icon: Sparkles },
    { id: 'restaurants', label: 'Restaurants', icon: Store },
    { id: 'explore', label: 'Explore Food', icon: UtensilsCrossed },
    { id: 'cart', label: 'My Cart', icon: ShoppingBag, badge: cartCtx.itemCount },
    { id: 'orders', label: 'My Orders', icon: Receipt, badge: orderItems.length },
    { id: 'profile', label: 'Profile', icon: User },
    { id: 'settings', label: 'Settings', icon: Settings },
  ]
  const mobileNav = nav.filter((item) => ['dashboard', 'explore', 'agent', 'orders', 'cart'].includes(item.id))

  return (
    <div className="min-h-screen bg-[#F7F8FA] font-sans text-[#172033]">
      <div className="flex min-h-screen">
        <aside className="sticky top-0 hidden h-screen w-60 shrink-0 flex-col justify-between border-r border-slate-200 bg-white lg:flex">
          <div>
            <div className="flex h-[72px] items-center gap-3 border-b border-slate-100 px-5">
              <span className="grid h-10 w-10 place-items-center rounded-xl bg-gradient-to-br from-brand-orange to-brand-red text-white"><Compass className="h-5 w-5" /></span>
              <div className="leading-none">
                <p className="font-display text-[17px] font-extrabold tracking-tight">FoodPilot <span className="rounded bg-gradient-to-r from-amber-400 to-brand-orange px-1.5 py-0.5 text-[9px] font-extrabold uppercase text-white">AI</span></p>
                <p className="mt-1 text-[10px] font-semibold text-[#7A8494]">Super-App</p>
              </div>
            </div>
            <nav className="space-y-1 p-3">
              {nav.map((item) => {
                const Icon = item.icon
                const active = tab === item.id
                return (
                  <button key={item.id} type="button" onClick={() => setTab(item.id)} className={`relative flex w-full items-center justify-between rounded-xl px-4 py-3 text-sm transition ${active ? 'bg-orange-50 font-bold text-brand-orange' : 'text-[#172033]/80 hover:bg-slate-50'}`}>
                    <span className="flex items-center gap-3"><Icon className={`h-4 w-4 ${active ? 'text-brand-orange' : ''}`} />{item.label}</span>
                    {item.badge ? <span className="rounded-full bg-brand-orange px-1.5 py-0.5 text-[10px] font-extrabold text-white">{item.badge}</span> : null}
                  </button>
                )
              })}
            </nav>
          </div>
          <div className="border-t border-slate-100 p-3.5">
            <div className="rounded-2xl border border-orange-200/70 bg-gradient-to-br from-orange-50 via-white to-rose-50 p-3.5">
              <div className="mb-2 flex items-center gap-2.5">
                <span className="grid h-9 w-9 place-items-center rounded-full bg-gradient-to-br from-brand-orange to-brand-red text-xs font-extrabold text-white">{(user?.full_name || user?.email || 'U').slice(0, 2).toUpperCase()}</span>
                <div className="min-w-0 leading-tight">
                  <p className="truncate text-xs font-extrabold">{user?.full_name || 'FoodPilot user'}</p>
                  <p className="truncate text-[10px] font-bold text-emerald-600">{user?.email}</p>
                </div>
              </div>
              <p className="text-[10px] leading-snug text-[#7A8494]">Diet, allergen and budget guardrails stay active.</p>
            </div>
          </div>
        </aside>

        <div className="flex min-w-0 flex-1 flex-col">
          <header className="sticky top-0 z-20 flex h-[72px] items-center justify-between gap-3 border-b border-slate-200/80 bg-white/95 px-4 shadow-[0_4px_24px_rgba(0,0,0,0.06)] backdrop-blur sm:px-6">
            <div className="flex min-w-0 flex-1 items-center gap-3">
              <span className="grid h-9 w-9 shrink-0 place-items-center rounded-xl bg-gradient-to-br from-brand-orange to-brand-red text-white lg:hidden"><Compass className="h-5 w-5" /></span>
              <label className="hidden shrink-0 items-center gap-1.5 border-r border-slate-200 pr-3 sm:flex">
                <MapPin className="h-4 w-4 shrink-0 text-brand-orange" />
                <select className="max-w-[180px] cursor-pointer truncate bg-transparent text-sm font-bold outline-none">
                  <option>Bengaluru</option><option>Mumbai</option><option>Delhi</option><option>Hyderabad</option>
                </select>
              </label>
              <form onSubmit={(event) => { event.preventDefault(); goExplore(search) }} className="relative hidden min-w-0 flex-1 sm:block">
                <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                <input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Search biryani, bowls, pizza, or restaurants..." className="w-full rounded-xl border border-transparent bg-[#F7F8FA] py-2.5 pl-10 pr-8 text-sm outline-none transition focus:border-brand-orange focus:bg-white" />
                {search && <button type="button" onClick={() => setSearch('')} className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-[#172033]"><X className="h-4 w-4" /></button>}
              </form>
            </div>
            <div className="flex shrink-0 items-center gap-2">
              <div className="hidden items-center gap-2 rounded-full bg-slate-100 px-3 py-2 text-xs font-bold text-[#172033] md:flex"><Wallet className="h-4 w-4 text-brand-orange" />{profile?.budget ? inr(profile.budget) : 'No budget'}</div>
              <button type="button" className="relative grid h-10 w-10 place-items-center rounded-full text-[#172033] hover:bg-slate-100" aria-label="Notifications"><Bell className="h-5 w-5" /></button>
              <button type="button" onClick={() => setTab('cart')} className="flex items-center gap-2 rounded-full bg-[#172033] px-4 py-2.5 text-sm font-bold text-white">
                <ShoppingBag className="h-4 w-4" />
                <span className="hidden sm:inline">{inr(cartCtx.grandTotal)}</span>
                <span className="rounded-full bg-brand-orange px-1.5 py-0.5 text-[10px] font-extrabold">{cartCtx.itemCount}</span>
              </button>
            </div>
          </header>

          <main className="flex-1 space-y-6 p-4 pb-24 sm:p-6 lg:pb-8">
            {error && <p className="rounded-2xl bg-red-50 px-4 py-3 text-sm font-semibold text-brand-red">{error}</p>}

            {tab === 'dashboard' && (
              <div className="space-y-6">
                <section className="rounded-[2rem] bg-gradient-to-br from-brand-orange via-[#ff7a00] to-brand-red p-6 text-white shadow-[0_14px_32px_rgba(28,28,28,0.12)] sm:p-8">
                  <p className="text-sm font-semibold text-white/80">Good evening, {user?.full_name || 'Foodie'}</p>
                  <h1 className="mt-2 font-display text-3xl font-extrabold sm:text-4xl">What are you craving today?</h1>
                  <p className="mt-2 max-w-2xl text-sm text-white/85 sm:text-base">Let FoodPilot AI match meals to your preferences, diet and budget.</p>
                  <form onSubmit={(event) => { event.preventDefault(); if (heroPrompt.trim()) askAgent(heroPrompt.trim()) }} className="mt-6 flex flex-col gap-3 sm:flex-row">
                    <input value={heroPrompt} onChange={(event) => setHeroPrompt(event.target.value)} placeholder="Ask for paneer tikka under ₹250, healthy breakfast…" className="w-full rounded-2xl bg-white px-4 py-3 text-sm text-[#172033] outline-none" />
                    <button type="submit" className="rounded-2xl bg-[#172033] px-6 py-3 text-sm font-bold text-white transition hover:bg-black">Ask AI Agent</button>
                  </form>
                  <div className="mt-4 flex flex-wrap gap-2">
                    {['High-protein breakfast bowl', 'Biryani under ₹300', 'Dessert after dinner'].map((chip) => (
                      <button key={chip} type="button" onClick={() => askAgent(chip)} className="rounded-full bg-white/15 px-4 py-2 text-xs font-bold text-white backdrop-blur hover:bg-white/25">{chip}</button>
                    ))}
                  </div>
                </section>

                {activeOrder ? (
                  <section className="flex flex-col gap-4 rounded-3xl border border-brand-orange/30 bg-white p-5 shadow-[0_2px_12px_rgba(28,28,28,0.04)] sm:flex-row sm:items-center sm:justify-between">
                    <div className="flex items-center gap-4">
                      <span className="grid h-12 w-12 place-items-center rounded-2xl bg-orange-50 text-brand-orange"><Bike className="h-6 w-6" /></span>
                      <div>
                        <p className="text-xs font-bold uppercase tracking-[0.16em] text-[#7A8494]">Live order</p>
                        <h3 className="font-extrabold text-[#172033]">{activeOrder.items?.[0]?.restaurant_name || 'FoodPilot order'} • {String(activeOrder.id).slice(0, 8)}</h3>
                        <p className="text-sm capitalize text-[#7A8494]">{activeOrder.status.replaceAll('_', ' ')}</p>
                      </div>
                    </div>
                    <button type="button" onClick={() => setTab('orders')} className="rounded-2xl bg-[#172033] px-5 py-2.5 text-sm font-bold text-white">Track order</button>
                  </section>
                ) : (
                  <section className="rounded-3xl border border-dashed border-slate-300 bg-white p-5 text-sm text-[#7A8494]">No active order right now. Ask the AI agent to build your next meal.</section>
                )}

                <section className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
                  <Kpi icon={Receipt} label="Total Orders" value={orders.total ?? orderItems.length} note="From your order history" />
                  <Kpi icon={Wallet} label="Total Spending" value={inr(totalSpend)} note="Across recent orders" />
                  <Kpi icon={TrendingUp} label="Total Saved" value="—" note="Not tracked by backend yet" />
                  <Kpi icon={Timer} label="Avg Delivery Time" value="—" note="No reliable ETA history" />
                </section>

                <section className="rounded-3xl border border-slate-200 bg-white p-5 shadow-[0_2px_12px_rgba(28,28,28,0.04)]">
                  <div className="mb-4 flex items-center justify-between">
                    <div><p className="text-xs font-bold uppercase tracking-[0.18em] text-brand-orange">Categories</p><h2 className="text-xl font-extrabold">Browse by cuisine</h2></div>
                  </div>
                  <div className="no-scrollbar flex gap-4 overflow-x-auto pb-2">
                    {cuisines.map((cuisine) => (
                      <button key={cuisine} type="button" onClick={() => goExplore(cuisine, cuisine)} className="flex w-24 shrink-0 flex-col items-center gap-2">
                        <span className="grid h-16 w-16 place-items-center rounded-full bg-gradient-to-br from-brand-orange to-brand-red text-lg font-extrabold text-white shadow-md">{cuisine.slice(0, 1)}</span>
                        <span className="text-center text-xs font-bold text-[#172033]">{cuisine}</span>
                      </button>
                    ))}
                    {cuisines.length === 0 && <p className="text-sm text-[#7A8494]">No categories available yet.</p>}
                  </div>
                </section>

                <section className="grid gap-5 xl:grid-cols-[1.1fr_0.9fr]">
                  <div className="rounded-3xl border border-slate-200 bg-white p-5 shadow-[0_2px_12px_rgba(28,28,28,0.04)]">
                    <div className="mb-4 flex items-center justify-between"><div><p className="text-xs font-bold uppercase tracking-[0.18em] text-brand-orange">Monthly Food Spend</p><h2 className="text-xl font-extrabold">Real order totals</h2></div><Wallet className="h-5 w-5 text-brand-orange" /></div>
                    {monthlySpend.length === 0 ? <p className="text-sm text-[#7A8494]">No spending data yet.</p> : (
                      <div className="space-y-3">
                        {monthlySpend.map(([month, total]) => (
                          <div key={month}>
                            <div className="mb-1 flex justify-between text-sm"><span className="font-bold">{month}</span><span className="font-extrabold">{inr(total)}</span></div>
                            <div className="h-2 overflow-hidden rounded-full bg-slate-100"><div className="h-full rounded-full bg-gradient-to-r from-brand-orange to-brand-red" style={{ width: `${Math.min(100, (total / Math.max(...monthlySpend.map(([, value]) => value))) * 100)}%` }} /></div>
                          </div>
                        ))}
                        <p className="pt-2 text-xs text-[#7A8494]">Nutrition insights are not available because the dataset does not include nutrition data.</p>
                      </div>
                    )}
                  </div>
                  <div className="rounded-3xl border border-slate-200 bg-white p-5 shadow-[0_2px_12px_rgba(28,28,28,0.04)]">
                    <div className="mb-4 flex items-center justify-between"><div><p className="text-xs font-bold uppercase tracking-[0.18em] text-brand-orange">Quick Reorder</p><h2 className="text-xl font-extrabold">From your latest order</h2></div><ChevronRight className="h-5 w-5 text-brand-orange" /></div>
                    {quickReorder.length === 0 ? <p className="text-sm text-[#7A8494]">No recent items to reorder.</p> : (
                      <div className="space-y-3">
                        {quickReorder.slice(0, 5).map((item) => (
                          <div key={item.id} className="flex items-center justify-between rounded-2xl bg-slate-50 px-4 py-3">
                            <div className="flex items-center gap-2"><VegDot type={item.veg_type} /><span className="text-sm font-bold">{item.dish_name}</span></div>
                            <span className="text-sm font-extrabold">{inr(item.subtotal)}</span>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                </section>

                <section>
                  <div className="mb-4 flex items-center justify-between"><div><p className="text-xs font-bold uppercase tracking-[0.18em] text-brand-orange">Recommended Restaurants</p><h2 className="text-2xl font-extrabold">Top rated near you</h2></div><button type="button" onClick={() => setTab('restaurants')} className="text-sm font-bold text-brand-orange">View all</button></div>
                  <div className="no-scrollbar flex gap-4 overflow-x-auto pb-2">
                    {recommended.map((restaurant) => <div key={restaurant.id} className="w-72 shrink-0"><RestaurantCard restaurant={restaurant} onSelect={() => goExplore(restaurant.name)} /></div>)}
                  </div>
                </section>

                <section>
                  <div className="mb-4 flex items-center justify-between"><div><p className="text-xs font-bold uppercase tracking-[0.18em] text-brand-orange">Popular Dishes</p><h2 className="text-2xl font-extrabold">Rated by the community</h2></div><button type="button" onClick={() => setTab('explore')} className="text-sm font-bold text-brand-orange">Explore food</button></div>
                  <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
                    {popular.map((dish) => <DishCard key={dish.id} dish={dish} onAdd={async () => { await cartApi.add(dish.id, 1); await cartCtx.refresh() }} adding={false} />)}
                  </div>
                </section>

                <section>
                  <div className="mb-4 flex items-center justify-between"><div><p className="text-xs font-bold uppercase tracking-[0.18em] text-brand-orange">Recent Orders</p><h2 className="text-2xl font-extrabold">Your latest deliveries</h2></div><button type="button" onClick={() => setTab('orders')} className="text-sm font-bold text-brand-orange">View all</button></div>
                  <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">{orderItems.slice(0, 6).map((order) => <OrderCard key={order.id} order={order} />)}</div>
                </section>
              </div>
            )}

            {tab === 'agent' && <AgentView seed={agentSeed} onSeedConsumed={() => setAgentSeed(null)} refreshCart={refreshCart} onOrderPlaced={() => setOrdersVersion((v) => v + 1)} />}
            {tab === 'restaurants' && <RestaurantsView onExploreRestaurant={(name) => goExplore(name)} onAddDish={addDish} />}
            {tab === 'explore' && <ExploreView presetQuery={exploreQuery} presetCuisine={exploreCuisine} />}
            {tab === 'cart' && <CartView address={address} setAddress={setAddress} onOrdered={() => setTab('orders')} />}
            {tab === 'orders' && (
              <div className="space-y-4">
                <div className="flex items-center justify-between"><h2 className="text-2xl font-extrabold">My Orders</h2><span className="rounded-full bg-slate-100 px-3 py-1 text-xs font-bold text-[#7A8494]">{orderItems.length} orders</span></div>
                <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">{orderItems.map((order) => <OrderCard key={order.id} order={order} />)}</div>
                {orderItems.length === 0 && <p className="rounded-3xl border border-dashed border-slate-300 bg-white p-8 text-center text-[#7A8494]">No orders yet.</p>}
              </div>
            )}
            {tab === 'profile' && <ProfileView user={user} profile={profile} />}
            {tab === 'settings' && <SettingsView />}
          </main>
        </div>
      </div>

      <nav className="fixed bottom-0 left-0 right-0 z-30 flex justify-around border-t border-slate-200 bg-white/95 px-2 py-2 backdrop-blur lg:hidden">
        {mobileNav.map((item) => {
          const Icon = item.icon
          const active = tab === item.id
          return (
            <button key={item.id} type="button" onClick={() => setTab(item.id)} className={`flex flex-col items-center gap-0.5 px-2 py-1 text-[10px] font-bold ${active ? 'text-brand-orange' : 'text-[#7A8494]'}`}>
              <Icon className="h-5 w-5" /><span>{item.label.replace('My ', '')}</span>
            </button>
          )
        })}
      </nav>
    </div>
  )
}
