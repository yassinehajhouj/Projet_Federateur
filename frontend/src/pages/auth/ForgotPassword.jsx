import { useState } from 'react'
import { Link } from 'react-router-dom'
import { authApi } from '../../api'
import { errorMessage } from '../../api/client'
import { ErrorBox, Field, Notice, Spinner } from '../../components/ui'
import AuthShell from './AuthShell'

export default function ForgotPassword() {
  const [email, setEmail] = useState('')
  const [done, setDone] = useState('')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)

  const submit = async (e) => {
    e.preventDefault(); setBusy(true); setError('')
    try { setDone((await authApi.resetRequest(email.trim())).detail) } catch (err) { setError(errorMessage(err)) } finally { setBusy(false) }
  }

  return (
    <AuthShell title="Mot de passe oublié" subtitle="Nous vous enverrons un lien pour en choisir un nouveau."
      footer={<Link to="/login" className="font-semibold text-primary-600 hover:underline">← Retour à la connexion</Link>}>
      {done ? <Notice tone="ok">{done}</Notice> : (
        <form onSubmit={submit} className="space-y-4">
          <ErrorBox>{error}</ErrorBox>
          <Field label="Adresse e-mail"><input type="email" className="input" value={email} onChange={(e) => setEmail(e.target.value)} required /></Field>
          <button className="btn-primary w-full" disabled={busy}>{busy && <Spinner className="!h-4 !w-4 !text-white" />}Envoyer le lien</button>
        </form>
      )}
    </AuthShell>
  )
}
