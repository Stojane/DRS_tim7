import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import api, { errorMessage } from '../api/client'
import { ROLES } from '../constants'
import { useAuth } from '../context/AuthContext'
import { DIFFICULTY_LABELS, locationImageUrl } from '../utils/locations'
import './locations.css'

export default function Locations() {
  const { user } = useAuth()
  const [locations, setLocations] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  useEffect(() => {
    api.get('/locations')
      .then(res => setLocations(res.data))
      .catch(err => setError(errorMessage(err)))
      .finally(() => setLoading(false))
  }, [])

  return (
    <main className="page">
      <div className="location-heading">
        <h1>Ribolovne lokacije</h1>

        {user?.role === ROLES.AUTHOR && (
          <Link className="btn accent" to="/locations/new">
            Nova lokacija
          </Link>
        )}
      </div>

      {loading && <p>Učitavanje lokacija...</p>}
      {error && <div className="alert alert-error">{error}</div>}

      {!loading && !error && locations.length === 0 && (
        <p>Trenutno nema ribolovnih lokacija.</p>
      )}

      <div className="location-grid">
        {locations.map(location => (
          <Link
            className="card location-card"
            key={location.id}
            to={`/locations/${location.id}`}
          >
            {location.has_image ? (
              <img
                src={locationImageUrl(location.id)}
                alt={location.name}
                className="location-cover"
              />
            ) : (
              <div className="location-cover location-placeholder">
                Nema slike
              </div>
            )}

            <span className={`location-level ${location.difficulty}`}>
              Težina: {DIFFICULTY_LABELS[location.difficulty]}
            </span>

            <div className="location-body">
              <h2>{location.name}</h2>
              <p>{location.water_type}</p>
              <ul className="fish-list" aria-label="Ciljne ribe">
                {location.target_fish.map(fish => <li key={fish}>{fish}</li>)}
              </ul>
            </div>
          </Link>
        ))}
      </div>
    </main>
  )
}