// Potvrda brisanja. Roditelj je otvara sa dialog.current.showModal().
export default function ConfirmDialog({ ref, title, confirmText, busy, onConfirm, children }) {
  return (
    <dialog ref={ref} aria-labelledby="confirm-title" aria-describedby="confirm-info"
      onCancel={(event) => { if (busy) event.preventDefault() }}>
      <h2 id="confirm-title">{title}</h2>
      <p id="confirm-info">{children}</p>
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
