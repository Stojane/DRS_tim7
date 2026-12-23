import { useEffect, useRef, useState } from 'react'
import api, { errorMessage } from '../api/client'
import ConfirmDialog from '../components/ConfirmDialog'
import Page from '../components/Page'
import { ROLE_LABELS } from '../constants'
import { useAuth } from '../context/AuthContext'
import './users.css'

export default function AdminUsers() {
  const { user } = useAuth()
  const [users, setUsers] = useState(null)
  const [selected, setSelected] = useState(null)
  const [deleting, setDeleting] = useState(false)
  const [error, setError] = useState('')
  const [message, setMessage] = useState('')
  const dialog = useRef(null)

  useEffect(() => {
    const controller = new AbortController()
    api.get('/admin/users', { signal: controller.signal })
      .then(({ data }) => setUsers(data))
      .catch((err) => {
        if (!controller.signal.aborted) setError(errorMessage(err))
      })
    return () => controller.abort()
  }, [])

  function confirmDelete(account) {
    setError('')
    setMessage('')
    setSelected(account)
    dialog.current.showModal()
  }

  async function deleteUser() {
    setDeleting(true)
    try {
      await api.delete(`/admin/users/${selected.id}`)
      setUsers((list) => list.filter((account) => account.id !== selected.id))
      setMessage(`Obrisan je nalog ${selected.email}.`)
    } catch (err) {
      if (err.response?.status === 404) {
        setUsers((list) => list.filter((account) => account.id !== selected.id))
      }
      setError(errorMessage(err))
    } finally {
      setDeleting(false)
      dialog.current?.close()
    }
  }

  return (
    <Page title="Korisnici platforme">
      {error && <div className="alert alert-error" role="alert">{error}</div>}
      {message && <div className="alert alert-success" role="status">{message}</div>}
      {!users && !error && <p className="card" role="status">Učitavanje korisnika…</p>}
      {users && (
        <div className="card user-list">
          <table aria-label="Korisnici platforme">
            <thead><tr><th>Ime i prezime</th><th>Email</th><th>Uloga</th><th>Nalog</th></tr></thead>
            <tbody>
              {users.map((account) => (
                <tr key={account.id}>
                  <th scope="row">
                    <span className="person">
                      <span className="initials" aria-hidden="true">{account.first_name[0]}{account.last_name[0]}</span>
                      {account.first_name} {account.last_name}
                    </span>
                  </th>
                  <td>{account.email}</td>
                  <td><span className={`user-role ${account.role}`}>{ROLE_LABELS[account.role]}</span></td>
                  <td>{account.id === user.id ? <span className="muted">Vaš nalog</span> : (
                    <button className="btn danger-outline" onClick={() => confirmDelete(account)}
                      aria-label={`Obriši nalog ${account.email}`}>Obriši</button>
                  )}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      <ConfirmDialog ref={dialog} title="Obrisati nalog?" confirmText="Obriši nalog"
        busy={deleting} onConfirm={deleteUser}>
        Trajno ćete obrisati nalog <strong>{selected?.email}</strong> i sve njegove podatke.
      </ConfirmDialog>
    </Page>
  )
}
