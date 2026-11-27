import { useCallback, useEffect, useState } from 'react'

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
