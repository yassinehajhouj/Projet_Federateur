import { Logo } from '../../components/Layout'

export default function AuthShell({ title, subtitle, children, footer }) {
  return (
    <div className="grid min-h-screen lg:grid-cols-2">
      <div className="relative hidden flex-col justify-between overflow-hidden bg-gradient-to-br from-primary-700 via-primary-600 to-secondary-600 p-12 text-white lg:flex">
        <div className="flex items-center gap-2 text-xl font-extrabold">LearnTEA</div>
        <div>
          <h2 className="text-4xl font-bold leading-tight">Votre prochaine étape<br />commence ici.</h2>
          <p className="mt-4 max-w-md text-primary-100">Parcours adaptatifs, quiz générés à partir de vos cours et assistant IA qui connaît vos supports pédagogiques.</p>
        </div>
        <p className="text-xs text-primary-100">Apprentissage personnalisé par l’IA générative</p>
        <div className="pointer-events-none absolute -right-24 -top-24 h-72 w-72 rounded-full bg-white/10" />
        <div className="pointer-events-none absolute -bottom-32 -left-16 h-80 w-80 rounded-full bg-secondary-500/30" />
      </div>
      <div className="flex items-center justify-center px-4 py-10 sm:px-10">
        <div className="w-full max-w-md animate-fade-up">
          <Logo className="mb-8 lg:hidden" />
          <h1 className="text-2xl font-bold tracking-tight">{title}</h1>
          {subtitle && <p className="mt-1 text-sm text-ink-soft">{subtitle}</p>}
          <div className="mt-6 space-y-4">{children}</div>
          {footer && <div className="mt-6 text-center text-sm text-ink-soft">{footer}</div>}
        </div>
      </div>
    </div>
  )
}
