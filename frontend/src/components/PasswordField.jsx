import { useState } from 'react'
import { Check, Eye, EyeOff, X } from 'lucide-react'
import { PASSWORD_RULES } from '../lib/password'

/** Champ mot de passe avec affichage/masquage et validation visuelle de chaque condition. */
export default function PasswordField({ value, onChange, showRules = false, placeholder = '••••••••', id, autoComplete = 'current-password' }) {
  const [visible, setVisible] = useState(false)
  return (
    <div>
      <div className="relative">
        <input id={id} type={visible ? 'text' : 'password'} value={value} onChange={(e) => onChange(e.target.value)}
          className="input pr-11" placeholder={placeholder} autoComplete={autoComplete} required />
        <button type="button" onClick={() => setVisible((v) => !v)} aria-label={visible ? 'Masquer le mot de passe' : 'Afficher le mot de passe'}
          className="absolute right-2 top-1/2 -translate-y-1/2 rounded-lg p-1.5 text-ink-mute hover:bg-slate-100">
          {visible ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
        </button>
      </div>
      {showRules && (
        <ul className="mt-2 grid grid-cols-1 gap-1 sm:grid-cols-2" aria-label="Conditions du mot de passe">
          {PASSWORD_RULES.map((r) => {
            const ok = r.test(value)
            return (
              <li key={r.id} className={`flex items-center gap-1.5 text-xs ${ok ? 'text-emerald-600' : 'text-ink-mute'}`}>
                {ok ? <Check className="h-3.5 w-3.5" /> : <X className="h-3.5 w-3.5" />}{r.label}
              </li>
            )
          })}
        </ul>
      )}
    </div>
  )
}
