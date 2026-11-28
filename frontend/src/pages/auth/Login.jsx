import { useState } from 'react'
import { Link, Navigate, useLocation, useNavigate } from 'react-router-dom'
import { errorMessage } from '../../api/client'
import GoogleButton from '../../components/GoogleButton'
import PasswordField from '../../components/PasswordField'
import { ErrorBox, Field, Spinner } from '../../components/ui'
import { homeFor, useAuth } from '../../context/AuthContext'
import AuthShell from './AuthShell'

export default function Login() {
  const { user, login, google } = useAuth()
  const navigate = useNavigate()
  const location = useLocation()
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)

  if (user) return <Navigate to={homeFor(user)} replace />

  const go = (u) => navigate(location.state?.from?.pathname && u.role === 'USER' ? location.state.from.pathname : homeFor(u), { replace: true })
  const submit = async (e) => {
    e.preventDefault(); setBusy(true); setError('')
    try { go(await login(email.trim(), password)) } catch (err) { setError(errorMessage(err, 'Connexion impossible.')) } finally { setBusy(false) }
  }
  const onGoogle = async (credential) => {
    setError('')
    try { go(await google(credential)) } catch (err) { setError(errorMessage(err, 'Connexion Google impossible.')) }
  }

  return (
    <AuthShell title="Bon retour parmi nous" subtitle="Connectez-vous pour reprendre votre parcours."
      footer={<>Pas encore de compte ? <Link to="/register" className="font-semibold text-primary-600 hover:underline">Créer un compte</Link></>}>
      <form onSubmit={submit} className="space-y-4">
        <ErrorBox>{error}</ErrorBox>
        <Field label="Adresse e-mail"><input type="email" className="input" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="vous@exemple.com" autoComplete="email" required /></Field>
        <Field label="Mot de passe"><PasswordField value={password} onChange={setPassword} /></Field>
        <div className="text-right"><Link to="/forgot-password" className="text-xs font-semibold text-primary-600 hover:underline">Mot de passe oublié ?</Link></div>
        <button className="btn-primary w-full" disabled={busy}>{busy && <Spinner className="!h-4 !w-4 !text-white" />}Se connecter</button>
      </form>
      <div className="flex items-center gap-3 text-xs text-ink-mute"><span className="h-px flex-1 bg-slate-200" />ou<span className="h-px flex-1 bg-slate-200" /></div>
      <GoogleButton onCredential={onGoogle} />
    </AuthShell>
  )
}
