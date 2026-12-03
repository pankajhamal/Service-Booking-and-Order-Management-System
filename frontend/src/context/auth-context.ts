import { createContext, useContext } from 'react'
import type { RegisterInput } from '../api/auth'
import type { User } from '../types'

export interface AuthContextValue {
  user: User | null
  isLoading: boolean // true while checking a stored token on page load
  isAdmin: boolean
  login: (email: string, password: string) => Promise<User>
  register: (data: RegisterInput) => Promise<User>
  logout: () => void
}

export const AuthContext = createContext<AuthContextValue | null>(null)

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext)
  if (!ctx) throw new Error('useAuth must be used inside <AuthProvider>')
  return ctx
}
