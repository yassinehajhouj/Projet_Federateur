import { useEffect, useRef, useState } from 'react'

const CLIENT_ID = import.meta.env.VITE_GOOGLE_CLIENT_ID

/** Bouton Google Identity Services (OAuth 2.0). Le jeton d'identité est vérifié côté serveur. */
export default function GoogleButton({ onCredential, text = 'signin_with' }) {
  const ref = useRef(null)
  const [failed, setFailed] = useState(false)

  useEffect(() => {
    if (!CLIENT_ID) return
    const init = () => {
      window.google.accounts.id.initialize({ client_id: CLIENT_ID, callback: (r) => onCredential(r.credential) })
      window.google.accounts.id.renderButton(ref.current, { theme: 'outline', size: 'large', text, shape: 'pill', width: 320, locale: 'fr' })
    }
    if (window.google?.accounts?.id) return init()
    const s = document.createElement('script')
    s.src = 'https://accounts.google.com/gsi/client'
    s.async = true
    s.onload = init
    s.onerror = () => setFailed(true)
    document.head.appendChild(s)
  }, [onCredential, text])

  if (!CLIENT_ID) {
    return (
      <button type="button" disabled className="btn-ghost w-full" title="Définissez VITE_GOOGLE_CLIENT_ID pour activer Google">
        Continuer avec Google (non configuré)
      </button>
    )
  }
  return failed ? <p className="text-center text-xs text-red-600">Impossible de charger Google.</p> : <div ref={ref} className="flex justify-center" />
}
