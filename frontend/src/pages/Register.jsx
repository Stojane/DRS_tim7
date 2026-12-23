// Registracija korisnika
import { useState } from 'react'
import { Link, Navigate, useNavigate } from 'react-router-dom'
import api, { errorMessage } from '../api/client'
import { GENDERS } from '../constants'
import Scene from '../components/Scene'
import { useAuth } from '../context/AuthContext'
import { todayISO, validatePassword, validateProfileFields } from '../utils/validation'

const EMPTY_FORM = {
  first_name: '',
  last_name: '',
  email: '',
  password: '',
  password_confirm: '',
  birth_date: '',
  gender: '',
  country: '',
  street: '',
  street_number: '',
}

export default function Register() {
  const { user, loading } = useAuth()
  const navigate = useNavigate()
  const [form, setForm] = useState(EMPTY_FORM)
  const [errors, setErrors] = useState({})
  const [serverError, setServerError] = useState('')
  const [submitting, setSubmitting] = useState(false)

  // Prijavljen korisnik nema sta da trazi na registraciji
  if (loading) return <div className="wrap loading">Učitavanje...</div>
  if (user) return <Navigate to="/" replace />

  function handleChange(e) {
    const { name, value } = e.target
    setForm((f) => ({ ...f, [name]: value }))
    // Kad korisnik ispravlja polje, skloni gresku za to polje
    setErrors((errs) => ({ ...errs, [name]: undefined }))
  }

  function validate() {
    const errs = validateProfileFields(form)
    const passwordError = validatePassword(form.password)
    if (passwordError) errs.password = passwordError
    if (form.password_confirm !== form.password) errs.password_confirm = 'Lozinke se ne poklapaju.'
    return errs
  }

  async function handleSubmit(e) {
    e.preventDefault()
    setServerError('')

    const errs = validate()
    setErrors(errs)
    if (Object.keys(errs).length > 0) return

    // password_confirm se ne salje serveru; uloga se ne salje nikad (server uvek dodeli FISHERMAN)
    const { password_confirm: _, ...payload } = form
    setSubmitting(true)
    try {
      await api.post('/auth/register', payload)
      navigate('/login', { state: { registered: true, email: payload.email.trim().toLowerCase() } })
    } catch (err) {
      // 400/409: server vraca i greske po poljima
      setErrors(err.response?.data?.errors || {})
      setServerError(errorMessage(err))
    } finally {
      setSubmitting(false)
    }
  }

  // Pomocna funkcija da ne ponavljamo isti JSX za svako polje
  function field(name, label, props = {}) {
    return (
      <div className="field">
        <label htmlFor={name}>{label}</label>
        <input id={name} name={name} value={form[name]} onChange={handleChange} {...props} />
        {errors[name] && <span className="error">{errors[name]}</span>}
      </div>
    )
  }

  return (
    <main className="auth">
      <div className="auth-picture"><Scene /></div>
      <div className="card form-card">
        <h2>Registracija</h2>
        {serverError && <div className="alert alert-error">{serverError}</div>}

        <form onSubmit={handleSubmit} noValidate>
          <div className="row">
            {field('first_name', 'Ime', { autoComplete: 'given-name' })}
            {field('last_name', 'Prezime', { autoComplete: 'family-name' })}
          </div>
          {field('email', 'Email', { type: 'email', autoComplete: 'email' })}
          <div className="row">
            {field('password', 'Lozinka', { type: 'password', autoComplete: 'new-password' })}
            {field('password_confirm', 'Ponovite lozinku', { type: 'password', autoComplete: 'new-password' })}
          </div>
          <div className="row">
            {field('birth_date', 'Datum rođenja', { type: 'date', max: todayISO() })}
            <div className="field">
              <label htmlFor="gender">Pol</label>
              <select id="gender" name="gender" value={form.gender} onChange={handleChange}>
                <option value="">-- izaberite --</option>
                {Object.entries(GENDERS).map(([value, label]) => (
                  <option key={value} value={value}>{label}</option>
                ))}
              </select>
              {errors.gender && <span className="error">{errors.gender}</span>}
            </div>
          </div>
          {field('country', 'Država', { autoComplete: 'country-name' })}
          <div className="row">
            {field('street', 'Ulica', { autoComplete: 'address-line1' })}
            {field('street_number', 'Broj')}
          </div>

          <button className="btn" type="submit" disabled={submitting}>
            {submitting ? 'Slanje...' : 'Registruj se'}
          </button>
        </form>

        <p className="muted">
          Već imate nalog? <Link to="/login">Prijavite se</Link>
        </p>
      </div>
    </main>
  )
}
