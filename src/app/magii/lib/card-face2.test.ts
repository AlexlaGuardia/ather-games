// M359 s2 card face guard — run: npx tsx src/app/magii/lib/card-face2.test.ts
// Every card in every deck must resolve to a real rune chip + element emblem on disk, C art keys must
// point at files that exist (and never at the old flux-dev /magii/spirits PNGs), and the flag stays OFF
// unless asked for.

import { existsSync, readFileSync } from 'fs'
import { join } from 'path'
import { COLLECTIONS, type Element } from './data'
import { C_ART, cardArt, chipSrc, emblemSrc, parseCards2, artKey, CURSIVE_M } from './card-face2'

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
ok(cardArt('frog', 'Mana') === null, 'missing art -> placeholder (null), no fallback')
// s3: the art map is COMPLETE: every spirit x element a deck can deal has C art, so a dealt hand never shows a placeholder
for (const k of keys) ok(C_ART.has(k), `s3: deck face ${k} has C art`)
ok(C_ART.size === keys.size, `s3: C art = exactly the dealt faces (${C_ART.size} vs ${keys.size})`)
// s3 back: the baked cursive M path (Great Vibes OFL glyph) is one closed path inside its viewBox
{
  const [vx, vy, vw, vh] = CURSIVE_M.viewBox.split(' ').map(Number)
  const nums = CURSIVE_M.d.match(/-?\d+/g)!.map(Number)
  // x y pairs (H takes one x: drop those first); y is flipped because the path is drawn with scale(1,-1)
  const pairs = [...CURSIVE_M.d.replace(/H-?\d+/g, '').matchAll(/(-?\d+) (-?\d+)/g)].map(m => [Number(m[1]), -Number(m[2])])
  const xs = pairs.map(q => q[0]), ys = pairs.map(q => q[1])
  ok(CURSIVE_M.d.startsWith('M') && CURSIVE_M.d.trim().endsWith('Z') && nums.length > 200, 'cursive M: one closed glyph path')
  ok(Math.min(...xs) >= vx && Math.max(...xs) <= vx + vw && Math.min(...ys) >= vy && Math.max(...ys) <= vy + vh, 'cursive M inside its viewBox')
}

ok(parseCards2('').on && !parseCards2('').coins, 'flag default ON (Alex 12-03), no coins')
ok(parseCards2('?feel2=1').on, 'other params leave it on')
ok(!parseCards2('?cards2=false').on && !parseCards2('?cards2=off').on, 'cards2=false/off OFF')
ok(!parseCards2('?cards2=0').on, 'cards2=0 OFF')
ok(parseCards2('?cards2=1').on && !parseCards2('?cards2=1').coins, 'cards2=1 on, runes-only corners by default')
ok(parseCards2('?cards2=1&cardcoins=1').coins, 'cardcoins=1 adds coins')
ok(parseCards2('?cardcoins=1').coins, 'cardcoins=1 alone adds coins (the face is on by default)')
ok(!parseCards2('?cards2=0&cardcoins=1').coins, 'cards2=0 + cardcoins: old faces, no coins')

const missing = [...keys].filter(k => !C_ART.has(k)).sort()
console.log(`art: ${keys.size} spirit x element faces across ${COLLECTIONS.length} decks, ${C_ART.size} have C art, ${missing.length} missing: ${missing.join(' ')}`)
console.log(`card-face2: ${pass} pass, ${fail} fail`)
if (fail) process.exit(1)
