import { useState } from 'react'
import { API_URL } from '../api/client'

export default function AuthorAvatar({ author }) {
  const [failed, setFailed] = useState(false)

  if (author.has_profile_image && !failed) {
    return (
      <img
        className="author-avatar initials"
        src={`${API_URL}/api/authors/${author.id}/image`}
        alt=""
        onError={() => setFailed(true)}
      />
    )
  }

  return <span className="initials" aria-hidden="true">{author.first_name[0]}{author.last_name[0]}</span>
}
