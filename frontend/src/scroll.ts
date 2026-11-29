/**
 * Gemerkte Scroll-Positionen und Hilfen dazu; die Komponente dazu ist components/ScrollMemory.tsx.
 */

/** state für Links, die zu einer schon besuchten Seite zurückführen. */
export const RESTORE_SCROLL: NavState = { restoreScroll: true }
/** state für Vor/Zurück zwischen Fotos: nicht nach oben springen. */
export const KEEP_SCROLL: NavState = { keepScroll: true }

export interface NavState {
  restoreScroll?: boolean
  keepScroll?: boolean
}

/**
 * Das Foto, das zuletzt von einer Liste aus angesehen wurde (auch per Vor/Zurück).
 * Beim Zurückkehren zur Liste wird es sichtbar gemacht, falls es nicht im Bild ist.
 */
export function rememberFocus(listUrl: string, photoId: number) {
  focus.set(listUrl, photoId)
}

const STORAGE_KEY = 'photo.scroll'
export const positions = new Map<string, number>(loadPositions())
export const focus = new Map<string, number>()

function loadPositions(): [string, number][] {
  try {
    return JSON.parse(sessionStorage.getItem(STORAGE_KEY) ?? '[]')
  } catch {
    return []
  }
}

export function persist() {
  // Nur die letzten 50 Seiten, damit sessionStorage nicht wächst.
  sessionStorage.setItem(STORAGE_KEY, JSON.stringify([...positions].slice(-50)))
}

/** Längstens so lange wird auf die Daten gewartet (ms). */
const RESTORE_TIMEOUT = 5000

export function restore(target: number, focusId: number | undefined, done: () => void): () => void {
  let finished = false
  const findFocus = () =>
    focusId === undefined ? null : document.querySelector<HTMLElement>(`[data-photo-id="${focusId}"]`)
  const maxScroll = () => document.documentElement.scrollHeight - window.innerHeight

  const finish = (scroll: boolean) => {
    if (finished) return
    finished = true
    observer.disconnect()
    window.clearTimeout(timer)
    USER_INPUT.forEach((e) => window.removeEventListener(e, cancel))
    if (scroll) {
      window.scrollTo(0, Math.min(target, Math.max(0, maxScroll())))
      const el = findFocus()
      if (el && !isVisible(el)) el.scrollIntoView({ block: 'center' })
    }
    // Erst nach dem scroll-Event wieder mitschreiben, das scrollTo eben ausgelöst hat.
    requestAnimationFrame(() => requestAnimationFrame(done))
  }

  const attempt = () => {
    // Steht das Foto im Raster, ist die Liste fertig geladen; sonst reicht die Seitenhöhe.
    if (findFocus() || (focusId === undefined && maxScroll() >= target - 1)) finish(true)
  }
  // Scrollt der Nutzer selbst, bevor die Seite fertig ist, nicht mehr dazwischenfunken.
  const cancel = () => finish(false)

  const observer = new ResizeObserver(attempt)
  observer.observe(document.body)
  const timer = window.setTimeout(() => finish(true), RESTORE_TIMEOUT)
  USER_INPUT.forEach((e) => window.addEventListener(e, cancel, { passive: true }))
  attempt()

  return () => finish(false)
}

const USER_INPUT = ['wheel', 'touchstart', 'keydown'] as const

function isVisible(el: HTMLElement) {
  const r = el.getBoundingClientRect()
  return r.top >= 0 && r.bottom <= window.innerHeight
}
