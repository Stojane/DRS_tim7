import { API_URL } from '../api/client'

export const DIFFICULTY_LABELS = {
  BEGINNER: 'Početnik',
  INTERMEDIATE: 'Srednji',
  ADVANCED: 'Napredni',
}

export function locationImageUrl(id) {
  return `${API_URL}/api/locations/${id}/image`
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