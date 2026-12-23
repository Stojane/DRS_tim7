import { isNight, lightColor } from '../utils/time'

const STARS = [
  [-5.6, -1.1, 2], [-4.3, -0.3, 1.5], [-3.1, -1.5, 2.4], [-2, -0.5, 1.6], [-1.5, -1.6, 1.8],
  [1.6, -1.4, 2], [2.3, -0.4, 1.5], [3.2, -1.2, 2.4], [4.4, -0.6, 1.6], [5.3, -1.5, 2],
]

// Sunce tokom dana, mesec i zvezde noću. Položaj zvezda je dat u poluprečnicima r.
export default function SkyLight({ x, y, r }) {
  if (!isNight()) return <circle cx={x} cy={y} r={r} fill={lightColor()} />

  return (
    <g>
      {STARS.map(([dx, dy, size]) => (
        <circle key={dx} cx={x + dx * r} cy={y + dy * r} r={size} fill="#fff" opacity="0.75" />
      ))}
      <circle cx={x} cy={y} r={r} fill={lightColor()} />
      <g fill="#c3cee2">
        <circle cx={x - r * 0.35} cy={y - r * 0.3} r={r * 0.2} />
        <circle cx={x + r * 0.3} cy={y - r * 0.52} r={r * 0.12} />
        <circle cx={x + r * 0.35} cy={y + r * 0.05} r={r * 0.16} />
      </g>
    </g>
  )
}
