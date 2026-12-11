// VORANYX home screen (M544 home, Alex-locked 12-11 docs/looks/m544-final-2026-12-11/home-t3.jpg): the pure half.
// Which serpent is awake, where each of the 3 slots lies in the den, the memorial ranking, and the layout of the den
// for any container aspect (the locked frame is 390x844 portrait; the desktop cabinet screen is square).
import type { Life, MemorialCard } from './lives'

// the selected (awake) slot: keep the previous pick while it still holds a serpent, else the first living slot, else null
export function pickSelected(slots: readonly (Life | null)[], prev: number | null): number | null {
  if (prev !== null && slots[prev]) return prev
  const i = slots.findIndex((l) => !!l)
  return i < 0 ? null : i
}

export type Spot = 'center' | 'left' | 'right'
// where each slot lies: the awake one in the centre hollow, the other two left then right in slot order.
// No serpent alive: slot 0's hatch spot takes the centre.
export function placeSlots(n: number, selected: number | null): Spot[] {
  const c = selected ?? 0
  const out: Spot[] = Array(n).fill('right')
  out[c] = 'center'
  let side: Spot = 'left'
  for (let i = 0; i < n; i++) if (i !== c) { out[i] = side; side = 'right' }
  return out
}

// the memorial board: ranked by peak length, then sheds, then the earlier fall (stable for a true tie)
export function rankMemorial(cards: readonly MemorialCard[]): MemorialCard[] {
  return cards.slice().sort((a, b) => b.peak - a.peak || b.sheds - a.sheds || a.fell - b.fell)
}

// ── layout (logical units; k = px per unit) ─────────────────────────────────────────────────────────────────
export interface P { x: number; y: number }
export interface HomeLayout {
  W: number; H: number; k: number; portrait: boolean
  wallBot: number
  caverns: number // y of the faint place line
  name: number; r1: number; pips: number; r2: number // the floor name + status lines (centred)
  spot: Record<Spot, P & { rx: number }> // hollow centres + radii
  dive: P & { rx: number }
  wheel: P; mem: P; gear: P
  labels: number // y of the wheel / memorial words
}
// the locked frame: 390x844 portrait (home-t3); the square cabinet screen: the same den, spread wide and pressed flat
export function homeLayout(cw: number, ch: number): HomeLayout {
  const portrait = ch / Math.max(1, cw) > 1.5
  if (portrait) {
    const W = 390, H = 844, k = Math.min(cw / W, ch / H)
    return {
      W: cw / k, H: ch / k, k, portrait, wallBot: 212, caverns: 36, name: 252, r1: 282, pips: 304, r2: 324,
      spot: { center: { x: cw / k / 2, y: 500, rx: 92 }, left: { x: cw / k / 2 - 103, y: 400, rx: 66 }, right: { x: cw / k / 2 + 105, y: 404, rx: 60 } },
      dive: { x: cw / k / 2, y: 656, rx: 58 }, wheel: { x: 66, y: 772 }, mem: { x: cw / k - 68, y: 776 }, gear: { x: cw / k - 38, y: 72 }, labels: 812,
    }
  }
  const H = 600, k = ch / H, W = cw / k, cx = W / 2
  return {
    W, H, k, portrait, wallBot: 118, caverns: 24, name: 148, r1: 176, pips: 196, r2: 214,
    spot: { center: { x: cx, y: 338, rx: 88 }, left: { x: cx - 182, y: 302, rx: 62 }, right: { x: cx + 182, y: 304, rx: 58 } },
    dive: { x: cx, y: 482, rx: 54 }, wheel: { x: Math.max(64, cx - 222), y: 540 }, mem: { x: Math.min(W - 66, cx + 222), y: 542 }, gear: { x: W - 34, y: 38 }, labels: 582,
  }
}
