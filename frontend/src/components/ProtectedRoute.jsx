import { Navigate } from 'react-router-dom'
import { useAuth } from '../context/AuthContext'

// <ProtectedRoute>...</ProtectedRoute>                  -> bilo koji prijavljen korisnik
// <ProtectedRoute roles={['ADMIN']}>...</ProtectedRoute> -> samo navedene uloge
export default function ProtectedRoute({ roles, children }) {
  const { user, loading } = useAuth()
  if (loading) return <div className="wrap loading">Učitavanje...</div>
  if (!user) return <Navigate to="/login" replace />
  if (roles && !roles.includes(user.role)) return <Navigate to="/" replace />
  return children
}
