import { Link } from 'react-router-dom'
import LatestLocations from '../components/LatestLocations'
import PopularLocations from '../components/PopularLocations'
import Scene from '../components/Scene'
import TopAuthors from '../components/TopAuthors'
import { useAuth } from '../context/AuthContext'

const STEPS = [
  ['Napravite nalog', 'Unesite osnovne podatke i prijavite se.'],
  ['Pronađite mesto', 'Pretražite lokacije po vodi, ribi i težini i sačuvajte omiljene.'],
  ['Podelite iskustvo', 'Ocenite lokaciju i ostavite komentar sa slikom ulova.'],
]

export default function Home() {
  const { user, loading } = useAuth()
  return (
    <main>
      <div className="hero">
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
        <svg className="hero-shore" viewBox="0 0 1600 40" preserveAspectRatio="none" aria-hidden="true">
          <path d="M0 24C130 6 250 8 390 20S650 36 800 22 1060 4 1210 18 1480 34 1600 18V40H0Z" fill="#e6edf7" />
        </svg>
      </div>

      {user && (
        <>
          <PopularLocations />
          <LatestLocations />
          <TopAuthors />
        </>
      )}

      {!user && !loading && (
        <section className="wrap home-section">
          <h2>Kako radi</h2>
          <ol className="steps">
            {STEPS.map(([title, text]) => (
              <li key={title}>
                <h3>{title}</h3>
                <p>{text}</p>
              </li>
            ))}
          </ol>
        </section>
      )}
    </main>
  )
}
