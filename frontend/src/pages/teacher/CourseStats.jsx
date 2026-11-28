import { useEffect, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import { CheckCheck, Eye, GraduationCap, Percent, PlayCircle, Target, Users } from 'lucide-react'
import { analyticsApi } from '../../api'
import { errorMessage } from '../../api/client'
import { Badge, ChartCard, Empty, ErrorBox, PageHeader, PageLoader, ProgressBar, Stat } from '../../components/ui'
import { useAuth } from '../../context/AuthContext'
import { fmtDate } from '../../lib/labels'

/** Statistiques d'un cours + suivi des apprenants inscrits (périmètre : cours de l'enseignant). */
export default function CourseStats() {
  const { id } = useParams()
  const { user } = useAuth()
  const [d, setD] = useState(null)
  const [error, setError] = useState('')
  const [q, setQ] = useState('')
  useEffect(() => { analyticsApi.teacherCourse(id).then(setD).catch((e) => setError(errorMessage(e))) }, [id])
  if (error) return <div className="page"><ErrorBox>{error}</ErrorBox></div>
  if (!d) return <PageLoader />
  const k = d.kpis
  const learners = d.learners.filter((l) => `${l.name} ${l.email}`.toLowerCase().includes(q.toLowerCase()))

  return (
    <div className="page space-y-6">
      <PageHeader title={d.course.title} subtitle="Statistiques et suivi des apprenants" actions={<Link to={`/${user.role === 'ADMIN' ? 'admin' : 'teacher'}/courses/${id}`} className="btn-ghost">Modifier le cours</Link>} />
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6">
        <Stat label="Consultations" value={k.views} icon={Eye} />
        <Stat label="Inscrits" value={k.enrolled} icon={Users} tone="bg-secondary-50 text-secondary-600" />
        <Stat label="Ont commencé" value={k.started} icon={PlayCircle} tone="bg-sky-50 text-sky-600" />
        <Stat label="Ont terminé" value={k.completed} icon={GraduationCap} tone="bg-emerald-50 text-emerald-600" />
        <Stat label="Taux de complétion" value={`${k.completion_rate}%`} icon={Percent} tone="bg-amber-50 text-amber-600" />
        <Stat label="Moyenne des quiz" value={k.avg_quiz != null ? `${k.avg_quiz}/10` : '—'} icon={Target} tone="bg-rose-50 text-rose-600" />
      </div>

      <ChartCard title="Taux de réussite par chapitre" subtitle="% de tentatives avec un score ≥ 7/10">
        {d.chapters.some((c) => c.attempts > 0) ? (
          <ResponsiveContainer width="100%" height={260}>
            <BarChart data={d.chapters.map((c) => ({ ...c, label: `Ch. ${c.order}` }))}>
              <CartesianGrid strokeDasharray="3 3" stroke="#eef0f6" /><XAxis dataKey="label" fontSize={12} /><YAxis domain={[0, 100]} unit="%" fontSize={12} width={42} />
              <Tooltip formatter={(v, n) => [n === 'pass_rate' ? `${v}%` : v, n === 'pass_rate' ? 'Réussite' : n]} labelFormatter={(_, p) => p?.[0]?.payload?.title} />
              <Bar dataKey="pass_rate" fill="#6d4ad6" radius={[8, 8, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        ) : <p className="py-10 text-center text-sm text-ink-mute">Aucun quiz passé pour l’instant.</p>}
      </ChartCard>

      <div className="card overflow-hidden">
        <div className="flex flex-wrap items-center justify-between gap-3 px-5 py-4"><h2 className="font-bold">Apprenants inscrits ({d.learners.length})</h2>
          <input className="input !w-64" placeholder="Rechercher un apprenant…" value={q} onChange={(e) => setQ(e.target.value)} aria-label="Rechercher" /></div>
        {learners.length === 0 ? <div className="p-5 pt-0"><Empty title="Aucun apprenant" /></div> : (
          <div className="overflow-x-auto"><table className="w-full text-left text-sm">
            <thead className="border-y border-slate-100 bg-slate-50/60 text-xs text-ink-soft"><tr><th className="px-5 py-2.5">Apprenant</th><th className="w-44">Progression</th><th>Chap. terminés</th><th>Moy. quiz</th><th>Tentatives</th><th>Difficultés</th><th>Dernière activité</th></tr></thead>
            <tbody>{learners.map((l) => (
              <tr key={l.user_id} className="border-b border-slate-50 last:border-0 align-top">
                <td className="px-5 py-3"><p className="font-medium">{l.name}</p><p className="text-xs text-ink-mute">{l.email}</p></td>
                <td className="py-3"><div className="flex items-center gap-2"><ProgressBar value={l.progress} className="flex-1" /><span className="w-9 text-xs">{l.progress}%</span></div></td>
                <td className="py-3"><span className="flex items-center gap-1"><CheckCheck className="h-3.5 w-3.5 text-emerald-500" />{l.chapters_done}/{d.chapters.length}</span></td>
                <td className="py-3">{l.avg_score != null ? <Badge tone={l.avg_score < 5 ? 'bg-red-50 text-red-600' : l.avg_score < 7 ? 'bg-amber-50 text-amber-700' : 'bg-emerald-50 text-emerald-700'}>{l.avg_score}/10</Badge> : '—'}</td>
                <td className="py-3">{l.attempts}</td>
                <td className="py-3"><div className="flex max-w-[220px] flex-wrap gap-1">{l.difficulties.length ? l.difficulties.map((c) => <span key={c} className="rounded-full bg-rose-50 px-2 py-0.5 text-[11px] text-rose-700">{c}</span>) : <span className="text-ink-mute">—</span>}</div>
                  {l.struggling && <p className="mt-1 text-[11px] font-semibold text-amber-600">⚠ À accompagner</p>}</td>
                <td className="py-3 text-xs text-ink-soft">{fmtDate(l.last_activity)}</td>
              </tr>))}</tbody>
          </table></div>
        )}
      </div>
    </div>
  )
}
