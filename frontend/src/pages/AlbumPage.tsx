import { useMemo, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router'
import { ALBUM_TYPE_LABELS, api, thumbnailUrl } from '../api'
import { AlbumCard } from '../components/AlbumCard'
import { AlbumForm } from '../components/AlbumForm'
import { Modal } from '../components/Modal'
import { PhotoGrid } from '../components/PhotoGrid'
import { GridToolbar } from '../components/GridToolbar'
import { RESTORE_SCROLL } from '../scroll'
import { ShareDialog } from '../components/ShareDialog'
import { UploadButton } from '../components/UploadButton'
import { sortByDate, useSortOrder } from '../sorting'
import { formatDateRange, useLoad } from '../util'

export function AlbumPage() {
  const id = Number(useParams().id)
  const navigate = useNavigate()
  const albumState = useLoad(() => api.album(id), [id])
  const photoState = useLoad(() => api.albumPhotos(id), [id])
  const allAlbums = useLoad(() => api.albums(), [id])
  const [editing, setEditing] = useState(false)
  const [sharing, setSharing] = useState(false)
  const [order, setOrder] = useSortOrder()
  const photos = useMemo(() => (photoState.data ? sortByDate(photoState.data, order) : null), [photoState.data, order])

  const album = albumState.data
  const error = albumState.error ?? photoState.error
  if (error) return <p className="error">{error}</p>
  if (!album) return <p className="muted">Lädt …</p>

  const folders = (allAlbums.data ?? []).filter((a) => a.type === 'FOLDER')
  const subfolders = folders.filter((a) => a.parentId === album.id)
  const parent = folders.find((a) => a.id === album.parentId)
  const dates = formatDateRange(album.startDate, album.endDate)

  function reloadAll() {
    albumState.reload()
    photoState.reload()
    allAlbums.reload()
  }

  async function remove() {
    if (!album) return
    const ok = window.confirm(
      `„${album.name}“ löschen?\n\nDie Fotos bleiben erhalten und sind danach unter „Unsortiert“ zu finden, falls sie in keinem anderen Album liegen.`,
    )
    if (!ok) return
    await api.deleteAlbum(album.id)
    navigate(parent ? `/albums/${parent.id}` : '/', { state: RESTORE_SCROLL })
  }

  return (
    <>
      <Link to={parent ? `/albums/${parent.id}` : '/'} state={RESTORE_SCROLL} className="back-link">
        ← {parent ? parent.name : 'Alben'}
      </Link>

      <div className="page-header">
        <div>
          <p className="eyebrow">{ALBUM_TYPE_LABELS[album.type].singular}</p>
          <h1>{album.name}</h1>
          {dates && <p className="muted">{dates}</p>}
        </div>
        <div className="page-header__actions">
          <button type="button" className="button" onClick={() => setSharing(true)}>
            {album.shareToken ? 'Geteilt 🔗' : 'Teilen'}
          </button>
          <button type="button" className="button" onClick={() => setEditing(true)}>
            Bearbeiten
          </button>
          <button type="button" className="button button--danger" onClick={remove}>
            Löschen
          </button>
          <UploadButton albumId={album.id} onUploaded={reloadAll} />
        </div>
      </div>

      {album.description && <p className="description">{album.description}</p>}

      {subfolders.length > 0 && (
        <section className="section">
          <h2>Unterordner</h2>
          <div className="album-grid">
            {subfolders.map((a) => (
              <AlbumCard key={a.id} album={a} />
            ))}
          </div>
        </section>
      )}

      <section className="section">
        {photos === null ? (
          <p className="muted">Lädt …</p>
        ) : photos.length === 0 ? (
          <p className="muted">Noch keine Fotos in diesem Album.</p>
        ) : (
          <>
            <GridToolbar photos={photos} order={order} onChange={setOrder} />
            <PhotoGrid
              photos={photos}
              thumbUrl={thumbnailUrl}
              linkTo={(photoId) => `/photos/${photoId}?album=${album.id}`}
              actions={{ onChanged: reloadAll }}
            />
          </>
        )}
      </section>

      {sharing && <ShareDialog album={album} onChange={albumState.setData} onClose={() => setSharing(false)} />}

      {editing && (
        <Modal title="Album bearbeiten" onClose={() => setEditing(false)}>
          <AlbumForm
            initial={album}
            folders={folders}
            onCancel={() => setEditing(false)}
            onSubmit={async (input) => {
              albumState.setData(await api.updateAlbum(album.id, input))
              allAlbums.reload()
              setEditing(false)
            }}
          />
        </Modal>
      )}
    </>
  )
}
