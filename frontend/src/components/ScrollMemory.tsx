import { useEffect, useLayoutEffect, useRef } from 'react'
import { useLocation, useNavigationType } from 'react-router'
import { focus, persist, positions, restore, type NavState } from '../scroll'

/**
 * Merkt sich die Scroll-Position je Seite (Pfad + Query) und stellt sie wieder her:
 * - beim Zurück/Vor des Browsers und nach einem Neuladen,
 * - bei Links mit state RESTORE_SCROLL aus scroll.ts (z. B. „← Album“),
 * - bei KEEP_SCROLL (Vor/Zurück zwischen Fotos) bleibt die Position, wie sie ist.
 * Sonst beginnt eine neue Seite oben.
 *
 * Die Seiten laden ihre Daten erst nach dem Wechsel. Deshalb wartet die Wiederherstellung,
 * bis die Seite hoch genug ist (bzw. das zuletzt angesehene Foto im Raster steht).
 * Der Browser selbst kann das nicht, darum scrollRestoration = 'manual'.
 */
export function ScrollMemory() {
  const location = useLocation()
  const navigationType = useNavigationType()
  const url = location.pathname + location.search
  const currentUrl = useRef(url)
  // Nummer der laufenden Wiederherstellung (0 = keine). Währenddessen wird nicht mitgeschrieben.
  const restoring = useRef(0)

  useEffect(() => {
    if ('scrollRestoration' in history) history.scrollRestoration = 'manual'

    let persistTimer = 0
    const onScroll = () => {
      if (restoring.current) return
      positions.set(currentUrl.current, window.scrollY)
      window.clearTimeout(persistTimer)
      persistTimer = window.setTimeout(persist, 200)
    }
    window.addEventListener('scroll', onScroll, { passive: true })
    window.addEventListener('pagehide', persist)
    return () => {
      window.removeEventListener('scroll', onScroll)
      window.removeEventListener('pagehide', persist)
      window.clearTimeout(persistTimer)
    }
  }, [])

  // Layout-Effekt: läuft vor dem nächsten scroll-Event, sonst würde die neue (noch kurze)
  // Seite ihre gekürzte Position unter der alten Adresse speichern.
  useLayoutEffect(() => {
    currentUrl.current = url
    const state = location.state as NavState | null
    if (state?.keepScroll) return

    const wanted = navigationType === 'POP' || state?.restoreScroll
    const target = wanted ? positions.get(url) : undefined
    const focusId = wanted ? focus.get(url) : undefined
    focus.delete(url)
    if (target === undefined && focusId === undefined) {
      window.scrollTo(0, 0)
      return
    }
    const id = ++restoreCount
    restoring.current = id
    return restore(target ?? 0, focusId, () => {
      if (restoring.current !== id) return
      restoring.current = 0
      positions.set(url, window.scrollY)
    })
    // Nur bei echtem Seitenwechsel (location.key), nicht bei jedem Rendern.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [location.key])

  return null
}

let restoreCount = 0
