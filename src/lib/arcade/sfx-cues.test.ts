// M494 s3 (+ s3b dewdrop): the cabinets' new SFX event edges + every event the 5 cabinets play has its sounds.json row.
// Run: npx tsx src/lib/arcade/sfx-cues.test.ts
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import registry from '@/app/shimmer/open/shared/sounds.json'
import { fellTo, crossed, stepUp, muddied, wearingOff, isCombo } from './sfx-cues'

let n = 0
const t = (name: string, f: () => void) => { f(); n++; console.log(`ok ${name}`) }

t('fellTo fires once on the frame the level reaches the line, and again only after it climbs back over', () => {
  assert.equal(fellTo(30, 23, 22), false)
  assert.equal(fellTo(23, 22, 22), true)
  assert.equal(fellTo(22, 15, 22), false) // already under: no chatter
  assert.equal(fellTo(15, 61, 22), false) // a core refills it
  assert.equal(fellTo(61, 20, 22), true)  // the next drain warns again
})
t('crossed fires on the frame a clock passes the mark, never before or after', () => {
  assert.equal(crossed(114.9, 115.01, 115), true)
  assert.equal(crossed(114, 114.9, 115), false)
  assert.equal(crossed(115.01, 116, 115), false)
})
t('stepUp fires on a new whole level above the run max, not on a fraction or a return trip', () => {
  assert.deepEqual(stepUp(0.9, 0), [false, 0])
  assert.deepEqual(stepUp(1.02, 0), [true, 1])
  assert.deepEqual(stepUp(0.5, 1), [false, 1]) // swam back up: no cue
  assert.deepEqual(stepUp(1.9, 1), [false, 1])
  assert.deepEqual(stepUp(2.0, 1), [true, 2])
})
t('muddied fires only when the board gains a mixed cell', () => {
  const m = (...v: string[]) => new Map(v.map((x, i) => [String(i), x])).values()
  assert.equal(muddied(m('red', 'blue'), m('red', 'mixed')), true)
  assert.equal(muddied(m('mixed'), m('mixed', 'red')), false)
  assert.equal(muddied(m('mixed', 'mixed'), m('mixed')), false) // a turn that clears mud is not mud
  assert.equal(muddied(null, m('mixed')), true)
})
t('wearingOff fires once as a bloom enters its last seconds, never on a wiped clock, again after a fresh bloom', () => {
  assert.equal(wearingOff(1.52, 1.49, 1.5), true)
  assert.equal(wearingOff(1.49, 1.4, 1.5), false) // already in the tail: no chatter
  assert.equal(wearingOff(4, 0, 1.5), false) // a lost life / new warren zeroes the clock: not a wear-off
  assert.equal(wearingOff(0.02, 0, 1.5), false) // ran out: the end, not the warning
  assert.equal(wearingOff(6.5, 6.45, 1.5), false) // a fresh bloom
  assert.equal(wearingOff(1.51, 1.5, 1.5), true) // the refilled clock warns again
})
t('isCombo fires from the second Moglin of one bloom', () => {
  assert.equal(isCombo(true, 1), false)
  assert.equal(isCombo(true, 2), true)
  assert.equal(isCombo(true, 4), true)
  assert.equal(isCombo(false, 3), false) // no Moglin this frame
})

// every sfx Id a cabinet declares that has a row is a row; and every row of the cabinet is an Id the cabinet can play
const rows = (registry as unknown as { id: string; area?: string }[])
for (const g of ['atherdash', 'gravitar', 'driftling', 'squall', 'rekindle', 'dewdrop']) {
  t(`${g}: its lib/sfx.ts declares every arcade-${g}-* row as an event and plays takes`, () => {
    const src = readFileSync(join(process.cwd(), 'src/app', g, 'lib/sfx.ts'), 'utf8')
    const ids = new Set([...(src.match(/type Id = ([^\n]+)/)?.[1] ?? '').matchAll(/'([a-z-]+)'/g)].map(m => m[1]))
    const want = rows.filter(r => r.area === `arcade-${g}`).map(r => r.id.slice(`arcade-${g}-`.length))
    assert.ok(want.length >= 7, `${g} has its rows`)
    for (const e of want) assert.ok(ids.has(e), `${g} declares '${e}'`)
    assert.match(src, new RegExp(`takes: '${g}'`))
    const page = readFileSync(join(process.cwd(), 'src/app', g, 'page.tsx'), 'utf8')
    for (const e of want) assert.match(page, new RegExp(`sfx\\.play\\([^)]*'${e}'`), `${g} page plays '${e}'`)
  })
}
console.log(`${n} passed`)
