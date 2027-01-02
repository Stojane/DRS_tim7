// Registracija korisnika
import { useState } from 'react'
import { Link, Navigate, useNavigate } from 'react-router-dom'
import api, { errorMessage } from '../api/client'
import { GENDERS } from '../constants'
import PasswordInput from '../components/PasswordInput'
import Scene from '../components/Scene'
import { useAuth } from '../context/AuthContext'
import { showErrors } from '../utils/formErrors'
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
    const formElement = e.currentTarget
    setServerError('')

    const errs = validate()
    showErrors(formElement, () => setErrors(errs))
    if (Object.keys(errs).length > 0) return

    // password_confirm se ne salje serveru; uloga se ne salje nikad (server uvek dodeli FISHERMAN)
    const { password_confirm: _, ...payload } = form
    setSubmitting(true)
    try {
      await api.post('/auth/register', payload)
      navigate('/login', { state: { registered: true, email: payload.email.trim().toLowerCase() } })
    } catch (err) {
      // 400/409: server vraca i greske po poljima
      showErrors(formElement, () => {
        setErrors(err.response?.data?.errors || {})
        setServerError(errorMessage(err))
      })
    } finally {
      setSubmitting(false)
    }
  }

  // Povezuje polje sa porukom o gresci, zbog crvenog okvira i citaca ekrana
  function errorProps(name) {
    return {
      'aria-invalid': Boolean(errors[name]),
      'aria-describedby': errors[name] ? name + '-error' : undefined,
    }
  }

  // Pomocna funkcija da ne ponavljamo isti JSX za svako polje
  function field(name, label, props = {}) {
    return (
      <div className="field">
        <label htmlFor={name}>{label}</label>
        <input id={name} name={name} value={form[name]} onChange={handleChange} {...errorProps(name)} {...props} />
        {errors[name] && <span className="error" id={name + '-error'}>{errors[name]}</span>}
      </div>
    )
  }

  function passwordField(name, label, hint) {
    return (
      <div className="field">
        <label htmlFor={name}>{label}</label>
        <PasswordInput id={name} name={name} value={form[name]} onChange={handleChange} autoComplete="new-password"
          {...errorProps(name)} />
        {errors[name] ? <span className="error" id={name + '-error'}>{errors[name]}</span> : hint && <small>{hint}</small>}
      </div>
    )
  }

  return (
    <main className="auth">
      <div className="auth-picture"><Scene /></div>
      <div className="card form-card">
        <h2>Registracija</h2>
        <p className="form-intro">Napravite nalog da ocenjujete lokacije i delite iskustva sa pecanja.</p>

        <form onSubmit={handleSubmit} noValidate>
          <fieldset>
            <legend>Nalog</legend>
            {field('email', 'Email', { type: 'email', autoComplete: 'email' })}
            <div className="row">
              {passwordField('password', 'Lozinka', 'Najmanje 8 karaktera, bar jedno slovo i jedna cifra.')}
              {passwordField('password_confirm', 'Ponovite lozinku')}
            </div>
          </fieldset>

          <fieldset>
            <legend>Lični podaci</legend>
            <div className="row">
              {field('first_name', 'Ime', { autoComplete: 'given-name' })}
              {field('last_name', 'Prezime', { autoComplete: 'family-name' })}
            </div>
            <div className="row">
              {field('birth_date', 'Datum rođenja', { type: 'date', max: todayISO() })}
              <div className="field">
                <label htmlFor="gender">Pol</label>
                <select id="gender" name="gender" value={form.gender} onChange={handleChange} {...errorProps('gender')}>
                  <option value="">Izaberite pol</option>
                  {Object.entries(GENDERS).map(([value, label]) => (
                    <option key={value} value={value}>{label}</option>
                  ))}
                </select>
                {errors.gender && <span className="error" id="gender-error">{errors.gender}</span>}
              </div>
            </div>
          </fieldset>

          <fieldset>
            <legend>Adresa</legend>
            {field('country', 'Država', { autoComplete: 'country-name' })}
            <div className="row">
              {field('street', 'Ulica', { autoComplete: 'address-line1' })}
              {field('street_number', 'Broj')}
            </div>
          </fieldset>

          {serverError && <div className="alert alert-error" role="alert">{serverError}</div>}
          <button className="btn" type="submit" disabled={submitting}>
            {submitting ? 'Slanje…' : 'Registruj se'}
          </button>
        </form>

        <p className="muted">
          Već imate nalog? <Link to="/login">Prijavite se</Link>
        </p>
      </div>
    </main>
  )
}
