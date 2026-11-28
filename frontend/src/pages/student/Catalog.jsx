import { useEffect, useState } from 'react'
import { Search } from 'lucide-react'
import { learningApi } from '../../api'
import { errorMessage } from '../../api/client'
import CourseCard from '../../components/CourseCard'
import SummaryModal from '../../components/SummaryModal'
import { Empty, ErrorBox, PageHeader, PageLoader } from '../../components/ui'
import { DOMAINS, LEVELS } from '../../lib/labels'

export default function Catalog() {
  const [domain, setDomain] = useState('')
  const [level, setLevel] = useState('')
  const [search, setSearch] = useState('')
  const [q, setQ] = useState('')
  const [courses, setCourses] = useState(null)
  const [error, setError] = useState('')
  const [summaryFor, setSummaryFor] = useState(null)

  useEffect(() => { const t = setTimeout(() => setQ(search.trim()), 300); return () => clearTimeout(t) }, [search])
  useEffect(() => {
    setCourses(null)
    learningApi.catalog({ domain: domain || undefined, level: level || undefined, search: q || undefined }).then(setCourses).catch((e) => setError(errorMessage(e)))
  }, [domain, level, q])

  const pill = (active) => `rounded-full px-4 py-1.5 text-sm font-medium transition ${active ? 'bg-secondary-600 text-white' : 'bg-white text-ink-soft ring-1 ring-slate-200 hover:bg-slate-50'}`

  return (
    <div className="page">
      <PageHeader title="Catalogue des cours" subtitle={courses ? `${courses.length} cours à explorer` : ' '} />
      <div className="relative mb-4">
        <Search className="absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-mute" />
        <input value={search} onChange={(e) => setSearch(e.target.value)} className="input !pl-10" placeholder="Rechercher un cours, une compétence, un mot-clé…" aria-label="Rechercher" />
      </div>
      <div className="mb-6 flex flex-wrap items-center gap-2">
        <button className={pill(!domain)} onClick={() => setDomain('')}>Tous les cours</button>
        {Object.entries(DOMAINS).map(([k, d]) => <button key={k} className={pill(domain === k)} onClick={() => setDomain(k)}>{d.short}</button>)}
        <select value={level} onChange={(e) => setLevel(e.target.value)} className="input ml-auto !w-auto" aria-label="Niveau">
          <option value="">Tous niveaux</option>
          {Object.entries(LEVELS).map(([k, l]) => <option key={k} value={k}>{l}</option>)}
        </select>
      </div>
      <ErrorBox>{error}</ErrorBox>
      {!courses && !error ? <PageLoader /> : courses?.length === 0 ? <Empty title="Aucun cours trouvé">Modifiez vos filtres ou votre recherche.</Empty> : (
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {courses?.map((c, i) => <CourseCard key={c.id} course={c} index={i} onSummary={c.enrolled ? setSummaryFor : null} />)}
        </div>
      )}
      <SummaryModal course={summaryFor} onClose={() => setSummaryFor(null)} />
    </div>
  )
}
