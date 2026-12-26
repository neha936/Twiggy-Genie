export const categories = [
  { id: 'all', name: 'All', img: 'https://images.unsplash.com/photo-1504674900247-0877df9cc836?auto=format&fit=crop&w=200&q=80' },
  { id: 'Biryani', name: 'Biryani', img: 'https://images.unsplash.com/photo-1563379091339-03b21ab4a4f8?auto=format&fit=crop&w=200&q=80' },
  { id: 'Pizza', name: 'Pizza', img: 'https://images.unsplash.com/photo-1513104890138-7c749659a591?auto=format&fit=crop&w=200&q=80' },
  { id: 'North Indian', name: 'North Indian', img: 'https://images.unsplash.com/photo-1567188040759-fb8a883dc6d8?auto=format&fit=crop&w=200&q=80' },
  { id: 'Burgers', name: 'Burgers', img: 'https://images.unsplash.com/photo-1568901346375-23c9450c58cd?auto=format&fit=crop&w=200&q=80' },
  { id: 'South Indian', name: 'South Indian', img: 'https://images.unsplash.com/photo-1668236543090-82eba5ee5976?auto=format&fit=crop&w=200&q=80' },
  { id: 'Chinese', name: 'Chinese', img: 'https://images.unsplash.com/photo-1625220194771-7ebdea0b70b9?auto=format&fit=crop&w=200&q=80' },
  { id: 'Healthy Bowls', name: 'Healthy Bowls', img: 'https://images.unsplash.com/photo-1546069901-ba9599a7e63c?auto=format&fit=crop&w=200&q=80' },
  { id: 'Desserts', name: 'Desserts', img: 'https://images.unsplash.com/photo-1551024601-bec78aea704b?auto=format&fit=crop&w=200&q=80' },
  { id: 'Thali', name: 'Thali', img: 'https://images.unsplash.com/photo-1610057099443-fde8c4d50f91?auto=format&fit=crop&w=200&q=80' },
]

export const dishes = [
  { id: 1, name: 'Hyderabadi Royal Dum Biryani', restaurant: 'Biryani Blues AI Kitchen', category: 'Biryani', price: 249, costForTwo: 450, rating: 4.6, time: 24, isVeg: false, discount: '50% OFF up to ₹100', aiMatch: 98, cuisines: 'Biryani, Mughlai, Spicy', img: 'https://images.unsplash.com/photo-1563379091339-03b21ab4a4f8?auto=format&fit=crop&w=700&q=80' },
  { id: 2, name: 'Farmhouse Cheese Burst Pizza', restaurant: 'Oven Story Express', category: 'Pizza', price: 289, costForTwo: 500, rating: 4.4, time: 26, isVeg: true, discount: '60% OFF up to ₹120', aiMatch: 95, cuisines: 'Pizza, Italian, Cheesy', img: 'https://images.unsplash.com/photo-1513104890138-7c749659a591?auto=format&fit=crop&w=700&q=80' },
  { id: 3, name: 'Smoky Paneer Tikka Masala Bowl', restaurant: 'Punjab Grill Express', category: 'North Indian', price: 229, costForTwo: 400, rating: 4.5, time: 21, isVeg: true, discount: '40% OFF up to ₹80', aiMatch: 97, cuisines: 'North Indian, Spicy, Paneer', img: 'https://images.unsplash.com/photo-1567188040759-fb8a883dc6d8?auto=format&fit=crop&w=700&q=80' },
  { id: 4, name: 'High-Protein Quinoa & Grill Bowl', restaurant: 'EatFit Pilot Bowls', category: 'Healthy Bowls', price: 279, costForTwo: 520, rating: 4.7, time: 19, isVeg: true, discount: 'Flat ₹120 OFF', aiMatch: 99, cuisines: 'Healthy, Protein, Salad', img: 'https://images.unsplash.com/photo-1546069901-ba9599a7e63c?auto=format&fit=crop&w=700&q=80' },
  { id: 5, name: 'Crispy Double Cheese Burger Meal', restaurant: 'Burger Singh Craft', category: 'Burgers', price: 199, costForTwo: 350, rating: 4.3, time: 22, isVeg: false, discount: 'Free Fries on ₹299', aiMatch: 92, cuisines: 'Burgers, Fast Food, Cheesy', img: 'https://images.unsplash.com/photo-1568901346375-23c9450c58cd?auto=format&fit=crop&w=700&q=80' },
  { id: 6, name: 'Mysore Masala Dosa & Filter Coffee', restaurant: 'Sagar Ratna Heritage', category: 'South Indian', price: 179, costForTwo: 320, rating: 4.5, time: 25, isVeg: true, discount: '20% OFF', aiMatch: 91, cuisines: 'South Indian, Dosa, Breakfast', img: 'https://images.unsplash.com/photo-1668236543090-82eba5ee5976?auto=format&fit=crop&w=700&q=80' },
  { id: 7, name: 'Steamed Darjeeling Momos Platter', restaurant: 'Wow! Momo Station', category: 'Chinese', price: 169, costForTwo: 300, rating: 4.2, time: 28, isVeg: true, discount: '50% OFF up to ₹90', aiMatch: 89, cuisines: 'Chinese, Momos, Spicy', img: 'https://images.unsplash.com/photo-1625220194771-7ebdea0b70b9?auto=format&fit=crop&w=700&q=80' },
  { id: 8, name: 'Belgian Choco Lava & Donut Box', restaurant: 'Sweet Truth Desserts', category: 'Desserts', price: 219, costForTwo: 380, rating: 4.6, time: 20, isVeg: true, discount: 'FREE DELIVERY', aiMatch: 94, cuisines: 'Desserts, Sweet, Bakery', img: 'https://images.unsplash.com/photo-1551024601-bec78aea704b?auto=format&fit=crop&w=700&q=80' },
  { id: 9, name: 'Royal Maharaja Veg Thali', restaurant: 'Haldiram Pilot Kitchen', category: 'Thali', price: 299, costForTwo: 550, rating: 4.5, time: 32, isVeg: true, discount: 'Flat ₹75 OFF', aiMatch: 93, cuisines: 'Thali, North Indian, Comfort', img: 'https://images.unsplash.com/photo-1610057099443-fde8c4d50f91?auto=format&fit=crop&w=700&q=80' },
]

export const offers = [
  { code: 'PILOT50', title: '50% OFF up to ₹100', sub: 'Use code PILOT50 • Min ₹199', className: 'from-orange-500 to-red-500', tag: 'Most Popular' },
  { code: 'FREEDEL', title: 'FREE DELIVERY', sub: 'On orders above ₹299', className: 'from-emerald-500 to-teal-600', tag: 'AI Exclusive' },
  { code: 'FIT120', title: 'Flat ₹120 OFF', sub: 'Use code FIT120 • Min ₹349', className: 'from-slate-800 to-slate-900', tag: 'Healthy Bowls' },
]
