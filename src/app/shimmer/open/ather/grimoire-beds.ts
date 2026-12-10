// ── BETA M542 s1: THE GRIMOIRE BY BED (Alex 12-10 eve, layout RULED) ─────────────────────────────────────────────────────
// The grimoire panel's centre shows ONE spirit bed at a time (bed 1 first); the right column holds one numbered orb per bed,
// the grimoire tablet on top. This file is the pure half: which beds, in which order, and the one bed lit in the world while
// the panel has it picked. Behind ?grimoire=2 (or the owner) until Alex's look (grimoireV2On).
//
// ★ BED NUMBERS MATCH THE ROSTER'S 'Bed n' (spirit-roster.tsx, M124 s1): beds that have bloomed come first, numbered by their
// first bloom; a placed bed with nothing bloomed yet follows, in the order it was placed. So 'Bed 2' on an orb and 'Bed 2' over
// the roster's group are the same bed.
import { homeOf, isCarried, type Pots } from './spirit-seeds'

/** Every spirit bed the grimoire shows, in number order. `placed` = the spirit_planter piece ids standing in the garden (works
 *  order); a bed a spirit still calls home is listed even if the save no longer stands it (her record outlives the piece). */
export function bedOrder(pots: Pots, placed: readonly string[]): string[] {
  const bloomed = Object.entries(pots).filter(([k, p]) => p.bloomed && !isCarried(k)).sort((a, b) => a[1].at - b[1].at || (a[0] < b[0] ? -1 : 1))
  const out: string[] = []
  for (const [k] of bloomed) { const h = homeOf(k); if (!out.includes(h)) out.push(h) }
  for (const id of placed) if (!out.includes(id)) out.push(id)
  return out
}

/** The picked bed after the bed list changed: keep it while it still stands, else bed 1 (or none). */
export const keepPicked = (beds: readonly string[], picked: string | null): string | null => (picked && beds.includes(picked) ? picked : beds[0] ?? null)

/** The orb column's zigzag: even orbs on the left rail, odd on the right (px from the column's left edge). */
export const orbOffset = (i: number, span = 22) => (i % 2 ? span : 0)

// ── the bed lit in the world (one at a time; workshop.tsx's planter body draws the light) ─────────────────────────────────
let lit: string | null = null
const subs = new Set<() => void>()
export const litBed = () => lit
export function setLitBed(id: string | null) { if (id === lit) return; lit = id; subs.forEach(f => f()) }
export function subscribeLitBed(f: () => void) { subs.add(f); return () => { subs.delete(f) } }

/** The flag (M542 s1, look -> Alex): ?grimoire=2 on the URL, or the owner. ?grimoire=1 forces the old panel for the owner too. */
export function grimoireV2On(owner: boolean, search = typeof window === 'undefined' ? '' : window.location.search): boolean {
  const v = new URLSearchParams(search).get('grimoire')
  return v === '2' || (owner && v !== '1')
}
