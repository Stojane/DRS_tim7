import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import api, { errorMessage } from '../api/client'
import AuthorAvatar from './AuthorAvatar'
import Icon from './Icon'
import './authors.css'

export default function TopAuthors() {
  const [authors, setAuthors] = useState(null)
  const [error, setError] = useState('')

  useEffect(() => {
    const controller = new AbortController()
    api.get('/authors/top', { signal: controller.signal })
      .then(({ data }) => setAuthors(data))
      .catch(err => {
        if (!controller.signal.aborted) setError(errorMessage(err))
      })
    return () => controller.abort()
  }, [])

  return (
    <section className="wrap home-section" aria-labelledby="top-authors">
      <div className="home-title">
        <h2 id="top-authors">Top autori</h2>
      </div>
      {error && <div className="alert alert-error" role="alert">{error}</div>}
      {!authors && !error && <p role="status">Učitavanje autora…</p>}
      {authors?.length === 0 && <p>Još nema ocenjenih autora.</p>}
      {authors?.length > 0 && (
        <ol className="card top-authors" role="list">
          {authors.map((author, index) => (
            <li key={author.id}>
              <Link className="top-author" to={`/authors/${author.id}`}>
                <span className="top-place">{index + 1}</span>
                <AuthorAvatar author={author} />
                <span>
                  <strong>{author.first_name} {author.last_name}</strong>
                  <small>Ocenjenih lokacija: {author.rated_locations}</small>
                </span>
                <span className="top-rating"><Icon name="star" filled />{author.average_rating.toLocaleString('sr-Latn-RS')}</span>
              </Link>
            </li>
          ))}
        </ol>
      )}
    </section>
  )
}
