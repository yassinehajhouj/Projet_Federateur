import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react'
import { authApi } from '../api'
import { tokenStore } from '../api/client'

const AuthContext = createContext(null)
export const useAuth = () => useContext(AuthContext)

export const homeFor = (user) => {
  if (!user) return '/login'
  if (user.role === 'ADMIN') return '/admin'
  if (user.role === 'TEACHER') return '/teacher'
  return user.onboarding_completed ? '/' : '/onboarding'
}

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null)
  const [loading, setLoading] = useState(!!tokenStore.get())

  const refreshUser = useCallback(async () => {
    const me = await authApi.me()
    setUser(me)
    return me
  }, [])

  useEffect(() => {
    if (tokenStore.get()) refreshUser().catch(() => tokenStore.clear()).finally(() => setLoading(false))
    const onLogout = () => setUser(null)
    window.addEventListener('learntea:logout', onLogout)
    return () => window.removeEventListener('learntea:logout', onLogout)
  }, [refreshUser])

  const accept = useCallback((payload) => {
    tokenStore.set({ access: payload.access, refresh: payload.refresh })
    setUser(payload.user)
    return payload.user
  }, [])

  const value = useMemo(() => ({
    user, loading, refreshUser,
    login: async (email, password) => accept(await authApi.login({ email, password })),
    register: async (form) => accept(await authApi.register(form)),
    google: async (credential, accountType) => accept(await authApi.google(credential, accountType)),
    logout: () => { tokenStore.clear(); setUser(null) },
  }), [user, loading, refreshUser, accept])

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}
