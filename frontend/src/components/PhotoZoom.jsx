import { useRef } from 'react'
import Icon from './Icon'

// Slika koja se na klik otvara preko celog ekrana. Zatvara se klikom ili tasterom Esc.
export default function PhotoZoom({ src, alt }) {
  const dialog = useRef(null)

  return (
    <>
      <button type="button" className="photo-button" aria-label={`Uvećaj sliku: ${alt}`}
        onClick={() => dialog.current.showModal()}>
        <img src={src} alt={alt} />
      </button>
      <dialog ref={dialog} className="photo-dialog" aria-label={alt} onClick={() => dialog.current.close()}>
        <img src={src} alt={alt} />
        <button type="button" className="btn on-dark"><Icon name="cross" />Zatvori</button>
      </dialog>
    </>
  )
}
