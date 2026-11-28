import { useEffect, useState } from 'react'
import { ClipboardCheck, GraduationCap, UserPlus } from 'lucide-react'
import { analyticsApi } from '../../api'
import { errorMessage } from '../../api/client'
import { Empty, ErrorBox, PageHeader, PageLoader } from '../../components/ui'

const ICON = { quiz: [ClipboardCheck, 'bg-rose-50 text-rose-600'], enrollment: [UserPlus, 'bg-primary-50 text-primary-600'], chapter: [GraduationCap, 'bg-emerald-50 text-emerald-600'] }

/** Journal récent de l'activité des utilisateurs (inscriptions, quiz, chapitres validés). */
export default function AdminActivity() {
  const [events, setEvents] = useState(null)
  const [error, setError] = useState('')
  const [q, setQ] = useState('')
  useEffect(() => { analyticsApi.adminActivity().then(setEvents).catch((e) => setError(errorMessage(e))) }, [])
  const shown = (events || []).filter((e) => `${e.user} ${e.course} ${e.detail}`.toLowerCase().includes(q.toLowerCase()))
  return (
    <div className="page space-y-4">
      <PageHeader title="Activité des utilisateurs" subtitle="Les 60 derniers événements de la plateforme." />
      <input className="input !w-72" placeholder="Filtrer (utilisateur, cours)…" value={q} onChange={(e) => setQ(e.target.value)} aria-label="Filtrer" />
      <ErrorBox>{error}</ErrorBox>
      {!events && !error ? <PageLoader /> : shown.length === 0 ? <Empty title="Aucune activité" /> : (
        <ul className="card divide-y divide-slate-100">{shown.map((e, i) => {
          const [Icon, tone] = ICON[e.type]
          return (
            <li key={i} className="flex items-center gap-3 px-5 py-3 text-sm">
              <span className={`rounded-xl p-2 ${tone}`}><Icon className="h-4 w-4" /></span>
              <div className="min-w-0 flex-1"><p><b>{e.user}</b> · {e.detail}</p><p className="truncate text-xs text-ink-mute">{e.course}</p></div>
              <time className="shrink-0 text-xs text-ink-mute">{new Date(e.at.replace(' ', 'T')).toLocaleString('fr-FR', { dateStyle: 'short', timeStyle: 'short' })}</time>
            </li>)
        })}</ul>
      )}
    </div>
  )
}
