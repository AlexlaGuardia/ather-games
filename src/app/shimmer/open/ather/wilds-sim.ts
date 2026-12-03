// BETA M120: an OFFLINE fight sim for the 09-24 KEEPER rule (a newcomer with the default gun keeps pace). A scripted
// "newcomer" keeper on flat open ground: hip-fires the Repeater at a human tap rate with a little aim error, backs off a
// shambler that gets close, strafes otherwise, and steps out of a champion's tell. No React, no three: it drives
// combat.ts / champion.ts exactly as the scene does. Numbers, not a pass/fail: wilds-teeth.test.ts asserts on them.
import { newCombat, spawnHollow, spawnCrawler, stepCombat, fire, stepTrigger, heldGun, M151, BODY_Y, POOLER, poolerScale, type Combat, type Terrain, type HollowKind } from './combat'
import { newSpiritFight, stepSpirits, noteKeeper, healthOf, type SpiritFight } from '../shared/spirit-fight'
import { RANGE_GUNS } from '../shared/gunplay'
import { newRoots, spawnRootwalker, type RootKind } from './rootwalkers'   // BETA M131 s1
import { wakeChampion, champVulnerable, tellOf, windupOf, CHAMP, champHitDims, type Champion } from './champion'
/** M357 model s2: where a keeper aims at a champion = its drawn chest (the mantle's hangs forward of its feet; flag off the old body) */
const chestOf = (c: { champ2?: boolean }, ch: Champion) => { const D = champHitDims(c, ch); return { x: ch.x + Math.sin(ch.yaw) * D.bodyZ, y: ch.y + D.bodyY, z: ch.z + Math.cos(ch.yaw) * D.bodyZ } }

export const FLAT: Terrain = { heightAt: () => 0, walkable: () => true }
/** BETA M357 s3: a lobbed glob's marked spot under these feet, seen for a human's reaction (BOT.react): the way off its line (unit,
 *  sideways from the line the champion threw along), else null. The marks are on the ground for the whole 3 s arc */
export function lobOn(c: Combat, f: { x: number; z: number }): { x: number; z: number } | null {
  const ch = c.champ
  for (const s of c.spits) {
    const L = s.lob; if (!L || !ch || L.t0 - (s.life - 1.5) < BOT.react || Math.hypot(L.tx - f.x, L.tz - f.z) > L.splashR + 0.6) continue
    const lx = L.tx - ch.x, lz = L.tz - ch.z, ll = Math.hypot(lx, lz) || 1, ux = lx / ll, uz = lz / ll, sd = Math.sign((f.x - ch.x) * uz - (f.z - ch.z) * ux) || 1
    return { x: uz * sd, z: -ux * sd }
  }
  return null
}
/** BETA M357 s3: a blow's shove moves the bot's feet (the walker's hop, flat ground: the whole shove, at once). Flags off c.kick is never set */
export function kicked(c: Combat, feet: { x: number; z: number }) { if (c.kick) { feet.x += c.kick.x * c.kick.m; feet.z += c.kick.z * c.kick.m; c.kick = undefined } }
export interface FightResult { cleared: boolean; died: boolean; secs: number; taken: number; shots: number
  /** M357 s1 (championFight only): damage the champion itself did to the keeper (+ a duo mate), what its crawlers / adds did, the
   *  mate's death, crawlers shed, and when it tore free (s; -1 = never; flag off it has no column) */
  champHurt?: number; addHurt?: number; by?: Record<string, number>; mateDied?: boolean; crawlers?: number; freeAt?: number }

const DT = 1 / 60, WALK = 4.2
/** a newcomer's trigger finger and aim: ~4 taps/s, ~1.2 deg of their own error on top of the gun's hip cone */
export const BOT = { tap: 0.25, aimErr: 0.021, strafe: 2.6, flip: 1.6, backOff: 5, timeout: 240, react: 0.35 }   // react (M357 s1, champ2 only): s before a lunge's sidestep starts

function botStep(c: Combat, feet: { x: number; y: number; z: number }, t: number, jit: () => number) {
  const ch = c.champ
  let near: { x: number; y: number; z: number; d: number; shambler: boolean } | null = null
  for (const h of c.hollows) {
    if (h.sink !== undefined && h.sink > 1) continue   // M358 s2 (?hollows2=1 only: flag off nothing sinks): a Hollow under its ground is out of sight
    const d = Math.hypot(h.x - feet.x, h.z - feet.z)
    if (!near || d < near.d) near = { x: h.x, y: h.kind === 'floater' ? h.y : h.kind === 'pooler' ? h.y + POOLER.bodyY * poolerScale(h.mass) : h.y + BODY_Y, z: h.z, d, shambler: h.kind !== 'floater' }
  }
  // what to shoot: adds that are close first, else the champion when it can be hurt, else the nearest Hollow
  let aimAt: { x: number; y: number; z: number } | null = near
  if (ch && champVulnerable(ch) && (!near || near.d > 9)) aimAt = { x: ch.x, y: ch.y + CHAMP.bodyY, z: ch.z }
  const onChamp = !!ch && aimAt !== near   // M357 model s2: it moves off the champion's feet (as before) and SHOOTS at its drawn chest
  // M152: a two-gun bot picks its gun for the range of what it is about to shoot (unset = the one gun, as before)
  if (SIM.pick) SIM.pick(c, aimAt ? Math.hypot(aimAt.x - feet.x, aimAt.z - feet.z) : Infinity, DT)
  const held = heldGun(c.gun), charge = (c.gun as { charge?: number }).charge ?? 0
  // M151: a held gun is asked every frame (its trigger released when there is nothing to shoot); the rest, a tap when the finger is ready
  if (held ? aimAt || (c.keeper.burstLeft ?? 0) > 0 : aimAt && c.keeper.sinceShot >= Math.max(M151.hold.includes(c.gun.id) ? 0 : BOT.tap, charge ? c.gun.fireCd + charge : 0)) {
    const at = onChamp && ch ? chestOf(c, ch) : aimAt ?? { x: feet.x, y: 1.62, z: feet.z - 1 }
    const eye = { x: feet.x, y: feet.y + 1.62, z: feet.z }
    let ax = at.x - eye.x, ay = at.y - eye.y, az = at.z - eye.z
    const l = Math.hypot(ax, ay, az) || 1; ax = ax / l + jit() * BOT.aimErr; ay = ay / l + jit() * BOT.aimErr; az = az / l + jit() * BOT.aimErr
    const l2 = Math.hypot(ax, ay, az), dir = { x: ax / l2, y: ay / l2, z: az / l2 }
    if (held) stepTrigger(c, eye, dir, false, !!aimAt, DT); else fire(c, eye, dir)
  } else if (held) stepTrigger(c, feet, { x: 0, y: 0, z: -1 }, false, false, DT)
  // where to go
  let mx = 0, mz = 0, sp = 0
  const tell = tellOf(ch), lob = ch ? lobOn(c, feet) : null
  if (lob && ch) { mx = lob.x; mz = lob.z; sp = WALK }   // M357 s3: a marked landing spot under it (read after a human's reaction): step off the line
  else if (tell && ch && Math.hypot(ch.x - feet.x, ch.z - feet.z) < Math.max(12, (tell.len ?? 0) + 2)) {   // M357 s1: a longer tell strip is read from further off
    // out of the tell: away from the champion and off its line
    const ox = feet.x - ch.x, oz = feet.z - ch.z; mx = ox - tell.az * 3; mz = oz + tell.ax * 3; sp = WALK
    // M357 s1 (?champ2=1 only, so the flag-off gates walk the old bot): a 14 m lunge strip is not outrun backwards: step OFF the line, to its nearer side
    if (c.champ2 && tell.kind === 'lunge' && tell.p * windupOf(ch, 'lunge') >= BOT.react) {   // after a human's reaction (before it: the old back-off)
      const sd = Math.sign(ox * tell.az - oz * tell.ax) || 1; mx = tell.az * sd; mz = -tell.ax * sd }
  } else if (near && near.shambler && near.d < BOT.backOff) { mx = feet.x - near.x; mz = feet.z - near.z; sp = WALK * 0.88 }
  else if (SIM.style === 'kite' && ch && champVulnerable(ch)) {
    // M357 s1: the Discord tester's fight: hold 13-17 m off the champion (outside its slam and its lunge) and strafe round it
    const cd = Math.hypot(ch.x - feet.x, ch.z - feet.z), ox = (feet.x - ch.x) / (cd || 1), oz = (feet.z - ch.z) / (cd || 1), side = Math.floor(t / BOT.flip) % 2 ? 1 : -1
    const radial = cd < 13 ? 1 : cd > 17 ? -1 : 0
    mx = ox * radial * 2 - oz * side; mz = oz * radial * 2 + ox * side; sp = radial ? WALK : BOT.strafe
  }
  else if (aimAt) { const side = Math.floor(t / BOT.flip) % 2 ? 1 : -1; mx = -(aimAt.z - feet.z) * side; mz = (aimAt.x - feet.x) * side; sp = BOT.strafe }
  // stay in the arena (a real keeper does not run off forever)
  if (Math.hypot(feet.x, feet.z) > (SIM.style === 'kite' ? 45 : 26)) { mx = -feet.x; mz = -feet.z; sp = WALK }
  const ml = Math.hypot(mx, mz)
  if (ml > 0 && sp > 0) { feet.x += (mx / ml) * sp * DT; feet.z += (mz / ml) * sp * DT }
}

/** M127: walk each sim fight with a trio of following spirits (the fight brain as the scene drives it); off = the newcomer alone.
 *  `ran` = the trio's totals of every fight walked since it was last cleared. */
export const SIM: { trio: boolean; gun?: string; style?: 'newborn' | 'kite'; pick?: (c: Combat, dist: number, dt: number) => void; ran: { keeper: number; spirits: number; fights: number; worst: number; hit: number; mend: number; slow: number; nothing: number; chases: number; chaseSecs: number; chaseMin: number } } =
  { trio: false, ran: { keeper: 0, spirits: 0, fights: 0, worst: 0, hit: 0, mend: 0, slow: 0, nothing: 0, chases: 0, chaseSecs: 0, chaseMin: Infinity } }
const simCombat = (seed: number) => { const c = newCombat(seed); if (SIM.gun) { const g = RANGE_GUNS.find(r => r.id === SIM.gun)!; c.gun = g; c.keeper.ammo = g.clip } return c }
function makeTrio(seed: number) {
  const F = newSpiritFight(seed), at = ['a', 'b', 'c'].map(id => ({ id, x: 0, z: 2 })); let keeper = 0, spirits = 0, lastN = 0, lk = 0, ls = 0
  const tick = (c: Combat, feet: { x: number; y: number; z: number }, step: () => void) => {
    const before = healthOf(c), eye = { x: feet.x, y: feet.y + 1.62, z: feet.z }
    at.forEach((s, i) => { const t = F.slots.get(s.id) ?? { x: feet.x + (i - 1) * 1.6, z: feet.z + 2.3 }, d = Math.hypot(t.x - s.x, t.z - s.z), m = Math.min(d, 6 * DT); if (d > 0) { s.x += (t.x - s.x) / d * m; s.z += (t.z - s.z) / d * m } })
    stepSpirits(F, c, feet, eye, { x: 0, y: 0, z: -1 }, at, DT); step(); noteKeeper(F, c, before)
    if (F.n !== lastN) { lastN = F.n; keeper += lk; spirits += ls }
    lk = F.keeperDealt; ls = F.spiritDealt
  }
  const end = () => { const R = SIM.ran, k = keeper + lk, s = spirits + ls; R.keeper += k; R.spirits += s; R.fights++; R.worst = Math.max(R.worst, k > 0 ? s / k : 0)
    R.hit += F.seen.hit; R.chases += F.seen.chases; R.chaseSecs += F.seen.chaseSecs; R.chaseMin = Math.min(R.chaseMin, F.seen.chaseMin); R.mend += F.seen.mend; R.slow += F.seen.slow; R.nothing += F.seen.nothing }
  return { tick, end, F: F as SpiritFight }
}

function run(c: Combat, feet: { x: number; y: number; z: number }, done: () => boolean, seed: number): FightResult {
  const trio = SIM.trio ? makeTrio(seed) : null
  const r = runFight(c, feet, done, seed, trio?.tick); trio?.end(); return r
}
function runFight(c: Combat, feet: { x: number; y: number; z: number }, done: () => boolean, seed: number, around?: (c: Combat, feet: { x: number; y: number; z: number }, step: () => void) => void): FightResult {
  let s = seed * 2654435761 >>> 0
  const jit = () => { s = (s * 1664525 + 1013904223) >>> 0; return (s / 4294967296) * 2 - 1 }
  let t = 0, taken = 0, shots = 0
  while (t < BOT.timeout) {
    const hp0 = c.keeper.hp
    botStep(c, feet, t, jit)
    if (around) around(c, feet, () => stepCombat(c, FLAT, feet, DT)); else stepCombat(c, FLAT, feet, DT)
    kicked(c, feet)
    t += DT
    for (const e of c.events) if (e.kind === 'fired') shots++
    taken += Math.max(0, hp0 - c.keeper.hp)
    if (c.keeper.hp <= 0) return { cleared: false, died: true, secs: t, taken, shots }
    if (done()) return { cleared: true, died: false, secs: t, taken, shots }
  }
  return { cleared: false, died: false, secs: t, taken, shots }
}

/** A pack fight: `kinds` spawned in a loose clump ~22 m out, all already on the keeper. `group` (M120) ties them into
 *  one pack when the build has packs; null = the old loose strays. */
export function packFight(seed: number, kinds: HollowKind[], group?: (c: Combat, ids: number[]) => void, drained = false): FightResult {
  const c = simCombat(seed), feet = { x: 0, y: 0, z: 0 }
  if (drained) c.drained = () => true   // M120 s2: all of it drained ground, so poolers pool (the worst case)
  const ids: number[] = []
  kinds.forEach((k, i) => {
    const a = 0.3 + i * 0.5, h = spawnHollow(c, FLAT, Math.cos(a) * 2 + 22, Math.sin(a) * 2, k)
    h.state = 'chase'; ids.push(h.id)
  })
  group?.(c, ids)
  return run(c, feet, () => c.hollows.length === 0, seed)
}

/** BETA M358 s4 (s3 had this on poolers, retired): a brood of `n` CRAWLER bits (one champion's sheds, ?champ2=1) dropped 22 m out
 *  1.5-4 m apart, none aware of the keeper. The keeper leaves it alone for `wait` s (90 m off, out of every sight, not shooting), then
 *  the newborn bot fights what is there (a final form keeps dropping crawlers through the fight). `mass` / `form` = the biggest body when
 *  the fight starts; `drops` = crawlers its final form dropped, the wait and the fight together. */
export function broodFight(seed: number, n: number, wait: number, flag: boolean): FightResult & { mass: number; form: string; drops: number } {
  const c = simCombat(seed), feet = { x: 0, y: 0, z: 0 }
  if (flag) c.hollows2 = true
  let s = seed * 40503 >>> 0, drops = 0
  const r = () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296 }
  for (let i = 0; i < n; i++) { const a = r() * Math.PI * 2, d = i ? 1.5 + r() * 2.5 : 0; spawnCrawler(c, FLAT, 22 + Math.cos(a) * d, Math.sin(a) * d, 'sim:brood') }
  const away = { x: 0, y: 0, z: -90 }   // out of every Hollow's sight while it waits
  const count = () => { for (const e of c.events) if (e.kind === 'champ-shed' && e.crawler) drops++ }
  for (let t = 0; t < wait; t += DT) { stepCombat(c, FLAT, away, DT); count() }
  for (const h of c.hollows) if (h.state !== 'wander') { h.state = 'wander'; h.t = 0 }
  const big = c.hollows.reduce((b, h) => Math.max(b, h.mass ?? 1), 0), form = c.hollows.find(h => (h.mass ?? 1) === big)?.form ?? 'crawler'
  const res = run(c, feet, () => { count(); return c.hollows.length === 0 }, seed)
  return { ...res, mass: big, form, drops }
}

/** BETA M131 s1 (?rootwalkers=1): `n` Rootwalkers already on the keeper, ~12 m out (a raid of 1-2, or a brush with a horde's edge):
 *  the newborn bot fights them (it reads them as walkers: shoots the nearest, backs off inside 5 m). Slams and snatches as built. */
/** s2b: `kinds` = each body's variant in order (unset/undefined = plain), e.g. ['vine', 'roller', undefined] for a mixed horde edge */
export function rootFight(seed: number, n: number, kinds: (RootKind | undefined)[] = []): FightResult & { slams: number; snatches: number; pulled: number; drained: number; bursts: number; rallied: number } {
  const c = simCombat(seed), feet = { x: 0, y: 0, z: 0 }
  c.roots = newRoots()   // far off ring 1's edge (> wakeR): no horde spawns, only these
  for (let i = 0; i < n; i++) { const a = 0.4 + i * 0.6, h = spawnRootwalker(c, FLAT, Math.cos(a) * 12, Math.sin(a) * 12, 0, 0, 0, 'horde', kinds[i]); h.state = 'chase' }
  let pulled = 0
  const r = run(c, feet, () => { for (const e of c.events) if (e.kind === 'root-snatch' && e.hit) pulled++; return c.hollows.length === 0 }, seed)
  return { ...r, slams: c.roots.slams, snatches: c.roots.snatches, pulled, drained: c.roots.drained, bursts: c.roots.bursts, rallied: c.roots.rallied }
}

/** The first-settlement champion (Lamps Out's node fight): three bars, two waves, the adds included. */
export function championFight(seed: number, poolers = 0): FightResult {
  const c = simCombat(seed), feet = { x: 0, y: 0, z: 16 }
  wakeChampion(c, FLAT, { id: 'sim:0', tile: 't', biome: 0, x: 0, z: 0, i: 0, j: 0 } as Parameters<typeof wakeChampion>[2])
  // M120 s2: a brood of poolers already on the node's drained ground when it wakes: they pool and join the fight
  if (poolers) { c.drained = () => true; for (let i = 0; i < poolers; i++) { const h = spawnHollow(c, FLAT, -10 + i * 1.2, -6, 'pooler'); h.state = 'chase' } }
  return run(c, feet, () => !c.champ && c.hollows.length === 0, seed)
}

export interface Summary { n: number; cleared: number; died: number; secs: number; taken: number }
export function summarise(rs: FightResult[]): Summary {
  const won = rs.filter(r => r.cleared)
  const avg = (f: (r: FightResult) => number, xs: FightResult[]) => xs.length ? Math.round(xs.reduce((a, r) => a + f(r), 0) / xs.length * 10) / 10 : 0
  return { n: rs.length, cleared: won.length, died: rs.filter(r => r.died).length, secs: avg(r => r.secs, won), taken: avg(r => r.taken, rs) }
}

/** BETA M357 s1: the champion fight the rework is tuned on. `champ2` = the reworked champion (?champ2=1); `duo` = a second keeper
 *  (a kiting bot with its own Repeater, its own clip, its hp from 'hurt-other'); `style` via SIM.style (newborn = the old bot,
 *  kite = a tester holding 13-17 m off). `blows` = what the champion's own attacks did to the keeper (a frame where it acted),
 *  the rest of `taken` is its volley's spits and its adds. Timeout 480 s (a 2-4 min fight must fit). */
export function championDuel(seed: number, o: { champ2?: boolean; duo?: boolean; poolers?: number; timeout?: number } = {}): FightResult {
  const c = simCombat(seed), feet = { x: 0, y: 0, z: 16 }
  if (o.champ2) c.champ2 = true
  wakeChampion(c, FLAT, { id: 'sim:0', tile: 't', biome: 0, x: 0, z: 0, i: 0, j: 0 } as Parameters<typeof wakeChampion>[2])
  if (o.poolers) { c.drained = () => true; for (let i = 0; i < o.poolers; i++) { const h = spawnHollow(c, FLAT, -10 + i * 1.2, -6, 'pooler'); h.state = 'chase' } }
  const mate = o.duo ? { id: 'mate', x: 8, y: 0, z: 14, hp: c.keeper.maxHp, ammo: c.gun.clip, reloading: 0, sinceShot: 99, bloom: 0 } : null
  if (mate) c.others = [mate]
  let s = seed * 2654435761 >>> 0
  const jit = () => { s = (s * 1664525 + 1013904223) >>> 0; return (s / 4294967296) * 2 - 1 }
  let t = 0, taken = 0, shots = 0, blows = 0, crawlers = 0, freeAt = -1, mateDied = false
  const by: Record<string, number> = {}
  const T = o.timeout ?? 480, ch0 = c.champ!
  const out = (cleared: boolean, died: boolean): FightResult => ({ cleared, died, secs: t, taken, shots, champHurt: blows, addHurt: taken - blows, by, mateDied, crawlers, freeAt })
  while (t < T) {
    const hp0 = c.keeper.hp, ch = c.champ, was = ch?.state, wasRoot = ch?.root, what = ch ? (ch.tearing ? 'tear' : ch.root && ch.attack === 'lunge' ? 'reach' : ch.attack ?? 'none') : 'none'
    botStep(c, feet, t, jit)
    if (mate && !mateDied) mateStep(c, mate, t, jit)
    stepCombat(c, FLAT, feet, DT)
    kicked(c, feet)
    t += DT
    const acted = !!ch && (was === 'act' || ch.state === 'act' || (was === 'windup' && ch.state !== 'windup'))
    for (const e of c.events) {
      if (e.kind === 'fired') shots++
      if (e.kind === 'champ-shed' && e.crawler) crawlers++
      if (e.kind === 'hurt-other' && mate && e.id === mate.id) { mate.hp -= e.dmg; if (mate.hp <= 0) { mateDied = true; c.others = undefined } }
    }
    if (wasRoot && ch0.root === 0 && freeAt < 0) freeAt = t
    const lost = Math.max(0, hp0 - c.keeper.hp); taken += lost; if (acted) { blows += lost; if (lost) by[what] = (by[what] ?? 0) + lost }
    if (c.keeper.hp <= 0) return out(false, true)
    if (!c.champ && c.hollows.length === 0) return out(true, false)
  }
  return out(false, false)
}
/** the duo's second keeper: kites like SIM.style 'kite' on the far side, taps its own Repeater at the champion (else the nearest add) */
function mateStep(c: Combat, m: { x: number; y: number; z: number; ammo: number; reloading: number; sinceShot: number; bloom: number }, t: number, jit: () => number) {
  m.sinceShot += DT
  if (m.reloading > 0) { m.reloading -= DT; if (m.reloading <= 0) { m.reloading = 0; m.ammo = c.gun.clip } }
  const ch = c.champ
  let near: { x: number; y: number; z: number; d: number } | null = null
  for (const h of c.hollows) { const d = Math.hypot(h.x - m.x, h.z - m.z); if (!near || d < near.d) near = { x: h.x, y: h.y + BODY_Y, z: h.z, d } }
  let at: { x: number; y: number; z: number } | null = near && near.d < 9 ? near : ch && champVulnerable(ch) ? chestOf(c, ch) : near
  if (at && m.sinceShot >= BOT.tap) {
    const eye = { x: m.x, y: m.y + 1.62, z: m.z }
    let ax = at.x - eye.x, ay = at.y - eye.y, az = at.z - eye.z
    const l = Math.hypot(ax, ay, az) || 1; ax = ax / l + jit() * BOT.aimErr; ay = ay / l + jit() * BOT.aimErr; az = az / l + jit() * BOT.aimErr
    const l2 = Math.hypot(ax, ay, az), k = c.keeper, keep = { ammo: k.ammo, reloading: k.reloading, sinceShot: k.sinceShot, bloom: k.bloom }
    Object.assign(k, { ammo: m.ammo, reloading: m.reloading, sinceShot: m.sinceShot, bloom: 0 })
    fire(c, eye, { x: ax / l2, y: ay / l2, z: az / l2 })
    m.ammo = k.ammo; m.reloading = k.reloading; m.sinceShot = k.sinceShot
    Object.assign(k, keep)
    c.events = c.events.filter(e => e.kind !== 'fired')   // the keeper's shot count stays the keeper's
  }
  let mx = 0, mz = 0, sp = 0
  const tell = tellOf(ch), lob = ch ? lobOn(c, m) : null
  if (lob) { mx = lob.x; mz = lob.z; sp = WALK }   // M357 s3: off the volley's marked line
  else if (near && near.d < BOT.backOff) { mx = m.x - near.x; mz = m.z - near.z; sp = WALK * 0.88 }
  else if (ch) {
    const cd = Math.hypot(ch.x - m.x, ch.z - m.z), ox = (m.x - ch.x) / (cd || 1), oz = (m.z - ch.z) / (cd || 1), side = Math.floor(t / BOT.flip) % 2 ? -1 : 1
    if (tell && cd < Math.max(12, (tell.len ?? 0) + 2)) { mx = ox - tell.az * 3; mz = oz + tell.ax * 3; sp = WALK }
    else { const radial = cd < 13 ? 1 : cd > 17 ? -1 : 0; mx = ox * radial * 2 - oz * side; mz = oz * radial * 2 + ox * side; sp = radial ? WALK : BOT.strafe }
  }
  if (Math.hypot(m.x, m.z) > 45) { mx = -m.x; mz = -m.z; sp = WALK }
  const ml = Math.hypot(mx, mz)
  if (ml > 0 && sp > 0) { m.x += (mx / ml) * sp * DT; m.z += (mz / ml) * sp * DT }
}
