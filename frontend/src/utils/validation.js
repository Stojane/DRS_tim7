// Validacija na klijentu. Pravila su ista kao na serveru (backend/app/utils/validation.py),
// da korisnik odmah vidi gresku. Server svakako proverava ponovo.
import { GENDERS } from '../constants'

const EMAIL_RE = /^[^@\s]+@[^@\s]+\.[^@\s]+$/

// Danasnji datum kao 'GGGG-MM-DD' po lokalnom vremenu (toISOString bi dao UTC datum)
export function todayISO() {
  const d = new Date()
  const pad = (n) => String(n).padStart(2, '0')
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`
}

export function validatePassword(password) {
  if (!password || password.length < 8) return 'Lozinka mora imati najmanje 8 karaktera.'
  if (password.length > 128) return 'Lozinka može imati najviše 128 karaktera.'
  if (!/[A-Za-z]/.test(password) || !/\d/.test(password)) {
    return 'Lozinka mora sadržati bar jedno slovo i bar jednu cifru.'
  }
  return null
}

export function validateEmail(email) {
  const v = (email || '').trim()
  if (!v) return 'Email je obavezno polje.'
  if (v.length > 120 || !EMAIL_RE.test(v)) return 'Email nije u ispravnom formatu.'
  return null
}

// 8 podataka profila (isto za registraciju i izmenu profila). Vraca {polje: poruka}.
export function validateProfileFields(data) {
  const errors = {}

  const textFields = [
    ['first_name', 'Ime', 50],
    ['last_name', 'Prezime', 50],
    ['country', 'Država', 60],
    ['street', 'Ulica', 100],
    ['street_number', 'Broj', 10],
  ]
  for (const [key, label, maxLen] of textFields) {
    const v = (data[key] || '').trim()
    if (!v) errors[key] = `${label} je obavezno polje.`
    else if (v.length > maxLen) errors[key] = `${label} može imati najviše ${maxLen} karaktera.`
  }

  const emailError = validateEmail(data.email)
  if (emailError) errors.email = emailError

  // input type="date" vraca 'GGGG-MM-DD'
  const birth = data.birth_date
  if (!birth) {
    errors.birth_date = 'Datum rođenja je obavezno polje.'
  } else {
    const today = todayISO()
    const [y, m, d] = birth.split('-').map(Number)
    const parsed = new Date(y, m - 1, d)
    const realDate = parsed.getFullYear() === y && parsed.getMonth() === m - 1 && parsed.getDate() === d
    if (!/^\d{4}-\d{2}-\d{2}$/.test(birth) || !realDate) errors.birth_date = 'Datum rođenja mora biti u formatu GGGG-MM-DD.'
    else if (birth >= today) errors.birth_date = 'Datum rođenja mora biti u prošlosti.'
    else if (Number(birth.slice(0, 4)) < 1900) errors.birth_date = 'Datum rođenja nije ispravan.'
  }

  if (!Object.keys(GENDERS).includes(data.gender)) errors.gender = 'Izaberite pol.'

  return errors
}
