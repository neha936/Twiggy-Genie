import { useEffect, useMemo, useState } from 'react'
import { useAuth, useCart } from '../../context/AppContext'
import { cartApi, dishApi, restaurantApi } from '../../services/api'
import { useFavorites, removeDishFav, removeRestFav, toggleRestFav } from '../../utils/favorites'
import DishImage from './DishImage'

const inr = (v) => `₹${Number(v || 0).toLocaleString('en-IN')}`
const LS_KEY = 'fp_profile_v1'
const TABS = [
  { id: 'account', label: 'Account' },
  { id: 'favorites', label: 'Favorites' },
  { id: 'addresses', label: 'Addresses' },
  { id: 'ai', label: 'AI Preferences' },
  { id: 'security', label: 'Security' },
]
const DIETS = ['veg', 'jain', 'eggetarian', 'nonveg']
const ALLERGENS = ['dairy', 'egg', 'gluten', 'peanut', 'shellfish', 'soy', 'tree_nut']
const BUDGETS = [
  { label: 'No limit', value: '' },
  { label: '₹250', value: '250' },
  { label: '₹500', value: '500' },
  { label: '₹1000', value: '1000' },
  { label: '₹2000', value: '2000' },
]
const VOICES = [
  { label: 'English', value: 'en' },
  { label: 'Hinglish', value: 'hinglish' },
  { label: 'Hindi', value: 'hi' },
]
const ADDR_LABELS = ['Home', 'Hostel/PG', 'Work', 'Other']
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/

function loadProfile() {
  try {
    const raw = JSON.parse(localStorage.getItem(LS_KEY) || '{}')
    return {
      name: raw.name || '',
      phone: raw.phone || '',
      emailPending: raw.emailPending || '',
      addresses: Array.isArray(raw.addresses) ? raw.addresses : [],
      ai: { diet: [], allergens: [], budget: '', voice: 'en', ...(raw.ai || {}) },
    }
  } catch {
    return { name: '', phone: '', emailPending: '', addresses: [], ai: { diet: [], allergens: [], budget: '', voice: 'en' } }
  }
}

function saveProfile(p) {
  localStorage.setItem(LS_KEY, JSON.stringify(p))
}

export default function ProfileView() {
  const { user, logout } = useAuth()
  const cart = useCart()
  const favs = useFavorites()
  const [tab, setTab] = useState('account')
  const [profile, setProfile] = useState(loadProfile)
  const [toast, setToast] = useState('')
  const [dishes, setDishes] = useState([])
  const [restaurants, setRestaurants] = useState([])
  const [restById, setRestById] = useState({})
  const [emailForm, setEmailForm] = useState('')
  const [emailError, setEmailError] = useState('')
  const [emailSent, setEmailSent] = useState(false)
  const [otpSent, setOtpSent] = useState(false)
  const [addrForm, setAddrForm] = useState({ label: 'Home', line: '', city: '', area: '', pincode: '' })
  const [editingAddr, setEditingAddr] = useState(null)

  useEffect(() => {
    if (!toast) return undefined
    const t = setTimeout(() => setToast(''), 2600)
    return () => clearTimeout(t)
  }, [toast])

  const notify = (msg) => setToast(msg)
  const patch = (fn) => setProfile((p) => { const n = { ...p }; fn(n); saveProfile(n); return n })

  // Load catalog once for favorites resolution + restaurant picker
  useEffect(() => {
    dishApi.list({ limit: 100 }).then((p) => setDishes(p.items || [])).catch(() => {})
    restaurantApi.list({ limit: 100 }).then((p) => setRestaurants(p.items || [])).catch(() => {})
  }, [])

  useEffect(() => {
    const m = {}
    restaurants.forEach((r) => { m[r.id] = r })
    setRestById(m)
  }, [restaurants])

  const dishById = useMemo(() => { const m = {}; dishes.forEach((d) => { m[d.id] = d }); return m }, [dishes])

  const initials = useMemo(() => {
    const src = (profile.name || user?.email || '?').trim()
    return src.split(/\s+/).map((w) => w[0]).slice(0, 2).join('').toUpperCase()
  }, [profile.name, user?.email])

  const favDishes = useMemo(() => favs.dishes.map((id) => dishById[id]).filter(Boolean), [favs.dishes, dishById])
  const favRestList = useMemo(() => favs.restaurants.map((id) => restById[id]).filter(Boolean), [favs.restaurants, restById])

  const moveToCart = async (dishId) => {
    try {
      await cartApi.add(dishId, 1)
      await cart.refresh()
      notify('Added to cart')
    } catch {
      notify('Could not add to cart')
    }
  }

  const requestEmailChange = (e) => {
    e.preventDefault()
    setEmailError('')
    setEmailSent(false)
    if (!EMAIL_RE.test(emailForm.trim())) { setEmailError('Enter a valid email address'); return }
    if (emailForm.trim().toLowerCase() === (user?.email || '').toLowerCase()) { setEmailError('That is already your current email'); return }
    patch((p) => { p.emailPending = emailForm.trim() })
    setEmailSent(true)
    setEmailForm('')
  }

  const saveAddress = (e) => {
    e.preventDefault()
    if (!addrForm.line.trim()) return
    patch((p) => {
      if (editingAddr) {
        p.addresses = p.addresses.map((a) => (a.id === editingAddr ? { ...a, ...addrForm } : a))
      } else {
        const id = `a${Date.now()}`
        const isFirst = p.addresses.length === 0
        p.addresses.push({ id, ...addrForm, isDefault: isFirst })
      }
    })
    setAddrForm({ label: 'Home', line: '', city: '', area: '', pincode: '' })
    setEditingAddr(null)
    notify(editingAddr ? 'Address updated' : 'Address saved')
  }

  const removeAddress = (id) => {
    patch((p) => {
      const wasDefault = p.addresses.find((a) => a.id === id)?.isDefault
      p.addresses = p.addresses.filter((a) => a.id !== id)
      if (wasDefault && p.addresses.length) p.addresses[0].isDefault = true
    })
    notify('Address removed')
  }

  const setDefaultAddress = (id) => {
    patch((p) => { p.addresses.forEach((a) => { a.isDefault = a.id === id }) })
    notify('Default address updated')
  }

  const editAddress = (a) => {
    setEditingAddr(a.id)
    setAddrForm({ label: a.label, line: a.line, city: a.city, area: a.area, pincode: a.pincode })
  }

  const toggleAi = (key, val) => {
    patch((p) => {
      const list = p.ai[key] || []
      p.ai[key] = list.includes(val) ? list.filter((x) => x !== val) : [...list, val]
    })
  }

  const resetPassword = () => {
    setOtpSent(true)
    notify('Password reset OTP triggered')
  }

  const handleSignOut = () => {
    notify('Signing out…')
    setTimeout(() => logout(), 500)
  }

  const renderAddrForm = (
    <form className="fp-addr-form" onSubmit={saveAddress}>
      <div className="fp-field">
        <label>Label</label>
        <div className="fp-radio-row" style={{ flexWrap: 'wrap' }}>
          {ADDR_LABELS.map((l) => (
            <button key={l} type="button" className={`fp-check ${addrForm.label === l ? 'on' : ''}`} onClick={() => setAddrForm({ ...addrForm, label: l })}>{l}</button>
          ))}
        </div>
      </div>
      <div className="fp-field"><label>Address</label><input value={addrForm.line} onChange={(e) => setAddrForm({ ...addrForm, line: e.target.value })} placeholder="Flat / building / street" /></div>
      <div className="fp-field-row">
        <div className="fp-field"><label>City</label><input value={addrForm.city} onChange={(e) => setAddrForm({ ...addrForm, city: e.target.value })} placeholder="Bengaluru" /></div>
        <div className="fp-field"><label>Area / Pincode</label><input value={addrForm.area} onChange={(e) => setAddrForm({ ...addrForm, area: e.target.value })} placeholder="Indiranagar / 560038" /></div>
      </div>
      <button className="fp-ctabtn" style={{ maxWidth: 200 }}>{editingAddr ? 'Update address' : 'Add address'}</button>
      {editingAddr && <button type="button" className="fp-link-btn" onClick={() => { setEditingAddr(null); setAddrForm({ label: 'Home', line: '', city: '', area: '', pincode: '' }) }}>Cancel edit</button>}
    </form>
  )

  return (
    <div className="fp-profile">
      <div className="fp-profile-head">
        <div className="fp-avatar fp-avatar-lg">{initials}</div>
        <div>
          <h2>{profile.name || 'Your profile'}</h2>
          <p className="fp-muted">{user?.email}</p>
        </div>
      </div>

      <div className="fp-profile-tabs">
        {TABS.map((t) => (
          <button key={t.id} className={tab === t.id ? 'active' : ''} onClick={() => setTab(t.id)}>{t.label}</button>
        ))}
      </div>

      {tab === 'account' && (
        <div className="fp-profile-card">
          <div className="fp-profile-row">
            <div className="fp-avatar">{initials}</div>
            <div className="fp-field" style={{ flex: 1 }}>
              <label>Display name</label>
              <input value={profile.name} onChange={(e) => patch((p) => { p.name = e.target.value })} placeholder="e.g. Aarav Sharma" />
            </div>
          </div>
          <div className="fp-field">
            <label>Phone</label>
            <input value={profile.phone} onChange={(e) => patch((p) => { p.phone = e.target.value })} placeholder="+91 98xxx xxxxx" inputMode="tel" />
          </div>
          <div className="fp-field">
            <label>Email</label>
            <input value={user?.email || ''} disabled />
          </div>
          <form onSubmit={requestEmailChange}>
            <div className="fp-field">
              <label>Change email</label>
              <input value={emailForm} onChange={(e) => setEmailForm(e.target.value)} placeholder="new@email.com" type="email" />
              {emailError && <span className="fp-field-err">{emailError}</span>}
              {emailSent && <span className="fp-field-note">Verification link sent — pending backend sync. Email updates once the account service confirms it.</span>}
              {profile.emailPending && !emailSent && <span className="fp-field-note">Pending change: {profile.emailPending} (awaiting verification)</span>}
            </div>
            <button className="fp-ctabtn" style={{ maxWidth: 200 }}>Send verification</button>
          </form>
          <button className="fp-ctabtn" style={{ maxWidth: 200, marginTop: 8 }} onClick={() => { patch((p) => { p.name = profile.name; p.phone = profile.phone }); notify('Profile saved locally') }}>Save profile</button>
        </div>
      )}

      {tab === 'favorites' && (
        <div className="fp-profile-card">
          <h3>Saved dishes</h3>
          {!favDishes.length && <p className="fp-muted">No saved dishes yet — tap ♡ on any dish in Explore Menu.</p>}
          <div className="fp-fav-list">
            {favDishes.map((d) => (
              <div key={d.id} className="fp-fav-row">
                <div className="fp-thumb"><DishImage dish={d} /></div>
                <div className="fp-fav-info">
                  <b>{d.name}</b>
                  <span className="fp-muted">{restById[d.restaurant_id]?.name || 'Restaurant'} · {inr(d.price)}</span>
                </div>
                <button className="fp-add" onClick={() => moveToCart(d.id)}>+ Cart</button>
                <button className="fp-fav-remove" onClick={() => { removeDishFav(d.id); notify('Removed') }}>✕</button>
              </div>
            ))}
          </div>
          <h3 style={{ marginTop: 22 }}>Saved restaurants</h3>
          {!favRestList.length && <p className="fp-muted">No saved restaurants yet.</p>}
          <div className="fp-fav-list">
            {favRestList.map((r) => (
              <div key={r.id} className="fp-fav-row">
                <div className="fp-fav-info">
                  <b>{r.name}</b>
                  <span className="fp-muted">{r.cuisine} · {r.city} · ★ {Number(r.rating).toFixed(1)}</span>
                </div>
                <button className="fp-fav-remove" onClick={() => { removeRestFav(r.id); notify('Removed') }}>✕</button>
              </div>
            ))}
          </div>
          <h3 style={{ marginTop: 22 }}>Save a restaurant</h3>
          <div className="fp-fav-list">
            {restaurants.filter((r) => !favs.hasRest(r.id)).slice(0, 12).map((r) => (
              <div key={r.id} className="fp-fav-row">
                <div className="fp-fav-info">
                  <b>{r.name}</b>
                  <span className="fp-muted">{r.cuisine} · {r.city}</span>
                </div>
                <button className="fp-fav-save" onClick={() => toggleRestFav(r.id)}>♡ Save</button>
              </div>
            ))}
          </div>
        </div>
      )}

      {tab === 'addresses' && (
        <div className="fp-profile-card">
          <h3>Saved addresses</h3>
          {!profile.addresses.length && <p className="fp-muted">No addresses yet — add your first delivery address below.</p>}
          <div className="fp-addr-list">
            {profile.addresses.map((a) => (
              <div key={a.id} className={`fp-addr-card ${a.isDefault ? 'default' : ''}`}>
                <div className="fp-addr-info">
                  <b>{a.label} {a.isDefault && <span className="fp-addr-default">Default</span>}</b>
                  <span>{a.line}{a.area ? `, ${a.area}` : ''}{a.city ? `, ${a.city}` : ''}{a.pincode ? ` — ${a.pincode}` : ''}</span>
                </div>
                <div className="fp-addr-actions">
                  {!a.isDefault && <button onClick={() => setDefaultAddress(a.id)}>Set default</button>}
                  <button onClick={() => editAddress(a)}>Edit</button>
                  <button className="danger" onClick={() => removeAddress(a.id)}>Delete</button>
                </div>
              </div>
            ))}
          </div>
          <h3 style={{ marginTop: 18 }}>{editingAddr ? 'Edit address' : 'Add new address'}</h3>
          {renderAddrForm}
        </div>
      )}

      {tab === 'ai' && (
        <div className="fp-profile-card">
          <h3>Food &amp; Voice AI preferences</h3>
          <p className="fp-muted" style={{ marginTop: -6 }}>Stored on this device — synced to your account once backend endpoints are live.</p>
          <div className="fp-field">
            <label>Diet</label>
            <div className="fp-checks">
              {DIETS.map((d) => (
                <button key={d} type="button" className={`fp-check ${profile.ai.diet.includes(d) ? 'on' : ''}`} onClick={() => toggleAi('diet', d)}>{d}</button>
              ))}
            </div>
          </div>
          <div className="fp-field">
            <label>Allergens to avoid</label>
            <div className="fp-checks">
              {ALLERGENS.map((a) => (
                <button key={a} type="button" className={`fp-check ${profile.ai.allergens.includes(a) ? 'on' : ''}`} onClick={() => toggleAi('allergens', a)}>{a}</button>
              ))}
            </div>
          </div>
          <div className="fp-field">
            <label>Default budget cap</label>
            <div className="fp-radio-row" style={{ flexWrap: 'wrap' }}>
              {BUDGETS.map((b) => (
                <button key={b.value} type="button" className={`fp-check ${String(profile.ai.budget) === b.value ? 'on' : ''}`} onClick={() => patch((p) => { p.ai.budget = b.value })}>{b.label}</button>
              ))}
            </div>
          </div>
          <div className="fp-field">
            <label>Preferred Sarvam AI voice language</label>
            <div className="fp-radio-row">
              {VOICES.map((v) => (
                <button key={v.value} type="button" className={`fp-check ${profile.ai.voice === v.value ? 'on' : ''}`} onClick={() => patch((p) => { p.ai.voice = v.value })}>{v.label}</button>
              ))}
            </div>
          </div>
          <button className="fp-ctabtn" style={{ maxWidth: 200 }} onClick={() => notify('AI preferences saved locally')}>Save preferences</button>
        </div>
      )}

      {tab === 'security' && (
        <div className="fp-profile-card">
          <h3>Password &amp; session</h3>
          <div className="fp-field">
            <label>Password reset</label>
            <p className="fp-muted" style={{ margin: '0 0 8px' }}>We'll email a one-time passcode to {user?.email}.</p>
            <button className="fp-ctabtn" style={{ maxWidth: 220 }} onClick={resetPassword}>Send reset OTP</button>
            {otpSent && <span className="fp-field-note">OTP sent (demo) — verification endpoint pending backend sync.</span>}
          </div>
          <div className="fp-field">
            <label>Active session</label>
            <div className="fp-session">
              <span>📱 This device — browser session</span>
              <span className="fp-muted">{user?.email}</span>
            </div>
          </div>
          <button className="fp-ctabtn" style={{ maxWidth: 200, background: 'var(--red)', marginTop: 8 }} onClick={handleSignOut}>Sign out</button>
        </div>
      )}

      {toast && <div className="fp-toast">{toast}</div>}
    </div>
  )
}
