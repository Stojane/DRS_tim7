import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import api, { errorMessage } from '../api/client'
import CardSkeletons from '../components/CardSkeletons'
import Empty from '../components/Empty'
import Icon from '../components/Icon'
import LocationCard from '../components/LocationCard'
import Page from '../components/Page'
import { ROLES } from '../constants'
import { useAuth } from '../context/AuthContext'
import { DIFFICULTY_LABELS, filterLocations, fishOptions, SORT_LABELS, sortLocations, waterOptions } from '../utils/locations'
import './locations.css'

const NO_FILTER = { name: '', fish: '', water: '', difficulty: '' }

export default function Locations() {
  const { user } = useAuth()
  const [locations, setLocations] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [filter, setFilter] = useState(NO_FILTER)
  const [sort, setSort] = useState('newest')
  const shown = sortLocations(filterLocations(locations, filter), sort)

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
          <div className="location-order">
            <p role="status">Prikazano {shown.length} od {locations.length}</p>
            <label htmlFor="sort">Poređaj</label>
            <select id="sort" value={sort} onChange={event => setSort(event.target.value)}>
              {Object.entries(SORT_LABELS).map(([value, label]) => (
                <option key={value} value={value}>{label}</option>
              ))}
            </select>
          </div>
        </form>
      )}

      {locations.length > 0 && shown.length === 0 && (
        <Empty text="Nijedna lokacija ne odgovara pretrazi.">
          <button className="btn" onClick={() => setFilter(NO_FILTER)}>Poništi filtere</button>
        </Empty>
      )}

      <div className="location-grid">
        {shown.map(location => <LocationCard key={location.id} location={location} />)}
      </div>
    </Page>
  )
}
