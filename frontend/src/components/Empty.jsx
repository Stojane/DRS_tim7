// Prazna lista: ribica i poruka, uz opcioni link ispod.
export default function Empty({ text, children }) {
  return (
    <div className="card empty">
      <svg viewBox="0 0 150 80" aria-hidden="true">
        <path d="M14 38C36 14 80 12 106 34L136 16C130 30 130 46 136 60L106 44C80 66 36 62 14 38Z" fill="#c5d3e8" />
        <circle cx="36" cy="33" r="3.5" fill="#1a1a2e" />
        <path d="M4 72q9-7 18 0t18 0 18 0 18 0 18 0 18 0 18 0" fill="none" stroke="#9db3d1" strokeWidth="3" strokeLinecap="round" />
      </svg>
      <p>{text}</p>
      {children}
    </div>
  )
}
