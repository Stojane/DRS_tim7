import { useEffect, useRef, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import api, { errorMessage } from '../api/client'
import AuthorAvatar from '../components/AuthorAvatar'
import Catches from '../components/Catches'
import Comments from '../components/Comments'
import ConfirmDialog from '../components/ConfirmDialog'
import FavoriteButton from '../components/FavoriteButton'
import FollowButton from '../components/FollowButton'
import ForecastPanel from '../components/ForecastPanel'
import Icon from '../components/Icon'
import Page from '../components/Page'
import PhotoZoom from '../components/PhotoZoom'
import RatingStars from '../components/RatingStars'
import { ROLES } from '../constants'
import { useAuth } from '../context/AuthContext'
import { DIFFICULTY_LABELS, formatDuration, locationImageUrl } from '../utils/locations'
import { showToast } from '../utils/toast'
import '../components/authors.css'
import './locations.css'

const BACK = { to: '/locations', text: 'Nazad na lokacije' }

export default function LocationDetail() {
  const { id } = useParams()
  const { user } = useAuth()
  const navigate = useNavigate()

  const [location, setLocation] = useState(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [deleting, setDeleting] = useState(false)
  const dialog = useRef(null)

  useEffect(() => {
    setLoading(true)
    setError('')
    setLocation(null)

    api.get(`/locations/${id}`)
      .then(res => setLocation(res.data))
      .catch(err => setError(errorMessage(err)))
      .finally(() => setLoading(false))
  }, [id])

  async function deleteLocation() {
    setDeleting(true)
    setError('')

    try {
      await api.delete(`/locations/${id}`)
      showToast('Lokacija je obrisana.')
      navigate('/locations')
    } catch (err) {
      setError(errorMessage(err))
      setDeleting(false)
      dialog.current?.close()
    }
  }

  if (!location) {
    return (
      <Page title={loading ? 'Učitavanje lokacije...' : 'Lokacija'} back={BACK}>
        {error && <div className="alert alert-error">{error}</div>}
      </Page>
    )
  }

  const isOwner =
    user?.role === ROLES.AUTHOR && user.id === location.user_id

  const facts = [
    ['water', 'Tip vode', location.water_type],
    ['season', 'Sezona', location.season],
    ['sun', 'Doba dana', location.time_of_day],
    ['clock', 'Trajanje izleta', formatDuration(location.trip_duration_minutes)],
    ['level', 'Težina', DIFFICULTY_LABELS[location.difficulty]],
    ['people', 'Broj ribolovaca', location.recommended_anglers],
  ]

  const labels = [
    ['Noćni ribolov', location.night_fishing],
    ['Besplatno', location.free],
    ['Pogodno za decu', location.child_friendly],
    ['Potrebna dozvola', location.permit_required, 'warning'],
  ]

  const { author } = location

  return (
    <Page
      title={location.name}
      back={BACK}
      actions={isOwner && (
        <>
          <Link className="btn on-dark" to={`/locations/${id}/edit`}>Izmeni</Link>
          <button className="btn danger-outline" onClick={() => dialog.current.showModal()}>Obriši</button>
        </>
      )}
    >
      {error && <div className="alert alert-error">{error}</div>}

      <section className="card location-detail">
        {location.has_image && (
          <PhotoZoom src={locationImageUrl(location.id)} alt={location.name} />
        )}

        <div className="location-side">
          <RatingStars location={location} />
          <FavoriteButton location={location} />
          <FollowButton location={location} />
          <div className="location-author">
            <AuthorAvatar author={author} />
            <span>
              <small>Autor</small>
              <Link to={`/authors/${author.id}`}>{author.first_name} {author.last_name}</Link>
            </span>
          </div>
          <div className="location-author">
            <span className="initials" aria-hidden="true"><Icon name="pin" /></span>
            <span><small>Geografska širina i dužina</small>{location.latitude}, {location.longitude}</span>
          </div>
        </div>
      </section>

      <section className="card location-about">
        <dl className="location-facts">
          {facts.map(([icon, label, value]) => (
            <div key={label}>
              <Icon name={icon} />
              <dt>{label}</dt>
              <dd>{value}</dd>
            </div>
          ))}
        </dl>

        <div className="location-texts">
          <div>
            <h2><Icon name="fish" />Ciljne ribe</h2>
            <ul className="fish-list">
              {location.target_fish.map(fish => <li key={fish}>{fish}</li>)}
            </ul>
          </div>
          <div>
            <h2><Icon name="tackle" />Oprema i mamci</h2>
            <p>{location.equipment_bait}</p>
          </div>
          <div>
            <h2><Icon name="hook" />Tehnika ribolova</h2>
            <p>{location.technique}</p>
          </div>
        </div>

        <ul className="location-labels">
          {labels.map(([label, value, yesIcon = 'check']) => (
            <li key={label} className={value ? yesIcon : ''}>
              <Icon name={value ? yesIcon : 'cross'} />{label}: {value ? 'Da' : 'Ne'}
            </li>
          ))}
        </ul>
      </section>

      <ForecastPanel key={`forecast-${location.id}`} locationId={location.id} />
      <Catches key={`catches-${location.id}`} location={location} />
      <Comments key={location.id} locationId={location.id} />

      <ConfirmDialog ref={dialog} title="Obrisati lokaciju?" confirmText="Obriši lokaciju"
        busy={deleting} onConfirm={deleteLocation}>
        Trajno ćete obrisati lokaciju <strong>{location.name}</strong>, sa svim ulovima, ocenama i komentarima.
      </ConfirmDialog>
    </Page>
  )
}
