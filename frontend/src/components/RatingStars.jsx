import { useState } from 'react'
import api, { errorMessage } from '../api/client'
import { useAuth } from '../context/AuthContext'
import './feedback.css'

export default function RatingStars({ location }) {
  const { user } = useAuth()
  const [rating, setRating] = useState(location)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')
  const isOwner = user.id === location.user_id

  async function rate(value) {
    if (isOwner || saving || !Number.isInteger(value) || value < 1 || value > 5) return
    setError('')
    setSaving(true)
    try {
      const { data } = await api.post(`/locations/${location.id}/rating`, { value })
      setRating(data)
    } catch (err) {
      setError(errorMessage(err))
    } finally {
      setSaving(false)
    }
  }

  return (
    <div className="rating">
      <div aria-live="polite">
        {rating.rating_count ? (
          <div className="rating-average">
            <strong>{rating.average_rating.toLocaleString('sr-Latn-RS')}</strong>
            <span>Prosek od 5<br />Broj ocena: {rating.rating_count}</span>
          </div>
        ) : <div className="rating-none">Još nema ocena</div>}
        {rating.my_rating && <div>Vaša ocena je {rating.my_rating} od 5.</div>}
      </div>
      {isOwner ? <small>Ne možete oceniti svoju lokaciju.</small> : (
        <div role="group" aria-label="Ocenite lokaciju" className="rating-stars">
          {[1, 2, 3, 4, 5].map(value => (
            <button key={value} type="button" aria-disabled={saving} onClick={() => rate(value)}
              aria-label={`Ocena ${value} od 5`} aria-pressed={value === rating.my_rating}>
              {value <= rating.my_rating ? '★' : '☆'}
            </button>
          ))}
        </div>
      )}
      {error && <span className="error" role="alert">{error}</span>}
    </div>
  )
}
