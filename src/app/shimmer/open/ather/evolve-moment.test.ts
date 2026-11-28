// M254 s1: the evolution moment plays ONCE as her save flips her form, holds her old look to the peak, then her form for good.
// Run: npx tsx src/app/shimmer/open/ather/evolve-moment.test.ts
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { EVOLVE, EVOLVE_PEAK, EVOLVE_TOTAL, _resetEvolve, beginEvolve, evolveLook, evolveProbe, evolveT, holdsOldLook, phaseAt } from './evolve-moment'

let fails = 0, n = 0
const ok = (c: boolean, m: string) => { n++; if (!c) { fails++; console.log('FAIL ' + m) } }
const near = (a: number, b: number, e = 1e-6) => Math.abs(a - b) < e

// the clock
ok(near(EVOLVE_TOTAL, EVOLVE.build + EVOLVE.burst + EVOLVE.settle) && EVOLVE_TOTAL >= 2 && EVOLVE_TOTAL <= 3, `the moment is 2-3 s (${EVOLVE_TOTAL})`)
ok(EVOLVE_PEAK > 0.8 && EVOLVE_PEAK < EVOLVE_TOTAL - 1, `the peak sits after a build and before a settle (${EVOLVE_PEAK})`)

// once: begun, a second begin while it plays is ignored; a reload (fresh store) has no moment
_resetEvolve()
ok(evolveT('p0', 0) === null, 'no moment before one is begun (a load never plays one)')
ok(beginEvolve('p0', 'water', 1000) === true, 'the flip begins her moment')
ok(beginEvolve('p0', 'water', 1500) === false, 'a second begin while it plays is ignored')
ok(evolveProbe().plays.p0 === 1, `the probe counts ONE play (${evolveProbe().plays.p0})`)
ok(beginEvolve('', 'water', 1000) === false, 'no id, no moment')

// the hold: her old look while the shell builds, her form from the peak on
const tBuild = evolveT('p0', 1000 + 500), tPeak = evolveT('p0', 1000 + EVOLVE_PEAK * 1000 + 1)
ok(tBuild != null && near(tBuild, 0.5) && holdsOldLook(tBuild) && phaseAt(tBuild) === 'build', `building at 0.5 s holds her old look (${tBuild})`)
ok(tPeak != null && !holdsOldLook(tPeak) && phaseAt(tPeak) === 'burst', `past the peak she shows her form (${tPeak}, ${phaseAt(tPeak)})`)
ok(phaseAt(EVOLVE.build + EVOLVE.burst + 0.1) === 'settle', 'then she settles')
ok(!holdsOldLook(null), 'no moment = never holds (M255: her form, always)')
const tEnd = evolveT('p0', 1000 + EVOLVE_TOTAL * 1000 + 1)
ok(tEnd === null && evolveProbe().phase.p0 === 'done', `over after ${EVOLVE_TOTAL} s, phase done (${evolveProbe().phase.p0})`)
ok(evolveT('p0', 1000 + EVOLVE_TOTAL * 1000 + 50) === null, 'and stays over (no replay)')

// the look: shell builds and closes, flash peaks at the peak, her body springs back to exactly 1 at the end
const a = evolveLook(0), b = evolveLook(EVOLVE_PEAK - 0.001), c = evolveLook(EVOLVE_PEAK + EVOLVE.burst * 0.5), d = evolveLook(EVOLVE_TOTAL - 0.0001)
ok(a.shellO < 0.05 && b.shellO > 0.7, `the shell builds from nothing to bright (${a.shellO.toFixed(2)} -> ${b.shellO.toFixed(2)})`)
ok(b.core > 0.95 && a.core < 0.01, `the white flash is at the peak (${b.core.toFixed(2)})`)
ok(c.ringR > 0.5 && c.ringO > 0.2 && a.ringO === 0, `the burst ring flies out after the peak (r ${c.ringR.toFixed(2)}, o ${c.ringO.toFixed(2)})`)
ok(b.body < 0.9 && c.body > b.body, `she shrinks into the shell, then springs out (${b.body.toFixed(2)} -> ${c.body.toFixed(2)})`)
ok(near(d.body, 1, 0.005) && d.shellO < 0.01 && d.ringO < 0.05, `she settles at full size, the light gone (body ${d.body.toFixed(3)})`)
let maxBody = 0; for (let t = EVOLVE_PEAK; t < EVOLVE_TOTAL; t += 0.01) maxBody = Math.max(maxBody, evolveLook(t).body)
ok(maxBody > 1.05 && maxBody < 1.2, `a small overshoot as she lands in her form (${maxBody.toFixed(3)})`)

// the wiring: the two places her save flips her form begin the moment BEFORE the save write; every drawer holds via the hook
const src = (f: string) => readFileSync(join(__dirname, f), 'utf8')
const talk = src('spirit-talk.tsx'), model = src('spirit-model.tsx')
const feed = talk.slice(talk.indexOf('export function feedSpirit'), talk.indexOf('export function SpiritPanel'))
ok(feed.indexOf('beginEvolve(id, r.evolved)') > 0 && feed.indexOf('beginEvolve(id, r.evolved)') < feed.indexOf('setPots('), 'feedSpirit begins her moment before it saves her form')
ok(/beginEvolve\(id, r\.evolved\); setPots\(/.test(talk), 'the panel\'s settleForm begins her moment before it saves her form')
ok(/SpiritAvatar sp=\{sp\} look=\{look\}[^>]*id=\{id\}/.test(talk), 'the panel avatar is told whose moment to play')
ok((model.match(/useEvolveLook\(id, look\)/g) ?? []).length === 2, 'SpiritOnPlanter + SpiritAvatar both hold through useEvolveLook')
ok((model.match(/<EvolveFx id=\{evo\}/g) ?? []).length === 2 && (model.match(/<EvolveBody id=\{evo\}>/g) ?? []).length === 2, 'rigged + unrigged models both draw the moment')
ok(!/beginEvolve/.test(src('grimoire-book.ts')) && !/beginEvolve/.test(src('spirit-keeper-look.ts')), 'nothing on the load path begins a moment')

console.log(`${n - fails}/${n} pass`)
process.exit(fails ? 1 : 0)
