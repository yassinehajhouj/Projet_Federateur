import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { Award, BookOpen, CheckCircle2, Flame, Target, TrendingUp } from 'lucide-react'
import { Area, AreaChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import { analyticsApi, learningApi, recoApi } from '../../api'
import CourseCard from '../../components/CourseCard'
import SummaryModal from '../../components/SummaryModal'
import { ChartCard, Empty, PageLoader, ProgressBar, Stat } from '../../components/ui'
import { useAuth } from '../../context/AuthContext'
import { fmtDate } from '../../lib/labels'

export default function Dashboard() {
  const { user } = useAuth()
  const [data, setData] = useState(null)
  const [summaryFor, setSummaryFor] = useState(null)

  useEffect(() => {
    Promise.allSettled([learningApi.mySummary(), recoApi.mine(), analyticsApi.me()]).then(([s, r, a]) => {
      setData({ summary: s.value, recos: r.value || [], analytics: a.value })
    })
  }, [])

  if (!data) return <PageLoader />
  const { summary, recos, analytics } = data
  const kpis = analytics?.kpis

  return (
    <div className="page space-y-8">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">Votre prochaine étape commence ici.</h1>
          <p className="mt-1 text-sm text-ink-soft">Bonjour {user.first_name}, retrouvez vos cours et vos progrès.</p>
        </div>
        {kpis?.streak_days > 0 && (
          <span className="inline-flex items-center gap-1.5 rounded-full bg-amber-50 px-4 py-2 text-sm font-semibold text-amber-700"><Flame className="h-4 w-4" />{kpis.streak_days} jours d’affilée</span>
        )}
      </div>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Stat label="Cours suivis" value={summary?.followed ?? 0} icon={BookOpen} />
        <Stat label="Cours terminés" value={summary?.completed ?? 0} icon={CheckCircle2} tone="bg-emerald-50 text-emerald-600" />
        <Stat label="Progression globale" value={`${summary?.overall_progress ?? 0}%`} icon={TrendingUp} tone="bg-secondary-50 text-secondary-600" />
        <Stat label="Score moyen aux quiz" value={kpis?.avg_score != null ? `${kpis.avg_score}/10` : '—'} hint={kpis ? `${kpis.quizzes_taken} quiz réalisés` : undefined} icon={Target} tone="bg-amber-50 text-amber-600" />
      </div>

      <section>
        <div className="mb-3 flex items-center justify-between"><h2 className="text-lg font-bold">Derniers cours consultés</h2><Link to="/my-courses" className="text-sm font-semibold text-secondary-600 hover:underline">Tous mes cours →</Link></div>
        {summary?.recent?.length ? (
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
            {summary.recent.map((e) => (
              <Link key={e.course.id} to={`/courses/${e.course.id}`} className="card p-4 transition hover:-translate-y-0.5 hover:shadow-lg">
                <p className="text-xs font-semibold uppercase tracking-wide text-secondary-600">{e.completed ? 'Terminé' : 'En cours'}</p>
                <p className="mt-1 font-semibold leading-snug">{e.course.title}</p>
                <ProgressBar value={e.progress} className="mt-4" />
                <p className="mt-1.5 text-xs text-ink-mute">{e.progress}% · activité le {fmtDate(e.last_activity_at)}</p>
              </Link>
            ))}
          </div>
        ) : <Empty title="Aucun cours commencé" action={<Link to="/catalog" className="btn-primary">Explorer le catalogue</Link>}>Inscrivez-vous à un cours pour démarrer votre parcours.</Empty>}
      </section>

      <section>
        <h2 className="mb-1 text-lg font-bold">Recommandé pour vous</h2>
        <p className="mb-3 text-sm text-ink-soft">Sélection personnalisée selon votre profil, vos résultats et votre progression.</p>
        {recos.length ? (
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
            {recos.slice(0, 6).map((r, i) => (
              <div key={r.course.id} className="flex flex-col">
                <CourseCard course={r.course} index={i} onSummary={setSummaryFor} />
                {r.reason && <p className="mt-1.5 px-1 text-xs text-secondary-600">✦ {r.reason}</p>}
              </div>
            ))}
          </div>
        ) : <Empty title="Pas encore de recommandations">Elles apparaîtront dès que des cours correspondant à votre profil seront publiés.</Empty>}
      </section>

      <div className="grid gap-6 lg:grid-cols-2">
        <ChartCard title="Mes scores aux quiz" subtitle="Évolution de vos résultats (sur 10)">
          {analytics?.scores_over_time?.length ? (
            <ResponsiveContainer width="100%" height={220}>
              <AreaChart data={analytics.scores_over_time}>
                <defs><linearGradient id="g" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stopColor="#6d4ad6" stopOpacity={0.3} /><stop offset="100%" stopColor="#6d4ad6" stopOpacity={0} /></linearGradient></defs>
                <CartesianGrid strokeDasharray="3 3" stroke="#eef0f6" /><XAxis dataKey="date" fontSize={11} /><YAxis domain={[0, 10]} fontSize={11} width={28} /><Tooltip />
                <Area type="monotone" dataKey="score" stroke="#6d4ad6" strokeWidth={2.5} fill="url(#g)" name="Score" />
              </AreaChart>
            </ResponsiveContainer>
          ) : <p className="py-10 text-center text-sm text-ink-mute">Passez un premier quiz pour voir votre courbe.</p>}
        </ChartCard>
        <div className="card p-5">
          <h3 className="font-semibold">Historique d’apprentissage</h3>
          {summary?.history?.length ? (
            <ul className="mt-4 space-y-3">
              {summary.history.map((h, i) => (
                <li key={i} className="flex items-start gap-3 text-sm"><Award className="mt-0.5 h-4 w-4 shrink-0 text-emerald-500" />
                  <span><b>{h.chapter}</b> validé · <span className="text-ink-soft">{h.course}</span>{h.score != null && ` · ${h.score}/10`}<br /><span className="text-xs text-ink-mute">{fmtDate(h.at)}</span></span></li>
              ))}
            </ul>
          ) : <p className="py-10 text-center text-sm text-ink-mute">Aucune activité pour le moment.</p>}
          {analytics?.concepts?.difficult?.length > 0 && (
            <div className="mt-5 border-t border-slate-100 pt-4">
              <p className="text-xs font-semibold text-ink-soft">Notions à retravailler</p>
              <div className="mt-2 flex flex-wrap gap-1.5">{analytics.concepts.difficult.slice(0, 6).map((c) => <span key={c.concept} className="rounded-full bg-rose-50 px-2.5 py-1 text-xs text-rose-700">{c.concept}</span>)}</div>
            </div>
          )}
        </div>
      </div>
      <SummaryModal course={summaryFor} onClose={() => setSummaryFor(null)} />
    </div>
  )
}
