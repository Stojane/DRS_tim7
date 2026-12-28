import { Link } from 'react-router-dom'
import AuthorAvatar from './AuthorAvatar'
import './authors.css'

// Slika i ime autora, vodi na njegov profil. Koristi se na karticama lokacija.
export default function AuthorLink({ author }) {
  return (
    <Link className="author-link" to={`/authors/${author.id}`}>
      <AuthorAvatar author={author} />
      <span className="author-name">{author.first_name} {author.last_name}</span>
    </Link>
  )
}
