import { BrowserRouter, Route, Routes } from 'react-router-dom'
import Navbar from './components/Navbar'
import Page from './components/Page'
import ProtectedRoute from './components/ProtectedRoute'
import Toast from './components/Toast'
import { ROLES } from './constants'
import { AuthProvider } from './context/AuthContext'
import AdminAuthorRequests from './pages/AdminAuthorRequests'
import AdminUsers from './pages/AdminUsers'
import Favorites from './pages/Favorites'
import Home from './pages/Home'
import LocationDetail from './pages/LocationDetail'
import LocationForm from './pages/LocationForm'
import Locations from './pages/Locations'
import Login from './pages/Login'
import Profile from './pages/Profile'
import Register from './pages/Register'

export default function App() {
  return (
    <AuthProvider>
      <BrowserRouter>
        <Navbar />
        <Toast />
        <Routes>
          <Route path="/" element={<Home />} />
          <Route path="/login" element={<Login />} />
          <Route path="/register" element={<Register />} />

          <Route path="/profile" element={<ProtectedRoute><Profile /></ProtectedRoute>} />
          <Route path="/favorites" element={<ProtectedRoute><Favorites /></ProtectedRoute>} />

          <Route path="/locations" element={<ProtectedRoute><Locations /></ProtectedRoute>} />
          <Route path="/locations/new" element={<ProtectedRoute roles={[ROLES.AUTHOR]}><LocationForm /></ProtectedRoute>} />
          <Route path="/locations/:id" element={<ProtectedRoute><LocationDetail /></ProtectedRoute>} />
          <Route path="/locations/:id/edit" element={<ProtectedRoute roles={[ROLES.AUTHOR]}><LocationForm /></ProtectedRoute>} />

          <Route path="/admin/users" element={<ProtectedRoute roles={[ROLES.ADMIN]}><AdminUsers /></ProtectedRoute>} />
          <Route path="/admin/author-requests" element={<ProtectedRoute roles={[ROLES.ADMIN]}><AdminAuthorRequests /></ProtectedRoute>} />

          <Route path="*" element={<Page title="Stranica ne postoji" back={{ to: '/', text: 'Nazad na početnu' }} />} />
        </Routes>
      </BrowserRouter>
    </AuthProvider>
  )
}
