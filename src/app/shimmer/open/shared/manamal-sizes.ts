// BETA M277 s2: THE MANA'MAL SIZES Alex set in the owner gallery dial (/shimmer/dev?mode=spirits), saved SERVER-SIDE like the M294
// shimmers: { "<companion / dev-legendary id>": <world height, m> } in manamal-sizes.json (this folder), written by the owner route
// /shimmer/save-manamal-sizes. The BUNDLE imports the file, so a saved size reaches the game at the next deploy (manamalModel() applies it);
// the gallery reads the route live. The hub bakes a value into manamal-models.ts `h:` and clears its entry: until then this wins.
// ★ PURE. Run: npx tsx src/app/shimmer/open/shared/manamal-sizes.test.ts
import SIZES from './manamal-sizes.json'

export const H_MIN = 0.05, H_MAX = 6
const r3 = (n: number) => Math.round(n * 1000) / 1000
/** a height the route accepts: a finite number in [H_MIN, H_MAX], rounded to the mm */
export const cleanH = (v: unknown): number | null => (typeof v === 'number' && Number.isFinite(v) && v >= H_MIN && v <= H_MAX ? r3(v) : null)
/** an id shape (the route also checks it names a built model: manamal-models.ts imports THIS file, so no import back, no cycle) */
export const ID_RE = /^[a-z][a-z0-9_-]{0,30}$/

/** the whole file, cleaned (bad ids / numbers dropped) */
export function cleanSizes(v: unknown): Record<string, number> {
  const out: Record<string, number> = {}
  if (v && typeof v === 'object' && !Array.isArray(v)) for (const [k, h] of Object.entries(v)) { const n = cleanH(h); if (ID_RE.test(k) && n != null) out[k] = n }
  return out
}

const BUNDLED = cleanSizes(SIZES)
/** THE GAME'S READER: Alex's saved height (m) for a Mana'mal, or null when he has not saved one (the table's h stands) */
export const savedManamalH = (id: string): number | null => BUNDLED[id] ?? null
