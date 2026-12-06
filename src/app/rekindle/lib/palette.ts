// REKINDLE palette. DARK = an unlit conduit: it must read on BG as the shape of the puzzle
// (WCAG >= 3:1, M478 audit #5) while every lit hue stays clearly brighter (lit is the reward).
import type { Hue } from './puzzle'

export const HUE: Record<Hue, string> = { cyan: '#37e6ff', amber: '#ffb24a', rose: '#ff5d9e' }
export const MIX = '#8b8fa6'
export const DARK = '#2a6f7d' // was #16454f (1.95:1 on BG, the wires vanished)
export const BG = '#04040a'
export const BEAD = '#e8feff'

/** WCAG relative luminance of a #rrggbb colour. */
export function luminance(hex: string): number {
  const h = hex.replace('#', '')
  const ch = [0, 2, 4].map((i) => parseInt(h.slice(i, i + 2), 16) / 255)
  const [r, g, b] = ch.map((x) => (x <= 0.03928 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4))
  return 0.2126 * r + 0.7152 * g + 0.0722 * b
}

/** WCAG contrast ratio between two #rrggbb colours (>= 1). */
export function contrast(a: string, b: string): number {
  const la = luminance(a), lb = luminance(b)
  return (Math.max(la, lb) + 0.05) / (Math.min(la, lb) + 0.05)
}
