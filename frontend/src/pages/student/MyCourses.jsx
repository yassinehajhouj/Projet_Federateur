import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { Award } from 'lucide-react'
import { learningApi } from '../../api'
import { Badge, Empty, PageHeader, PageLoader, ProgressBar } from '../../components/ui'
import { DOMAINS, LEVELS, fmtDate } from '../../lib/labels'

export default function MyCourses() {
  const [items, setItems] = useState(null)
  useEffect(() => { learningApi.myCourses().then(setItems) }, [])
  if (!items) return <PageLoader />

  return (
    <div className="page">
      <PageHeader title="Mes cours" subtitle="Reprenez là où vous vous êtes arrêté." />
      {items.length === 0 ? <Empty title="Vous n’êtes inscrit à aucun cours" action={<Link to="/catalog" className="btn-primary">Parcourir le catalogue</Link>} /> : (
        <div className="grid gap-4 md:grid-cols-2">
          {items.map((e) => (
            <div key={e.course.id} className="card p-5">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <Badge tone={DOMAINS[e.course.domain]?.tone}>{DOMAINS[e.course.domain]?.short}</Badge>
                  <h3 className="mt-2 font-semibold">{e.course.title}</h3>
                  <p className="text-xs text-ink-mute">{LEVELS[e.course.level]} · {e.course.teacher_name}</p>
                </div>
                {e.completed && <Badge tone="bg-emerald-50 text-emerald-700">Terminé</Badge>}
              </div>
              <ProgressBar value={e.progress} className="mt-4" />
              <div className="mt-1.5 flex justify-between text-xs text-ink-mute"><span>{e.progress}%</span><span>Dernière activité : {fmtDate(e.last_activity_at)}</span></div>
              <div className="mt-4 flex gap-2">
                <Link to={`/courses/${e.course.id}`} className="btn-primary !py-2">{e.completed ? 'Revoir' : 'Reprendre'}</Link>
                {e.certificate_code && <Link to={`/certificates/${e.certificate_code}`} className="btn-soft !py-2"><Award className="h-4 w-4" />Certificat</Link>}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  )
}
