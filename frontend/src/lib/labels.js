export const DOMAINS = {
  DATA: { label: 'Data Science & Data Engineering', short: 'Data', tone: 'bg-secondary-50 text-secondary-700', band: 'bg-secondary-50 text-secondary-700' },
  NETWORK: { label: 'Réseaux & Administration Système', short: 'Réseaux', tone: 'bg-emerald-50 text-emerald-700', band: 'bg-emerald-50 text-emerald-700' },
  DEV: { label: 'Développement Informatique', short: 'Développement', tone: 'bg-primary-50 text-primary-700', band: 'bg-primary-50 text-primary-700' },
  SECURITY: { label: 'Cybersécurité', short: 'Cybersécurité', tone: 'bg-rose-50 text-rose-700', band: 'bg-rose-50 text-rose-700' },
}

export const LEVELS = { BEGINNER: 'Débutant', INTERMEDIATE: 'Intermédiaire', ADVANCED: 'Avancé' }

// Référentiel dynamique : domaines / niveaux / catégories gérés par l'administrateur (chargés depuis /learning/meta).
const TONES = ['bg-amber-50 text-amber-700', 'bg-sky-50 text-sky-700', 'bg-orange-50 text-orange-700', 'bg-teal-50 text-teal-700', 'bg-fuchsia-50 text-fuchsia-700']
export const META = { categories: [], teachers: [] }

export function applyMeta(meta) {
  if (!meta) return
  meta.domains?.forEach((d, i) => {
    const prev = DOMAINS[d.value]
    const tone = prev?.tone || TONES[i % TONES.length]
    DOMAINS[d.value] = { label: d.label, short: d.short || d.label, tone, band: tone, active: d.active !== false }
  })
  meta.levels?.forEach((l) => { LEVELS[l.value] = l.label })
  META.categories = meta.categories || []
  META.teachers = meta.teachers || []
}

/** Domaines proposés dans les formulaires (les domaines désactivés restent affichables sur les anciens cours). */
export const activeDomains = () => Object.entries(DOMAINS).filter(([, d]) => d.active !== false)

export const STATUS = {
  DRAFT: { label: 'Brouillon', tone: 'bg-slate-100 text-slate-600' },
  PENDING: { label: 'En attente', tone: 'bg-amber-50 text-amber-700' },
  PUBLISHED: { label: 'Publié', tone: 'bg-emerald-50 text-emerald-700' },
  UNPUBLISHED: { label: 'Dépublié', tone: 'bg-orange-50 text-orange-700' },
}

export const ROLES = { USER: 'Apprenant', TEACHER: 'Enseignant', ADMIN: 'Administrateur' }

export const fmtDuration = (min) => {
  if (!min) return '—'
  const h = Math.floor(min / 60)
  return h ? `${h} h ${String(min % 60).padStart(2, '0')}` : `${min} min`
}

export const fmtSeconds = (s) => {
  if (!s) return '0 min'
  const m = Math.round(s / 60)
  return m >= 60 ? `${Math.floor(m / 60)} h ${m % 60} min` : `${Math.max(m, 1)} min`
}

export const fmtDate = (iso) => (iso ? new Date(iso).toLocaleDateString('fr-FR', { day: '2-digit', month: 'short', year: 'numeric' }) : '—')
