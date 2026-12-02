// M359 s2: the new Magii card face (behind ?cards2=1, default OFF). Pure data + flag parsing so a
// tsx test can hold it; the component lives in ../card-face2.tsx.
//
// Art = direction C (Living Light): flux-KONTEXT-PRO restyles of the locked canon base forms
// (commercial licence), one per spirit x element, at /magii/c/<spirit>_<element>.webp. A card whose
// art is not made yet gets a clean code-drawn placeholder; it NEVER falls back to the old
// /magii/spirits flux-dev PNGs (non-commercial).
// Corners = the M359 emblem set Alex picked 12-02 (B stone-coin element seals + R1 rune chips),
// shared with the game at /open/icons/emblem-<element>.svg and /open/icons/chip-<rune>.svg.

import type { Element } from './data'

/** spirit_element keys that have C-style art on disk (public/magii/c). Add a key when its webp lands. */
export const C_ART: ReadonlySet<string> = new Set([
  'turtle_mana', 'owl_mana', 'fox_storm', 'axolotl_earth', 'waterbear_water', 'owl_water',
])

export function artKey(spirit: string, element: Element): string {
  return `${spirit.toLowerCase()}_${element.toLowerCase()}`
}

/** C art path, or null = draw the placeholder. */
export function cardArt(spirit: string, element: Element): string | null {
  const k = artKey(spirit, element)
  return C_ART.has(k) ? `/magii/c/${k}.webp` : null
}

// The build's deck spells one rune 'Metallurgy'; the canon rune (runes.md, letter-metalergy.svg) is Metalergy.
const CHIP_FILE: Record<string, string> = { metallurgy: 'metalergy' }

export function chipFile(rune: string): string {
  const r = rune.toLowerCase()
  return CHIP_FILE[r] ?? r
}

export function chipSrc(rune: string): string {
  return `/open/icons/chip-${chipFile(rune)}.svg`
}

export function emblemSrc(element: Element): string {
  return `/open/icons/emblem-${element.toLowerCase()}.svg`
}

/** Light fill for the outlined ELEMENT word, per canon colour (Mana violet, Storm gold, Earth green, Water blue). */
export const WORD_FILL: Record<Element, string> = {
  Mana: '#e4d9ff',
  Storm: '#fff1c4',
  Earth: '#c9f5e3',
  Water: '#d6e7ff',
}

export interface Cards2Flags { on: boolean; coins: boolean }

/** ?cards2=1 turns the new face on; &cardcoins=1 adds the element coins in the other two corners. */
export function parseCards2(search: string): Cards2Flags {
  const q = new URLSearchParams(search)
  const on = q.get('cards2') === '1'
  return { on, coins: on && q.get('cardcoins') === '1' }
}
