// Règles de mot de passe (miroir du validateur Django).
export const PASSWORD_RULES = [
  { id: 'len', label: 'Au moins 8 caractères', test: (p) => p.length >= 8 },
  { id: 'upper', label: 'Une lettre majuscule', test: (p) => /[A-Z]/.test(p) },
  { id: 'lower', label: 'Une lettre minuscule', test: (p) => /[a-z]/.test(p) },
  { id: 'digit', label: 'Un chiffre', test: (p) => /\d/.test(p) },
  { id: 'special', label: 'Un caractère spécial', test: (p) => /[^A-Za-z0-9]/.test(p) },
]

export const passwordIsValid = (p) => PASSWORD_RULES.every((r) => r.test(p))

export const emailIsValid = (e) => /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(e)
