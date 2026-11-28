import { useState, type FormEvent } from 'react'
import { Link, useNavigate, useParams, useSearchParams } from 'react-router'
import { ALBUM_TYPE_LABELS, ALBUM_TYPES, api, photoUrl, thumbnailUrl, type Album, type Photo } from '../api'
import { useAuth } from '../auth'
import { formatBytes, formatDateTime, formatDuration, useLoad } from '../util'

export function PhotoPage() {
  const id = Number(useParams().id)
  const [params] = useSearchParams()
  const navigate = useNavigate()
  const photoState = useLoad(() => api.photo(id), [id])
  const albums = useLoad(() => api.albums(), [])

  const albumId = params.get('album')
  const back = albumId
    ? { to: `/albums/${albumId}`, label: albums.data?.find((a) => a.id === Number(albumId))?.name ?? 'Album' }
    : params.get('from') === 'unsorted'
      ? { to: '/photos?unsorted=1', label: 'Unsortiert' }
      : { to: '/photos', label: 'Alle Fotos' }

  const photo = photoState.data
  if (photoState.error) return <p className="error">{photoState.error}</p>
  if (!photo) return <p className="muted">Lädt …</p>

  async function remove() {
    const what = photo?.video ? 'Dieses Video' : 'Dieses Foto'
    if (!window.confirm(`${what} endgültig löschen? Beschreibung und Kommentare gehen ebenfalls verloren.`)) return
    await api.deletePhoto(id)
    navigate(back.to)
  }

  return (
    <>
      <Link to={back.to} className="back-link">
        ← {back.label}
      </Link>

      <div className="photo-detail">
        {photo.video ? (
          <div className="photo-detail__image">
            <video src={photoUrl(photo.id)} poster={thumbnailUrl(photo.id)} controls playsInline preload="metadata" />
          </div>
        ) : (
          <a href={photoUrl(photo.id)} target="_blank" rel="noreferrer" className="photo-detail__image">
            <img src={photoUrl(photo.id)} alt={photo.description ?? photo.originalFilename ?? 'Foto'} />
          </a>
        )}

        <aside className="photo-detail__side">
          <DescriptionEditor photo={photo} onSaved={photoState.setData} />
          <AlbumAssignment photo={photo} albums={albums.data ?? []} onSaved={photoState.setData} />
          <PhotoInfo photo={photo} />
          <Comments photoId={photo.id} />
          <button type="button" className="button button--danger button--small" onClick={remove}>
            {photo.video ? 'Video' : 'Foto'} löschen
          </button>
        </aside>
      </div>
    </>
  )
}

function DescriptionEditor({ photo, onSaved }: { photo: Photo; onSaved: (p: Photo) => void }) {
  const [editing, setEditing] = useState(false)
  const [text, setText] = useState(photo.description ?? '')
  const [error, setError] = useState<string | null>(null)

  async function save(e: FormEvent) {
    e.preventDefault()
    try {
      onSaved(await api.updatePhoto(photo.id, { description: text }))
      setEditing(false)
    } catch (err) {
      setError((err as Error).message)
    }
  }

  if (!editing) {
    return (
      <section className="panel">
        <div className="panel__header">
          <h2>Beschreibung</h2>
          <button type="button" className="link-button" onClick={() => setEditing(true)}>
            {photo.description ? 'Bearbeiten' : 'Hinzufügen'}
          </button>
        </div>
        {photo.description ? <p className="description">{photo.description}</p> : <p className="muted">Keine Beschreibung.</p>}
      </section>
    )
  }

  return (
    <form className="panel form" onSubmit={save}>
      <h2>Beschreibung</h2>
      <textarea value={text} onChange={(e) => setText(e.target.value)} rows={4} autoFocus maxLength={10000} />
      {error && <p className="error">{error}</p>}
      <div className="form__actions">
        <button
          type="button"
          className="button button--small"
          onClick={() => {
            setText(photo.description ?? '')
            setEditing(false)
          }}
        >
          Abbrechen
        </button>
        <button type="submit" className="button button--primary button--small">
          Speichern
        </button>
      </div>
    </form>
  )
}

function AlbumAssignment({ photo, albums, onSaved }: { photo: Photo; albums: Album[]; onSaved: (p: Photo) => void }) {
  const [editing, setEditing] = useState(false)
  const [selected, setSelected] = useState<Set<number>>(new Set())

  function start() {
    setSelected(new Set(photo.albums.map((a) => a.id)))
    setEditing(true)
  }

  function toggle(albumId: number) {
    const next = new Set(selected)
    if (next.has(albumId)) next.delete(albumId)
    else next.add(albumId)
    setSelected(next)
  }

  async function save() {
    onSaved(await api.updatePhoto(photo.id, { albumIds: [...selected] }))
    setEditing(false)
  }

  return (
    <section className="panel">
      <div className="panel__header">
        <h2>Alben</h2>
        {!editing && (
          <button type="button" className="link-button" onClick={start}>
            Zuordnen
          </button>
        )}
      </div>

      {!editing ? (
        photo.albums.length === 0 ? (
          <p className="muted">In keinem Album.</p>
        ) : (
          <ul className="chips">
            {photo.albums.map((a) => (
              <li key={a.id}>
                <Link to={`/albums/${a.id}`} className="chip">
                  {a.name} <span className="muted">· {ALBUM_TYPE_LABELS[a.type].singular}</span>
                </Link>
              </li>
            ))}
          </ul>
        )
      ) : (
        <>
          {albums.length === 0 && <p className="muted">Lege zuerst ein Album an.</p>}
          {ALBUM_TYPES.map((type) => {
            const list = albums.filter((a) => a.type === type)
            if (list.length === 0) return null
            return (
              <fieldset key={type} className="checklist">
                <legend>{ALBUM_TYPE_LABELS[type].plural}</legend>
                {list.map((a) => (
                  <label key={a.id}>
                    <input type="checkbox" checked={selected.has(a.id)} onChange={() => toggle(a.id)} />
                    {a.name}
                  </label>
                ))}
              </fieldset>
            )
          })}
          <div className="form__actions">
            <button type="button" className="button button--small" onClick={() => setEditing(false)}>
              Abbrechen
            </button>
            <button type="button" className="button button--primary button--small" onClick={save}>
              Speichern
            </button>
          </div>
        </>
      )}
    </section>
  )
}

function PhotoInfo({ photo }: { photo: Photo }) {
  const hasGps = photo.latitude !== null && photo.longitude !== null
  return (
    <section className="panel">
      <h2>Details</h2>
      <dl className="details">
        {photo.takenAt && (
          <>
            <dt>Aufgenommen</dt>
            <dd>{formatDateTime(photo.takenAt)}</dd>
          </>
        )}
        {hasGps && (
          <>
            <dt>Ort</dt>
            <dd>
              {photo.placeName && <span className="place-name">{photo.placeName}</span>}
              <a
                href={`https://www.openstreetmap.org/?mlat=${photo.latitude}&mlon=${photo.longitude}#map=15/${photo.latitude}/${photo.longitude}`}
                target="_blank"
                rel="noreferrer"
              >
                Auf Karte zeigen
              </a>
            </dd>
          </>
        )}
        {photo.video && photo.durationSeconds !== null && (
          <>
            <dt>Länge</dt>
            <dd>{formatDuration(photo.durationSeconds)}</dd>
          </>
        )}
        <dt>Größe</dt>
        <dd>
          {photo.width && photo.height ? `${photo.width} × ${photo.height} px · ` : ''}
          {formatBytes(photo.sizeBytes)}
        </dd>
        <dt>Datei</dt>
        <dd className="truncate">
          {photo.video ? (
            <a href={photoUrl(photo.id)} download={photo.originalFilename ?? undefined}>
              {photo.originalFilename ?? 'Herunterladen'}
            </a>
          ) : (
            photo.originalFilename
          )}
        </dd>
        <dt>Hochgeladen</dt>
        <dd>{formatDateTime(photo.uploadedAt)}</dd>
      </dl>
    </section>
  )
}

function Comments({ photoId }: { photoId: number }) {
  const { user } = useAuth()
  const { data: comments, error, reload } = useLoad(() => api.comments(photoId), [photoId])
  const [text, setText] = useState('')
  const [sending, setSending] = useState(false)

  async function submit(e: FormEvent) {
    e.preventDefault()
    if (!text.trim()) return
    setSending(true)
    try {
      await api.addComment(photoId, text)
      setText('')
      reload()
    } finally {
      setSending(false)
    }
  }

  async function remove(id: number) {
    if (!window.confirm('Kommentar löschen?')) return
    await api.deleteComment(id)
    reload()
  }

  return (
    <section className="panel">
      <h2>Kommentare</h2>
      {error && <p className="error">{error}</p>}
      {comments && comments.length === 0 && <p className="muted">Noch keine Kommentare.</p>}
      {comments && comments.length > 0 && (
        <ul className="comments">
          {comments.map((c) => (
            <li key={c.id}>
              <div className="comments__meta">
                <strong>{c.author}</strong>
                <span className="muted">{formatDateTime(c.createdAt)}</span>
                {c.author === user && (
                  <button type="button" className="link-button link-button--danger" onClick={() => remove(c.id)}>
                    Löschen
                  </button>
                )}
              </div>
              <p>{c.text}</p>
            </li>
          ))}
        </ul>
      )}
      <form className="form" onSubmit={submit}>
        <textarea
          value={text}
          onChange={(e) => setText(e.target.value)}
          rows={2}
          placeholder="Kommentar schreiben …"
          maxLength={5000}
        />
        <div className="form__actions">
          <button type="submit" className="button button--primary button--small" disabled={sending || !text.trim()}>
            Senden
          </button>
        </div>
      </form>
    </section>
  )
}
