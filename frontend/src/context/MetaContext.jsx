import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react'
import { learningApi } from '../api'
import { applyMeta } from '../lib/labels'

const MetaContext = createContext({ version: 0, reload: () => {} })
export const useMeta = () => useContext(MetaContext)

/** Charge une fois les référentiels (domaines, niveaux, catégories, enseignants) et les injecte dans lib/labels. */
export function MetaProvider({ children }) {
  const [version, setVersion] = useState(0)
  const [ready, setReady] = useState(false)
  const reload = useCallback(async () => {
    try { applyMeta(await learningApi.meta()); setVersion((v) => v + 1) } catch { /* valeurs par défaut conservées */ }
    setReady(true)
  }, [])
  useEffect(() => { reload() }, [reload])
  const value = useMemo(() => ({ version, reload }), [version, reload])
  return <MetaContext.Provider value={value}>{ready ? children : null}</MetaContext.Provider>
}
