// VORANYX serpent: THE shared skeleton (M427 s3, Alex picked sheet option B "crested", 12-05) + skins as data.
// Every wyrm (you and every rival) draws on this one skeleton: a crested head, beaded body segments with paired
// side fins, a fan tail. A SKIN is data only (colours + pattern params) laid over the skeleton; the HEAD keeps
// the FIRST-NODE marking + eye colour whatever the skin. Pure (no canvas): serpent-draw.ts does the drawing.
// Sheet: docs/looks/m427-s2-2026-12-05/sheet.png (source scripts/m427-serpent-sheet.html, option B).
import type { Element } from './voranyx'

export const ELEM_COLOR: Record<Element, string> = {
  mana: '#37e6ff',
  storm: '#ffd54a',
  earth: '#54ffae',
  water: '#5d9eff',
}
export const BLANK = '#dfe8f0'
export const HOT = '#e8feff'

// ── the skeleton (geometry in units of the neck radius r; x forward along the heading) ───────────────────────
export type HeadKind = 'crested'
export const SKELETON = {
  head: 'crested' as HeadKind,
  headScale: 1.2, // the head is wider than the neck: the serpent read
  snout: 2.25, // snout tip, forward of the neck point
  eye: { x: 1.05, y: 0.58, r: 0.22 },
  markMidX: 0.35, // where crown marks centre along the head
  crestFins: 3, // swept-back crest fins per side, from the brow
  sideFinEvery: 4, // a pair of side fins on every 4th body bead...
  sideFinPhase: 2,
  sideFinUntil: 0.8, // ...over the front 80% of the body
  sideFinMinR: 1.5, // px: below this a fin is noise, skip it
  tailRays: 5, // fan tail
  tailSpread: 0.32, // rad between rays
} as const

// ── first-node markings: the element of the FIRST seed eaten picks the head's shape language ─────────────────
export type Marking = 'none' | 'diamond' | 'bolts' | 'chevrons' | 'crescents'
export const MARKING: Record<Element, Marking> = {
  mana: 'diamond', // a diamond sigil on the crown + a dot over each eye
  storm: 'bolts', // zigzag bolts running back from each brow
  earth: 'chevrons', // stacked chevron plates down the crown
  water: 'crescents', // crescent swirls sweeping back from each eye
}
export function markingFor(element: Element | null): Marking {
  return element ? MARKING[element] : 'none'
}
// the element colour (today's colour-change-by-first-find, kept): blank thread until the first seed
export function elementColor(element: Element | null): string {
  return element ? ELEM_COLOR[element] : BLANK
}

// ── skins: data only ────────────────────────────────────────────────────────────────────────────────────────
// 'element' = follow the first-node colour (the default skin is today's look: the body in the element colour).
export interface Skin {
  id: string
  name: string // placeholder, @lark owes the real names
  body: 'element' | readonly string[] // bead colours, cycled in bands from the head
  bandLen: number // beads per band
  accent: 'element' | string // spine glow, side fins, crest, tail
  head: 'element' | string // 'element' = a PALE head in the element tint; else a fixed (dark) head colour
  speckle: null | { color: string; every: number; size: number } // light flecks on every Nth bead, size of r
}
export const SKINS = {
  default: { id: 'default', name: 'default', body: 'element', bandLen: 1, accent: 'element', head: 'element', speckle: null },
  banded: { id: 'banded', name: 'banded', body: ['#2a0f14', '#ff6a2a'], bandLen: 3, accent: '#ff6a2a', head: '#2a0f14', speckle: null },
  speckled: { id: 'speckled', name: 'speckled', body: ['#16224a'], bandLen: 1, accent: '#7aa8ff', head: '#16224a', speckle: { color: '#e8f3ff', every: 3, size: 0.13 } },
  // M427 s5: the 3000 tier, data only: a dark body with a thin gold ring every 4th bead
  ringed: { id: 'ringed', name: 'ringed', body: ['#1a1030', '#1a1030', '#1a1030', '#f0c860'], bandLen: 1, accent: '#f0c860', head: '#1a1030', speckle: null },
} as const satisfies Record<string, Skin>
export type SkinId = keyof typeof SKINS
export const DEFAULT_SKIN: SkinId = 'default'
// unlocks by peak length live in progress.ts (M427 s5); ?skin= stays a preview param
export function skinById(id: string | null | undefined): Skin {
  return (id && Object.prototype.hasOwnProperty.call(SKINS, id) ? SKINS[id as SkinId] : SKINS[DEFAULT_SKIN]) as Skin
}

// bead i (0 = just behind the head) colour under a skin
export function beadColor(skin: Skin, elemCol: string, i: number): string {
  if (skin.body === 'element') return elemCol
  const b = skin.body
  return b[Math.floor(i / Math.max(1, skin.bandLen)) % b.length]
}
export function accentColor(skin: Skin, elemCol: string): string {
  return skin.accent === 'element' ? elemCol : skin.accent
}
export function hasSideFin(i: number, n: number, r: number): boolean {
  return i % SKELETON.sideFinEvery === SKELETON.sideFinPhase && i < n * SKELETON.sideFinUntil && r > SKELETON.sideFinMinR
}
export function hasSpeckle(skin: Skin, i: number): boolean {
  return !!skin.speckle && (i * 7919) % skin.speckle.every === 0
}

// ── colour helpers (cached: the render asks for the same few shades every frame) ─────────────────────────────
const SHADE = new Map<string, string>()
function rgb(hex: string): [number, number, number] {
  const n = parseInt(hex.slice(1), 16)
  return [n >> 16, (n >> 8) & 255, n & 255]
}
export function lighten(hex: string, k: number): string {
  const key = hex + '+' + k
  let s = SHADE.get(key)
  if (!s) {
    const [r, g, b] = rgb(hex)
    s = `rgb(${(r + (255 - r) * k) | 0},${(g + (255 - g) * k) | 0},${(b + (255 - b) * k) | 0})`
    SHADE.set(key, s)
  }
  return s
}
export function darken(hex: string, k: number): string {
  const key = hex + '-' + k
  let s = SHADE.get(key)
  if (!s) {
    const [r, g, b] = rgb(hex)
    s = `rgb(${(r * (1 - k)) | 0},${(g * (1 - k)) | 0},${(b * (1 - k)) | 0})`
    SHADE.set(key, s)
  }
  return s
}
// the head's two gradient stops: default skin = pale element tint (so element marks read on it), else the skin's head
export function headStops(skin: Skin, element: Element | null): [string, string] {
  const ec = elementColor(element)
  if (skin.head === 'element') return [lighten(ec, 0.75), lighten(ec, element ? 0.35 : 0)]
  return [lighten(skin.head, 0.35), lighten(skin.head, 0.08)]
}
export function eyeColor(element: Element | null): string {
  return element ? lighten(ELEM_COLOR[element], 0.25) : HOT
}
