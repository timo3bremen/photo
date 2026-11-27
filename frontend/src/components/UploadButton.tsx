import { useState, type ChangeEvent } from 'react'
import { api } from '../api'

interface Props {
  albumId?: number
  onUploaded: () => void
}

/** Lädt mehrere Fotos nacheinander hoch (je eine Anfrage pro Datei). */
export function UploadButton({ albumId, onUploaded }: Props) {
  const [progress, setProgress] = useState<{ done: number; total: number } | null>(null)
  const [errors, setErrors] = useState<string[]>([])

  async function handleFiles(e: ChangeEvent<HTMLInputElement>) {
    const files = Array.from(e.target.files ?? [])
    e.target.value = ''
    if (files.length === 0) return

    setErrors([])
    const failed: string[] = []
    for (let i = 0; i < files.length; i++) {
      setProgress({ done: i, total: files.length })
      try {
        await api.uploadPhoto(files[i], albumId)
      } catch (err) {
        failed.push(`${files[i].name}: ${(err as Error).message}`)
      }
    }
    setProgress(null)
    setErrors(failed)
    onUploaded()
  }

  return (
    <div className="upload">
      <label className={`button button--primary${progress ? ' is-disabled' : ''}`}>
        {progress ? `Lade hoch … ${progress.done + 1}/${progress.total}` : 'Fotos hochladen'}
        <input
          type="file"
          accept="image/jpeg,image/png,image/webp,image/gif"
          multiple
          hidden
          disabled={progress !== null}
          onChange={handleFiles}
        />
      </label>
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
