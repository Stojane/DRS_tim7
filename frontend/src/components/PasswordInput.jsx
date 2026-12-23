import { useState } from 'react'

// Polje za lozinku sa dugmetom koje prikazuje ili sakriva ukucani tekst.
export default function PasswordInput(props) {
  const [visible, setVisible] = useState(false)

  return (
    <div className="password">
      <input {...props} type={visible ? 'text' : 'password'} />
      <button type="button" aria-label={visible ? 'Sakrij lozinku' : 'Prikaži lozinku'}
        onClick={() => setVisible(!visible)}>
        {visible ? 'Sakrij' : 'Prikaži'}
      </button>
    </div>
  )
}
