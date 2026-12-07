import { useContext } from 'react'
import { RouterContext, type RouterState } from './routerContext'

export function useAppRouter(): RouterState {
  const context = useContext(RouterContext)

  if (!context) {
    throw new Error('useAppRouter must be used within BrowserRouterProvider')
  }

  return context
}

