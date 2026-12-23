// Kratka poruka u uglu ekrana: showToast('Lokacija je sačuvana.'). Prikazuje je komponenta Toast.
export const TOAST_EVENT = 'app-toast'

export function showToast(text) {
  window.dispatchEvent(new CustomEvent(TOAST_EVENT, { detail: text }))
}
