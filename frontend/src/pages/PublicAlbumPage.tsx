import { useParams } from 'react-router'
import { ALBUM_TYPE_LABELS, publicApi } from '../api'
import { PhotoGrid } from '../components/PhotoGrid'
import { formatDateRange, useLoad } from '../util'

/** Öffentliche Nur-Lese-Ansicht eines freigegebenen Albums (/s/:token). */
export function PublicAlbumPage() {
  const token = useParams().token ?? ''
  const { data: album, error } = useLoad(() => publicApi.album(token), [token])

  if (error) return <PublicError message={error} />
  if (!album) return <p className="muted">Lädt …</p>

  const dates = formatDateRange(album.startDate, album.endDate)
  const photos = album.photos.map((p) => ({ ...p, commentCount: p.comments.length }))

  return (
    <>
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

      <section className="section">
        {photos.length === 0 ? (
          <p className="muted">Dieses Album ist noch leer.</p>
        ) : (
          <PhotoGrid
            photos={photos}
            thumbUrl={(id) => publicApi.thumbnailUrl(token, id)}
            linkTo={(id) => `/s/${token}/photos/${id}`}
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
