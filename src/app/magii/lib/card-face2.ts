// M359 s2: the new Magii card face (DEFAULT ON since Alex 12-03; ?cards2=0 = the old faces). Pure data + flag parsing so a
// tsx test can hold it; the component lives in ../card-face2.tsx.
//
// Art = direction C (Living Light): flux-KONTEXT-PRO restyles of the locked canon base forms
// (commercial licence), one per spirit x element, at /magii/c/<spirit>_<element>.webp. A card whose
// art is not made yet gets a clean code-drawn placeholder; it NEVER falls back to the old
// /magii/spirits flux-dev PNGs (non-commercial).
// s3 (Alex 12-02): the ELEMENT word plate is gone (the rune chips carry the element); the back is a cursive M.
// Corners = the M359 emblem set Alex picked 12-02 (B stone-coin element seals + R1 rune chips),
// shared with the game at /open/icons/emblem-<element>.svg and /open/icons/chip-<rune>.svg.

import type { Element } from './data'

/** spirit_element keys that have C-style art on disk (public/magii/c). Add a key when its webp lands. */
// s3: all 28 faces the 3 decks deal (6 from s1b/s2 + 22 by tools/art/magii/card_full_gen.py, fox_water redone in blue).
export const C_ART: ReadonlySet<string> = new Set([
  'axolotl_earth', 'axolotl_water', 'bat_earth', 'bat_mana', 'bat_storm', 'firefly_mana', 'firefly_storm',
  'fox_earth', 'fox_mana', 'fox_storm', 'fox_water', 'frog_earth', 'frog_storm', 'frog_water',
  'hummingbird_mana', 'hummingbird_storm', 'owl_mana', 'owl_storm', 'owl_water', 'rabbit_storm', 'rabbit_water',
  'turtle_earth', 'turtle_mana', 'turtle_storm', 'turtle_water', 'waterbear_earth', 'waterbear_mana', 'waterbear_water',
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

/** M359 s3 card BACK: a big cursive "M", baked from the "M" glyph of Great Vibes (Google Fonts, SIL Open Font License 1.1,
 * Copyright 2015 The Great Vibes Pro Project Authors, github.com/googlefonts/great-vibes): commercial use OK. Baked to one
 * SVG path (font units, y up: draw with scale(1,-1)) so the back needs no font load. viewBox frames the glyph's bounds. */
export const CURSIVE_M = {
  viewBox: '-10 -846 1500 992',
  d: 'M1365 -115Q1350 -113 1324 -108Q1298 -102 1271 -86Q1244 -70 1225 -38Q1206 -5 1206 49Q1206 111 1232 186Q1257 260 1294 341Q1331 422 1365 501Q1392 564 1392 597Q1392 630 1367 630Q1339 630 1284 586Q1228 541 1155 451Q1136 427 1106 384Q1076 342 1042 290Q1008 239 976 186Q943 134 918 90Q894 46 883 20Q870 -11 853 -22Q836 -34 821 -34Q808 -34 799 -27Q789 -20 789 -10Q789 -4 792 0Q798 12 822 55Q846 98 878 169Q910 240 939 334Q948 363 958 401Q967 439 975 480Q983 520 988 556Q994 591 994 613Q994 648 982 664Q970 681 950 681Q928 681 900 662Q872 643 843 607Q793 544 755 490Q717 437 686 384Q654 331 624 271Q593 211 559 136Q525 62 481 -36Q474 -52 458 -59Q441 -66 427 -66Q413 -66 404 -60Q395 -54 398 -43Q420 -8 447 44Q474 97 502 161Q530 225 556 294Q582 363 602 429Q623 495 635 553Q647 611 647 652Q647 729 614 762Q582 795 531 795Q486 795 432 773Q378 751 324 713Q269 675 221 627Q152 558 112 477Q73 396 73 313Q73 257 94 218Q115 179 150 159Q184 139 226 139Q269 139 306 160Q344 182 372 216Q401 251 417 290Q433 328 433 362Q433 391 417 410Q401 429 366 429Q362 429 358 428Q353 428 348 428H345Q338 428 332 430Q326 433 326 437Q326 441 336 446Q347 451 375 451Q420 451 442 424Q465 398 465 357Q465 317 444 275Q424 233 389 197Q354 161 310 139Q267 117 221 117Q167 117 120 142Q74 167 46 214Q18 262 18 328Q18 391 44 452Q70 514 112 568Q153 623 200 665Q252 712 310 746Q368 779 426 798Q483 816 533 816Q607 816 656 772Q704 728 704 630Q704 590 693 538Q682 487 667 436Q652 384 638 344H640Q676 409 704 456Q733 502 762 542Q791 582 827 626Q858 663 898 685Q938 707 975 707Q1008 707 1031 685Q1054 663 1054 610Q1054 604 1054 600Q1054 596 1053 588Q1044 492 1015 400Q986 307 955 213Q986 261 1039 335Q1092 409 1155 488Q1232 584 1298 632Q1364 680 1407 680Q1461 680 1461 614Q1461 589 1452 554Q1442 519 1422 480Q1400 436 1374 378Q1347 321 1323 258Q1299 195 1284 134Q1268 74 1268 23Q1268 -32 1294 -66Q1319 -99 1382 -99H1388Q1403 -99 1403 -105Q1403 -109 1393 -113Q1383 -117 1365 -115Z',
} as const

export interface Cards2Flags { on: boolean; coins: boolean }

/** The new face is ON by default (Alex 12-03); ?cards2=0 (or false/off) = the old faces.
 *  &cardcoins=1 (opt-in) adds the element coins in the other two corners. */
export function parseCards2(search: string): Cards2Flags {
  const q = new URLSearchParams(search)
  const v = q.get('cards2')
  const on = !(v === '0' || v === 'false' || v === 'off')
  return { on, coins: on && q.get('cardcoins') === '1' }
}
