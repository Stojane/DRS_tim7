import axios from 'axios'

// Jedan axios klijent za ceo frontend. Svaki zahtev automatski dobija JWT iz localStorage-a.
export const API_URL = import.meta.env.VITE_API_URL || 'http://localhost:5000'

export const TOKEN_KEY = 'drs_token'

const api = axios.create({ baseURL: `${API_URL}/api` })

api.interceptors.request.use((config) => {
  const token = localStorage.getItem(TOKEN_KEY)
  if (token) config.headers.Authorization = `Bearer ${token}`
  return config
})

// Ako server kaze 401 (token istekao ili je na crnoj listi), izloguj korisnika.
// Izuzetak je sama prijava: tamo 401 znaci "pogresna lozinka" i poruku prikazuje forma.
const NO_REDIRECT_URLS = ['/auth/login', '/auth/register']

api.interceptors.response.use(
  (res) => res,
  (err) => {
    const isAuthForm = NO_REDIRECT_URLS.includes(err.config?.url)
    if (err.response?.status === 401 && !isAuthForm && localStorage.getItem(TOKEN_KEY)) {
      localStorage.removeItem(TOKEN_KEY)
      window.location.href = '/login'
    }
    return Promise.reject(err)
  },
)

// Poruka greske sa servera (nas format je {"message": "..."})
export function errorMessage(err) {
  return err.response?.data?.message || err.response?.data?.msg || 'Došlo je do greške.'
}

export default api
