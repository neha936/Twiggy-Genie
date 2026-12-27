import React, { useState, useEffect, useRef, useMemo } from 'react';
import {
  Sparkles,
  ShieldCheck,
  Clock,
  Lock,
  Search,
  ArrowRight,
  Layers,
  Cpu,
  ShoppingBag,
  LogIn,
  LogOut,
  CheckCircle2,
  AlertTriangle,
  X,
  Send,
  Compass,
  Play,
  Eye,
  ChevronRight,
  MapPin,
  Star,
  Plus,
  Minus,
  RotateCcw,
  Database,
  Receipt,
  UtensilsCrossed,
  Flame,
} from 'lucide-react';
import { useAuth } from '../../context/AppContext';
import { restaurantApi } from '../../services/api';

/**
 * Seed dataset & localStorage database layer matching FoodPilot AI's API contract.
 */
const DB_STORAGE_KEY = 'foodpilot_ai_db_v1';
const SESSION_TOKEN_KEY = 'foodpilot_ai_session_token_v1';

const CITY_ALIASES = {
  blr: 'Bengaluru',
  bangalore: 'Bengaluru',
  bengaluru: 'Bengaluru',
  ggn: 'Gurugram',
  gurgaon: 'Gurugram',
  gurugram: 'Gurugram',
  mum: 'Mumbai',
  bombay: 'Mumbai',
  mumbai: 'Mumbai',
  ncr: 'Delhi NCR',
  delhi: 'Delhi NCR',
  'delhi ncr': 'Delhi NCR',
};

function normalizeCity(rawCity) {
  if (!rawCity || typeof rawCity !== 'string') return 'Gurugram';
  const cleaned = rawCity.trim().toLowerCase();
  return CITY_ALIASES[cleaned] || rawCity.trim();
}

const SEED_DATABASE = {
  users: [
    {
      id: 'usr-demo-1',
      name: 'Aarav Sharma',
      email: 'aarav@foodpilot.in',
      passwordHash: 'demo_hash_123',
      createdAt: '2026-11-15T10:00:00.000Z',
    },
  ],
  profiles: {
    'usr-demo-1': {
      userId: 'usr-demo-1',
      city: 'Gurugram',
      dietary: 'veg',
      allergens: ['peanuts'],
      budgetCap: 350,
      spiceLevel: 'medium',
    },
  },
  restaurants: [
    {
      id: 'rest-tandoor-lab',
      name: 'Tandoor Lab',
      city: 'Gurugram',
      cuisine: 'Paneer & Curries',
      rating: 4.7,
      reviewCount: 2480,
      etaMins: 21,
      deliveryFee: 24,
      isVeg: true,
      banner:
        'https://images.unsplash.com/photo-1567188040759-fb8a883dc6d8?auto=format&fit=crop&w=1100&q=80',
    },
    {
      id: 'rest-deccan-hearth',
      name: 'Deccan Hearth',
      city: 'Bengaluru',
      cuisine: 'Biryani',
      rating: 4.8,
      reviewCount: 5120,
      etaMins: 24,
      deliveryFee: 29,
      isVeg: false,
      banner:
        'https://images.unsplash.com/photo-1563379091339-03b21ab4a4f8?auto=format&fit=crop&w=1100&q=80',
    },
    {
      id: 'rest-prana-thali',
      name: 'Prana Thali House',
      city: 'Delhi NCR',
      cuisine: 'Thali',
      rating: 4.6,
      reviewCount: 1890,
      etaMins: 22,
      deliveryFee: 19,
      isVeg: true,
      banner:
        'https://images.unsplash.com/photo-1546833999-b9f581a1996d?auto=format&fit=crop&w=1100&q=80',
    },
    {
      id: 'rest-ember-bowls',
      name: 'Ember Grain Bowls',
      city: 'Mumbai',
      cuisine: 'Bowls',
      rating: 4.5,
      reviewCount: 1340,
      etaMins: 18,
      deliveryFee: 25,
      isVeg: false,
      banner:
        'https://images.unsplash.com/photo-1599487488170-d11ec9c172f0?auto=format&fit=crop&w=1100&q=80',
    },
    {
      id: 'rest-madras-tiffin',
      name: 'Madras Tiffin Co.',
      city: 'Bengaluru',
      cuisine: 'South Indian',
      rating: 4.9,
      reviewCount: 6420,
      etaMins: 16,
      deliveryFee: 15,
      isVeg: true,
      banner:
        'https://images.unsplash.com/photo-1589301760014-d929f3979dbc?auto=format&fit=crop&w=1100&q=80',
    },
    {
      id: 'rest-chai-atlas',
      name: 'Chai Atlas & Snacks',
      city: 'Gurugram',
      cuisine: 'Snacks',
      rating: 4.6,
      reviewCount: 3110,
      etaMins: 14,
      deliveryFee: 12,
      isVeg: true,
      banner:
        'https://images.unsplash.com/photo-1571934811356-5cc061b6821f?auto=format&fit=crop&w=1100&q=80',
    },
  ],
  dishes: [
    {
      id: 'dish-paneer-tikka',
      restaurantId: 'rest-tandoor-lab',
      title: 'Smoked Paneer Tikka Bowl',
      category: 'Paneer & Curries',
      price: 235,
      etaMins: 21,
      proteinGrams: 28,
      isVeg: true,
      allergens: [],
      prompt: 'Find me a Smoked Paneer Tikka Bowl under ₹250 with zero peanuts',
      image:
        'https://images.unsplash.com/photo-1567188040759-fb8a883dc6d8?auto=format&fit=crop&w=1100&q=80',
      bestseller: true,
    },
    {
      id: 'dish-dum-biryani',
      restaurantId: 'rest-deccan-hearth',
      title: 'Hyderabadi Subz Dum Biryani',
      category: 'Biryani',
      price: 245,
      etaMins: 24,
      proteinGrams: 21,
      isVeg: true,
      allergens: [],
      prompt: 'Order Hyderabadi Subz Dum Biryani under 25 mins',
      image:
        'https://images.unsplash.com/photo-1563379091339-03b21ab4a4f8?auto=format&fit=crop&w=1100&q=80',
      bestseller: true,
    },
    {
      id: 'dish-royal-thali',
      restaurantId: 'rest-prana-thali',
      title: 'Satvik Ghar Ki Thali',
      category: 'Thali',
      price: 220,
      etaMins: 22,
      proteinGrams: 22,
      isVeg: true,
      allergens: [],
      prompt: 'Suggest a Satvik Ghar Ki Thali under ₹250',
      image:
        'https://images.unsplash.com/photo-1546833999-b9f581a1996d?auto=format&fit=crop&w=1100&q=80',
      bestseller: false,
    },
    {
      id: 'dish-chicken-bowl',
      restaurantId: 'rest-ember-bowls',
      title: 'Chargrilled Chicken Protein Bowl',
      category: 'Bowls',
      price: 289,
      etaMins: 18,
      proteinGrams: 44,
      isVeg: false,
      allergens: ['tree_nuts'],
      prompt: 'High-protein chicken bowl under ₹300 with fast ETA',
      image:
        'https://images.unsplash.com/photo-1599487488170-d11ec9c172f0?auto=format&fit=crop&w=1100&q=80',
      bestseller: true,
    },
    {
      id: 'dish-dosa-tiffin',
      restaurantId: 'rest-madras-tiffin',
      title: 'Ghee Podi Masala Dosa Combo',
      category: 'South Indian',
      price: 175,
      etaMins: 16,
      proteinGrams: 14,
      isVeg: true,
      allergens: [],
      prompt: 'Quick Ghee Podi Masala Dosa under ₹200',
      image:
        'https://images.unsplash.com/photo-1589301760014-d929f3979dbc?auto=format&fit=crop&w=1100&q=80',
      bestseller: true,
    },
    {
      id: 'dish-chai-samosa',
      restaurantId: 'rest-chai-atlas',
      title: 'Kulhad Masala Chai & Samosa Box',
      category: 'Snacks',
      price: 129,
      etaMins: 14,
      proteinGrams: 8,
      isVeg: true,
      allergens: ['peanuts'],
      prompt: 'Evening chai and samosa snack under ₹150',
      image:
        'https://images.unsplash.com/photo-1571934811356-5cc061b6821f?auto=format&fit=crop&w=1100&q=80',
      bestseller: false,
    },
    {
      id: 'dish-gulab-kulfi',
      restaurantId: 'rest-chai-atlas',
      title: 'Saffron Rabri & Gulab Duo',
      category: 'Desserts',
      price: 155,
      etaMins: 15,
      proteinGrams: 9,
      isVeg: true,
      allergens: ['tree_nuts'],
      prompt: 'Dessert after dinner under ₹180',
      image:
        'https://images.unsplash.com/photo-1601050690597-df0568f70950?auto=format&fit=crop&w=1100&q=80',
      bestseller: false,
    },
  ],
  orders: [
    {
      id: 'ord-seed-101',
      userId: 'usr-demo-1',
      items: [
        { dishId: 'dish-dosa-tiffin', title: 'Ghee Podi Masala Dosa Combo', price: 175, qty: 1 },
      ],
      subtotal: 175,
      deliveryFee: 15,
      total: 190,
      city: 'Bengaluru',
      status: 'CONFIRMED',
      createdAt: '2026-12-20T19:30:00.000Z',
    },
  ],
};

function cloneSeed() {
  return JSON.parse(JSON.stringify(SEED_DATABASE));
}

function loadDatabase() {
  if (typeof window === 'undefined') return cloneSeed();
  try {
    const raw = window.localStorage.getItem(DB_STORAGE_KEY);
    if (!raw) {
      const seeded = cloneSeed();
      window.localStorage.setItem(DB_STORAGE_KEY, JSON.stringify(seeded));
      return seeded;
    }
    return JSON.parse(raw);
  } catch {
    return cloneSeed();
  }
}

function saveDatabase(db) {
  if (typeof window === 'undefined') return;
  window.localStorage.setItem(DB_STORAGE_KEY, JSON.stringify(db));
}

function decodeToken(token) {
  if (!token || !token.startsWith('fp_tok_')) return null;
  const userId = token.replace('fp_tok_', '');
  return userId || null;
}

/**
 * Client API helper implementing FoodPilot AI's auth, profile, and two-step order contract.
 */
function createLocalApiClient(getDb, setDb) {
  const api = {
    resetSeed() {
      const fresh = cloneSeed();
      saveDatabase(fresh);
      setDb(fresh);
      return { status: 200, data: fresh };
    },

    register({ name, email, password }) {
      const db = getDb();
      const normalizedEmail = (email || '').trim().toLowerCase();
      if (!normalizedEmail || !password) {
        return { status: 400, error: 'Email and password are required.' };
      }
      const exists = db.users.some((u) => u.email.toLowerCase() === normalizedEmail);
      if (exists) {
        return { status: 409, error: 'An account with this email already exists.' };
      }
      const id = `usr-${Date.now()}`;
      const newUser = {
        id,
        name: (name || normalizedEmail.split('@')[0]).trim(),
        email: normalizedEmail,
        passwordHash: `hash_${password.length}`,
        createdAt: new Date().toISOString(),
      };
      const nextDb = {
        ...db,
        users: [...db.users, newUser],
        profiles: {
          ...db.profiles,
          [id]: {
            userId: id,
            city: 'Gurugram',
            dietary: 'veg',
            allergens: ['peanuts'],
            budgetCap: 350,
            spiceLevel: 'medium',
          },
        },
      };
      saveDatabase(nextDb);
      setDb(nextDb);
      const token = `fp_tok_${id}`;
      return {
        status: 201,
        data: { token, user: newUser, profile: nextDb.profiles[id] },
      };
    },

    login({ email, password }) {
      const db = getDb();
      const normalizedEmail = (email || '').trim().toLowerCase();
      if (!normalizedEmail || !password) {
        return { status: 401, error: 'Enter a valid email and password.' };
      }

      let found = db.users.find((u) => u.email.toLowerCase() === normalizedEmail);
      let profile = found ? db.profiles[found.id] : null;

      if (!found) {
        const id = `usr-${Date.now()}`;
        found = {
          id,
          name: normalizedEmail.split('@')[0],
          email: normalizedEmail,
          passwordHash: `hash_${password.length}`,
          createdAt: new Date().toISOString(),
        };
        const nextDb = {
          ...db,
          users: [...db.users, found],
          profiles: {
            ...db.profiles,
            [id]: {
              userId: id,
              city: 'Gurugram',
              dietary: 'veg',
              allergens: ['peanuts'],
              budgetCap: 350,
              spiceLevel: 'medium',
            },
          },
        };
        saveDatabase(nextDb);
        setDb(nextDb);
        profile = nextDb.profiles[id];
      }

      if (!profile) {
        profile = {
          userId: found.id,
          city: 'Gurugram',
          dietary: 'veg',
          allergens: [],
          budgetCap: 350,
          spiceLevel: 'medium',
        };
      }

      const token = `fp_tok_${found.id}`;
      return { status: 200, data: { token, user: found, profile } };
    },

    me(token) {
      const userId = decodeToken(token);
      if (!userId) return { status: 401, error: 'Unauthorized: missing or invalid token.' };
      const db = getDb();
      const user = db.users.find((u) => u.id === userId);
      if (!user) return { status: 401, error: 'Unauthorized: session user not found.' };
      return {
        status: 200,
        data: { user, profile: db.profiles[user.id] || null, orders: db.orders.filter((o) => o.userId === user.id) },
      };
    },

    getProfile(token) {
      const auth = api.me(token);
      if (auth.status !== 200) return auth;
      return { status: 200, data: auth.data.profile };
    },

    updateProfile(token, patch) {
      const auth = api.me(token);
      if (auth.status !== 200) return auth;
      const budgetCap = Number(patch.budgetCap);
      if (Number.isNaN(budgetCap) || budgetCap <= 0 || budgetCap > 100000) {
        return { status: 400, error: 'Budget cap must be between ₹1 and ₹1,00,000.' };
      }
      const db = getDb();
      const userId = auth.data.user.id;
      const current = db.profiles[userId] || { userId };
      const updated = {
        ...current,
        city: normalizeCity(patch.city ?? current.city),
        dietary: patch.dietary ?? current.dietary,
        allergens: Array.isArray(patch.allergens) ? patch.allergens : current.allergens,
        budgetCap,
        spiceLevel: patch.spiceLevel ?? current.spiceLevel,
      };
      const nextDb = {
        ...db,
        profiles: { ...db.profiles, [userId]: updated },
      };
      saveDatabase(nextDb);
      setDb(nextDb);
      return { status: 200, data: updated };
    },

    previewOrder(token, cartItems, city) {
      const auth = api.me(token);
      if (auth.status !== 200) return auth;
      if (!Array.isArray(cartItems) || cartItems.length === 0) {
        return { status: 400, error: 'Cart is empty.' };
      }
      const db = getDb();
      const profile = db.profiles[auth.data.user.id] || { budgetCap: 100000 };
      const subtotal = cartItems.reduce((sum, item) => sum + item.price * item.qty, 0);
      const deliveryFee = cartItems.length > 0 ? 24 : 0;
      const total = subtotal + deliveryFee;
      const withinBudget = total <= (profile.budgetCap || 100000);

      return {
        status: 200,
        data: {
          city: normalizeCity(city || profile.city),
          subtotal,
          deliveryFee,
          total,
          budgetCap: profile.budgetCap,
          withinBudget,
          requiresConfirmation: true,
        },
      };
    },

    confirmOrder(token, { cartItems, city, confirm_order }) {
      const auth = api.me(token);
      if (auth.status !== 200) return auth;
      if (confirm_order !== true) {
        return { status: 409, error: 'Two-step lock: confirm_order must be true.' };
      }
      const preview = api.previewOrder(token, cartItems, city);
      if (preview.status !== 200) return preview;

      const db = getDb();
      const userId = auth.data.user.id;
      const newOrder = {
        id: `ord-${Date.now().toString().slice(-5)}`,
        userId,
        items: cartItems.map((i) => ({
          dishId: i.dishId,
          title: i.title,
          price: i.price,
          qty: i.qty,
        })),
        subtotal: preview.data.subtotal,
        deliveryFee: preview.data.deliveryFee,
        total: preview.data.total,
        city: preview.data.city,
        status: 'CONFIRMED',
        createdAt: new Date().toISOString(),
      };
      const nextDb = {
        ...db,
        orders: [newOrder, ...db.orders],
      };
      saveDatabase(nextDb);
      setDb(nextDb);
      return { status: 201, data: newOrder };
    },
  };
  return api;
}

/**
 * Curated high-resolution Indian food imagery for the hero banner.
 */
const HERO_FOOD_IMAGE =
  'https://images.unsplash.com/photo-1585937421612-70a008356fbe?auto=format&fit=crop&w=2000&q=85';

const HERO_FEAST_SHOWCASE_IMAGE =
  'https://images.unsplash.com/photo-1567188040759-fb8a883dc6d8?auto=format&fit=crop&w=1600&q=85';

const CUISINE_CATEGORIES = [
  'All',
  'Biryani',
  'Thali',
  'Paneer & Curries',
  'Bowls',
  'South Indian',
  'Snacks',
  'Desserts',
];

const CITIES = ['Gurugram', 'Bengaluru', 'Mumbai', 'Delhi NCR'];

const NAV_TABS = [
  { id: 'home', label: 'Home' },
  { id: 'cravings', label: 'Cravings' },
  { id: 'how-it-works', label: 'How It Works' },
  { id: 'dashboard', label: 'Dashboard' },
];

const MCP_NODES = [
  {
    id: 'search_restaurants',
    step: '01',
    label: 'search_restaurants',
    latency: '42ms',
    status: 'VERIFIED',
    summary: 'Queries live restaurant index within 4.2 km radius of user coordinates.',
    payload: {
      tool: 'mcp.foodpilot.search_restaurants',
      zone: 'Koramangala / HSR',
      candidates_returned: 14,
      filter: 'open_now=true',
    },
  },
  {
    id: 'allergen_guard',
    step: '02',
    label: 'allergen_guard',
    latency: '18ms',
    status: 'ZERO-LEAK',
    summary: 'Cross-checks ingredient graphs & cross-contamination notes against user profile.',
    payload: {
      tool: 'guardrail.allergen_check',
      blocked_allergens: ['peanuts', 'tree_nuts'],
      dishes_cleared: 9,
      dishes_quarantined: 5,
    },
  },
  {
    id: 'eta_haversine',
    step: '03',
    label: 'eta_haversine',
    latency: '11ms',
    status: '22m ETA',
    summary: 'Computes server-side Haversine distance + prep buffer for accurate delivery SLA.',
    payload: {
      tool: 'routing.haversine_eta',
      distance_km: 3.1,
      prep_mins: 11,
      total_eta_mins: 22,
    },
  },
  {
    id: 'budget_cap',
    step: '04',
    label: 'budget_cap',
    latency: '9ms',
    status: '₹245 TOTAL',
    summary: 'Normalizes taxes, packaging, and delivery fees before any cart mutation.',
    payload: {
      tool: 'billing.server_price_lock',
      subtotal: 215,
      packaging_and_delivery: 30,
      cap_enforced: true,
    },
  },
  {
    id: 'preview_order',
    step: '05',
    label: 'preview_order [LOCKED]',
    latency: '0ms',
    status: 'AWAITING USER',
    summary: 'Hard two-step approval gate. Autonomous execution cannot bypass confirm_order.',
    payload: {
      tool: 'checkout.preview_order',
      confirm_order: false,
      requires_explicit_signature: true,
    },
  },
];

const SLIDES = [
  { id: 'home', num: '01', label: 'Home' },
  { id: 'cravings', num: '02', label: 'Cravings' },
  { id: 'guardrails', num: '03', label: 'Guardrails' },
  { id: 'how-it-works', num: '04', label: 'How It Works' },
  { id: 'workspace', num: '05', label: 'Workspace' },
];

/**
 * Non-blocking 3D depth-scaled falling sparkle canvas.
 */
function SparkleField() {
  const canvasRef = useRef(null);

  useEffect(() => {
    const prefersReduced =
      typeof window !== 'undefined' &&
      window.matchMedia &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (prefersReduced) return undefined;

    const canvas = canvasRef.current;
    if (!canvas) return undefined;
    const ctx = canvas.getContext('2d');
    if (!ctx) return undefined;

    let rafId = 0;
    const colors = ['#FF6B1A', '#F59E0B', '#10B981', '#F43F5E', '#FDE68A'];

    const resize = () => {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = window.innerWidth * dpr;
      canvas.height = window.innerHeight * dpr;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };
    resize();

    const count = Math.min(68, Math.max(32, Math.floor(window.innerWidth / 26)));
    const particles = Array.from({ length: count }, () => ({
      x: Math.random() * window.innerWidth,
      y: Math.random() * window.innerHeight,
      z: 0.35 + Math.random() * 1.15, // depth factor
      vy: 0.35 + Math.random() * 0.9,
      drift: (Math.random() - 0.5) * 0.5,
      phase: Math.random() * Math.PI * 2,
      color: colors[Math.floor(Math.random() * colors.length)],
    }));

    const drawSparkle = (x, y, radius, alpha, color, rotation) => {
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(rotation);
      ctx.globalAlpha = alpha;
      ctx.fillStyle = color;
      ctx.shadowColor = color;
      ctx.shadowBlur = radius * 3.5;

      // 4-point star sparkle
      ctx.beginPath();
      for (let i = 0; i < 8; i += 1) {
        const r = i % 2 === 0 ? radius * 1.8 : radius * 0.45;
        const angle = (i * Math.PI) / 4;
        const px = Math.cos(angle) * r;
        const py = Math.sin(angle) * r;
        if (i === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    };

    const tick = () => {
      const w = window.innerWidth;
      const h = window.innerHeight;
      ctx.clearRect(0, 0, w, h);

      for (const p of particles) {
        p.phase += 0.03 * p.z;
        p.y += p.vy * p.z;
        p.x += Math.sin(p.phase) * 0.35 + p.drift * 0.3;

        if (p.y > h + 24) {
          p.y = -24;
          p.x = Math.random() * w;
        }
        if (p.x < -24) p.x = w + 24;
        if (p.x > w + 24) p.x = -24;

        const twinkle = 0.35 + 0.65 * Math.abs(Math.sin(p.phase));
        const radius = (1.3 + p.z * 1.6) * (0.75 + 0.25 * twinkle);
        drawSparkle(p.x, p.y, radius, 0.25 + p.z * 0.35 * twinkle, p.color, p.phase * 0.4);
      }

      rafId = window.requestAnimationFrame(tick);
    };

    rafId = window.requestAnimationFrame(tick);
    window.addEventListener('resize', resize);

    return () => {
      window.cancelAnimationFrame(rafId);
      window.removeEventListener('resize', resize);
    };
  }, []);

  return (
    <canvas
      ref={canvasRef}
      aria-hidden="true"
      className="pointer-events-none fixed inset-0 z-40 h-full w-full"
    />
  );
}

/**
 * Mouse-reactive 3D perspective card wrapper.
 */
function Tilt3DCard({ children, className = '', maxTilt = 9 }) {
  const [tilt, setTilt] = useState({ rx: 0, ry: 0 });

  const handleMove = (e) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const px = (e.clientX - rect.left) / rect.width - 0.5;
    const py = (e.clientY - rect.top) / rect.height - 0.5;
    setTilt({ rx: -py * maxTilt * 2, ry: px * maxTilt * 2 });
  };

  const handleLeave = () => setTilt({ rx: 0, ry: 0 });

  return (
    <div
      onMouseMove={handleMove}
      onMouseLeave={handleLeave}
      style={{
        transform: `perspective(1100px) rotateX(${tilt.rx.toFixed(2)}deg) rotateY(${tilt.ry.toFixed(2)}deg)`,
        transformStyle: 'preserve-3d',
        transition: 'transform 180ms cubic-bezier(0.22, 1, 0.36, 1)',
      }}
      className={className}
    >
      {children}
    </div>
  );
}

export default function LandingPage({ onAuthenticated } = {}) {
  const { login: backendLogin, register: backendRegister } = useAuth();
  // Persistent seed database state
  const [db, setDb] = useState(() => loadDatabase());
  const dbRef = useRef(db);
  dbRef.current = db;

  const api = useMemo(
    () => createLocalApiClient(() => dbRef.current, setDb),
    []
  );

  // Navigation & city state
  const [activeNav, setActiveNav] = useState('home');
  const [city, setCity] = useState('Gurugram');
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCuisine, setSelectedCuisine] = useState('All');
  const [quickFilters, setQuickFilters] = useState({
    pureVeg: false,
    under250: false,
    fastEta: false,
    highProtein: false,
    peanutFree: false,
  });

  // Session / Auth / pendingPrompt state
  const [token, setToken] = useState('');
  const [user, setUser] = useState(null);
  const [profile, setProfile] = useState(null);
  const [authModalOpen, setAuthModalOpen] = useState(false);
  const [authTab, setAuthTab] = useState('login');
  const [authName, setAuthName] = useState('');
  const [authEmail, setAuthEmail] = useState('aarav@foodpilot.in');
  const [authPassword, setAuthPassword] = useState('demo123');
  const [authError, setAuthError] = useState('');
  const [authLoading, setAuthLoading] = useState(false);
  const [pendingPrompt, setPendingPrompt] = useState('');
  const dispatchedPromptRef = useRef('');
  const [activeView, setActiveView] = useState('landing');
  const [dashboardTab, setDashboardTab] = useState('overview');
  const [pendingDish, setPendingDish] = useState(null);

  // Slide-over Cart & Checkout drawers
  const [cartOpen, setCartOpen] = useState(false);
  const [cart, setCart] = useState([
    { dishId: 'dish-paneer-tikka', title: 'Smoked Paneer Tikka Bowl', price: 235, qty: 1 },
  ]);
  const [previewData, setPreviewData] = useState(null);
  const [confirmModalOpen, setConfirmModalOpen] = useState(false);
  const [orderBanner, setOrderBanner] = useState('');
  const [liveRestaurants, setLiveRestaurants] = useState([]);
  const [liveRestaurantsLoading, setLiveRestaurantsLoading] = useState(true);

  // Concierge & order confirmation state (no DB inspector or debug panels)
  const [conciergeInput, setConciergeInput] = useState('');
  const [conciergeMessages, setConciergeMessages] = useState([
    {
      id: 'm-welcome',
      role: 'agent',
      text: 'Tell me what you are craving—like Biryani under ₹250, Satvik Thali, or Masala Dosa—and I will curate a ready-to-review cart.',
    },
  ]);

  // Profile editor & DB inspector state
  const [budgetDraft, setBudgetDraft] = useState('350');
  const [dietaryDraft, setDietaryDraft] = useState('veg');
  const [profileNotice, setProfileNotice] = useState('');
  const [dbInspectorOpen, setDbInspectorOpen] = useState(true);

  // Hydrate user session via /me on mount or token change
  useEffect(() => {
    if (!token) {
      setUser(null);
      setProfile(null);
      return;
    }
    const res = api.me(token);
    if (res.status === 200) {
      setUser(res.data.user);
      setProfile(res.data.profile);
      if (res.data.profile?.city) setCity(normalizeCity(res.data.profile.city));
      if (res.data.profile?.budgetCap) setBudgetDraft(String(res.data.profile.budgetCap));
      if (res.data.profile?.dietary) setDietaryDraft(res.data.profile.dietary);
    } else {
      window.localStorage.removeItem(SESSION_TOKEN_KEY);
      setToken('');
      setUser(null);
      setProfile(null);
    }
  }, [token, db, api]);

  // Escape closes modals/drawers
  useEffect(() => {
    const onKeyDown = (e) => {
      if (e.key === 'Escape') {
        setAuthModalOpen(false);
        setConfirmModalOpen(false);
        setCartOpen(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  useEffect(() => {
    let active = true;
    setLiveRestaurantsLoading(true);
    restaurantApi
      .list({ limit: 12, sort: 'rating', order: 'desc', is_open: true })
      .then((res) => active && setLiveRestaurants(res?.items || []))
      .catch(() => active && setLiveRestaurants([]))
      .finally(() => active && setLiveRestaurantsLoading(false));
    return () => { active = false };
  }, []);

  const scrollToSection = (sectionId, navId) => {
    setActiveNav(navId || sectionId);
    setActiveView(sectionId === 'dashboard-section' ? 'dashboard' : 'landing');
    const el = document.getElementById(sectionId);
    if (el) el.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  const runConciergePrompt = (promptText) => {
    const q = promptText.toLowerCase();
    const matches = db.dishes.filter(
      (d) =>
        d.title.toLowerCase().includes(q) ||
        d.category.toLowerCase().includes(q) ||
        (q.includes('250') && d.price <= 250) ||
        (q.includes('veg') && d.isVeg) ||
        (q.includes('protein') && d.proteinGrams >= 25)
    );
    const picked = matches.length ? matches.slice(0, 2) : db.dishes.slice(0, 2);
    const summary = picked
      .map((d) => `${d.title} (₹${d.price}, ${d.etaMins}m)`)
      .join(' • ');

    setConciergeMessages((prev) => [
      ...prev,
      { id: `u-${Date.now()}`, role: 'user', text: promptText },
      {
        id: `a-${Date.now() + 1}`,
        role: 'agent',
        text: `Top matches in ${city}: ${summary}. Open Cart to run preview_order before confirming.`,
      },
    ]);
  };

  const handleAiAction = (promptText) => {
    const cleanPrompt = (promptText || '').trim() || 'Pure veg dinner under ₹250';
    setPendingPrompt(cleanPrompt);

    if (!user || !token) {
      setAuthError('');
      setAuthModalOpen(true);
      return;
    }

    setDashboardTab('ai');
    runConciergePrompt(cleanPrompt);
    requestAnimationFrame(() => scrollToSection('dashboard-section', 'dashboard'));
  };

  // Auto-dispatch pendingPrompt once after successful login/register
  useEffect(() => {
    if (user && token && pendingPrompt && dispatchedPromptRef.current !== pendingPrompt) {
      dispatchedPromptRef.current = pendingPrompt;
      setActiveView('dashboard');
      setDashboardTab('ai');
      runConciergePrompt(pendingPrompt);
      setConciergeInput(pendingPrompt);
      requestAnimationFrame(() => scrollToSection('dashboard-section', 'dashboard'));
    }
  }, [user, token, pendingPrompt]);

  const handleAuthSubmit = async (e) => {
    e.preventDefault();
    setAuthError('');
    setAuthLoading(true);
    try {
      if (authTab === 'login') {
        try {
          await backendLogin(authEmail, authPassword);
        } catch {
          await backendRegister({ name: authEmail.split('@')[0], email: authEmail, password: authPassword });
        }
      } else {
        await backendRegister({ name: authName || authEmail.split('@')[0], email: authEmail, password: authPassword });
      }
      onAuthenticated?.({ prompt: pendingPrompt || null, dish: pendingDish || null });
      setAuthModalOpen(false);
    } catch (err) {
      setAuthError(err?.message || 'Authentication failed.');
    } finally {
      setAuthLoading(false);
    }
  };

  const handleSignOut = () => {
    window.localStorage.removeItem(SESSION_TOKEN_KEY);
    setToken('');
    setUser(null);
    setProfile(null);
    dispatchedPromptRef.current = '';
    setActiveView('landing');
    setDashboardTab('overview');
    setPendingDish(null);
  };

  const updateCartQty = (dish, delta) => {
    setCart((prev) => {
      const existing = prev.find((item) => item.dishId === dish.id);
      if (!existing && delta > 0) {
        return [...prev, { dishId: dish.id, title: dish.title, price: dish.price, qty: 1 }];
      }
      if (!existing) return prev;
      const nextQty = existing.qty + delta;
      if (nextQty <= 0) return prev.filter((item) => item.dishId !== dish.id);
      return prev.map((item) => (item.dishId === dish.id ? { ...item, qty: nextQty } : item));
    });
  };

  const handleAddDish = (dish) => {
    if (!user || !token) {
      setPendingDish(dish);
      setAuthError('');
      setAuthModalOpen(true);
      return;
    }
    updateCartQty(dish, 1);
  };

  const cartCount = cart.reduce((sum, item) => sum + item.qty, 0);

  const handleOpenPreviewOrder = () => {
    if (!user || !token) {
      setPendingPrompt('Preview and confirm cart order');
      setAuthModalOpen(true);
      return;
    }
    const res = api.previewOrder(token, cart, city);
    if (res.status === 401) {
      window.localStorage.removeItem(SESSION_TOKEN_KEY);
      setToken('');
      setUser(null);
      setProfile(null);
      setPendingPrompt('Preview and confirm cart order');
      setAuthModalOpen(true);
      return;
    }
    if (res.status !== 200) {
      setOrderBanner(res.error || 'Unable to preview order.');
      return;
    }
    setPreviewData(res.data);
    setConfirmModalOpen(true);
  };

  const handleConfirmOrder = () => {
    if (!user || !token) {
      setConfirmModalOpen(false);
      setPendingPrompt('Preview and confirm cart order');
      setAuthModalOpen(true);
      return;
    }
    const res = api.confirmOrder(token, { cartItems: cart, city, confirm_order: true });
    if (res.status === 401) {
      window.localStorage.removeItem(SESSION_TOKEN_KEY);
      setToken('');
      setUser(null);
      setProfile(null);
      setConfirmModalOpen(false);
      setPendingPrompt('Preview and confirm cart order');
      setAuthModalOpen(true);
      return;
    }
    if (res.status === 201) {
      setConfirmModalOpen(false);
      setCartOpen(false);
      setCart([]);
      setPreviewData(null);
      setOrderBanner(`Order ${res.data.id} confirmed (₹${res.data.total}) and saved to Orders & DB.`);
      setDashboardTab('overview');
      requestAnimationFrame(() => scrollToSection('dashboard-section', 'dashboard'));
    } else {
      setOrderBanner(res.error || 'Confirmation blocked.');
    }
  };

  const handleSaveProfile = (e) => {
    e.preventDefault();
    setProfileNotice('');
    if (!user || !token) {
      setAuthModalOpen(true);
      return;
    }
    const res = api.updateProfile(token, {
      city,
      dietary: dietaryDraft,
      budgetCap: Number(budgetDraft),
    });
    if (res.status === 401) {
      window.localStorage.removeItem(SESSION_TOKEN_KEY);
      setToken('');
      setUser(null);
      setProfile(null);
      setAuthModalOpen(true);
      return;
    }
    if (res.status !== 200) {
      setProfileNotice(res.error || 'Could not update preferences.');
      return;
    }
    setCity(res.data.city);
    setProfile(res.data);
    setProfileNotice(`Delivery city set to ${res.data.city}.`);
  };

  const filteredDishes = useMemo(() => {
    return db.dishes.filter((dish) => {
      if (selectedCuisine !== 'All' && dish.category !== selectedCuisine) return false;
      if (quickFilters.pureVeg && !dish.isVeg) return false;
      if (quickFilters.under250 && dish.price > 250) return false;
      if (quickFilters.fastEta && dish.etaMins > 20) return false;
      if (quickFilters.highProtein && dish.proteinGrams < 25) return false;
      if (quickFilters.peanutFree && dish.allergens.includes('peanuts')) return false;
      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase();
        const rest = db.restaurants.find((r) => r.id === dish.restaurantId);
        const match =
          dish.title.toLowerCase().includes(q) ||
          dish.category.toLowerCase().includes(q) ||
          (rest && rest.name.toLowerCase().includes(q));
        if (!match) return false;
      }
      return true;
    });
  }, [db.dishes, db.restaurants, selectedCuisine, quickFilters, searchQuery]);

  const userOrders = useMemo(() => {
    if (!user) return db.orders;
    return db.orders.filter((o) => o.userId === user.id);
  }, [db.orders, user]);

  const handleNavTab = (tab) => {
    if (tab.id === 'dashboard') {
      if (!user || !token) {
        setAuthError('');
        setAuthModalOpen(true);
        return;
      }
      setDashboardTab(pendingPrompt ? 'ai' : 'overview');
      scrollToSection('dashboard-section', 'dashboard');
      return;
    }
    scrollToSection(
      tab.id === 'home'
        ? 'home-section'
        : tab.id === 'cravings'
          ? 'cravings-section'
          : tab.id === 'how-it-works'
            ? 'how-it-works-section'
            : 'dashboard-section',
      tab.id
    );
  };

  return (
    <div className="min-h-screen w-full overflow-x-clip bg-[#0A0A0D] text-[#FAFAF9] selection:bg-[#FF6B1A] selection:text-white">
      <SparkleField />

      {/* Sticky Zomato/Swiggy-Style Header */}
      <header className="sticky top-0 z-50 border-b border-white/10 bg-[#0A0A0D]/90 backdrop-blur-xl">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-3 px-4 py-3 sm:px-6">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => scrollToSection('home-section', 'home')}
              className="flex items-center gap-2.5 text-left"
            >
              <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br from-[#FF6B1A] to-[#EA580C] shadow-lg shadow-[#FF6B1A]/30">
                <Compass className="h-5 w-5 text-white" />
              </span>
              <span className="text-base font-bold tracking-tight text-white">FoodPilot AI</span>
            </button>

            {/* City Selector */}
            <label className="flex items-center gap-1.5 rounded-full border border-white/15 bg-white/5 px-3 py-1.5 text-xs text-stone-200">
              <MapPin className="h-3.5 w-3.5 text-[#FF6B1A]" />
              <select
                aria-label="Select delivery city"
                value={city}
                onChange={(e) => setCity(normalizeCity(e.target.value))}
                className="bg-transparent font-medium text-white outline-none"
              >
                {CITIES.map((c) => (
                  <option key={c} value={c} className="bg-[#14100E] text-white">
                    {c}
                  </option>
                ))}
              </select>
            </label>
          </div>

          {/* Section Nav */}
          <nav aria-label="Primary navigation" className="hidden items-center gap-1 md:flex">
            {NAV_TABS.map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => handleNavTab(tab)}
                className={`rounded-full px-3.5 py-1.5 text-xs font-medium transition ${
                  activeNav === tab.id
                    ? 'bg-[#FF6B1A] text-white'
                    : 'text-stone-300 hover:bg-white/10 hover:text-white'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </nav>

          {/* Search + Cart + Auth */}
          <div className="flex items-center gap-2">
            <div className="hidden items-center gap-2 rounded-full border border-white/15 bg-white/5 px-3 py-1.5 sm:flex">
              <Search className="h-3.5 w-3.5 text-stone-400" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search biryani, dosa, thali..."
                className="w-40 bg-transparent text-xs text-white placeholder-stone-400 outline-none focus:w-52 transition-all"
              />
            </div>

            <button
              type="button"
              onClick={() => setCartOpen(true)}
              className="relative flex items-center gap-1.5 rounded-full border border-white/15 bg-white/10 px-3.5 py-1.5 text-xs font-semibold text-white transition hover:border-[#FF6B1A]"
            >
              <ShoppingBag className="h-3.5 w-3.5 text-[#FF6B1A]" />
              <span>Cart</span>
              <span className="rounded-full bg-[#FF6B1A] px-1.5 py-0.5 text-[10px] font-bold text-white">
                {cartCount}
              </span>
            </button>

            {user ? (
              <button
                type="button"
                onClick={handleSignOut}
                className="flex items-center gap-1.5 rounded-full border border-emerald-400/35 bg-emerald-500/15 px-3 py-1.5 text-xs font-semibold text-emerald-200 hover:bg-emerald-500/25"
              >
                <LogOut className="h-3.5 w-3.5" />
                <span className="max-w-[110px] truncate">{user.name}</span>
              </button>
            ) : (
              <button
                type="button"
                onClick={() => {
                  setAuthError('');
                  setAuthModalOpen(true);
                }}
                className="flex items-center gap-1.5 rounded-full bg-gradient-to-r from-[#FF6B1A] to-[#EA580C] px-4 py-1.5 text-xs font-semibold text-white shadow-lg shadow-[#FF6B1A]/30 hover:brightness-110"
              >
                <LogIn className="h-3.5 w-3.5" />
                <span>Sign In</span>
              </button>
            )}
          </div>
        </div>
      </header>

      <main data-view={activeView} className="relative z-10">
        {/* ==================== HOME HERO ==================== */}
        <section
          id="home-section"
          className="relative overflow-hidden border-b border-white/10"
        >
          <img
            src={HERO_FOOD_IMAGE}
            alt="Indian paneer tikka, biryani, naan and chutneys"
            className="absolute inset-0 h-full w-full object-cover object-center"
          />
          <div
            aria-hidden="true"
            className="absolute inset-0"
            style={{
              background:
                'linear-gradient(90deg, rgba(10,10,13,0.94) 0%, rgba(10,10,13,0.78) 55%, rgba(10,10,13,0.45) 100%)',
            }}
          />

          <div className="relative mx-auto max-w-7xl px-4 py-16 sm:px-6 lg:py-24">
            <div className="grid grid-cols-1 items-center gap-10 lg:grid-cols-12">
              <div className="space-y-5 lg:col-span-7">
                <div className="inline-flex items-center gap-2 rounded-full border border-[#FF6B1A]/40 bg-[#1B130F]/85 px-3.5 py-1 text-xs font-semibold text-[#FDBA74]">
                  <Flame className="h-3.5 w-3.5 text-[#FF6B1A]" />
                  <span>Delivering in {city} • Curated Indian Kitchens</span>
                </div>

                <h1 className="text-4xl font-bold leading-[1.05] tracking-tight text-white sm:text-6xl">
                  Craving hot Indian food?{' '}
                  <span className="bg-gradient-to-r from-[#FF6B1A] to-[#FDBA74] bg-clip-text text-transparent">
                    Order in one prompt.
                  </span>
                </h1>

                <p className="text-base text-stone-200 sm:text-lg">
                  Discover neighborhood kitchens, filter dishes in seconds, or let FoodPilot AI
                  assemble your meal with a clear preview before you confirm.
                </p>

                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    handleAiAction(searchQuery);
                  }}
                  className="flex flex-col gap-2 rounded-2xl border border-white/15 bg-[#14100E]/90 p-2 backdrop-blur-xl sm:flex-row"
                >
                  <div className="flex flex-1 items-center gap-2.5 px-3 py-2">
                    <Sparkles className="h-4 w-4 text-[#FF6B1A]" />
                    <input
                      type="text"
                      value={searchQuery}
                      onChange={(e) => setSearchQuery(e.target.value)}
                      placeholder="Try: Smoked Paneer Tikka Bowl under ₹250"
                      className="w-full bg-transparent text-sm text-white placeholder-stone-400 outline-none"
                    />
                  </div>
                  <button
                    type="submit"
                    className="inline-flex items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-[#FF6B1A] to-[#EA580C] px-5 py-2.5 text-sm font-semibold text-white hover:brightness-110"
                  >
                    <span>Ask FoodPilot</span>
                    <ArrowRight className="h-4 w-4" />
                  </button>
                </form>

                <div className="flex flex-wrap gap-2">
                  {[
                    '₹250 Veg Thali',
                    'Under 25-Min Biryani',
                    'High-Protein Bowl',
                    'Masala Dosa Combo',
                  ].map((chip) => (
                    <button
                      key={chip}
                      type="button"
                      onClick={() => handleAiAction(chip)}
                      className="rounded-full border border-white/15 bg-black/55 px-3.5 py-1.5 text-xs font-medium text-stone-200 transition hover:border-[#FF6B1A] hover:bg-[#FF6B1A]/20"
                    >
                      {chip}
                    </button>
                  ))}
                </div>
              </div>

              {/* Editorial Indian Feast Card with 2 Non-Overlapping Corner Pills */}
              <div className="lg:col-span-5">
                <Tilt3DCard maxTilt={6} className="relative">
                  <div className="relative h-[400px] w-full overflow-hidden rounded-3xl border border-white/15 bg-[#14100E] shadow-2xl shadow-black/60 sm:h-[460px]">
                    <img
                      src={HERO_FEAST_SHOWCASE_IMAGE}
                      alt="Paneer tikka masala bowl with aromatic Indian spices and herbs"
                      className="h-full w-full object-cover object-center"
                    />
                    <div
                      aria-hidden="true"
                      className="pointer-events-none absolute inset-0 bg-gradient-to-t from-[#0A0A0D]/80 via-transparent to-[#0A0A0D]/30"
                    />
                    <span className="absolute right-4 top-4 inline-flex items-center gap-1.5 rounded-full bg-emerald-500 px-3.5 py-1.5 text-xs font-semibold text-white shadow-lg">
                      <ShieldCheck className="h-3.5 w-3.5" />
                      Allergen Locked
                    </span>
                    <span className="absolute bottom-4 left-4 inline-flex items-center gap-1.5 rounded-full border border-white/15 bg-[#0A0A0D]/90 px-3.5 py-1.5 text-xs font-semibold text-stone-100 shadow-lg backdrop-blur-md">
                      <Clock className="h-3.5 w-3.5 text-[#FF6B1A]" />
                      Server ETA
                    </span>
                  </div>
                </Tilt3DCard>
              </div>
            </div>
          </div>
        </section>

        {/* ==================== CRAVINGS & KITCHEN DISCOVERY ==================== */}
        <section className="border-b border-white/10 bg-[#0E0E13] px-4 py-6 sm:px-6">
          <div className="mx-auto max-w-7xl space-y-4">
            <div className="flex items-center gap-2 overflow-x-auto pb-1">
              {CUISINE_CATEGORIES.map((cat) => (
                <button
                  key={cat}
                  type="button"
                  onClick={() => setSelectedCuisine(cat)}
                  className={`whitespace-nowrap rounded-full border px-4 py-2 text-xs font-semibold transition ${
                    selectedCuisine === cat
                      ? 'border-[#FF6B1A] bg-[#FF6B1A] text-white'
                      : 'border-white/10 bg-white/5 text-stone-300 hover:border-white/25'
                  }`}
                >
                  {cat}
                </button>
              ))}
            </div>

            <div className="flex flex-wrap items-center gap-2">
              {[
                { key: 'pureVeg', label: 'Pure Veg' },
                { key: 'under250', label: 'Under ₹250' },
                { key: 'fastEta', label: 'Fast ETA (≤20m)' },
                { key: 'highProtein', label: 'High Protein (25g+)' },
                { key: 'peanutFree', label: 'Nut-Safe Pick' },
              ].map((f) => {
                const active = quickFilters[f.key];
                return (
                  <button
                    key={f.key}
                    type="button"
                    onClick={() => setQuickFilters((prev) => ({ ...prev, [f.key]: !prev[f.key] }))}
                    className={`rounded-lg border px-3 py-1.5 text-xs font-medium transition ${
                      active
                        ? 'border-emerald-400/60 bg-emerald-500/15 text-emerald-200'
                        : 'border-white/10 bg-[#14100E] text-stone-300 hover:border-white/25'
                    }`}
                  >
                    {f.label}
                  </button>
                );
              })}
            </div>
          </div>
        </section>

        <section
          id="cravings-section"
          className="mx-auto max-w-7xl px-4 py-14 sm:px-6"
        >
          <div className="mb-8 flex flex-wrap items-end justify-between gap-4">
            <div>
              <p className="text-xs font-semibold uppercase tracking-widest text-[#FF6B1A]">
                Popular Near {city}
              </p>
              <h2 className="mt-1 text-2xl font-bold text-white sm:text-4xl">
                Curated Cravings ({filteredDishes.length})
              </h2>
            </div>
            {orderBanner && (
              <div className="rounded-xl border border-emerald-400/35 bg-emerald-500/15 px-4 py-2 text-xs font-medium text-emerald-200">
                {orderBanner}
              </div>
            )}
          </div>

          <div className="mb-8 rounded-3xl border border-white/10 bg-[#14100E] p-4">
            <div className="mb-3 flex items-center justify-between">
              <p className="text-xs font-semibold uppercase tracking-widest text-[#FF6B1A]">Live Kitchens</p>
              <span className="text-xs text-stone-400">
                {liveRestaurantsLoading ? 'Loading…' : `${liveRestaurants.length} restaurants`}
              </span>
            </div>
            <div className="flex gap-4 overflow-x-auto pb-1">
              {liveRestaurants.map((r) => (
                <div key={r.id} className="w-64 shrink-0 rounded-2xl border border-white/10 bg-black/30 p-4">
                  <div className="flex h-20 items-center justify-center rounded-xl bg-gradient-to-br from-[#FF6B1A]/30 to-[#FDBA74]/20 text-2xl font-bold text-[#FDBA74]">
                    {(r.cuisine || r.name || 'F').slice(0, 1)}
                  </div>
                  <h3 className="mt-3 truncate text-sm font-bold text-white">{r.name}</h3>
                  <p className="mt-1 truncate text-xs text-stone-400">
                    {r.cuisine} • {r.city} • ★ {Number(r.rating || 0).toFixed(1)}
                  </p>
                  <button
                    type="button"
                    onClick={() => handleAiAction(`Show menu for ${r.name}`)}
                    className="mt-3 w-full rounded-xl bg-white/10 py-2 text-xs font-semibold text-white transition hover:bg-[#FF6B1A]"
                  >
                    View Menu
                  </button>
                </div>
              ))}
              {!liveRestaurantsLoading && liveRestaurants.length === 0 && (
                <p className="text-sm text-stone-400">No live restaurants found.</p>
              )}
            </div>
          </div>

          <div className="grid grid-cols-1 gap-6 md:grid-cols-2 lg:grid-cols-3">
            {filteredDishes.map((dish) => {
              const rest = db.restaurants.find((r) => r.id === dish.restaurantId);
              const cartItem = cart.find((c) => c.dishId === dish.id);

              return (
                <Tilt3DCard
                  key={dish.id}
                  className="group overflow-hidden rounded-3xl border border-white/10 bg-[#14100E] shadow-xl transition hover:border-[#FF6B1A]/50"
                >
                  <div className="relative h-48 w-full overflow-hidden">
                    <img
                      src={dish.image}
                      alt={dish.title}
                      className="h-full w-full object-cover transition duration-500 group-hover:scale-105"
                    />
                    <div className="absolute inset-0 bg-gradient-to-t from-[#14100E] via-transparent to-transparent" />
                    <span className="absolute left-3 top-3 inline-flex items-center gap-1 rounded-full bg-black/75 px-2.5 py-1 text-xs font-semibold text-amber-300 backdrop-blur-md">
                      <Star className="h-3.5 w-3.5 fill-amber-400 text-amber-400" />
                      {rest?.rating || 4.6}
                    </span>
                    <span className="absolute bottom-3 left-3 rounded-full bg-black/75 px-2.5 py-1 text-[11px] font-medium text-stone-200 backdrop-blur-md">
                      {dish.etaMins} mins • {dish.proteinGrams}g protein
                    </span>
                  </div>

                  <div className="space-y-4 p-5">
                    <div className="flex items-start justify-between gap-3">
                      <div>
                        <div className="flex items-center gap-2">
                          <span
                            className={`inline-block h-3 w-3 rounded-sm border ${
                              dish.isVeg
                                ? 'border-emerald-400 bg-emerald-500/20'
                                : 'border-rose-400 bg-rose-500/20'
                            }`}
                            title={dish.isVeg ? 'Pure Veg' : 'Non-Veg'}
                          />
                          <h3 className="text-base font-bold text-white">{dish.title}</h3>
                        </div>
                        <p className="mt-0.5 text-xs text-stone-400">
                          {rest?.name} • {dish.category}
                        </p>
                      </div>
                      <span className="text-base font-bold text-[#FDBA74]">₹{dish.price}</span>
                    </div>

                    <div className="flex items-center justify-between gap-2 pt-1">
                      <button
                        type="button"
                        onClick={() => handleAiAction(dish.prompt)}
                        className="inline-flex items-center gap-1.5 rounded-xl border border-white/15 bg-white/5 px-3 py-2 text-xs font-semibold text-stone-200 transition hover:border-[#FF6B1A] hover:text-white"
                      >
                        <Sparkles className="h-3.5 w-3.5 text-[#FF6B1A]" />
                        <span>Ask AI</span>
                      </button>

                      {cartItem ? (
                        <div className="flex items-center gap-2 rounded-xl bg-[#FF6B1A] px-2.5 py-1.5 text-xs font-bold text-white">
                          <button
                            type="button"
                            aria-label="Decrease quantity"
                            onClick={() => updateCartQty(dish, -1)}
                            className="rounded p-0.5 hover:bg-black/20"
                          >
                            <Minus className="h-3.5 w-3.5" />
                          </button>
                          <span>{cartItem.qty}</span>
                          <button
                            type="button"
                            aria-label="Increase quantity"
                            onClick={() => updateCartQty(dish, 1)}
                            className="rounded p-0.5 hover:bg-black/20"
                          >
                            <Plus className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      ) : (
                        <button
                          type="button"
                          onClick={() => handleAddDish(dish)}
                          className="inline-flex items-center gap-1 rounded-xl bg-white/10 px-4 py-2 text-xs font-semibold text-white transition hover:bg-[#FF6B1A]"
                        >
                          <Plus className="h-3.5 w-3.5" />
                          <span>Add to Cart</span>
                        </button>
                      )}
                    </div>
                  </div>
                </Tilt3DCard>
              );
            })}
          </div>
        </section>

        {/* ==================== HOW IT WORKS ==================== */}
        <section
          id="how-it-works-section"
          className="border-t border-white/10 bg-[#0E0E13] px-4 py-14 sm:px-6"
        >
          <div className="mx-auto max-w-7xl">
            <div className="mb-8">
              <p className="text-xs font-semibold uppercase tracking-widest text-[#FF6B1A]">
                Simple Flow
              </p>
              <h2 className="mt-1 text-2xl font-bold text-white sm:text-4xl">
                How It Works
              </h2>
            </div>

            <div className="grid grid-cols-1 gap-6 md:grid-cols-3">
              {[
                {
                  step: '01',
                  title: 'Tell Your Craving',
                  desc: 'Pick a dish, tap a quick chip, or describe your budget and spice mood.',
                },
                {
                  step: '02',
                  title: 'Smart Menu Match',
                  desc: 'Matches live kitchens, prep times, and portion sizes across your city.',
                },
                {
                  step: '03',
                  title: 'Confirmed Order',
                  desc: 'Review the itemized cart preview and confirm in one clear step.',
                },
              ].map((item) => (
                <Tilt3DCard
                  key={item.step}
                  className="rounded-3xl border border-white/10 bg-[#14100E] p-6"
                >
                  <span className="text-xs font-bold tracking-widest text-[#FF6B1A]">
                    STEP {item.step}
                  </span>
                  <h3 className="mt-3 text-xl font-bold text-white">{item.title}</h3>
                  <p className="mt-2 text-sm text-stone-300">{item.desc}</p>
                </Tilt3DCard>
              ))}
            </div>
          </div>
        </section>

        {/* ==================== DASHBOARD ==================== */}
        <section id="dashboard-section" className="border-t border-white/10 px-4 py-14 sm:px-6">
          <div className="mx-auto max-w-7xl">
            <div className="flex flex-wrap items-end justify-between gap-4">
              <div>
                <p className="text-xs font-semibold uppercase tracking-widest text-[#FF6B1A]">Dashboard</p>
                <h2 className="mt-1 text-2xl font-bold text-white sm:text-4xl">Your FoodPilot Dashboard</h2>
                <p className="mt-1 text-sm text-stone-400">
                  {user ? `Signed in as ${user.email} • ${city}` : 'Sign in to unlock your dashboard'}
                </p>
              </div>
              <div className="flex rounded-xl border border-white/15 bg-white/5 p-1 text-xs font-semibold">
                <button
                  type="button"
                  onClick={() => setDashboardTab('overview')}
                  className={`rounded-lg px-4 py-2 ${dashboardTab === 'overview' ? 'bg-[#FF6B1A] text-white' : 'text-stone-300'}`}
                >
                  Overview
                </button>
                <button
                  type="button"
                  onClick={() => setDashboardTab('ai')}
                  className={`rounded-lg px-4 py-2 ${dashboardTab === 'ai' ? 'bg-[#FF6B1A] text-white' : 'text-stone-300'}`}
                >
                  AI Workspace
                </button>
              </div>
            </div>

            {dashboardTab === 'ai' ? (
              <div className="mt-8 rounded-3xl border border-white/15 bg-[#14100E] p-6 sm:p-8">
                <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/10 pb-4">
                  <div className="flex items-center gap-2.5">
                    <UtensilsCrossed className="h-5 w-5 text-[#FF6B1A]" />
                    <div>
                      <h3 className="text-xl font-bold text-white">AI Workspace</h3>
                      <p className="text-xs text-stone-400">
                        {user ? 'Ask, curate, preview and confirm.' : 'Sign in to run prompts.'}
                      </p>
                    </div>
                  </div>
                  {pendingPrompt && (
                    <span className="rounded-full border border-[#FF6B1A]/40 bg-[#FF6B1A]/15 px-3 py-1 text-xs text-[#FDBA74]">
                      {pendingPrompt}
                    </span>
                  )}
                </div>
                <div className="my-5 max-h-80 space-y-3 overflow-y-auto">
                  {conciergeMessages.map((msg) => (
                    <div
                      key={msg.id}
                      className={`rounded-2xl px-4 py-3 text-sm ${
                        msg.role === 'user'
                          ? 'ml-auto max-w-md bg-[#FF6B1A] text-white'
                          : 'mr-auto max-w-2xl border border-white/10 bg-white/5 text-stone-200'
                      }`}
                    >
                      {msg.text}
                    </div>
                  ))}
                </div>
                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    if (!conciergeInput.trim()) return;
                    handleAiAction(conciergeInput.trim());
                    setConciergeInput('');
                  }}
                  className="flex gap-2"
                >
                  <input
                    type="text"
                    value={conciergeInput}
                    onChange={(e) => setConciergeInput(e.target.value)}
                    placeholder="Ask for pure veg thali, dosa under ₹200, or biryani..."
                    className="flex-1 rounded-xl border border-white/15 bg-black/40 px-4 py-2.5 text-sm text-white outline-none focus:border-[#FF6B1A]"
                  />
                  <button
                    type="submit"
                    className="inline-flex items-center gap-1.5 rounded-xl bg-[#FF6B1A] px-5 py-2.5 text-sm font-semibold text-white hover:brightness-110"
                  >
                    <Send className="h-4 w-4" />
                    <span>Send</span>
                  </button>
                </form>
              </div>
            ) : (
              <div className="mt-8 space-y-6">
                <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
                  {[
                    { label: 'Active Cart', value: cartCount, icon: ShoppingBag },
                    { label: 'Cart Value', value: `₹${cart.reduce((s, i) => s + i.price * i.qty, 0)}`, icon: Receipt },
                    { label: 'Orders', value: userOrders.length, icon: ShieldCheck },
                    { label: 'Budget Cap', value: `₹${profile?.budgetCap ?? 350}`, icon: Clock },
                  ].map((kpi) => (
                    <div key={kpi.label} className="rounded-3xl border border-white/10 bg-[#14100E] p-5">
                      <kpi.icon className="h-5 w-5 text-[#FF6B1A]" />
                      <p className="mt-3 text-2xl font-bold text-white">{kpi.value}</p>
                      <p className="text-xs text-stone-400">{kpi.label}</p>
                    </div>
                  ))}
                </div>

                <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
                  <div className="space-y-6 lg:col-span-7">
                    <div className="rounded-3xl border border-white/15 bg-[#14100E] p-6">
                      <h3 className="text-lg font-bold text-white">Active Cart</h3>
                      <div className="mt-4 space-y-3">
                        {cart.length === 0 ? (
                          <p className="text-sm text-stone-400">Your cart is empty.</p>
                        ) : (
                          cart.map((item) => (
                            <div key={item.dishId} className="flex items-center justify-between rounded-2xl border border-white/10 bg-white/5 p-3.5">
                              <div>
                                <p className="text-sm font-semibold text-white">{item.title}</p>
                                <p className="text-xs text-stone-400">₹{item.price} each</p>
                              </div>
                              <div className="flex items-center gap-2">
                                <button type="button" onClick={() => updateCartQty({ id: item.dishId, title: item.title, price: item.price }, -1)} className="rounded-lg bg-white/10 p-1 text-white hover:bg-white/20"><Minus className="h-3.5 w-3.5" /></button>
                                <span className="text-xs font-bold">{item.qty}</span>
                                <button type="button" onClick={() => updateCartQty({ id: item.dishId, title: item.title, price: item.price }, 1)} className="rounded-lg bg-white/10 p-1 text-white hover:bg-white/20"><Plus className="h-3.5 w-3.5" /></button>
                              </div>
                            </div>
                          ))
                        )}
                      </div>
                      <button
                        type="button"
                        disabled={cart.length === 0}
                        onClick={handleOpenPreviewOrder}
                        className="mt-4 flex w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-[#FF6B1A] to-[#EA580C] py-3 text-sm font-semibold text-white disabled:opacity-50"
                      >
                        <Eye className="h-4 w-4" />
                        <span>Preview Order</span>
                      </button>
                      {orderBanner && <p className="mt-3 rounded-xl bg-emerald-500/15 px-3 py-2 text-xs text-emerald-300">{orderBanner}</p>}
                    </div>

                    <form onSubmit={handleSaveProfile} className="space-y-4 rounded-3xl border border-white/15 bg-[#14100E] p-6">
                      <div className="flex items-center gap-2">
                        <Receipt className="h-5 w-5 text-[#FF6B1A]" />
                        <h3 className="text-lg font-bold text-white">Delivery Preferences</h3>
                      </div>
                      <div className="grid grid-cols-2 gap-3">
                        <div>
                          <label className="block text-xs text-stone-300">City</label>
                          <select value={city} onChange={(e) => setCity(normalizeCity(e.target.value))} className="mt-1 w-full rounded-xl border border-white/15 bg-black/40 px-3 py-2 text-sm text-white outline-none">
                            {CITIES.map((c) => <option key={c} value={c} className="bg-[#14100E]">{c}</option>)}
                          </select>
                        </div>
                        <div>
                          <label className="block text-xs text-stone-300">Meal Style</label>
                          <select value={dietaryDraft} onChange={(e) => setDietaryDraft(e.target.value)} className="mt-1 w-full rounded-xl border border-white/15 bg-black/40 px-3 py-2 text-sm text-white outline-none">
                            <option value="veg" className="bg-[#14100E]">Pure Veg</option>
                            <option value="any" className="bg-[#14100E]">All Kitchens</option>
                          </select>
                        </div>
                      </div>
                      {profileNotice && <p className="rounded-xl bg-emerald-500/15 px-3 py-2 text-xs text-emerald-300">{profileNotice}</p>}
                      <button type="submit" className="w-full rounded-xl bg-white/10 py-2.5 text-sm font-semibold text-white transition hover:bg-[#FF6B1A]">Update Preferences</button>
                    </form>
                  </div>

                  <div className="rounded-3xl border border-white/15 bg-[#14100E] p-6 lg:col-span-5">
                    <h3 className="text-base font-bold text-white">Recent Orders ({userOrders.length})</h3>
                    <div className="mt-3 space-y-2.5">
                      {userOrders.map((ord) => (
                        <div key={ord.id} className="flex items-center justify-between rounded-xl border border-white/10 bg-black/35 px-3.5 py-2.5 text-xs">
                          <div>
                            <p className="font-semibold text-white">{ord.items.map((i) => `${i.title} ×${i.qty}`).join(', ')}</p>
                            <p className="text-stone-400">{ord.city}</p>
                          </div>
                          <span className="font-bold text-emerald-300">₹{ord.total}</span>
                        </div>
                      ))}
                    </div>
                  </div>
                </div>
              </div>
            )}
          </div>
        </section>
      </main>

      {/* ==================== SLIDE-OVER CART DRAWER ==================== */}
      {cartOpen && (
        <div
          role="dialog"
          aria-modal="true"
          onClick={() => setCartOpen(false)}
          className="fixed inset-0 z-50 flex justify-end bg-black/75 backdrop-blur-sm"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="flex h-full w-full max-w-md flex-col justify-between border-l border-white/15 bg-[#14100E] p-6"
          >
            <div>
              <div className="flex items-center justify-between border-b border-white/10 pb-4">
                <h3 className="text-lg font-bold text-white">Your Cart ({cartCount})</h3>
                <button
                  type="button"
                  onClick={() => setCartOpen(false)}
                  className="rounded-lg p-1.5 text-stone-400 hover:bg-white/10 hover:text-white"
                >
                  <X className="h-5 w-5" />
                </button>
              </div>

              <div className="mt-4 space-y-3">
                {cart.length === 0 ? (
                  <p className="text-sm text-stone-400">Your cart is empty. Add a dish to start.</p>
                ) : (
                  cart.map((item) => (
                    <div
                      key={item.dishId}
                      className="flex items-center justify-between rounded-2xl border border-white/10 bg-white/5 p-3.5"
                    >
                      <div>
                        <p className="text-sm font-semibold text-white">{item.title}</p>
                        <p className="text-xs text-stone-400">₹{item.price} each</p>
                      </div>
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() =>
                            updateCartQty({ id: item.dishId, title: item.title, price: item.price }, -1)
                          }
                          className="rounded-lg bg-white/10 p-1 text-white hover:bg-white/20"
                        >
                          <Minus className="h-3.5 w-3.5" />
                        </button>
                        <span className="text-xs font-bold">{item.qty}</span>
                        <button
                          type="button"
                          onClick={() =>
                            updateCartQty({ id: item.dishId, title: item.title, price: item.price }, 1)
                          }
                          className="rounded-lg bg-white/10 p-1 text-white hover:bg-white/20"
                        >
                          <Plus className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </div>
                  ))
                )}
              </div>
            </div>

            <div className="space-y-3 border-t border-white/10 pt-4">
              <div className="flex items-center justify-between text-sm">
                <span className="text-stone-300">Subtotal</span>
                <span className="font-bold text-white">
                  ₹{cart.reduce((s, i) => s + i.price * i.qty, 0)}
                </span>
              </div>
              <button
                type="button"
                disabled={cart.length === 0}
                onClick={handleOpenPreviewOrder}
                className="flex w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-[#FF6B1A] to-[#EA580C] py-3 text-sm font-semibold text-white disabled:opacity-50"
              >
                <Eye className="h-4 w-4" />
                <span>Preview Order (Step 1/2)</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ==================== AUTH GATE MODAL ==================== */}
      {authModalOpen && (
        <div
          role="dialog"
          aria-modal="true"
          onClick={() => setAuthModalOpen(false)}
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-md"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-md rounded-3xl border border-white/15 bg-[#15110F] p-6 shadow-2xl"
          >
            <div className="flex items-center justify-between">
              <h3 className="text-xl font-bold text-white">
                {authTab === 'login' ? 'Sign In to FoodPilot AI' : 'Register Account'}
              </h3>
              <button
                type="button"
                onClick={() => setAuthModalOpen(false)}
                className="rounded-lg p-1.5 text-stone-400 hover:bg-white/10 hover:text-white"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            {pendingPrompt && (
              <p className="mt-3 rounded-xl border border-[#FF6B1A]/35 bg-[#FF6B1A]/10 px-3.5 py-2 text-xs text-[#FDBA74]">
                Pending prompt: &ldquo;{pendingPrompt}&rdquo;
              </p>
            )}

            <div className="mt-4 grid grid-cols-2 rounded-xl bg-white/5 p-1 text-xs font-semibold">
              <button
                type="button"
                onClick={() => setAuthTab('login')}
                className={`rounded-lg py-2 ${
                  authTab === 'login' ? 'bg-[#FF6B1A] text-white' : 'text-stone-300'
                }`}
              >
                Sign In
              </button>
              <button
                type="button"
                onClick={() => setAuthTab('register')}
                className={`rounded-lg py-2 ${
                  authTab === 'register' ? 'bg-[#FF6B1A] text-white' : 'text-stone-300'
                }`}
              >
                Register
              </button>
            </div>

            <form onSubmit={handleAuthSubmit} className="mt-4 space-y-3">
              {authTab === 'register' && (
                <div>
                  <label className="block text-xs text-stone-300">Full Name</label>
                  <input
                    type="text"
                    required
                    value={authName}
                    onChange={(e) => setAuthName(e.target.value)}
                    placeholder="Riya Verma"
                    className="mt-1 w-full rounded-xl border border-white/15 bg-black/40 px-3.5 py-2.5 text-sm text-white outline-none focus:border-[#FF6B1A]"
                  />
                </div>
              )}
              <div>
                <label className="block text-xs text-stone-300">Email</label>
                <input
                  type="email"
                  required
                  value={authEmail}
                  onChange={(e) => setAuthEmail(e.target.value)}
                  className="mt-1 w-full rounded-xl border border-white/15 bg-black/40 px-3.5 py-2.5 text-sm text-white outline-none focus:border-[#FF6B1A]"
                />
              </div>
              <div>
                <label className="block text-xs text-stone-300">Password</label>
                <input
                  type="password"
                  required
                  value={authPassword}
                  onChange={(e) => setAuthPassword(e.target.value)}
                  className="mt-1 w-full rounded-xl border border-white/15 bg-black/40 px-3.5 py-2.5 text-sm text-white outline-none focus:border-[#FF6B1A]"
                />
              </div>

              {authError && <p className="text-xs text-rose-400">{authError}</p>}

              <button
                type="submit"
                disabled={authLoading}
                className="w-full rounded-xl bg-gradient-to-r from-[#FF6B1A] to-[#EA580C] py-3 text-sm font-semibold text-white"
              >
                {authLoading ? 'Please wait...' : authTab === 'login' ? 'Sign In & Continue' : 'Create Account'}
              </button>
            </form>
          </div>
        </div>
      )}

      {/* ==================== TWO-STEP ORDER CONFIRMATION MODAL ==================== */}
      {confirmModalOpen && previewData && (
        <div
          role="dialog"
          aria-modal="true"
          onClick={() => setConfirmModalOpen(false)}
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-md"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-md rounded-3xl border border-emerald-400/35 bg-[#15110F] p-6 shadow-2xl"
          >
            <div className="flex items-center justify-between">
              <span className="inline-flex items-center gap-2 text-sm font-bold text-emerald-300">
                <Lock className="h-4 w-4" /> Step 2/2: Confirm Order
              </span>
              <button
                type="button"
                onClick={() => setConfirmModalOpen(false)}
                className="rounded-lg p-1.5 text-stone-400 hover:bg-white/10 hover:text-white"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="mt-4 space-y-2 rounded-2xl border border-white/10 bg-black/35 p-4 text-sm">
              <div className="flex justify-between text-stone-300">
                <span>City</span>
                <span className="text-white">{previewData.city}</span>
              </div>
              <div className="flex justify-between text-stone-300">
                <span>Subtotal</span>
                <span className="text-white">₹{previewData.subtotal}</span>
              </div>
              <div className="flex justify-between text-stone-300">
                <span>Delivery Fee</span>
                <span className="text-white">₹{previewData.deliveryFee}</span>
              </div>
              <div className="flex justify-between border-t border-white/10 pt-2 font-bold text-white">
                <span>Total</span>
                <span className="text-emerald-300">₹{previewData.total}</span>
              </div>
              <p className="pt-1 text-xs text-stone-400">
                Budget cap: ₹{previewData.budgetCap} •{' '}
                {previewData.withinBudget ? 'Within budget' : 'Exceeds budget cap'}
              </p>
            </div>

            <div className="mt-5 flex gap-2.5">
              <button
                type="button"
                onClick={() => setConfirmModalOpen(false)}
                className="flex-1 rounded-xl border border-white/15 bg-white/5 py-2.5 text-sm font-semibold text-stone-200"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleConfirmOrder}
                className="flex-1 rounded-xl bg-emerald-500 py-2.5 text-sm font-semibold text-white hover:bg-emerald-600"
              >
                Confirm Order
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

