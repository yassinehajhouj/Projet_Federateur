import axios from 'axios'

const KEY = 'learntea.tokens'

export const tokenStore = {
  get() {
    try { return JSON.parse(localStorage.getItem(KEY)) || null } catch { return null }
  },
  set(t) { localStorage.setItem(KEY, JSON.stringify(t)) },
  clear() { localStorage.removeItem(KEY) },
}

const api = axios.create({ baseURL: '/api', timeout: 120000 })

api.interceptors.request.use((cfg) => {
  const t = tokenStore.get()
  if (t?.access) cfg.headers.Authorization = `Bearer ${t.access}`
  return cfg
})

// Rafraîchissement automatique du jeton d'accès (une seule requête de refresh à la fois).
let refreshing = null
api.interceptors.response.use(
  (r) => r,
  async (error) => {
    const original = error.config
    const status = error.response?.status
    const isAuthCall = original?.url?.startsWith('/auth/login') || original?.url?.startsWith('/auth/refresh')
    if (status === 401 && !original._retry && !isAuthCall && tokenStore.get()?.refresh) {
      original._retry = true
      try {
        refreshing ??= axios.post('/api/auth/refresh/', { refresh: tokenStore.get().refresh }).finally(() => { refreshing = null })
        const { data } = await refreshing
        tokenStore.set({ ...tokenStore.get(), access: data.access, refresh: data.refresh ?? tokenStore.get().refresh })
        original.headers.Authorization = `Bearer ${data.access}`
        return api(original)
      } catch {
        tokenStore.clear()
        window.dispatchEvent(new Event('learntea:logout'))
      }
    }
    return Promise.reject(error)
  },
)

/** Message d'erreur lisible à partir d'une réponse DRF / FastAPI. */
export function errorMessage(err, fallback = 'Une erreur est survenue.') {
  const d = err?.response?.data
  if (!d) return err?.message === 'Network Error' ? 'Serveur injoignable.' : fallback
  if (typeof d === 'string') return d.length < 200 ? d : fallback
  if (d.detail) return typeof d.detail === 'string' ? d.detail : JSON.stringify(d.detail)
  const first = Object.values(d).flat()[0]
  return typeof first === 'string' ? first : fallback
}

export default api
