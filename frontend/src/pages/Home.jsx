import { Link } from 'react-router-dom'
import { useAuth } from '../context/AuthContext'

export default function Home() {
  const { user } = useAuth()
  return (
    <div className="page">
      <div className="card">
        <h1>Platforma za razmenu ribolovnih lokacija i ulova</h1>
        {user ? (
          <p>Zdravo, {user.first_name}! <Link to="/locations">Pogledaj lokacije</Link></p>
        ) : (
          <p>
            <Link to="/login">Prijavi se</Link> ili <Link to="/register">napravi nalog</Link>.
          </p>
        )}
      </div>
    </div>
  )
}
