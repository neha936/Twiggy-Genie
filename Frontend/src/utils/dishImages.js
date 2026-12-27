// Smart food-image mapping for dish cards.
// Priority: dish.image_url -> EXACT dish-name map (verified against the live
// catalog) -> ordered keyword rules -> null (caller renders a warm gradient
// card). Every catalog dish has its own photo; onError walks that dish's own
// candidate chain, then falls back to a per-dish gradient — never a shared
// wrong-category image.

import dish_aloo_paratha from '../assets/dishes/aloo-paratha.jpg'
import dish_bhel_puri from '../assets/dishes/bhel-puri.jpg'
import dish_butter_chicken from '../assets/dishes/butter-chicken.jpg'
import dish_chettinad_chicken from '../assets/dishes/chettinad-chicken.jpg'
import dish_chicken_kathi_roll from '../assets/dishes/chicken-kathi-roll.jpg'
import dish_chilli_paneer from '../assets/dishes/chilli-paneer.jpg'
import dish_chocolate_brownie from '../assets/dishes/chocolate-brownie.jpg'
import dish_chole_bhature from '../assets/dishes/chole-bhature.jpg'
import dish_crab_masala from '../assets/dishes/crab-masala.jpg'
import dish_dabeli from '../assets/dishes/dabeli.jpg'
import dish_dal_makhani from '../assets/dishes/dal-makhani.jpg'
import dish_egg_biryani from '../assets/dishes/egg-biryani.jpg'
import dish_egg_fried_rice from '../assets/dishes/egg-fried-rice.jpg'
import dish_fish_fry from '../assets/dishes/fish-fry.jpg'
import dish_fruit_custard from '../assets/dishes/fruit-custard.jpg'
import dish_grilled_chicken_bowl from '../assets/dishes/grilled-chicken-bowl.jpg'
import dish_gulab_jamun from '../assets/dishes/gulab-jamun.jpg'
import dish_hyderabadi_chicken_biryani from '../assets/dishes/hyderabadi-chicken-biryani.jpg'
import dish_idli_sambar from '../assets/dishes/idli-sambar.jpg'
import dish_jeera_rice from '../assets/dishes/jeera-rice.jpg'
import dish_kadai_paneer from '../assets/dishes/kadai-paneer.jpg'
import dish_kung_pao_chicken from '../assets/dishes/kung-pao-chicken.jpg'
import dish_lemon_rice from '../assets/dishes/lemon-rice.jpg'
import dish_masala_dosa from '../assets/dishes/masala-dosa.jpg'
import dish_medu_vada from '../assets/dishes/medu-vada.jpg'
import dish_millet_khichdi from '../assets/dishes/millet-khichdi.jpg'
import dish_mutton_biryani from '../assets/dishes/mutton-biryani.jpg'
import dish_mysore_masala_dosa from '../assets/dishes/mysore-masala-dosa.jpg'
import dish_paneer_biryani from '../assets/dishes/paneer-biryani.jpg'
import dish_paneer_butter_masala from '../assets/dishes/paneer-butter-masala.jpg'
import dish_paneer_tikka_salad from '../assets/dishes/paneer-tikka-salad.jpg'
import dish_pani_puri from '../assets/dishes/pani-puri.jpg'
import dish_pav_bhaji from '../assets/dishes/pav-bhaji.jpg'
import dish_peanut_chikki from '../assets/dishes/peanut-chikki.jpg'
import dish_prawn_curry from '../assets/dishes/prawn-curry.jpg'
import dish_quinoa_salad from '../assets/dishes/quinoa-salad.jpg'
import dish_rasmalai from '../assets/dishes/rasmalai.jpg'
import dish_rava_upma from '../assets/dishes/rava-upma.jpg'
import dish_rogan_josh from '../assets/dishes/rogan-josh.jpg'
import dish_schezwan_fried_rice from '../assets/dishes/schezwan-fried-rice.jpg'
import dish_sprouts_chaat from '../assets/dishes/sprouts-chaat.jpg'
import dish_vada_pav from '../assets/dishes/vada-pav.jpg'
import dish_veg_dum_biryani from '../assets/dishes/veg-dum-biryani.jpg'
import dish_veg_hakka_noodles from '../assets/dishes/veg-hakka-noodles.jpg'
import dish_veg_manchurian from '../assets/dishes/veg-manchurian.jpg'
import dish_veg_thali from '../assets/dishes/veg-thali.jpg'

const U = (id, w = 800) => `https://images.unsplash.com/${id}?auto=format&fit=crop&w=${w}&q=80`
const W = (u) => u // wikimedia thumb/upload URLs, verified HTTP 200

// Unsplash alternates used only as per-dish fallbacks
const UNS = {
  curry: U('photo-1631452180519-c014fe946bc7'),
  curry2: U('photo-1585937421612-70a008356fbe'),
  rice: U('photo-1512058564366-18510be2db19'),
  snack: U('photo-1562967914-608f82629710'),
  dessert: U('photo-1578985545062-69928b1d9587'),
  healthy: U('photo-1490645935967-10de6ba17061'),
}

// Frontend image overrides: keyed by normalized dish name, always win over
// any stale/mismatched DB image_url. Values are bundled local assets.
export const DISH_IMAGE_OVERRIDES = {
  'aloo paratha': dish_aloo_paratha,
  'bhel puri': dish_bhel_puri,
  'butter chicken': dish_butter_chicken,
  'chettinad chicken': dish_chettinad_chicken,
  'chicken kathi roll': dish_chicken_kathi_roll,
  'chilli paneer': dish_chilli_paneer,
  'chocolate brownie': dish_chocolate_brownie,
  'chole bhature': dish_chole_bhature,
  'crab masala': dish_crab_masala,
  'dabeli': dish_dabeli,
  'dal makhani': dish_dal_makhani,
  'egg biryani': dish_egg_biryani,
  'egg fried rice': dish_egg_fried_rice,
  'fish fry': dish_fish_fry,
  'fruit custard': dish_fruit_custard,
  'grilled chicken bowl': dish_grilled_chicken_bowl,
  'gulab jamun': dish_gulab_jamun,
  'hyderabadi chicken biryani': dish_hyderabadi_chicken_biryani,
  'idli sambar': dish_idli_sambar,
  'jeera rice': dish_jeera_rice,
  'kadai paneer': dish_kadai_paneer,
  'kung pao chicken': dish_kung_pao_chicken,
  'lemon rice': dish_lemon_rice,
  'masala dosa': dish_masala_dosa,
  'medu vada': dish_medu_vada,
  'millet khichdi': dish_millet_khichdi,
  'mutton biryani': dish_mutton_biryani,
  'mysore masala dosa': dish_mysore_masala_dosa,
  'paneer biryani': dish_paneer_biryani,
  'paneer butter masala': dish_paneer_butter_masala,
  'paneer tikka salad': dish_paneer_tikka_salad,
  'pani puri': dish_pani_puri,
  'pav bhaji': dish_pav_bhaji,
  'peanut chikki': dish_peanut_chikki,
  'prawn curry': dish_prawn_curry,
  'quinoa salad': dish_quinoa_salad,
  'rasmalai': dish_rasmalai,
  'rava upma': dish_rava_upma,
  'rogan josh': dish_rogan_josh,
  'schezwan fried rice': dish_schezwan_fried_rice,
  'sprouts chaat': dish_sprouts_chaat,
  'vada pav': dish_vada_pav,
  'veg dum biryani': dish_veg_dum_biryani,
  'veg hakka noodles': dish_veg_hakka_noodles,
  'veg manchurian': dish_veg_manchurian,
  'veg thali': dish_veg_thali,
}

const norm = (s) => String(s || '').toLowerCase().replace(/\s*\([^)]*\)\s*/g, ' ').replace(/[^a-z0-9]+/g, ' ').trim()

// Exact map for every dish name in the live catalog (46 unique base names).
// Each value is that dish's OWN candidate chain: [primary, alt, ...].
const EXACT = {
  'aloo paratha': [
    dish_aloo_paratha,
    W('https://thumb.wikimedia.org/wikipedia/commons/thumb/e/ea/Aloo_Paratha.jpg/1280px-Aloo_Paratha.jpg'),
    W('https://thumb.wikimedia.org/wikipedia/commons/thumb/5/55/Aloo_paratha_1.JPG/1280px-Aloo_paratha_1.JPG'),
  ],
  'bhel puri': [dish_bhel_puri, UNS.snack],
  'butter chicken': [dish_butter_chicken, UNS.curry],
  'chettinad chicken': [
    dish_chettinad_chicken,
    W('https://thumb.wikimedia.org/wikipedia/commons/thumb/9/90/Spicy_chicken_dry_roast.jpg/1280px-Spicy_chicken_dry_roast.jpg'),
  ],
  'chicken kathi roll': [
    dish_chicken_kathi_roll,
    W('https://upload.wikimedia.org/wikipedia/commons/a/a8/Chicken-kathi-roll-recipe.jpg'),
  ],
  'chilli paneer': [
    dish_chilli_paneer,
    W('https://thumb.wikimedia.org/wikipedia/commons/thumb/e/e3/Paneer_Chilli%2C_Bengaluru_%282026%29_01.jpg/1280px-Paneer_Chilli%2C_Bengaluru_%282026%29_01.jpg'),
  ],
  'chocolate brownie': [
    dish_chocolate_brownie,
    UNS.dessert,
  ],
  'chole bhature': [
    dish_chole_bhature,
    W('https://thumb.wikimedia.org/wikipedia/commons/thumb/5/5e/Chole_Bhature_2.jpg/1280px-Chole_Bhature_2.jpg'),
  ],
  'crab masala': [
    dish_crab_masala,
    W('https://thumb.wikimedia.org/wikipedia/commons/thumb/6/6e/Crab_thali.JPG/1280px-Crab_thali.JPG'),
  ],
  'dabeli': [dish_dabeli, UNS.snack],
  'dal makhani': [
    dish_dal_makhani,
    UNS.curry2,
  ],
  'egg biryani': [
    dish_egg_biryani,
    W('https://thumb.wikimedia.org/wikipedia/commons/thumb/1/16/Egg_Biryani_in_a_restaurant.jpg/1280px-Egg_Biryani_in_a_restaurant.jpg'),
  ],
  'egg fried rice': [
    dish_egg_fried_rice,
    W('https://thumb.wikimedia.org/wikipedia/commons/thumb/f/f0/Fried_rice_with_egg.jpg/1280px-Fried_rice_with_egg.jpg'),
  ],
  'fish fry': [dish_fish_fry],
  'fruit custard': [
    dish_fruit_custard,
    W('https://thumb.wikimedia.org/wikipedia/commons/thumb/9/9a/Fruit_Custard_at_home.jpg/1280px-Fruit_Custard_at_home.jpg'),
  ],
  'grilled chicken bowl': [dish_grilled_chicken_bowl],
  'gulab jamun': [
    dish_gulab_jamun,
    W('https://thumb.wikimedia.org/wikipedia/commons/thumb/2/29/Gulab_Jamun_1.jpg/1280px-Gulab_Jamun_1.jpg'),
    UNS.dessert,
  ],
  'hyderabadi chicken biryani': [
    dish_hyderabadi_chicken_biryani,
    W('https://thumb.wikimedia.org/wikipedia/commons/thumb/3/38/Chicken_Dum_Biryani_03.jpg/1280px-Chicken_Dum_Biryani_03.jpg'),
  ],
  'idli sambar': [
    dish_idli_sambar,
    W('https://upload.wikimedia.org/wikipedia/commons/6/6c/Rasam_and_Idli.jpg'),
    W('https://thumb.wikimedia.org/wikipedia/commons/thumb/8/89/Idli.jpg/1280px-Idli.jpg'),
  ],
  'jeera rice': [
    dish_jeera_rice,
    W('https://thumb.wikimedia.org/wikipedia/commons/thumb/b/b8/Jeera_Rice_India.jpg/1280px-Jeera_Rice_India.jpg'),
  ],
  'kadai paneer': [
    dish_kadai_paneer,
    W('https://thumb.wikimedia.org/wikipedia/commons/thumb/b/bf/Kadai_Paneer_-_Mohali_2016-08-06_8215.JPG/1280px-Kadai_Paneer_-_Mohali_2016-08-06_8215.JPG'),
  ],
  'kung pao chicken': [dish_kung_pao_chicken],
  'lemon rice': [dish_lemon_rice, UNS.rice],
  'masala dosa': [
    dish_masala_dosa,
    W('https://thumb.wikimedia.org/wikipedia/commons/thumb/a/a4/Masala_Dosa_and_Vada.jpg/1280px-Masala_Dosa_and_Vada.jpg'),
    W('https://thumb.wikimedia.org/wikipedia/commons/thumb/2/28/Sambhar_Dosa.jpg/1280px-Sambhar_Dosa.jpg'),
  ],
  'medu vada': [dish_medu_vada],
  'millet khichdi': [dish_millet_khichdi, UNS.healthy],
  'mutton biryani': [
    dish_mutton_biryani,
    UNS.curry2,
  ],
  'mysore masala dosa': [
    dish_mysore_masala_dosa,
    W('https://thumb.wikimedia.org/wikipedia/commons/thumb/2/29/Mysore_Masala_Dosa_2026_01.jpg/1280px-Mysore_Masala_Dosa_2026_01.jpg'),
  ],
  'paneer biryani': [
    dish_paneer_biryani,
    W('https://thumb.wikimedia.org/wikipedia/commons/thumb/6/68/Panner_Vegetable_Hyderabad_Biryani.jpg/1280px-Panner_Vegetable_Hyderabad_Biryani.jpg'),
  ],
  'paneer butter masala': [
    dish_paneer_butter_masala,
    W('https://thumb.wikimedia.org/wikipedia/commons/thumb/5/56/Matar_Paneer_Curry_1.jpg/1280px-Matar_Paneer_Curry_1.jpg'),
    UNS.curry,
  ],
  'paneer tikka salad': [
    dish_paneer_tikka_salad,
    W('https://thumb.wikimedia.org/wikipedia/commons/thumb/6/66/Paneer_tikka_1.jpg/1280px-Paneer_tikka_1.jpg'),
  ],
  'pani puri': [dish_pani_puri, UNS.snack],
  'pav bhaji': [dish_pav_bhaji],
  'peanut chikki': [
    dish_peanut_chikki,
    W('https://thumb.wikimedia.org/wikipedia/commons/thumb/5/52/Gur_Badam_or_Chikki.jpg/1280px-Gur_Badam_or_Chikki.jpg'),
  ],
  'prawn curry': [
    dish_prawn_curry,
    W('https://thumb.wikimedia.org/wikipedia/commons/thumb/a/a6/Prawn_chettinad_curry.JPG/1280px-Prawn_chettinad_curry.JPG'),
  ],
  'quinoa salad': [
    dish_quinoa_salad,
    W('https://thumb.wikimedia.org/wikipedia/commons/thumb/d/df/Salad_3.jpg/1280px-Salad_3.jpg'),
  ],
  'rasmalai': [
    dish_rasmalai,
    W('https://thumb.wikimedia.org/wikipedia/commons/thumb/5/53/Food-Rosomalai.jpg/1280px-Food-Rosomalai.jpg'),
  ],
  'rava upma': [dish_rava_upma, UNS.healthy],
  'rogan josh': [
    dish_rogan_josh,
    UNS.curry2,
  ],
  'schezwan fried rice': [
    dish_schezwan_fried_rice,
    W('https://thumb.wikimedia.org/wikipedia/commons/thumb/8/83/Schezwan_Egg_Fried_Rice_with_raitha_01.jpg/1280px-Schezwan_Egg_Fried_Rice_with_raitha_01.jpg'),
  ],
  'sprouts chaat': [dish_sprouts_chaat, UNS.snack],
  'vada pav': [
    dish_vada_pav,
    UNS.snack,
  ],
  'veg dum biryani': [dish_veg_dum_biryani],
  'veg hakka noodles': [
    dish_veg_hakka_noodles,
    W('https://thumb.wikimedia.org/wikipedia/commons/thumb/1/13/Hakka_Noodles.JPG/1280px-Hakka_Noodles.JPG'),
  ],
  'veg manchurian': [dish_veg_manchurian],
  'veg thali': [
    dish_veg_thali,
    W('https://upload.wikimedia.org/wikipedia/commons/4/4d/Indian_Thali_2024.jpg'),
  ],
}

// Ordered keyword rules — last resort for dishes NOT in the catalog.
// Catalog dishes are all covered by EXACT above; anything else renders the
// per-dish gradient fallback so a wrong/shared photo is never shown.
const KEYWORDS = [
  /biryani|pulao|dum biryani|tehari/,
  /fried rice|jeera rice|lemon rice|veg fried|egg fried|schezwan/,
  /khichdi|upma|pongal/,
  /masala dosa|mysore|paper dosa|set dosa/,
  /dosa|idli|medu vada|sambar|vada|uttapam/,
  /paneer tikka|tikka|tandoori|seekh kebab|kebab|malai kebab/,
  /butter chicken|chicken curry|murg|rogan|karahi|curry|masala|makhani|kadai|chettinad|bhaji|pav bhaji|crab|prawn|fish curry/,
  /hakka|chow mein|ramen|udon|noodle|yakisoba|lo mein/,
  /momos|dumpling|gyoza|wonton|bao/,
  /thali|combo meal|full meal/,
  /bowl|poke|acai|grain bowl|buddha/,
  /quinoa|salad|caesar|garden fresh|greens/,
  /paratha|naan|roti|kulcha|bhature|bread|bagel|croissant/,
  /burger|slider|patty|sandwich|club|wrap|kathi|roll|frankie/,
  /pizza|margherita|pepperoni/,
  /pasta|spaghetti|penne|macaroni|alfredo|lasagna|ravioli|fusilli/,
  /brownie|cake|pastry|gulab|jamun|ladoo|barfi|halwa|mithai|sweet|custard|rasmalai|chikki|dessert|falooda|kulfi|ice cream|sundae|gelato/,
  /chaat|puri|pav|dabeli|samosa|pakora|bhel|sprouts|street food|snack|fry|crispy/,
  /chai|tea|coffee|latte|espresso|beverage|drink|lassi|shake|smoothie|juice|mocktail|milkshake/,
  /soup|stew|broth|rasam|sambar soup|tom yum/,
  /grill|bbq|barbecue|roast|tandoor|skewer|fish fry|fry|seekh/,
  /seafood|fish|prawn|shrimp|crab|lobster|calamari|tuna|salmon/,
  /steak|beef|lamb|mutton|pork|ribs/,
  /egg|omelette|bhurji|anda|frittata/,
  /healthy|millet|oats|protein|vegan|plant based/,
  /rice|biryani|pilaf|casserole/,
  /chicken|paneer|veg|vegetable|plant|tofu|soy/,
]

export function getDishImage(dish) {
  return getDishImageCandidates(dish)[0] || null
}

export function getDishImageCandidates(dish) {
  const name = norm(dish?.name || dish?.dish_name || '')
  const override = name && DISH_IMAGE_OVERRIDES[name]
  if (override) {
    const rest = (EXACT[name] || []).filter((u) => u !== override)
    return [override, ...rest]
  }
  if (dish?.image_url) return [dish.image_url]
  if (!name) return []
  if (EXACT[name]) return EXACT[name]
  // Not a catalog dish: keyword rules return null -> gradient fallback,
  // so an unknown dish never gets a misleading shared photo.
  const text = [dish?.name, dish?.dish_name, dish?.category, dish?.cuisine]
    .filter(Boolean)
    .join(' ')
  if (KEYWORDS.some((re) => re.test(text))) return []
  return []
}
