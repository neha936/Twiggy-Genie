const PROD_API_BASE = 'https://twiggy-genie-i1e0.onrender.com';
const API_BASE = (
  import.meta.env.VITE_API_BASE_URL ||
  import.meta.env.VITE_BACKEND_URL ||
  (import.meta.env.PROD ? PROD_API_BASE : '')
).replace(/\/+$/, '');
const TOKEN_KEY = 'foodpilot_token';

export const getToken = () => localStorage.getItem(TOKEN_KEY);
export const setToken = (token) => {
  if (token) localStorage.setItem(TOKEN_KEY, token);
  else localStorage.removeItem(TOKEN_KEY);
};

async function req(path, { method = 'GET', body, auth = true } = {}) {
  const headers = {};
  if (body !== undefined) headers['Content-Type'] = 'application/json';
  if (auth) {
    const token = getToken();
    if (token) headers.Authorization = `Bearer ${token}`;
  }
  const res = await fetch(`${API_BASE}${path}`, {
    method,
    headers,
    body: body !== undefined ? JSON.stringify(body) : undefined,
  });
  let data = null;
  try {
    data = await res.json();
  } catch {
    // non-JSON response
  }
  if (!res.ok) {
    const detail = data?.detail;
    let message = `Request failed (${res.status})`;
    if (typeof detail === 'string') message = detail;
    else if (Array.isArray(detail) && detail[0]?.msg) message = detail[0].msg;
    else if (detail?.message) message = detail.message;
    throw new Error(message);
  }
  return data;
}

export const authApi = {
  login: (email, password) => req('/api/v1/auth/login', { method: 'POST', body: { email, password }, auth: false }),
  register: (payload) => req('/api/v1/auth/register', { method: 'POST', body: payload, auth: false }),
  me: () => req('/api/v1/auth/me'),
};

function qs(params = {}) {
  const search = new URLSearchParams()
  Object.entries(params).forEach(([key, value]) => {
    if (value !== undefined && value !== null && value !== '') search.set(key, String(value))
  })
  const text = search.toString()
  return text ? `?${text}` : ''
}

export const cartApi = {
  get: () => req('/api/v1/cart'),
  add: (dishId, quantity = 1) => req('/api/v1/cart/items', { method: 'POST', body: { dish_id: dishId, quantity } }),
  update: (itemId, quantity) => req(`/api/v1/cart/items/${itemId}`, { method: 'PUT', body: { quantity } }),
  remove: (itemId) => req(`/api/v1/cart/items/${itemId}`, { method: 'DELETE' }),
  clear: () => req('/api/v1/cart', { method: 'DELETE' }),
};

export const restaurantApi = {
  list: (params) => req(`/api/v1/restaurants${qs(params)}`, { auth: false }),
  get: (id) => req(`/api/v1/restaurants/${id}`, { auth: false }),
  dishes: (id, params) => req(`/api/v1/restaurants/${id}/dishes${qs(params)}`),
  eta: (id, params) => req(`/api/v1/restaurants/${id}/eta${qs(params)}`),
};

export const dishApi = {
  list: (params) => req(`/api/v1/dishes${qs(params)}`),
  get: (id) => req(`/api/v1/dishes/${id}`),
};

export const profileApi = {
  get: () => req('/api/v1/profile'),
  update: (payload) => req('/api/v1/profile', { method: 'PUT', body: payload }),
};

export const agentApi = {
  chat: (payload) => req('/api/v1/agent/chat', { method: 'POST', body: payload }),
  health: () => req('/api/v1/agent/health', { auth: false }),
};

export const orderApi = {
  list: () => req('/api/v1/orders?limit=50'),
  get: (orderId) => req(`/api/v1/orders/${orderId}`),
  create: (payload) => req('/api/v1/orders', { method: 'POST', body: payload }),
};
