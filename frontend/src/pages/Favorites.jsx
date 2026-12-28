import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import api, { errorMessage } from '../api/client'
import AuthorLink from '../components/AuthorLink'
import CardSkeletons from '../components/CardSkeletons'
import Empty from '../components/Empty'
import FavoriteButton from '../components/FavoriteButton'
import Icon from '../components/Icon'
import Page from '../components/Page'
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
    <Page title="Omiljene lokacije">
      {error && <div className="alert alert-error" role="alert">{error}</div>}
      {!locations && !error && <CardSkeletons />}
      {locations?.length === 0 && (
        <Empty text="Još nemate omiljenih lokacija.">
          <Link className="btn" to="/locations">Pogledajte lokacije</Link>
        </Empty>
      )}
      <div className="location-grid">
        {locations?.map(location => (
          <article className="card location-card" key={location.id}>
            <Link className="location-photo" to={`/locations/${location.id}`}>
              {location.has_image && (
                <img src={locationImageUrl(location.id)} alt="" className="location-cover" />
              )}
              <h2>{location.name}</h2>
            </Link>
            <div className="location-body">
              <ul className="location-meta">
                <li><Icon name="water" />{location.water_type}</li>
                <li><Icon name="level" />{DIFFICULTY_LABELS[location.difficulty]}</li>
              </ul>
            </div>
            <div className="location-card-foot">
              <AuthorLink author={location.author} />
              <FavoriteButton location={{ ...location, is_favorite: true }} onRemove={remove} />
            </div>
          </article>
        ))}
      </div>
    </Page>
  )
}
