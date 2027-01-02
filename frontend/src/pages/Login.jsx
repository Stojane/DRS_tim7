// Prijava korisnika
import { useState } from 'react'
import { Link, Navigate, useLocation, useNavigate } from 'react-router-dom'
import { errorMessage } from '../api/client'
import PasswordInput from '../components/PasswordInput'
import Scene from '../components/Scene'
import { useAuth } from '../context/AuthContext'
import { showErrors } from '../utils/formErrors'
import { validateEmail } from '../utils/validation'

export default function Login() {
  const { user, loading, login } = useAuth()
  const navigate = useNavigate()
  const location = useLocation()
  // Posle uspesne registracije Register salje {registered, email}
  const registered = location.state?.registered
  const [email, setEmail] = useState(location.state?.email || '')
  const [password, setPassword] = useState('')
  const [errors, setErrors] = useState({})
  const [serverError, setServerError] = useState('')
  const [submitting, setSubmitting] = useState(false)

  // Vec prijavljen korisnik ide na pocetnu
  if (loading) return <div className="wrap loading">Učitavanje...</div>
  if (user) return <Navigate to="/" replace />

  async function handleSubmit(e) {
    e.preventDefault()
    const form = e.currentTarget
    setServerError('')

    const errs = {}
    const emailError = validateEmail(email)
    if (emailError) errs.email = emailError
    if (!password) errs.password = 'Lozinka je obavezno polje.'
    showErrors(form, () => setErrors(errs))
    if (Object.keys(errs).length > 0) return

    setSubmitting(true)
    try {
      await login(email.trim(), password)
      navigate('/', { replace: true })
    } catch (err) {
      // 401 = pogresni podaci, 429 = nalog privremeno blokiran (poruka sa servera kaze koliko minuta)
      setErrors(err.response?.data?.errors || {})
      setServerError(errorMessage(err))
      setPassword('')
      form.elements.password.focus()
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <main className="auth">
      <div className="auth-picture"><Scene /></div>
      <div className="card form-card">
        <h2>Prijava</h2>
        <p className="form-intro">Prijavite se da vidite lokacije i ocene drugih ribolovaca.</p>
        {registered && !serverError && (
          <div className="alert alert-success">Registracija je uspešna. Sada se možete prijaviti.</div>
        )}
        {serverError && <div className="alert alert-error" role="alert">{serverError}</div>}

        <form onSubmit={handleSubmit} noValidate>
          <div className="field">
            <label htmlFor="email">Email</label>
            <input
              id="email"
              type="email"
              autoComplete="email"
              value={email}
              aria-invalid={Boolean(errors.email)}
              aria-describedby={errors.email ? 'email-error' : undefined}
              onChange={(e) => { setEmail(e.target.value); setErrors((x) => ({ ...x, email: undefined })) }}
            />
            {errors.email && <span className="error" id="email-error">{errors.email}</span>}
          </div>
          <div className="field">
            <label htmlFor="password">Lozinka</label>
            <PasswordInput
              id="password"
              autoComplete="current-password"
              value={password}
              aria-invalid={Boolean(errors.password)}
              aria-describedby={errors.password ? 'password-error' : undefined}
              onChange={(e) => { setPassword(e.target.value); setErrors((x) => ({ ...x, password: undefined })) }}
            />
            {errors.password && <span className="error" id="password-error">{errors.password}</span>}
          </div>

          <button className="btn" type="submit" disabled={submitting}>
            {submitting ? 'Prijava…' : 'Prijavi se'}
          </button>
        </form>

        <p className="muted">
          Nemate nalog? <Link to="/register">Registrujte se</Link>
        </p>
      </div>
    </main>
  )
}
