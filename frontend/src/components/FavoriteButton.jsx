import { useState } from 'react'
import api, { errorMessage } from '../api/client'
import Icon from './Icon'
import './feedback.css'

export default function FavoriteButton({ location, onRemove }) {
  const [favorite, setFavorite] = useState(location.is_favorite)
  const [count, setCount] = useState(location.favorite_count)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')

  async function toggle() {
    if (saving) return
    setSaving(true)
    setError('')
    const url = `/locations/${location.id}/favorite`
    try {
      const { data } = favorite ? await api.delete(url) : await api.post(url)
      setFavorite(data.is_favorite)
      setCount(data.favorite_count)
      if (!data.is_favorite) onRemove?.(location.id)
    } catch (err) {
      setError(errorMessage(err))
    } finally {
      setSaving(false)
    }
  }

  // aria-disabled umesto disabled: isključeno dugme bi izgubilo fokus tastature.
  return (
    <div className="favorite-action">
      <button className={favorite ? 'btn secondary' : 'btn'} type="button" onClick={toggle} aria-disabled={saving}>
        <Icon name="heart" filled={favorite} />
        {favorite ? 'Ukloni iz omiljenih' : 'Dodaj u omiljene'}
      </button>
      {count != null && <small aria-live="polite">U omiljenima kod {count} korisnika</small>}
      {error && <span className="error" role="alert">{error}</span>}
    </div>
  )
}
