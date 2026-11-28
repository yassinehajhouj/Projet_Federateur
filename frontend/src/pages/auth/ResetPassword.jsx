import { useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { authApi } from '../../api'
import { errorMessage } from '../../api/client'
import PasswordField from '../../components/PasswordField'
import { ErrorBox, Field, Notice, Spinner } from '../../components/ui'
import { passwordIsValid } from '../../lib/password'
import AuthShell from './AuthShell'

export default function ResetPassword() {
  const [params] = useSearchParams()
  const [password, setPassword] = useState('')
  const [confirm, setConfirm] = useState('')
  const [done, setDone] = useState(false)
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const uid = params.get('uid'), token = params.get('token')

  const submit = async (e) => {
    e.preventDefault(); setBusy(true); setError('')
    try { await authApi.resetConfirm({ uid, token, password, password_confirm: confirm }); setDone(true) }
    catch (err) { setError(errorMessage(err)) } finally { setBusy(false) }
  }

  return (
    <AuthShell title="Nouveau mot de passe" footer={<Link to="/login" className="font-semibold text-primary-600 hover:underline">Aller à la connexion</Link>}>
      {!uid || !token ? <ErrorBox>Lien invalide.</ErrorBox> : done ? <Notice tone="ok">Mot de passe mis à jour. Vous pouvez vous connecter.</Notice> : (
        <form onSubmit={submit} className="space-y-4">
          <ErrorBox>{error}</ErrorBox>
          <Field label="Nouveau mot de passe"><PasswordField value={password} onChange={setPassword} showRules autoComplete="new-password" /></Field>
          <Field label="Confirmation" error={confirm && confirm !== password && 'Les mots de passe ne correspondent pas.'}>
            <PasswordField value={confirm} onChange={setConfirm} autoComplete="new-password" />
          </Field>
          <button className="btn-primary w-full" disabled={busy || !passwordIsValid(password) || password !== confirm}>{busy && <Spinner className="!h-4 !w-4 !text-white" />}Enregistrer</button>
        </form>
      )}
    </AuthShell>
  )
}
