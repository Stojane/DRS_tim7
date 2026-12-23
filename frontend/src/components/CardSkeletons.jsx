// Obrisi kartica dok se lokacije učitavaju.
export default function CardSkeletons() {
  return (
    <div className="location-grid" role="status" aria-label="Učitavanje lokacija">
      {[1, 2, 3, 4].map(number => (
        <div className="card location-card skeleton" key={number} aria-hidden="true">
          <div className="location-photo" />
          <div className="location-body"><span /><span /></div>
        </div>
      ))}
    </div>
  )
}
