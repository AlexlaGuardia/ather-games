// M557 spare skin + M558 skin bump, in the sim (canon world/voranyx.md › The spare skin, RULED 12-11 46d7b77 + 73f31dd).
// Run: npx tsx src/app/voranyx/lib/skin.test.ts
import { makeWorld, player, tick, bodyRadius, SKIN_REGROW, SKIN_GHOST, SKIN_GHOST_MAX, type World, type Wyrm, type Element } from './voranyx'

let pass = 0, fail = 0
const ok = (name: string, c: boolean) => { if (c) pass++; else { fail++; console.log('FAIL', name) } }
const DT = 1 / 60

const world = (skin: boolean, niche: Element = 'storm') => {
  const w = makeWorld(7, 1, { startMass: 36, cap: 3000, niche, skin })
  w.food = [] // no stray food: only what a test lays
  const p = player(w)!
  p.x = 0; p.y = 0; p.angle = p.target = 0; p.angVel = 0; p.stasisT = 999
  p.trail = Array.from({ length: p.trail.length }, (_, i) => (i % 2 === 0 ? -6 * (i >> 1) : 0))
  return w
}
const rival = (w: World) => w.wyrms.find((x) => !x.isPlayer)!
const seed = (w: World, el: Element) => { const p = player(w)!; w.food.push({ x: p.x + 4, y: p.y, kind: 'seed', element: el }) }
// a rival body laid across the player's path, 8 u ahead: vertical line x = 8, its head far above
const across = (w: World, o: Wyrm) => {
  o.trail = Array.from({ length: 80 }, (_, i) => (i % 2 === 0 ? 8 : -200 + 6 * (i >> 1)))
  o.x = o.trail[0]; o.y = o.trail[1]; o.angle = o.target = Math.PI / 2; o.stasisT = 999; o.mass = o.grown = 36
}
const freeze = (o: Wyrm) => { o.target = o.angle } // the rival keeps its line (tests never rely on its brain)
const run = (w: World, s: number) => { let torn = 0, grown = 0, died = false; for (let k = 0; k < Math.round(s / DT); k++) { const e = tick(w, DT); if (e.skin === 'torn') torn++; if (e.skin === 'grown') grown++; if (e.died) died = true } return { torn, grown, died } }
const distToBody = (o: Wyrm, x: number, y: number) => { let d = Infinity; for (let i = 10; i < o.trail.length; i += 2) d = Math.min(d, Math.hypot(o.trail[i] - x, o.trail[i + 1] - y)); return d }

// ---- grow ----
{
  const w = world(true)
  ok('a dive with the skin bought starts with no skin up (it grows from your own colour)', !player(w)!.skin && w.skinOwned === true)
  seed(w, 'mana'); tick(w, DT)
  ok('another colour grows nothing', !player(w)!.skin)
  seed(w, 'storm'); const e = tick(w, DT)
  ok('your own colour grows the skin (event `grown`)', player(w)!.skin === true && e.skin === 'grown')
  const w2 = world(false); seed(w2, 'storm'); tick(w2, DT)
  ok('without the node at L3 your own colour grows nothing', !player(w2)!.skin)
  const wa = makeWorld(7, 1); wa.food = []; const pa = player(wa)!; pa.element = 'storm'; wa.food.push({ x: pa.x + 4, y: pa.y, kind: 'seed', element: 'storm' }); tick(wa, DT)
  ok('the arcade has no skin', !pa.skin && wa.skinOwned === undefined)
}

// ---- the bump on a body ----
{
  const w = world(true); const p = player(w)!; p.skin = true
  const o = rival(w); across(w, o)
  const r = run(w, 0.25)
  ok('a hit with the skin up: no fall', p.alive && !r.died && w.state === 'playing')
  ok('the skin tore once (event `torn`), flare laid in your colour', r.torn === 1 && !p.skin && (w.flares?.length ?? 0) >= 1 && w.flares![0].element === 'storm')
  ok('the other serpent lives and was pushed the other way', o.alive && (o.kx ?? 0) > -1e9 && o.ghost === p.id)
  ok('your heading reflected off the body (now pointing away, -x)', Math.cos(p.angle) < 0)
  ok(`regrow set ${SKIN_REGROW} s out`, w.skinRegrowAt != null && Math.abs(w.skinRegrowAt - (w.t - 0.25 + DT) - SKIN_REGROW) < 0.3)
  freeze(o); run(w, SKIN_GHOST + 0.1)
  const sep = distToBody(o, p.x, p.y)
  ok(`the two bodies are thrown apart (${sep.toFixed(0)} u from its body > reach ${(bodyRadius(36) * 1.8).toFixed(0)})`, sep > bodyRadius(36) * 1.8 + 10)
  // torn: the next hit is a fall (s2: once the two have parted: while still touching, the pass-through holds, see below)
  ok('parted: the pass-through has closed', (p.ghostUntil ?? 0) <= w.t + DT || distToBody(o, p.x, p.y) > bodyRadius(36) * 1.8)
  while (((p.ghostUntil ?? 0) > w.t || (o.ghostUntil ?? 0) > w.t) && w.t < 30) tick(w, DT)
  p.x = 0; p.y = 0; p.angle = p.target = 0; p.kx = p.ky = 0; across(w, o)
  const r2 = run(w, 0.25)
  ok('with the skin torn, the next hit is a fall (once)', r2.died && !p.alive)
}

// ---- s2: thrown apart, not broken: the pass-through holds while a head is still on the other body ----
{
  // your head held on its body (the hit point sliding along as you leave), across the moment SKIN_GHOST closes
  const onBody = (w: World, o: Wyrm) => { const p = player(w)!; p.x = o.trail[30]; p.y = o.trail[31]; p.kx = p.ky = 0 }
  const w = world(true); const p = player(w)!; p.skin = true
  const o = rival(w); across(w, o)
  run(w, 0.25); freeze(o); run(w, (p.ghostUntil ?? 0) - w.t - 3 * DT) // to just before the window would close
  for (let k = 0; k < 20; k++) { onBody(w, o); freeze(o); tick(w, DT) }
  ok('past SKIN_GHOST, your head still on its body, the skin torn: no fall (the pass-through holds)', p.alive && !p.skin && (p.ghostUntil ?? 0) > w.t)
  // the control: once the two read clear, the window closes on time and stays closed
  p.x = 900; p.y = 900; for (let k = 0; k < 4; k++) tick(w, DT)
  ok('clear of each other: the pass-through ends', (p.ghostUntil ?? 0) <= w.t && (p.ghostCap ?? 0) === 0)
  // and it is capped: held on the body past SKIN_GHOST_MAX, a head on a body falls as ever
  const w2 = world(true); const p2 = player(w2)!; p2.skin = true
  const o2 = rival(w2); across(w2, o2)
  run(w2, 0.25); freeze(o2); run(w2, (p2.ghostUntil ?? 0) - w2.t - 3 * DT)
  let fell = 0
  for (let k = 0; k < Math.round((SKIN_GHOST_MAX + 0.2) / DT) && p2.alive; k++) { onBody(w2, o2); freeze(o2); if (tick(w2, DT).died) fell = w2.t }
  ok(`held past SKIN_GHOST_MAX (${SKIN_GHOST_MAX} s) a head on its body falls as ever (fell ${fell.toFixed(2)} s)`, !p2.alive && fell > SKIN_GHOST + 0.5)
}

// ---- s2: the throw carries the whole body (canon: the blow throws the two bodies apart) ----
{
  const w = world(true); const p = player(w)!; p.skin = true
  p.trail = Array.from({ length: 60 }, (_, i) => (i % 2 === 0 ? -6 * (i >> 1) : 0)) // a body 174 u long behind the head
  const o = rival(w); across(w, o)
  run(w, 0.4); freeze(o)
  let gap = Infinity
  for (let i = 0; i < p.trail.length; i += 2) for (let j = 0; j < o.trail.length; j += 2) gap = Math.min(gap, Math.hypot(o.trail[j] - p.trail[i], o.trail[j + 1] - p.trail[i + 1]))
  const reach = bodyRadius(36) * 1.8
  ok(`0.4 s after the bump your WHOLE body is clear of its whole body (gap ${gap.toFixed(0)} u > reach ${reach.toFixed(0)} + 20)`, p.alive && o.alive && gap > reach + 20)
}

// ---- regrow ----
{
  const w = world(true); const p = player(w)!; p.skin = true
  across(w, rival(w)); run(w, 0.2)
  const at = w.skinRegrowAt!
  w.wyrms = w.wyrms.filter((x) => x.isPlayer) // nothing to strike while the timer runs
  p.x = 0; p.y = 0
  seed(w, 'storm'); tick(w, DT)
  ok('during the regrow, your own colour does not grow it early', !p.skin)
  let grown = 0
  while (w.t < at - 0.05) { const e = tick(w, DT); if (e.skin === 'grown') grown++; p.x = 0; p.y = 0 }
  ok('not before the 30 s are up', grown === 0 && !p.skin)
  const r = run(w, 0.2)
  ok('it grows back on its own after 30 s', r.grown === 1 && p.skin === true && w.skinRegrowAt === null)
}

// ---- no fall, no skin: the control ----
{
  const w = world(true); const p = player(w)!
  across(w, rival(w))
  const r = run(w, 0.25)
  ok('control: skin bought but not grown, a hit is a fall', r.died && !p.alive)
}

// ---- head-on, both skinned ----
{
  const w = world(true); const p = player(w)!; p.skin = true
  const o = rival(w); o.skin = true
  // the rival heads -x toward you, its head 14 u ahead of yours; its body runs off to +x
  o.trail = Array.from({ length: 80 }, (_, i) => (i % 2 === 0 ? 14 + 6 * (i >> 1) : 0))
  o.trail[0] = 14 // head
  o.x = 14; o.y = 0; o.angle = o.target = Math.PI; o.stasisT = 999; o.mass = o.grown = 36
  p.y = 0.5 // a hair off the line so the normal is defined
  const r = run(w, 0.2)
  ok('head-on with both skinned: both skins tear, both live', r.torn === 1 && !p.skin && !o.skin && p.alive && o.alive)
  ok('both bounce (headings reversed)', Math.cos(p.angle) < 0 && Math.cos(o.angle) > 0)
}

// ---- the edge (a sleeping giant) ----
{
  const w = world(true); const p = player(w)!; p.skin = true
  w.wyrms = w.wyrms.filter((x) => x.isPlayer)
  p.x = w.radius + 2; p.y = 0; p.angle = p.target = 0
  const r = run(w, 0.3)
  ok('the edge with the skin up: no fall, skin torn, thrown back in', !r.died && p.alive && r.torn === 1 && Math.hypot(p.x, p.y) < w.radius)
}

console.log(`\nVORANYX spare skin + bump: ${pass} passed, ${fail} failed`)
process.exit(fail ? 1 : 0)
