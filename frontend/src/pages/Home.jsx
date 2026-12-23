import { Link } from 'react-router-dom'
import Scene from '../components/Scene'
import { useAuth } from '../context/AuthContext'

export default function Home() {
  const { user } = useAuth()
  return (
    <main className="hero">
      <Scene />
      <div className="hero-text">
        <h1>Platforma za razmenu ribolovnih lokacija i ulova</h1>
        {user ? (
          <>
            <p>Zdravo, {user.first_name}! Pogledajte gde se peca i šta kažu drugi ribolovci.</p>
            <div className="hero-actions">
              <Link className="btn accent" to="/locations">Pogledaj lokacije</Link>
              <Link className="btn on-dark" to="/favorites">Moje omiljene</Link>
            </div>
          </>
        ) : (
          <>
            <p>Pronađite mesto za pecanje, ocenite ga i podelite iskustvo sa drugim ribolovcima.</p>
            <div className="hero-actions">
              <Link className="btn accent" to="/register">Napravi nalog</Link>
              <Link className="btn on-dark" to="/login">Prijavi se</Link>
            </div>
          </>
        )}
      </div>
    </main>
  )
}
