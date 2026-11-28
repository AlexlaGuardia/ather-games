// BETA M259 s2/s3: the roaming company (follow-roam.ts) and the live formation with roam on. Run: npx tsx follow-roam.test.ts
import { ROAM, pickSpot, spotOk, roamSlots, roamOut, stepCrowded, roamRng, keeperNeed, pathDist, roamWhy, type RoamState, type RoamIn } from './follow-roam'
import { makeFormation, FORM, type Member, type Keeper, type Vec, type Blocked } from './follow-formation'

let pass = 0, fail = 0
const ok = (c: boolean, m: string) => { if (c) pass++; else { fail++; console.log('  FAIL ' + m) } }
const dist = (a: Vec, b: Vec) => Math.hypot(a.x - b.x, a.z - b.z)

// 1. a pick: in her ring, on ground, in sight, clear of the taken
{
  const rand = roamRng('s1'), k = { x: 0, z: 0 }, m = { r: 0.9 }
  let inRing = 0, n = 0
  for (let i = 0; i < 200; i++) { const c = pickSpot(k, m, [], rand, 8); if (!c) continue; n++; const d = dist(c, k); if (d >= ROAM.inR + m.r - 1e-6 && d <= 8 + m.r + 1e-6) inRing++ }
  ok(n === 200 && inRing === 200, `pick: every spot in [inR + r, out + r] round her (${inRing}/${n})`)
  // a wall along x = 3 (z any): nothing on its far side, nothing inside it
  const wall: Blocked = (x) => x > 3 && x < 3.6
  let behind = 0
  for (let i = 0; i < 300; i++) { const c = pickSpot(k, { r: 0.5, blocked: wall }, [], rand, 9); if (c && c.x >= 3) behind++ }
  ok(behind === 0, `pick: never in or behind a wall from her (${behind} of 300)`)
  // taken spots: two big bodies keep both radii + space apart
  const taken = [{ x: 4, z: 0, r: 1.2 }]
  let close = 0
  for (let i = 0; i < 300; i++) { const c = pickSpot(k, { r: 1.1 }, taken, rand, 6); if (c && dist(c, taken[0]) < 1.1 + 1.2 + ROAM.space - 1e-6) close++ }
  ok(close === 0, `pick: clear of a taken big body by both radii + space (${close} too close)`)
  ok(!spotOk(k, { x: 1, z: 0 }, 0.4, undefined, []), 'spotOk: inside her personal space = refused')
  ok(spotOk(k, { x: 5, z: 0 }, 0.4, undefined, []), 'spotOk: open ground out of her space = fine')
  ok(pickSpot(k, { r: 0.4, blocked: () => true }, [], rand, 8) === null, 'pick: no ground anywhere = null (the caller keeps her formation slot)')
  ok(roamOut(0.12) < roamOut(0.9), `temperament: a stay-close one picks nearer (${roamOut(0.12).toFixed(1)} < ${roamOut(0.9).toFixed(1)} m)`)
}

// 2. stepCrowded: never INTO a body, always free to step OUT of one
{
  const b = [{ x: 2, z: 0, r: 1 }]
  ok(stepCrowded({ x: 0, z: 0 }, 0.5, 0, 1, b), 'crowd: a step that ends inside another body (and nearer) is refused')
  ok(!stepCrowded({ x: 1.5, z: 0 }, 1.2, 0, 1, b), 'crowd: a step out of an overlap is fine (nobody is pinned)')
  ok(!stepCrowded({ x: -1, z: 0 }, -0.5, 0, 1, b), 'crowd: a step that ends clear is fine')
}

// 3. roamSlots: the reasons a spot changes
{
  const st: RoamState = new Map(), ms: Member[] = [{ id: 'a', kind: 'spirit', r: 0.5 }, { id: 'b', kind: 'spirit', r: 0.5 }]
  const I = (o: Partial<RoamIn> = {}): RoamIn => ({ k: { x: 0, z: 0, yaw: 0 }, clock: 0, walking: false, speed: 0, ...o })
  const s0 = roamSlots(st, ms, I())
  ok(!!s0.a && !!s0.b, 'roam: each spirit gets her own spot')
  const s1 = roamSlots(st, ms, I({ clock: 1 }))
  ok(dist(s0.a, s1.a) < 1e-9 && dist(s0.b, s1.b) < 1e-9, 'roam: a spot holds (no jitter frame to frame)')
  const s2 = roamSlots(st, ms, I({ clock: 100, freeze: true }))
  ok(dist(s0.a, s2.a) < 1e-9, 'roam: she faces her company (freeze) = no wander, they stay where they stand')
  const s3 = roamSlots(st, ms, I({ clock: 100 }))
  ok(dist(s0.a, s3.a) > 1e-6, 'roam: her time is up = a new spot (wander)')
  ok(s3.a.vMax === ROAM.stroll, `roam: a wander is a stroll (vMax ${s3.a.vMax})`)
  // she walks right at a's spot: a steps aside
  const a = st.get('a')!, at = { x: a.x - 0.5, z: a.z }
  const s4 = roamSlots(st, ms, I({ clock: 101, walking: true, speed: 4, k: { ...at, yaw: 0 }, dir: { x: 1, z: 0 } }))
  ok(dist(s4.a, at) >= ROAM.inR + 0.5 - 1e-6, `roam: walking into her space = she steps aside (${dist(s4.a, at).toFixed(2)} m)`)
  // she walks off: past drift a spot is re-picked round her
  const far = { x: 40, z: 0, yaw: 0 }
  const s5 = roamSlots(st, ms, I({ clock: 102, walking: true, speed: 4, k: far, dir: { x: 1, z: 0 } }))
  ok(dist(s5.a, far) <= roamOut() + 0.5 + 1e-6 && dist(s5.b, far) <= roamOut() + 0.5 + 1e-6, `roam: she walked off past drift = new spots round her (${dist(s5.a, far).toFixed(1)}, ${dist(s5.b, far).toFixed(1)} m)`)
  ok((s5.a.vMax ?? 0) >= 4 + ROAM.jog - 1e-9, `roam: catching up keeps her pace + a jog (vMax ${s5.a.vMax})`)
  const s6 = roamSlots(st, ms.slice(0, 1), I({ clock: 103, k: far }))
  ok(!s6.b && !st.has('b'), 'roam: a spirit who left the company drops her spot')
}

// 4. the live formation, roam on: three spirits (two of them BIG awakened bodies) walk 50 m with a keeper in the Wilds and on a
// plot with a house; a simple walker stands in for the trot (heads for her slot at up to 6 m/s, never into a solid, never into
// another body). Every spirit stays within 30 m; none within 1.5 m of her while she walks; two big bodies never overlap; no
// body is ever inside the house.
for (const where of ['wilds', 'plot'] as const) {
  // the house: a 6 x 6 box at (8..14, -24..-18), solid; on the plot the ground stops at |x| > 16
  const house = { x0: 8, x1: 14, z0: -24, z1: -18 }
  const inBox = (x: number, z: number, r: number) => x > house.x0 - r && x < house.x1 + r && z > house.z0 - r && z < house.z1 + r
  const blockedFor = (r: number): Blocked => (x, z) => inBox(x, z, r) || (where === 'plot' && (Math.abs(x) > 16 - r || z > 6 || z < -56))
  const ms: Member[] = [{ id: 'big1', kind: 'spirit', r: 1.1, temper: 0.9 }, { id: 'big2', kind: 'spirit', r: 1.0, temper: 0.5 }, { id: 'fox', kind: 'spirit', r: 0.42, temper: 0.12 }]
    .map(m => ({ ...m, blocked: blockedFor(m.r) }) as Member)
  const pos = new Map<string, Vec>([['big1', { x: -4, z: 3 }], ['big2', { x: 4, z: 3 }], ['fox', { x: 0, z: 4 }]])
  const F = makeFormation(() => ms, id => pos.get(id), { roam: true })
  const k: Keeper = { x: 0, z: 0, yaw: 0 }
  let maxD = 0, nearWalk = Infinity, overlap = Infinity, inside = 0, roamed = 0, minSpot = Infinity
  const dt = 1 / 30
  const frame = (walking: boolean) => {
    const a = F.tick(k, dt)
    if (a.layout === 'arc') roamed++
    for (const m of ms) {
      const p = pos.get(m.id)!, s = a.slots[m.id]; if (!s) continue
      const d = dist(p, s), v = Math.min(d, 6 * dt)
      if (d > 1e-6) for (const turn of [0, 0.5, -0.5, 1, -1, 1.5, -1.5]) {
        const h = Math.atan2(s.x - p.x, s.z - p.z) + turn, nx = p.x + Math.sin(h) * v, nz = p.z + Math.cos(h) * v
        const others = ms.filter(o => o.id !== m.id).map(o => ({ ...pos.get(o.id)!, r: o.r }))
        if (!m.blocked!(nx, nz) && !stepCrowded(p, nx, nz, m.r, others) && Math.hypot(nx - k.x, nz - k.z) >= Math.min(Math.hypot(p.x - k.x, p.z - k.z), 1.2)) { pos.set(m.id, { x: nx, z: nz }); break }
      }
      const q = pos.get(m.id)!
      maxD = Math.max(maxD, dist(q, k))
      if (walking) { nearWalk = Math.min(nearWalk, dist(q, k)); minSpot = Math.min(minSpot, dist(s, k)) }
      if (inBox(q.x, q.z, m.r - 1e-6)) inside++
    }
    const b1 = pos.get('big1')!, b2 = pos.get('big2')!
    overlap = Math.min(overlap, dist(b1, b2) - (1.1 + 1.0))
  }
  for (let i = 0; i < 90; i++) frame(false)   // settle on their spots
  // walk 50 m along -z at 4 m/s, past the house's west face (x = 8) with the spirits roaming round her
  for (let s = 0; s < 50; s += 4 * dt) { k.z -= 4 * dt; k.x = 4 + Math.sin(s / 8) * 2; frame(true) }
  for (let i = 0; i < 300; i++) frame(false)   // stood 10 s: they potter
  ok(roamed > 0, `${where}: the formation roamed (${roamed} frames in open ground)`)
  ok(maxD <= ROAM.max, `${where}: every spirit stays within ${ROAM.max} m of her (max ${maxD.toFixed(1)} m)`)
  ok(minSpot >= 1.5, `${where}: no spirit's spot within 1.5 m of her while she walks (min ${minSpot.toFixed(2)} m)`)
  ok(nearWalk >= 1.2, `${where}: no body walks into her while she walks (min ${nearWalk.toFixed(2)} m)`)
  ok(overlap >= -0.05, `${where}: the two big bodies never overlap (closest gap ${overlap.toFixed(2)} m)`)
  ok(inside === 0, `${where}: no body ever inside the house (${inside} frames)`)
}

// 5. tight space (every slot refused but the keeper's own line): the formation keeps single file, not the roam
{
  const blocked: Blocked = (x) => Math.abs(x) > 0.6   // a 1.2 m corridor along z
  const ms: Member[] = [{ id: 'a', kind: 'spirit', r: 0.4, blocked }, { id: 'b', kind: 'spirit', r: 0.4, blocked }]
  const F = makeFormation(() => ms, undefined, { roam: true }), k: Keeper = { x: 0, z: 0, yaw: 0 }
  let a = F.tick(k, 0.1); for (let i = 0; i < 40; i++) { k.z -= 0.1; a = F.tick(k, 0.1) }
  ok(a.layout === 'file' && ms.every(m => !blocked(a.slots[m.id].x, a.slots[m.id].z)), `corridor: single file on free ground (layout ${a.layout})`)
}
// 5b. M259 s4: the yield reads her path AHEAD; the keeper's personal space is a body for the trot
{
  const m: Member = { id: 'y', kind: 'spirit', r: 0.85 }, k = { x: 0, z: 0, yaw: 0 }, dir = { x: 0, z: -1 }
  const spot = { x: 0.3, z: -5, face: 0, next: 1e9, cool: 0 }   // 5 m ahead in her way: past the old 'within 2.8 m of her' test
  const W: RoamIn = { k, clock: 1, walking: true, speed: 4, dir }
  ok(roamWhy(spot, m, W) === 'yield', `yield: a spot 5 m ahead in her way = she steps aside before the keeper gets there (${roamWhy(spot, m, W)})`)
  ok(roamWhy({ ...spot, x: 4.5 }, m, W) === null, 'yield: a spot 5 m ahead but off her way = no yield')
  ok(roamWhy(spot, m, { ...W, walking: false, dir: null }) === null, 'yield: the keeper stood = no yield')
  const crossing = { ...spot, x: -4.5, z: -3 }
  ok(roamWhy(crossing, m, { ...W, at: () => ({ x: 1, z: -3 }) }) === 'yield', 'yield: she stands in the way, her spot across it = she yields (never crosses in front)')
  ok(roamWhy({ ...crossing, x: 4.5 }, m, { ...W, at: () => ({ x: 1, z: -3 }) }) === null, 'yield: in the way, her spot on her own side = she just goes')
  const kb = [{ x: 0, z: 0, r: keeperNeed(0.85) - 0.85 }]
  ok(stepCrowded({ x: 2, z: 0 }, 1.4, 0, 0.85, kb), 'keeper body: a trot step that ends 1.4 m from her (and nearer) is refused')
  ok(!stepCrowded({ x: 1.2, z: 0 }, 1.4, 0, 0.85, kb), 'keeper body: a step away from her is always fine')
  ok(keeperNeed(0.3) >= 1.5 && keeperNeed(0.85) >= 1.5, `keeper body: every spirit kept >= 1.5 m centre to centre (${keeperNeed(0.3)}, ${keeperNeed(0.85)})`)
  ok(pathDist({ x: 1, z: -2 }, k, dir, 4) === 1 && pathDist({ x: 0, z: 3 }, k, dir, 4) === 3, 'pathDist: to the segment ahead')
}

// 6. M259 s4: PERSONAL SPACE AT A LOW FRAME RATE (the EliteDesk prod fail: min 0.40 m in the Wilds). The keeper walks in 1 m
// jumps every 0.25 s (the check's tp walk) straight THROUGH where each spirit stands, the page at 5 fps and at 30 fps; a walker
// like the trot (heads for her slot at her vMax, at most 9 m/s; a step that ends nearer the keeper than keeperNeed is refused,
// as is one into another body). None within 1.5 m of her while she walks, every run.
for (let run = 0; run < 6; run++) for (const fps of [4, 5, 8, 30]) for (const target of ['big1', 'big2', 'fox'] as const) {   // each run draws new spots
  const ms: Member[] = [{ id: 'big1', kind: 'spirit', r: 0.85, temper: 0.9 }, { id: 'big2', kind: 'spirit', r: 0.88, temper: 0.5 }, { id: 'fox', kind: 'spirit', r: 0.42, temper: 0.12 }]
  const pos = new Map<string, Vec>([['big1', { x: -4, z: 3 }], ['big2', { x: 4, z: 3 }], ['fox', { x: 0, z: 4 }]])
  const F = makeFormation(() => ms, id => pos.get(id), { roam: true })
  const k: Keeper = { x: 0, z: 0, yaw: 0 }, dt = 1 / fps
  let near = Infinity, walking = false, who = ''
  const frame = () => {
    const a = F.tick(k, dt)
    for (const m of ms) {
      const p = pos.get(m.id)!, s = a.slots[m.id]; if (!s) continue
      const d = dist(p, s), v = Math.min(d, Math.min(s.vMax ?? 9, 9) * Math.min(dt, 0.25))
      if (d > 0.12) for (const turn of [0, 0.4, -0.4, 0.8, -0.8, 1.2, -1.2, 1.6, -1.6]) {
        const h = Math.atan2(s.x - p.x, s.z - p.z) + turn, nx = p.x + Math.sin(h) * v, nz = p.z + Math.cos(h) * v
        const bodies = [...ms.filter(o => o.id !== m.id).map(o => ({ ...pos.get(o.id)!, r: o.r })), { x: k.x, z: k.z, r: keeperNeed(m.r) - m.r }]
        if (!stepCrowded(p, nx, nz, m.r, bodies)) { pos.set(m.id, { x: nx, z: nz }); break }
      }
      const q = pos.get(m.id)!
      if (walking && dist(q, k) < near) { near = dist(q, k); who = m.id }
    }
  }
  // they gather and stand on their spots (the check stands 6 s first): a keeper's very first 1 m jump onto a spirit still on her
  // way past her (nothing could have told her the keeper would set off) is not what this measures
  for (let t = 0; t < 8 || (t < 30 && ms.some(m => { const sl = F.last().slots[m.id], q = pos.get(m.id)!; return !sl || dist(q, sl) > 0.15 })); t += dt) frame()
  const p0 = pos.get(target)!, dx = p0.x - k.x, dz = p0.z - k.z, n = Math.hypot(dx, dz) || 1, ux = dx / n, uz = dz / n
  // from where she stands, the keeper turns and walks 25 m straight through the spot this spirit is sat on
  k.yaw = Math.atan2(-ux, -uz)
  walking = true
  let acc = 0, gone = 0
  while (gone < 25) { acc += dt; while (acc >= 0.25 && gone < 25) { acc -= 0.25; k.x += ux; k.z += uz; gone++ } frame() }
  walking = false
  ok(near >= 1.5, `run ${run} fps ${fps}: walking through ${target}'s spot, none within 1.5 m of her (min ${near.toFixed(2)} m, ${who})`)
}

ok(FORM.moveOn > 0, 'formation dials present')

console.log(`follow-roam: ${pass} pass, ${fail} fail`)
if (fail) process.exit(1)
