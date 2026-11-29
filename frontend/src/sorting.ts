import { useCallback, useState } from 'react'

/** asc = älteste zuerst, desc = neueste zuerst (nach Aufnahmedatum aus den Metadaten). */
export type SortOrder = 'asc' | 'desc'

const STORAGE_KEY = 'photo.sortOrder'

function storedOrder(): SortOrder {
  return localStorage.getItem(STORAGE_KEY) === 'desc' ? 'desc' : 'asc'
}

/** Gewählte Reihenfolge, gilt für alle Alben und wird im Browser gespeichert. Standard: älteste zuerst. */
export function useSortOrder(): [SortOrder, (order: SortOrder) => void] {
  const [order, setOrder] = useState<SortOrder>(storedOrder)
  const change = useCallback((next: SortOrder) => {
    localStorage.setItem(STORAGE_KEY, next)
    setOrder(next)
  }, [])
  return [order, change]
}

/**
 * Sortiert nach Aufnahmezeitpunkt (EXIF bei Fotos, Metadaten bei Videos).
 * Fotos ohne Datum kommen in beiden Richtungen ans Ende, untereinander nach Upload-Reihenfolge.
 */
export function sortByDate<T extends { id: number; takenAt: string | null }>(photos: T[], order: SortOrder): T[] {
  const dir = order === 'asc' ? 1 : -1
  const time = (p: T) => (p.takenAt ? Date.parse(p.takenAt) : NaN)
  return [...photos].sort((a, b) => {
    const ta = time(a)
    const tb = time(b)
    const hasA = !Number.isNaN(ta)
    const hasB = !Number.isNaN(tb)
    if (hasA !== hasB) return hasA ? -1 : 1
    if (hasA && ta !== tb) return (ta - tb) * dir
    return (a.id - b.id) * dir
  })
}
