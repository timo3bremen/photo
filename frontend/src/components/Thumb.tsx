import { useState, type ReactNode } from 'react'

interface Props {
  src: string
  alt: string
  /** Wird gezeigt, wenn das Bild nicht geladen werden kann (z. B. Video ohne Vorschaubild). */
  fallback: ReactNode
}

/** Vorschaubild mit Platzhalter statt kaputtem Bild-Symbol. */
export function Thumb({ src, alt, fallback }: Props) {
  const [failedSrc, setFailedSrc] = useState<string | null>(null)
  if (failedSrc === src) return <>{fallback}</>
  return <img src={src} alt={alt} loading="lazy" onError={() => setFailedSrc(src)} />
}
