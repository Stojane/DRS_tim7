import { createContext, useCallback, useContext, useEffect, useState } from 'react'
import api, { TOKEN_KEY } from '../api/client'

// Globalno stanje prijave. U bilo kojoj komponenti: const { user, login, logout } = useAuth()
const AuthContext = createContext(null)

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null)
  // Ako nema tokena, nema sta da se ucitava
  const [loading, setLoading] = useState(() => Boolean(localStorage.getItem(TOKEN_KEY)))

  // Ucitaj trenutnog korisnika ako postoji token (GET /api/auth/me)
  const refreshUser = useCallback(async () => {
    try {
      const res = await api.get('/auth/me')
      setUser(res.data)
    } catch {
      localStorage.removeItem(TOKEN_KEY)
      setUser(null)
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    if (localStorage.getItem(TOKEN_KEY)) refreshUser()
  }, [refreshUser])

  // TODO (Feki): pozvati POST /api/auth/login, sacuvati token i korisnika
  async function login(email, password) {
    const res = await api.post('/auth/login', { email, password })
    localStorage.setItem(TOKEN_KEY, res.data.access_token)
    setUser(res.data.user)
    return res.data.user
  }

  // TODO (Feki): POST /api/auth/logout stavlja token na crnu listu
  async function logout() {
    try {
      await api.post('/auth/logout')
    } catch {
      // i ako server ne odgovori, lokalno ga izlogujemo
    }
    localStorage.removeItem(TOKEN_KEY)
    setUser(null)
  }

  return (
    <AuthContext.Provider value={{ user, loading, login, logout, refreshUser }}>
      {children}
    </AuthContext.Provider>
  )
}

export function useAuth() {
  return useContext(AuthContext)
}
