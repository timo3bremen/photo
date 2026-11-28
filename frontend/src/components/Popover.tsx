import { useEffect, useLayoutEffect, useRef, type ReactNode } from 'react'
import { createPortal } from 'react-dom'
import type { Anchor } from './anchor'

interface Props {
  anchor: Anchor
  onClose: () => void
  className?: string
  role?: string
  label?: string
  children: ReactNode
}

/**
 * Schwebendes Feld unter (oder, wenn kein Platz ist, über) dem Anker, immer ganz im
 * sichtbaren Bereich. Schließt bei Klick außerhalb, Escape, Scrollen und Größenänderung.
 */
export function Popover({ anchor, onClose, className, role, label, children }: Props) {
  const ref = useRef<HTMLDivElement>(null)

  useLayoutEffect(() => {
    const el = ref.current
    if (!el) return
    const margin = 8
    const gap = 6
    const { width, height } = el.getBoundingClientRect()
    const left = Math.max(margin, Math.min(anchor.left, window.innerWidth - width - margin))
    let top = anchor.bottom + gap
    if (top + height > window.innerHeight - margin && anchor.top - gap - height >= margin) {
      top = anchor.top - gap - height
    }
    el.style.left = `${left}px`
    el.style.top = `${Math.max(margin, top)}px`
    el.style.visibility = 'visible'
  }, [anchor])

  useEffect(() => {
    const inside = (target: EventTarget | null) => target instanceof Node && !!ref.current?.contains(target)
    const onPointerDown = (e: PointerEvent) => {
      if (inside(e.target)) return
      if (e.target instanceof Element && e.target.closest('[data-popover-trigger]')) return
      onClose()
    }
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose()
    const onScroll = (e: Event) => !inside(e.target) && onClose()
    document.addEventListener('pointerdown', onPointerDown)
    document.addEventListener('keydown', onKey)
    window.addEventListener('scroll', onScroll, true)
    window.addEventListener('resize', onClose)
    return () => {
      document.removeEventListener('pointerdown', onPointerDown)
      document.removeEventListener('keydown', onKey)
      window.removeEventListener('scroll', onScroll, true)
      window.removeEventListener('resize', onClose)
    }
  }, [onClose])

  return createPortal(
    <div ref={ref} className={`popover ${className ?? ''}`} role={role} aria-label={label} style={{ visibility: 'hidden' }}>
      {children}
    </div>,
    document.body,
  )
}
