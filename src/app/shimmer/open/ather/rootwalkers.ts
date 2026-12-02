// ── BETA M131 s1: ROOTWALKERS, THE RING MOB (GRAYBOX, ?rootwalkers=1, default OFF for everyone) ─────────────────────────────────
// ★ CANON (athernyx a357565, CANON_GAPS › The unknowns; glossary › Rootwalker): the gardens nobody kept, come walking. Bodies of
// earth, roots and broken garden stone; never people, folk or spirits. Made by the greying (the ring), not the Hollow King. They
// travel in HORDES along the season ring's edge, some RAIDING inward, every season from the first ring. Beaten, one settles back
// into plain ground and leaves GREY MATTER (the same one item). Player text says "Rootwalker(s)" only (no design words on screen).
// The 12-01 design brief (Alex live via Magii #21324/#21325), as built here:
//   MOVE   a slow heavy shamble; the horde drifts along the ring edge as ONE body; a few peel off and raid inward; barely knocked back.
//   SLAM   a root slam along a vertical line ~5 m ahead (the line is locked at the wind-up: a sidestep beats it, the wind-up reads).
//   SNATCH a keeper just out of slam reach is pulled 3 m in by a root arm; then a readable gap before any slam; after a snatch the
//          keeper cannot be grabbed again for 3 s (the anti chain-lock).
// Variants (VINE, ROLLER, BLOOM) are s2. Bodies are graybox (rootwalker-view.tsx); the assets lane makes the models.
// ★ BUILD CALLS (ours, not canon): every number below; and WHERE "ring 1's edge" is. The season ring is not built yet (canon
// ather-story §2.1: the grey closes from the map's edges ring by ring), so s1 places ring 1's inner edge as a circle round the
// Wilds' land centre (`ROOT.ring`). When the season ring lands this reads its edge instead.
//
// A Rootwalker is a Hollow body (combat.ts) marked `root`: rounds, kills, grey matter drops, the crowd push and the view list are
// the existing ones. This file is its mind (stepRootwalker) and the hordes' (stepHordes). ★ PURE: no react, no three.
import { spawnHollow, hurtKeeper, structFree, sees, solidTop, BODY_Y, type Combat, type Hollow, type Terrain } from './combat'
import { KNOCK, type Kick } from './champ-moves'

export const ROOTWALKERS_DEFAULT = false
/** the flag: ?rootwalkers=1 turns them on for this page (default off for everyone in s1) */
export const rootwalkersOn = (search: string, dflt = ROOTWALKERS_DEFAULT) => { const m = /[?&]rootwalkers=(\d)/.exec(search); return m ? m[1] === '1' : dflt }

export const ROOT = {
  hp: 260,            // shambler 150: a heavier body, ~9 Repeater body shots
  scale: 1.25,        // drawn and hit at 1.25x a walker
  radius: 0.55,
  weight: 5,          // shoves (a breacher's pellet, a push) divide by this: barely knocked back
  drift: 0.9,         // m/s, the horde's shamble along the edge
  chase: 1.35,        // m/s, closing on a keeper (a keeper walks 4.2: you can always walk away from one)
  catchUp: 1.6,       // a straggler's pace off its slot (x drift)
  notice: 15, forget: 28,
  maxWinding: 2,      // at most this many wind up at once (each tell readable)
  slam: { reach: 5, start: 4.8, halfW: 0.85, windup: 1.1, recover: 1.5, damage: 16 },
  snatch: { max: 8.5, windup: 0.8, pull: 3, damage: 3, after: 0.6, gap: 0.4, immune: 3 },   // gap: no slam wind-up starts for this long after a pull (then the 1.1 s wind-up itself)
  drop: 2,            // grey matter: 2 + 0..2 (a walker leaves 1 + 0..2)
  horde: { min: 6, max: 9, spread: 5, wakeR: 110, ahead: 55, cooldown: 25, raidEvery: [20, 35] as [number, number], raidN: [1, 2] as [number, number], raidDist: 70 },
  ring: { cx: -1970, cz: -880, r1: 3500 },   // ring 1's inner edge (see the header: a build call until the season ring exists)
} as const

export type RootRole = 'horde' | 'raid'
export interface RootMem { horde: number; role: RootRole; sx: number; sz: number; act?: 'slam' | 'snatch'; ax?: number; az?: number; rx?: number; rz?: number }
export interface Horde { id: number; ang: number; dir: 1 | -1; raidT: number }
export interface RootState { hordes: Horde[]; immuneUntil: number; slamHoldUntil: number; cooldownUntil: number; slams: number; snatches: number; settled: number; raids: number; spawned: number }
export const newRoots = (): RootState => ({ hordes: [], immuneUntil: -1e9, slamHoldUntil: -1e9, cooldownUntil: -1e9, slams: 0, snatches: 0, settled: 0, raids: 0, spawned: 0 })

// ── the ring ──
export const ringPoint = (ang: number, r: number = ROOT.ring.r1) => ({ x: ROOT.ring.cx + Math.cos(ang) * r, z: ROOT.ring.cz + Math.sin(ang) * r })
export const ringAngle = (x: number, z: number) => Math.atan2(z - ROOT.ring.cz, x - ROOT.ring.cx)
/** metres from (x, z) to ring 1's edge (either side) */
export const offEdge = (x: number, z: number) => Math.abs(Math.hypot(x - ROOT.ring.cx, z - ROOT.ring.cz) - ROOT.ring.r1)
/** the unit vector pointing INWARD (toward the heart) at (x, z) */
export function inward(x: number, z: number) { const dx = ROOT.ring.cx - x, dz = ROOT.ring.cz - z, l = Math.hypot(dx, dz) || 1; return { x: dx / l, z: dz / l } }

// ── the choice ──
/** what a Rootwalker does at `d` m from its keeper: SLAM inside `start` (the line then lands), SNATCH just out of slam reach (and not
 *  past `max`) unless the keeper is grab-immune, else nothing (it keeps closing). Between start and reach it closes (a step more). */
export function rootChoice(d: number, immune: boolean): 'slam' | 'snatch' | null {
  if (d <= ROOT.slam.start) return 'slam'
  if (d > ROOT.slam.reach && d <= ROOT.snatch.max && !immune) return 'snatch'
  return null
}
/** is (px, pz) on the slam's line: from (x, z) along unit (ax, az), 0..reach ahead, within halfW (+ the keeper's own `pad`) across */
export function onSlamLine(x: number, z: number, ax: number, az: number, px: number, pz: number, pad = 0): boolean {
  const rx = px - x, rz = pz - z, along = rx * ax + rz * az, across = Math.abs(rx * az - rz * ax)
  return along >= -0.3 && along <= ROOT.slam.reach + pad && across <= ROOT.slam.halfW + pad
}
export const grabImmune = (c: Combat) => (c.clock ?? 0) < (c.roots?.immuneUntil ?? -1e9)

// ── spawning ──
export function spawnRootwalker(c: Combat, T: Terrain, x: number, z: number, horde: number, sx = 0, sz = 0, role: RootRole = 'horde'): Hollow {
  const h = spawnHollow(c, T, x, z, 'shambler')
  h.hp = h.maxHp = ROOT.hp; h.root = { horde, role, sx, sz }; h.state = 'wander'; h.t = 0
  return h
}
const rr = (c: Combat) => { c.seed = (c.seed * 1664525 + 1013904223) >>> 0; return c.seed / 4294967296 }
/** a horde on ring 1's edge near the keeper (`ahead` m along the edge, the walkable side), members in a loose clump round it */
export function spawnHorde(c: Combat, T: Terrain, kx: number, kz: number): Horde | null {
  const R = (c.roots ??= newRoots()), H = ROOT.horde, a0 = ringAngle(kx, kz), step = H.ahead / ROOT.ring.r1
  const may = (x: number, z: number) => T.walkable(x, z) && Number.isFinite(T.heightAt(x, z))
  for (const s of rr(c) < 0.5 ? [1, -1] : [-1, 1]) {
    const ang = a0 + s * step, P = ringPoint(ang)
    if (!may(P.x, P.z)) continue
    const hd: Horde = { id: c.nextId++, ang, dir: (rr(c) < 0.5 ? 1 : -1), raidT: H.raidEvery[0] + rr(c) * (H.raidEvery[1] - H.raidEvery[0]) }
    const want = H.min + Math.floor(rr(c) * (H.max - H.min + 1))
    let n = 0
    for (let t = 0; n < want && t < want * 5; t++) {
      const ma = rr(c) * Math.PI * 2, mr = n ? 1.5 + rr(c) * H.spread : 0, sx = Math.cos(ma) * mr, sz = Math.sin(ma) * mr
      if (!may(P.x + sx, P.z + sz)) continue
      spawnRootwalker(c, T, P.x + sx, P.z + sz, hd.id, sx, sz); n++
    }
    if (!n) continue
    R.hordes.push(hd); R.spawned += n
    return hd
  }
  return null
}

/** the hordes, once a step (before the bodies): spawn one by the keeper on the edge, move each along the edge, send raiders */
export function stepHordes(c: Combat, T: Terrain, feet: { x: number; z: number }, dt: number) {
  const R = c.roots; if (!R) return
  const now = c.clock ?? 0, H = ROOT.horde
  R.hordes = R.hordes.filter(hd => c.hollows.some(h => h.root?.horde === hd.id && h.hp > 0))
  if (!R.hordes.length && now >= R.cooldownUntil && c.keeper.hp > 0 && offEdge(feet.x, feet.z) < H.wakeR) {
    if (spawnHorde(c, T, feet.x, feet.z)) R.cooldownUntil = now + H.cooldown
    else R.cooldownUntil = now + 3   // nowhere to stand here (water, a tile still loading): try again shortly
  }
  for (const hd of R.hordes) {
    const ms = c.hollows.filter(h => h.root?.horde === hd.id && h.hp > 0)
    // the anchor drifts along the edge only as fast as its members keep up; it turns back at water / unloaded ground
    const behind = ms.filter(h => h.root!.role === 'horde' && h.state === 'wander')
    const P = ringPoint(hd.ang), lag = behind.length ? behind.reduce((a, h) => a + Math.hypot(P.x + h.root!.sx - h.x, P.z + h.root!.sz - h.z), 0) / behind.length : 0
    if (lag < 4) {
      const na = hd.ang + hd.dir * ROOT.drift * dt / ROOT.ring.r1, N = ringPoint(na + hd.dir * 6 / ROOT.ring.r1)
      if (T.walkable(N.x, N.z) && Number.isFinite(T.heightAt(N.x, N.z))) hd.ang = na; else hd.dir = (hd.dir === 1 ? -1 : 1)
    }
    // raids: every raidEvery s, 1-2 wandering members leave the horde and walk inward
    hd.raidT -= dt
    if (hd.raidT <= 0) {
      hd.raidT = H.raidEvery[0] + rr(c) * (H.raidEvery[1] - H.raidEvery[0])
      const free = ms.filter(h => h.root!.role === 'horde' && h.state === 'wander')
      if (free.length >= 3) {
        const n = Math.min(free.length - 2, H.raidN[0] + Math.floor(rr(c) * (H.raidN[1] - H.raidN[0] + 1)))
        for (const h of free.slice(0, n)) { const I = inward(h.x, h.z); h.root!.role = 'raid'; h.root!.rx = h.x + I.x * H.raidDist; h.root!.rz = h.z + I.z * H.raidDist; R.raids++ }
        c.events.push({ kind: 'root-raid', horde: hd.id, n })
      }
    }
  }
}

/** one Rootwalker's step. `tgt` = the keeper it is on (nearest; `mine` = my own keeper, else a party mate), `alive` = a keeper to
 *  hunt. Moves the body itself (the shamble, its steering) and lands its blows. */
export function stepRootwalker(c: Combat, T: Terrain, h: Hollow, feet: { x: number; y: number; z: number }, tgt: { x: number; y: number; z: number; id?: string }, alive: boolean, dt: number) {
  const m = h.root!, R = (c.roots ??= newRoots()), now = c.clock ?? 0, k = c.keeper, mine = tgt.id === undefined
  const dx = tgt.x - h.x, dz = tgt.z - h.z, d = Math.hypot(dx, dz)
  let mx = 0, mz = 0, speed = 0
  switch (h.state) {
    case 'wander': {
      if (alive && d < ROOT.notice) { h.state = 'chase'; break }
      if (m.role === 'raid' && m.rx !== undefined && m.rz !== undefined) {
        mx = m.rx - h.x; mz = m.rz - h.z; speed = ROOT.drift
        if (Math.hypot(mx, mz) < 2) { m.role = 'horde'; m.rx = m.rz = undefined }   // the raid walked its length: it rejoins its horde
        break
      }
      const hd = R.hordes.find(o => o.id === m.horde)
      if (!hd) break
      const P = ringPoint(hd.ang), sx = P.x + m.sx, sz = P.z + m.sz, far = Math.hypot(sx - h.x, sz - h.z)
      if (far < 0.6) break
      mx = sx - h.x; mz = sz - h.z; speed = ROOT.drift * (far > 3 ? ROOT.catchUp : 1)
      break
    }
    case 'chase': {
      if (!alive || d > ROOT.forget) { h.state = 'wander'; break }
      const winding = c.hollows.filter(o => o.root && (o.state === 'windup')).length
      const act = winding < ROOT.maxWinding ? rootChoice(d, !mine || grabImmune(c)) : null
      if (act === 'slam' && now >= R.slamHoldUntil) { h.state = 'windup'; h.t = ROOT.slam.windup; m.act = 'slam'; m.ax = dx / (d || 1); m.az = dz / (d || 1); h.yaw = Math.atan2(dx, dz); break }
      if (act === 'snatch') { h.state = 'windup'; h.t = ROOT.snatch.windup; m.act = 'snatch'; m.ax = dx / (d || 1); m.az = dz / (d || 1); h.yaw = Math.atan2(dx, dz); break }
      if (d > ROOT.slam.start * 0.8) { mx = dx; mz = dz; speed = ROOT.chase }   // close in (held during the gap after a snatch: it stands and waits)
      else h.yaw = Math.atan2(dx, dz)
      break
    }
    case 'windup':
      if (h.t > 0) break
      if (m.act === 'slam') {
        const ax = m.ax ?? 0, az = m.az ?? 1
        let hit = false
        if (mine && k.hp > 0 && onSlamLine(h.x, h.z, ax, az, feet.x, feet.z, 0.3 * (k.hit ?? 1)) && Math.abs(feet.y - h.y) < 1.8 && sees(T, h.x, h.y + BODY_Y, h.z, feet.x, feet.y + 0.9, feet.z)) {
          hit = true; hurtKeeper(c, ROOT.slam.damage); c.kick = { x: ax, z: az, m: KNOCK.mob }
        }
        if (c.others) for (const o of c.others) if (onSlamLine(h.x, h.z, ax, az, o.x, o.z, 0.3) && Math.abs(o.y - h.y) < 1.8) c.events.push({ kind: 'hurt-other', id: o.id, dmg: ROOT.slam.damage })
        R.slams++
        c.events.push({ kind: 'root-slam', id: h.id, x: h.x, z: h.z, ax, az, hit })
        h.state = 'recover'; h.t = ROOT.slam.recover
      } else {
        // the root arm reaches: the keeper is pulled `pull` m in if still in reach (and not grab-immune: another snatch may have landed)
        let hit = false
        if (mine && k.hp > 0 && !grabImmune(c) && d <= ROOT.snatch.max + 1 && d > 1.2 && sees(T, h.x, h.y + BODY_Y, h.z, feet.x, feet.y + 0.9, feet.z)) {
          hit = true
          const pull = Math.min(ROOT.snatch.pull, d - 1.2), kk: Kick = { x: -dx / d, z: -dz / d, m: pull, pull: true }
          c.kick = kk; hurtKeeper(c, ROOT.snatch.damage)
          R.immuneUntil = now + ROOT.snatch.immune; R.slamHoldUntil = now + ROOT.snatch.gap
        }
        R.snatches++
        c.events.push({ kind: 'root-snatch', id: h.id, x: h.x, z: h.z, hit })
        h.state = 'recover'; h.t = ROOT.snatch.after
      }
      m.act = undefined
      break
    case 'recover': case 'stagger': case 'lunge': case 'charge':
      if (h.t <= 0) h.state = alive && d < ROOT.forget ? 'chase' : 'wander'
      break
  }
  if (speed > 0 && Math.hypot(mx, mz) > 1e-6) {
    const l = Math.hypot(mx, mz), nx = h.x + (mx / l) * speed * dt, nz = h.z + (mz / l) * speed * dt
    const sfree = structFree(T, h, ROOT.radius)
    const out = solidTop(c, h.x, h.z) !== null, free = (x: number, z: number) => T.walkable(x, z) && Number.isFinite(T.heightAt(x, z)) && (out || solidTop(c, x, z) === null) && (!sfree || sfree(x, z))
    if (free(nx, nz)) { h.x = nx; h.z = nz } else if (free(nx, h.z)) h.x = nx; else if (free(h.x, nz)) h.z = nz
    h.yaw = Math.atan2(mx, mz)
  }
  h.y = T.heightAt(h.x, h.z)
}
