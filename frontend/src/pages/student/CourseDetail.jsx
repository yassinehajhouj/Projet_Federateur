import { useCallback, useEffect, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { Award, CheckCircle2, Clock, Flag, Lock, PartyPopper, PlayCircle, Sparkles, User } from 'lucide-react'
import { learningApi, quizApi } from '../../api'
import { errorMessage } from '../../api/client'
import ChatAssistant from '../../components/ChatAssistant'
import { Badge, ErrorBox, Field, Modal, Notice, PageLoader, ProgressBar, Spinner } from '../../components/ui'
import { useAuth } from '../../context/AuthContext'
import { DOMAINS, LEVELS, fmtDuration, fmtSeconds } from '../../lib/labels'

const REASONS = { INCORRECT: 'Contenu incorrect', INAPPROPRIATE: 'Contenu inapproprié', COPYRIGHT: 'Droits d’auteur', OTHER: 'Autre' }

/** Bilan final affiché quand le cours est terminé. */
function FinalReport({ courseId }) {
  const [r, setR] = useState(null)
  useEffect(() => { Promise.all([learningApi.report(courseId), quizApi.courseReport(courseId)]).then(([a, b]) => setR({ ...a, ...b })).catch(() => setR(false)) }, [courseId])
  if (r === null) return <PageLoader />
  if (!r) return null
  return (
    <div className="card overflow-hidden">
      <div className="bg-gradient-to-r from-primary-600 to-secondary-600 p-6 text-white">
        <p className="flex items-center gap-2 text-2xl font-bold"><PartyPopper className="h-7 w-7" />Félicitations ! Vous avez terminé ce cours.</p>
        <p className="mt-1 text-sm text-white/80">Voici votre bilan final.</p>
      </div>
      <div className="space-y-5 p-6">
        <div className="grid gap-3 sm:grid-cols-3">
          {[['Score global', `${r.final_score}/10`], ['Taux de réussite', r.success_rate != null ? `${r.success_rate}%` : '—'], ['Temps passé', fmtSeconds(r.total_time_seconds)]].map(([l, v]) => (
            <div key={l} className="rounded-2xl bg-slate-50 p-4 text-center"><p className="text-2xl font-bold">{v}</p><p className="text-xs text-ink-soft">{l}</p></div>))}
        </div>
        <div className="grid gap-4 sm:grid-cols-2">
          <div><p className="mb-2 text-sm font-semibold text-emerald-700">Compétences acquises</p>
            {r.skills_acquired?.length ? <div className="flex flex-wrap gap-1.5">{r.skills_acquired.map((c) => <span key={c} className="rounded-full bg-emerald-50 px-2.5 py-1 text-xs text-emerald-700">{c}</span>)}</div> : <p className="text-sm text-ink-mute">Aucune notion identifiée.</p>}</div>
          <div><p className="mb-2 text-sm font-semibold text-rose-700">Points à améliorer</p>
            {r.to_improve?.length ? <div className="flex flex-wrap gap-1.5">{r.to_improve.map((c) => <span key={c} className="rounded-full bg-rose-50 px-2.5 py-1 text-xs text-rose-700">{c}</span>)}</div> : <p className="text-sm text-ink-mute">Rien de particulier : bravo !</p>}</div>
        </div>
        <table className="w-full text-left text-sm"><thead className="text-xs text-ink-soft"><tr><th className="py-2">Chapitre</th><th>Meilleur score</th><th>Tentatives</th><th>Temps</th></tr></thead>
          <tbody>{r.chapters.map((c) => <tr key={c.id} className="border-t border-slate-50"><td className="py-2">{c.title}</td><td>{c.best_score ?? '—'}/10</td><td>{c.attempts}</td><td>{fmtSeconds(c.time_spent_seconds)}</td></tr>)}</tbody></table>
        {r.certificate_code && <Link to={`/certificates/${r.certificate_code}`} className="btn-primary"><Award className="h-4 w-4" />Télécharger mon certificat</Link>}
      </div>
      <Modal open={!!reporting} onClose={() => setReporting(null)} title="Signaler ce cours">
        {reporting && <form className="space-y-4" onSubmit={sendReport}>
          <ErrorBox>{reporting.error}</ErrorBox>
          <Field label="Motif"><select className="input" value={reporting.reason} onChange={(e) => setReporting({ ...reporting, reason: e.target.value })}>{Object.entries(REASONS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select></Field>
          <Field label="Précisions"><textarea className="input min-h-[100px]" value={reporting.message} onChange={(e) => setReporting({ ...reporting, message: e.target.value })} maxLength={2000} /></Field>
          <div className="flex justify-end gap-2"><button type="button" className="btn-ghost" onClick={() => setReporting(null)}>Annuler</button><button className="btn-danger">Envoyer le signalement</button></div>
        </form>}
      </Modal>
    </div>
  )
}

export default function CourseDetail() {
  const { id } = useParams()
  const { user } = useAuth()
  const [course, setCourse] = useState(null)
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const [reporting, setReporting] = useState(null)
  const [reportMsg, setReportMsg] = useState('')

  const sendReport = async (e) => {
    e.preventDefault()
    try { await learningApi.reportCourse(id, reporting); setReporting(null); setReportMsg('Merci, votre signalement a été transmis à l’administration.') } catch (err) { setReporting((r) => ({ ...r, error: errorMessage(err) })) }
  }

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
            {course.summary && (
              <section className="mt-5 rounded-xl border border-slate-100 bg-slate-50 p-4">
                <h2 className="flex items-center gap-1.5 text-sm font-bold"><Sparkles className="h-4 w-4 text-secondary-600" />Résumé du cours</h2>
                <p className="mt-2 whitespace-pre-wrap text-sm leading-relaxed text-ink-soft">{course.summary}</p>
              </section>
            )}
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
            {reportMsg && <div className="mt-4"><Notice tone="ok">{reportMsg}</Notice></div>}
            {isLearner && <button className="mt-4 flex items-center gap-1.5 text-xs text-ink-mute hover:text-red-600" onClick={() => setReporting({ reason: 'INCORRECT', message: '' })}><Flag className="h-3.5 w-3.5" />Signaler ce cours</button>}
            {course.can_manage && <Link to={`/${user.role === 'ADMIN' ? 'admin' : 'teacher'}/courses/${course.id}`} className="btn-ghost mt-5">Modifier ce cours</Link>}
          </div>
        </div>

        {isLearner && course.enrolled && course.completed && <FinalReport courseId={course.id} />}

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
        <ChatAssistant courseId={course.id} />
      </aside>
    </div>
  )
}
