import { useCallback, useEffect, useRef, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { ArrowLeft, Award, Bot, FileText, PartyPopper, RefreshCw, Sparkles, X } from 'lucide-react'
import { learningApi, quizApi } from '../../api'
import { errorMessage } from '../../api/client'
import ChatAssistant from '../../components/ChatAssistant'
import { Corrections, QuizRunner } from '../../components/quiz'
import { ErrorBox, Notice, PageLoader, Spinner } from '../../components/ui'

const PASS = 7
const bandOf = (score) => (score >= PASS ? 'EXCELLENT' : score >= 4 ? 'AVERAGE' : 'WEAK')

export default function ChapterView() {
  const { courseId, chapterId } = useParams()
  const navigate = useNavigate()
  const [chapter, setChapter] = useState(null)
  const [phase, setPhase] = useState('read') // read | generating | quiz | result
  const [quiz, setQuiz] = useState(null)
  const [result, setResult] = useState(null)
  const [extra, setExtra] = useState(null) // { summary, exercises }
  const [extraLoading, setExtraLoading] = useState(false)
  const [nextChapter, setNextChapter] = useState(null)
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const [chatOpen, setChatOpen] = useState(false)
  const [seed, setSeed] = useState(null)
  const startedReading = useRef(Date.now())
  const startedQuiz = useRef(0)

  useEffect(() => {
    setChapter(null); setPhase('read'); setQuiz(null); setResult(null); setExtra(null); setError(''); startedReading.current = Date.now()
    learningApi.chapter(chapterId).then(setChapter).catch((e) => setError(errorMessage(e, 'Chapitre inaccessible.')))
  }, [chapterId])

  const startQuiz = useCallback(async (kind = 'STANDARD') => {
    setError(''); setPhase('generating'); setExtra(null)
    try {
      const q = await quizApi.generate(Number(chapterId), kind)
      setQuiz(q); startedQuiz.current = Date.now(); setPhase('quiz'); window.scrollTo({ top: 0, behavior: 'smooth' })
    } catch (e) { setError(errorMessage(e, 'Impossible de générer le quiz.')); setPhase(result ? 'result' : 'read') }
  }, [chapterId, result])

  const finishReading = async () => {
    setBusy(true); setError('')
    try {
      await learningApi.completeChapter(chapterId, Math.round((Date.now() - startedReading.current) / 1000))
      await startQuiz('STANDARD')
    } catch (e) { setError(errorMessage(e)) } finally { setBusy(false) }
  }

  const loadExtra = useCallback(async (attemptId) => {
    setExtraLoading(true)
    try { setExtra(await quizApi.remediation(attemptId)) } catch (e) { setError(errorMessage(e, 'Contenu complémentaire indisponible.')) } finally { setExtraLoading(false) }
  }, [])

  const submit = async (answers) => {
    setBusy(true); setError('')
    try {
      const r = await quizApi.submit(quiz.quiz_id, answers, Math.round((Date.now() - startedQuiz.current) / 1000))
      setResult({ ...r, kind: quiz.kind }); setPhase('result'); window.scrollTo({ top: 0, behavior: 'smooth' })
      if (r.score < PASS) loadExtra(r.attempt_id) // CAS 2 / CAS 3 : résumé + exercices adaptés
      if (r.progress?.next_unlocked) {
        const c = await learningApi.course(courseId)
        setNextChapter(c.chapters.find((x) => x.order === chapter.order + 1) || null)
      }
    } catch (e) { setError(errorMessage(e, 'Soumission impossible.')) } finally { setBusy(false) }
  }

  const explain = (r) => { setChatOpen(true); setSeed({ nonce: Date.now(), action: 'explain', text: `Explique-moi cette question et sa correction : « ${r.text} »` }) }
  const askAbout = () => {
    const concepts = [...new Set(result.results.filter((r) => !r.is_correct && r.concept).map((r) => r.concept))]
    setChatOpen(true); setSeed({ nonce: Date.now(), action: 'explain', text: `Explique-moi simplement ces notions : ${concepts.join(', ') || chapter.title}` })
  }

  if (error && !chapter) return <div className="page"><Link to={`/courses/${courseId}`} className="btn-ghost mb-4"><ArrowLeft className="h-4 w-4" />Retour au cours</Link><ErrorBox>{error}</ErrorBox></div>
  if (!chapter) return <PageLoader />

  const band = result ? bandOf(result.score) : null
  const isAdvanced = result?.kind === 'ADVANCED'
  const passed = result && result.score >= PASS

  return (
    <div className="page max-w-4xl">
      <div className="no-print mb-4 flex items-center justify-between">
        <Link to={`/courses/${courseId}`} className="btn-ghost"><ArrowLeft className="h-4 w-4" />{chapter.course_title}</Link>
        <button className="btn-soft" onClick={() => setChatOpen(true)}><Bot className="h-4 w-4" />Assistant IA</button>
      </div>

      <p className="text-xs font-bold uppercase tracking-wide text-secondary-600">Chapitre {chapter.order} / {chapter.total_chapters}</p>
      <h1 className="mb-6 mt-1 text-3xl font-bold tracking-tight">{chapter.title}</h1>
      <div className="mb-4"><ErrorBox>{error}</ErrorBox></div>

      {phase === 'read' && (
        <div className="space-y-5">
          <article className="card whitespace-pre-wrap p-6 text-[15px] leading-relaxed">
            {chapter.content || <span className="text-ink-mute">L’enseignant n’a pas encore rédigé de contenu pour ce chapitre.</span>}
          </article>
          {chapter.examples && <div className="card p-6"><p className="mb-2 font-semibold">Exemples pratiques</p><p className="whitespace-pre-wrap text-[15px] leading-relaxed text-ink-soft">{chapter.examples}</p></div>}
          {chapter.exercises && <div className="card p-6"><p className="mb-2 font-semibold">Exercices</p><p className="whitespace-pre-wrap text-[15px] leading-relaxed text-ink-soft">{chapter.exercises}</p></div>}
          {chapter.documents?.length > 0 && (
            <div className="card p-5"><p className="mb-2 font-semibold">Documents du chapitre</p>
              <ul className="space-y-1 text-sm text-ink-soft">{chapter.documents.map((d) => <li key={d.id} className="flex items-center gap-2"><FileText className="h-4 w-4" />{d.original_name}</li>)}</ul></div>
          )}
          <div className="flex flex-wrap items-center justify-between gap-3">
            <p className="text-sm text-ink-soft">Quand vous avez terminé la lecture, un quiz de 10 questions vous sera proposé.</p>
            <button className="btn-primary" onClick={finishReading} disabled={busy}>{busy && <Spinner className="!h-4 !w-4 !text-white" />}J’ai terminé ce chapitre</button>
          </div>
        </div>
      )}

      {phase === 'generating' && (
        <div className="card flex flex-col items-center gap-3 px-6 py-16 text-center"><Spinner className="!h-8 !w-8" />
          <p className="font-semibold">L’IA prépare votre quiz…</p><p className="text-sm text-ink-soft">Les questions sont générées à partir du contenu réel du chapitre.</p></div>
      )}

      {phase === 'quiz' && quiz && <QuizRunner quiz={quiz} onSubmit={submit} busy={busy} />}

      {phase === 'result' && result && (
        <div className="space-y-6">
          <div className={`card overflow-hidden`}>
            <div className={`px-6 py-5 text-white ${band === 'EXCELLENT' ? 'bg-gradient-to-r from-emerald-500 to-emerald-600' : band === 'AVERAGE' ? 'bg-gradient-to-r from-amber-500 to-orange-500' : 'bg-gradient-to-r from-rose-500 to-red-600'}`}>
              <p className="text-sm font-medium opacity-90">{isAdvanced ? 'Quiz avancé' : 'Résultat du quiz'}</p>
              <p className="text-5xl font-extrabold">{result.score}<span className="text-2xl opacity-80">/{result.total}</span></p>
              <p className="mt-1 text-sm opacity-95">{result.results.filter((r) => r.is_correct).length} bonnes réponses · {result.results.filter((r) => !r.is_correct).length} mauvaises réponses</p>
            </div>
            <div className="space-y-3 p-6 text-sm">
              {band === 'EXCELLENT' && !isAdvanced && <Notice tone="ok"><b className="flex items-center gap-1.5"><PartyPopper className="h-4 w-4" />Excellent travail ! Chapitre validé.</b> Relevez maintenant le défi avec un quiz plus difficile pour débloquer le chapitre suivant.</Notice>}
              {isAdvanced && passed && <Notice tone="ok"><b>Bravo ! Quiz avancé réussi.</b> {result.progress?.course_completed ? 'Vous avez terminé tout le cours 🎓' : 'Le chapitre suivant est débloqué.'}</Notice>}
              {isAdvanced && !passed && <Notice tone="warn"><b>Le quiz avancé n’est pas encore réussi.</b> Révisez les corrections puis retentez-le : le chapitre suivant se débloque à partir de {PASS}/10.</Notice>}
              {!isAdvanced && band === 'AVERAGE' && <Notice tone="warn"><b>Résultat moyen.</b> Voici vos erreurs, un résumé personnalisé et des exercices supplémentaires. Révisez, puis passez un nouveau quiz.</Notice>}
              {!isAdvanced && band === 'WEAK' && <Notice tone="warn"><b>Ces notions doivent être révisées.</b> Nous avons préparé une explication simplifiée et des exercices de niveau débutant pour repartir sur de bonnes bases.</Notice>}

              <div className="flex flex-wrap gap-2 pt-1">
                {passed && !isAdvanced && <button className="btn-primary" onClick={() => startQuiz('ADVANCED')}><Sparkles className="h-4 w-4" />Passer au quiz avancé</button>}
                {!passed && <button className="btn-primary" onClick={() => startQuiz(isAdvanced ? 'ADVANCED' : 'REMEDIAL')}><RefreshCw className="h-4 w-4" />{isAdvanced ? 'Retenter le quiz avancé' : 'Nouveau quiz après révision'}</button>}
                {!passed && <button className="btn-soft" onClick={askAbout}><Bot className="h-4 w-4" />Expliquer avec l’assistant</button>}
                {passed && !isAdvanced && <button className="btn-soft" onClick={() => loadExtra(result.attempt_id)} disabled={extraLoading}>Nouveaux exemples et exercices</button>}
                {isAdvanced && passed && nextChapter && <button className="btn-primary" onClick={() => navigate(`/courses/${courseId}/chapters/${nextChapter.id}`)}>Chapitre suivant →</button>}
                {isAdvanced && passed && result.progress?.course_completed && <Link to={`/certificates/${result.progress.certificate_code}`} className="btn-primary"><Award className="h-4 w-4" />Obtenir mon certificat</Link>}
                <Link to={`/courses/${courseId}`} className="btn-ghost">Retour au cours</Link>
              </div>
            </div>
          </div>

          {(extraLoading || extra) && (
            <div className="card p-6">
              <h2 className="font-bold">{band === 'EXCELLENT' ? 'Pour aller plus loin' : band === 'WEAK' ? 'Explication simplifiée' : 'Résumé personnalisé'}</h2>
              {extraLoading && <div className="mt-3 flex items-center gap-2 text-sm text-ink-soft"><Spinner className="!h-4 !w-4" />Génération en cours…</div>}
              {extra && <>
                <p className="mt-3 whitespace-pre-wrap text-sm leading-relaxed">{extra.summary}</p>
                {extra.exercises?.length > 0 && <>
                  <h3 className="mb-2 mt-5 font-semibold">{band === 'WEAK' ? 'Exercices niveau débutant' : 'Exercices pratiques'}</h3>
                  <ol className="space-y-3">{extra.exercises.map((e, i) => (
                    <li key={i} className="rounded-xl bg-slate-50 p-4 text-sm"><p className="font-medium">{i + 1}. {e.statement}</p>
                      {e.solution && <details className="mt-2 text-ink-soft"><summary className="cursor-pointer text-xs font-semibold text-secondary-600">Voir la correction</summary><p className="mt-1 whitespace-pre-wrap">{e.solution}</p></details>}</li>))}</ol></>}
              </>}
            </div>
          )}

          <div><h2 className="mb-3 text-lg font-bold">Corrections détaillées</h2><Corrections results={result.results} onExplain={explain} /></div>
        </div>
      )}

      {chatOpen && (
        <div className="no-print fixed inset-y-0 right-0 z-40 flex w-full max-w-md flex-col bg-surface p-3 shadow-2xl">
          <div className="mb-2 flex justify-end"><button className="rounded-lg p-1.5 hover:bg-slate-200" onClick={() => setChatOpen(false)} aria-label="Fermer l’assistant"><X className="h-5 w-5" /></button></div>
          <ChatAssistant courseId={Number(courseId)} seed={seed} className="flex-1" />
        </div>
      )}
    </div>
  )
}
