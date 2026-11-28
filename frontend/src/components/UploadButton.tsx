import { useEffect, useState, type ChangeEvent } from 'react'
import { api, ApiError, MAX_UPLOAD_BYTES, UPLOAD_ACCEPT } from '../api'
import { formatBytes } from '../util'

interface Props {
  albumId?: number
  onUploaded: () => void
}

interface Status {
  index: number
  total: number
  /** Gesendete Bytes über alle Dateien, für den Fortschrittsbalken. */
  loaded: number
  totalBytes: number
  /** Verbindung unterbrochen, wartet bis die Seite wieder sichtbar/online ist. */
  waiting: boolean
}

/** So oft wird eine Datei nach einem Verbindungsabbruch erneut versucht. */
const MAX_ATTEMPTS = 5

/**
 * Lädt Fotos und Videos nacheinander hoch (je eine Anfrage pro Datei) und zeigt den
 * Fortschritt in Bytes. Handy-Browser pausieren Seiten im Hintergrund; deshalb:
 * Bildschirm wach halten (Wake Lock) und abgebrochene Uploads automatisch wiederholen,
 * sobald die Seite wieder offen ist.
 */
export function UploadButton({ albumId, onUploaded }: Props) {
  const [status, setStatus] = useState<Status | null>(null)
  const [errors, setErrors] = useState<string[]>([])
  const uploading = status !== null

  // Warnen, bevor die Seite während des Uploads geschlossen oder neu geladen wird.
  useEffect(() => {
    if (!uploading) return
    const warn = (e: BeforeUnloadEvent) => e.preventDefault()
    window.addEventListener('beforeunload', warn)
    return () => window.removeEventListener('beforeunload', warn)
  }, [uploading])

  async function handleFiles(e: ChangeEvent<HTMLInputElement>) {
    const selected = Array.from(e.target.files ?? [])
    e.target.value = ''
    if (selected.length === 0) return

    const failed: string[] = []
    const files = selected.filter((f) => {
      if (f.size <= MAX_UPLOAD_BYTES) return true
      failed.push(`${f.name}: zu groß (${formatBytes(f.size)}, max. ${formatBytes(MAX_UPLOAD_BYTES)})`)
      return false
    })
    setErrors([])

    const totalBytes = files.reduce((sum, f) => sum + f.size, 0)
    const wakeLock = keepScreenOn()
    let doneBytes = 0
    try {
      for (let i = 0; i < files.length; i++) {
        const file = files[i]
        const base = { index: i, total: files.length, totalBytes, waiting: false }
        setStatus({ ...base, loaded: doneBytes })

        for (let attempt = 1; ; attempt++) {
          try {
            await api.uploadPhoto(file, albumId, (loaded) => setStatus({ ...base, loaded: doneBytes + loaded }))
            break
          } catch (err) {
            const networkError = err instanceof ApiError && err.status === 0
            if (!networkError || attempt >= MAX_ATTEMPTS) {
              failed.push(`${file.name}: ${(err as Error).message}`)
              break
            }
            setStatus({ ...base, loaded: doneBytes, waiting: true })
            await waitUntilActive(attempt * 2000)
            setStatus({ ...base, loaded: doneBytes })
          }
        }
        doneBytes += file.size
      }
    } finally {
      wakeLock.release()
      setStatus(null)
      setErrors(failed)
      if (files.length > 0) onUploaded()
    }
  }

  const percent = status && status.totalBytes > 0 ? Math.min(100, Math.round((status.loaded / status.totalBytes) * 100)) : 0

  return (
    <div className="upload">
      <label className={`button button--primary${uploading ? ' is-disabled' : ''}`}>
        {uploading ? 'Lädt hoch …' : 'Fotos & Videos hochladen'}
        <input type="file" accept={UPLOAD_ACCEPT} multiple hidden disabled={uploading} onChange={handleFiles} />
      </label>

      {status && (
        <div className="upload__status" role="status">
          <div
            className={`progress${status.waiting ? ' progress--paused' : ''}`}
            role="progressbar"
            aria-valuemin={0}
            aria-valuemax={100}
            aria-valuenow={percent}
            aria-label="Upload-Fortschritt"
          >
            <div className="progress__bar" style={{ width: `${percent}%` }} />
          </div>
          <div className="upload__line">
            <span>
              {status.total > 1 ? `Datei ${status.index + 1} von ${status.total}` : '1 Datei'}
            </span>
            <span>
              {formatBytes(status.loaded)} / {formatBytes(status.totalBytes)} · <strong>{percent} %</strong>
            </span>
          </div>
          <p className={status.waiting ? 'upload__hint upload__hint--warn' : 'upload__hint'}>
            {status.waiting
              ? 'Verbindung unterbrochen – geht automatisch weiter, sobald die Seite wieder offen ist.'
              : 'Bitte diese Seite geöffnet lassen, bis alles hochgeladen ist.'}
          </p>
        </div>
      )}

      {errors.length > 0 && (
        <ul className="upload__errors" role="alert">
          {errors.map((e) => (
            <li key={e}>{e}</li>
          ))}
        </ul>
      )}
    </div>
  )
}

/** Wartet, bis die Seite sichtbar und online ist, danach noch delayMs. */
function waitUntilActive(delayMs: number): Promise<void> {
  return new Promise((resolve) => {
    const check = () => {
      if (document.visibilityState !== 'visible' || !navigator.onLine) return
      document.removeEventListener('visibilitychange', check)
      window.removeEventListener('online', check)
      setTimeout(resolve, delayMs)
    }
    document.addEventListener('visibilitychange', check)
    window.addEventListener('online', check)
    check()
  })
}

/**
 * Verhindert, dass sich das Handy-Display während des Uploads abschaltet (sonst pausiert
 * der Browser die Seite). Der Browser gibt die Sperre frei, wenn die Seite verdeckt wird;
 * sie wird deshalb beim Zurückkehren neu angefordert. Ohne Wake-Lock-Unterstützung: no-op.
 */
function keepScreenOn(): { release: () => void } {
  if (!('wakeLock' in navigator)) return { release: () => {} }
  let sentinel: WakeLockSentinel | null = null
  let released = false

  const acquire = async () => {
    if (released || document.visibilityState !== 'visible') return
    try {
      sentinel = await navigator.wakeLock.request('screen')
      if (released) void sentinel.release()
    } catch {
      // z. B. Energiesparmodus – dann eben ohne
    }
  }
  const onVisible = () => void acquire()
  document.addEventListener('visibilitychange', onVisible)
  void acquire()

  return {
    release: () => {
      released = true
      document.removeEventListener('visibilitychange', onVisible)
      void sentinel?.release()
    },
  }
}
