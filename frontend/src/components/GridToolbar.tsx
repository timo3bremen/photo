import type { SortOrder } from '../sorting'

const OPTIONS: { value: SortOrder; label: string }[] = [
  { value: 'asc', label: 'Älteste zuerst' },
  { value: 'desc', label: 'Neueste zuerst' },
]

/** Zeile über dem Raster: Anzahl und Umschalter für die Reihenfolge. */
export function GridToolbar({
  photos,
  order,
  onChange,
}: {
  photos: { video: boolean }[]
  order: SortOrder
  onChange: (order: SortOrder) => void
}) {
  const videos = photos.filter((p) => p.video).length
  const images = photos.length - videos
  const parts = [
    images > 0 && `${images} ${images === 1 ? 'Foto' : 'Fotos'}`,
    videos > 0 && `${videos} ${videos === 1 ? 'Video' : 'Videos'}`,
  ].filter(Boolean)

  return (
    <div className="grid-toolbar">
      <span className="muted">{parts.join(' · ')}</span>
      <div className="segmented segmented--small" role="radiogroup" aria-label="Reihenfolge">
        {OPTIONS.map((o) => (
          <label key={o.value} className={order === o.value ? 'is-active' : ''}>
            <input
              type="radio"
              name="sort-order"
              value={o.value}
              checked={order === o.value}
              onChange={() => onChange(o.value)}
            />
            {o.label}
          </label>
        ))}
      </div>
    </div>
  )
}
