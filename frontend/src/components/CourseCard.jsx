import { BookOpen, Clock, Layers, Sparkles, User } from 'lucide-react'
import { Link } from 'react-router-dom'
import { DOMAINS, LEVELS, fmtDuration } from '../lib/labels'
import { ProgressBar } from './ui'

const LEVEL_TONES = { BEGINNER: 'bg-emerald-100 text-emerald-800', INTERMEDIATE: 'bg-amber-100 text-amber-800', ADVANCED: 'bg-rose-100 text-rose-800' }

/** Carte de cours (catalogue / dashboard) : image, domaine, niveau, enseignant, durée, chapitres. */
export default function CourseCard({ course, index, onSummary, progress }) {
  const dom = DOMAINS[course.domain] || DOMAINS.DATA
  const enrolled = course.enrolled
  return (
    <article className="card flex flex-col overflow-hidden transition hover:-translate-y-0.5 hover:shadow-lg">
      <div className={`flex items-center justify-between px-4 py-2 text-[11px] font-bold uppercase tracking-wide ${dom.band}`}>
        <span className="flex items-center gap-1.5"><BookOpen className="h-3.5 w-3.5" />{dom.short}</span>
        {index != null && <span className="text-sm font-semibold opacity-80">{String(index + 1).padStart(2, '0')}</span>}
      </div>
      {course.image_url && <img src={course.image_url} alt="" loading="lazy" className="h-32 w-full object-cover" />}
      <div className="flex flex-1 flex-col p-4">
        <span className={`mb-2 inline-flex w-fit items-center rounded-full px-2.5 py-0.5 text-xs font-bold ${LEVEL_TONES[course.level] || 'bg-slate-100 text-slate-700'}`}>
          {LEVELS[course.level] || course.level}
        </span>
        <h3 className="text-base font-semibold leading-snug">{course.title}</h3>
        <p className="mt-1.5 line-clamp-2 text-sm text-ink-soft">{course.description}</p>
        <div className="mt-3 flex flex-wrap gap-x-4 gap-y-1 text-xs text-ink-mute">
          <span className="flex items-center gap-1"><User className="h-3.5 w-3.5" />{course.teacher_name}</span>
          <span className="flex items-center gap-1"><Clock className="h-3.5 w-3.5" />{fmtDuration(course.duration_minutes)}</span>
          <span className="flex items-center gap-1"><Layers className="h-3.5 w-3.5" />{course.chapters_count ?? 0} chapitres</span>
        </div>
        {progress != null && <div className="mt-3"><ProgressBar value={progress} /><p className="mt-1 text-xs text-ink-mute">{progress}% complété</p></div>}
        <div className="mt-auto flex items-center justify-between gap-2 border-t border-slate-100 pt-3 mt-4">
          <Link to={`/courses/${course.id}`} className="text-sm font-semibold text-secondary-600 hover:underline">
            {enrolled ? 'Reprendre le cours' : 'Consulter le cours'}
          </Link>
          {onSummary && (
            <button onClick={() => onSummary(course)} className="btn-soft !px-3 !py-1.5 !text-xs"><Sparkles className="h-3.5 w-3.5" />Générer un résumé</button>
          )}
        </div>
      </div>
    </article>
  )
}
