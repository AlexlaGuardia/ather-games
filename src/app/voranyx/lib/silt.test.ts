// M544 s5: the solo Silt in the sim: turn-by-size + coil (§2d table), the 4 rival archetypes, grey patches + sleeping giants.
// Run: npx tsx src/app/voranyx/lib/silt.test.ts
import * as S from './silt'
import * as R from './life-run'
import * as L from './lives'
import * as W from './wheel'
import { makeWorld, player, tick, BASE_MASS, TURN_RATE, type World } from './voranyx'

let pass = 0, fail = 0
const ok = (name: string, c: boolean) => { if (c) pass++; else { fail++; console.log('FAIL', name) } }
const near = (a: number, b: number, e = 0.006) => Math.abs(a - b) <= e
const life = (startMass: number, coil = 0) => makeWorld(7, 6, { startMass, cap: 3000, niche: 'water', coil, sim: S.SILT_SIM })

// the top turn the SIM gives the player: hold a 2.4 rad turn, stasis so the mass holds, read the eased rate
function simTurn(w: World): number {
  const p = player(w)!
  p.stasisT = 99
  for (const s of w.wyrms) if (!s.isPlayer) s.alive = false // nothing to strike
  w.silt!.giants = []; w.silt!.grey = []
  p.x = p.y = 0
  p.target = p.angle + 2.4
  let top = 0
  for (let i = 0; i < 30; i++) { tick(w, 1 / 60); top = Math.max(top, Math.abs(p.angVel)) }
  return top
}

// ---- §2d table, in the sim ----
ok('hatchling 16 turns 3.40', near(simTurn(life(16)), 3.4))
ok('shed-2 start 36 turns 2.95', near(simTurn(life(36)), 2.95))
ok('shed-4 start 80: 2.51, coil 3 3.11', near(simTurn(life(80)), 2.51) && near(simTurn(life(80, 3)), 3.11))
ok('shed-5 start 120: 2.29 without coil', near(simTurn(life(120)), 2.29))
ok('shed-5 start 120: 3.39 with coil 6', near(simTurn(life(120, 6)), 3.39))
ok('mass 300: 1.84, coil 6 2.72', near(simTurn(life(300)), 1.84) && near(simTurn(life(300, 6)), 2.72))
ok('never past 3.4 (coil 6 hatchling)', simTurn(life(16, 6)) <= TURN_RATE + 1e-9)
{
  const arc = makeWorld(7, 6) // the arcade: no hooks, the old top rate at any mass
  const p = player(arc)!; p.mass = p.grown = 300
  for (const s of arc.wyrms) if (!s.isPlayer) s.alive = false
  p.stasisT = 99; p.x = p.y = 0; p.target = p.angle + 2.4
  let top = 0
  for (let i = 0; i < 30; i++) { tick(arc, 1 / 60); top = Math.max(top, Math.abs(p.angVel)) }
  ok('arcade: a 300 serpent still turns 3.40, no silt, no archetypes', near(top, 3.4) && !arc.silt && !arc.life && arc.wyrms.every((s) => s.arch === undefined))
}
{
  // a rival turns by ITS size, never with coil
  const w = life(120, 6)
  const r = w.wyrms.find((s) => !s.isPlayer)!
  ok('rival cap = turnRate(mass, 0)', near(S.SILT_SIM.turnCap(w, r), W.turnRate(r.mass, 0), 1e-9))
}

// ---- the dive carries coil + the Silt ----
{
  let a = L.newAccount()
  const h = L.hatch(a, 0, 'Ossel', 'water', 1000)
  if (h.ok) a = h.a
  let wh = { ...a.slots[0]!.wheel, points: 999 }
  for (let s = 1; s <= 5; s++) for (let k = 0; k < 3; k++) { const b = W.buy(wh, W.shedId('water', s)); if (b.ok) wh = b.w }
  for (const n of [1, 2] as const) for (let k = 0; k < 3; k++) { const b = W.buy(wh, W.coilId('water', n)); if (b.ok) wh = b.w }
  const d = R.diveOf({ ...a.slots[0]!, wheel: wh })
  ok('dive: shed 5 start 120, coil 6, the silt sim', d.startMass === 120 && d.coil === 6 && d.sim === S.SILT_SIM)
  ok('dive (shed 5, coil 6) turns 3.39 in the sim', near(simTurn(makeWorld(3, 6, d)), 3.39))
}

// ---- hazards laid ----
{
  const w = life(36)
  const p = player(w)!
  ok(`${S.GIANT_COUNT} giants + ${S.GREY_COUNT} grey patches`, w.silt!.giants.length === S.GIANT_COUNT && w.silt!.grey.length === S.GREY_COUNT)
  ok('none within reach of the hatch', w.silt!.giants.every((g) => Math.hypot(g.cx - p.x, g.cy - p.y) > S.HAZARD_CLEAR) &&
    w.silt!.grey.every((g) => Math.hypot(g.x - p.x, g.y - p.y) > S.HAZARD_CLEAR))
  ok('all inside the ring', w.silt!.giants.every((g) => Math.hypot(g.cx, g.cy) + g.ext < w.radius) && w.silt!.grey.every((g) => Math.hypot(g.x, g.y) + g.r < w.radius))
  ok('no food on a giant or in the grey', !w.food.some((f) => w.silt!.giants.some((g) => g.trail.some((_, i) => i % 2 === 0 && Math.hypot(g.trail[i] - f.x, g.trail[i + 1] - f.y) < g.r)) ||
    w.silt!.grey.some((g) => Math.hypot(g.x - f.x, g.y - f.y) < g.r)))
  const sp = w.wyrms.filter((s) => !s.isPlayer)
  ok('rivals spawn x0.5..x3 of your start mass', sp.every((s) => s.mass >= 36 * 0.5 - 1e-9 && s.mass <= 36 * 3 + 1e-9))
  ok('every rival has an archetype', sp.every((s) => !!s.arch))
  // share over many rolls
  const n: Record<string, number> = {}
  for (let i = 0; i < 1000; i++) { const a = S.pickArch(i / 1000); n[a] = (n[a] ?? 0) + 1 }
  ok(`shares 40/20/15/25 (${JSON.stringify(n)})`, Math.abs(n.grazer - 400) <= 1 && Math.abs(n.cutter - 200) <= 1 && Math.abs(n.coiler - 150) <= 1 && Math.abs(n.scavenger - 250) <= 1)
}

// ---- a sleeping giant: a head on it is a fall, cause `giant` -> the card's `struck a sleeping giant` ----
{
  const w = life(36)
  const p = player(w)!
  const g = w.silt!.giants[0]
  p.x = g.trail[20]; p.y = g.trail[21]; p.trail = [p.x, p.y]
  const ev = tick(w, 1 / 60)
  ok('player on a giant falls, cause giant', ev.died && ev.cause === 'giant')
  ok('card cause giant', R.causeOf(ev.cause) === 'giant' && R.causeOf('edge') === 'giant' && R.causeOf('rival') === 'rival')
  ok('card words', L.CAUSE_KEY.giant === 'voranyx.card.cause.giant')
}

// ---- a grey patch: sublimates, never kills ----
{
  const w = life(120)
  const p = player(w)!
  for (const s of w.wyrms) if (!s.isPlayer) s.alive = false
  const g = w.silt!.grey[0]
  p.stasisT = 99 // stasis does not hold the grey off
  const m0 = p.mass
  let died = false
  for (let i = 0; i < 60 * 120; i++) { p.x = g.x; p.y = g.y; p.trail = [p.x, p.y]; if (tick(w, 1 / 60).died) died = true }
  ok(`grey: shrinks while it stays (120 -> ${p.mass.toFixed(1)}) to the thread, never a fall`, p.mass < m0 - 50 && near(p.mass, BASE_MASS, 0.01) && !died && p.alive)
  const w2 = life(120)
  const q = player(w2)!
  for (const s of w2.wyrms) if (!s.isPlayer) s.alive = false
  q.stasisT = 99; q.x = q.y = 0
  for (let i = 0; i < 60; i++) { q.x = 0; q.y = 0; tick(w2, 1 / 60) }
  ok('outside the grey, stasis holds the mass', near(q.mass, 120, 1e-6) || w2.silt!.grey.some((g) => Math.hypot(g.x, g.y) < g.r))
}

// ---- each archetype acts (staged, as the prod check does) ----
for (const arch of ['grazer', 'cutter', 'coiler', 'scavenger'] as const) {
  const w = life(60)
  const id = S.stage(w, arch)
  const before = w.silt!.acts[arch]
  for (let i = 0; i < 60 * 3 && w.silt!.acts[arch] === before; i++) tick(w, 1 / 60)
  ok(`${arch} staged (${id}) and seen acting (${w.silt!.acts[arch]})`, id !== null && w.silt!.acts[arch] > before)
}
{
  // a coiler circles: after 3 s it is still within ~2 ring radii of its subject
  const w = life(60)
  const id = S.stage(w, 'coiler')!
  for (let i = 0; i < 60 * 3; i++) tick(w, 1 / 60)
  const s = w.wyrms.find((q) => q.id === id)!, o = w.wyrms.find((q) => q.id === s._tid)
  ok('coiler is circling its subject', !!o && o.alive && (s._act ?? 0) > 0 && Math.hypot(s.x - o.x, s.y - o.y) < 420)
}
{
  // a staged fall on a giant: the rival falls, a scavenger answers it
  const w = life(60)
  const id = S.stage(w, 'fall')!
  tick(w, 1 / 60)
  ok('fall: the rival on the giant fell', !w.wyrms.some((q) => q.id === id))
}
{
  // grazers (no archetype logic) leave the grey: a rival dropped in a patch heads straight out
  const w = life(60)
  const g = w.silt!.grey[0]
  const r = w.wyrms.find((q) => !q.isPlayer)!
  r.x = g.x + g.r * 0.5; r.y = g.y; r.trail = [r.x, r.y]
  S.think(w, r, 1 / 60)
  ok('a rival in the grey heads straight out', near(r.target, 0, 1e-9))
}

console.log(`silt.test: ${pass}/${pass + fail}`)
process.exit(fail ? 1 : 0)
