import { useCallback, useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { BarChart3, CheckCircle, EyeOff, Pencil, Plus, Trash2, XCircle } from 'lucide-react'
import { learningApi } from '../../api'
import { errorMessage } from '../../api/client'
import { Badge, Empty, ErrorBox, PageHeader, PageLoader } from '../../components/ui'
import { useAuth } from '../../context/AuthContext'
import { DOMAINS, LEVELS, STATUS } from '../../lib/labels'

/** Liste de gestion des cours : enseignant (ses cours) ou administrateur (tous les cours). */
export default function ManageCourses() {
  const { user } = useAuth()
  const base = user.role === 'ADMIN' ? '/admin' : '/teacher'
  const [courses, setCourses] = useState(null)
  const [status, setStatus] = useState('')
  const [search, setSearch] = useState('')
  const [error, setError] = useState('')

  const load = useCallback(() => learningApi.manageList({ status: status || undefined, search: search || undefined }).then(setCourses).catch((e) => setError(errorMessage(e))), [status, search])
  useEffect(() => { const t = setTimeout(load, 250); return () => clearTimeout(t) }, [load])

  const act = async (fn) => { setError(''); try { await fn(); await load() } catch (e) { setError(errorMessage(e)) } }
  const remove = (c) => window.confirm(`Supprimer définitivement « ${c.title} » ?`) && act(() => learningApi.manageDelete(c.id))

  return (
    <div className="page">
      <PageHeader title={user.role === 'ADMIN' ? 'Tous les cours' : 'Mes cours'} actions={<Link to={`${base}/courses/new`} className="btn-secondary"><Plus className="h-4 w-4" />Ajouter un cours</Link>} />
      <div className="mb-4 flex flex-wrap gap-3">
        <input className="input !w-64" placeholder="Rechercher…" value={search} onChange={(e) => setSearch(e.target.value)} aria-label="Rechercher" />
        <select className="input !w-auto" value={status} onChange={(e) => setStatus(e.target.value)} aria-label="Statut">
          <option value="">Tous les statuts</option>{Object.entries(STATUS).map(([k, s]) => <option key={k} value={k}>{s.label}</option>)}
        </select>
      </div>
      <div className="mb-4"><ErrorBox>{error}</ErrorBox></div>
      {!courses ? <PageLoader /> : courses.length === 0 ? <Empty title="Aucun cours" /> : (
        <div className="card overflow-x-auto"><table className="w-full text-left text-sm">
          <thead className="border-b border-slate-100 bg-slate-50/60 text-xs text-ink-soft"><tr><th className="px-5 py-3">Cours</th><th>Domaine</th><th>Niveau</th>{user.role === 'ADMIN' && <th>Enseignant</th>}<th>Chap.</th><th>Inscrits</th><th>Statut</th><th className="pr-5 text-right">Actions</th></tr></thead>
          <tbody>{courses.map((c) => (
            <tr key={c.id} className="border-b border-slate-50 last:border-0">
              <td className="px-5 py-3 font-medium">{c.title}</td><td>{DOMAINS[c.domain]?.short}</td><td>{LEVELS[c.level]}</td>
              {user.role === 'ADMIN' && <td>{c.teacher_name}</td>}<td>{c.chapters_count}</td><td>{c.enrolled_count}</td>
              <td><Badge tone={STATUS[c.status]?.tone}>{STATUS[c.status]?.label}</Badge></td>
              <td className="pr-5"><div className="flex justify-end gap-1">
                {(c.status === 'PENDING' && user.role === 'ADMIN') && <button title="Refuser (retour en brouillon)" className="btn-danger !p-2" onClick={() => { const note = window.prompt('Motif du refus (visible par l’enseignant) :'); if (note !== null) act(() => learningApi.rejectCourse(c.id, note)) }}><XCircle className="h-4 w-4" /></button>}
                {(c.status === 'PENDING' && user.role === 'ADMIN') && <button title="Valider et publier" className="btn-soft !p-2" onClick={() => act(() => learningApi.setStatus(c.id, 'approve'))}><CheckCircle className="h-4 w-4" /></button>}
                {c.status === 'PUBLISHED' ? <button title="Dépublier" className="btn-ghost !p-2" onClick={() => act(() => learningApi.setStatus(c.id, 'unpublish'))}><EyeOff className="h-4 w-4" /></button>
                  : c.status !== 'PENDING' && <button title="Publier" className="btn-ghost !p-2" onClick={() => act(() => learningApi.setStatus(c.id, 'publish'))}><CheckCircle className="h-4 w-4" /></button>}
                <Link title="Statistiques" to={`${base}/courses/${c.id}/stats`} className="btn-ghost !p-2"><BarChart3 className="h-4 w-4" /></Link>
                <Link title="Modifier" to={`${base}/courses/${c.id}`} className="btn-ghost !p-2"><Pencil className="h-4 w-4" /></Link>
                <button title="Supprimer" className="btn-danger !p-2" onClick={() => remove(c)}><Trash2 className="h-4 w-4" /></button>
              </div></td>
            </tr>))}</tbody>
        </table></div>
      )}
    </div>
  )
}
