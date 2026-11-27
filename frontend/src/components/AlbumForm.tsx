import { useState, type FormEvent } from 'react'
import { ALBUM_TYPE_LABELS, ALBUM_TYPES, type Album, type AlbumInput, type AlbumType } from '../api'

interface Props {
  initial?: Album
  defaultType?: AlbumType
  defaultParentId?: number | null
  /** Ordner, die als übergeordneter Ordner gewählt werden können. */
  folders: Album[]
  onSubmit: (input: AlbumInput) => Promise<void>
  onCancel: () => void
}

export function AlbumForm({ initial, defaultType = 'TRIP', defaultParentId = null, folders, onSubmit, onCancel }: Props) {
  const [name, setName] = useState(initial?.name ?? '')
  const [type, setType] = useState<AlbumType>(initial?.type ?? defaultType)
  const [description, setDescription] = useState(initial?.description ?? '')
  const [startDate, setStartDate] = useState(initial?.startDate ?? '')
  const [endDate, setEndDate] = useState(initial?.endDate ?? '')
  const [parentId, setParentId] = useState<number | null>(initial?.parentId ?? defaultParentId)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const parentOptions = folders.filter((f) => f.id !== initial?.id)

  async function submit(e: FormEvent) {
    e.preventDefault()
    setSaving(true)
    setError(null)
    try {
      await onSubmit({
        name,
        type,
        description: description || null,
        startDate: type === 'TRIP' && startDate ? startDate : null,
        endDate: type === 'TRIP' && endDate ? endDate : null,
        parentId: type === 'FOLDER' ? parentId : null,
      })
    } catch (err) {
      setError((err as Error).message)
      setSaving(false)
    }
  }

  return (
    <form className="form" onSubmit={submit}>
      <label className="field">
        <span>Name</span>
        <input value={name} onChange={(e) => setName(e.target.value)} required maxLength={200} autoFocus />
      </label>

      <fieldset className="field">
        <legend>Art</legend>
        <div className="segmented">
          {ALBUM_TYPES.map((t) => (
            <label key={t} className={type === t ? 'is-active' : ''}>
              <input type="radio" name="type" value={t} checked={type === t} onChange={() => setType(t)} />
              {ALBUM_TYPE_LABELS[t].singular}
            </label>
          ))}
        </div>
      </fieldset>

      {type === 'TRIP' && (
        <div className="field-row">
          <label className="field">
            <span>Von</span>
            <input type="date" value={startDate} onChange={(e) => setStartDate(e.target.value)} />
          </label>
          <label className="field">
            <span>Bis</span>
            <input type="date" value={endDate} min={startDate || undefined} onChange={(e) => setEndDate(e.target.value)} />
          </label>
        </div>
      )}

      {type === 'FOLDER' && parentOptions.length > 0 && (
        <label className="field">
          <span>Liegt in Ordner</span>
          <select value={parentId ?? ''} onChange={(e) => setParentId(e.target.value ? Number(e.target.value) : null)}>
            <option value="">– oberste Ebene –</option>
            {parentOptions.map((f) => (
              <option key={f.id} value={f.id}>
                {f.name}
              </option>
            ))}
          </select>
        </label>
      )}

      <label className="field">
        <span>Beschreibung</span>
        <textarea value={description} onChange={(e) => setDescription(e.target.value)} rows={3} />
      </label>

      {error && (
        <p className="error" role="alert">
          {error}
        </p>
      )}

      <div className="form__actions">
        <button type="button" className="button" onClick={onCancel}>
          Abbrechen
        </button>
        <button type="submit" className="button button--primary" disabled={saving}>
          {saving ? 'Speichern …' : 'Speichern'}
        </button>
      </div>
    </form>
  )
}
