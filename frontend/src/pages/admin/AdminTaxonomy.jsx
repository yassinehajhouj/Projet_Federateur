import { useCallback, useEffect, useState } from 'react'
import { Pencil, Plus, Power, Trash2 } from 'lucide-react'
import { learningApi } from '../../api'
import { errorMessage } from '../../api/client'
import { Badge, ErrorBox, Field, Modal, Notice, PageHeader, PageLoader } from '../../components/ui'
import { useMeta } from '../../context/MetaContext'

/** Gestion des référentiels : domaines, niveaux (libellés) et catégories. */
export default function AdminTaxonomy() {
  const { reload } = useMeta()
  const [domains, setDomains] = useState(null)
  const [levels, setLevels] = useState([])
  const [categories, setCategories] = useState([])
  const [error, setError] = useState('')
  const [msg, setMsg] = useState('')
  const [domainForm, setDomainForm] = useState(null)
  const [levelForm, setLevelForm] = useState(null)
  const [catForm, setCatForm] = useState(null)

  const load = useCallback(async () => {
    const [d, l, c] = await Promise.all([learningApi.domains(), learningApi.levels(), learningApi.categories()])
    setDomains(d); setLevels(l); setCategories(c)
  }, [])
  useEffect(() => { load().catch((e) => setError(errorMessage(e))) }, [load])

  // Après chaque modification, on recharge aussi les libellés utilisés partout dans l'application.
  const act = async (fn, ok = 'Modification enregistrée.') => {
    setError(''); setMsg('')
    try { await fn(); await load(); await reload(); setMsg(ok) } catch (e) { setError(errorMessage(e)) }
  }

  if (!domains) return <PageLoader />
  return (
    <div className="page space-y-6">
      <PageHeader title="Référentiels" subtitle="Domaines, niveaux et catégories proposés aux enseignants et aux apprenants." />
      <ErrorBox>{error}</ErrorBox>{msg && <Notice tone="ok">{msg}</Notice>}

      <section className="card p-6">
        <div className="mb-4 flex items-center justify-between"><h2 className="text-lg font-bold">Domaines</h2>
          <button className="btn-secondary" onClick={() => setDomainForm({ code: '', label: '', short_label: '' })}><Plus className="h-4 w-4" />Ajouter un domaine</button></div>
        <ul className="divide-y divide-slate-100">{domains.map((d) => (
          <li key={d.id} className="flex flex-wrap items-center justify-between gap-3 py-3 text-sm">
            <div><p className="font-semibold">{d.label} <span className="font-mono text-xs text-ink-mute">({d.code})</span></p>
              <p className="text-xs text-ink-mute">Libellé court : {d.short_label} · {d.courses_count} cours</p></div>
            <div className="flex items-center gap-1">
              <Badge tone={d.active ? 'bg-emerald-50 text-emerald-700' : 'bg-slate-100 text-slate-500'}>{d.active ? 'Actif' : 'Désactivé'}</Badge>
              <button className="btn-ghost !p-2" title={d.active ? 'Désactiver' : 'Activer'} onClick={() => act(() => learningApi.saveDomain(d.id, { active: !d.active }))}><Power className="h-4 w-4" /></button>
              <button className="btn-ghost !p-2" title="Modifier" onClick={() => setDomainForm({ ...d })}><Pencil className="h-4 w-4" /></button>
              <button className="btn-danger !p-2" title="Supprimer" onClick={() => window.confirm(`Supprimer le domaine « ${d.label} » ?`) && act(() => learningApi.deleteDomain(d.id), 'Domaine supprimé.')}><Trash2 className="h-4 w-4" /></button>
            </div>
          </li>))}</ul>
        <p className="mt-3 text-xs text-ink-mute">Un domaine utilisé par des cours ne peut pas être supprimé : désactivez-le pour le retirer des formulaires.</p>
      </section>

      <section className="card p-6">
        <h2 className="mb-1 text-lg font-bold">Niveaux</h2>
        <p className="mb-3 text-xs text-ink-mute">Les trois niveaux structurent la progression et les recommandations : seuls leurs libellés sont modifiables.</p>
        <ul className="divide-y divide-slate-100">{levels.map((l) => (
          <li key={l.id} className="flex items-center justify-between py-3 text-sm"><span><b>{l.label}</b> <span className="font-mono text-xs text-ink-mute">({l.code})</span></span>
            <button className="btn-ghost !p-2" title="Renommer" onClick={() => setLevelForm({ ...l })}><Pencil className="h-4 w-4" /></button></li>))}</ul>
      </section>

      <section className="card p-6">
        <div className="mb-4 flex items-center justify-between"><h2 className="text-lg font-bold">Catégories</h2>
          <button className="btn-secondary" onClick={() => setCatForm({ name: '', description: '' })}><Plus className="h-4 w-4" />Ajouter une catégorie</button></div>
        {categories.length === 0 ? <p className="text-sm text-ink-mute">Aucune catégorie.</p> : <ul className="divide-y divide-slate-100">{categories.map((c) => (
          <li key={c.id} className="flex items-center justify-between gap-3 py-3 text-sm">
            <div><p className="font-semibold">{c.name}</p><p className="text-xs text-ink-mute">{c.description || 'Sans description'} · {c.courses_count} cours</p></div>
            <div className="flex gap-1"><button className="btn-ghost !p-2" title="Modifier" onClick={() => setCatForm({ ...c })}><Pencil className="h-4 w-4" /></button>
              <button className="btn-danger !p-2" title="Supprimer" onClick={() => window.confirm(`Supprimer « ${c.name} » ? Les cours restent, sans catégorie.`) && act(() => learningApi.deleteCategory(c.id), 'Catégorie supprimée.')}><Trash2 className="h-4 w-4" /></button></div>
          </li>))}</ul>}
      </section>

      <Modal open={!!domainForm} onClose={() => setDomainForm(null)} title={domainForm?.id ? 'Modifier le domaine' : 'Nouveau domaine'}>
        {domainForm && <form className="space-y-4" onSubmit={(e) => { e.preventDefault(); act(async () => { const { id, courses_count, ...b } = domainForm; await learningApi.saveDomain(id, b); setDomainForm(null) }) }}>
          <Field label="Code" hint="2 à 10 caractères (A-Z, 0-9, _). Non modifiable ensuite."><input className="input font-mono" value={domainForm.code} disabled={!!domainForm.id} onChange={(e) => setDomainForm({ ...domainForm, code: e.target.value.toUpperCase() })} required maxLength={10} /></Field>
          <Field label="Libellé complet"><input className="input" value={domainForm.label} onChange={(e) => setDomainForm({ ...domainForm, label: e.target.value })} required /></Field>
          <Field label="Libellé court"><input className="input" value={domainForm.short_label} onChange={(e) => setDomainForm({ ...domainForm, short_label: e.target.value })} required maxLength={40} /></Field>
          <div className="flex justify-end gap-2"><button type="button" className="btn-ghost" onClick={() => setDomainForm(null)}>Annuler</button><button className="btn-primary">Enregistrer</button></div>
        </form>}
      </Modal>

      <Modal open={!!levelForm} onClose={() => setLevelForm(null)} title="Renommer le niveau">
        {levelForm && <form className="space-y-4" onSubmit={(e) => { e.preventDefault(); act(async () => { await learningApi.saveLevel(levelForm.id, { label: levelForm.label }); setLevelForm(null) }) }}>
          <Field label="Libellé"><input className="input" value={levelForm.label} onChange={(e) => setLevelForm({ ...levelForm, label: e.target.value })} required maxLength={60} /></Field>
          <div className="flex justify-end gap-2"><button type="button" className="btn-ghost" onClick={() => setLevelForm(null)}>Annuler</button><button className="btn-primary">Enregistrer</button></div>
        </form>}
      </Modal>

      <Modal open={!!catForm} onClose={() => setCatForm(null)} title={catForm?.id ? 'Modifier la catégorie' : 'Nouvelle catégorie'}>
        {catForm && <form className="space-y-4" onSubmit={(e) => { e.preventDefault(); act(async () => { await learningApi.saveCategory(catForm.id, { name: catForm.name, description: catForm.description }); setCatForm(null) }) }}>
          <Field label="Nom"><input className="input" value={catForm.name} onChange={(e) => setCatForm({ ...catForm, name: e.target.value })} required maxLength={80} /></Field>
          <Field label="Description"><input className="input" value={catForm.description} onChange={(e) => setCatForm({ ...catForm, description: e.target.value })} maxLength={255} /></Field>
          <div className="flex justify-end gap-2"><button type="button" className="btn-ghost" onClick={() => setCatForm(null)}>Annuler</button><button className="btn-primary">Enregistrer</button></div>
        </form>}
      </Modal>
    </div>
  )
}
