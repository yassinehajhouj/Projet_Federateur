import { Loader2, X } from 'lucide-react'
import { useEffect } from 'react'

export const Spinner = ({ className = '' }) => <Loader2 className={`h-5 w-5 animate-spin text-primary-600 ${className}`} />

export const PageLoader = ({ label = 'Chargement…' }) => (
  <div className="flex min-h-[40vh] items-center justify-center gap-3 text-sm text-ink-soft"><Spinner />{label}</div>
)

export const ErrorBox = ({ children }) =>
  children ? <div role="alert" className="rounded-xl border border-red-100 bg-red-50 px-4 py-3 text-sm text-red-700">{children}</div> : null

export const Notice = ({ children, tone = 'info' }) => {
  const tones = { info: 'bg-primary-50 text-primary-700 border-primary-100', ok: 'bg-emerald-50 text-emerald-700 border-emerald-100', warn: 'bg-amber-50 text-amber-800 border-amber-100' }
  return children ? <div className={`rounded-xl border px-4 py-3 text-sm ${tones[tone]}`}>{children}</div> : null
}

export const Badge = ({ children, tone = 'bg-slate-100 text-slate-600', className = '' }) => (
  <span className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-semibold ${tone} ${className}`}>{children}</span>
)

export const ProgressBar = ({ value = 0, tone = 'bg-secondary-500', className = '' }) => (
  <div className={`h-2 w-full overflow-hidden rounded-full bg-slate-100 ${className}`} role="progressbar" aria-valuenow={value} aria-valuemin={0} aria-valuemax={100}>
    <div className={`h-full rounded-full transition-all duration-500 ${tone}`} style={{ width: `${Math.min(100, Math.max(0, value))}%` }} />
  </div>
)

export const Stat = ({ label, value, hint, icon: Icon, tone = 'text-primary-600 bg-primary-50' }) => (
  <div className="card flex items-start justify-between p-5">
    <div>
      <p className="text-xs font-medium text-ink-soft">{label}</p>
      <p className="mt-1.5 text-3xl font-bold tracking-tight">{value}</p>
      {hint && <p className="mt-1 text-xs text-ink-mute">{hint}</p>}
    </div>
    {Icon && <span className={`rounded-xl p-2.5 ${tone}`}><Icon className="h-5 w-5" /></span>}
  </div>
)

export const Empty = ({ title, children, action }) => (
  <div className="card flex flex-col items-center px-6 py-14 text-center">
    <p className="font-semibold">{title}</p>
    {children && <p className="mt-1 max-w-md text-sm text-ink-soft">{children}</p>}
    {action && <div className="mt-4">{action}</div>}
  </div>
)

export const PageHeader = ({ title, subtitle, actions }) => (
  <div className="mb-6 flex flex-wrap items-end justify-between gap-3">
    <div>
      <h1 className="text-2xl font-bold tracking-tight sm:text-3xl">{title}</h1>
      {subtitle && <p className="mt-1 text-sm text-ink-soft">{subtitle}</p>}
    </div>
    {actions && <div className="flex flex-wrap gap-2">{actions}</div>}
  </div>
)

export const Field = ({ label, error, children, hint }) => (
  <label className="block">
    <span className="label">{label}</span>
    {children}
    {hint && !error && <span className="mt-1 block text-xs text-ink-mute">{hint}</span>}
    {error && <span className="mt-1 block text-xs text-red-600">{error}</span>}
  </label>
)

export function Modal({ open, onClose, title, children, wide }) {
  useEffect(() => {
    if (!open) return
    const onKey = (e) => e.key === 'Escape' && onClose()
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [open, onClose])
  if (!open) return null
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-ink/40 p-4" onMouseDown={onClose}>
      <div role="dialog" aria-modal="true" aria-label={title} onMouseDown={(e) => e.stopPropagation()}
        className={`card max-h-[90vh] w-full overflow-y-auto p-6 ${wide ? 'max-w-3xl' : 'max-w-lg'}`}>
        <div className="mb-4 flex items-center justify-between">
          <h2 className="text-lg font-bold">{title}</h2>
          <button onClick={onClose} aria-label="Fermer" className="rounded-lg p-1 hover:bg-slate-100"><X className="h-5 w-5" /></button>
        </div>
        {children}
      </div>
    </div>
  )
}

export const ChartCard = ({ title, subtitle, children, className = '' }) => (
  <div className={`card p-5 ${className}`}>
    <h3 className="font-semibold">{title}</h3>
    {subtitle && <p className="text-xs text-ink-soft">{subtitle}</p>}
    <div className="mt-4">{children}</div>
  </div>
)

export const CHART_COLORS = ['#2563eb', '#6d4ad6', '#10b981', '#f59e0b', '#ef4444']
