import { useState } from 'react'
import { Link, useNavigate } from 'react-router'
import { ALBUM_TYPE_LABELS, ALBUM_TYPES, api, type AlbumType } from '../api'
import { AlbumCard } from '../components/AlbumCard'
import { AlbumForm } from '../components/AlbumForm'
import { Modal } from '../components/Modal'
import { useLoad } from '../util'

export function AlbumsPage() {
  const navigate = useNavigate()
  const { data: albums, error } = useLoad(() => api.albums(), [])
  const [creating, setCreating] = useState<AlbumType | null>(null)

  if (error) return <p className="error">{error}</p>
  if (!albums) return <p className="muted">Lädt …</p>

  const folders = albums.filter((a) => a.type === 'FOLDER')

  return (
    <>
      <div className="page-header">
        <h1>Alben</h1>
        <button type="button" className="button button--primary" onClick={() => setCreating('TRIP')}>
          Neues Album
        </button>
      </div>

      <nav className="quick-links">
        <Link to="/photos" className="button">
          Alle Fotos
        </Link>
        <Link to="/photos?unsorted=1" className="button">
          Unsortiert
        </Link>
      </nav>

      {ALBUM_TYPES.map((type) => {
        // Ordner: nur oberste Ebene, Unterordner erscheinen im jeweiligen Ordner.
        const list = albums.filter((a) => a.type === type && (type !== 'FOLDER' || a.parentId === null))
        return (
          <section key={type} className="section">
            <div className="section__header">
              <h2>{ALBUM_TYPE_LABELS[type].plural}</h2>
              <button type="button" className="button button--small" onClick={() => setCreating(type)}>
                + {ALBUM_TYPE_LABELS[type].singular}
              </button>
            </div>
            {list.length === 0 ? (
              <p className="muted">Noch keine {ALBUM_TYPE_LABELS[type].plural}.</p>
            ) : (
              <div className="album-grid">
                {list.map((a) => (
                  <AlbumCard key={a.id} album={a} />
                ))}
              </div>
            )}
          </section>
        )
      })}

      {creating && (
        <Modal title="Neues Album" onClose={() => setCreating(null)}>
          <AlbumForm
            defaultType={creating}
            folders={folders}
            onCancel={() => setCreating(null)}
            onSubmit={async (input) => {
              const album = await api.createAlbum(input)
              navigate(`/albums/${album.id}`)
            }}
          />
        </Modal>
      )}
    </>
  )
}
