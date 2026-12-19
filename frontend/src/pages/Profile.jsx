import { useState } from 'react'
import api, { errorMessage } from '../api/client'
import ProfilePhoto from '../components/ProfilePhoto'
import { GENDERS, ROLE_LABELS, ROLES } from '../constants'
import { useAuth } from '../context/AuthContext'
import { todayISO, validateProfileFields } from '../utils/validation'
import './users.css'

// Dimitrijeva komponenta se uključuje čim stigne u zajedničku granu.
const authorButtons = import.meta.glob('../components/AuthorRequestButton.jsx', { eager: true })
const AuthorRequestButton = authorButtons['../components/AuthorRequestButton.jsx']?.default

function profileFields(user) {
  const { first_name, last_name, email, birth_date, gender, country, street, street_number } = user
  return { first_name, last_name, email, birth_date, gender, country, street, street_number }
}

export default function Profile() {
  const { user, refreshUser } = useAuth()
  const [form, setForm] = useState(() => profileFields(user))
  const [errors, setErrors] = useState({})
  const [error, setError] = useState('')
  const [saved, setSaved] = useState(false)
  const [saving, setSaving] = useState(false)
  const changed = Object.keys(form).some((key) => form[key] !== user[key])

  function change(event) {
    const { name, value } = event.target
    setForm({ ...form, [name]: value })
    setErrors({ ...errors, [name]: undefined })
    setError('')
    setSaved(false)
  }

  function cancel() {
    setForm(profileFields(user))
    setErrors({})
    setError('')
    setSaved(false)
  }

  async function save(event) {
    event.preventDefault()
    const invalid = validateProfileFields(form)
    setErrors(invalid)
    if (Object.keys(invalid).length) return
    setSaving(true)
    try {
      const { data } = await api.put('/users/me', form)
      setForm(profileFields(data))
      await refreshUser()
      setSaved(true)
    } catch (err) {
      setErrors(err.response?.data?.errors || {})
      setError(errorMessage(err))
    } finally {
      setSaving(false)
    }
  }

  function field(name, label, options = {}) {
    const props = {
      id: name, name, value: form[name], onChange: change, required: true,
      'aria-invalid': Boolean(errors[name]),
      'aria-describedby': errors[name] ? name + '-error' : undefined,
    }
    return (
      <div className="field">
        <label htmlFor={name}>{label}</label>
        {name === 'gender' ? (
          <select {...props}>
            {Object.entries(GENDERS).map(([value, text]) => (
              <option key={value} value={value}>{text}</option>
            ))}
          </select>
        ) : <input {...props} {...options} />}
        {errors[name] && <span className="error" id={name + '-error'}>{errors[name]}</span>}
      </div>
    )
  }

  return (
    <main className="page users-page">
      <h1>Moj profil</h1>
      <div className="profile-layout">
        <section className="card profile-summary">
          <ProfilePhoto user={user} />
          <h2>{user.first_name} {user.last_name}</h2>
          <span className="user-role">{ROLE_LABELS[user.role]}</span>
          <p className="muted">Član od {new Date(user.created_at).toLocaleDateString('sr-Latn-RS')}</p>
          {user.role === ROLES.FISHERMAN && AuthorRequestButton && <AuthorRequestButton />}
        </section>
        <form className="card profile-form" onSubmit={save} noValidate>
          <h2>Lični podaci</h2>
          <fieldset disabled={saving}>
            <div className="row">
              {field('first_name', 'Ime', { autoComplete: 'given-name' })}
              {field('last_name', 'Prezime', { autoComplete: 'family-name' })}
            </div>
            {field('email', 'Email', { type: 'email', autoComplete: 'email' })}
            <div className="row">
              {field('birth_date', 'Datum rođenja', { type: 'date', min: '1900-01-01', max: todayISO() })}
              {field('gender', 'Pol')}
            </div>
            {field('country', 'Država', { autoComplete: 'country-name' })}
            <div className="row">
              {field('street', 'Ulica', { autoComplete: 'address-line1' })}
              {field('street_number', 'Broj')}
            </div>
          </fieldset>
          {error && <div className="alert alert-error" role="alert">{error}</div>}
          {saved && <div className="alert alert-success" role="status">Izmene su sačuvane.</div>}
          <div className="user-actions">
            {changed && <button className="btn secondary" type="button" onClick={cancel} disabled={saving}>Odustani</button>}
            <button className="btn" type="submit" disabled={saving || !changed}>
              {saving ? 'Čuvanje…' : 'Sačuvaj izmene'}
            </button>
          </div>
        </form>
      </div>
    </main>
  )
}
