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
  const s3 = roamSlots(st, ms, I({ clock: 100 + ROAM.settleS + 1 }))   // M259 s4b: a wander waits settleS after a facing
  ok(dist(s0.a, s3.a) > 1e-6, 'roam: her time is up = a new spot (wander)')
  ok(s3.a.vMax === ROAM.stroll, `roam: a wander is a stroll (vMax ${s3.a.vMax})`)
  // she walks right at a's spot: a steps aside
  const a = st.get('a')!, at = { x: a.x - 0.5, z: a.z }
  const s4 = roamSlots(st, ms, I({ clock: 105, walking: true, speed: 4, k: { ...at, yaw: 0 }, dir: { x: 1, z: 0 } }))
  ok(dist(s4.a, at) >= ROAM.inR + 0.5 - 1e-6, `roam: walking into her space = she steps aside (${dist(s4.a, at).toFixed(2)} m)`)
  // she walks off: past drift a spot is re-picked round her
  const far = { x: 40, z: 0, yaw: 0 }
  const s5 = roamSlots(st, ms, I({ clock: 106, walking: true, speed: 4, k: far, dir: { x: 1, z: 0 } }))
  ok(dist(s5.a, far) <= roamOut() + 0.5 + 1e-6 && dist(s5.b, far) <= roamOut() + 0.5 + 1e-6, `roam: she walked off past drift = new spots round her (${dist(s5.a, far).toFixed(1)}, ${dist(s5.b, far).toFixed(1)} m)`)
  ok((s5.a.vMax ?? 0) >= 4 + ROAM.jog - 1e-9, `roam: catching up keeps her pace + a jog (vMax ${s5.a.vMax})`)
  const s6 = roamSlots(st, ms.slice(0, 1), I({ clock: 107, k: far }))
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
  // M271: she stands with her BACK to them (the middle of where they stand), so they stand on their roam spots: faced and stood, they
  // would come and sit 2 m in front of her by design (Alex 11-29), and walking off through the sitters is face-sit.test's case
  const back = () => { const c = ms.map(m => pos.get(m.id)!).reduce((a, p) => ({ x: a.x + p.x / ms.length, z: a.z + p.z / ms.length }), { x: 0, z: 0 }); k.yaw = Math.atan2(c.x - k.x, c.z - k.z) }
  for (let t = 0; t < 8 || (t < 30 && ms.some(m => { const sl = F.last().slots[m.id], q = pos.get(m.id)!; return !sl || dist(q, sl) > 0.15 })); t += dt) { back(); frame() }
  ok(!F.state().sitting, `run ${run} fps ${fps}: stood with her back to them, nobody came to sit`)
  const p0 = pos.get(target)!, dx = p0.x - k.x, dz = p0.z - k.z, n = Math.hypot(dx, dz) || 1, ux = dx / n, uz = dz / n
  // from where she stands, the keeper turns and walks 25 m straight through the spot this spirit is sat on
  k.yaw = Math.atan2(-ux, -uz)
  walking = true
  let acc = 0, gone = 0
  while (gone < 25) { acc += dt; while (acc >= 0.25 && gone < 25) { acc -= 0.25; k.x += ux; k.z += uz; gone++ } frame() }
  walking = false
  ok(near >= 1.5, `run ${run} fps ${fps}: walking through ${target}'s spot, none within 1.5 m of her (min ${near.toFixed(2)} m, ${who})`)
}

// 7. M259 s4b: SINGLE FILE YIELDS (the EliteDesk plot fail: min 0.85 / 0.88 m, layout file). The keeper walks 14 m along +x past a
// house's south face, turns the corner and walks 12 m up its east face (+z), a wall 3 m off on one side and the plot's edge on
// the other, so the company is in single file; a follower cutting the corner stands AHEAD of her when she turns. 1 m jumps every
// 0.25 s at 4 / 5 / 8 / 30 fps, the walker as in 6 (her vMax, refused into a body or the keeper's space, never into a wall).
const walkFile = (fps: number, edge: number) => {
  const house = { x0: 3, x1: 11, z0: 3, z1: 9 }
  const blockedFor = (r: number): Blocked => (x, z) => (x > house.x0 - r && x < house.x1 + r && z > house.z0 - r && z < house.z1 + r) || z < -edge + r || x > 14 + edge - r || z > 12 + edge - r || x < -8
  const ms: Member[] = [{ id: 'big1', kind: 'spirit', r: 0.85, temper: 0.9 }, { id: 'big2', kind: 'spirit', r: 0.88, temper: 0.5 }, { id: 'fox', kind: 'spirit', r: 0.42, temper: 0.12 }]
    .map(m => ({ ...m, blocked: blockedFor(m.r) }) as Member)
  const pos = new Map<string, Vec>([['big1', { x: -2.5, z: 0.3 }], ['big2', { x: -5, z: -0.3 }], ['fox', { x: -7, z: 0 }]])
  const F = makeFormation(() => ms, id => pos.get(id), { roam: true })
  const k: Keeper = { x: 0, z: 0, yaw: -Math.PI / 2 }, dt = 1 / fps   // facing +x, the way she sets off
  let near = Infinity, who = '', walking = false, files = 0, wall = 0
  const frame = () => {
    const a = F.tick(k, dt); if (walking && a.layout === 'file') files++
    for (const m of ms) {
      const p = pos.get(m.id)!, s = a.slots[m.id]; if (!s) continue
      const d = dist(p, s), v = Math.min(d, Math.min(s.vMax ?? 9, 9) * Math.min(dt, 0.25))
      if (d > 0.12) for (const turn of [0, 0.4, -0.4, 0.8, -0.8, 1.2, -1.2, 1.6, -1.6]) {
        const h = Math.atan2(s.x - p.x, s.z - p.z) + turn, nx = p.x + Math.sin(h) * v, nz = p.z + Math.cos(h) * v
        const bodies = [...ms.filter(o => o.id !== m.id).map(o => ({ ...pos.get(o.id)!, r: o.r })), { x: k.x, z: k.z, r: keeperNeed(m.r) - m.r }]
        if (!m.blocked!(nx, nz) && !stepCrowded(p, nx, nz, m.r, bodies)) { pos.set(m.id, { x: nx, z: nz }); break }
      }
      const q = pos.get(m.id)!
      if (m.blocked!(q.x, q.z)) wall++
      if (walking && dist(q, k) < near) { near = dist(q, k); who = `${m.id} at ${q.x.toFixed(1)},${q.z.toFixed(1)} keeper ${k.x},${k.z}` }
    }
  }
  for (let t = 0; t < 4; t += dt) frame()
  walking = true
  const legs: [number, number][] = [[1, 0], [0, 1], [-1, 0], [0, -1]], n = [14, 12, 14, 12]
  for (let l = 0; l < 4; l++) { const [ux, uz] = legs[l]; k.yaw = Math.atan2(-ux, -uz); let acc = 0, gone = 0
    while (gone < n[l]) { acc += dt; while (acc >= 0.25 && gone < n[l]) { acc -= 0.25; k.x += ux; k.z += uz; gone++ } frame() } }
  walking = false
  return { near, who, files, wall }
}
for (const edge of [2.0, 2.5]) for (const fps of [4, 5, 8, 30]) {
  const r = walkFile(fps, edge)
  ok(r.files > 0, `file walk fps ${fps} edge ${edge}: single file formed (${r.files} frames)`)
  ok(r.near >= 1.5, `file walk fps ${fps} edge ${edge}: round the corner none within 1.5 m of her (min ${r.near.toFixed(2)} m, ${r.who})`)
  ok(r.wall === 0, `file walk fps ${fps} edge ${edge}: nobody in a wall (${r.wall})`)
}

// 7b. SINGLE FILE WALK-BACK: in a 3.2 m passage the company is in single file behind her; she turns back and walks at the
// follower who now stands ahead of her in the passage (0.6 m off her line). Her file slot is back along the trail, i.e. through
// the keeper: she must get a slot that takes her OUT of the way instead: up the passage ahead of her (no room aside), or into a
// side bay when there is one; and a follower behind her keeps her file slot.
for (const bay of [false, true]) {
  const blocked: Blocked = (x, z) => Math.abs(x) > 1.6 - 0.85 && !(bay && x > 0 && x < 4 && z < -3.5 && z > -6.5)
  const ms: Member[] = [{ id: 'big', kind: 'spirit', r: 0.85, blocked }, { id: 'fox', kind: 'spirit', r: 0.42, blocked }]
  const pos = new Map<string, Vec>([['big', { x: 0.3, z: -3.2 }], ['fox', { x: 0, z: 6 }]])
  const F = makeFormation(() => ms, id => pos.get(id), { roam: true }), k: Keeper = { x: 0, z: 4, yaw: 0 }
  let a = F.tick(k, 0.1); for (let i = 0; i < 20; i++) { k.z -= 0.2; a = F.tick(k, 0.1) }   // walks -z 4 m up the passage at 2 m/s, to (0, 0)
  const s = a.slots.big, d0 = dist(pos.get('big')!, k), wayD = pathDist(s, k, { x: 0, z: -1 }, 4 * ROAM.ahead)
  ok(a.layout === 'file', `walk-back${bay ? ' (bay)' : ''}: single file in the passage (${a.layout})`)
  ok(!blocked(s.x, s.z), `walk-back${bay ? ' (bay)' : ''}: her yield slot is on her ground`)
  if (bay) ok(wayD >= keeperNeed(0.85) && s.z < k.z, `walk-back (bay): the follower ahead steps into the bay (not back past her), out of her way (${wayD.toFixed(2)} m off it, slot ${s.x.toFixed(1)},${s.z.toFixed(1)})`)
  else ok(s.z < pos.get('big')!.z - 1 && dist(s, k) > d0 + 1, `walk-back: no room aside, the follower ahead backs off up the passage ahead of her (slot ${s.x.toFixed(1)},${s.z.toFixed(1)}; she is ${d0.toFixed(1)} m off)`)
  ok(a.slots.fox.z > k.z, `walk-back${bay ? ' (bay)' : ''}: the follower behind her keeps her file slot behind (${a.slots.fox.z.toFixed(1)})`)
}

// 8. M253 x M259 s4b: stood, faced, then turned away, each spirit stood on her spot looks OUT (> 60 deg off the keeper), read
// 2.5 s after the turn as m253 leg 5a does: her look-out face is read off where the keeper stands NOW (not where she stood when
// the spot was picked), and no wander starts the moment the keeper turns away. Many seeds (the ids pick the spots).
{
  let bad = 0, worst = 180, seen = 0
  for (let run = 0; run < 40; run++) {
    const ms: Member[] = ['a', 'b', 'c'].map((id, i) => ({ id: `${id}${run}`, kind: 'spirit', r: [0.85, 0.88, 0.42][i], temper: [0.9, 0.5, 0.12][i] }) as Member)
    const pos = new Map<string, Vec>(ms.map((m, i) => [m.id, { x: (i - 1) * 3, z: 3 }]))
    const head = new Map<string, number>()
    const F = makeFormation(() => ms, id => pos.get(id), { roam: true }), k: Keeper = { x: 0, z: 0, yaw: 0 }, dt = 1 / 10
    const frame = () => { const a = F.tick(k, dt)
      for (const m of ms) { const p = pos.get(m.id)!, s = a.slots[m.id]; if (!s) continue
        const d = dist(p, s)
        if (d > 0.12) { const v = Math.min(d, Math.min(s.vMax ?? 9, 9) * dt), h = Math.atan2(s.x - p.x, s.z - p.z); pos.set(m.id, { x: p.x + Math.sin(h) * v, z: p.z + Math.cos(h) * v }); head.set(m.id, h) }
        else head.set(m.id, s.look ? Math.atan2(k.x - p.x, k.z - p.z) : s.face) } }
    const hold = (s: number) => { for (let t = 0; t < s; t += dt) frame() }
    const mid = () => { const c = ms.reduce((o, m) => ({ x: o.x + pos.get(m.id)!.x / 3, z: o.z + pos.get(m.id)!.z / 3 }), { x: 0, z: 0 }); return Math.atan2(c.x - k.x, c.z - k.z) }
    hold(6)
    for (let i = 0; i < 16; i++) { k.z -= 0.25; hold(0.25 / 3) }   // walks 4 m at 3 m/s
    // M132 12-01 (MEANING MOVED): since followers keep pace (their spots travel with a walking keeper) some still stand AHEAD of her when
    // she stops; faced 1.2 s she would have them come up and sit (M271). This leg is about turning away, so she stands with her back to them.
    k.yaw = mid(); hold(2); k.yaw = mid(); hold(2.5)              // her back to them (forward = -(sin, cos) yaw: away from the middle)
    k.yaw = mid() + Math.PI; hold(0.5); hold(0.5)                  // turned round to them, held 1 s (under SIT.after: since M271 a
    //   longer stand has them come up and sit, and sat they stay facing her however she turns, Alex 11-29: face-sit.test)
    k.yaw = mid(); hold(2.5)                                      // 5a: turned away
    for (const m of ms) { const p = pos.get(m.id)!, h = head.get(m.id); if (h === undefined) continue; seen++
      const off = Math.abs(Math.atan2(Math.sin(h - Math.atan2(k.x - p.x, k.z - p.z)), Math.cos(h - Math.atan2(k.x - p.x, k.z - p.z)))) * 180 / Math.PI
      worst = Math.min(worst, off); if (off <= 60) bad++ }
  }
  ok(seen === 120 && bad === 0, `faced then turned away: every spirit looks out again, > 60 deg off her (${bad} of ${seen} not; worst ${worst.toFixed(1)} deg)`)
}

// 9. M259 s5: round a house corner (the m259 check's plot loop, prod 1.54 / 1.20 m at its SE corner, keeperNeed 1.6). A spirit out of
// single file (she trailed on the keeper's path) got a NEW roam spot ahead of the walking keeper, walked up past her shoulder and
// stood in the corner the keeper turned next. Now a trailing spirit's new spot stays behind her.
{
  // (a) the pick itself: the keeper walks +z, a spirit 1.9 m behind her on her path gets her first spot: never ahead / abreast
  let ahead = 0, n = 0
  for (let i = 0; i < 60; i++) {
    const st: RoamState = new Map(), m: Member = { id: `c9a${i}`, kind: 'spirit', r: 0.71, temper: 0.12 }, k: Keeper = { x: 0, z: 0, yaw: Math.PI }
    const s = roamSlots(st, [m], { k, clock: 1, walking: true, speed: 4, dir: { x: 0, z: 1 }, at: () => ({ x: 0, z: -1.9 }) }, () => 0.12)[m.id]
    if (!s) continue; n++; if (s.z > -keeperNeed(m.r) + 1e-9) ahead++
  }
  ok(n >= 50 && ahead === 0, `corner: a trailing spirit's new spot is behind the walking keeper, never ahead or abreast (${ahead} of ${n} not)`)
  // (b) the loop: a closed house, the keeper walks round it 1 m every 0.25 s (the check's walker), each spirit sets off past 0.45 m
  // from her slot and stops at 0.12 (the trot's slotOff / settle), every step never into a body nor the keeper's space. Read as the
  // probe reads it: this frame's keeper against where each stood last frame, while she is within 2.5 m of a corner she turns.
  const house = { x0: -144, x1: -136, z0: 98, z1: 104 }, path = [{ x: -147, z: 107 }, { x: -147, z: 95 }, { x: -133, z: 95 }, { x: -133, z: 107 }, { x: -147, z: 107 }]
  const turns = path.slice(1, -1)   // the three corners she turns (not the start, where no way is known before her first step)
  const blockedFor = (r: number): Blocked => (x, z) => x > house.x0 - r && x < house.x1 + r && z > house.z0 - r && z < house.z1 + r
  let worst = 99, worstAt = '', under = 0, under5 = 0, runs = 0
  for (const fps of [3, 4, 5, 8, 12, 30]) for (let seed = 0; seed < 25; seed++) {
    const ms: Member[] = [{ id: `c9pa${seed}`, kind: 'spirit', r: 0.85, temper: 0.9 }, { id: `c9pb${seed}`, kind: 'spirit', r: 0.88, temper: 0.5 }, { id: `c9pc${seed}`, kind: 'spirit', r: 0.71, temper: 0.12 }].map(m => ({ ...m, kind: 'spirit' as const, blocked: blockedFor(m.r) }))
    const ang = seed * 0.7, pos = new Map<string, Vec>(ms.map((m, i) => [m.id, { x: -147 + Math.cos(ang + i * 2) * 4, z: 107 + Math.sin(ang + i * 2) * 4 }]))
    const go = new Map<string, boolean>(), F = makeFormation(() => ms, id => pos.get(id), { roam: true }), k: Keeper = { x: -147, z: 107, yaw: 0 }, dt = 1 / fps
    let walking = false, near = 99, at = ''
    const frame = () => {
      const a = F.tick(k, dt)
      if (walking && turns.some(c => dist(c, k) <= 2.5)) for (const m of ms) { const q = pos.get(m.id)!, d = dist(q, k); if (d < near) { near = d; at = `${m.id} ${q.x.toFixed(1)},${q.z.toFixed(1)} k ${k.x.toFixed(1)},${k.z.toFixed(1)} fps ${fps}` } }
      for (const m of ms) {
        const p = pos.get(m.id)!, s = a.slots[m.id]; if (!s) continue
        const d = dist(p, s); if (!go.get(m.id) && d > 0.45) go.set(m.id, true); if (go.get(m.id) && d < 0.12) go.set(m.id, false)
        if (!go.get(m.id)) continue
        const v = Math.min(d, Math.min(s.vMax ?? 9, 9) * Math.min(dt, 0.25))
        for (const turn of [0, 0.4, -0.4, 0.8, -0.8, 1.2, -1.2, 1.6, -1.6]) {
          const h = Math.atan2(s.x - p.x, s.z - p.z) + turn, nx = p.x + Math.sin(h) * v, nz = p.z + Math.cos(h) * v
          const bodies = [...ms.filter(o => o.id !== m.id).map(o => ({ ...pos.get(o.id)!, r: o.r })), { x: k.x, z: k.z, r: keeperNeed(m.r) - m.r }]
          if (!m.blocked!(nx, nz) && !stepCrowded(p, nx, nz, m.r, bodies)) { pos.set(m.id, { x: nx, z: nz }); break }
        }
      }
    }
    for (let t = 0; t < 6; t += dt) frame()
    walking = true
    for (let i = 1; i < path.length; i++) {
      const A = path[i - 1], B = path[i], L = dist(A, B), n = Math.ceil(L); k.yaw = Math.atan2(-(B.x - A.x), -(B.z - A.z))
      let acc = 0, s = 0; while (s < n) { acc += dt; while (acc >= 0.25 && s < n) { acc -= 0.25; s++; k.x = A.x + (B.x - A.x) * s / n; k.z = A.z + (B.z - A.z) * s / n } frame() }
    }
    runs++; if (near < keeperNeed(0.71)) { under++; if (fps >= 5) under5++ }
    if (near < worst) { worst = near; worstAt = at }
  }
  ok(under5 === 0, `corner: at 5+ fps no spirit passes inside keeperNeed (1.6 m) round a corner (${under5} of ${runs * 4 / 6} runs; worst ${worst.toFixed(2)} ${worstAt})`)
  // 3-4 fps (a 1 m keeper step a frame, the formation's dt clamp reads her at 10 m/s): a rare dip where the house's north corridor
  // (2.1 m for a body) squeezes a file member against its corner; before s5 13% of runs, down to 0.9 m
  ok(under <= runs * 0.03 && worst >= 1.3, `corner: any fps, a rare 3-4 fps squeeze only, never under 1.3 m (${under} of ${runs} runs under 1.6, worst ${worst.toFixed(2)} ${worstAt})`)
}

ok(FORM.moveOn > 0, 'formation dials present')

console.log(`follow-roam: ${pass} pass, ${fail} fail`)
if (fail) process.exit(1)
