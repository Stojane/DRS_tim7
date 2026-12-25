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

const formatShortDay = date =>
  new Date(`${date}T00:00`).toLocaleDateString('sr-Latn-RS', { weekday: 'short' })

const formatDayMonth = date =>
  new Date(date).toLocaleDateString('sr-Latn-RS', { day: 'numeric', month: 'numeric' })

const formatTime = date =>
  new Date(date).toLocaleTimeString('sr-Latn-RS', { hour: '2-digit', minute: '2-digit' })

// Površina vode ide kroz ocene svih dana: 0 je dno, 100 vrh crteža.
function waterPath(days) {
  const width = 100 / days.length
  const points = days.map((day, index) => [width * (index + 0.5), 100 - day.score])
  // Ivice su malo van crteža, da se linija vidi samo na površini.
  let path = `M-2 ${points[0][1]} H${points[0][0]}`

  for (let i = 1; i < points.length; i++) {
    const [x, y] = points[i]
    const [previousX, previousY] = points[i - 1]
    const middle = (previousX + x) / 2
    path += ` C${middle} ${previousY} ${middle} ${y} ${x} ${y}`
  }

  return `${path} H102 V102 H-2 Z`
}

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
      <section className="card">
        <h2>Prognoza za ribolov</h2>
        <p role="status">{error || 'Učitavanje prognoze...'}</p>
      </section>
    )
  }

  const { current, days, stale, updated_at } = forecast
  const best = days.reduce((top, day) => (day.score > top.score ? day : top))

  return (
    <section className="card forecast">
      <div className="forecast-top">
        <div>
          <h2>Prognoza za ribolov</h2>
          <p>Najbolja ocena: {formatDay(best.date).toLowerCase()}, {best.score} od 100</p>
        </div>
        <dl className="forecast-now">
          <div>
            <dt>Trenutna temperatura</dt>
            <dd><Icon name="temperature" />{Math.round(current.temperature)} °C</dd>
          </div>
          <div>
            <dt>Trenutni vetar</dt>
            <dd><Icon name="wind" />{formatWind(current)}</dd>
          </div>
          <div>
            <dt>Trenutni pritisak</dt>
            <dd><Icon name="pressure" />{Math.round(current.pressure)} hPa</dd>
          </div>
        </dl>
      </div>

      {/* Crtež ponavlja ocene iz liste ispod, pa ga čitač ekrana preskače. */}
      <div className="forecast-water" aria-hidden="true">
        <div className="forecast-level">
          <svg viewBox="0 0 100 100" preserveAspectRatio="none"><path d={waterPath(days)} /></svg>
          {days.map((day, index) => (
            <div key={day.date} className="forecast-float"
              style={{ left: `${(index + 0.5) * 100 / days.length}%`, bottom: `${day.score}%` }}>
              <strong>{day.score}</strong>
              <span className="float" style={{ animationDelay: `${index * -0.9}s` }} />
            </div>
          ))}
        </div>
        <div className="forecast-names">
          {days.map(day => <span key={day.date}>{formatShortDay(day.date)}</span>)}
        </div>
      </div>

      {stale && (
        <p className="forecast-stale">
          <Icon name="warning" />
          Podaci su od {formatDayMonth(updated_at)} u {formatTime(updated_at)}, možda nisu aktuelni.
        </p>
      )}

      <ol className="forecast-days">
        {days.map(day => (
          <li key={day.date}>
            <h3>{formatDay(day.date)} <small>{formatDayMonth(day.date)}</small></h3>
            <p className={`forecast-category ${day.category}`}>{CATEGORIES[day.category]}, {day.score}</p>
            <dl>
              <div><dt>Temperatura</dt><dd>{Math.round(day.temperature)} °C</dd></div>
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
