import { useEffect, type ReactNode } from 'react'
import type { RouteAccess } from '@/app/routes/types'
import { useAuth } from '@/infra/auth-provider/useAuth'
import { useAppRouter } from './useAppRouter'

export function PrivateRoute({
  access = 'public',
  children,
}: {
  access?: RouteAccess
  children: ReactNode
}) {
  const auth = useAuth()
  const { navigate, path } = useAppRouter()

  const isPublic = access === 'public'
  const isAuthorized = isPublic || auth.isAuthenticated

  useEffect(() => {
    if (!isAuthorized && !auth.loading) {
      navigate('/login', { replace: true, state: { from: path } })
    }
  }, [isAuthorized, auth.loading, navigate, path])

  if (!isAuthorized && !isPublic) {
    return null
  }

  return <>{children}</>
}

