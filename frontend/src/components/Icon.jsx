// Ikonice u istom stilu: linija 1.8, mreža 24x24, boja teksta u kom stoje.
const PATHS = {
  water: 'M12 3.5c3.4 4 5.8 7 5.8 10.2a5.8 5.8 0 0 1-11.6 0C6.2 10.5 8.6 7.5 12 3.5Z',
  fish: 'M3 12c3-5 9.5-6 14-1.2L21 7.5v9L17 13.2C12.5 18 6 17 3 12ZM7.6 11.2v.01',
  season: 'M5 5.5h14v14H5ZM5 10h14M9 3v4M15 3v4',
  sun: 'M12 8a4 4 0 1 1 0 8 4 4 0 0 1 0-8ZM12 2.5v2M12 19.5v2M2.5 12h2M19.5 12h2M5.3 5.3l1.4 1.4M17.3 17.3l1.4 1.4M5.3 18.7l1.4-1.4M17.3 6.7l1.4-1.4',
  temperature: 'M10 14V5.5a2 2 0 0 1 4 0V14a4 4 0 1 1-4 0ZM12 10v7',
  wind: 'M3 9h11a2.75 2.75 0 1 0-2.6-3.6M3 13h15a2.75 2.75 0 1 1-2.6 3.6M3 17h7.5',
  pressure: 'M12 4a8.5 8.5 0 0 1 6.5 14h-13A8.5 8.5 0 0 1 12 4ZM12 13.5l3.5-4M12 7v.01M7.5 12.5v.01',
  clock: 'M12 3.5a8.5 8.5 0 1 1 0 17 8.5 8.5 0 0 1 0-17ZM12 7.5V12l3 2',
  level: 'M5 19v-4M10 19v-7M15 19V9M20 19V5',
  people: 'M9 11.5a3.5 3.5 0 1 0 0-7 3.5 3.5 0 0 0 0 7ZM2.5 19.5c.5-3.5 3-5.5 6.5-5.5s6 2 6.5 5.5M15.5 4.8a3.5 3.5 0 0 1 0 6.4M18 14.5c2 .8 3.2 2.5 3.5 5',
  pin: 'M12 21c4.5-4.6 7-8 7-11a7 7 0 0 0-14 0c0 3 2.5 6.4 7 11ZM12 7.5a2.5 2.5 0 1 1 0 5 2.5 2.5 0 0 1 0-5Z',
  tackle: 'M4 9.5h16v10H4ZM8.5 9.5v-3a1.5 1.5 0 0 1 1.5-1.5h4a1.5 1.5 0 0 1 1.5 1.5v3M4 14h16M12 12.7v2.6',
  hook: 'M14.5 3v11.5a4.5 4.5 0 0 1-9 0V13l2.5 2.5M14.5 3a1.5 1.5 0 1 0 .01 0',
  heart: 'M12 20C6.5 15.8 3.5 12.7 3.5 9A4.5 4.5 0 0 1 12 6.9 4.5 4.5 0 0 1 20.5 9c0 3.7-3 6.8-8.5 11Z',
  star: 'M12 3.8l2.5 5.2 5.7.8-4.1 4 1 5.7-5.1-2.7-5.1 2.7 1-5.7-4.1-4 5.7-.8Z',
  warning: 'M12 4L21 19.5H3ZM12 10v4.5M12 17v.01',
  check: 'M5 12.5l4.5 4.5L19 7.5',
  cross: 'M7 7l10 10M17 7L7 17',
  plus: 'M12 5v14M5 12h14',
  back: 'M19 12H5M11 6l-6 6 6 6',
}

export default function Icon({ name, filled = false }) {
  return (
    <svg className="icon" viewBox="0 0 24 24" aria-hidden="true" fill={filled ? 'currentColor' : 'none'}
      stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
      <path d={PATHS[name]} />
    </svg>
  )
}
