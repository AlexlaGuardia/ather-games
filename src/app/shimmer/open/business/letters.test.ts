// business/letters.ts: every rune has a seat per canon, a cut takes the recipe + fee, Scatter needs a blueprint,
// Idony inscribes blank vessels (never Greg's glove), the word's letters come out of the bag.
import { RUNES } from '../../play3d/birth/runes.data'
import { RUNE_SEATS, SEATS, SCATTER, lettersAt, smithRows, recipeOf, cut, canCut, letterItem, imbuable, wordsFor, imbue, CUT_FEE, IMBUE_FEE, lightsFor } from './letters'
import { newInv, give, countOf, itemDef, type Inv } from '../shared/inventory'
import { existsSync } from 'node:fs'
import { TRADE_POOL } from '../../play3d/scroll-market'
import { newLoadout } from '../shared/loadout'
import { BLANKSTONE, CRYSTAL_ITEM } from '../ather/prospecting'

let pass = 0, fail = 0
const ok = (c: boolean, m: string) => { if (c) pass++; else { fail++; console.log('  FAIL', m) } }

ok(RUNES.every(r => (RUNE_SEATS[r.id] ?? []).length > 0), 'every rune has a runesmith seat (schools.md: "Every rune now has a seat")')
ok(['magma', 'tempest', 'star'].every(r => RUNE_SEATS[r].length === 2), 'the three overlap runes cut at either seat')
ok(RUNE_SEATS.illuminate.join() === 'wind' && RUNE_SEATS.manalic.join() === 'enchant', 'Illuminate at Galecrest, Manalic at the Citadel')
ok(SEATS.star.place === 'star-temple' && SEATS.earth.place === 'the-moldy-boulder', 'Star = the Star Temple on the peak; Earth is the Cairn behind the Moldy Boulder')
ok(lettersAt('fire').join() === 'star,tempest,magma', `Redstair cuts ${lettersAt('fire').join()}`)
const stock = (inv: Inv, rune: string, k = 1) => { let o = inv; for (const x of recipeOf(rune)) o = give(o, x.id, x.n * k).inv; return o }
ok(recipeOf('magma').map(x => x.id).join() === [BLANKSTONE, CRYSTAL_ITEM.raw, CRYSTAL_ITEM.earth].join(), 'a Magma letter: Blankstone + raw shards + an earth crystal')
let inv = stock(newInv(), 'magma')
ok(!canCut(inv, 1500, 'water', 'magma').ok, 'the Water School does not cut Magma')
ok(!canCut(newInv(), 1500, 'fire', 'magma').ok, 'no material, no letter')
ok(!canCut(inv, CUT_FEE - 1, 'fire', 'magma').ok, 'short of the fee, no letter')
const c = cut(inv, 1500, 'earth', 'magma')
ok(c.ok && countOf(c.inv, letterItem('magma')) === 1 && c.marks === 1500 - CUT_FEE && countOf(c.inv, BLANKSTONE) === 0, 'a cut takes the recipe + fee and gives the letter')
ok([...SCATTER].every(r => !canCut(stock(newInv(), r), 1e6, RUNE_SEATS[r][0], r, false).ok), 'a Scatter letter needs its blueprint')
ok(canCut(stock(newInv(), 'dust'), 1e6, 'earth', 'dust', true).ok, 'with the blueprint, the Cairn cuts Dust')
// Idony
const l = newLoadout()
ok(imbuable(l).map(v => v.id).join() === 'starter-bracelet', "Idony inscribes Greg's bracelet; Greg's glove stays earned")
const w = wordsFor('bracelet').find(x => x.letters.length === 1)!
ok(!!w, `a one-letter tactical word exists (${w?.name})`)
const noLetter = imbue(l, newInv(), 1500, 'starter-bracelet', w.id)
ok(!noLetter.ok, 'no letter, no imbue')
const withLetter = give(newInv(), letterItem(w.letters[0]), 1).inv
const im = imbue(l, withLetter, 1500, 'starter-bracelet', w.id)
ok(im.ok && im.loadout.vessels.find(v => v.id === 'starter-bracelet')!.word === w.id && countOf(im.inv, letterItem(w.letters[0])) === 0 && im.marks === 1500 - IMBUE_FEE, 'the imbue sets the word, spends the letter + fee')
ok(!imbue(l, withLetter, 1500, 'starter-glove', w.id).ok, "Greg's glove refused")
ok(CUT_FEE + IMBUE_FEE <= 1500, 'a new keeper can afford their birth word out of the emergency fund')
ok(lightsFor([w.letters[0]], w.letters[0]) && !lightsFor(['freeze'], 'magma'), 'lights on the birth rune; off-lane stays dark')
// M406 (0ade1448, 12-03) shelved moves: 17 live tacticals now (was >20). A bracelet takes EVERY live tradeable tactical, no more, no fewer
const liveTac = TRADE_POOL.filter(m => m.tier === 'tactical')
ok(wordsFor('glove').length === 0 && wordsFor('bracelet').length === liveTac.length && liveTac.length === 17 && wordsFor('bracelet').every(w => liveTac.some(m => m.id === w.id)), `a glove takes no cut word (signature words are earned); bracelets take ${wordsFor('bracelet').length} tactical words (the ${liveTac.length} live tacticals)`)
// every rune's letter has its glyph icon on disk (design-briefs/letter-glyphs.md; tools/art/letter_glyphs.py)
for (const r of RUNES) { const d = itemDef(letterItem(r.id)); ok(!!d.icon && existsSync('public' + d.icon), `icon: the ${r.name} letter has no glyph icon`) }
// BETA M32: the birth letter first; folded only in the first errand, only at the seat that cuts it
{ const f = smithRows('fire', 'star', true), d = smithRows('fire', 'star', false), o = smithRows('water', 'star', true)
  ok(f.shown.join() === 'star' && f.folded.length === lettersAt('fire').length - 1 && !f.folded.includes('star'), 'M32: in the errand the smith shows the birth letter alone, the rest folded')
  ok(d.shown[0] === 'star' && d.shown.length === lettersAt('fire').length && !d.folded.length, 'M32: after the errand the birth letter still leads, nothing folds')
  ok(o.shown.join() === lettersAt('water').join() && !o.folded.length, 'M32: a seat that does not cut your letter is the plain list')
  ok(smithRows('fire', null, true).shown.join() === lettersAt('fire').join(), 'M32: no birth rune, the plain list') }
console.log(`letters: ${pass} pass, ${fail} fail`)
if (fail) process.exit(1)
