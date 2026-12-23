import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import api, { errorMessage } from '../api/client'
import CardSkeletons from './CardSkeletons'
import LocationCard from './LocationCard'
import '../pages/locations.css'

// Tri najnovije lokacije na početnoj. Server ih već vraća od najnovije ka najstarijoj.
export default function LatestLocations() {
  const [locations, setLocations] = useState(null)
  const [error, setError] = useState('')

  useEffect(() => {
    api.get('/locations')
      .then(({ data }) => setLocations(data.slice(0, 3)))
      .catch(err => setError(errorMessage(err)))
  }, [])

  return (
    <section className="wrap home-section">
      <div className="home-title">
        <h2>Najnovije lokacije</h2>
        <Link to="/locations">Sve lokacije</Link>
      </div>
      {error && <div className="alert alert-error" role="alert">{error}</div>}
      {!locations && !error && <CardSkeletons count={3} />}
      {locations?.length === 0 && <p>Trenutno nema ribolovnih lokacija.</p>}
      <div className="location-grid">
        {locations?.map(location => <LocationCard key={location.id} location={location} />)}
      </div>
    </section>
  )
}
