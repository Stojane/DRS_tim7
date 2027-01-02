// Izbor slike sa tekstom na srpskom, jer se tekst običnog polja menja sa jezikom browsera.
export default function FileInput({ ref, id, file, invalid, onChange }) {
  return (
    <div className="file-input">
      <input ref={ref} id={id} type="file" accept="image/jpeg,image/png"
        aria-invalid={invalid} aria-describedby={invalid ? id + '-error' : undefined}
        onChange={event => onChange(event.target.files[0] || null)} />
      <label className="btn secondary" htmlFor={id}>Izaberi sliku</label>
      <span>{file ? file.name : 'Slika nije izabrana'}</span>
    </div>
  )
}
