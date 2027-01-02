import { flushSync } from 'react-dom'

// Prikazuje greške i vodi korisnika na prvo neispravno polje, koje na dugoj formi može biti van ekrana.
// flushSync iscrtava greške odmah, pa je polje već označeno kad ga tražimo.
export function showErrors(form, updateState) {
  flushSync(updateState)
  form.querySelector('[aria-invalid="true"]')?.focus()
}
