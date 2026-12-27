import { useEffect, useState } from 'react'
import { getDishImageCandidates } from '../../utils/dishImages'

const HUES = [18, 32, 4, 200, 280, 340, 120, 160]
const hashStr = (s) => { let h = 0; for (let i = 0; i < (s || '').length; i++) h = (h * 31 + s.charCodeAt(i)) | 0; return Math.abs(h) }

function GradientFallback({ dish }) {
  const name = dish?.name || dish?.dish_name || ''
  const hue = HUES[hashStr(dish?.id || dish?.dish_id || name) % HUES.length]
  return (
    <div
      className="fp-dish-img fp-dish-fallback"
      style={{ background: `linear-gradient(135deg, hsl(${hue} 75% 90%), hsl(${(hue + 30) % 360} 70% 80%))` }}
    >
      <span className="fp-dish-fallback-initial">{(name || '🍽')[0]}</span>
      <span className="fp-dish-fallback-icon">🍽</span>
    </div>
  )
}

// Renders a real food photo for a dish when a confident match exists,
// otherwise a warm gradient card with the dish initial. A wrong or broken
// image is never shown.
export default function DishImage({ dish, className = '', style, alt }) {
  const candidates = getDishImageCandidates(dish)
  const [index, setIndex] = useState(0)
  const [loaded, setLoaded] = useState(false)
  const key = dish?.id || dish?.dish_id || dish?.name || dish?.dish_name

  useEffect(() => {
    setIndex(0)
    setLoaded(false)
  }, [key])

  // If a candidate neither loads nor errors (hung request), advance the
  // chain after a timeout so the card can never sit on the skeleton forever.
  useEffect(() => {
    if (!candidates.length || loaded || index >= candidates.length) return undefined
    const t = setTimeout(() => setIndex((i) => i + 1), 5000)
    return () => clearTimeout(t)
  }, [index, loaded, candidates.length])

  if (!candidates.length || index >= candidates.length) {
    return <GradientFallback dish={dish} />
  }

  return (
    <div className={`fp-dish-img ${className}`} style={style}>
      {!loaded && <div className="fp-dish-img-skel" />}
      <img
        src={candidates[index]}
        alt={alt || dish?.name || dish?.dish_name || 'Food'}
        loading="lazy"
        onLoad={() => setLoaded(true)}
        onError={() => setIndex((i) => i + 1)}
        style={{ opacity: loaded ? 1 : 0 }}
      />
    </div>
  )
}
