import { useId } from 'react'

// Potvrda brisanja. Roditelj je otvara sa dialog.current.showModal().
export default function ConfirmDialog({ ref, title, confirmText, busy, onConfirm, children }) {
  // Na istoj stranici može biti više prozora, pa svaki ima svoje id vrednosti.
  const id = useId()

  return (
    <dialog ref={ref} aria-labelledby={id + 'title'} aria-describedby={id + 'info'}
      onCancel={(event) => { if (busy) event.preventDefault() }}>
      <h2 id={id + 'title'}>{title}</h2>
      <p id={id + 'info'}>{children}</p>
      <div className="user-actions">
        <button type="button" className="btn secondary" disabled={busy} onClick={(event) => event.target.closest('dialog').close()}>
          Odustani
        </button>
        <button type="button" className="btn danger" disabled={busy} onClick={onConfirm}>
          {busy ? 'Brisanje…' : confirmText}
        </button>
      </div>
    </dialog>
  )
}
