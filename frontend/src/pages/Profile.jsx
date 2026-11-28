import { useState } from 'react'
import { authApi } from '../api'
import { errorMessage } from '../api/client'
import { ErrorBox, Field, Notice, PageHeader } from '../components/ui'
import { useAuth } from '../context/AuthContext'
import { ROLES } from '../lib/labels'
import Onboarding from './student/Onboarding'

export default function Profile() {
  const { user, refreshUser } = useAuth()
  const [form, setForm] = useState({ first_name: user.first_name, last_name: user.last_name })
  const [msg, setMsg] = useState('')
  const [error, setError] = useState('')
  const [motivation, setMotivation] = useState('')
  const [reqSent, setReqSent] = useState(false)

  const save = async (e) => {
    e.preventDefault(); setMsg(''); setError('')
    try { await authApi.updateMe(form); await refreshUser(); setMsg('Profil mis à jour.') } catch (err) { setError(errorMessage(err)) }
  }
  const requestTeacher = async (e) => {
    e.preventDefault(); setError('')
    try { await authApi.requestTeacher(motivation); setReqSent(true) } catch (err) { setError(errorMessage(err)) }
  }

  return (
    <div className="page max-w-3xl space-y-6">
      <PageHeader title="Mon profil" subtitle={`${user.email} · ${ROLES[user.role]}`} />
      <form onSubmit={save} className="card space-y-4 p-6">
        <h2 className="text-lg font-bold">Informations personnelles</h2>
        <ErrorBox>{error}</ErrorBox>{msg && <Notice tone="ok">{msg}</Notice>}
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Prénom"><input className="input" value={form.first_name} onChange={(e) => setForm({ ...form, first_name: e.target.value })} required /></Field>
          <Field label="Nom"><input className="input" value={form.last_name} onChange={(e) => setForm({ ...form, last_name: e.target.value })} required /></Field>
        </div>
        <button className="btn-primary">Enregistrer</button>
      </form>

      {user.role === 'USER' && <Onboarding embedded />}

      {user.role === 'USER' && (
        <form onSubmit={requestTeacher} className="card space-y-3 p-6">
          <h2 className="text-lg font-bold">Devenir enseignant</h2>
          <p className="text-sm text-ink-soft">Les comptes enseignants sont attribués par un administrateur après examen de votre demande.</p>
          {reqSent ? <Notice tone="ok">Demande envoyée. Un administrateur l’examinera.</Notice> : <>
            <textarea className="input min-h-[90px]" placeholder="Présentez votre expertise et les cours que vous souhaitez proposer…" value={motivation} onChange={(e) => setMotivation(e.target.value)} required minLength={20} />
            <button className="btn-soft">Envoyer la demande</button></>}
        </form>
      )}
    </div>
  )
}
