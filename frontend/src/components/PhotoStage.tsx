import { useEffect, useRef, type ReactNode, type TouchEvent } from 'react'
import { Link, useNavigate } from 'react-router'
import { KEEP_SCROLL } from '../scroll'

interface Props {
  /** Adresse des vorherigen/nächsten Fotos in der Liste, aus der man kam. */
  prevTo: string | null
  nextTo: string | null
  /** Position in der Liste (0-basiert) und Länge; null = Foto steht nicht in der Liste. */
  index: number | null
  total: number
  /** Wischen zum Blättern; bei Videos aus, weil es mit der Zeitleiste kollidiert. */
  swipe: boolean
  children: ReactNode
}

/** Mindeststrecke (px) und Höchstdauer (ms) einer Wischgeste. */
const SWIPE_MIN = 50
const SWIPE_MAX_MS = 700

/**
 * Bild/Video mit Blättern zum vorherigen und nächsten Foto:
 * Pfeile auf dem Bild, Leiste darunter, Pfeiltasten und Wischen auf dem Handy.
 * Geblättert wird mit replace, damit „Zurück“ im Browser direkt zur Liste führt.
 */
export function PhotoStage({ prevTo, nextTo, index, total, swipe, children }: Props) {
  const navigate = useNavigate()
  const touch = useRef<{ x: number; y: number; t: number } | null>(null)

  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      if (e.altKey || e.ctrlKey || e.metaKey || e.shiftKey || e.defaultPrevented) return
      const target = e.target as HTMLElement | null
      if (target?.closest('input, textarea, select, video, [contenteditable]')) return
      const to = e.key === 'ArrowLeft' ? prevTo : e.key === 'ArrowRight' ? nextTo : null
      if (!to) return
      e.preventDefault()
      navigate(to, { replace: true, state: KEEP_SCROLL })
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [prevTo, nextTo, navigate])

  function onTouchStart(e: TouchEvent) {
    const t = e.touches[0]
    // Mit zwei Fingern wird gezoomt, im gezoomten Bild verschoben – beides kein Blättern.
    const zoomed = (window.visualViewport?.scale ?? 1) > 1.01
    touch.current = e.touches.length === 1 && !zoomed ? { x: t.clientX, y: t.clientY, t: Date.now() } : null
  }

  function onTouchEnd(e: TouchEvent) {
    const start = touch.current
    touch.current = null
    if (!start || e.changedTouches.length !== 1) return
    const t = e.changedTouches[0]
    const dx = t.clientX - start.x
    const dy = t.clientY - start.y
    if (Math.abs(dx) < SWIPE_MIN || Math.abs(dx) < Math.abs(dy) * 1.5 || Date.now() - start.t > SWIPE_MAX_MS) return
    const to = dx > 0 ? prevTo : nextTo
    if (to) navigate(to, { replace: true, state: KEEP_SCROLL })
  }

  return (
    <div>
      <div
        className="photo-stage"
        {...(swipe && { onTouchStart, onTouchEnd, onTouchCancel: () => (touch.current = null) })}
      >
        {children}
        {prevTo && (
          <Link
            to={prevTo}
            replace
            state={KEEP_SCROLL}
            className="photo-stage__arrow photo-stage__arrow--prev"
            aria-label="Vorheriges"
          >
            ‹
          </Link>
        )}
        {nextTo && (
          <Link
            to={nextTo}
            replace
            state={KEEP_SCROLL}
            className="photo-stage__arrow photo-stage__arrow--next"
            aria-label="Nächstes"
          >
            ›
          </Link>
        )}
      </div>

      {index !== null && total > 1 && (
        <nav className="photo-nav" aria-label="Blättern">
          {prevTo ? (
            <Link to={prevTo} replace state={KEEP_SCROLL} className="button button--small">
              ← Vorheriges
            </Link>
          ) : (
            <span />
          )}
          <span className="muted">
            {index + 1} / {total}
          </span>
          {nextTo ? (
            <Link to={nextTo} replace state={KEEP_SCROLL} className="button button--small">
              Nächstes →
            </Link>
          ) : (
            <span />
          )}
        </nav>
      )}
    </div>
  )
}
