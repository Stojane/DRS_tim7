import { useEffect, useState } from 'react'
import api, { errorMessage } from '../api/client'
import { useAuth } from '../context/AuthContext'
import { showToast } from '../utils/toast'

export default function AuthorRequestButton() {
  const { refreshUser } = useAuth()
  const [item, setItem] = useState(null)
  const [loading, setLoading] = useState(true)
  const [sending, setSending] = useState(false)
  const [error, setError] = useState('')

  useEffect(() => {
    const controller = new AbortController()

    api.get('/author-requests/me', {
      signal: controller.signal,
    })
      .then(({ data }) => {
        setItem(data)

        if (data?.status === 'APPROVED') {
          refreshUser()
        }
      })
      .catch((err) => {
        if (!controller.signal.aborted) {
          setError(errorMessage(err))
        }
      })
      .finally(() => {
        if (!controller.signal.aborted) {
          setLoading(false)
        }
      })

    return () => controller.abort()
  }, [refreshUser])

  async function sendRequest() {
    setSending(true)
    setError('')

    try {
      const { data } = await api.post('/author-requests')
      setItem(data)
      showToast('Zahtev je poslat.')
    } catch (err) {
      setError(errorMessage(err))
    } finally {
      setSending(false)
    }
  }

  if (loading) return <p>Učitavanje statusa...</p>

  return (
    <div>
      {error && <p className="error" role="alert">{error}</p>}

      {item?.status === 'PENDING' ? (
        <p>Zahtev za ulogu autora je na čekanju.</p>
      ) : item?.status === 'APPROVED' ? (
        <p>Vaš zahtev je odobren.</p>
      ) : (
        <>
          {item?.status === 'REJECTED' && (
            <div>
              <p>Zahtev je odbijen.</p>
              <p>Razlog: {item.reason}</p>
            </div>
          )}

          <button
            className="btn"
            type="button"
            disabled={sending}
            onClick={sendRequest}
          >
            {sending ? 'Slanje…' : 'Postani autor'}
          </button>
        </>
      )}
    </div>
  )
}