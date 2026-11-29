import { useEffect, useMemo, useState, type FormEvent } from 'react'
import { Link, useNavigate, useParams, useSearchParams } from 'react-router'
import { ALBUM_TYPE_LABELS, ALBUM_TYPES, api, photoUrl, thumbnailUrl, type Album, type Photo } from '../api'
import { useAuth } from '../auth'
import { PhotoStage } from '../components/PhotoStage'
import { RESTORE_SCROLL, rememberFocus } from '../scroll'
import { sortByDate, useSortOrder } from '../sorting'
import { formatBytes, formatDateTime, formatDuration, placeholderStyle, useLoad } from '../util'

export function PhotoPage() {
  const id = Number(useParams().id)
  const [params] = useSearchParams()
  const navigate = useNavigate()
  const [order] = useSortOrder()
  const photoState = useLoad(() => api.photo(id), [id])
  const albums = useLoad(() => api.albums(), [])

  // Die Liste, aus der man kam: für Vor/Zurück in derselben Reihenfolge wie dort.
  const albumId = params.get('album')
  const from = albumId ? `album=${albumId}` : params.get('from') === 'unsorted' ? 'from=unsorted' : 'from=all'
  const listState = useLoad(
    () => (albumId ? api.albumPhotos(Number(albumId)) : api.photos(from === 'from=unsorted')),
    [from],
  )
  const back = albumId
    ? { to: `/albums/${albumId}`, label: albums.data?.find((a) => a.id === Number(albumId))?.name ?? 'Album' }
    : from === 'from=unsorted'
      ? { to: '/photos?unsorted=1', label: 'Unsortiert' }
      : { to: '/photos', label: 'Alle Fotos' }

  const list = useMemo(() => (listState.data ? sortByDate(listState.data, order) : null), [listState.data, order])
  const index = list ? list.findIndex((p) => p.id === id) : -1
  const prev = index > 0 ? list![index - 1] : null
  const next = index >= 0 && index < list!.length - 1 ? list![index + 1] : null
  const linkTo = (p: Photo | null) => (p ? `/photos/${p.id}?${from}` : null)

  // Beim Blättern sofort den Eintrag aus der Liste zeigen, bis das Foto selbst geladen ist.
  const photo = photoState.data?.id === id ? photoState.data : (list?.[index] ?? null)

  // Zurück in der Liste soll das zuletzt angesehene Foto sichtbar sein.
  useEffect(() => rememberFocus(back.to, id), [back.to, id])

  // Nächstes Foto schon laden, dann geht das Blättern ohne Wartezeit.
  useEffect(() => {
    if (next && !next.video) new Image().src = photoUrl(next.id)
  }, [next])

  if (!photo) return photoState.error ? <p className="error">{photoState.error}</p> : <p className="muted">Lädt …</p>

  function saved(p: Photo) {
    photoState.setData(p)
    listState.setData((current) => current?.map((x) => (x.id === p.id ? p : x)) ?? null)
  }

  async function remove() {
    const what = photo?.video ? 'Dieses Video' : 'Dieses Foto'
    if (!window.confirm(`${what} endgültig löschen? Beschreibung und Kommentare gehen ebenfalls verloren.`)) return
    await api.deletePhoto(id)
    navigate(back.to, { state: RESTORE_SCROLL })
  }

  return (
    <>
      <Link to={back.to} state={RESTORE_SCROLL} className="back-link">
        ← {back.label}
      </Link>

      <div className="photo-detail">
        <PhotoStage
          prevTo={linkTo(prev)}
          nextTo={linkTo(next)}
          index={index >= 0 ? index : null}
          total={list?.length ?? 0}
          swipe={!photo.video}
        >
          {photo.video ? (
            <div className="photo-detail__image">
              <video
                key={photo.id}
                src={photoUrl(photo.id)}
                poster={thumbnailUrl(photo.id)}
                controls
                playsInline
                preload="metadata"
              />
            </div>
          ) : (
            <a href={photoUrl(photo.id)} target="_blank" rel="noreferrer" className="photo-detail__image">
              <img
                key={photo.id}
                src={photoUrl(photo.id)}
                alt={photo.description ?? photo.originalFilename ?? 'Foto'}
                style={placeholderStyle(thumbnailUrl(photo.id), photo)}
              />
            </a>
          )}
        </PhotoStage>

        <aside className="photo-detail__side" key={photo.id}>
          <DescriptionEditor photo={photo} onSaved={saved} />
          <AlbumAssignment photo={photo} albums={albums.data ?? []} onSaved={saved} />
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
