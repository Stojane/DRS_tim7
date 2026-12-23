import { Link } from 'react-router-dom'
import { lightColor } from '../utils/time'
import Icon from './Icon'
import SkyLight from './SkyLight'

// Okvir stranice: zaglavlje sa obalom (isti motiv kao na početnoj) i sadržaj koji se naslanja na vodu.
export default function Page({ title, back, note, actions, children }) {
  return (
    <main>
      <header className="page-header">
        <svg className="shore" viewBox="0 0 1600 300" preserveAspectRatio="xMidYMax slice" aria-hidden="true">
          <SkyLight x={1040} y={142} r={74} />
          <path d="M0 176C170 96 300 112 450 160S760 196 940 164 1240 88 1390 118 1540 150 1600 132V300H0Z" fill="#26487a" />
          <path d="M0 222C210 166 380 180 560 206S900 226 1080 206 1420 168 1600 204V300H0Z" fill="#1a3259" />
          <path d="M0 238H1600V300H0Z" fill="#164172" />
          <path d="M0 284C130 266 250 268 390 280S650 296 800 282 1060 264 1210 278 1480 294 1600 278V300H0Z" fill="#e6edf7" />
          <path d="M982 252H1098M1000 264H1070" stroke={lightColor()} strokeWidth="5" strokeLinecap="round" opacity="0.7" />
        </svg>
        <div className="wrap">
          {back && <Link className="back-link" to={back.to}><Icon name="back" />{back.text}</Link>}
          <div className="page-title">
            <h1>{title}</h1>
            {actions && <div className="page-actions">{actions}</div>}
          </div>
          {note}
        </div>
      </header>
      <div className="wrap page">{children}</div>
    </main>
  )
}
