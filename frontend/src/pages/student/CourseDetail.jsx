import { useCallback, useEffect, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { Award, CheckCircle2, Clock, Lock, PlayCircle, User } from 'lucide-react'
import { learningApi } from '../../api'
import { errorMessage } from '../../api/client'
import ChatAssistant from '../../components/ChatAssistant'
import { Badge, ErrorBox, PageLoader, ProgressBar, Spinner } from '../../components/ui'
import { useAuth } from '../../context/AuthContext'
import { DOMAINS, LEVELS, fmtDuration } from '../../lib/labels'

export default function CourseDetail() {
  const { id } = useParams()
  const { user } = useAuth()
  const [course, setCourse] = useState(null)
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)

  const load = useCallback(() => learningApi.course(id).then(setCourse).catch((e) => setError(errorMessage(e, 'Cours introuvable.'))), [id])
  useEffect(() => { load() }, [load])

  const enroll = async () => {
    setBusy(true); setError('')
    try { await learningApi.enroll(id); await load() } catch (e) { setError(errorMessage(e)) } finally { setBusy(false) }
  }

  if (error && !course) return <div className="page"><ErrorBox>{error}</ErrorBox></div>
  if (!course) return <PageLoader />
  const dom = DOMAINS[course.domain]
  const isLearner = user.role === 'USER'
  const next = course.chapters.find((c) => ['UNLOCKED', 'READ'].includes(c.status) || (c.status === 'VALIDATED' && !c.advanced_passed))
  const canChat = course.enrolled || course.can_manage

  return (
    <div className="page grid gap-6 lg:grid-cols-[1fr_400px]">
      <div className="min-w-0 space-y-6">
        <div className="card overflow-hidden">
          {course.image_url && <img src={course.image_url} alt="" className="h-48 w-full object-cover" />}
          <div className="p-6">
            <div className="flex flex-wrap items-center gap-2"><Badge tone={dom?.tone}>{dom?.label}</Badge><Badge>{LEVELS[course.level]}</Badge></div>
            <h1 className="mt-3 text-3xl font-bold tracking-tight">{course.title}</h1>
            <p className="mt-2 text-ink-soft">{course.description}</p>
            <div className="mt-4 flex flex-wrap gap-x-5 gap-y-1 text-sm text-ink-soft">
              <span className="flex items-center gap-1.5"><User className="h-4 w-4" />{course.teacher_name}</span>
              <span className="flex items-center gap-1.5"><Clock className="h-4 w-4" />{fmtDuration(course.duration_minutes)}</span>
              <span>{course.chapters.length} chapitres</span>
            </div>
            {course.keywords?.length > 0 && <div className="mt-3 flex flex-wrap gap-1.5">{course.keywords.map((k) => <span key={k} className="rounded-full bg-slate-100 px-2.5 py-0.5 text-xs text-ink-soft">#{k}</span>)}</div>}
            {isLearner && (
              <div className="mt-6">
                <ErrorBox>{error}</ErrorBox>
                {course.enrolled ? (
                  <div>
                    <div className="mb-1.5 flex justify-between text-sm"><span className="font-medium">Progression</span><span className="font-semibold">{course.progress}%</span></div>
                    <ProgressBar value={course.progress} />
                    {course.completed && <Link to="/certificates" className="btn-soft mt-4"><Award className="h-4 w-4" />Voir mon certificat</Link>}
                  </div>
                ) : <button className="btn-primary" onClick={enroll} disabled={busy}>{busy && <Spinner className="!h-4 !w-4 !text-white" />}S’inscrire à ce cours</button>}
              </div>
            )}
            {course.can_manage && <Link to={`/${user.role === 'ADMIN' ? 'admin' : 'teacher'}/courses/${course.id}`} className="btn-ghost mt-5">Modifier ce cours</Link>}
          </div>
        </div>

        {course.objectives && (
          <div className="card p-6"><h2 className="font-bold">Objectifs pédagogiques</h2><p className="mt-2 whitespace-pre-wrap text-sm text-ink-soft">{course.objectives}</p></div>
        )}

        <div className="card p-6">
          <h2 className="font-bold">Chapitres</h2>
          <ol className="mt-4 space-y-2">
            {course.chapters.map((ch) => {
              const locked = ch.status === 'LOCKED'
              const done = ch.advanced_passed
              const row = (
                <div className={`flex items-center gap-3 rounded-xl border p-3.5 transition ${locked ? 'border-slate-100 bg-slate-50/60 text-ink-mute' : 'border-slate-100 hover:border-secondary-200 hover:bg-secondary-50/30'}`}>
                  <span className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-sm font-bold ${done ? 'bg-emerald-100 text-emerald-600' : locked ? 'bg-slate-100' : 'bg-secondary-100 text-secondary-700'}`}>
                    {done ? <CheckCircle2 className="h-4 w-4" /> : locked ? <Lock className="h-3.5 w-3.5" /> : ch.order}
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="truncate font-medium">Chapitre {ch.order} : {ch.title}</p>
                    <p className="text-xs text-ink-mute">
                      {done ? 'Chapitre terminé' : ch.status === 'VALIDATED' ? 'Validé — quiz avancé à réussir' : locked ? 'Verrouillé' : ch.status === 'READ' ? 'Lu — quiz à passer' : 'Disponible'}
                      {ch.best_score != null && ` · meilleur score ${ch.best_score}/10`}{ch.attempts > 0 && ` · ${ch.attempts} tentative(s)`}
                    </p>
                  </div>
                  {!locked && <PlayCircle className="h-5 w-5 text-secondary-500" />}
                </div>
              )
              return <li key={ch.id}>{locked || (!course.enrolled && !course.can_manage) ? row : <Link to={`/courses/${course.id}/chapters/${ch.id}`}>{row}</Link>}</li>
            })}
          </ol>
          {course.enrolled && next && <Link to={`/courses/${course.id}/chapters/${next.id}`} className="btn-primary mt-5">Continuer : chapitre {next.order}</Link>}
        </div>
      </div>

      <aside className="lg:sticky lg:top-20 lg:self-start">
        {canChat ? <ChatAssistant courseId={course.id} /> : (
          <div className="card p-6 text-sm text-ink-soft"><p className="font-semibold text-ink">Assistant IA du cours</p><p className="mt-1">Inscrivez-vous pour poser vos questions à l’assistant, qui s’appuie sur les supports de ce cours.</p></div>
        )}
      </aside>
    </div>
  )
}
