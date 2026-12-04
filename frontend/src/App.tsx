import type { ReactNode } from 'react'
import { BrowserRouter, Link, Navigate, Route, Routes } from 'react-router'
import './App.css'
import { AuthProvider, useAuth } from './auth'
import { BackendStatus } from './BackendStatus'
import { ScrollMemory } from './components/ScrollMemory'
import { AlbumPage } from './pages/AlbumPage'
import { AlbumsPage } from './pages/AlbumsPage'
import { LoginPage } from './pages/LoginPage'
import { PhotoPage } from './pages/PhotoPage'
import { PhotosPage } from './pages/PhotosPage'
import { PublicAlbumPage } from './pages/PublicAlbumPage'
import { PublicPhotoPage } from './pages/PublicPhotoPage'

/** Öffentliche Freigabe-Links: ohne Login, ohne Navigation in den privaten Bereich. */
function PublicLayout({ children }: { children: ReactNode }) {
  return (
    <div className="app">
      <header className="app-header">
        <span className="app-header__title">Fotos</span>
        <span className="muted app-header__badge">Nur ansehen</span>
      </header>
      <main className="app-main">{children}</main>
    </div>
  )
}

/** Privater Bereich: alles hinter dem Login. */
function PrivateShell() {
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
      <ScrollMemory />
      <AuthProvider>
        <Routes>
          <Route
            path="/s/:token"
            element={
              <PublicLayout>
                <PublicAlbumPage />
              </PublicLayout>
            }
          />
          <Route
            path="/s/:token/photos/:id"
            element={
              <PublicLayout>
                <PublicPhotoPage />
              </PublicLayout>
            }
          />
          <Route
            path="/s/:token/places/:placeId"
            element={
              <PublicLayout>
                <PublicAlbumPage />
              </PublicLayout>
            }
          />
          <Route
            path="/s/:token/places/:placeId/photos/:id"
            element={
              <PublicLayout>
                <PublicPhotoPage />
              </PublicLayout>
            }
          />
          <Route path="*" element={<PrivateShell />} />
        </Routes>
      </AuthProvider>
    </BrowserRouter>
  )
}
