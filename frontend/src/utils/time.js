// Noć je od 19 do 6 časova, po satu na računaru korisnika.
export function isNight() {
  const hour = new Date().getHours()
  return hour >= 19 || hour < 6
}

// Boja sunca ili meseca, i za njihov odsjaj na vodi.
export const lightColor = () => (isNight() ? '#dfe6f3' : '#e94560')

// Server šalje UTC vreme bez oznake zone, pa se dodaje Z da bi datum bio po lokalnom vremenu.
export function formatDate(utc) {
  return new Date(`${utc}Z`).toLocaleDateString('sr-Latn-RS')
}
