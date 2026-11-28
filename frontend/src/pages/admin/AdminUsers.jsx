import { useCallback, useEffect, useState } from 'react'
import { Plus, Power, Trash2 } from 'lucide-react'
import { authApi } from '../../api'
import { errorMessage } from '../../api/client'
import PasswordField from '../../components/PasswordField'
import { Badge, Empty, ErrorBox, Field, Modal, Notice, PageHeader, PageLoader } from '../../components/ui'
import { useAuth } from '../../context/AuthContext'
import { ROLES, fmtDate } from '../../lib/labels'
import { passwordIsValid } from '../../lib/password'

const ROLE_TONE = { USER: 'bg-slate-100 text-slate-600', TEACHER: 'bg-secondary-50 text-secondary-700', ADMIN: 'bg-primary-50 text-primary-700' }

export default function AdminUsers() {
  const { user: me } = useAuth()
  const [users, setUsers] = useState(null)
  const [requests, setRequests] = useState([])
  const [search, setSearch] = useState('')
  const [role, setRole] = useState('')
  const [active, setActive] = useState('')
  const [error, setError] = useState('')
  const [edit, setEdit] = useState(null)
  const [create, setCreate] = useState(null)

  const load = useCallback(() => {
    authApi.users({ search: search || undefined, role: role || undefined, active: active || undefined }).then(setUsers).catch((e) => setError(errorMessage(e)))
    authApi.teacherRequests().then(setRequests).catch(() => {})
  }, [search, role, active])
  useEffect(() => { const t = setTimeout(load, 250); return () => clearTimeout(t) }, [load])

  const act = async (fn) => { setError(''); try { await fn(); load() } catch (e) { setError(errorMessage(e)) } }
  const pending = requests.filter((r) => r.status === 'PENDING')

  return (
    <div className="page space-y-6">
      <PageHeader title="Utilisateurs" subtitle="Comptes, rôles et demandes d’accès enseignant." actions={<button className="btn-secondary" onClick={() => setCreate({ role: 'TEACHER', first_name: '', last_name: '', email: '', password: '' })}><Plus className="h-4 w-4" />Créer un compte</button>} />
      <ErrorBox>{error}</ErrorBox>

      {pending.length > 0 && (
        <div className="card p-5"><h2 className="font-bold">Demandes enseignant en attente ({pending.length})</h2>
          <ul className="mt-3 divide-y divide-slate-100">{pending.map((r) => (
            <li key={r.id} className="flex flex-wrap items-start justify-between gap-3 py-3 text-sm">
              <div className="min-w-0 max-w-xl"><p className="font-medium">{r.user_name} <span className="text-ink-mute">· {r.user_email}</span></p><p className="mt-1 text-ink-soft">{r.motivation}</p></div>
              <div className="flex gap-2"><button className="btn-primary !py-1.5" onClick={() => act(() => authApi.reviewTeacherRequest(r.id, 'APPROVED'))}>Approuver</button><button className="btn-danger !py-1.5" onClick={() => act(() => authApi.reviewTeacherRequest(r.id, 'REJECTED'))}>Refuser</button></div>
            </li>))}</ul></div>
      )}

      <div className="flex flex-wrap gap-3">
        <input className="input !w-72" placeholder="Rechercher (nom, e-mail)…" value={search} onChange={(e) => setSearch(e.target.value)} aria-label="Rechercher" />
        <select className="input !w-auto" value={role} onChange={(e) => setRole(e.target.value)} aria-label="Rôle"><option value="">Tous les rôles</option>{Object.entries(ROLES).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select>
        <select className="input !w-auto" value={active} onChange={(e) => setActive(e.target.value)} aria-label="Statut"><option value="">Tous les statuts</option><option value="true">Actifs</option><option value="false">Désactivés</option></select>
      </div>

      {!users ? <PageLoader /> : users.length === 0 ? <Empty title="Aucun utilisateur" /> : (
        <div className="card overflow-x-auto"><table className="w-full text-left text-sm">
          <thead className="border-b border-slate-100 bg-slate-50/60 text-xs text-ink-soft"><tr><th className="px-5 py-3">Utilisateur</th><th>Rôle</th><th>Statut</th><th>Inscrit le</th><th>Dernière connexion</th><th className="pr-5 text-right">Actions</th></tr></thead>
          <tbody>{users.map((u) => (
            <tr key={u.id} className="border-b border-slate-50 last:border-0">
              <td className="px-5 py-3"><p className="font-medium">{u.first_name} {u.last_name}</p><p className="text-xs text-ink-mute">{u.email}</p></td>
              <td><Badge tone={ROLE_TONE[u.role]}>{ROLES[u.role]}</Badge></td>
              <td><Badge tone={u.is_active ? 'bg-emerald-50 text-emerald-700' : 'bg-red-50 text-red-600'}>{u.is_active ? 'Actif' : 'Désactivé'}</Badge></td>
              <td className="text-xs text-ink-soft">{fmtDate(u.date_joined)}</td><td className="text-xs text-ink-soft">{fmtDate(u.last_login)}</td>
              <td className="pr-5"><div className="flex justify-end gap-1">
                <button className="btn-ghost !px-3 !py-1.5 !text-xs" onClick={() => setEdit({ ...u })}>Modifier</button>
                <button title={u.is_active ? 'Désactiver' : 'Activer'} disabled={u.id === me.id} className="btn-ghost !p-2" onClick={() => act(() => authApi.updateUser(u.id, { is_active: !u.is_active }))}><Power className="h-4 w-4" /></button>
                <button title="Supprimer" disabled={u.id === me.id} className="btn-danger !p-2" onClick={() => window.confirm(`Supprimer le compte de ${u.email} ?`) && act(() => authApi.deleteUser(u.id))}><Trash2 className="h-4 w-4" /></button>
              </div></td>
            </tr>))}</tbody>
        </table></div>
      )}

      <Modal open={!!edit} onClose={() => setEdit(null)} title="Modifier l’utilisateur">
        {edit && <form className="space-y-4" onSubmit={(e) => { e.preventDefault(); act(async () => { await authApi.updateUser(edit.id, { first_name: edit.first_name, last_name: edit.last_name, role: edit.role }); setEdit(null) }) }}>
          <div className="grid grid-cols-2 gap-3"><Field label="Prénom"><input className="input" value={edit.first_name} onChange={(e) => setEdit({ ...edit, first_name: e.target.value })} required /></Field><Field label="Nom"><input className="input" value={edit.last_name} onChange={(e) => setEdit({ ...edit, last_name: e.target.value })} required /></Field></div>
          <Field label="Rôle"><select className="input" value={edit.role} disabled={edit.id === me.id} onChange={(e) => setEdit({ ...edit, role: e.target.value })}>{Object.entries(ROLES).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select></Field>
          <p className="text-xs text-ink-mute">{edit.email}</p><div className="flex justify-end gap-2"><button type="button" className="btn-ghost" onClick={() => setEdit(null)}>Annuler</button><button className="btn-primary">Enregistrer</button></div>
        </form>}
      </Modal>

      <Modal open={!!create} onClose={() => setCreate(null)} title="Créer un compte">
        {create && <form className="space-y-4" onSubmit={(e) => { e.preventDefault(); act(async () => { await authApi.createUser(create); setCreate(null) }) }}>
          <Notice>Les comptes enseignants et administrateurs sont créés uniquement par un administrateur.</Notice>
          <div className="grid grid-cols-2 gap-3"><Field label="Prénom"><input className="input" value={create.first_name} onChange={(e) => setCreate({ ...create, first_name: e.target.value })} required /></Field><Field label="Nom"><input className="input" value={create.last_name} onChange={(e) => setCreate({ ...create, last_name: e.target.value })} required /></Field></div>
          <Field label="E-mail"><input type="email" className="input" value={create.email} onChange={(e) => setCreate({ ...create, email: e.target.value })} required /></Field>
          <Field label="Rôle"><select className="input" value={create.role} onChange={(e) => setCreate({ ...create, role: e.target.value })}>{Object.entries(ROLES).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select></Field>
          <Field label="Mot de passe provisoire"><PasswordField value={create.password} onChange={(v) => setCreate({ ...create, password: v })} showRules autoComplete="new-password" /></Field>
          <div className="flex justify-end gap-2"><button type="button" className="btn-ghost" onClick={() => setCreate(null)}>Annuler</button><button className="btn-primary" disabled={!passwordIsValid(create.password)}>Créer</button></div>
        </form>}
      </Modal>
    </div>
  )
}
