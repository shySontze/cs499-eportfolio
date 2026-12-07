import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { createNotificationIntentState } from '@/infra/notifications'
import { RouterContext, type RouterState } from './routerContext'

function readLocation() {
  return {
    path: typeof window !== 'undefined' ? window.location.pathname : '/',
    navigationState: typeof window !== 'undefined' ? (window.history.state as { __appState?: unknown } | null)?.__appState ?? null : null,
  }
}

export function BrowserRouterProvider({ children }: { children: ReactNode }) {
  const [location, setLocation] = useState(() => readLocation())
  const pendingIntentRef = useRef<{ targetPath: string; code: string } | null>(null)

  useEffect(() => {
    const handlePopState = () => setLocation(readLocation())
    window.addEventListener('popstate', handlePopState)
    return () => window.removeEventListener('popstate', handlePopState)
  }, [])

  const value = useMemo<RouterState>(
    () => ({
      path: location.path,
      navigationState: location.navigationState,
      navigate: (path, options) => {
        if (typeof window === 'undefined') return
        const historyMethod = options?.replace ? 'replaceState' : 'pushState'
        const pendingIntent = pendingIntentRef.current
        const queuedState = pendingIntent?.targetPath === path
          ? createNotificationIntentState(pendingIntent.code)
          : null

        if (queuedState) pendingIntentRef.current = null
        window.history[historyMethod]({ __appState: queuedState ?? options?.state ?? null }, '', path)
        setLocation(readLocation())
      },
      queueNavigationIntent: (targetPath, code) => {
        pendingIntentRef.current = { targetPath, code }
      },
      clearNavigationIntent: () => {
        pendingIntentRef.current = null
      },
    }),
    [location.navigationState, location.path],
  )

  return <RouterContext.Provider value={value}>{children}</RouterContext.Provider>
}

