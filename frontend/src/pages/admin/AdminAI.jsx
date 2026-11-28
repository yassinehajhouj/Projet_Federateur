import { useEffect, useState } from 'react'
import { Bot, ClipboardList, MessageSquare, Sparkles } from 'lucide-react'
import { aiApi, quizApi, recoApi } from '../../api'
import { PageHeader, PageLoader, Stat } from '../../components/ui'

const EVENT_LABEL = { chat: 'Messages assistant', summary: 'Résumés de cours', quiz_generation: 'Quiz générés', remediation: 'Remédiations générées' }

/** Supervision des fonctionnalités IA, des quiz et des recommandations. */
export default function AdminAI() {
  const [d, setD] = useState(null)
  useEffect(() => { Promise.allSettled([aiApi.stats(), quizApi.stats(), recoApi.stats()]).then(([a, q, r]) => setD({ ai: a.value, quiz: q.value, reco: r.value })) }, [])
  if (!d) return <PageLoader />
  const { ai, quiz, reco } = d
  return (
    <div className="page space-y-6">
      <PageHeader title="Supervision IA" subtitle="Usage du LLM, des quiz adaptatifs et du moteur de recommandation." />
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Stat label="Conversations IA" value={ai?.conversations ?? '—'} icon={MessageSquare} />
        <Stat label="Quiz générés" value={quiz?.quizzes ?? '—'} icon={ClipboardList} tone="bg-secondary-50 text-secondary-600" />
        <Stat label="Tentatives" value={quiz?.attempts ?? '—'} hint={quiz?.avg_score != null ? `moyenne ${quiz.avg_score}/10` : undefined} icon={Bot} tone="bg-emerald-50 text-emerald-600" />
        <Stat label="Profils apprenants" value={reco?.users_with_profile ?? '—'} hint={reco ? (reco.collaborative_active ? 'filtrage collaboratif actif' : 'filtrage collaboratif en attente de données') : undefined} icon={Sparkles} tone="bg-amber-50 text-amber-600" />
      </div>
      <div className="grid gap-6 lg:grid-cols-2">
        <div className="card p-5"><h2 className="font-bold">Appels au modèle</h2>
          {ai?.events && Object.keys(ai.events).length ? (
            <table className="mt-3 w-full text-sm"><thead className="text-left text-xs text-ink-soft"><tr><th className="py-2">Type</th><th>Appels</th><th>Latence moy.</th></tr></thead>
              <tbody>{Object.entries(ai.events).map(([k, v]) => <tr key={k} className="border-t border-slate-50"><td className="py-2">{EVENT_LABEL[k] || k}</td><td>{v.count}</td><td>{v.avg_latency_ms} ms</td></tr>)}</tbody></table>
          ) : <p className="py-8 text-center text-sm text-ink-mute">Aucun appel enregistré.</p>}
        </div>
        <div className="card p-5"><h2 className="font-bold">Quiz par niveau d’adaptation</h2>
          {quiz?.by_band ? (
            <ul className="mt-3 space-y-2 text-sm">{[['EXCELLENT', 'Excellent (7–10)', 'bg-emerald-500'], ['AVERAGE', 'Moyen (4–6)', 'bg-amber-500'], ['WEAK', 'Faible (0–3)', 'bg-rose-500']].map(([k, label, c]) => (
              <li key={k} className="flex items-center gap-3"><span className={`h-2.5 w-2.5 rounded-full ${c}`} /><span className="flex-1">{label}</span><b>{quiz.by_band[k] ?? 0}</b></li>))}</ul>
          ) : <p className="py-8 text-center text-sm text-ink-mute">Aucune donnée.</p>}
        </div>
      </div>
    </div>
  )
}
