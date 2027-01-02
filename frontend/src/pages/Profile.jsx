import { useState } from 'react'
import api, { errorMessage } from '../api/client'
import AuthorRequestButton from '../components/AuthorRequestButton'
import Page from '../components/Page'
import ProfilePhoto from '../components/ProfilePhoto'
import { GENDERS, ROLE_LABELS, ROLES } from '../constants'
import { useAuth } from '../context/AuthContext'
import { showErrors } from '../utils/formErrors'
import { formatDate } from '../utils/time'
import { showToast } from '../utils/toast'
import { todayISO, validateProfileFields } from '../utils/validation'
import './users.css'

function profileFields(user) {
  const { first_name, last_name, email, birth_date, gender, country, street, street_number } = user
  return { first_name, last_name, email, birth_date, gender, country, street, street_number }
}

export default function Profile() {
  const { user, refreshUser } = useAuth()
  const [form, setForm] = useState(() => profileFields(user))
  const [errors, setErrors] = useState({})
  const [error, setError] = useState('')
  const [saving, setSaving] = useState(false)
  const changed = Object.keys(form).some((key) => form[key] !== user[key])

  function change(event) {
    const { name, value } = event.target
    setForm({ ...form, [name]: value })
    setErrors({ ...errors, [name]: undefined })
    setError('')
  }

  function cancel() {
    setForm(profileFields(user))
    setErrors({})
    setError('')
  }

  async function save(event) {
    event.preventDefault()
    const formElement = event.currentTarget
    const invalid = validateProfileFields(form)
    showErrors(formElement, () => setErrors(invalid))
    if (Object.keys(invalid).length) return
    setSaving(true)
    try {
      const { data } = await api.put('/users/me', form)
      setForm(profileFields(data))
      await refreshUser()
      showToast('Izmene su sačuvane.')
    } catch (err) {
      showErrors(formElement, () => {
        setErrors(err.response?.data?.errors || {})
        setError(errorMessage(err))
        setSaving(false) // polja moraju biti otključana da bi primila fokus
      })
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
    <Page title="Moj profil">
      <div className="profile-layout">
        <section className="card profile-summary">
          <ProfilePhoto user={user} />
          <h2>{user.first_name} {user.last_name}</h2>
          <span className={`user-role ${user.role}`}>{ROLE_LABELS[user.role]}</span>
          <p className="muted">Član od {formatDate(user.created_at)}</p>
          {user.role === ROLES.FISHERMAN && <AuthorRequestButton />}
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
          <div className="user-actions">
            {changed && <button className="btn secondary" type="button" onClick={cancel} disabled={saving}>Odustani</button>}
            <button className="btn" type="submit" disabled={saving || !changed}>
              {saving ? 'Čuvanje…' : 'Sačuvaj izmene'}
            </button>
          </div>
        </form>
      </div>
    </Page>
  )
}
