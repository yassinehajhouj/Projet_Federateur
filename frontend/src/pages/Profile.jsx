import { useEffect, useRef, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { Award, Camera, KeyRound, LogOut, Sparkles, Target, Trash2, User as UserIcon } from 'lucide-react'
import { analyticsApi, authApi, learningApi, recoApi } from '../api'
import { errorMessage } from '../api/client'
import PasswordField from '../components/PasswordField'
import { Badge, Empty, ErrorBox, Field, Notice, PageHeader, PageLoader } from '../components/ui'
import { useAuth } from '../context/AuthContext'
import { DOMAINS, LEVELS, ROLES, fmtDate } from '../lib/labels'
import { passwordIsValid } from '../lib/password'
import Onboarding from './student/Onboarding'

const TABS = [
  ['info', 'Informations', UserIcon, null],
  ['security', 'Sécurité', KeyRound, null],
  ['learning', 'Apprentissage', Target, 'USER'],
  ['results', 'Historique et résultats', Award, 'USER'],
  ['recos', 'Recommandations', Sparkles, 'USER'],
]

export default function Profile() {
  const { user, logout } = useAuth()
  const [tab, setTab] = useState('info')
  const tabs = TABS.filter(([, , , role]) => !role || role === user.role)
  return (
    <div className="page max-w-4xl space-y-6">
      <PageHeader title="Mon profil" subtitle={`${user.email} · ${ROLES[user.role]}`} />
      <div className="flex flex-wrap gap-2" role="tablist">
        {tabs.map(([k, label, Icon]) => (
          <button key={k} role="tab" aria-selected={tab === k} onClick={() => setTab(k)}
            className={`flex items-center gap-2 rounded-full px-4 py-2 text-sm font-medium transition ${tab === k ? 'bg-secondary-600 text-white' : 'bg-white text-ink-soft ring-1 ring-slate-200 hover:bg-slate-50'}`}>
            <Icon className="h-4 w-4" />{label}</button>
        ))}
      </div>
      {tab === 'info' && <InfoTab />}
      {tab === 'security' && <SecurityTab onLogout={logout} />}
      {tab === 'learning' && <LearningTab />}
      {tab === 'results' && <ResultsTab />}
      {tab === 'recos' && <RecosTab />}
    </div>
  )
}

function InfoTab() {
  const { user, refreshUser } = useAuth()
  const [form, setForm] = useState({ first_name: user.first_name, last_name: user.last_name })
  const [email, setEmail] = useState({ email: user.email, password: '' })
  const [msg, setMsg] = useState('')
  const [error, setError] = useState('')
  const [motivation, setMotivation] = useState('')
  const [reqSent, setReqSent] = useState(false)
  const fileRef = useRef(null)

  const run = async (fn, ok) => { setMsg(''); setError(''); try { await fn(); await refreshUser(); setMsg(ok) } catch (e) { setError(errorMessage(e)) } }

  return (
    <div className="space-y-6">
      <ErrorBox>{error}</ErrorBox>{msg && <Notice tone="ok">{msg}</Notice>}
      <section className="card flex flex-wrap items-center gap-5 p-6">
        {user.avatar ? <img src={user.avatar} alt="Photo de profil" className="h-24 w-24 rounded-full object-cover ring-4 ring-secondary-50" />
          : <span className="flex h-24 w-24 items-center justify-center rounded-full bg-secondary-100 text-3xl font-bold text-secondary-700">{(user.first_name?.[0] || '?').toUpperCase()}{(user.last_name?.[0] || '').toUpperCase()}</span>}
        <div className="space-y-2">
          <p className="font-semibold">Photo de profil</p>
          <input ref={fileRef} type="file" accept="image/png,image/jpeg,image/webp" className="hidden"
            onChange={(e) => { const f = e.target.files?.[0]; if (f) run(() => authApi.uploadAvatar(f), 'Photo mise à jour.'); e.target.value = '' }} />
          <div className="flex gap-2">
            <button className="btn-soft" onClick={() => fileRef.current.click()}><Camera className="h-4 w-4" />Changer la photo</button>
            {user.avatar && <button className="btn-ghost" onClick={() => run(() => authApi.removeAvatar(), 'Photo supprimée.')}>Retirer</button>}
          </div>
          <p className="text-xs text-ink-mute">JPEG, PNG ou WebP, 5 Mo max.</p>
        </div>
      </section>

      <form onSubmit={(e) => { e.preventDefault(); run(() => authApi.updateMe(form), 'Profil mis à jour.') }} className="card space-y-4 p-6">
        <h2 className="text-lg font-bold">Informations personnelles</h2>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Prénom"><input className="input" value={form.first_name} onChange={(e) => setForm({ ...form, first_name: e.target.value })} required /></Field>
          <Field label="Nom"><input className="input" value={form.last_name} onChange={(e) => setForm({ ...form, last_name: e.target.value })} required /></Field>
        </div>
        <button className="btn-primary">Enregistrer</button>
      </form>

      <form onSubmit={(e) => { e.preventDefault(); run(() => authApi.changeEmail(email), 'Adresse e-mail modifiée.') }} className="card space-y-4 p-6">
        <h2 className="text-lg font-bold">Adresse e-mail</h2>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Nouvelle adresse"><input type="email" className="input" value={email.email} onChange={(e) => setEmail({ ...email, email: e.target.value })} required /></Field>
          {user.has_password && <Field label="Mot de passe actuel"><PasswordField value={email.password} onChange={(v) => setEmail({ ...email, password: v })} /></Field>}
        </div>
        <button className="btn-soft" disabled={email.email === user.email}>Modifier l’adresse</button>
      </form>

      {user.role === 'USER' && (
        <form onSubmit={async (e) => { e.preventDefault(); try { await authApi.requestTeacher(motivation); setReqSent(true) } catch (err) { setError(errorMessage(err)) } }} className="card space-y-3 p-6">
          <h2 className="text-lg font-bold">Devenir enseignant</h2>
          <p className="text-sm text-ink-soft">Présentez votre expertise : un administrateur examinera votre demande.</p>
          {reqSent ? <Notice tone="ok">Demande envoyée. Un administrateur l’examinera.</Notice> : <>
            <textarea className="input min-h-[90px]" placeholder="Votre expertise et les cours que vous souhaitez proposer…" value={motivation} onChange={(e) => setMotivation(e.target.value)} required minLength={20} />
            <button className="btn-soft">Envoyer la demande</button></>}
        </form>
      )}
    </div>
  )
}

function SecurityTab({ onLogout }) {
  const { user } = useAuth()
  const navigate = useNavigate()
  const [f, setF] = useState({ current_password: '', password: '', password_confirm: '' })
  const [msg, setMsg] = useState('')
  const [error, setError] = useState('')
  const [delPw, setDelPw] = useState('')
  const [confirmDel, setConfirmDel] = useState(false)

  const change = async (e) => {
    e.preventDefault(); setMsg(''); setError('')
    try { await authApi.changePassword(f); setMsg('Mot de passe modifié.'); setF({ current_password: '', password: '', password_confirm: '' }) } catch (err) { setError(errorMessage(err)) }
  }
  const remove = async () => {
    setError('')
    try { await authApi.deleteAccount(delPw); onLogout(); navigate('/login', { replace: true }) } catch (err) { setError(errorMessage(err)) }
  }
  return (
    <div className="space-y-6">
      <ErrorBox>{error}</ErrorBox>{msg && <Notice tone="ok">{msg}</Notice>}
      <form onSubmit={change} className="card space-y-4 p-6">
        <h2 className="text-lg font-bold">Changer le mot de passe</h2>
        {user.has_password && <Field label="Mot de passe actuel"><PasswordField value={f.current_password} onChange={(v) => setF({ ...f, current_password: v })} /></Field>}
        <Field label="Nouveau mot de passe"><PasswordField value={f.password} onChange={(v) => setF({ ...f, password: v })} showRules autoComplete="new-password" /></Field>
        <Field label="Confirmer" error={f.password_confirm && f.password !== f.password_confirm && 'Les mots de passe ne correspondent pas.'}><PasswordField value={f.password_confirm} onChange={(v) => setF({ ...f, password_confirm: v })} autoComplete="new-password" /></Field>
        <button className="btn-primary" disabled={!passwordIsValid(f.password) || f.password !== f.password_confirm}>Modifier le mot de passe</button>
      </form>

      <section className="card p-6">
        <h2 className="text-lg font-bold">Session</h2>
        <button className="btn-ghost mt-3" onClick={() => { onLogout(); navigate('/login') }}><LogOut className="h-4 w-4" />Se déconnecter</button>
      </section>

      <section className="card border border-red-100 p-6">
        <h2 className="text-lg font-bold text-red-700">Supprimer mon compte</h2>
        <p className="mt-1 text-sm text-ink-soft">Action définitive : votre compte et vos accès seront supprimés.</p>
        {!confirmDel ? <button className="btn-danger mt-3" onClick={() => setConfirmDel(true)}><Trash2 className="h-4 w-4" />Supprimer mon compte</button> : (
          <div className="mt-3 space-y-3">
            {user.has_password && <Field label="Confirmez avec votre mot de passe"><PasswordField value={delPw} onChange={setDelPw} /></Field>}
            <div className="flex gap-2"><button className="btn-danger" onClick={remove}>Oui, supprimer définitivement</button><button className="btn-ghost" onClick={() => setConfirmDel(false)}>Annuler</button></div>
          </div>)}
      </section>
    </div>
  )
}

function LearningTab() {
  const { user, refreshUser } = useAuth()
  const [goals, setGoals] = useState(user.goals || '')
  const [msg, setMsg] = useState('')
  const [error, setError] = useState('')
  const save = async (e) => {
    e.preventDefault(); setMsg(''); setError('')
    try { await authApi.updateMe({ goals }); await refreshUser(); setMsg('Objectifs enregistrés.') } catch (err) { setError(errorMessage(err)) }
  }
  return (
    <div className="space-y-6">
      <Onboarding embedded />
      <form onSubmit={save} className="card space-y-3 p-6">
        <h2 className="text-lg font-bold">Mes objectifs</h2>
        <ErrorBox>{error}</ErrorBox>{msg && <Notice tone="ok">{msg}</Notice>}
        <textarea className="input min-h-[90px]" maxLength={1000} value={goals} onChange={(e) => setGoals(e.target.value)} placeholder="Ex. : devenir administrateur système, obtenir une certification…" />
        <button className="btn-primary">Enregistrer</button>
      </form>
    </div>
  )
}

function ResultsTab() {
  const [d, setD] = useState(null)
  const [error, setError] = useState('')
  useEffect(() => {
    Promise.all([learningApi.mySummary(), analyticsApi.me(), learningApi.myCertificates()])
      .then(([summary, stats, certs]) => setD({ summary, stats, certs })).catch((e) => setError(errorMessage(e)))
  }, [])
  if (error) return <ErrorBox>{error}</ErrorBox>
  if (!d) return <PageLoader />
  const { summary, stats, certs } = d
  const k = stats.kpis
  return (
    <div className="space-y-6">
      <div className="grid gap-3 sm:grid-cols-4">
        {[['Cours suivis', summary.followed], ['Cours terminés', summary.completed], ['Quiz passés', k.quizzes_taken], ['Moyenne', k.avg_score != null ? `${k.avg_score}/10` : '—']].map(([l, v]) => (
          <div key={l} className="card p-4 text-center"><p className="text-2xl font-bold">{v}</p><p className="text-xs text-ink-soft">{l}</p></div>))}
      </div>
      <section className="card p-6"><h2 className="font-bold">Résultats par cours</h2>
        {stats.by_course.length === 0 ? <p className="mt-2 text-sm text-ink-mute">Aucun quiz passé pour l’instant.</p> : (
          <ul className="mt-3 divide-y divide-slate-100 text-sm">{stats.by_course.map((c) => (
            <li key={c.course_id} className="flex items-center justify-between py-2.5"><Link to={`/courses/${c.course_id}`} className="font-medium hover:underline">{c.title}</Link>
              <span className="text-ink-soft">{c.attempts} tentative(s) · moyenne <b>{c.avg_score}/10</b></span></li>))}</ul>)}
      </section>
      <section className="card p-6"><h2 className="font-bold">Historique d’apprentissage</h2>
        {summary.history.length === 0 ? <p className="mt-2 text-sm text-ink-mute">Aucun chapitre validé pour l’instant.</p> : (
          <ul className="mt-3 divide-y divide-slate-100 text-sm">{summary.history.map((h, i) => (
            <li key={i} className="flex items-center justify-between gap-3 py-2.5"><span><b>{h.chapter}</b> <span className="text-ink-mute">· {h.course}</span></span>
              <span className="shrink-0 text-xs text-ink-soft">{h.score != null && `${h.score}/10 · `}{fmtDate(h.at)}</span></li>))}</ul>)}
      </section>
      <section className="card p-6"><h2 className="font-bold">Mes certificats</h2>
        {certs.length === 0 ? <p className="mt-2 text-sm text-ink-mute">Aucun certificat pour l’instant.</p> : (
          <ul className="mt-3 grid gap-3 sm:grid-cols-2">{certs.map((c) => (
            <li key={c.code}><Link to={`/certificates/${c.code}`} className="flex items-center gap-3 rounded-xl border border-slate-100 p-3 hover:bg-slate-50"><Award className="h-6 w-6 text-amber-500" />
              <span className="text-sm"><b>{c.course}</b><br /><span className="text-xs text-ink-mute">{fmtDate(c.issued_at)} · {c.final_score}/10</span></span></Link></li>))}</ul>)}
      </section>
    </div>
  )
}

function RecosTab() {
  const [items, setItems] = useState(null)
  const [error, setError] = useState('')
  useEffect(() => { recoApi.mine().then(setItems).catch((e) => setError(errorMessage(e))) }, [])
  if (error) return <ErrorBox>{error}</ErrorBox>
  if (!items) return <PageLoader />
  if (!items.length) return <Empty title="Aucune recommandation pour le moment">Renseignez vos domaines et passez des quiz : les suggestions s’actualisent avec votre progression.</Empty>
  return (
    <div className="grid gap-3 sm:grid-cols-2">{items.map((r) => (
      <Link key={r.course.id} to={`/courses/${r.course.id}`} className="card p-5 transition hover:shadow-lg">
        <div className="flex flex-wrap gap-1.5"><Badge tone={DOMAINS[r.course.domain]?.tone}>{DOMAINS[r.course.domain]?.short || r.course.domain}</Badge><Badge>{LEVELS[r.course.level]}</Badge></div>
        <p className="mt-2 font-semibold">{r.course.title}</p>
        <p className="mt-1 text-xs text-secondary-700">{r.reason}</p>
      </Link>))}
    </div>
  )
}
