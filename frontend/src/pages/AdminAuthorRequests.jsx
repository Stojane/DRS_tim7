import { useEffect, useState } from 'react'
import api, { API_URL, TOKEN_KEY, errorMessage } from '../api/client'
import Empty from '../components/Empty'
import Page from '../components/Page'
import { showToast } from '../utils/toast'
import './users.css'

const STATUS_LABELS = {
  PENDING: 'Na čekanju',
  APPROVED: 'Odobren',
  REJECTED: 'Odbijen',
}

function RequestCard({ item, onDecision }) {
  const [reason, setReason] = useState('')
  const [error, setError] = useState('')
  // Radnja koja je u toku: 'approve', 'reject' ili null
  const [busy, setBusy] = useState(null)

  async function decide(action) {
    setError('')

    if (action === 'reject' &&
        (!reason.trim() || reason.trim().length > 2000)) {
      setError('Unesite razlog odbijanja do 2000 karaktera.')
      return
    }

    setBusy(action)

    try {
      const body = action === 'reject'
        ? { reason: reason.trim() }
        : {}

      const { data } = await api.post(
        `/author-requests/${item.id}/${action}`,
        body
      )

      onDecision(data)
      showToast(action === 'approve' ? 'Zahtev je odobren.' : 'Zahtev je odbijen.')
    } catch (err) {
      setError(errorMessage(err))
    } finally {
      setBusy(null)
    }
  }

  return (
    <div className="card request">
      <div className="request-heading">
        <div className="person">
          <span className="initials" aria-hidden="true">{item.user.first_name[0]}{item.user.last_name[0]}</span>
          <div>
            <h3>{item.user.first_name} {item.user.last_name}</h3>
            <p>{item.user.email}</p>
          </div>
        </div>
        <strong className={`request-status ${item.status}`}>{STATUS_LABELS[item.status]}</strong>
      </div>

      {item.status === 'REJECTED' && (
        <p className="request-reason">Razlog: {item.reason}</p>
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
              disabled={Boolean(busy)}
            />
          </div>

          {error && <p className="error" role="alert">{error}</p>}

          <div className="row">
            <button
              type="button"
              className="btn"
              disabled={Boolean(busy)}
              onClick={() => decide('approve')}
            >
              {busy === 'approve' ? 'Čuvanje…' : 'Odobri'}
            </button>

            <button
              type="submit"
              className="btn secondary"
              disabled={Boolean(busy)}
            >
              {busy === 'reject' ? 'Čuvanje…' : 'Odbij'}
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
  const [connected, setConnected] = useState(false)

  useEffect(() => {
  const controller = new AbortController()
  let socket
  let retryTimer
  let version = 0

  function loadRequests() {
    const current = ++version

    api.get('/author-requests', {
      signal: controller.signal,
    })
      .then(({ data }) => {
        if (!controller.signal.aborted && current === version) {
          setItems(data)
          setError('')
        }
      })
      .catch((err) => {
        if (!controller.signal.aborted && current === version) {
          setError(errorMessage(err))
        }
      })
  }

  function connect() {
    const token = localStorage.getItem(TOKEN_KEY)

    if (!token || controller.signal.aborted) return

    const url = new URL('/ws/admin', API_URL)
    url.protocol = url.protocol === 'https:' ? 'wss:' : 'ws:'
    url.searchParams.set('token', token)

    socket = new WebSocket(url)

    socket.onopen = () => {
      if (controller.signal.aborted) return

      setConnected(true)
      loadRequests()
    }

    socket.onmessage = (event) => {
      const message = JSON.parse(event.data)

      if (message.type === 'author_request.created') {
        loadRequests()
      }
    }

    socket.onclose = (event) => {
      if (controller.signal.aborted) return

      setConnected(false)

      if (event.code !== 1008) {
        retryTimer = setTimeout(connect, 2000)
      }
    }
  }

  loadRequests()
  connect()

  return () => {
    controller.abort()
    clearTimeout(retryTimer)
    socket?.close()
  }
}, [])

  function updateRequest(updated) {
    setItems((current) =>
      current.map((item) =>
        item.id === updated.id ? updated : item
      )
    )
  }

  return (
    <Page
      title="Zahtevi za ulogu autora"
      note={(
        <p className={connected ? 'live on' : 'live'}>
          {connected
            ? 'Obaveštenja uživo su povezana.'
            : 'Obaveštenja uživo nisu povezana.'}
        </p>
      )}
    >
      {error && <div className="alert alert-error">{error}</div>}

      {!items && !error && <p className="card">Učitavanje zahteva...</p>}

      {items?.length === 0 && (
        <Empty text="Nema zahteva za ulogu autora." />
      )}

      {items?.map((item) => (
        <RequestCard
          key={item.id}
          item={item}
          onDecision={updateRequest}
        />
      ))}
    </Page>
  )
}
