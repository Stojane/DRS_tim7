import { useEffect, useRef, useState } from 'react'
import api, { errorMessage } from '../api/client'
import { ROLES } from '../constants'
import { useAuth } from '../context/AuthContext'
import { showErrors } from '../utils/formErrors'
import { formatDate } from '../utils/time'
import { showToast } from '../utils/toast'
import ConfirmDialog from './ConfirmDialog'
import FileInput from './FileInput'
import PhotoZoom from './PhotoZoom'
import './feedback.css'

function CommentPhoto({ locationId, commentId }) {
  const [src, setSrc] = useState(null)

  useEffect(() => {
    const controller = new AbortController()
    let objectUrl

    api.get(`/locations/${locationId}/comments/${commentId}/image`, {
      responseType: 'blob',
      signal: controller.signal,
    })
      .then(({ data }) => {
        if (!controller.signal.aborted) {
          objectUrl = URL.createObjectURL(data)
          setSrc(objectUrl)
        }
      })
      .catch(() => {})

    return () => {
      controller.abort()
      if (objectUrl) URL.revokeObjectURL(objectUrl)
    }
  }, [locationId, commentId])

  return src && <PhotoZoom src={src} alt="Slika ulova" />
}

export default function Comments({ locationId }) {
  const { user } = useAuth()
  const [items, setItems] = useState(null)
  const [title, setTitle] = useState('')
  const [text, setText] = useState('')
  const [image, setImage] = useState(null)
  const [errors, setErrors] = useState({})
  const [error, setError] = useState('')
  const [saving, setSaving] = useState(false)
  const fileInput = useRef(null)
  const [selected, setSelected] = useState(null)
  const [deleting, setDeleting] = useState(false)
  const dialog = useRef(null)

  const canComment = [ROLES.FISHERMAN, ROLES.AUTHOR].includes(user?.role)

  useEffect(() => {
    const controller = new AbortController()

    api.get(`/locations/${locationId}/comments`, {
      signal: controller.signal,
    })
      .then(({ data }) => setItems(data))
      .catch((err) => {
        if (!controller.signal.aborted) setError(errorMessage(err))
      })

    return () => controller.abort()
  }, [locationId])

  async function submit(event) {
    event.preventDefault()
    const form = event.currentTarget
    setError('')

    const invalid = {}

    if (!title.trim() || title.trim().length > 150) {
      invalid.title = 'Unesite naslov do 150 karaktera.'
    }

    if (!text.trim() || text.trim().length > 10000) {
      invalid.text = 'Unesite tekst do 10000 karaktera.'
    }

    if (image && (
      !['image/jpeg', 'image/png'].includes(image.type) ||
      !image.size ||
      image.size > 5 * 1024 * 1024
    )) {
      invalid.image = 'Izaberite JPG ili PNG sliku do 5 MB.'
    }

    showErrors(form, () => setErrors(invalid))
    if (Object.keys(invalid).length) return

    setSaving(true)

    const body = new FormData()
    body.append('title', title.trim())
    body.append('text', text.trim())
    if (image) body.append('image', image)

    try {
      const { data } = await api.post(
        `/locations/${locationId}/comments`, body
      )

      setItems((current) => [data, ...(current || [])])
      showToast('Komentar je dodat.')
      setTitle('')
      setText('')
      setImage(null)
      if (fileInput.current) fileInput.current.value = ''
    } catch (err) {
      showErrors(form, () => {
        setErrors(err.response?.data?.errors || {})
        setError(errorMessage(err))
      })
    } finally {
      setSaving(false)
    }
  }

  // Greška nestaje čim korisnik krene da ispravlja polje.
  function clearError(name) {
    setErrors((current) => ({ ...current, [name]: undefined }))
  }

  function askDelete(item) {
    setSelected(item)
    dialog.current.showModal()
  }

  async function deleteComment() {
    setError('')
    setDeleting(true)

    try {
      await api.delete(`/locations/${locationId}/comments/${selected.id}`)
      setItems((current) => current.filter((item) => item.id !== selected.id))
      showToast('Komentar je obrisan.')
    } catch (err) {
      setError(errorMessage(err))
    } finally {
      setDeleting(false)
      dialog.current?.close()
    }
  }

  return (
    <section className="card comments">
      <h2>Komentari{items?.length > 0 && <span className="count">{items.length}</span>}</h2>

      {error && <p className="error" role="alert">{error}</p>}

      {canComment && (
        <form className="comment-form" onSubmit={submit} noValidate>
          <div className="field">
            <label htmlFor="comment-title">Naslov</label>
            <input
              id="comment-title"
              value={title}
              maxLength={150}
              aria-invalid={Boolean(errors.title)}
              aria-describedby={errors.title ? 'comment-title-error' : undefined}
              onChange={(event) => { setTitle(event.target.value); clearError('title') }}
            />
            {errors.title && <span className="error" id="comment-title-error">{errors.title}</span>}
          </div>

          <div className="field">
            <label htmlFor="comment-text">Tekst komentara</label>
            <textarea
              id="comment-text"
              value={text}
              maxLength={10000}
              aria-invalid={Boolean(errors.text)}
              aria-describedby={errors.text ? 'comment-text-error' : undefined}
              onChange={(event) => { setText(event.target.value); clearError('text') }}
            />
            {errors.text && <span className="error" id="comment-text-error">{errors.text}</span>}
          </div>

          <div className="field">
            <label htmlFor="comment-image">Slika ulova (opciono)</label>
            <FileInput id="comment-image" ref={fileInput} file={image} invalid={Boolean(errors.image)}
              onChange={(file) => { setImage(file); clearError('image') }} />
            {errors.image && <span className="error" id="comment-image-error">{errors.image}</span>}
          </div>

          <button className="btn" type="submit" disabled={saving || !items}>
            {saving ? 'Slanje…' : 'Dodaj komentar'}
          </button>
        </form>
      )}

      <div className="comment-list">
        {!items && !error && <p>Učitavanje komentara...</p>}
        {items?.length === 0 && <p>Još nema komentara.</p>}

        {items?.map((item) => (
          <article className="comment" key={item.id}>
            <span className="initials" aria-hidden="true">{item.user.first_name[0]}{item.user.last_name[0]}</span>
            <div>
              <h3>{item.title}</h3>
              <p className="muted">
                {item.user.first_name} {item.user.last_name}, {formatDate(item.created_at)}
              </p>
              <p className="comment-text">{item.text}</p>
              {item.has_image && (
                <CommentPhoto locationId={locationId} commentId={item.id} />
              )}
            </div>
            {(item.user_id === user?.id || user?.role === ROLES.ADMIN) && (
              <button type="button" className="text-button" aria-label={`Obriši komentar: ${item.title}`}
                onClick={() => askDelete(item)}>
                Obriši
              </button>
            )}
          </article>
        ))}
      </div>

      <ConfirmDialog ref={dialog} title="Obrisati komentar?" confirmText="Obriši komentar"
        busy={deleting} onConfirm={deleteComment}>
        Trajno ćete obrisati komentar <strong>{selected?.title}</strong>.
      </ConfirmDialog>
    </section>
  )
}
