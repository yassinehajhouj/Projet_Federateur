import { useEffect, useState } from 'react'
import { Bar, BarChart, CartesianGrid, Legend, Line, LineChart, Pie, PieChart, Cell, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import { Award, BookCheck, Flag, BookOpen, ClipboardCheck, GraduationCap, UserCog, Users } from 'lucide-react'
import { analyticsApi, authApi, learningApi } from '../../api'
import { CHART_COLORS, ChartCard, PageHeader, PageLoader, Stat } from '../../components/ui'
import { DOMAINS } from '../../lib/labels'

export default function AdminDashboard() {
  const [d, setD] = useState(null)
  useEffect(() => {
    Promise.allSettled([authApi.userStats(), learningApi.adminStats(), analyticsApi.adminOverview()]).then(([u, l, a]) => setD({ users: u.value, learning: l.value, analytics: a.value }))
  }, [])
  if (!d) return <PageLoader />
  const { users, learning, analytics } = d

  return (
    <div className="page space-y-6">
      <PageHeader title="Vue d’ensemble de la plateforme" subtitle="Indicateurs globaux et activité générale." />
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Stat label="Utilisateurs" value={users?.total ?? '—'} hint={`${users?.active ?? 0} actifs`} icon={Users} />
        <Stat label="Apprenants" value={users?.learners ?? '—'} icon={GraduationCap} tone="bg-emerald-50 text-emerald-600" />
        <Stat label="Enseignants" value={users?.teachers ?? '—'} icon={UserCog} tone="bg-secondary-50 text-secondary-600" />
        <Stat label="Cours" value={learning?.courses.total ?? '—'} hint={`${learning?.courses.published ?? 0} publiés · ${learning?.courses.pending ?? 0} en attente`} icon={BookOpen} tone="bg-amber-50 text-amber-600" />
        <Stat label="Cours publiés" value={learning?.courses.published ?? '—'} icon={BookCheck} tone="bg-sky-50 text-sky-600" />
        <Stat label="Cours terminés" value={learning?.completed ?? '—'} hint={`${learning?.enrollments ?? 0} inscriptions`} icon={Award} tone="bg-emerald-50 text-emerald-600" />
        <Stat label="Quiz réalisés" value={analytics?.quizzes_done ?? '—'} hint={analytics?.avg_score != null ? `moyenne ${analytics.avg_score}/10` : undefined} icon={ClipboardCheck} tone="bg-rose-50 text-rose-600" />
        <Stat label="Certificats délivrés" value={learning?.certificates ?? '—'} icon={Award} tone="bg-primary-50 text-primary-600" />
        <Stat label="Signalements ouverts" value={learning?.reports_open ?? '—'} icon={Flag} tone="bg-red-50 text-red-600" />
      </div>
      <div className="grid gap-6 lg:grid-cols-3">
        <ChartCard title="Activité des 30 derniers jours" subtitle="Quiz passés et nouvelles inscriptions" className="lg:col-span-2">
          {analytics?.activity?.length ? (
            <ResponsiveContainer width="100%" height={260}>
              <LineChart data={analytics.activity}><CartesianGrid strokeDasharray="3 3" stroke="#eef0f6" /><XAxis dataKey="date" fontSize={11} /><YAxis allowDecimals={false} fontSize={11} width={30} /><Tooltip /><Legend />
                <Line type="monotone" dataKey="quizzes" name="Quiz" stroke="#6d4ad6" strokeWidth={2.5} dot={false} /><Line type="monotone" dataKey="enrollments" name="Inscriptions" stroke="#2563eb" strokeWidth={2.5} dot={false} /></LineChart>
            </ResponsiveContainer>
          ) : <p className="py-12 text-center text-sm text-ink-mute">Pas encore d’activité.</p>}
        </ChartCard>
        <ChartCard title="Inscriptions par domaine">
          {analytics?.by_domain?.length ? (
            <ResponsiveContainer width="100%" height={260}>
              <PieChart><Pie data={analytics.by_domain.map((x) => ({ name: DOMAINS[x.domain]?.short || x.domain, value: x.enrollments }))} dataKey="value" innerRadius={55} outerRadius={90} paddingAngle={3}>
                {analytics.by_domain.map((_, i) => <Cell key={i} fill={CHART_COLORS[i % CHART_COLORS.length]} />)}</Pie><Tooltip /><Legend /></PieChart>
            </ResponsiveContainer>
          ) : <p className="py-12 text-center text-sm text-ink-mute">Aucune donnée.</p>}
        </ChartCard>
      </div>
      {analytics?.top_courses?.length > 0 && (
        <ChartCard title="Cours les plus suivis">
          <ResponsiveContainer width="100%" height={240}>
            <BarChart data={analytics.top_courses} layout="vertical" margin={{ left: 30 }}><CartesianGrid strokeDasharray="3 3" stroke="#eef0f6" /><XAxis type="number" allowDecimals={false} fontSize={11} /><YAxis type="category" dataKey="title" width={160} fontSize={11} /><Tooltip /><Bar dataKey="enrolled" name="Inscrits" fill="#2563eb" radius={[0, 8, 8, 0]} /></BarChart>
          </ResponsiveContainer>
        </ChartCard>
      )}
    </div>
  )
}
