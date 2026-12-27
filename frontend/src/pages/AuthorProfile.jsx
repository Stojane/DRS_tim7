import { useEffect, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import api, { errorMessage } from '../api/client'
import AuthorAvatar from '../components/AuthorAvatar'
import Empty from '../components/Empty'
import LocationCard from '../components/LocationCard'
import Page from '../components/Page'
import { useAuth } from '../context/AuthContext'
import { formatDate } from '../utils/time'
import '../components/authors.css'
import './locations.css'

export default function AuthorProfile() {
  const { id } = useParams()
  const { user } = useAuth()
  const [result, setResult] = useState(null)
  const { author, error } = result?.id === id ? result : {}
  const back = user
    ? { to: '/locations', text: 'Nazad na lokacije' }
    : { to: '/', text: 'Nazad na početnu' }

  useEffect(() => {
    const controller = new AbortController()
    api.get(`/authors/${id}`, { signal: controller.signal })
      .then(({ data }) => setResult({ id, author: data }))
      .catch(err => {
        if (controller.signal.aborted) return
        setResult({ id, error: err.response?.status === 404 ? 'Autor nije pronađen.' : errorMessage(err) })
      })
    return () => controller.abort()
  }, [id])

  if (!author) {
    return (
      <Page title="Profil autora" back={back}>
        {error ? <div className="alert alert-error" role="alert">{error}</div>
          : <p role="status">Učitavanje autora…</p>}
      </Page>
    )
  }

  const record = author.largest_catch
  const name = `${author.first_name} ${author.last_name}`

  return (
    <Page title={name} back={back}>
      <div className="author-overview">
        <section className="card" aria-label="Podaci o autoru">
          <div className="author-identity">
            <AuthorAvatar key={author.id} author={author} />
            <div>
              <p>Datum pridruživanja: {formatDate(author.created_at)}</p>
              <p>Objavljenih lokacija: <strong>{author.location_count}</strong></p>
              <p>Prosečna ocena: <strong>{author.average_rating === null
                ? 'Još nema ocena'
                : `${author.average_rating.toLocaleString('sr-Latn-RS')} / 5`}</strong></p>
            </div>
          </div>
        </section>
        <section className="card">
          <h2>Najveći ulov</h2>
          {record ? (
            <>
              <p><strong>{record.species}</strong> · {record.weight_kg.toLocaleString('sr-Latn-RS')} kg
                {' · '}{record.length_cm.toLocaleString('sr-Latn-RS')} cm</p>
              <p><Link to={`/locations/${record.location_id}`}>{record.location_name}</Link>
                {' · '}{new Date(record.caught_on).toLocaleDateString('sr-Latn-RS', { timeZone: 'UTC' })}</p>
            </>
          ) : <p>Još nema zabeleženih ulova na lokacijama ovog autora.</p>}
        </section>
      </div>
      <section className="author-locations" aria-labelledby="author-locations">
        <h2 id="author-locations">Lokacije autora</h2>
        {author.locations.length ? (
          <div className="location-grid">
            {author.locations.map(location => <LocationCard key={location.id} location={location} />)}
          </div>
        ) : <Empty text="Autor još nema objavljenih lokacija." />}
      </section>
    </Page>
  )
}
