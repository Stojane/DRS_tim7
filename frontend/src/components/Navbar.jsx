import { Link, NavLink, useNavigate } from 'react-router-dom'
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
      <Link className="brand" to="/"><img src="/favicon.svg" alt="" />Ribolovne lokacije</Link>
      <NavLink to="/locations" end>Lokacije</NavLink>
      {user && <NavLink to="/favorites">Omiljene</NavLink>}
      {user && <NavLink to="/following">Praćene</NavLink>}
      {user && user.role !== ROLES.ADMIN && <NavLink to="/catches">Moji ulovi</NavLink>}
      {user?.role === ROLES.AUTHOR && <NavLink to="/locations/new">Nova lokacija</NavLink>}
      {user?.role === ROLES.ADMIN && <NavLink to="/admin/users">Korisnici</NavLink>}
      {user?.role === ROLES.ADMIN && <NavLink to="/admin/author-requests">Zahtevi</NavLink>}
      {user?.role === ROLES.ADMIN && <NavLink to="/admin/report">Izveštaj</NavLink>}
      <span className="spacer" />
      {user ? (
        <>
          <NavLink
            className="account"
            to="/profile"
            aria-label={`Moj profil: ${user.first_name}, ${ROLE_LABELS[user.role]}`}
          >
            <span className="initials" aria-hidden="true">{user.first_name[0]}{user.last_name[0]}</span>
            <span>{user.first_name}<small>{ROLE_LABELS[user.role]}</small></span>
          </NavLink>
          <button onClick={handleLogout}>Odjava</button>
        </>
      ) : (
        <>
          <NavLink to="/login">Prijava</NavLink>
          <NavLink to="/register">Registracija</NavLink>
        </>
      )}
    </nav>
  )
}
