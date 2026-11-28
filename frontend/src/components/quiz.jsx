import { useState } from 'react'
import { CheckCircle2, XCircle } from 'lucide-react'

const TYPE_LABEL = { SINGLE: 'Choix unique', MULTIPLE: 'Choix multiples', SHORT: 'Réponse courte' }

/** Quiz : une carte par question (QCM unique, QCM multiple, réponse courte). */
export function QuizRunner({ quiz, onSubmit, busy }) {
  const [answers, setAnswers] = useState({}) // { questionId: [indices] | [texte] }
  const total = quiz.questions.length
  const answered = quiz.questions.filter((q) => (answers[q.id] || []).length && (q.type !== 'SHORT' || String(answers[q.id][0]).trim())).length

  const pick = (q, i) => setAnswers((a) => {
    const cur = a[q.id] || []
    if (q.type === 'SINGLE') return { ...a, [q.id]: [i] }
    return { ...a, [q.id]: cur.includes(i) ? cur.filter((x) => x !== i) : [...cur, i] }
  })

  return (
    <div className="space-y-4">
      <div className="card sticky top-16 z-10 flex items-center justify-between px-5 py-3 text-sm">
        <span className="font-semibold">{quiz.kind === 'ADVANCED' ? 'Quiz avancé' : quiz.kind === 'REMEDIAL' ? 'Quiz de révision' : 'Quiz du chapitre'}</span>
        <span className="text-ink-soft">{answered}/{total} répondues</span>
      </div>
      {quiz.questions.map((q, n) => (
        <fieldset key={q.id} className="card p-5">
          <legend className="sr-only">Question {n + 1}</legend>
          <p className="text-xs font-semibold uppercase tracking-wide text-secondary-600">Question {n + 1} / {total} · {TYPE_LABEL[q.type]}</p>
          <p className="mt-1.5 font-medium">{q.text}</p>
          {q.type === 'SHORT' ? (
            <input className="input mt-3" placeholder="Votre réponse…" value={answers[q.id]?.[0] || ''} onChange={(e) => setAnswers((a) => ({ ...a, [q.id]: [e.target.value] }))} />
          ) : (
            <div className="mt-3 space-y-2">
              {q.choices.map((c, i) => {
                const on = (answers[q.id] || []).includes(i)
                return (
                  <label key={i} className={`flex cursor-pointer items-center gap-3 rounded-xl border px-3.5 py-2.5 text-sm transition ${on ? 'border-secondary-500 bg-secondary-50' : 'border-slate-200 hover:bg-slate-50'}`}>
                    <input type={q.type === 'SINGLE' ? 'radio' : 'checkbox'} name={`q${q.id}`} checked={on} onChange={() => pick(q, i)} className="accent-secondary-600" />
                    {c}
                  </label>
                )
              })}
            </div>
          )}
        </fieldset>
      ))}
      <div className="flex items-center justify-end gap-3">
        {answered < total && <span className="text-xs text-ink-mute">Les questions sans réponse seront comptées fausses.</span>}
        <button className="btn-primary" disabled={busy} onClick={() => onSubmit(quiz.questions.map((q) => ({ question_id: q.id, response: answers[q.id] || [] })))}>Valider mes réponses</button>
      </div>
    </div>
  )
}

const fmtAnswer = (r, indices) => {
  if (!indices?.length) return '—'
  return r.type === 'SHORT' ? indices.join(' / ') : indices.map((i) => r.choices[i]).join(' ; ')
}

/** Corrections détaillées avec explications pédagogiques. */
export function Corrections({ results, onExplain }) {
  return (
    <div className="space-y-3">
      {results.map((r, n) => (
        <div key={r.question_id} className={`card border-l-4 p-4 ${r.is_correct ? 'border-l-emerald-400' : 'border-l-red-400'}`}>
          <div className="flex items-start gap-2">
            {r.is_correct ? <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-emerald-500" /> : <XCircle className="mt-0.5 h-5 w-5 shrink-0 text-red-500" />}
            <div className="min-w-0 flex-1 text-sm">
              <p className="font-medium">{n + 1}. {r.text}</p>
              <p className="mt-1.5 text-ink-soft">Votre réponse : <span className={r.is_correct ? 'text-emerald-700' : 'text-red-600'}>{fmtAnswer(r, r.response)}</span></p>
              {!r.is_correct && <p className="text-ink-soft">Bonne réponse : <span className="font-medium text-emerald-700">{fmtAnswer(r, r.correct)}</span></p>}
              {r.explanation && <p className="mt-2 rounded-lg bg-slate-50 px-3 py-2 text-ink-soft">💡 {r.explanation}</p>}
              {!r.is_correct && onExplain && <button onClick={() => onExplain(r)} className="mt-2 text-xs font-semibold text-secondary-600 hover:underline">Demander une explication à l’assistant →</button>}
            </div>
          </div>
        </div>
      ))}
    </div>
  )
}
