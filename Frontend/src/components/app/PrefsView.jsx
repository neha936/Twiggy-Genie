import { useEffect, useState } from 'react'
import { profileApi } from '../../services/api'

const DIETS = ['veg', 'jain', 'eggetarian', 'nonveg']
const ALLERGENS = ['dairy', 'egg', 'gluten', 'peanut', 'shellfish', 'soy', 'tree_nut']
const BUDGETS = [
  { label: 'No limit', value: '' },
  { label: '₹250', value: '250' },
  { label: '₹500', value: '500' },
  { label: '₹1000', value: '1000' },
  { label: '₹2000', value: '2000' },
]

export default function PrefsView() {
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')
  const [saved, setSaved] = useState(false)
  const [form, setForm] = useState({ city: '', diet: '', budget: '', allergens: [] })

  useEffect(() => {
    profileApi.get()
      .then((p) => {
        setForm({
          city: p.city || '',
          diet: p.diet || '',
          budget: p.budget ? String(p.budget) : '',
          allergens: p.allergens || [],
        })
      })
      .catch((err) => setError(err.message || 'Could not load profile'))
      .finally(() => setLoading(false))
  }, [])

  const toggleAllergen = (a) => {
    setForm((f) => ({
      ...f,
      allergens: f.allergens.includes(a) ? f.allergens.filter((x) => x !== a) : [...f.allergens, a],
    }))
  }

  const save = async (e) => {
    e.preventDefault()
    setSaving(true)
    setError('')
    setSaved(false)
    try {
      await profileApi.update({
        city: form.city || null,
        diet: form.diet || null,
        budget: form.budget ? Number(form.budget) : null,
        allergens: form.allergens,
      })
      setSaved(true)
    } catch (err) {
      setError(err.message || 'Could not save preferences')
    } finally {
      setSaving(false)
    }
  }

  if (loading) return <div className="fp-skel" style={{ height: 260, maxWidth: 560 }} />

  return (
    <form className="fp-prefs" onSubmit={save}>
      <div className="fp-field">
        <label>City</label>
        <input value={form.city} onChange={(e) => setForm({ ...form, city: e.target.value })} placeholder="e.g. Bengaluru" />
      </div>
      <div className="fp-field">
        <label>Monthly food budget</label>
        <div className="fp-radio-row">
          {BUDGETS.map((b) => (
            <button key={b.value} type="button" className={`fp-check ${String(form.budget) === b.value ? 'on' : ''}`} onClick={() => setForm({ ...form, budget: b.value })}>
              {b.label}
            </button>
          ))}
        </div>
      </div>
      <div className="fp-field">
        <label>Diet</label>
        <div className="fp-radio-row" style={{ flexWrap: 'wrap' }}>
          {['', ...DIETS].map((d) => (
            <button key={d || 'any'} type="button" className={`fp-check ${form.diet === d ? 'on' : ''}`} onClick={() => setForm({ ...form, diet: d })}>
              {d || 'No preference'}
            </button>
          ))}
        </div>
      </div>
      <div className="fp-field">
        <label>Allergens to avoid</label>
        <div className="fp-checks">
          {ALLERGENS.map((a) => (
            <button key={a} type="button" className={`fp-check ${form.allergens.includes(a) ? 'on' : ''}`} onClick={() => toggleAllergen(a)}>
              {a}
            </button>
          ))}
        </div>
      </div>
      {error && <div className="fp-err">{error}</div>}
      {saved && <div className="fp-ok">Preferences saved — your AI co-pilot and menu now respect them.</div>}
      <button className="fp-ctabtn" style={{ maxWidth: 220 }} disabled={saving}>{saving ? 'Saving…' : 'Save preferences'}</button>
    </form>
  )
}
