import { createContext } from 'react'

export interface RouterState {
  path: string
  navigationState: unknown
  navigate: (path: string, options?: { replace?: boolean; state?: unknown }) => void
  queueNavigationIntent: (targetPath: string, code: string) => void
  clearNavigationIntent: () => void
}

export const RouterContext = createContext<RouterState | null>(null)

