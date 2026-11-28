import { describe, expect, it } from 'vitest'
import { emailIsValid, passwordIsValid, PASSWORD_RULES } from './password'
import { fmtDuration } from './labels'

describe('mot de passe', () => {
  it('accepte un mot de passe conforme', () => expect(passwordIsValid('Str0ng!Pass')).toBe(true))
  it('refuse chaque règle manquante', () => {
    expect(passwordIsValid('Sh0rt!')).toBe(false)
    expect(passwordIsValid('alllower1!')).toBe(false)
    expect(passwordIsValid('ALLUPPER1!')).toBe(false)
    expect(passwordIsValid('NoDigits!!')).toBe(false)
    expect(passwordIsValid('NoSpecial12')).toBe(false)
  })
  it('expose 5 règles', () => expect(PASSWORD_RULES).toHaveLength(5))
})

describe('utilitaires', () => {
  it('valide les e-mails', () => {
    expect(emailIsValid('a@b.co')).toBe(true)
    expect(emailIsValid('a@b')).toBe(false)
  })
  it('formate les durées', () => {
    expect(fmtDuration(90)).toBe('1 h 30')
    expect(fmtDuration(45)).toBe('45 min')
  })
})
