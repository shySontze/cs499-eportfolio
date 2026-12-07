import { useState, useMemo, type ReactNode } from 'react'
import { AuthContext, type AuthContextValue, type User } from './AuthContext'

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null)
  const [loading] = useState(false)

  const value = useMemo<AuthContextValue>(
    () => ({
      user,
      loading,
      isAuthenticated: Boolean(user),
      login: (newUser: User) => setUser(newUser),
      logout: () => setUser(null),
      clearSession: () => setUser(null),
    }),
    [user, loading],
  )

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}

