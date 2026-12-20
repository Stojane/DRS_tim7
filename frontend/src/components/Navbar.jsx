import { Link, useNavigate } from 'react-router-dom'
import { ROLE_LABELS, ROLES } from '../constants'
import { useAuth } from '../context/AuthContext'

export default function Navbar() {
  const { user, logout } = useAuth()
  const navigate = useNavigate()

  async function handleLogout() {
    await logout()
    navigate('/login')
  }

  return (
    <nav className="navbar">
      <Link to="/">🎣 Ribolovne lokacije</Link>
      <Link to="/locations">Lokacije</Link>
      {user && <Link to="/favorites">Omiljene</Link>}
      {user?.role === ROLES.AUTHOR && <Link to="/locations/new">Nova lokacija</Link>}
      {user?.role === ROLES.ADMIN && <Link to="/admin/users">Korisnici</Link>}
      {user?.role === ROLES.ADMIN && <Link to="/admin/author-requests">Zahtevi</Link>}
      <span className="spacer" />
      {user ? (
        <>
          <Link to="/profile">
            {user.first_name} ({ROLE_LABELS[user.role]})
          </Link>
          <button onClick={handleLogout}>Odjava</button>
        </>
      ) : (
        <>
          <Link to="/login">Prijava</Link>
          <Link to="/register">Registracija</Link>
        </>
      )}
    </nav>
  )
}
