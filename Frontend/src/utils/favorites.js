import { useEffect, useState } from 'react'

const KEY = 'fp_favorites_v1'
const EVENT = 'fp-favs-changed'

function load() {
  try {
    const raw = JSON.parse(localStorage.getItem(KEY) || '{}')
    return { dishes: Array.isArray(raw.dishes) ? raw.dishes : [], restaurants: Array.isArray(raw.restaurants) ? raw.restaurants : [] }
  } catch {
    return { dishes: [], restaurants: [] }
  }
}

function save(f) {
  localStorage.setItem(KEY, JSON.stringify(f))
  window.dispatchEvent(new Event(EVENT))
}

export function toggleDishFav(dishId) {
  const f = load()
  f.dishes = f.dishes.includes(dishId) ? f.dishes.filter((x) => x !== dishId) : [...f.dishes, dishId]
  save(f)
}

export function toggleRestFav(restId) {
  const f = load()
  f.restaurants = f.restaurants.includes(restId) ? f.restaurants.filter((x) => x !== restId) : [...f.restaurants, restId]
  save(f)
}

export function removeDishFav(dishId) {
  const f = load()
  f.dishes = f.dishes.filter((x) => x !== dishId)
  save(f)
}

export function removeRestFav(restId) {
  const f = load()
  f.restaurants = f.restaurants.filter((x) => x !== restId)
  save(f)
}

export function useFavorites() {
  const [favs, setFavs] = useState(load)
  useEffect(() => {
    const onChange = () => setFavs(load())
    window.addEventListener(EVENT, onChange)
    window.addEventListener('storage', onChange)
    return () => {
      window.removeEventListener(EVENT, onChange)
      window.removeEventListener('storage', onChange)
    }
  }, [])
  return {
    dishes: favs.dishes,
    restaurants: favs.restaurants,
    hasDish: (id) => favs.dishes.includes(id),
    hasRest: (id) => favs.restaurants.includes(id),
    toggleDish: toggleDishFav,
    toggleRest: toggleRestFav,
    removeDish: removeDishFav,
    removeRest: removeRestFav,
  }
}
