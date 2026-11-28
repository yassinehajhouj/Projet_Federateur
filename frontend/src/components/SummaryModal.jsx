import { useEffect, useState } from 'react'
import { aiApi } from '../api'
import { errorMessage } from '../api/client'
import { ErrorBox, Modal, Spinner } from './ui'

/** Résumé IA d'un cours (RAG sur ses documents). */
export default function SummaryModal({ course, onClose }) {
  const [text, setText] = useState('')
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)

  useEffect(() => {
    if (!course) return
    setText(''); setError(''); setLoading(true)
    aiApi.courseSummary(course.id).then((r) => setText(r.summary)).catch((e) => setError(errorMessage(e, 'Résumé indisponible.'))).finally(() => setLoading(false))
  }, [course])

  return (
    <Modal open={!!course} onClose={onClose} title={course ? `Résumé — ${course.title}` : ''} wide>
      {loading && <div className="flex items-center gap-3 py-8 text-sm text-ink-soft"><Spinner />Génération du résumé à partir des documents du cours…</div>}
      <ErrorBox>{error}</ErrorBox>
      {text && <p className="whitespace-pre-wrap text-sm leading-relaxed">{text}</p>}
    </Modal>
  )
}
