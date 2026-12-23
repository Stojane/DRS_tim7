// Obrisi kartica dok se lokacije učitavaju.
export default function CardSkeletons({ count = 4 }) {
  return (
    <div className="location-grid" role="status" aria-label="Učitavanje lokacija">
      {Array.from({ length: count }, (_, number) => (
        <div className="card location-card skeleton" key={number} aria-hidden="true">
          <div className="location-photo" />
          <div className="location-body"><span /><span /></div>
        </div>
      ))}
    </div>
  )
}
