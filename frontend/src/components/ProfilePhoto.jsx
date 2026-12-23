import { useEffect, useRef, useState } from 'react'
import api, { errorMessage } from '../api/client'
import { useAuth } from '../context/AuthContext'
import { showToast } from '../utils/toast'

export default function ProfilePhoto({ user }) {
  const { refreshUser } = useAuth()
  const input = useRef(null)
  const [photo, setPhoto] = useState(null)
  const [uploading, setUploading] = useState(false)
  const [error, setError] = useState('')
  const [saved, setSaved] = useState(false)

  useEffect(() => {
    if (!user.has_profile_image || saved) return
    // Zaštićena slika se učitava preko API klijenta koji šalje JWT.
    const controller = new AbortController()
    api.get(`/users/${user.id}/image`, { responseType: 'blob', signal: controller.signal })
      .then(({ data }) => {
        if (!controller.signal.aborted) setPhoto(URL.createObjectURL(data))
      })
      .catch(() => {
        if (!controller.signal.aborted) setError('Učitavanje slike nije uspelo.')
      })
    return () => controller.abort()
  }, [user.id, user.has_profile_image, saved])

  useEffect(() => () => {
    if (photo) URL.revokeObjectURL(photo)
  }, [photo])

  async function upload(event) {
    const file = event.target.files[0]
    event.target.value = ''
    if (!file) return
    setError('')
    if (!['image/jpeg', 'image/png'].includes(file.type) || !file.size) {
      setError('Izaberite JPG ili PNG sliku.')
      return
    }
    if (file.size > 5 * 1024 * 1024) {
      setError('Slika može imati najviše 5 MB.')
      return
    }

    setUploading(true)
    try {
      const data = new FormData()
      data.append('image', file)
      await api.put('/users/me/image', data)
      setSaved(true)
      setPhoto(URL.createObjectURL(file))
      if (!user.has_profile_image) await refreshUser()
    } catch (err) {
      setError(errorMessage(err))
    } finally {
      setUploading(false)
    }
  }

  async function remove() {
    setError('')
    setUploading(true)
    try {
      await api.delete('/users/me/image')
      await refreshUser()
      setPhoto(null)
      setSaved(false)
      showToast('Slika je uklonjena.')
    } catch (err) {
      setError(errorMessage(err))
    } finally {
      setUploading(false)
    }
  }

  return (
    <div className="profile-photo">
      {photo ? <img className="avatar" src={photo} alt="Slika profila" /> : (
        <span className="avatar" aria-hidden="true">{user.first_name[0]}{user.last_name[0]}</span>
      )}
      <input hidden ref={input} type="file" accept="image/jpeg,image/png" onChange={upload} />
      <button type="button" className="btn secondary" disabled={uploading} onClick={() => input.current.click()}>
        {uploading ? 'Sačekajte…' : user.has_profile_image ? 'Promeni sliku' : 'Dodaj sliku'}
      </button>
      {user.has_profile_image && (
        <button type="button" className="text-button" disabled={uploading} onClick={remove}>Ukloni sliku</button>
      )}
      <small>JPG ili PNG do 5 MB</small>
      {error ? <span role="alert" className="error">{error}</span>
        : saved && !uploading && <span role="status">Slika je sačuvana.</span>}
    </div>
  )
}
