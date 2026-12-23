import { API_URL } from '../api/client'

export const DIFFICULTY_LABELS = {
  BEGINNER: 'Početnik',
  INTERMEDIATE: 'Srednji',
  ADVANCED: 'Napredni',
}

export const WATER_TYPES = ['Reka', 'Jezero', 'Kanal', 'More', 'Šljunčara']

export function locationImageUrl(id) {
  return `${API_URL}/api/locations/${id}/image`
}

// 45 -> "45 min", 180 -> "3 h", 150 -> "2 h 30 min"
export function formatDuration(minutes) {
  const hours = Math.floor(minutes / 60)
  const rest = minutes % 60
  return [hours && `${hours} h`, rest && `${rest} min`].filter(Boolean).join(' ')
}

// Mala slova bez kvačica, pa pretraga "backa" pronalazi i "Bačka".
function plain(text) {
  return text.trim().toLowerCase().replaceAll('đ', 'dj').normalize('NFD').replace(/[\u0300-\u036f]/g, '')
}

// Opcije za padajući meni, bez ponavljanja ("Reka" i "reka" su ista opcija).
function options(values) {
  const unique = new Map()
  for (const value of values) {
    if (!unique.has(plain(value))) unique.set(plain(value), value)
  }
  return [...unique]
}

// Ponuđeni tipovi vode, a zatim i drugi tipovi koje su autori uneli.
export function waterOptions(locations) {
  return options([...WATER_TYPES, ...locations.map(location => location.water_type)])
}

export function fishOptions(locations) {
  return options(locations.flatMap(location => location.target_fish))
    .sort((first, second) => first[0].localeCompare(second[0]))
}

export function filterLocations(locations, { name, fish, water, difficulty }) {
  return locations.filter(location =>
    plain(location.name).includes(plain(name))
    && (!fish || location.target_fish.some(item => plain(item) === fish))
    && (!water || plain(location.water_type) === water)
    && (!difficulty || location.difficulty === difficulty)
  )
}

export const SORT_LABELS = {
  newest: 'Najnovije',
  rating: 'Najbolje ocenjene',
}

// Server vraća lokacije od najnovije. Kad je prosek isti, prednost ima lokacija sa više ocena.
export function sortLocations(locations, sort) {
  if (sort !== 'rating') return locations
  return [...locations].sort((first, second) =>
    (second.average_rating ?? 0) - (first.average_rating ?? 0)
    || second.rating_count - first.rating_count
  )
}

export function validateLocationForm(form) {
  const errors = {}
  const values = {}

  for (const [key, label, maxLength] of [
    ['name', 'Naziv lokacije', 150],
    ['water_type', 'Tip vode', 50],
    ['season', 'Sezona', 100],
    ['time_of_day', 'Doba dana', 100],
    ['equipment_bait', 'Oprema i mamci', 10000],
    ['technique', 'Tehnika ribolova', 10000],
  ]) {
    const value = form[key].trim()

    if (!value) {
      errors[key] = `${label} je obavezno polje.`
    } else if (value.length > maxLength) {
      errors[key] = `${label} može imati najviše ${maxLength} karaktera.`
    }

    values[key] = value
  }

  for (const [key, minimum, maximum] of [
    ['latitude', -90, 90],
    ['longitude', -180, 180],
  ]) {
    const value = Number(form[key])

    if (!form[key].trim() || !Number.isFinite(value) ||
        value < minimum || value > maximum) {
      errors[key] = `Unesite broj između ${minimum} i ${maximum}.`
    }

    values[key] = value
  }

  const fish = form.target_fish.split(',')
    .map(item => item.trim())
    .filter(Boolean)

  if (!fish.length || fish.length > 50 ||
      fish.some(item => item.length > 100)) {
    errors.target_fish = 'Unesite ispravne ciljne vrste riba.'
  }

  values.target_fish = fish

  for (const key of ['trip_duration_minutes', 'recommended_anglers']) {
    const value = Number(form[key])

    if (!Number.isInteger(value) || value < 1 || value > 2147483647) {
      errors[key] = 'Unesite pozitivan ceo broj.'
    }

    values[key] = value
  }

  if (!Object.hasOwn(DIFFICULTY_LABELS, form.difficulty)) {
    errors.difficulty = 'Izaberite težinu ribolova.'
  }

  values.difficulty = form.difficulty

  for (const key of [
    'night_fishing', 'free', 'child_friendly', 'permit_required',
  ]) {
    values[key] = form[key]
  }

  return { values, errors }
}
