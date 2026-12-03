import { Navigate, Outlet, useLocation } from 'react-router'
import { useAuth } from '../../context/auth-context'
import type { Role } from '../../types'
import { homePath, postLoginPath } from '../../utils/routes'
import { PageLoader } from '../ui'

/** Only logged-in users (optionally with a given role) can see the nested routes. */
export function ProtectedRoute({ role }: { role?: Role }) {
  const { user, isLoading } = useAuth()
  const location = useLocation()

  if (isLoading) return <PageLoader />
  if (!user) return <Navigate to="/login" replace state={{ from: location.pathname + location.search }} />
  if (role && user.role !== role) return <Navigate to={homePath(user.role)} replace />
  return <Outlet />
}

/**
 * Login/register pages. Once a user is logged in they are redirected from here,
 * back to the page that required login if there was one. This is the single place
 * that decides the post-login destination.
 */
export function GuestRoute() {
  const { user, isLoading } = useAuth()
  const from = (useLocation().state as { from?: string } | null)?.from
  if (isLoading) return <PageLoader />
  return user ? <Navigate to={postLoginPath(user.role, from)} replace /> : <Outlet />
}

export function HomeRedirect() {
  const { user, isLoading } = useAuth()
  if (isLoading) return <PageLoader />
  return <Navigate to={user ? homePath(user.role) : '/services'} replace />
}
