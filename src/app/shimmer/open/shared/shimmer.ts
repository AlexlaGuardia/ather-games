// BETA M294 s1 (sprites, 2026-11-29): A SHIMMER = a rare cosmetic colour variant of a spirit or a Mana'mal (Magii 7b2e643:
// lowercase "a shimmer Luminore"; cosmetic only; the colours are Alex's, picked in the owner gallery at /shimmer/dev?mode=spirits).
// This file is pure (no React, no three): the entry shape, the cleaner the save route runs every POST through, the done count, and
// shimmerFor(id), the reader the game will use when shimmers spawn (a later slice).
//
// Keys are the gallery's size slots (gallery-size.ts sizeSlot): `base:<species>`, `form:<look>`, `awakened:<look>`, `manamal:<id>`.
// Values are saved by the owner route /shimmer/save-shimmers into shimmers.json (this folder); the BUNDLE imports that file, so a
// saved value reaches the game at the next deploy, while the gallery reads it live from the route.
//
// THE KNOBS (what reads on these models: toon on the glb's vertex colours + a warm emissive, a translucent back-face hull, a gold rim):
//   body  'replace' = every body colour takes the picked HUE (and leans 60% to its saturation), keeping its own brightness, so the
//         pattern + shading still read; 'shift' = every hue turns by `shift` (0-1 of the wheel), keeping the pattern's colour
//         contrasts. `amt` = how far (0 = her normal colours, 1 = all the way).
//   glow  the emissive, the hull and the rim light take the picked colour; `glowI` scales the emissive (1 = her own strength).
import SHIMMERS from './shimmers.json'

export type ShimmerMode = 'replace' | 'shift'
export type Shimmer = { mode: ShimmerMode; body: string; amt: number; shift: number; glow: string; glowI: number; done: boolean }

export const SHIMMER_DEFAULT: Shimmer = { mode: 'replace', body: '#7fd6ff', amt: 0.85, shift: 0.5, glow: '#9ff0ff', glowI: 1.4, done: false }
export const GLOW_I_MAX = 4

const HEX = /^#[0-9a-f]{6}$/
const clamp = (v: unknown, lo: number, hi: number, d: number) => (typeof v === 'number' && Number.isFinite(v) ? Math.min(hi, Math.max(lo, v)) : d)
const r3 = (n: number) => Math.round(n * 1000) / 1000
const hex = (v: unknown, d: string) => (typeof v === 'string' && HEX.test(v.toLowerCase()) ? v.toLowerCase() : d)

/** a slot key the gallery makes (sizeSlot); anything else is refused by the route */
export const SLOT_RE = /^(base|form|awakened|manamal):[A-Za-z0-9_' -]{1,40}$/
export const isSlot = (k: unknown): k is string => typeof k === 'string' && SLOT_RE.test(k)

/** any input -> a whole, in-range entry (bad fields take the default) */
export function cleanShimmer(v: unknown): Shimmer {
  const o = (v && typeof v === 'object' && !Array.isArray(v) ? v : {}) as Record<string, unknown>
  const D = SHIMMER_DEFAULT
  return {
    mode: o.mode === 'shift' ? 'shift' : 'replace',
    body: hex(o.body, D.body), amt: r3(clamp(o.amt, 0, 1, D.amt)), shift: r3(clamp(o.shift, 0, 1, D.shift)),
    glow: hex(o.glow, D.glow), glowI: r3(clamp(o.glowI, 0, GLOW_I_MAX, D.glowI)), done: o.done === true,
  }
}

/** the whole file, cleaned (unknown keys dropped) */
export function cleanShimmers(v: unknown): Record<string, Shimmer> {
  const out: Record<string, Shimmer> = {}
  if (v && typeof v === 'object' && !Array.isArray(v)) for (const [k, e] of Object.entries(v)) if (isSlot(k)) out[k] = cleanShimmer(e)
  return out
}

/** how many of `slots` are marked done */
export const doneCount = (all: Record<string, Shimmer>, slots: readonly string[]) => slots.filter(s => all[s]?.done).length

const BUNDLED = cleanShimmers(SHIMMERS)
/** THE GAME'S READER: the saved shimmer of a slot (sizeSlot key), or null when Alex has not saved one */
export const shimmerFor = (id: string): Shimmer | null => BUNDLED[id] ?? null

/** a #rrggbb -> hsv, each 0-1 (the shader takes the picked hue + saturation) */
export function hexHsv(h: string): [number, number, number] {
  const n = parseInt(hex(h, '#000000').slice(1), 16), r = (n >> 16 & 255) / 255, g = (n >> 8 & 255) / 255, b = (n & 255) / 255
  const mx = Math.max(r, g, b), mn = Math.min(r, g, b), d = mx - mn
  let hue = 0
  if (d > 0) hue = mx === r ? ((g - b) / d + 6) % 6 : mx === g ? (b - r) / d + 2 : (r - g) / d + 4
  return [hue / 6, mx ? d / mx : 0, mx]
}
