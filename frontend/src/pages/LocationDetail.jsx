import { useEffect, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import api, { errorMessage } from '../api/client'
import Comments from '../components/Comments'
import FavoriteButton from '../components/FavoriteButton'
import RatingStars from '../components/RatingStars'
import { ROLES } from '../constants'
import { useAuth } from '../context/AuthContext'
import { DIFFICULTY_LABELS, locationImageUrl } from '../utils/locations'
import './locations.css'

export default function LocationDetail() {
  const { id } = useParams()
  const { user } = useAuth()
  const navigate = useNavigate()

  const [location, setLocation] = useState(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [deleting, setDeleting] = useState(false)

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
    if (!window.confirm('Da li želite da obrišete ovu lokaciju?')) return

    setDeleting(true)
    setError('')

    try {
      await api.delete(`/locations/${id}`)
      navigate('/locations')
    } catch (err) {
      setError(errorMessage(err))
      setDeleting(false)
    }
  }

  if (loading) {
    return <main className="page">Učitavanje lokacije...</main>
  }

  if (!location) {
    return (
      <main className="page">
        <div className="alert alert-error">{error}</div>
        <Link to="/locations">Nazad na lokacije</Link>
      </main>
    )
  }

  const isOwner =
    user?.role === ROLES.AUTHOR && user.id === location.user_id

  const fields = [
    ['Autor', `${location.author.first_name} ${location.author.last_name}`],
    ['Geografska širina', location.latitude],
    ['Geografska dužina', location.longitude],
    ['Tip vode', location.water_type],
    ['Ciljne ribe', location.target_fish.join(', ')],
    ['Sezona', location.season],
    ['Doba dana', location.time_of_day],
    ['Trajanje izleta', `${location.trip_duration_minutes} min`],
    ['Težina', DIFFICULTY_LABELS[location.difficulty]],
    ['Preporučeni broj ribolovaca', location.recommended_anglers],
    ['Oprema i mamci', location.equipment_bait],
    ['Tehnika ribolova', location.technique],
    ['Noćni ribolov', location.night_fishing ? 'Da' : 'Ne'],
    ['Besplatno', location.free ? 'Da' : 'Ne'],
    ['Pogodno za decu', location.child_friendly ? 'Da' : 'Ne'],
    ['Potrebna dozvola', location.permit_required ? 'Da' : 'Ne'],
  ]

  return (
    <main className="page">
      <Link className="back-link" to="/locations">Nazad na lokacije</Link>

      <div className="location-heading">
        <h1>{location.name}</h1>
        {isOwner && (
          <div className="location-actions">
            <Link className="btn" to={`/locations/${id}/edit`}>
              Izmeni
            </Link>
            <button
              className="btn danger-outline"
              onClick={deleteLocation}
              disabled={deleting}
            >
              {deleting ? 'Brisanje...' : 'Obriši'}
            </button>
          </div>
        )}
      </div>

      {error && <div className="alert alert-error">{error}</div>}

      <section className="card location-detail">
        {location.has_image && (
          <img
            src={locationImageUrl(location.id)}
            alt={location.name}
            className="location-detail-image"
          />
        )}

        <div className="location-detail-body">
          <div className="location-feedback" key={location.id}>
            <RatingStars location={location} />
            <FavoriteButton location={location} />
          </div>

          <dl className="location-info">
            {fields.map(([label, value]) => (
              <div key={label}>
                <dt>{label}</dt>
                <dd>{value}</dd>
              </div>
            ))}
          </dl>
        </div>
      </section>
      <Comments key={location.id} locationId={location.id} />
    </main>
  )
}