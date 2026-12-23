import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import api, { errorMessage } from '../api/client'
import CardSkeletons from '../components/CardSkeletons'
import Empty from '../components/Empty'
import Icon from '../components/Icon'
import Page from '../components/Page'
import { ROLES } from '../constants'
import { useAuth } from '../context/AuthContext'
import { DIFFICULTY_LABELS, filterLocations, fishOptions, locationImageUrl, waterOptions } from '../utils/locations'
import './locations.css'

const NO_FILTER = { name: '', fish: '', water: '', difficulty: '' }

export default function Locations() {
  const { user } = useAuth()
  const [locations, setLocations] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [filter, setFilter] = useState(NO_FILTER)
  const shown = filterLocations(locations, filter)

  useEffect(() => {
    api.get('/locations')
      .then(res => setLocations(res.data))
      .catch(err => setError(errorMessage(err)))
      .finally(() => setLoading(false))
  }, [])

  function changeFilter(event) {
    const { name, value } = event.target
    setFilter(previous => ({ ...previous, [name]: value }))
  }

  return (
    <Page
      title="Ribolovne lokacije"
      actions={user?.role === ROLES.AUTHOR && (
        <Link className="btn accent" to="/locations/new"><Icon name="plus" />Nova lokacija</Link>
      )}
    >
      {loading && <CardSkeletons />}
      {error && <div className="alert alert-error">{error}</div>}

      {!loading && !error && locations.length === 0 && (
        <Empty text="Trenutno nema ribolovnih lokacija." />
      )}

      {locations.length > 0 && (
        <form className="card location-filter" role="search" onSubmit={event => event.preventDefault()}>
          <div className="field">
            <label htmlFor="name">Naziv</label>
            <input id="name" name="name" type="search" value={filter.name} onChange={changeFilter}
              placeholder="Na primer Dunav" />
          </div>
          <div className="field">
            <label htmlFor="fish">Riba</label>
            <select id="fish" name="fish" value={filter.fish} onChange={changeFilter}>
              <option value="">Sve ribe</option>
              {fishOptions(locations).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
            </select>
          </div>
          <div className="field">
            <label htmlFor="water">Tip vode</label>
            <select id="water" name="water" value={filter.water} onChange={changeFilter}>
              <option value="">Sve vode</option>
              {waterOptions(locations).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
            </select>
          </div>
          <div className="field">
            <label htmlFor="difficulty">Težina</label>
            <select id="difficulty" name="difficulty" value={filter.difficulty} onChange={changeFilter}>
              <option value="">Sve težine</option>
              {Object.entries(DIFFICULTY_LABELS).map(([value, label]) => (
                <option key={value} value={value}>{label}</option>
              ))}
            </select>
          </div>
          <p role="status">Prikazano {shown.length} od {locations.length}</p>
        </form>
      )}

      {locations.length > 0 && shown.length === 0 && (
        <Empty text="Nijedna lokacija ne odgovara pretrazi.">
          <button className="btn" onClick={() => setFilter(NO_FILTER)}>Poništi filtere</button>
        </Empty>
      )}

      <div className="location-grid">
        {shown.map(location => (
          <Link
            className="card location-card"
            key={location.id}
            to={`/locations/${location.id}`}
          >
            <div className="location-photo">
              {location.has_image && (
                <img src={locationImageUrl(location.id)} alt="" className="location-cover" />
              )}
              <div className="location-badges">
                <span className={`location-level ${location.difficulty}`}>
                  Težina: {DIFFICULTY_LABELS[location.difficulty]}
                </span>
                {location.user_id === user?.id && <span className="location-own">Vaša lokacija</span>}
              </div>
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
