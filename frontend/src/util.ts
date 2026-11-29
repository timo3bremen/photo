import { useCallback, useEffect, useState, type CSSProperties } from 'react'

/** Lädt Daten beim Mounten und wenn sich deps ändern; reload() lädt neu. */
export function useLoad<T>(load: () => Promise<T>, deps: unknown[]) {
  const [data, setData] = useState<T | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [version, setVersion] = useState(0)

  useEffect(() => {
    let cancelled = false
    setError(null)
    load()
      .then((d) => !cancelled && setData(d))
      .catch((e: Error) => !cancelled && setError(e.message))
    return () => {
      cancelled = true
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [...deps, version])

  const reload = useCallback(() => setVersion((v) => v + 1), [])
  return { data, error, reload, setData }
}

/** "2025-06-01" → "01.06.2025" */
export function formatDay(value: string | null): string {
  if (!value) return ''
  const [y, m, d] = value.split('-')
  return `${d}.${m}.${y}`
}

export function formatDateRange(start: string | null, end: string | null): string {
  if (start && end) return start === end ? formatDay(start) : `${formatDay(start)} – ${formatDay(end)}`
  return formatDay(start ?? end)
}

/** ISO-Zeitpunkt (mit oder ohne Zeitzone) → "12.06.2025, 18:42" */
export function formatDateTime(value: string | null): string {
  if (!value) return ''
  return new Date(value).toLocaleString('de-DE', { dateStyle: 'medium', timeStyle: 'short' })
}

export function formatBytes(bytes: number): string {
  if (bytes < 1024 * 1024) return `${Math.round(bytes / 1024)} KB`
  return `${(bytes / 1024 / 1024).toFixed(1).replace('.', ',')} MB`
}

/** 75.4 → "1:15", 3725 → "1:02:05" */
export function formatDuration(seconds: number | null): string {
  if (seconds === null || !Number.isFinite(seconds)) return ''
  const total = Math.round(seconds)
  const h = Math.floor(total / 3600)
  const m = Math.floor((total % 3600) / 60)
  const s = String(total % 60).padStart(2, '0')
  return h > 0 ? `${h}:${String(m).padStart(2, '0')}:${s}` : `${m}:${s}`
}

/**
 * Für das große Bild: Das (meist schon zwischengespeicherte) Vorschaubild steht dahinter,
 * bis das Original geladen ist. Das Seitenverhältnis hält den Platz frei, damit nichts springt.
 */
export function placeholderStyle(
  thumbUrl: string,
  size: { width: number | null; height: number | null },
): CSSProperties {
  return {
    backgroundImage: `url("${thumbUrl}")`,
    aspectRatio: size.width && size.height ? `${size.width} / ${size.height}` : undefined,
  }
}
