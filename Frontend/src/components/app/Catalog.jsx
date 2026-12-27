import { useMemo } from 'react'
import DishImage from './DishImage'

const inr = (v) => `₹${Number(v || 0).toLocaleString('en-IN')}`
const VEG_STYLE = { veg: ['#16a34a', 'V'], egg: ['#d97706', 'E'], nonveg: ['#dc2626', 'N'] }

export function VegBadge({ type }) {
  const [bg, label] = VEG_STYLE[type] || VEG_STYLE.veg
  return <span className={`fp-veg ${type}`} style={{ background: bg }}>{label}</span>
}

const DIET_LABEL = { veg: 'Veg', egg: 'Egg', nonveg: 'Non-Veg' }

export function DishCard({ dish, restaurantName, qty, inCart, onAdd, onStep, authed, onRequireAuth, compact, fav, onFav }) {
  const veg = dish.veg_type || 'veg'
  const dietLine = `${DIET_LABEL[veg] || 'Veg'}${dish.jain_friendly ? ' · Jain' : ''}`
  return (
    <div className="fp-card">
      <div className="fp-card-media fp-card-photo">
        <DishImage dish={dish} />
        <div className="fp-card-scrim" />
        {onFav && (
          <button
            type="button"
            className={`fp-fav-btn ${fav ? 'on' : ''}`}
            onClick={(e) => { e.stopPropagation(); onFav(dish.id) }}
            aria-label={fav ? 'Remove from favorites' : 'Save to favorites'}
          >{fav ? '♥' : '♡'}</button>
        )}
        <span className="fp-card-rating">★ {Number(dish.rating || 0).toFixed(1)}</span>
        <span className="fp-card-eta">{dish.prep_minutes} min</span>
      </div>
      <div className="fp-card-body">
        <h3>{dish.name}</h3>
        {compact ? (
          <span className="rest">{restaurantName || 'Restaurant'} · {dietLine}</span>
        ) : (
          <>
            <span className="rest">{restaurantName || 'Restaurant'}</span>
            <div className="fp-card-meta">
              {dish.spice_level ? <span>{'🌶'.repeat(Math.min(3, dish.spice_level))}</span> : null}
              {dish.jain_friendly && <span style={{ color: 'var(--green)', fontWeight: 700 }}>Jain</span>}
              {dish.allergens?.length > 0 && <span title={dish.allergens.join(', ')}>⚠ {dish.allergens.length}</span>}
            </div>
          </>
        )}
        <div className="fp-card-foot">
          <span className="fp-price">{inr(dish.price)}</span>
          {inCart > 0 ? (
            <div className="fp-stepper">
              <button onClick={() => onStep(dish.id, qty - 1)} disabled={qty <= 1}>−</button>
              <b>{qty}</b>
              <button onClick={() => onStep(dish.id, qty + 1)}>+</button>
            </div>
          ) : (
            <button className="fp-add" onClick={() => (authed ? onAdd(dish.id) : onRequireAuth?.())}>
              + Add
            </button>
          )}
        </div>
      </div>
    </div>
  )
}

export function RestaurantCard({ rest, onClick, fav, onFav }) {
  const open = rest.is_open
  return (
    <div className="fp-card" style={{ cursor: 'pointer' }} onClick={onClick}>
      <div className="fp-card-media fp-card-photo">
        <DishImage dish={{ name: `${rest.cuisine} food`, cuisine: rest.cuisine, id: rest.id }} />
        <div className="fp-card-scrim" />
        {onFav && (
          <button
            type="button"
            className={`fp-fav-btn ${fav ? 'on' : ''}`}
            onClick={(e) => { e.stopPropagation(); onFav(rest.id) }}
            aria-label={fav ? 'Remove from favorites' : 'Save to favorites'}
          >{fav ? '♥' : '♡'}</button>
        )}
        {!open && <span className="fp-status-pill cancelled" style={{ position: 'absolute', top: 10, right: 10 }}>Closed</span>}
        <span className="fp-card-rating">★ {Number(rest.rating).toFixed(1)}</span>
      </div>
      <div className="fp-card-body">
        <h3>{rest.name}</h3>
        <span className="rest">{rest.cuisine} • {rest.city}</span>
        <div className="fp-card-meta">
          <span>{'₹'.repeat(Math.min(4, rest.price_band || 1))}</span>
          <span>{rest.open_hours}</span>
        </div>
      </div>
    </div>
  )
}

export function CatalogGrid({ dishes, restaurants, restById, cartQty, loading, error, onAddDish, onStepDish, user, onRequireAuth, onOpenRestaurant, favs }) {
  const qtyOf = useMemo(() => cartQty || {}, [cartQty])

  if (loading) {
    return (
      <div className="fp-grid">
        {Array.from({ length: 8 }).map((_, i) => <div key={i} className="fp-skel fp-skel-card" />)}
      </div>
    )
  }
  if (error) return <div className="fp-err">{error}</div>

  if (!user) {
    const list = restaurants || []
    if (!list.length) return <div className="fp-empty">No restaurants found.</div>
    return (
      <div className="fp-grid">
        {list.map((r) => <RestaurantCard key={r.id} rest={r} onClick={() => onOpenRestaurant?.(r)} />)}
      </div>
    )
  }

  const list = dishes || []
  if (!list.length) return <div className="fp-empty">No dishes match your filters. Try another craving or budget.</div>
  return (
    <div className="fp-grid">
      {list.map((d) => {
        const qty = qtyOf[d.id] || 0
        return (
          <DishCard
            key={d.id}
            dish={d}
            restaurantName={restById?.[d.restaurant_id]?.name}
            qty={qty}
            inCart={qty}
            authed={!!user}
            onAdd={onAddDish}
            onStep={onStepDish}
            onRequireAuth={onRequireAuth}
            fav={favs?.hasDish(d.id)}
            onFav={favs ? () => favs.toggleDish(d.id) : undefined}
          />
        )
      })}
    </div>
  )
}
