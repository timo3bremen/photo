import { Link } from 'react-router'
import { ALBUM_TYPE_LABELS, publicApi } from '../api'
import { AlbumCard } from '../components/AlbumCard'
import { PhotoGrid } from '../components/PhotoGrid'
import { RESTORE_SCROLL } from '../scroll'
import { useSharedAlbum } from '../sharedAlbum'
import { formatDateRange } from '../util'

/** Öffentliche Nur-Lese-Ansicht eines freigegebenen Albums (/s/:token) oder eines seiner Orte. */
export function PublicAlbumPage() {
  const { token, placeId, shared, album, base, error } = useSharedAlbum()

  if (error) return <PublicError message={error} />
  if (!album || !shared) return <p className="muted">Lädt …</p>

  const dates = formatDateRange(album.startDate, album.endDate)
  const photos = album.photos.map((p) => ({ ...p, commentCount: p.comments.length }))

  return (
    <>
      {placeId !== null && (
        <Link to={`/s/${token}`} state={RESTORE_SCROLL} className="back-link">
          ← {shared.name}
        </Link>
      )}

      <div className="page-header">
        <div>
          <p className="eyebrow">{ALBUM_TYPE_LABELS[album.type].singular}</p>
          <h1>{album.name}</h1>
          {dates && <p className="muted">{dates}</p>}
        </div>
        <p className="muted">
          {album.photos.length} {album.photos.length === 1 ? 'Foto' : 'Fotos'}
        </p>
      </div>

      {album.description && <p className="description">{album.description}</p>}

      {album.places.length > 0 && (
        <section className="section">
          <h2>Orte</h2>
          <div className="album-grid">
            {album.places.map((p) => (
              <AlbumCard
                key={p.id}
                album={{ ...p, type: 'PLACE' }}
                to={`/s/${token}/places/${p.id}`}
                coverUrl={(id) => publicApi.thumbnailUrl(token, id)}
              />
            ))}
          </div>
        </section>
      )}

      <section className="section">
        {photos.length === 0 ? (
          album.places.length > 0 ? null : 
<p className="muted">Dieses Album ist noch leer.</p>
        ) : (
          <PhotoGrid
            photos={photos}
            thumbUrl={(id) => publicApi.thumbnailUrl(token, id)}
            linkTo={(id) => `${base}/photos/${id}`}
          />
        )}
      </section>
    </>
  )
}

export function PublicError({ message }: { message: string }) {
  return (
    <div className="public-error">
      <h1>Album nicht verfügbar</h1>
      <p className="muted">{message}</p>
    </div>
  )
}
