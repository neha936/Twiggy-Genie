import { useCallback, useEffect, useState } from 'react'
import { useAuth, useCart } from '../../context/AppContext'
import { orderApi } from '../../services/api'
import AgentChat from './AgentChat'
import CartView from './CartView'
import Explore from './Explore'
import OrdersView from './OrdersView'
import Overview from './Overview'
import PrefsView from './PrefsView'
import ProfileView from './ProfileView'

const NAV = [
  { id: 'overview', label: 'Overview', icon: '🏠' },
  { id: 'explore', label: 'Explore Menu', icon: '🍽' },
  { id: 'copilot', label: 'AI Voice & Chat Agent', icon: '✨', agent: true },
  { id: 'cart', label: 'My Cart', icon: '🛒' },
  { id: 'orders', label: 'Orders & Tracking', icon: '🧾' },
  { id: 'prefs', label: 'Preferences', icon: '⚙️' },
  { id: 'profile', label: 'Profile', icon: '👤' },
]

export default function Shell({ seedPrompt, initialSection = 'overview' }) {
  const { user, logout } = useAuth()
  const cart = useCart()
  const [section, setSection] = useState(initialSection)
  const [orders, setOrders] = useState([])
  const [ordersLoading, setOrdersLoading] = useState(false)
  const [ordersError, setOrdersError] = useState('')
  const [ordersKey, setOrdersKey] = useState(0)

  const refreshOrders = useCallback(async () => {
    setOrdersLoading(true)
    setOrdersError('')
    try {
      const page = await orderApi.list()
      setOrders(page.items || [])
    } catch (err) {
      setOrdersError(err.message || 'Could not load orders')
    } finally {
      setOrdersLoading(false)
    }
  }, [])

  useEffect(() => { refreshOrders() }, [refreshOrders, ordersKey])

  const bumpOrders = () => setOrdersKey((k) => k + 1)

  return (
    <div className="fp-shell">
      <aside className="fp-side">
        <div className="fp-side-brand"><span className="fp-brand-mark">🍽</span> FoodPilot AI</div>
        <nav className="fp-side-nav">
          {NAV.map((n) => (
            <button
              key={n.id}
              className={section === n.id ? 'active' : ''}
              onClick={() => setSection(n.id)}
            >
              <span>{n.icon}</span> {n.label}
              {n.id === 'cart' && cart.itemCount > 0 && <span className="count">{cart.itemCount}</span>}
            </button>
          ))}
        </nav>
        <div className="fp-side-foot">
          <button className="fp-side-user" onClick={() => setSection('profile')}>
            <span className="fp-avatar">{(user?.email || '?').slice(0, 2).toUpperCase()}</span>
            <span className="who">
              <b>Profile</b>
              <span>{user?.email}</span>
            </span>
          </button>
          <button onClick={logout}>Sign out</button>
        </div>
      </aside>

      <main className="fp-work">
        {section === 'overview' && (
          <Overview
            orders={orders}
            ordersLoading={ordersLoading}
            ordersError={ordersError}
            refreshOrders={refreshOrders}
            onCartChanged={() => cart.refresh()}
            onOpenCopilot={() => setSection('copilot')}
            onBrowse={() => setSection('explore')}
          />
        )}
        {section === 'explore' && <Explore />}
        <div className={section === 'copilot' ? 'fp-section-visible' : 'fp-section-hidden'}>
          <AgentChat
            seedPrompt={seedPrompt}
            onCartChanged={() => { cart.refresh(); bumpOrders() }}
            onOrderPlaced={() => { bumpOrders(); cart.refresh() }}
          />
        </div>
        {section === 'cart' && <CartView onOrdered={bumpOrders} />}
        {section === 'orders' && <OrdersView refreshKey={ordersKey} />}
        {section === 'prefs' && <PrefsView />}
        {section === 'profile' && <ProfileView />}
      </main>
    </div>
  )
}
