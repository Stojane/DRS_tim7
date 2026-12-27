import { Link } from 'react-router-dom'
import { useAuth } from '../context/AuthContext'
import { DIFFICULTY_LABELS, formatDuration, locationImageUrl } from '../utils/locations'
import Icon from './Icon'

export default function LocationCard({ location }) {
  const { user } = useAuth()
  const { author } = location

  return (
    <article className="card location-card">
      <Link className="location-card-main" to={`/locations/${location.id}`}>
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
            <li className="location-rating">
              <Icon name="star" filled={location.rating_count > 0} />
              {location.rating_count > 0 ? (
                <span>
                  <strong>{location.average_rating.toLocaleString('sr-Latn-RS')}</strong> ({location.rating_count})
                </span>
              ) : 'Bez ocena'}
            </li>
            <li><Icon name="water" />{location.water_type}</li>
            <li><Icon name="season" />{location.season}</li>
            <li><Icon name="clock" />{formatDuration(location.trip_duration_minutes)}</li>
          </ul>
          <ul className="fish-list" aria-label="Ciljne ribe">
            {location.target_fish.map(fish => <li key={fish}>{fish}</li>)}
          </ul>
        </div>
      </Link>
      {author && (
        <div className="location-card-author">
          <Link to={`/authors/${author.id}`}>{author.first_name} {author.last_name}</Link>
        </div>
      )}
    </article>
  )
}
