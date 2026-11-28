import { useCallback, useEffect, useRef, useState } from 'react'
import { BookMarked, Bot, FileText, Lightbulb, ListChecks, Plus, Send, Sparkles, Trash2, User } from 'lucide-react'
import { aiApi } from '../api'
import { errorMessage } from '../api/client'
import { ErrorBox, Spinner } from './ui'

const ACTIONS = [
  { id: 'summary', label: 'Résumer le cours', icon: FileText, needsText: false },
  { id: 'explain', label: 'Expliquer un concept', icon: Lightbulb, needsText: true },
  { id: 'examples', label: 'Exemples pratiques', icon: Sparkles, needsText: true },
  { id: 'exercises', label: 'Générer des exercices', icon: ListChecks, needsText: false },
  { id: 'resources', label: 'Ressources complémentaires', icon: BookMarked, needsText: false },
]

/** Assistant IA propre à un cours (RAG limité aux documents de ce cours) avec historique persistant. */
export default function ChatAssistant({ courseId, seed, className = '' }) {
  const [convs, setConvs] = useState([])
  const [convId, setConvId] = useState(null)
  const [messages, setMessages] = useState([])
  const [input, setInput] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const bottom = useRef(null)

  const loadList = useCallback(() => aiApi.conversations(courseId).then(setConvs).catch(() => {}), [courseId])
  useEffect(() => { loadList() }, [loadList])
  useEffect(() => { bottom.current?.scrollIntoView({ behavior: 'smooth' }) }, [messages, busy])

  const send = useCallback(async (action, text) => {
    setError('')
    const label = text || ACTIONS.find((a) => a.id === action)?.label || ''
    setMessages((m) => [...m, { role: 'user', content: label }])
    setBusy(true)
    try {
      const r = await aiApi.chat({ course_id: courseId, action, message: text, conversation_id: convId })
      setConvId(r.conversation_id)
      setMessages((m) => [...m, { role: 'assistant', content: r.answer, sources: r.sources }])
      loadList()
    } catch (e) {
      setError(errorMessage(e, 'L’assistant est indisponible.'))
      setMessages((m) => m.slice(0, -1))
    } finally { setBusy(false) }
  }, [courseId, convId, loadList])

  // Message pré-rempli (ex. « expliquer ce concept » depuis les résultats d'un quiz)
  useEffect(() => { if (seed?.text) send(seed.action || 'chat', seed.text) /* eslint-disable-next-line */ }, [seed?.nonce])

  const open = async (id) => {
    const c = await aiApi.conversation(id)
    setConvId(id); setMessages(c.messages)
  }
  const remove = async (id) => {
    await aiApi.deleteConversation(id)
    if (id === convId) { setConvId(null); setMessages([]) }
    loadList()
  }
  const submit = (e) => { e.preventDefault(); if (input.trim() && !busy) { send('chat', input.trim()); setInput('') } }

  return (
    <section className={`card flex flex-col overflow-hidden ${className}`} aria-label="Assistant IA du cours">
      <div className="flex items-center justify-between border-b border-slate-100 px-4 py-3">
        <div className="flex items-center gap-2 font-semibold"><span className="rounded-lg bg-secondary-50 p-1.5 text-secondary-600"><Bot className="h-4 w-4" /></span>Assistant du cours</div>
        <button className="btn-ghost !px-2.5 !py-1.5 !text-xs" onClick={() => { setConvId(null); setMessages([]) }}><Plus className="h-3.5 w-3.5" />Nouveau</button>
      </div>

      {convs.length > 0 && (
        <div className="flex gap-2 overflow-x-auto border-b border-slate-100 px-4 py-2">
          {convs.map((c) => (
            <span key={c.id} className={`flex shrink-0 items-center gap-1 rounded-full border px-3 py-1 text-xs ${c.id === convId ? 'border-secondary-500 bg-secondary-50 text-secondary-700' : 'border-slate-200'}`}>
              <button onClick={() => open(c.id)} className="max-w-[140px] truncate">{c.title}</button>
              <button onClick={() => remove(c.id)} aria-label="Supprimer la conversation" className="text-ink-mute hover:text-red-500"><Trash2 className="h-3 w-3" /></button>
            </span>
          ))}
        </div>
      )}

      <div className="flex min-h-[260px] max-h-[460px] flex-1 flex-col gap-3 overflow-y-auto px-4 py-4">
        {messages.length === 0 && (
          <div className="m-auto max-w-sm text-center text-sm text-ink-soft">
            <p className="mb-3 font-medium text-ink">Posez une question sur ce cours</p>
            <div className="flex flex-wrap justify-center gap-2">
              {ACTIONS.map((a) => (
                <button key={a.id} disabled={busy} onClick={() => (a.needsText ? setInput(a.label + ' : ') : send(a.id, ''))}
                  className="btn-soft !px-3 !py-1.5 !text-xs"><a.icon className="h-3.5 w-3.5" />{a.label}</button>
              ))}
            </div>
          </div>
        )}
        {messages.map((m, i) => (
          <div key={i} className={`flex gap-2 ${m.role === 'user' ? 'flex-row-reverse' : ''}`}>
            <span className={`mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-full ${m.role === 'user' ? 'bg-primary-100 text-primary-700' : 'bg-secondary-100 text-secondary-700'}`}>
              {m.role === 'user' ? <User className="h-3.5 w-3.5" /> : <Bot className="h-3.5 w-3.5" />}
            </span>
            <div className={`max-w-[85%] rounded-2xl px-3.5 py-2.5 text-sm ${m.role === 'user' ? 'bg-primary-600 text-white' : 'bg-slate-50'}`}>
              <p className="whitespace-pre-wrap leading-relaxed">{m.content}</p>
              {m.sources?.length > 0 && (
                <details className="mt-2 text-xs text-ink-soft">
                  <summary className="cursor-pointer font-medium">Sources ({m.sources.length})</summary>
                  <ul className="mt-1 space-y-1">
                    {m.sources.map((s, j) => <li key={j}>📄 {s.filename}{s.page ? `, p.${s.page}` : ''} — <span className="italic">{s.snippet}…</span></li>)}
                  </ul>
                </details>
              )}
            </div>
          </div>
        ))}
        {busy && <div className="flex items-center gap-2 text-sm text-ink-soft"><Spinner className="!h-4 !w-4" />L’assistant réfléchit…</div>}
        <div ref={bottom} />
      </div>

      {error && <div className="px-4 pb-2"><ErrorBox>{error}</ErrorBox></div>}
      {messages.length > 0 && (
        <div className="flex gap-1.5 overflow-x-auto px-4 pb-2">
          {ACTIONS.filter((a) => !a.needsText).map((a) => (
            <button key={a.id} disabled={busy} onClick={() => send(a.id, '')} className="shrink-0 rounded-full border border-slate-200 px-2.5 py-1 text-xs hover:bg-slate-50">{a.label}</button>
          ))}
        </div>
      )}
      <form onSubmit={submit} className="flex gap-2 border-t border-slate-100 p-3">
        <input value={input} onChange={(e) => setInput(e.target.value)} className="input" placeholder="Votre question…" maxLength={4000} />
        <button className="btn-primary" disabled={busy || !input.trim()} aria-label="Envoyer"><Send className="h-4 w-4" /></button>
      </form>
    </section>
  )
}
