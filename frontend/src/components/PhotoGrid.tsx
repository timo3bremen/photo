import { useCallback, useRef, useState, type CSSProperties, type KeyboardEvent, type MouseEvent, type TouchEvent } from 'react'
import { Link } from 'react-router'
import { api } from '../api'
import { formatDuration } from '../util'
import { DescriptionDialog } from './DescriptionDialog'
import { anchorAt, anchorOf, POPOVER_TRIGGER, type Anchor } from './anchor'
import { Popover } from './Popover'
import { Thumb } from './Thumb'

/** Was das Raster von einem Foto/Video braucht – passt für eigene und für freigegebene. */
export interface GridPhoto {
  id: number
  description: string | null
  commentCount: number
  video: boolean
  durationSeconds: number | null
  width: number | null
  height: number | null
}

interface Props {
  photos: GridPhoto[]
  thumbUrl: (photoId: number) => string
  linkTo: (photoId: number) => string
  /** Nur für eigene Fotos: Kontextmenü (Beschreibung, Löschen). onChanged lädt die Liste neu. */
  actions?: { onChanged: () => void }
}

type Open = { photo: GridPhoto; anchor: Anchor } | null

/** Lange drücken, bis das Menü aufgeht (ms). */
const LONG_PRESS_MS = 500

/**
 * Fotos in Zeilen gleicher Höhe, jedes in seinem eigenen Seitenverhältnis – also
 * ungeschnitten (siehe .photo-grid in App.css).
 */
export function PhotoGrid({ photos, thumbUrl, linkTo, actions }: Props) {
  const [menu, setMenu] = useState<Open>(null)
  const [caption, setCaption] = useState<Open>(null)
  const [editing, setEditing] = useState<GridPhoto | null>(null)
  const closeMenu = useCallback(() => setMenu(null), [])
  const closeCaption = useCallback(() => setCaption(null), [])

  function openMenu(photo: GridPhoto, anchor: Anchor, toggle = false) {
    setCaption(null)
    setMenu((current) => (toggle && current?.photo.id === photo.id ? null : { photo, anchor }))
  }

  function openCaption(photo: GridPhoto, anchor: Anchor) {
    setMenu(null)
    setCaption((current) => (current?.photo.id === photo.id ? null : { photo, anchor }))
  }

  async function remove(photo: GridPhoto) {
    setMenu(null)
    const what = photo.video ? 'Dieses Video' : 'Dieses Foto'
    if (!window.confirm(`${what} endgültig löschen? Beschreibung und Kommentare gehen ebenfalls verloren.`)) return
    try {
      await api.deletePhoto(photo.id)
    } catch (err) {
      window.alert((err as Error).message)
    }
    actions?.onChanged()
  }

  return (
    <>
      <ul className="photo-grid">
        {photos.map((p) => (
          <GridItem
            key={p.id}
            photo={p}
            thumbUrl={thumbUrl(p.id)}
            to={linkTo(p.id)}
            onMenu={actions ? (anchor, toggle) => openMenu(p, anchor, toggle) : undefined}
            onCaption={(anchor) => openCaption(p, anchor)}
          />
        ))}
      </ul>

      {caption && (
        <Popover anchor={caption.anchor} onClose={closeCaption} className="popover--text" role="tooltip">
          {caption.photo.description}
        </Popover>
      )}

      {menu && actions && (
        <Popover anchor={menu.anchor} onClose={closeMenu} className="menu" role="menu" label="Aktionen">
          <Link to={linkTo(menu.photo.id)} className="menu__item" role="menuitem">
            Öffnen
          </Link>
          <button
            type="button"
            className="menu__item"
            role="menuitem"
            onClick={() => {
              setEditing(menu.photo)
              setMenu(null)
            }}
          >
            {menu.photo.description ? 'Beschreibung bearbeiten' : 'Beschreibung hinzufügen'}
          </button>
          <button type="button" className="menu__item menu__item--danger" role="menuitem" onClick={() => remove(menu.photo)}>
            Löschen
          </button>
        </Popover>
      )}

      {editing && actions && (
        <DescriptionDialog
          photoId={editing.id}
          description={editing.description}
          onClose={() => setEditing(null)}
          onSaved={actions.onChanged}
        />
      )}
    </>
  )
}

interface ItemProps {
  photo: GridPhoto
  thumbUrl: string
  to: string
  onMenu?: (anchor: Anchor, toggle: boolean) => void
  onCaption: (anchor: Anchor) => void
}

function GridItem({ photo, thumbUrl, to, onMenu, onCaption }: ItemProps) {
  // Lange drücken (Handy): Timer läuft ab touchstart, Bewegen (Scrollen) bricht ab.
  const press = useRef<{ timer: number; x: number; y: number } | null>(null)
  // Nach dem langen Drücken darf der folgende Klick das Foto nicht öffnen.
  const suppressClick = useRef(false)

  const cancelPress = () => {
    if (press.current) window.clearTimeout(press.current.timer)
    press.current = null
  }

  function showCaption(e: MouseEvent<HTMLElement> | KeyboardEvent<HTMLElement>) {
    const el = e.currentTarget
    // Nur wenn die Beschreibung abgeschnitten ist, sonst steht ja schon alles da.
    if (el.scrollHeight > el.clientHeight + 1) onCaption(anchorOf(el))
  }

  const label = photo.video ? 'Video' : 'Foto'

  return (
    <li className="photo-grid__item" data-photo-id={photo.id} style={{ '--ratio': aspect(photo) } as CSSProperties}>
      <div className="photo-tile">
        <Link
          to={to}
          className="photo-tile__link"
          draggable={false}
          onClick={(e) => {
            if (suppressClick.current) {
              e.preventDefault()
              suppressClick.current = false
            }
          }}
          {...(onMenu && {
            // Rechtsklick (Desktop) und langes Drücken unter Android lösen contextmenu aus …
            onContextMenu: (e: MouseEvent) => {
              e.preventDefault()
              cancelPress()
              onMenu(anchorAt(e.clientX, e.clientY), false)
            },
            // … iOS Safari nicht, deshalb zusätzlich ein eigener Timer.
            onTouchStart: (e: TouchEvent) => {
              const t = e.touches[0]
              suppressClick.current = false
              cancelPress()
              press.current = {
                x: t.clientX,
                y: t.clientY,
                timer: window.setTimeout(() => {
                  press.current = null
                  suppressClick.current = true
                  navigator.vibrate?.(15)
                  onMenu(anchorAt(t.clientX, t.clientY), false)
                }, LONG_PRESS_MS),
              }
            },
            onTouchMove: (e: TouchEvent) => {
              const p = press.current
              const t = e.touches[0]
              if (p && Math.hypot(t.clientX - p.x, t.clientY - p.y) > 10) cancelPress()
            },
            onTouchEnd: (e: TouchEvent) => {
              cancelPress()
              if (suppressClick.current) e.preventDefault()
            },
            onTouchCancel: cancelPress,
          })}
        >
          <Thumb
            src={thumbUrl}
            alt={photo.description ?? label}
            fallback={
              <span className="photo-tile__placeholder" aria-label={label}>
                {photo.video ? '🎬' : '🖼️'}
              </span>
            }
          />
          {photo.video && (
            <span className="photo-tile__video" aria-label="Video">
              ▶{photo.durationSeconds !== null && ` ${formatDuration(photo.durationSeconds)}`}
            </span>
          )}
          {photo.commentCount > 0 && (
            <span className="photo-tile__badge" aria-label={`${photo.commentCount} Kommentare`}>
              💬 {photo.commentCount}
            </span>
          )}
        </Link>
        {onMenu && (
          <button
            type="button"
            className="photo-tile__menu"
            aria-label="Aktionen"
            aria-haspopup="menu"
            {...POPOVER_TRIGGER}
            onClick={(e) => onMenu(anchorOf(e.currentTarget), true)}
          >
            ⋯
          </button>
        )}
      </div>
      {photo.description && (
        <p
          className="photo-caption"
          role="button"
          tabIndex={0}
          {...POPOVER_TRIGGER}
          onClick={showCaption}
          onKeyDown={(e) => (e.key === 'Enter' || e.key === ' ') && (e.preventDefault(), showCaption(e))}
        >
          {photo.description}
        </p>
      )}
    </li>
  )
}

/** Seitenverhältnis für das Raster; extreme Panoramen/Screenshots werden leicht beschnitten. */
function aspect(p: GridPhoto): number {
  if (!p.width || !p.height) return 1
  return Math.min(4, Math.max(0.5, p.width / p.height))
}
