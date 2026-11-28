import { useState } from 'react'
import { Link, Navigate, useNavigate } from 'react-router-dom'
import { errorMessage } from '../../api/client'
import GoogleButton from '../../components/GoogleButton'
import PasswordField from '../../components/PasswordField'
import { ErrorBox, Field, Spinner } from '../../components/ui'
import { homeFor, useAuth } from '../../context/AuthContext'
import { emailIsValid, passwordIsValid } from '../../lib/password'
import AuthShell from './AuthShell'

export default function Register() {
  const { user, register, google } = useAuth()
  const navigate = useNavigate()
  const [f, setF] = useState({ last_name: '', first_name: '', email: '', password: '', password_confirm: '', account_type: 'USER' })
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const set = (k) => (v) => setF((s) => ({ ...s, [k]: v }))

  if (user) return <Navigate to={homeFor(user)} replace />

  const emailOk = !f.email || emailIsValid(f.email)
  const matchOk = !f.password_confirm || f.password === f.password_confirm
  const canSubmit = f.first_name && f.last_name && emailIsValid(f.email) && passwordIsValid(f.password) && f.password === f.password_confirm

  const submit = async (e) => {
    e.preventDefault(); setBusy(true); setError('')
    try { navigate(homeFor(await register({ ...f, email: f.email.trim() })), { replace: true }) }
    catch (err) { setError(errorMessage(err, 'Inscription impossible.')) } finally { setBusy(false) }
  }
  const onGoogle = async (credential) => {
    try { navigate(homeFor(await google(credential, f.account_type)), { replace: true }) } catch (err) { setError(errorMessage(err)) }
  }

  return (
    <AuthShell title="Créer votre compte" subtitle="Rejoignez LearnTEA et personnalisez votre apprentissage."
      footer={<>Déjà inscrit ? <Link to="/login" className="font-semibold text-primary-600 hover:underline">Se connecter</Link></>}>
      <div className="grid grid-cols-2 gap-2" role="radiogroup" aria-label="Type de compte">
        {[['USER', 'Apprenant', 'Je veux suivre des cours'], ['TEACHER', 'Enseignant', 'Je veux publier des cours']].map(([v, t, d]) => (
          <button key={v} type="button" role="radio" aria-checked={f.account_type === v} onClick={() => set('account_type')(v)}
            className={`rounded-xl border-2 p-3 text-left transition ${f.account_type === v ? 'border-secondary-500 bg-secondary-50/50' : 'border-slate-100 hover:bg-slate-50'}`}>
            <p className="text-sm font-semibold">{t}</p><p className="text-xs text-ink-soft">{d}</p>
          </button>))}
      </div>
      <GoogleButton onCredential={onGoogle} text="signup_with" />
      <div className="flex items-center gap-3 text-xs text-ink-mute"><span className="h-px flex-1 bg-slate-200" />ou avec votre e-mail<span className="h-px flex-1 bg-slate-200" /></div>
      <form onSubmit={submit} className="space-y-4">
        <ErrorBox>{error}</ErrorBox>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Nom"><input className="input" value={f.last_name} onChange={(e) => set('last_name')(e.target.value)} autoComplete="family-name" required /></Field>
          <Field label="Prénom"><input className="input" value={f.first_name} onChange={(e) => set('first_name')(e.target.value)} autoComplete="given-name" required /></Field>
        </div>
        <Field label="Adresse e-mail" error={!emailOk && 'Adresse e-mail invalide.'}>
          <input type="email" className="input" value={f.email} onChange={(e) => set('email')(e.target.value)} autoComplete="email" required />
        </Field>
        <Field label="Mot de passe"><PasswordField value={f.password} onChange={set('password')} showRules autoComplete="new-password" /></Field>
        <Field label="Confirmer le mot de passe" error={!matchOk && 'Les mots de passe ne correspondent pas.'}>
          <PasswordField value={f.password_confirm} onChange={set('password_confirm')} autoComplete="new-password" />
        </Field>
        <button className="btn-primary w-full" disabled={busy || !canSubmit}>{busy && <Spinner className="!h-4 !w-4 !text-white" />}Créer mon compte</button>
      </form>
    </AuthShell>
  )
}
