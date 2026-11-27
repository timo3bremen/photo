import { createContext, useContext, useEffect, useState, type ReactNode } from 'react'
import { clearSession, login as apiLogin, setUnauthorizedHandler, storedUser } from './api'

interface AuthState {
  user: string | null
  login: (username: string, password: string) => Promise<void>
  logout: () => void
}

const AuthContext = createContext<AuthState | null>(null)

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<string | null>(storedUser)

  useEffect(() => {
    setUnauthorizedHandler(() => setUser(null))
  }, [])

  const value: AuthState = {
    user,
    login: async (username, password) => {
      setUser(await apiLogin(username, password))
    },
    logout: () => {
      clearSession()
      setUser(null)
    },
  }

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}

// eslint-disable-next-line react-refresh/only-export-components
export function useAuth(): AuthState {
  const ctx = useContext(AuthContext)
  if (!ctx) {
    throw new Error('useAuth außerhalb von AuthProvider')
  }
  return ctx
}
