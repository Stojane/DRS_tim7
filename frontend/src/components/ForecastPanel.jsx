import { useEffect, useState } from 'react'
import api, { errorMessage } from '../api/client'
import Icon from './Icon'
import './forecast.css'

const CATEGORIES = { GOOD: 'Povoljno', MODERATE: 'Umereno', POOR: 'Nepovoljno' }

// Pravac iz kog vetar duva: 0 je sever, 90 istok, 180 jug, 270 zapad.
const WINDS = ['severni', 'severoistočni', 'istočni', 'jugoistočni', 'južni', 'jugozapadni', 'zapadni', 'severozapadni']

const formatWind = ({ wind_speed, wind_direction }) =>
  `${Math.round(wind_speed)} km/h, ${WINDS[Math.round(wind_direction / 45) % 8]}`

function formatDay(date) {
  const day = new Date(`${date}T00:00`)
  if (day.toDateString() === new Date().toDateString()) return 'Danas'
  return day.toLocaleDateString('sr-Latn-RS', { weekday: 'long' })
}

const formatDayMonth = date =>
  new Date(date).toLocaleDateString('sr-Latn-RS', { day: 'numeric', month: 'numeric' })

const formatTime = date =>
  new Date(date).toLocaleTimeString('sr-Latn-RS', { hour: '2-digit', minute: '2-digit' })

// Prognoza i ocena povoljnosti za ribolov na stranici lokacije.
export default function ForecastPanel({ locationId }) {
  const [forecast, setForecast] = useState(null)
  const [error, setError] = useState('')

  useEffect(() => {
    const controller = new AbortController()

    api.get(`/locations/${locationId}/forecast`, { signal: controller.signal })
      .then(({ data }) => setForecast(data))
      .catch((err) => {
        if (!controller.signal.aborted) setError(errorMessage(err))
      })

    return () => controller.abort()
  }, [locationId])

  if (!forecast) {
    return (
      <section className="card forecast">
        <h2>Prognoza za ribolov</h2>
        <p role="status">{error || 'Učitavanje prognoze...'}</p>
      </section>
    )
  }

  const { current, days, stale, updated_at } = forecast

  const facts = [
    ['temperature', 'Trenutna temperatura', `${Math.round(current.temperature)} °C`],
    ['wind', 'Trenutni vetar', formatWind(current)],
    ['pressure', 'Trenutni pritisak', `${Math.round(current.pressure)} hPa`],
  ]

  return (
    <section className="card forecast">
      <h2>Prognoza za ribolov</h2>

      {stale && (
        <p className="forecast-stale">
          <Icon name="warning" />
          Podaci su od {formatDayMonth(updated_at)} u {formatTime(updated_at)}, možda nisu aktuelni.
        </p>
      )}

      <dl className="location-facts">
        {facts.map(([icon, label, value]) => (
          <div key={label}>
            <Icon name={icon} />
            <dt>{label}</dt>
            <dd>{value}</dd>
          </div>
        ))}
      </dl>

      <ol className="forecast-days">
        {days.map(day => (
          <li key={day.date} className={day.category}>
            <h3>{formatDay(day.date)} <small>{formatDayMonth(day.date)}</small></h3>
            <p className="forecast-score"><strong>{day.score}</strong> {CATEGORIES[day.category]}</p>
            <div className="forecast-scale" aria-hidden="true">
              <span style={{ left: `${day.score}%` }} />
            </div>
            <dl>
              <div><dt>Srednja temperatura</dt><dd>{Math.round(day.temperature)} °C</dd></div>
              <div><dt>Najjači vetar</dt><dd>{formatWind(day)}</dd></div>
              <div><dt>Pritisak</dt><dd>{Math.round(day.pressure)} hPa, promena {Math.round(day.pressure_change)}</dd></div>
            </dl>
            <p>{day.recommendation}</p>
          </li>
        ))}
      </ol>

      <p className="forecast-source">
        Ocena od 0 do 100 zavisi od temperature, vetra i promene pritiska.
        Podaci: <a href="https://open-meteo.com/" target="_blank" rel="noreferrer">Open-Meteo</a>
      </p>
    </section>
  )
}
