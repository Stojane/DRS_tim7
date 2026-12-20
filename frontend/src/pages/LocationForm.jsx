import { useEffect, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import api, { errorMessage } from '../api/client'
import { useAuth } from '../context/AuthContext'
import { DIFFICULTY_LABELS, validateLocationForm } from '../utils/locations'
import './locations.css'

const initialForm = {
  name: '',
  latitude: '',
  longitude: '',
  water_type: '',
  target_fish: '',
  season: '',
  time_of_day: '',
  trip_duration_minutes: '',
  difficulty: '',
  recommended_anglers: '',
  equipment_bait: '',
  technique: '',
  night_fishing: false,
  free: false,
  child_friendly: false,
  permit_required: false,
}

export default function LocationForm() {
  const { id } = useParams()
  const { user } = useAuth()
  const navigate = useNavigate()

  const [form, setForm] = useState(initialForm)
  const [image, setImage] = useState(null)
  const [savedId, setSavedId] = useState(null)
  const [errors, setErrors] = useState({})
  const [error, setError] = useState('')
  const [loadError, setLoadError] = useState('')
  const [loading, setLoading] = useState(Boolean(id))
  const [saving, setSaving] = useState(false)

  useEffect(() => {
    setForm(initialForm)
    setImage(null)
    setSavedId(null)
    setErrors({})
    setError('')
    setLoadError('')

    if (!id) {
      setLoading(false)
      return
    }

    setLoading(true)

    api.get(`/locations/${id}`)
      .then(({ data }) => {
        if (data.user_id !== user.id) {
          setLoadError('Možete izmeniti samo svoju lokaciju.')
          return
        }

        const fields = {}

        for (const key of Object.keys(initialForm)) {
          if (key === 'target_fish') {
            fields[key] = data[key].join(', ')
          } else if (typeof initialForm[key] === 'string') {
            fields[key] = String(data[key])
          } else {
            fields[key] = data[key]
          }
        }

        setForm(fields)
      })
      .catch(err => setLoadError(errorMessage(err)))
      .finally(() => setLoading(false))
  }, [id, user.id])

  function change(event) {
    const { name, value, type, checked } = event.target

    setForm(previous => ({
      ...previous,
      [name]: type === 'checkbox' ? checked : value,
    }))

    setErrors(previous => ({ ...previous, [name]: undefined }))
    setError('')
  }

  async function save(event) {
    event.preventDefault()

    const { values, errors: invalid } = validateLocationForm(form)

    if (!id && !image) {
      invalid.image = 'Izaberite sliku lokacije.'
    }

    if (image && !['image/jpeg', 'image/png'].includes(image.type)) {
      invalid.image = 'Dozvoljene su JPG i PNG slike.'
    }

    if (image && image.size > 5 * 1024 * 1024) {
      invalid.image = 'Slika može imati najviše 5 MB.'
    }

    setErrors(invalid)

    if (Object.keys(invalid).length) return

    setSaving(true)
    setError('')

    let locationId = id || savedId
    let fieldsSaved = false

    try {
      if (locationId) {
        await api.put(`/locations/${locationId}`, values)
      } else {
        const { data } = await api.post('/locations', values)
        locationId = data.id
        setSavedId(locationId)
      }

      fieldsSaved = true

      if (image) {
        const upload = new FormData()
        upload.append('image', image)

        await api.put(`/locations/${locationId}/image`, upload)
      }

      navigate(`/locations/${locationId}`)
    } catch (err) {
      setErrors(err.response?.data?.errors || {})
      setError(
        fieldsSaved
          ? `Podaci su sačuvani, ali slika nije postavljena. ${errorMessage(err)}`
          : errorMessage(err)
      )
    } finally {
      setSaving(false)
    }
  }

  function field(name, label, options = {}) {
    return (
      <div className="field">
        <label htmlFor={name}>{label}</label>

        {name === 'difficulty' ? (
          <select id={name} name={name}
            value={form[name]} onChange={change}>
            <option value="">Izaberite težinu</option>
            {Object.entries(DIFFICULTY_LABELS).map(([value, text]) => (
              <option key={value} value={value}>{text}</option>
            ))}
          </select>
        ) : ['equipment_bait', 'technique'].includes(name) ? (
          <textarea id={name} name={name} rows={4}
            value={form[name]} onChange={change} />
        ) : (
          <input id={name} name={name}
            value={form[name]} onChange={change} {...options} />
        )}

        {errors[name] && <span className="error">{errors[name]}</span>}
      </div>
    )
  }

  if (loading) {
    return <main className="page">Učitavanje...</main>
  }

  if (loadError) {
    return (
      <main className="page">
        <div className="alert alert-error">{loadError}</div>
        <Link to="/locations">Nazad na lokacije</Link>
      </main>
    )
  }

  return (
    <main className="page">
      <form className="card form-card" onSubmit={save} noValidate>
        <h2>{id ? 'Izmena lokacije' : 'Nova lokacija'}</h2>

        {field('name', 'Naziv lokacije')}
        <div className="row">
          {field('latitude', 'Geografska širina', {
            type: 'number', step: 'any', min: -90, max: 90,
          })}
          {field('longitude', 'Geografska dužina', {
            type: 'number', step: 'any', min: -180, max: 180,
          })}
        </div>

        {field('water_type', 'Tip vode')}
        {field('target_fish', 'Ciljne ribe (odvojene zarezom)')}
        {field('season', 'Sezona')}
        {field('time_of_day', 'Doba dana')}
        {field('trip_duration_minutes', 'Trajanje izleta (minuti)', {
          type: 'number', min: 1, step: 1,
        })}
        {field('difficulty', 'Težina ribolova')}
        {field('recommended_anglers', 'Preporučeni broj ribolovaca', {
          type: 'number', min: 1, step: 1,
        })}
        {field('equipment_bait', 'Oprema i mamci')}
        {field('technique', 'Koraci / tehnika ribolova')}

        <div className="field">
          <label htmlFor="image">Slika lokacije (JPG/PNG, do 5 MB)</label>
          <input
            id="image"
            type="file"
            accept="image/jpeg,image/png"
            onChange={event => {
              setImage(event.target.files[0] || null)
              setErrors(previous => ({ ...previous, image: undefined }))
            }}
          />
          {errors.image && <span className="error">{errors.image}</span>}
        </div>

        <div className="location-checkboxes">
          {[
            ['night_fishing', 'Noćni ribolov'],
            ['free', 'Besplatno'],
            ['child_friendly', 'Pogodno za decu'],
            ['permit_required', 'Potrebna dozvola'],
          ].map(([name, label]) => (
            <label key={name}>
              <input type="checkbox" name={name}
                checked={form[name]} onChange={change} />
              {label}
            </label>
          ))}
        </div>

        {error && <div className="alert alert-error">{error}</div>}

        <div className="location-actions">
          <button className="btn" type="submit" disabled={saving}>
            {saving ? 'Čuvanje...' : 'Sačuvaj'}
          </button>
          <Link to="/locations">Odustani</Link>
        </div>
      </form>
    </main>
  )
}