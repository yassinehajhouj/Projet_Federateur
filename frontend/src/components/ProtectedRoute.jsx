import { Navigate, Outlet, useLocation } from 'react-router-dom'
import { homeFor, useAuth } from '../context/AuthContext'
import { PageLoader } from './ui'

/** Protège un groupe de routes : authentification, rôles autorisés, onboarding obligatoire pour les apprenants. */
export default function ProtectedRoute({ roles }) {
  const { user, loading } = useAuth()
  const location = useLocation()
  if (loading) return <PageLoader />
  if (!user) return <Navigate to="/login" state={{ from: location }} replace />
  if (roles && !roles.includes(user.role)) return <Navigate to={homeFor(user)} replace />
  if (user.role === 'USER' && !user.onboarding_completed && location.pathname !== '/onboarding') return <Navigate to="/onboarding" replace />
  return <Outlet />
}
