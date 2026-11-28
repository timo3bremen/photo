import { Link, useParams } from 'react-router'
import { publicApi } from '../api'
import { formatDateTime, useLoad } from '../util'
import { PublicError } from './PublicAlbumPage'

/** Einzelfoto in einem freigegebenen Album (/s/:token/photos/:id), nur lesend. */
export function PublicPhotoPage() {
  const params = useParams()
  const token = params.token ?? ''
  const id = Number(params.id)
  const { data: album, error } = useLoad(() => publicApi.album(token), [token])

  if (error) return <PublicError message={error} />
  if (!album) return <p className="muted">Lädt …</p>

  const index = album.photos.findIndex((p) => p.id === id)
  const photo = album.photos[index]
  if (!photo) return <PublicError message="Dieses Foto gehört nicht zum freigegebenen Album." />

  const prev = album.photos[index - 1]
  const next = album.photos[index + 1]

  return (
    <>
      <Link to={`/s/${token}`} className="back-link">
        ← {album.name}
      </Link>

      <div className="photo-detail">
        <div>
          {photo.video ? (
            <div className="photo-detail__image">
              <video
                key={photo.id}
                src={publicApi.photoUrl(token, photo.id)}
                poster={publicApi.thumbnailUrl(token, photo.id)}
                controls
                playsInline
                preload="metadata"
              />
            </div>
          ) : (
            <a href={publicApi.photoUrl(token, photo.id)} target="_blank" rel="noreferrer" className="photo-detail__image">
              <img src={publicApi.photoUrl(token, photo.id)} alt={photo.description ?? 'Foto'} />
            </a>
          )}
          <nav className="photo-nav">
            {prev ? (
              <Link to={`/s/${token}/photos/${prev.id}`} className="button button--small">
                ← Vorheriges
              </Link>
            ) : (
              <span />
            )}
            <span className="muted">
              {index + 1} / {album.photos.length}
            </span>
            {next ? (
              <Link to={`/s/${token}/photos/${next.id}`} className="button button--small">
                Nächstes →
              </Link>
            ) : (
              <span />
            )}
          </nav>
        </div>

        <aside className="photo-detail__side">
          {photo.description && (
            <section className="panel">
              <h2>Beschreibung</h2>
              <p className="description">{photo.description}</p>
            </section>
          )}
          {photo.takenAt && (
            <section className="panel">
              <h2>Aufgenommen</h2>
              <p>{formatDateTime(photo.takenAt)}</p>
            </section>
          )}
          <section className="panel">
            <h2>Kommentare</h2>
            {photo.comments.length === 0 ? (
              <p className="muted">Keine Kommentare.</p>
            ) : (
              <ul className="comments">
                {photo.comments.map((c) => (
                  <li key={c.id}>
                    <div className="comments__meta">
                      <strong>{c.author}</strong>
                      <span className="muted">{formatDateTime(c.createdAt)}</span>
                    </div>
                    <p>{c.text}</p>
                  </li>
                ))}
              </ul>
            )}
          </section>
        </aside>
      </div>
    </>
  )
}
