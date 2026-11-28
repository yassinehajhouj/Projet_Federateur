import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { Check } from 'lucide-react'
import { authApi } from '../../api'
import { errorMessage } from '../../api/client'
import { ErrorBox, Notice, PageLoader, Spinner } from '../../components/ui'
import { useAuth } from '../../context/AuthContext'
import { DOMAINS, LEVELS } from '../../lib/labels'

/** Formulaire de personnalisation : domaines d'intérêt + un niveau par domaine.
 *  Utilisé à la première connexion (obligatoire) et dans le profil (modification). */
export default function Onboarding({ embedded = false }) {
  const { user, refreshUser } = useAuth()
  const navigate = useNavigate()
  const [sel, setSel] = useState({}) // { DATA: 'BEGINNER', ... }
  const [loading, setLoading] = useState(true)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [saved, setSaved] = useState(false)

  useEffect(() => {
    authApi.getPreferences().then((r) => setSel(Object.fromEntries(r.preferences.map((p) => [p.domain, p.level])))).finally(() => setLoading(false))
  }, [])

  const toggle = (d) => setSel((s) => { const n = { ...s }; if (n[d]) delete n[d]; else n[d] = 'BEGINNER'; return n })
  const chosen = Object.keys(sel)

  const submit = async () => {
    setBusy(true); setError(''); setSaved(false)
    try {
      await authApi.savePreferences(chosen.map((domain) => ({ domain, level: sel[domain] })))
      await refreshUser()
      if (embedded) setSaved(true); else navigate('/', { replace: true })
    } catch (e) { setError(errorMessage(e)) } finally { setBusy(false) }
  }

  if (loading) return <PageLoader />
  const body = (
    <div className="card p-6 sm:p-8">
      {!embedded && <>
        <h1 className="text-2xl font-bold tracking-tight">Bienvenue {user?.first_name} 👋</h1>
        <p className="mt-1 text-sm text-ink-soft">Choisissez vos domaines et votre niveau dans chacun : nous adapterons vos parcours et vos recommandations.</p>
      </>}
      {embedded && <h2 className="text-lg font-bold">Mes domaines et niveaux</h2>}
      <div className="mt-6 grid gap-3 sm:grid-cols-2">
        {Object.entries(DOMAINS).map(([key, d]) => {
          const on = !!sel[key]
          return (
            <div key={key} className={`rounded-2xl border-2 p-4 transition ${on ? 'border-secondary-500 bg-secondary-50/40' : 'border-slate-100'}`}>
              <button type="button" onClick={() => toggle(key)} aria-pressed={on} className="flex w-full items-center justify-between text-left">
                <span className="font-semibold">{d.label}</span>
                <span className={`flex h-6 w-6 items-center justify-center rounded-full border ${on ? 'border-secondary-600 bg-secondary-600 text-white' : 'border-slate-300'}`}>{on && <Check className="h-3.5 w-3.5" />}</span>
              </button>
              {on && (
                <div className="mt-3 flex gap-1.5" role="radiogroup" aria-label={`Niveau en ${d.short}`}>
                  {Object.entries(LEVELS).map(([lv, label]) => (
                    <button key={lv} role="radio" aria-checked={sel[key] === lv} type="button" onClick={() => setSel((s) => ({ ...s, [key]: lv }))}
                      className={`flex-1 rounded-lg px-2 py-1.5 text-xs font-semibold transition ${sel[key] === lv ? 'bg-secondary-600 text-white' : 'bg-white text-ink-soft ring-1 ring-slate-200 hover:bg-slate-50'}`}>{label}</button>
                  ))}
                </div>
              )}
            </div>
          )
        })}
      </div>
      <div className="mt-5 space-y-3"><ErrorBox>{error}</ErrorBox>{saved && <Notice tone="ok">Préférences enregistrées.</Notice>}</div>
      <div className="mt-6 flex items-center justify-between">
        <p className="text-xs text-ink-mute">{chosen.length ? `${chosen.length} domaine(s) sélectionné(s)` : 'Sélectionnez au moins un domaine.'}</p>
        <button className="btn-primary" disabled={!chosen.length || busy} onClick={submit}>{busy && <Spinner className="!h-4 !w-4 !text-white" />}{embedded ? 'Enregistrer' : 'Valider et accéder à mon tableau de bord'}</button>
      </div>
    </div>
  )
  return embedded ? body : <div className="mx-auto flex min-h-screen max-w-3xl items-center px-4 py-10">{body}</div>
}
