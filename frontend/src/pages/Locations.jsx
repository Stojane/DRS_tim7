import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import api, { errorMessage } from '../api/client'
import Empty from '../components/Empty'
import Icon from '../components/Icon'
import Page from '../components/Page'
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
    <Page
      title="Ribolovne lokacije"
      actions={user?.role === ROLES.AUTHOR && (
        <Link className="btn accent" to="/locations/new"><Icon name="plus" />Nova lokacija</Link>
      )}
    >
      {loading && <p className="card">Učitavanje lokacija...</p>}
      {error && <div className="alert alert-error">{error}</div>}

      {!loading && !error && locations.length === 0 && (
        <Empty text="Trenutno nema ribolovnih lokacija." />
      )}

      <div className="location-grid">
        {locations.map(location => (
          <Link
            className="card location-card"
            key={location.id}
            to={`/locations/${location.id}`}
          >
            <div className="location-photo">
              {location.has_image && (
                <img src={locationImageUrl(location.id)} alt="" className="location-cover" />
              )}
              <span className={`location-level ${location.difficulty}`}>
                Težina: {DIFFICULTY_LABELS[location.difficulty]}
              </span>
              <h2>{location.name}</h2>
            </div>

            <div className="location-body">
              <ul className="location-meta">
                <li><Icon name="water" />{location.water_type}</li>
                <li><Icon name="season" />{location.season}</li>
                <li><Icon name="clock" />{location.trip_duration_minutes} min</li>
              </ul>
              <ul className="fish-list" aria-label="Ciljne ribe">
                {location.target_fish.map(fish => <li key={fish}>{fish}</li>)}
              </ul>
            </div>
          </Link>
        ))}
      </div>
    </Page>
  )
}
