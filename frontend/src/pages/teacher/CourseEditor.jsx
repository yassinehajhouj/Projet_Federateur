import { useCallback, useEffect, useRef, useState } from 'react'
import { useNavigate, useParams, Link } from 'react-router-dom'
import { FileText, Plus, RefreshCw, Save, Trash2, Upload } from 'lucide-react'
import { learningApi } from '../../api'
import { errorMessage } from '../../api/client'
import { Badge, ErrorBox, Field, Modal, Notice, PageHeader, PageLoader, Spinner } from '../../components/ui'
import { useAuth } from '../../context/AuthContext'
import { DOMAINS, LEVELS, META, STATUS, activeDomains } from '../../lib/labels'

const EMPTY = { title: '', description: '', objectives: '', domain: 'DATA', level: 'BEGINNER', keywords: '', duration_minutes: 60, teacher_name: '', category: '' }
const INDEX = { PENDING: ['Indexation…', 'bg-amber-50 text-amber-700'], INDEXED: ['Indexé (RAG)', 'bg-emerald-50 text-emerald-700'], FAILED: ['Échec', 'bg-red-50 text-red-600'] }

export default function CourseEditor() {
  const { id } = useParams()
  const { user } = useAuth()
  const base = user.role === 'ADMIN' ? '/admin' : '/teacher'
  const navigate = useNavigate()
  const isNew = !id || id === 'new'
  const [form, setForm] = useState({ ...EMPTY, teacher_name: `${user.first_name} ${user.last_name}` })
  const [course, setCourse] = useState(null)
  const [image, setImage] = useState(null)
  const [loading, setLoading] = useState(!isNew)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [msg, setMsg] = useState('')
  const [chapterModal, setChapterModal] = useState(null) // {id?, title, content}
  const [docChapter, setDocChapter] = useState('')
  const [uploading, setUploading] = useState(false)
  const fileRef = useRef(null)

  const load = useCallback(async () => {
    const c = await learningApi.manageGet(id)
    setCourse(c)
    setForm({ title: c.title, description: c.description, objectives: c.objectives, domain: c.domain, level: c.level, keywords: (c.keywords || []).join(', '), duration_minutes: c.duration_minutes, teacher_name: c.teacher_name, category: c.category ?? '' })
  }, [id])
  useEffect(() => { if (!isNew) load().catch((e) => setError(errorMessage(e, 'Cours introuvable.'))).finally(() => setLoading(false)) }, [isNew, load])

  // Rafraîchit automatiquement tant que des documents sont en cours d'indexation.
  useEffect(() => {
    if (!course?.documents?.some((d) => d.index_status === 'PENDING')) return
    const t = setInterval(() => load().catch(() => {}), 4000)
    return () => clearInterval(t)
  }, [course, load])

  const set = (k) => (e) => setForm((f) => ({ ...f, [k]: e.target.value }))
  const run = async (fn, ok) => { setBusy(true); setError(''); setMsg(''); try { const r = await fn(); if (ok) setMsg(ok); return r } catch (e) { setError(errorMessage(e)) } finally { setBusy(false) } }

  const save = (e) => {
    e.preventDefault()
    return run(async () => {
      const fd = new FormData()
      Object.entries(form).forEach(([k, v]) => fd.append(k, v))
      if (image) fd.append('image', image)
      const saved = await learningApi.manageSave(isNew ? null : id, fd)
      if (isNew) navigate(`${base}/courses/${saved.id}`, { replace: true }); else await load()
    }, 'Cours enregistré (brouillon conservé).')
  }
  const status = (action, label) => run(async () => { await learningApi.setStatus(id, action); await load() }, label)
  const remove = () => window.confirm('Supprimer ce cours, ses chapitres et ses documents ?') && run(async () => { await learningApi.manageDelete(id); navigate(`${base}/courses`) })

  const saveChapter = () => run(async () => {
    const { id: cid, ...body } = chapterModal
    await (cid ? learningApi.saveChapter(cid, body) : learningApi.addChapter(id, body))
    setChapterModal(null); await load()
  })
  const deleteChapter = (ch) => window.confirm(`Supprimer « ${ch.title} » ?`) && run(async () => { await learningApi.deleteChapter(ch.id); await load() })

  const upload = async (e) => {
    const file = e.target.files?.[0]; if (!file) return
    setUploading(true); setError('')
    try { await learningApi.uploadDocument(id, file, docChapter || undefined); await load() } catch (err) { setError(errorMessage(err)) } finally { setUploading(false); fileRef.current.value = '' }
  }

  if (loading) return <PageLoader />
  return (
    <div className="page max-w-5xl space-y-6">
      <PageHeader title={isNew ? 'Nouveau cours' : form.title || 'Cours'}
        subtitle={course && <Badge tone={STATUS[course.status]?.tone}>{STATUS[course.status]?.label}</Badge>}
        actions={!isNew && <>
          <Link to={`${base}/courses/${id}/stats`} className="btn-ghost">Statistiques</Link>
          {course?.status === 'PUBLISHED' ? <button className="btn-ghost" onClick={() => status('unpublish', 'Cours dépublié.')}>Dépublier</button>
            : <button className="btn-primary" disabled={busy} onClick={() => status('publish', 'Demande de publication enregistrée.')}>Publier</button>}
          {course?.status !== 'DRAFT' && <button className="btn-ghost" onClick={() => status('draft', 'Repassé en brouillon.')}>Brouillon</button>}
          <button className="btn-danger" onClick={remove}><Trash2 className="h-4 w-4" /></button></>} />
      <ErrorBox>{error}</ErrorBox>{msg && <Notice tone="ok">{msg}</Notice>}
      {course?.status === 'PENDING' && <Notice tone="warn">Ce cours est en attente de validation par un administrateur.</Notice>}
      {course?.review_note && <Notice tone="warn"><b>Cours refusé par l’administrateur :</b> {course.review_note}</Notice>}

      <form onSubmit={save} className="card space-y-4 p-6">
        <h2 className="text-lg font-bold">Informations du cours</h2>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Nom du cours"><input className="input" value={form.title} onChange={set('title')} required maxLength={200} /></Field>
          <Field label="Nom du professeur"><input className="input" value={form.teacher_name} onChange={set('teacher_name')} required /></Field>
        </div>
        <Field label="Description"><textarea className="input min-h-[90px]" value={form.description} onChange={set('description')} required /></Field>
        <Field label="Objectifs pédagogiques" hint="Un objectif par ligne."><textarea className="input min-h-[80px]" value={form.objectives} onChange={set('objectives')} /></Field>
        <div className="grid gap-4 sm:grid-cols-4">
          <Field label="Domaine"><select className="input" value={form.domain} onChange={set('domain')}>{[...activeDomains(), ...(DOMAINS[form.domain]?.active === false ? [[form.domain, DOMAINS[form.domain]]] : [])].map(([k, d]) => <option key={k} value={k}>{d.short}</option>)}</select></Field>
          <Field label="Niveau"><select className="input" value={form.level} onChange={set('level')}>{Object.entries(LEVELS).map(([k, l]) => <option key={k} value={k}>{l}</option>)}</select></Field>
          <Field label="Durée estimée (min)"><input type="number" min="0" className="input" value={form.duration_minutes} onChange={set('duration_minutes')} /></Field>
          <Field label="Image"><input type="file" accept="image/*" className="input !p-2 text-xs" onChange={(e) => setImage(e.target.files?.[0] || null)} /></Field>
        </div>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Catégorie"><select className="input" value={form.category} onChange={set('category')}><option value="">Aucune</option>{META.categories.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}</select></Field>
        </div>
        <Field label="Mots-clés" hint="Séparés par des virgules."><input className="input" value={form.keywords} onChange={set('keywords')} placeholder="linux, shell, permissions" /></Field>
        <button className="btn-primary" disabled={busy}>{busy ? <Spinner className="!h-4 !w-4 !text-white" /> : <Save className="h-4 w-4" />}Enregistrer {isNew ? 'le brouillon' : 'les modifications'}</button>
      </form>

      {isNew ? <Notice>Enregistrez d’abord le cours pour ajouter des chapitres et importer des documents.</Notice> : (<>
        <section className="card p-6">
          <div className="mb-4 flex items-center justify-between"><h2 className="text-lg font-bold">Chapitres</h2><button className="btn-soft" onClick={() => setChapterModal({ title: '', content: '', examples: '', exercises: '' })}><Plus className="h-4 w-4" />Ajouter un chapitre</button></div>
          {course?.chapters?.length ? <ol className="space-y-2">{course.chapters.map((ch) => (
            <li key={ch.id} className="flex items-center justify-between gap-3 rounded-xl border border-slate-100 px-4 py-3">
              <span className="min-w-0 truncate text-sm"><b>{ch.order}.</b> {ch.title} <span className="text-xs text-ink-mute">· {ch.content ? `${ch.content.length} caractères` : 'sans contenu'}</span></span>
              <span className="flex gap-1"><button className="btn-ghost !px-3 !py-1.5 !text-xs" onClick={() => setChapterModal(ch)}>Modifier</button><button className="btn-danger !p-2" onClick={() => deleteChapter(ch)} aria-label="Supprimer"><Trash2 className="h-3.5 w-3.5" /></button></span>
            </li>))}</ol> : <p className="text-sm text-ink-mute">Aucun chapitre. Ajoutez-en au moins un avant de publier.</p>}
        </section>

        <section className="card p-6">
          <h2 className="text-lg font-bold">Documents pédagogiques (sources du RAG)</h2>
          <p className="mt-1 text-sm text-ink-soft">PDF, DOCX, PPTX ou TXT (20 Mo max). Ils alimentent l’assistant, les résumés et la génération des quiz.</p>
          <div className="mt-4 flex flex-wrap items-center gap-3">
            <select className="input !w-auto" value={docChapter} onChange={(e) => setDocChapter(e.target.value)} aria-label="Chapitre associé">
              <option value="">Tout le cours</option>{course?.chapters?.map((c) => <option key={c.id} value={c.id}>Chapitre {c.order}</option>)}</select>
            <input ref={fileRef} type="file" accept=".pdf,.docx,.pptx,.txt" className="hidden" onChange={upload} />
            <button className="btn-secondary" disabled={uploading} onClick={() => fileRef.current.click()}>{uploading ? <Spinner className="!h-4 !w-4 !text-white" /> : <Upload className="h-4 w-4" />}Importer un document</button>
          </div>
          {course?.documents?.length > 0 && <ul className="mt-4 divide-y divide-slate-100">{course.documents.map((d) => (
            <li key={d.id} className="flex items-center justify-between gap-3 py-2.5 text-sm">
              <span className="flex min-w-0 items-center gap-2"><FileText className="h-4 w-4 shrink-0 text-ink-mute" /><span className="truncate">{d.original_name}</span>
                <span className="text-xs text-ink-mute">{d.chapter ? `Ch. ${course.chapters.find((c) => c.id === d.chapter)?.order ?? '?'}` : 'Cours'}</span></span>
              <span className="flex items-center gap-2"><Badge tone={INDEX[d.index_status][1]}>{INDEX[d.index_status][0]}{d.index_status === 'INDEXED' && ` · ${d.chunk_count}`}</Badge>
                {d.index_status === 'FAILED' && <button className="btn-ghost !p-1.5" title="Relancer l’indexation" onClick={() => run(async () => { await learningApi.reindexDocument(d.id); await load() })}><RefreshCw className="h-3.5 w-3.5" /></button>}
                <button className="btn-danger !p-1.5" aria-label="Supprimer" onClick={() => window.confirm('Supprimer ce document ?') && run(async () => { await learningApi.deleteDocument(d.id); await load() })}><Trash2 className="h-3.5 w-3.5" /></button></span>
            </li>))}</ul>}
        </section>
      </>)}

      <Modal open={!!chapterModal} onClose={() => setChapterModal(null)} title={chapterModal?.id ? 'Modifier le chapitre' : 'Nouveau chapitre'} wide>
        {chapterModal && <div className="space-y-4">
          <Field label="Titre"><input className="input" value={chapterModal.title} onChange={(e) => setChapterModal({ ...chapterModal, title: e.target.value })} required /></Field>
          <Field label="Contenu du chapitre" hint="Ce texte sert de base à la lecture et à la génération des quiz."><textarea className="input min-h-[220px]" value={chapterModal.content} onChange={(e) => setChapterModal({ ...chapterModal, content: e.target.value })} /></Field>
          <Field label="Exemples pratiques"><textarea className="input min-h-[100px]" value={chapterModal.examples || ''} onChange={(e) => setChapterModal({ ...chapterModal, examples: e.target.value })} /></Field>
          <Field label="Exercices" hint="Énoncés proposés à l’apprenant (utilisés aussi pour générer les quiz)."><textarea className="input min-h-[100px]" value={chapterModal.exercises || ''} onChange={(e) => setChapterModal({ ...chapterModal, exercises: e.target.value })} /></Field>
          <div className="flex justify-end gap-2"><button className="btn-ghost" onClick={() => setChapterModal(null)}>Annuler</button><button className="btn-primary" disabled={busy || !chapterModal.title.trim()} onClick={saveChapter}>Enregistrer</button></div>
        </div>}
      </Modal>
    </div>
  )
}
