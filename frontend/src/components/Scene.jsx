import { lightColor } from '../utils/time'
import SkyLight from './SkyLight'

// Ilustracija jezera: iznad površine čamac i ribolovac, ispod površine ribe i mamac.
const FISH = 'M0 0C22-24 66-26 92-4L122-22C116-8 116 8 122 22L92 6C66 26 22 24 0 0Z'

const fish = [
  { x: 640, y: 555, scale: 1.25, color: '#2a5488' },
  { x: 1010, y: 600, scale: 0.8, color: '#244a7a' },
  { x: 420, y: 735, scale: 0.7, color: '#1f416c' },
]

export default function Scene() {
  return (
    <svg className="scene" viewBox="0 0 1200 800" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
      <defs>
        <linearGradient id="sky" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#1a1a2e" />
          <stop offset="1" stopColor="#27477a" />
        </linearGradient>
        <linearGradient id="water" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#17457c" />
          <stop offset="1" stopColor="#101a33" />
        </linearGradient>
      </defs>

      <rect width="1200" height="440" fill="url(#sky)" />
      <SkyLight x={872} y={262} r={104} />
      <path d="M0 340C120 270 230 250 340 300S560 360 690 322 850 322 960 312 1090 262 1200 300V440H0Z" fill="#22406d" />
      <path d="M0 400C160 340 300 350 430 388S700 420 820 396 1080 360 1200 392V440H0Z" fill="#172c50" />

      <rect y="432" width="1200" height="368" fill="url(#water)" />
      <g fill={lightColor()}>
        <rect x="880" y="446" width="120" height="7" rx="3.5" opacity="0.8" />
        <rect x="872" y="464" width="96" height="6" rx="3" opacity="0.5" />
        <rect x="842" y="482" width="86" height="5" rx="2.5" opacity="0.3" />
      </g>
      <path d="M0 432H1200" stroke="#5f8dc4" strokeWidth="2" opacity="0.6" />

      {fish.map(({ x, y, scale, color }) => (
        <g key={x} transform={`translate(${x} ${y}) scale(${scale})`}>
          <g className="swim" style={{ animationDuration: `${9 / scale}s` }}>
            <path d={FISH} fill={color} />
            <circle cx="20" cy="-5" r="3" fill="#f5f5f5" opacity="0.8" />
          </g>
        </g>
      ))}

      <g className="float">
        <path d="M588 268Q560 330 562 432V562" fill="none" stroke="#f5f5f5" strokeWidth="1.6" opacity="0.75" />
        <ellipse cx="562" cy="434" rx="26" ry="4" fill="none" stroke="#f5f5f5" strokeWidth="1.6" opacity="0.6" />
        <path d="M562 560v14a9 9 0 1 1-17 4" fill="none" stroke="#f5f5f5" strokeWidth="3" strokeLinecap="round" />
        <circle cx="562" cy="556" r="7" fill="#e94560" />

        <g>
          <path d="M700 352L588 268" stroke="#0e0e1c" strokeWidth="4" strokeLinecap="round" />
          <path d="M722 404C716 366 724 336 746 332S780 356 778 404Z" fill="#0e0e1c" />
          <path d="M742 346L700 354" stroke="#0e0e1c" strokeWidth="13" strokeLinecap="round" />
          <circle cx="748" cy="314" r="16" fill="#0e0e1c" />
          <path d="M722 309C734 294 762 292 774 307Z" fill="#e94560" />
          <path d="M648 396H868C858 428 838 446 812 446H698C672 446 656 424 648 396Z" fill="#0e0e1c" />
          <path d="M648 396H868L865 405H652Z" fill="#f5f5f5" />
        </g>
      </g>
    </svg>
  )
}
