import { useEffect, useState } from 'react'
import { TOAST_EVENT } from '../utils/toast'
import Icon from './Icon'

// Stoji u App.jsx, pa poruka ostaje vidljiva i kad se posle čuvanja promeni stranica.
export default function Toast() {
  const [toast, setToast] = useState(null)

  useEffect(() => {
    const show = (event) => setToast({ text: event.detail })
    window.addEventListener(TOAST_EVENT, show)
    return () => window.removeEventListener(TOAST_EVENT, show)
  }, [])

  useEffect(() => {
    if (!toast) return
    const timer = setTimeout(() => setToast(null), 4000)
    return () => clearTimeout(timer)
  }, [toast])

  return (
    <div className="toast-area" role="status">
      {toast && <div className="toast"><Icon name="check" />{toast.text}</div>}
    </div>
  )
}
