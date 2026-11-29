// BETA M294 s1: the shimmer entry + reader. Run: npx tsx src/app/shimmer/open/shared/shimmer.test.ts
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { cleanShimmer, cleanShimmers, doneCount, hexHsv, isSlot, shimmerFor, SHIMMER_DEFAULT, GLOW_I_MAX } from './shimmer'
import { GALLERY } from '../../dev/editors/spirit-gallery'
import { sizeSlot } from '../../dev/editors/gallery-size'
import { AWAKENED_FORMS, formLook } from '../ather/spirit-models'
import { MANAMAL_MODELS, type ManamalModelId } from './manamal-models'

let pass = 0, fail = 0
const ok = (c: boolean, m: string) => { if (c) pass++; else { fail++; console.log('FAIL', m) } }

// cleaning: bad input -> default, out-of-range -> clamped, hex lowered
ok(JSON.stringify(cleanShimmer(null)) === JSON.stringify(SHIMMER_DEFAULT), 'null -> default')
const c = cleanShimmer({ mode: 'shift', body: '#ABCDEF', amt: 3, shift: -1, glow: 'red', glowI: 99, done: 'yes', extra: 1 })
ok(c.mode === 'shift', 'mode shift kept')
ok(c.body === '#abcdef', 'hex lowered')
ok(c.amt === 1 && c.shift === 0, 'amt / shift clamped to 0-1')
ok(c.glow === SHIMMER_DEFAULT.glow, 'bad hex -> default')
ok(c.glowI === GLOW_I_MAX, 'glowI clamped')
ok(c.done === false, 'done only on true')
ok(!('extra' in c), 'unknown fields dropped')
ok(cleanShimmer({ mode: 'evil' }).mode === 'replace', 'unknown mode -> replace')
ok(cleanShimmer({ done: true }).done === true, 'done true kept')

// slots: every key the gallery can make is a slot; junk is not
const slots = [
  ...GALLERY.flatMap(r => {
    if (r.aw) return AWAKENED_FORMS[r.aw.look] ? [sizeSlot({ kind: 'awakened', name: r.aw.look })] : []
    if (r.el) { const l = formLook(r.sp, r.el); return l ? [sizeSlot({ kind: 'form', name: l.name })] : [] }
    return [sizeSlot({ kind: 'base', sp: r.sp })]
  }),
  ...(Object.keys(MANAMAL_MODELS) as ManamalModelId[]).map(id => sizeSlot({ kind: 'manamal', id })),
]
ok(slots.length > 20, `gallery makes slots (${slots.length})`)
for (const s of slots) ok(isSlot(s), `gallery slot is a slot: ${s}`)
for (const bad of ['', 'x:y', 'base:', '../../etc', 'base:a/b', 'manamal:' + 'z'.repeat(60), 42, null]) ok(!isSlot(bad), `not a slot: ${String(bad)}`)

// the file: unknown keys dropped, entries cleaned
const all = cleanShimmers({ 'base:vulnyx': { done: true }, 'manamal:sporeling': { amt: 0.5 }, 'nope': {}, 'form:x/y': {} })
ok(Object.keys(all).join() === 'base:vulnyx,manamal:sporeling', 'cleanShimmers keeps slots only')
ok(doneCount(all, ['base:vulnyx', 'manamal:sporeling', 'base:other']) === 1, 'doneCount')
ok(cleanShimmers([1, 2]) && Object.keys(cleanShimmers([1, 2])).length === 0, 'array -> empty')

// the shipped file reads clean, and the reader agrees with it
const FILE = JSON.parse(readFileSync(join(__dirname, 'shimmers.json'), 'utf-8'))
ok(JSON.stringify(cleanShimmers(FILE)) === JSON.stringify(FILE), 'shimmers.json is already clean (the route writes it cleaned)')
for (const k of Object.keys(FILE)) ok(JSON.stringify(shimmerFor(k)) === JSON.stringify(FILE[k]), `shimmerFor(${k})`)
ok(shimmerFor('base:no-such-spirit') === null, 'unsaved -> null')

// hsv
const [h1, s1, v1] = hexHsv('#ff0000'); ok(h1 === 0 && s1 === 1 && v1 === 1, 'red hsv')
const [h2] = hexHsv('#00ff00'); ok(Math.abs(h2 - 1 / 3) < 1e-9, 'green hue 1/3')
const [h3] = hexHsv('#0000ff'); ok(Math.abs(h3 - 2 / 3) < 1e-9, 'blue hue 2/3')
const [, s4] = hexHsv('#808080'); ok(s4 === 0, 'grey s 0')

console.log(`shimmer.test: ${pass} pass, ${fail} fail`)
if (fail) process.exit(1)
