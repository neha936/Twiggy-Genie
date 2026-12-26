import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react'
import { authApi, cartApi, getToken, setToken } from '../services/api'

const AuthContext = createContext(null)
const CartContext = createContext(null)

export function useAuth() {
  return useContext(AuthContext)
}

export function useCart() {
  return useContext(CartContext)
}

export function AppProviders({ children }) {
  return (
    <AuthProvider>
      <CartProvider>{children}</CartProvider>
    </AuthProvider>
  )
}

function AuthProvider({ children }) {
  const [user, setUser] = useState(null)
  const [loading, setLoading] = useState(Boolean(getToken()))

  useEffect(() => {
    let active = true
    ;(async () => {
      try {
        const me = await authApi.me()
        if (active) setUser(me)
      } catch {
        setToken(null)
        if (active) setUser(null)
      } finally {
        if (active) setLoading(false)
      }
    })()
    return () => {
      active = false
    }
  }, [])

  const login = useCallback(async (email, password) => {
    const token = await authApi.login(email, password)
    setToken(token.access_token)
    const me = await authApi.me()
    setUser(me)
    return me
  }, [])

  const register = useCallback(async (payload) => {
    await authApi.register(payload)
    return login(payload.email, payload.password)
  }, [login])

  const logout = useCallback(() => {
    setToken(null)
    setUser(null)
  }, [])

  const value = useMemo(() => ({ user, loading, login, register, logout }), [user, loading, login, register, logout])
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}

function CartProvider({ children }) {
  const { user } = useAuth()
  const [cart, setCart] = useState(null)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')

  const refresh = useCallback(async () => {
    if (!user) {
      setCart(null)
      return
    }
    setLoading(true)
    setError('')
    try {
      setCart(await cartApi.get())
    } catch (err) {
      setError(err.message || 'Could not load cart')
    } finally {
      setLoading(false)
    }
  }, [user])

  useEffect(() => {
    refresh()
  }, [refresh])

  const update = useCallback(async (itemId, quantity) => {
    const next = await cartApi.update(itemId, quantity)
    setCart(next)
    return next
  }, [])

  const remove = useCallback(async (itemId) => {
    const next = await cartApi.remove(itemId)
    setCart(next)
    return next
  }, [])

  const clear = useCallback(async () => {
    const next = await cartApi.clear()
    setCart(next)
    return next
  }, [])

  const value = useMemo(
    () => ({
      cart,
      loading,
      error,
      refresh,
      update,
      remove,
      clear,
      itemCount: cart?.item_count || 0,
      subtotal: cart?.subtotal || 0,
      grandTotal: cart?.grand_total || 0,
      deliveryFee: cart?.delivery_fee || 0,
    }),
    [cart, loading, error, refresh, update, remove, clear],
  )

  return <CartContext.Provider value={value}>{children}</CartContext.Provider>
}
