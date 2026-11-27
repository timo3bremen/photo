import { BrowserRouter, Link, Navigate, Route, Routes } from 'react-router'
import './App.css'
import { AuthProvider, useAuth } from './auth'
import { BackendStatus } from './BackendStatus'
import { AlbumPage } from './pages/AlbumPage'
import { AlbumsPage } from './pages/AlbumsPage'
import { LoginPage } from './pages/LoginPage'
import { PhotoPage } from './pages/PhotoPage'
import { PhotosPage } from './pages/PhotosPage'

function Shell() {
  const { user, logout } = useAuth()

  if (!user) {
    return (
      <div className="app">
        <main className="app-main app-main--center">
          <LoginPage />
        </main>
        <footer className="app-footer">
          <BackendStatus />
        </footer>
      </div>
    )
  }

  return (
    <div className="app">
      <header className="app-header">
        <Link to="/" className="app-header__title">
          Fotos
        </Link>
        <div className="app-header__user">
          <span className="muted">{user}</span>
          <button type="button" className="link-button" onClick={logout}>
            Abmelden
          </button>
        </div>
      </header>

      <main className="app-main">
        <Routes>
          <Route path="/" element={<AlbumsPage />} />
          <Route path="/albums/:id" element={<AlbumPage />} />
          <Route path="/photos" element={<PhotosPage />} />
          <Route path="/photos/:id" element={<PhotoPage />} />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </main>

      <footer className="app-footer">
        <BackendStatus />
      </footer>
    </div>
  )
}

export default function App() {
  return (
    <BrowserRouter>
      <AuthProvider>
        <Shell />
      </AuthProvider>
    </BrowserRouter>
  )
}
