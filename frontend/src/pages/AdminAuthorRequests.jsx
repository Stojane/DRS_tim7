import { useEffect, useState } from 'react'
import api, { errorMessage } from '../api/client'

const STATUS_LABELS = {
  PENDING: 'Na čekanju',
  APPROVED: 'Odobren',
  REJECTED: 'Odbijen',
}

function RequestCard({ item, onDecision }) {
  const [reason, setReason] = useState('')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)

  async function decide(action) {
    setError('')

    if (action === 'reject' &&
        (!reason.trim() || reason.trim().length > 2000)) {
      setError('Unesite razlog odbijanja do 2000 karaktera.')
      return
    }

    setBusy(true)

    try {
      const body = action === 'reject'
        ? { reason: reason.trim() }
        : {}

      const { data } = await api.post(
        `/author-requests/${item.id}/${action}`,
        body
      )

      onDecision(data)
    } catch (err) {
      setError(errorMessage(err))
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="card" style={{ marginBottom: '1rem' }}>
      <h3>{item.user.first_name} {item.user.last_name}</h3>
      <p>{item.user.email}</p>
      <p>Status: <strong>{STATUS_LABELS[item.status]}</strong></p>

      {item.status === 'REJECTED' && (
        <p>Razlog: {item.reason}</p>
      )}

      {item.status === 'PENDING' && (
        <form
          onSubmit={(event) => {
            event.preventDefault()
            decide('reject')
          }}
        >
          <div className="field">
            <label htmlFor={`reason-${item.id}`}>
              Razlog odbijanja
            </label>

            <textarea
              id={`reason-${item.id}`}
              value={reason}
              maxLength={2000}
              onChange={(event) => setReason(event.target.value)}
              disabled={busy}
            />
          </div>

          {error && <p className="error">{error}</p>}

          <div className="row">
            <button
              type="button"
              className="btn"
              disabled={busy}
              onClick={() => decide('approve')}
            >
              Odobri
            </button>

            <button
              type="submit"
              className="btn secondary"
              disabled={busy}
            >
              Odbij
            </button>
          </div>
        </form>
      )}
    </div>
  )
}

export default function AdminAuthorRequests() {
  const [items, setItems] = useState(null)
  const [error, setError] = useState('')

  useEffect(() => {
    const controller = new AbortController()

    api.get('/author-requests', {
      signal: controller.signal,
    })
      .then(({ data }) => setItems(data))
      .catch((err) => {
        if (!controller.signal.aborted) {
          setError(errorMessage(err))
        }
      })

    return () => controller.abort()
  }, [])

  function updateRequest(updated) {
    setItems((current) =>
      current.map((item) =>
        item.id === updated.id ? updated : item
      )
    )
  }

  return (
    <main className="page">
      <h1>Zahtevi za ulogu autora</h1>

      {error && <div className="alert alert-error">{error}</div>}

      {!items && !error && <p>Učitavanje zahteva...</p>}

      {items?.length === 0 && (
        <p>Nema zahteva za ulogu autora.</p>
      )}

      {items?.map((item) => (
        <RequestCard
          key={item.id}
          item={item}
          onDecision={updateRequest}
        />
      ))}
    </main>
  )
}