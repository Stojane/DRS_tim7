import { useEffect, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import api, { errorMessage } from '../api/client'
import FileInput from '../components/FileInput'
import Page from '../components/Page'
import { useAuth } from '../context/AuthContext'
import { DIFFICULTY_LABELS, locationImageUrl, validateLocationForm, WATER_TYPES } from '../utils/locations'
import { showErrors } from '../utils/formErrors'
import { showToast } from '../utils/toast'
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
  const [preview, setPreview] = useState(null)
  const [hasImage, setHasImage] = useState(false)
  const [errors, setErrors] = useState({})
  const [error, setError] = useState('')
  const [loadError, setLoadError] = useState('')
  const [loading, setLoading] = useState(Boolean(id))
  const [saving, setSaving] = useState(false)

  useEffect(() => {
    setForm(initialForm)
    setImage(null)
    setPreview(null)
    setHasImage(false)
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
        setHasImage(data.has_image)
      })
      .catch(err => setLoadError(errorMessage(err)))
      .finally(() => setLoading(false))
  }, [id, user.id])

  useEffect(() => () => {
    if (preview) URL.revokeObjectURL(preview)
  }, [preview])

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
    const formElement = event.currentTarget

    const { values, errors: invalid } = validateLocationForm(form)

    if (!hasImage && !image) {
      invalid.image = 'Izaberite sliku lokacije.'
    }

    if (image && !['image/jpeg', 'image/png'].includes(image.type)) {
      invalid.image = 'Dozvoljene su JPG i PNG slike.'
    }

    if (image && image.size > 5 * 1024 * 1024) {
      invalid.image = 'Slika može imati najviše 5 MB.'
    }

    showErrors(formElement, () => setErrors(invalid))

    if (Object.keys(invalid).length) return

    setSaving(true)
    setError('')

    // Podaci i slika idu u istom zahtevu, pa se čuvaju zajedno ili nikako.
    const body = new FormData()
    body.append('data', JSON.stringify(values))
    if (image) body.append('image', image)

    try {
      const { data } = id
        ? await api.put(`/locations/${id}`, body)
        : await api.post('/locations', body)

      showToast(id ? 'Izmene su sačuvane.' : 'Lokacija je dodata.')
      navigate(`/locations/${data.id}`)
    } catch (err) {
      showErrors(formElement, () => {
        setErrors(err.response?.data?.errors || {})
        setError(errorMessage(err))
      })
    } finally {
      setSaving(false)
    }
  }

  function field(name, label, options = {}) {
    const props = {
      id: name, name, value: form[name], onChange: change,
      'aria-invalid': Boolean(errors[name]),
      'aria-describedby': errors[name] ? name + '-error' : undefined,
    }
    return (
      <div className="field">
        <label htmlFor={name}>{label}</label>

        {name === 'difficulty' ? (
          <select {...props}>
            <option value="">Izaberite težinu</option>
            {Object.entries(DIFFICULTY_LABELS).map(([value, text]) => (
              <option key={value} value={value}>{text}</option>
            ))}
          </select>
        ) : ['equipment_bait', 'technique'].includes(name) ? (
          <textarea {...props} rows={4} />
        ) : (
          <input {...props} {...options} />
        )}

        {errors[name] && <span className="error" id={name + '-error'}>{errors[name]}</span>}
      </div>
    )
  }

  const title = id ? 'Izmena lokacije' : 'Nova lokacija'
  const back = id
    ? { to: `/locations/${id}`, text: 'Nazad na lokaciju' }
    : { to: '/locations', text: 'Nazad na lokacije' }

  if (loading) {
    return <Page title={title} back={back}><p className="card">Učitavanje...</p></Page>
  }

  if (loadError) {
    return (
      <Page title={title} back={back}>
        <div className="alert alert-error">{loadError}</div>
      </Page>
    )
  }

  const shownImage = preview || (hasImage ? locationImageUrl(id) : null)

  return (
    <Page title={title} back={back}>
      <form className="card location-form" onSubmit={save} noValidate>
        <fieldset>
          <legend>Osnovni podaci</legend>
          {field('name', 'Naziv lokacije')}
          <div className="row">
            {field('latitude', 'Geografska širina', {
              type: 'number', step: 'any', min: -90, max: 90,
            })}
            {field('longitude', 'Geografska dužina', {
              type: 'number', step: 'any', min: -180, max: 180,
            })}
          </div>
          <div className="row">
            {field('water_type', 'Tip vode', {
              list: 'water-types', placeholder: 'Izaberite ili upišite',
            })}
            <datalist id="water-types">
              {WATER_TYPES.map(type => <option key={type} value={type} />)}
            </datalist>
            {field('target_fish', 'Ciljne ribe (odvojene zarezom)')}
          </div>
        </fieldset>

        <fieldset>
          <legend>Kada i za koga</legend>
          <div className="row">
            {field('season', 'Sezona')}
            {field('time_of_day', 'Doba dana')}
          </div>
          <div className="row">
            {field('trip_duration_minutes', 'Trajanje izleta (minuti)', {
              type: 'number', min: 1, step: 1,
            })}
            {field('difficulty', 'Težina ribolova')}
            {field('recommended_anglers', 'Preporučeni broj ribolovaca', {
              type: 'number', min: 1, step: 1,
            })}
          </div>
        </fieldset>

        <fieldset>
          <legend>Kako se peca</legend>
          <div className="row">
            {field('equipment_bait', 'Oprema i mamci')}
            {field('technique', 'Koraci / tehnika ribolova')}
          </div>
        </fieldset>

        <fieldset>
          <legend>Slika i oznake</legend>
          <div className="image-field">
            {shownImage
              ? <img src={shownImage} alt="Pregled slike lokacije" onError={() => setPreview(null)} />
              : <div className="image-empty">Ovde će se videti slika</div>}
            <div className="field">
              <label htmlFor="image">Slika lokacije (JPG/PNG, do 5 MB)</label>
              <FileInput id="image" file={image} invalid={Boolean(errors.image)} onChange={file => {
                setImage(file)
                setPreview(file && URL.createObjectURL(file))
                setErrors(previous => ({ ...previous, image: undefined }))
              }} />
              {hasImage && !image && (
                <small className="muted">Ako ne izaberete novu, ostaje postojeća slika.</small>
              )}
              {errors.image && <span className="error" id="image-error">{errors.image}</span>}
            </div>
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
        </fieldset>

        {error && <div className="alert alert-error" role="alert">{error}</div>}

        <div className="user-actions">
          <Link className="btn secondary" to={back.to}>Odustani</Link>
          <button className="btn" type="submit" disabled={saving}>
            {saving ? 'Čuvanje…' : 'Sačuvaj'}
          </button>
        </div>
      </form>
    </Page>
  )
}
