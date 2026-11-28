import { useState, type FormEvent } from 'react'
import { api } from '../api'
import { Modal } from './Modal'

interface Props {
  photoId: number
  description: string | null
  onClose: () => void
  onSaved: () => void
}

/** Beschreibung direkt aus dem Raster heraus bearbeiten (Kontextmenü). */
export function DescriptionDialog({ photoId, description, onClose, onSaved }: Props) {
  const [text, setText] = useState(description ?? '')
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState<string | null>(null)

  async function save(e: FormEvent) {
    e.preventDefault()
    setSaving(true)
    try {
      await api.updatePhoto(photoId, { description: text })
      onSaved()
      onClose()
    } catch (err) {
      setError((err as Error).message)
      setSaving(false)
    }
  }

  return (
    <Modal title={description ? 'Beschreibung bearbeiten' : 'Beschreibung hinzufügen'} onClose={onClose}>
      <form className="form" onSubmit={save}>
        <textarea value={text} onChange={(e) => setText(e.target.value)} rows={5} autoFocus maxLength={10000} />
        {error && <p className="error">{error}</p>}
        <div className="form__actions">
          <button type="button" className="button button--small" onClick={onClose}>
            Abbrechen
          </button>
          <button type="submit" className="button button--primary button--small" disabled={saving}>
            Speichern
          </button>
        </div>
      </form>
    </Modal>
  )
}
