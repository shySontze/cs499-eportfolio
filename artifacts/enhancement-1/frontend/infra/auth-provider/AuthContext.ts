import { createContext } from 'react'

export interface User {
  id?: string;
  email?: string;
  name?: string;
}

export interface AuthContextValue {
  user: User | null;
  loading: boolean;
  isAuthenticated: boolean;
  login?: (user: User) => void;
  logout?: () => void;
  clearSession?: () => void;
}

export const AuthContext = createContext<AuthContextValue | null>(null)

