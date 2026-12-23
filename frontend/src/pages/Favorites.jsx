import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import api, { errorMessage } from '../api/client'
import FavoriteButton from '../components/FavoriteButton'
import { DIFFICULTY_LABELS, locationImageUrl } from '../utils/locations'
import './locations.css'

export default function Favorites() {
  const [locations, setLocations] = useState(null)
  const [error, setError] = useState('')

  useEffect(() => {
    const controller = new AbortController()
    api.get('/users/me/favorites', { signal: controller.signal })
      .then(({ data }) => setLocations(data))
      .catch(err => {
        if (!controller.signal.aborted) setError(errorMessage(err))
      })
    return () => controller.abort()
  }, [])

  function remove(id) {
    setLocations(list => list.filter(item => item.id !== id))
  }

  return (
    <main className="page">
      <h1>Omiljene lokacije</h1>
      {error && <div className="alert alert-error" role="alert">{error}</div>}
      {!locations && !error && <p role="status">Učitavanje lokacija…</p>}
      {locations?.length === 0 && (
        <p>Još nemate omiljenih lokacija. <Link to="/locations">Pogledajte lokacije</Link></p>
      )}
      <div className="location-grid">
        {locations?.map(location => (
          <article className="card location-card" key={location.id}>
            {location.has_image && (
              <Link to={`/locations/${location.id}`} tabIndex={-1} aria-hidden="true">
                <img src={locationImageUrl(location.id)} alt="" className="location-cover" />
              </Link>
            )}
            <div className="location-body">
              <h2><Link to={`/locations/${location.id}`}>{location.name}</Link></h2>
              <p>{location.water_type} · {DIFFICULTY_LABELS[location.difficulty]}</p>
              <FavoriteButton location={{ ...location, is_favorite: true }} onRemove={remove} />
            </div>
          </article>
        ))}
      </div>
    </main>
  )
}
