import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { BookCheck, Plus, Target, TriangleAlert, Users } from 'lucide-react'
import { analyticsApi } from '../../api'
import { Badge, Empty, PageHeader, PageLoader, ProgressBar, Stat } from '../../components/ui'
import { useAuth } from '../../context/AuthContext'
import { STATUS } from '../../lib/labels'

export default function TeacherDashboard() {
  const { user } = useAuth()
  const [data, setData] = useState(null)
  const [error, setError] = useState(false)
  useEffect(() => { analyticsApi.teacherOverview().then(setData).catch(() => setError(true)) }, [])
  if (!data && !error) return <PageLoader />
  const k = data?.kpis || {}

  return (
    <div className="page space-y-6">
      <PageHeader title="Faites éclore le potentiel de chacun." subtitle={`Bonjour ${user.first_name}, suivez vos cours, vos contenus et la progression de vos apprenants.`}
        actions={<Link to="/teacher/courses/new" className="btn-secondary"><Plus className="h-4 w-4" />Créer un cours</Link>} />
      {error && <Empty title="Statistiques indisponibles">Le service d’analyse ne répond pas. Vos cours restent accessibles.</Empty>}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Stat label="Cours publiés" value={k.published_courses ?? 0} hint={`${k.draft_courses ?? 0} brouillon(s)`} icon={BookCheck} />
        <Stat label="Apprenants inscrits" value={k.enrolled ?? 0} hint={`${k.new_this_month ?? 0} ce mois-ci`} icon={Users} tone="bg-secondary-50 text-secondary-600" />
        <Stat label="Taux de réussite aux quiz" value={k.pass_rate != null ? `${k.pass_rate}%` : '—'} icon={Target} tone="bg-emerald-50 text-emerald-600" />
        <Stat label="Apprenants en difficulté" value={k.struggling ?? 0} hint="moyenne < 5/10" icon={TriangleAlert} tone="bg-amber-50 text-amber-600" />
      </div>

      <div className="card overflow-hidden">
        <div className="flex items-center justify-between px-5 py-4"><h2 className="font-bold">Mes cours</h2><Link to="/teacher/courses" className="text-sm font-semibold text-secondary-600 hover:underline">Tous les cours →</Link></div>
        {data?.courses?.length ? (
          <div className="overflow-x-auto"><table className="w-full text-left text-sm">
            <thead className="border-y border-slate-100 bg-slate-50/60 text-xs text-ink-soft"><tr><th className="px-5 py-2.5">Cours</th><th>Inscrits</th><th className="w-48">Progression moyenne</th><th>Statut</th><th /></tr></thead>
            <tbody>{data.courses.map((c) => (
              <tr key={c.id} className="border-b border-slate-50 last:border-0">
                <td className="px-5 py-3 font-medium">{c.title}</td><td>{c.enrolled}</td>
                <td><div className="flex items-center gap-2"><ProgressBar value={c.avg_progress} className="flex-1" /><span className="w-9 text-xs text-ink-soft">{c.avg_progress}%</span></div></td>
                <td><Badge tone={STATUS[c.status]?.tone}>{STATUS[c.status]?.label}</Badge></td>
                <td className="pr-5 text-right"><Link to={`/teacher/courses/${c.id}/stats`} className="text-sm font-semibold text-secondary-600 hover:underline">Statistiques</Link></td>
              </tr>))}</tbody>
          </table></div>
        ) : <div className="p-5 pt-0"><Empty title="Aucun cours pour le moment" action={<Link to="/teacher/courses/new" className="btn-primary">Créer mon premier cours</Link>} /></div>}
      </div>
    </div>
  )
}
