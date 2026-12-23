// Noć je od 19 do 6 časova, po satu na računaru korisnika.
export function isNight() {
  const hour = new Date().getHours()
  return hour >= 19 || hour < 6
}

// Boja sunca ili meseca, i za njihov odsjaj na vodi.
export const lightColor = () => (isNight() ? '#dfe6f3' : '#e94560')
