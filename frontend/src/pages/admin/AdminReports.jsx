import { useCallback, useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { learningApi } from '../../api'
import { errorMessage } from '../../api/client'
import { Badge, Empty, ErrorBox, Modal, PageHeader, PageLoader } from '../../components/ui'
import { fmtDate } from '../../lib/labels'

const REASON = { INCORRECT: 'Contenu incorrect', INAPPROPRIATE: 'Contenu inapproprié', COPYRIGHT: 'Droits d’auteur', OTHER: 'Autre' }
const STATUS = { OPEN: ['Ouvert', 'bg-amber-50 text-amber-700'], RESOLVED: ['Traité', 'bg-emerald-50 text-emerald-700'], DISMISSED: ['Rejeté', 'bg-slate-100 text-slate-500'] }

/** Traitement des signalements de cours faits par les apprenants. */
export default function AdminReports() {
  const [status, setStatus] = useState('OPEN')
  const [items, setItems] = useState(null)
  const [error, setError] = useState('')
  const [sel, setSel] = useState(null)

  const load = useCallback(() => { setItems(null); learningApi.reports(status || undefined).then(setItems).catch((e) => setError(errorMessage(e))) }, [status])
  useEffect(() => { load() }, [load])

  const decide = async (st, unpublish = false) => {
    try { await learningApi.updateReport(sel.id, { status: st, admin_note: sel.admin_note || '', unpublish_course: unpublish }); setSel(null); load() } catch (e) { setError(errorMessage(e)) }
  }

  return (
    <div className="page space-y-4">
      <PageHeader title="Signalements" subtitle="Cours signalés par les apprenants." />
      <select className="input !w-auto" value={status} onChange={(e) => setStatus(e.target.value)} aria-label="Statut">
        <option value="OPEN">Ouverts</option><option value="RESOLVED">Traités</option><option value="DISMISSED">Rejetés</option><option value="">Tous</option>
      </select>
      <ErrorBox>{error}</ErrorBox>
      {!items ? <PageLoader /> : items.length === 0 ? <Empty title="Aucun signalement" /> : (
        <div className="space-y-3">{items.map((r) => (
          <div key={r.id} className="card flex flex-wrap items-start justify-between gap-3 p-5">
            <div className="min-w-0 max-w-2xl">
              <p className="flex flex-wrap items-center gap-2 font-semibold"><Link to={`/admin/courses/${r.course}`} className="hover:underline">{r.course_title}</Link>
                <Badge tone={STATUS[r.status][1]}>{STATUS[r.status][0]}</Badge><Badge>{REASON[r.reason]}</Badge></p>
              <p className="mt-1 text-xs text-ink-mute">Enseignant : {r.teacher_name} · signalé le {fmtDate(r.created_at)}</p>
              {r.message && <p className="mt-2 text-sm text-ink-soft">{r.message}</p>}
              {r.admin_note && <p className="mt-2 text-xs text-ink-mute">Note admin : {r.admin_note}</p>}
            </div>
            <button className="btn-ghost" onClick={() => setSel({ ...r })}>Traiter</button>
          </div>))}</div>
      )}
      <Modal open={!!sel} onClose={() => setSel(null)} title="Traiter le signalement">
        {sel && <div className="space-y-4">
          <p className="text-sm"><b>{sel.course_title}</b> — {REASON[sel.reason]}</p>
          {sel.message && <p className="rounded-xl bg-slate-50 p-3 text-sm text-ink-soft">{sel.message}</p>}
          <textarea className="input min-h-[80px]" placeholder="Note interne (facultative)" value={sel.admin_note || ''} onChange={(e) => setSel({ ...sel, admin_note: e.target.value })} />
          <div className="flex flex-wrap justify-end gap-2">
            <button className="btn-ghost" onClick={() => decide('DISMISSED')}>Rejeter</button>
            <button className="btn-soft" onClick={() => decide('RESOLVED')}>Marquer comme traité</button>
            <button className="btn-danger" onClick={() => decide('RESOLVED', true)}>Traiter et dépublier le cours</button>
          </div>
        </div>}
      </Modal>
    </div>
  )
}
