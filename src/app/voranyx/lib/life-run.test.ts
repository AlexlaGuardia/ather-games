// M544 s3: one dive of a named life (life-run.ts) + the sim's life-game hooks (cap, gain, seeds, cause, niche).
// Run: npx tsx src/app/voranyx/lib/life-run.test.ts
import * as R from './life-run'
import * as L from './lives'
import * as W from './wheel'
import { makeWorld, player, tick, START_MASS, BASE_MASS, SEED_MASS, type TickEvents } from './voranyx'

let pass = 0, fail = 0
const ok = (name: string, c: boolean) => { if (c) pass++; else { fail++; console.log('FAIL', name) } }
const ev = (gain: number, seedEls: TickEvents['seedEls'] = []) => ({ gain, seedEls })

// ---- hatch -> dive spec ----
let a = L.newAccount()
const h = L.hatch(a, 0, 'Ossel', 'water', 1000)
ok('hatch ok', h.ok)
if (h.ok) a = h.a
const life = a.slots[0]!
const d = R.diveOf(life)
ok('dive: start mass 16 with no shed', d.startMass === START_MASS)
ok('dive: cap 300 with no shed', d.cap === W.BASE_CAP)
ok('dive: niche water', d.niche === 'water')

// ---- the return chip + 3 s sink ----
let r = R.newRun(0, 10, 16)
ok('no return chip at 59.9 s', !R.returnShown(r, 69.9))
ok('return chip at 60 s', R.returnShown(r, 70))
ok('a sink cannot start before 60 s', R.startSink(r, 50).sinkAt === null)
r = R.startSink(r, 75)
ok('sink started', R.sinking(r) && r.sinkAt === 75)
ok('chip gone while sinking', !R.returnShown(r, 76))
ok('sink not done at 2.9 s', !R.sinkDone(r, 77.9))
ok('sink done at 3 s', R.sinkDone(r, 78))
ok('sink progress half way', Math.abs(R.sinkProgress(r, 76.5) - 0.5) < 1e-9)

// ---- intake -> pips -> points banked only on a return ----
let run = R.newRun(0, 0, 16)
for (let i = 0; i < 20; i++) run = R.feed(run, ev(SEED_MASS, ['storm']), 16 + i * 3)
ok('intake 60 counted', run.intake === 60)
ok('seeds counted by element', run.seeds.storm === 20)
ok('one pip = 20% of cap 300 = 60', R.runPips(run, life) === 1)
const back = L.endRunReturn(a, 0, R.resultOf(run, 61))
ok('a return banks the run point', back.slots[0]!.wheel.points === 1 + life.wheel.points)
ok('a return counts the run', back.slots[0]!.runs === 1)
ok('a return banks the seeds', back.slots[0]!.wheel.ateSeeds.storm === 20)
const fell = L.endRunFall(back, 0, R.resultOf(run, 61), R.causeOf('rival'), 5000)
ok('a fall empties the slot', fell.slots[0] === null)
ok('a fall writes the card, cause rival', fell.memorial[0]?.cause === 'rival' && fell.memorial[0]?.name === 'Ossel')
ok('the edge is a sleeping giant', R.causeOf('edge') === 'giant')
// s3b: the card's cause is the sim's cause, never a fixed string: a rival strike and an edge fall write different cards
ok('a rival strike is a rival', R.causeOf('rival') === 'rival')
const gEdge = L.endRunFall(back, 0, R.resultOf(run, 61), R.causeOf('edge'), 6000)
ok('two falls keep their own causes', fell.memorial[0]?.cause === 'rival' && gEdge.memorial[0]?.cause === 'giant')
// s3b: the return countdown
ok('return countdown 60 at the dive', R.returnIn(R.newRun(0, 100, 16), 100) === 60)
ok('return countdown 18 at 42.5 s', R.returnIn(R.newRun(0, 100, 16), 142.5) === 18)
ok('return countdown 0 once open', R.returnIn(R.newRun(0, 100, 16), 160) === 0 && R.returnShown(R.newRun(0, 100, 16), 160))

// ---- the sim: arcade untouched, life dive capped and coloured ----
const arc = makeWorld(42)
ok('arcade world: no cap, no niche', arc.cap === undefined && arc.niche === undefined)
ok('arcade player starts blank at 16', player(arc)!.mass === START_MASS && player(arc)!.element === null)
const lw = makeWorld(42, 6, { startMass: 24, cap: 30, niche: 'earth' })
const p = player(lw)!
ok('life world: start mass from the wheel', p.mass === 24 && p.peak === 24)
ok('life world: wears its niche from the start', p.element === 'earth')
// AI the same as the arcade's for the same seed (the dive only changes the player)
ok('same rivals as the arcade seed', JSON.stringify(arc.wyrms.slice(1).map((s) => [s.x, s.y, s.mass])) === JSON.stringify(lw.wyrms.slice(1).map((s) => [s.x, s.y, s.mass])))
// feed it 4 seeds (12 mass) past its cap of 30: gain counts all 12, mass stops at 30
for (const k of [6, 10, 14, 18]) lw.food.push({ x: p.x + Math.cos(p.angle) * k, y: p.y + Math.sin(p.angle) * k, kind: 'seed', element: 'mana' })
const e = tick(lw, 0.016)
ok(`gain counts gross intake (${e.gain})`, e.gain >= 12 - 1e-6)
ok(`mass capped at 30 (${p.mass})`, p.mass <= 30 + 1e-9)
ok('seed elements reported', e.seedEls.filter((x) => x === 'mana').length === 4)
ok('a later seed never repaints the niche', p.element === 'earth')
// starve to the thread: the niche stays
p.mass = p.grown = BASE_MASS + 0.005; p.hunger = 99
tick(lw, 0.016)
ok('fading to the thread keeps the niche', p.element === 'earth')
// the arcade still blanks
const ap = player(arc)!
ap.mass = ap.grown = BASE_MASS + 0.005; ap.hunger = 99; ap.element = 'mana'
tick(arc, 0.016)
ok('arcade fades to blank', ap.element === null)
// edge fall reports `edge`
const ew = makeWorld(7, 0, { startMass: 16, cap: 300, niche: 'mana' })
const ep = player(ew)!
ep.x = ew.radius + 40; ep.y = 0
const ee = tick(ew, 0.016)
ok('edge fall cause', ee.died && ee.cause === 'edge')
// s3b: a head into a rival's body reports `rival` (-> `struck a rival`), not the edge
const rw = makeWorld(7, 1, { startMass: 16, cap: 300, niche: 'mana' })
const rp = player(rw)!
const rv = rw.wyrms.find((x) => !x.isPlayer && x.alive)
if (rv) { // lay the rival's body out as a still line well clear of the edge, the player's head on its middle
  rv.trail = Array.from({ length: 80 }, (_, i) => (i % 2 === 0 ? 200 + 6 * (i >> 1) : 0)); rv.x = 200; rv.y = 0
  rp.x = rv.trail[40]; rp.y = 0
}
const re = tick(rw, 0.016)
ok(`rival strike cause (${re.cause})`, !!rv && re.died && re.cause === 'rival' && R.causeOf(re.cause) === 'rival')

console.log(`life-run: ${pass} passed, ${fail} failed`)
if (fail) process.exit(1)
