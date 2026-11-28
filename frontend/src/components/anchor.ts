/** Bildschirm-Rechteck, an dem das Popover hängt (ein Punkt: left = right, top = bottom). */
export interface Anchor {
  left: number
  top: number
  right: number
  bottom: number
}

export function anchorOf(el: Element): Anchor {
  const r = el.getBoundingClientRect()
  return { left: r.left, top: r.top, right: r.right, bottom: r.bottom }
}

export function anchorAt(x: number, y: number): Anchor {
  return { left: x, top: y, right: x, bottom: y }
}

/** Elemente, die ein Popover öffnen, tragen dieses Attribut; ein Klick darauf zählt nicht als "außerhalb". */
export const POPOVER_TRIGGER = { 'data-popover-trigger': '' }
