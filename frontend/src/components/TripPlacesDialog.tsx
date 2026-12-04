import { useState } from 'react'
import { api, type Album } from '../api'
import { Modal } from './Modal'

interface Props {
  trip: Album
  /** Alle Orte, aus denen gewählt werden kann. */
  places: Album[]
  onSaved: (trip: Album) => void
  onClose: () => void
}

/** Orte einem Urlaub zuordnen. Sie erscheinen dann im Urlaub und werden mit ihm geteilt. */
export function TripPlacesDialog({ trip, places, onSaved, onClose }: Props) {
  const [selected, setSelected] = useState(() => new Set(trip.placeIds))
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState<string | null>(null)

  function toggle(id: number) {
    setSelected((prev) => {
      const next = new Set(prev)
      if (next.has(id)) next.delete(id)
      else next.add(id)
      return next
    })
  }

  async function save() {
    setSaving(true)
    setError(null)
    try {
      onSaved(await api.setTripPlaces(trip.id, [...selected]))
    } catch (err) {
      setError((err as Error).message)
      setSaving(false)
    }
  }

  return (
    <Modal title={`Orte in „${trip.name}“`} onClose={onClose}>
      <div className="form">
        {places.length === 0 ? (
          <p className="muted">Es gibt noch keine Orte. Lege zuerst unter „Orte“ einen an.</p>
        ) : (
          <fieldset className="checklist">
            <legend>Orte</legend>
            {places.map((p) => (
              <label key={p.id}>
                <input type="checkbox" checked={selected.has(p.id)} onChange={() => toggle(p.id)} />
                {p.name}
                <span className="muted">
                  · {p.photoCount} {p.photoCount === 1 ? 'Foto' : 'Fotos'}
                </span>
              </label>
            ))}
          </fieldset>
        )}
        {trip.shareToken && (
          <p className="muted">Der Urlaub ist geteilt: Die Fotos der gewählten Orte sind über den Link ebenfalls sichtbar.</p>
        )}
        {error && (
          <p className="error" role="alert">
            {error}
          </p>
        )}
        <div className="form__actions">
          <button type="button" className="button" onClick={onClose}>
            Abbrechen
          </button>
          <button type="button" className="button button--primary" onClick={save} disabled={saving}>
            {saving ? 'Speichern …' : 'Speichern'}
          </button>
        </div>
      </div>
    </Modal>
  )
}
