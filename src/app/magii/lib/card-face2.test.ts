// M359 s2 card face guard — run: npx tsx src/app/magii/lib/card-face2.test.ts
// Every card in every deck must resolve to a real rune chip + element emblem on disk, C art keys must
// point at files that exist (and never at the old flux-dev /magii/spirits PNGs), and the flag stays OFF
// unless asked for.

import { existsSync, readFileSync } from 'fs'
import { join } from 'path'
import { COLLECTIONS, type Element } from './data'
import { C_ART, cardArt, chipSrc, emblemSrc, parseCards2, artKey } from './card-face2'

const PUB = join(__dirname, '../../../../public')
const ICONS = join(__dirname, '../../../../docs/looks/m359-emblems-2026-12-02/icons')
let pass = 0, fail = 0
const ok = (c: boolean, m: string) => { if (c) pass++; else { fail++; console.error('FAIL', m) } }

const ELS: Element[] = ['Mana', 'Storm', 'Earth', 'Water']
for (const el of ELS) {
  const f = join(PUB, emblemSrc(el))
  ok(existsSync(f), `emblem file ${f}`)
  // the shipped emblem IS the picked B seal, byte for byte
  ok(existsSync(f) && readFileSync(f, 'utf8') === readFileSync(join(ICONS, `element-${el.toLowerCase()}.svg`), 'utf8'), `emblem ${el} == picked B seal`)
}

const runes = new Set<string>()
const keys = new Set<string>()
let cards = 0
for (const c of COLLECTIONS) for (const slot of c.collection.runes) {
  runes.add(slot.rune)
  for (const sp of slot.spirits) { keys.add(artKey(sp, slot.element)); cards += 4 }
}
ok(cards === 96 * COLLECTIONS.length, `96 cards per deck (${cards})`)
for (const r of runes) {
  const f = join(PUB, chipSrc(r))
  ok(existsSync(f), `chip file for ${r}: ${f}`)
  const src = join(ICONS, `rune-${chipSrc(r).split('chip-')[1]}`)
  ok(existsSync(f) && readFileSync(f, 'utf8') === readFileSync(src, 'utf8'), `chip ${r} == picked R1 chip`)
}
ok(chipSrc('Metallurgy') === '/open/icons/chip-metalergy.svg', 'Metallurgy -> canon Metalergy chip')

for (const k of C_ART) {
  const [sp, el] = k.split('_')
  const p = cardArt(sp, (el[0].toUpperCase() + el.slice(1)) as Element)
  ok(p !== null && existsSync(join(PUB, p)), `C art on disk for ${k}`)
  ok(p !== null && !p.includes('/magii/spirits'), `C art ${k} is not old flux-dev art`)
  ok(keys.has(k), `C art ${k} is a card in some deck`)
}
ok(cardArt('frog', 'Water') === null, 'missing art -> placeholder (null), no fallback')

ok(!parseCards2('').on, 'flag default OFF')
ok(!parseCards2('?cards2=0').on, 'cards2=0 OFF')
ok(parseCards2('?cards2=1').on && !parseCards2('?cards2=1').coins, 'cards2=1 on, runes-only corners by default')
ok(parseCards2('?cards2=1&cardcoins=1').coins, 'cardcoins=1 adds coins')
ok(!parseCards2('?cardcoins=1').coins, 'cardcoins alone does nothing')

const missing = [...keys].filter(k => !C_ART.has(k)).sort()
console.log(`art: ${keys.size} spirit x element faces across ${COLLECTIONS.length} decks, ${C_ART.size} have C art, ${missing.length} missing: ${missing.join(' ')}`)
console.log(`card-face2: ${pass} pass, ${fail} fail`)
if (fail) process.exit(1)
