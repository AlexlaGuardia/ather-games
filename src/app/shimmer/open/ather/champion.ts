// THE NODE'S CHAMPION — the big Hollow that rises out of an infected node (Alex 11-14): three health bars; each break
// summons a wave; the second bar changes the attack COMBINATIONS; the third is PANIC, random patterns; every attack
// telegraphed. Kill it: a big chunk of grey matter, and the node clears for now.
//
// Build vocabulary only: "champion" is not a canon name and never shows in the UI (the HUD says HOLLOW). Look follows
// design-briefs/hollows.md (goop, no colour of its own); it walks, because only the ranged form floats.
//
// Three attacks, each with a tell you can read and a way out:
//   SLAM   — rears up, a ring grows on the ground round it; be outside the ring when it lands.
//   LUNGE  — locks a line at you, a strip shows it; step off the line.
//   VOLLEY — swells and brightens, then a fan of slow spits; strafe across the fan.
// Bar 1: one attack at a time, chosen by range. Bar 2: two-attack COMBOS. Bar 3: panic, 1–3 random attacks with a
// short rest, but a windup never drops below PANIC_MIN_WINDUP: always telegraphed.
//
// ★ PURE, like combat.ts (which steps it and routes rounds into it).

import { spawnHollow, spawnCrawler, hurtKeeper, structFree, sees, STEER_LOOK, type Combat, type Terrain } from './combat'
import { steer, type SteerMem } from './obstacles'
import type { WildsNode } from './nodes'
import { startCrumble } from './champ-crumble'
import { lobVolley, sweptTouch, kickFrom, addKick, KNOCK, LUNGE_FRONT } from './champ-moves'   // BETA M357 s3 (?champ2=1): volley, swept lunge, knockback
import { CHAMP2, shedTakes, chunksOff, rouses, rouseFrac, inStrip, partyBar, partyCap, partyN } from './champ2'

export type Attack = 'slam' | 'lunge' | 'volley'
export type ChampState = 'rise' | 'idle' | 'windup' | 'act' | 'recover' | 'submerge' | 'home'
export interface Champion {
  nodeId: string; nx: number; nz: number          // the node it guards
  x: number; y: number; z: number; yaw: number
  bar: 0 | 1 | 2; hp: number
  state: ChampState; t: number                    // seconds left in the state
  attack: Attack | null; queue: Attack[]
  ax: number; az: number                          // locked aim (unit) for lunge/volley
  hitDone: boolean; hitFlash: number; hitO?: string[]   // M156 s3: the party mates this lunge already reached
  nX?: number; nZ?: number                         // M156 s3 (a guest): where the host last said it was
  sink: number                                     // 0 = standing, 1 = under the ooze (draw only)
  sm?: SteerMem                                    // M117 s3: which way round a structure it committed to
  by?: string                                      // BETA M348 s4 (?bubbles=1): who runs it when not me (shared/zone-champ.ts)
  // BETA M357 s1 (?champ2=1 only; unset flag off): 1 = still rooted in its leak column; damage taken rooted and seconds a keeper
  // stood close (the rouse); the TEAR is under way (a slam's tell); damage banked toward the next chunk; seconds since it was hurt
  root?: 0 | 1; roused?: number; nearS?: number; tearing?: boolean; shedAcc?: number; quietT?: number
  // M357 s2: keepers engaged (the most it has seen since it last rooted at home): a bar's hp and its crawler cap scale with it
  party?: number
  kids?: number[]                                   // M357 s2: ids of its live crawlers (the wire: a guest draws them small)
  rouseP?: number                                   // M357 s2: how near the rouse, 0..1 (drawn: the tremor; on the wire)
}
/** is this champion somebody else's to run? (M348 s4: per champion under bubbles, by its zone's owner; else the whole sim's `remote`) */
export const champRemote = (c: Combat, ch: Champion) => c.bubbles ? ch.by !== undefined : !!c.remote
/** BETA M348 s6: every champion on the page (c.champ, then c.champs; flag off c.champs is unset, so this is [c.champ] at most) */
export const allChamps = (c: Combat): Champion[] => (c.champ ? (c.champs?.length ? [c.champ, ...c.champs] : [c.champ]) : [])
/** M348 s6: a champion leaves the page (fell, sank home, let go): out of c.champs, else out of c.champ, and the next one moves up so
 *  c.champ is set while any is up. Flag off (no c.champs) this is exactly the old `c.champ = undefined`. */
export function dropChamp(c: Combat, ch: Champion | undefined) {
  if (c.champs?.length) {
    const i = ch ? c.champs.indexOf(ch) : -1
    if (i >= 0) { c.champs.splice(i, 1); return }
    if (!ch || ch === c.champ) c.champ = c.champs.shift()
    return
  }
  c.champ = undefined
}
/** M348 s6: put a champion on the page: in c.champ when free, else beside it in c.champs */
export function addChamp(c: Combat, ch: Champion) {
  if (!c.champ) c.champ = ch
  else if (c.champ !== ch && !c.champs?.includes(ch)) (c.champs ??= []).push(ch)
}

/** M245 s2 (Alex 11-27: "CHAMPIONS 500 HP per bar"): a bar's hp (was 270 = 150 x M245_CHAMP_SCALE) */
export const CHAMP_BAR_HP = 500
/** M245 s2: the champion's scale over its pre-M245 numbers (bar 150, heal 40/s, wave adds 30 / 20): the heal and the wave adds keep
 *  M245's ratio to the bar (M245 scaled all three by M245_CHAMP_SCALE, so the ratio is the old one) */
export const CHAMP_SCALE = CHAMP_BAR_HP / 150
export const CHAMP = {
  // M245: the guns were re-numbered (gunplay.ts M245_DAMAGE / HEAD_MULT); a bar's hp was scaled by M245_CHAMP_SCALE (270); M245 s2: Alex set it, CHAMP_BAR_HP 500 (was 150)
  barHp: CHAMP_BAR_HP, bars: 3, radius: 1.0, height: 3.6,
  headY: 3.15, headR: 0.55, bodyY: 1.7, bodyR: 1.0, headZ: 0, bodyZ: 0,   // headZ/bodyZ (M357 model s2): metres along its facing (the old body stands straight)
  walk: 1.35, keepNear: 3.5, leash: 55, rise: 2.0, submerge: 3.2,
  // attacks: windup = the tell; then the act
  slam: { windup: 1.0, r: 5.5, damage: 24, act: 0.25 },
  lunge: { windup: 0.8, len: 11, width: 1.7, damage: 20, act: 0.45 },
  volley: { windup: 0.9, n: 5, fan: 0.42, speed: 10, damage: 10, act: 0.2 },
  recover: [1.6, 1.25, 0.8] as const,              // rest after a combo, per bar
  comboGap: 0.35,
  slamRange: 7,
  panicWindupScale: 0.72,
  chunk: 30,                                       // grey matter for the kill
}
export const PANIC_MIN_WINDUP = 0.55
/** M357 s1: the body the rounds hit (flag off: CHAMP's; ?champ2=1: the 2.75x one) and a bar's hp */
export const champDims = (c: { champ2?: boolean }, ch?: { root?: 0 | 1 }) => (c.champ2 || ch?.root !== undefined ? CHAMP2 : CHAMP)
const CHAMP2_LOOSE = { ...CHAMP2, ...CHAMP2.loose }
/** M357 model s2: the volumes the rounds hit: champDims, and torn free the mantle's head and chest stoop lower and further out */
export const champHitDims = (c: { champ2?: boolean }, ch?: { root?: 0 | 1 }) => (ch?.root === 0 ? CHAMP2_LOOSE : champDims(c, ch))   // M357 s2: a reworked one (root set: the host's word) is the big body on any page
export const barHpOf = (c: { champ2?: boolean }) => (c.champ2 ? CHAMP2.barHp : CHAMP.barHp)
/** M357 s2: THIS champion's bar: a reworked one's grows with the keepers engaged (partyBar); flag off the old 500 */
export const barOf = (c: { champ2?: boolean }, ch: { root?: 0 | 1; party?: number }) => (c.champ2 || ch.root !== undefined ? partyBar(ch.party ?? 1) : CHAMP.barHp)
/** M357 s2: keepers engaged right now: me (alive) and each mate inside party.r of it or its node */
export function engagedOf(c: Combat, ch: Champion, me: { x: number; z: number }): number {
  const R = CHAMP2.party.r, near = (p: { x: number; z: number }) => Math.min(Math.hypot(p.x - ch.x, p.z - ch.z), Math.hypot(p.x - ch.nx, p.z - ch.nz)) < R
  return (c.keeper.hp > 0 && near(me) ? 1 : 0) + (c.others ?? []).filter(near).length
}
/** M357 s2: more keepers joined: the bar grows to the new party's, keeping the fraction it was on (never shrinks mid-fight) */
export function partyUp(ch: Champion, n: number) {
  const was = partyN(ch.party ?? 1), now = partyN(n)
  if (now <= was) return
  ch.hp = ch.hp * partyBar(now) / partyBar(was); ch.party = now
}
/** M251 s2 (Alex 11-28 07:5x): the FIRST champion, the first settlement's big one (M70), drops 100 grey matter so Greg's fold
 *  (garden-fold.ts FOLD_COST 100) is paid from it. The page names that node while First Steps waits on it (null = none). */
export const FIRST_CHUNK = 100
let bigOneNode: string | null = null
export const setBigOneNode = (id: string | null) => { bigOneNode = id }
/** M360 s5: shared/roof-boss.ts ROOF_BOSS_PREFIX (kept here as a literal: champion.ts imports nothing of shared/; roof-boss.test asserts they agree) */
export const ROOF_BOSS = 'roofboss:'
export const champChunk = (nodeId: string) => (bigOneNode !== null && nodeId === bigOneNode ? FIRST_CHUNK : CHAMP.chunk)
/** The waves a break summons: [shamblers, floaters], ringed round the node. */
export const WAVES: [number, number][] = [[4, 0], [4, 2]]
/** M120 (keeper rule, 09-24): the Wilds' Hollows got tougher (combat.ts SHAMBLER/FLOATER hp), but a champion's wave adds keep
 *  the pre-M120 bodies, so the first-settlement champion stays a fight a newcomer wins (wilds-sim.ts measures it). */
export const WAVE_HP = { shambler: Math.round(30 * CHAMP_SCALE), floater: Math.round(20 * CHAMP_SCALE) }   // M245: x the champion's scale (was 30 / 20; 54 / 36 at M245; 100 / 67 at M245 s2's 500 bar)

const rnd = (c: Combat) => { c.seed = (c.seed * 1664525 + 1013904223) >>> 0; return c.seed / 4294967296 }

export function wakeChampion(c: Combat, T: Terrain, n: WildsNode): Champion {
  const bar = (c.dormant?.[n.id] ?? 0) as 0 | 1 | 2   // a champion that went back under resumes on the bar it reached
  const ch: Champion = {
    nodeId: n.id, nx: n.x, nz: n.z, x: n.x, y: T.heightAt(n.x, n.z), z: n.z, yaw: 0,
    bar, hp: c.dormantHp?.[n.id] ?? barHpOf(c), state: 'rise', t: CHAMP.rise, attack: null, queue: [], ax: 0, az: 1, hitDone: false, hitFlash: 0, sink: 1,
  }
  if (c.dormantHp) delete c.dormantHp[n.id]
  if (c.champ2) { ch.root = 1; ch.roused = 0; ch.nearS = 0; ch.shedAcc = 0; ch.quietT = 0; ch.party = 1; ch.hp = Math.min(ch.hp, partyBar(1)) }   // M357 s1: it rises IN its column, rooted
  c.champ = ch
  c.events.push({ kind: 'champ-wake', nodeId: n.id })
  return ch
}

/** M348 s6 (bubbles): raise a node's champion BESIDE any up already (c.champ stays where it is; the new one joins c.champs) */
export function wakeBeside(c: Combat, T: Terrain, n: WildsNode): Champion {
  const was = c.champ, ch = wakeChampion(c, T, n)
  if (was && was !== ch) { c.champ = was; addChamp(c, ch) }
  return ch
}

/** May a round hurt it right now? Not while it rises, sinks or walks home. */
export const champVulnerable = (ch: Champion) => ch.state !== 'rise' && ch.state !== 'submerge' && ch.state !== 'home'

export function windupOf(ch: Champion, a: Attack): number {
  if (ch.tearing) return CHAMP2.tear.windup   // M357 s1: the tear is never shortened
  const w = ch.root && a === 'lunge' ? CHAMP2.reach.windup : ch.root === 0 && a === 'lunge' ? CHAMP2.lungeWindup : CHAMP[a].windup   // M357 s2: torn free, its lunge's tell is longer
  if (ch.root === 0 && a === 'lunge') return ch.bar === 2 ? Math.max(CHAMP2.lungeMin, w * CHAMP.panicWindupScale) : w
  return ch.bar === 2 ? Math.max(PANIC_MIN_WINDUP, w * CHAMP.panicWindupScale) : w
}

/** The next string of attacks, by bar. */
export function planCombo(c: Combat, ch: Champion, d: number): Attack[] {
  // M357 s1 rooted: it cannot come to you, so it picks by reach: the slam ring close, the arm's line, else a volley
  if (ch.root) return [d < CHAMP.slamRange ? 'slam' : d < CHAMP2.reach.len ? 'lunge' : 'volley']
  if (ch.bar === 0) return [d < CHAMP.slamRange ? 'slam' : 'lunge']
  if (ch.bar === 1) {
    const combos: Attack[][] = d < CHAMP.slamRange ? [['slam', 'lunge'], ['slam', 'volley']] : [['volley', 'lunge'], ['lunge', 'slam']]
    return combos[Math.floor(rnd(c) * combos.length)]
  }
  const all: Attack[] = ['slam', 'lunge', 'volley'], n = 1 + Math.floor(rnd(c) * 3)
  return Array.from({ length: n }, () => all[Math.floor(rnd(c) * 3)])
}

/** A round reached it. Returns true if the round is spent on it. */
export function hitChampion(c: Combat, T: Terrain, ch: Champion, head: boolean, dmg: number, crit: number) {
  if (!champVulnerable(ch)) { c.events.push({ kind: 'hit', id: -1, head: false, killed: false }); return }
  if (champRemote(c, ch)) {   // M156 s3: a guest's round: feedback now, the host decides (as a Hollow's)
    ch.hitFlash = 0.12; (c.netHits ??= []).push({ id: CHAMP_ID, dmg: head ? crit : dmg, head, ...(c.bubbles ? { n: ch.nodeId } : {}) })   // M348 s6: which one
    c.events.push({ kind: 'hit', id: -1, head, killed: false }); return
  }
  c.events.push({ kind: 'hit', id: -1, head, killed: false })
  hurtChampion(c, T, ch, head ? crit : dmg)
}
/** the champion's id on the wire (a guest's hit row) */
export const CHAMP_ID = -1
/** M156 s3: how near the fight a keeper must be when it falls to be THERE (the leash, and a step) */
export const THERE_R = CHAMP.leash + 15
/** who was there: party mates by the spot the server last gave; a downed keeper has gone home, so is not in `others` */
export const thereAt = (c: Combat, ch: { x: number; z: number; nx: number; nz: number }, p: { x: number; z: number }) =>
  Math.min(Math.hypot(p.x - ch.x, p.z - ch.z), Math.hypot(p.x - ch.nx, p.z - ch.nz)) < THERE_R
/** Its health goes down (a round of this keeper's, or a guest's the host let through). */
export function hurtChampion(c: Combat, T: Terrain, ch: Champion, dmg: number) {
  if (!champVulnerable(ch) || !(dmg > 0)) return
  ch.hp -= dmg; ch.hitFlash = 0.12
  if (c.champ2) {   // M357 s1: chunks come off as it is hurt; rooted, the hurt counts toward the rouse
    ch.quietT = 0
    if (ch.root) ch.roused = (ch.roused ?? 0) + dmg
    const [n, acc] = chunksOff(ch.shedAcc ?? 0, dmg); ch.shedAcc = acc
    for (let k = 0; k < n; k++) shedChunk(c, T, ch)
  }
  if (ch.hp > 0) return
  if (c.champ2 && ch.bar < 2) {   // M357 s1: a break = chunks off and a stagger (rooted: it tears free), no submerge, no wave
    for (let k = 0; k < CHAMP2.breakSheds; k++) shedChunk(c, T, ch)
    c.events.push({ kind: 'champ-break', nodeId: ch.nodeId, bar: ch.bar })
    ch.bar = (ch.bar + 1) as 0 | 1 | 2; ch.hp = barOf(c, ch)
    if (ch.root) { if (!ch.tearing) startTear(c, ch) }   // M357 s2 (prod duo check): a break DURING the tear's tell must not restart it, or a burst kills it rooted
    else { ch.state = 'recover'; ch.t = CHAMP2.breakStagger; ch.attack = null; ch.queue = [] }
    return
  }
  if (ch.bar < 2) {
    // break: it sinks back into the ooze and the node answers with a wave
    const [ns, nf] = WAVES[ch.bar]
    for (let k = 0; k < ns + nf; k++) {
      const a = (k / (ns + nf)) * Math.PI * 2 + rnd(c) * 0.5, r = 12 + rnd(c) * 5
      let x = ch.nx + Math.cos(a) * r, z = ch.nz + Math.sin(a) * r
      if (!T.walkable(x, z)) { x = ch.nx + Math.cos(a) * 6; z = ch.nz + Math.sin(a) * 6 }
      const h = spawnHollow(c, T, x, z, k < ns ? 'shambler' : 'floater')
      h.state = 'chase'; h.hp = h.maxHp = WAVE_HP[h.kind as keyof typeof WAVE_HP]
    }
    c.events.push({ kind: 'champ-break', nodeId: ch.nodeId, bar: ch.bar })
    ch.state = 'submerge'; ch.t = CHAMP.submerge; ch.attack = null; ch.queue = []
    ch.bar = (ch.bar + 1) as 0 | 1 | 2; ch.hp = CHAMP.barHp
    return
  }
  if (!ch.nodeId.startsWith(ROOF_BOSS)) c.drops.push({ id: c.nextId++, x: ch.x, y: T.heightAt(ch.x, ch.z), z: ch.z, amount: champChunk(ch.nodeId), age: 0 })   // M360 s5: the rooftop boss stand-in drops none (no ruling)
  const there = (c.others ?? []).filter(o => thereAt(c, ch, o)).map(o => o.id), me = c.keeper.at
  c.events.push({ kind: 'champ-down', nodeId: ch.nodeId, x: ch.x, z: ch.z, ...(c.others ? { there, here: !me || thereAt(c, ch, me) } : {}) })
  dropChamp(c, ch)   // M348 s6: this one (flag off: c.champ = undefined, as before)
  startCrumble(c, ch.nodeId, ch.nx, ch.nz)   // M252: its ground crumbles outward from the node, and the Hollows on it with it
}

/** M357 s1: a chunk knocked off lands beside it: a crawler (a small walker, its own) or, half the time or past the cap, inert */
export function shedChunk(c: Combat, T: Terrain, ch: Champion) {
  const a = rnd(c) * Math.PI * 2, r = CHAMP2.radius + CHAMP2.crawler.out
  let x = ch.x + Math.cos(a) * r, z = ch.z + Math.sin(a) * r
  if (!T.walkable(x, z)) { x = ch.x; z = ch.z }
  const live = c.hollows.filter(h => h.shed === ch.nodeId && h.hp > 0).length
  if (!shedTakes(rnd(c), live, partyCap(ch.party ?? 1))) { c.events.push({ kind: 'champ-shed', nodeId: ch.nodeId, x, z }); return }
  const h = spawnCrawler(c, T, x, z, ch.nodeId)   // M358 s4: under ?hollows2=1 it lands unaware (a near-sighted bit that fuses)
  c.events.push({ kind: 'champ-shed', nodeId: ch.nodeId, x, z, crawler: h.id })
}
/** M357 s1: it rears to tear free of the column (a big slam's tell); when it lands it is free */
function startTear(c: Combat, ch: Champion) {
  ch.tearing = true; ch.queue = []
  startAttack(c, ch, 'slam', ch.x + ch.ax, ch.z + ch.az)
}

/** M59: through the one hurt path (frame defence, then the Mana Skin, then health) */
const hurt = (c: Combat, amount: number) => hurtKeeper(c, amount)
/** M357 s1: the old three attacks hit softer on the reworked one (it hits far more often: it comes, it reaches) */
const blow = (c: Combat, n: number) => (c.champ2 ? Math.round(n * CHAMP2.blow) : n)
/** M357 s3 (?champ2=1): its melee shoves the keeper it reached, away from (fx, fz); `k` for a mate's hurt row */
const shove = (c: Combat, fx: number, fz: number, p: { x: number; z: number }, ch: Champion) => { if (c.champ2) c.kick = addKick(c.kick, kickFrom(fx, fz, p.x, p.z, KNOCK.champ, ch.ax, ch.az)) }
const kOf = (c: Combat, fx: number, fz: number, p: { x: number; z: number }, ch: Champion) => (c.champ2 ? { k: kickFrom(fx, fz, p.x, p.z, KNOCK.champ, ch.ax, ch.az) } : {})

function startAttack(c: Combat, ch: Champion, a: Attack, fx: number, fz: number) {
  ch.attack = a; ch.state = 'windup'; ch.t = windupOf(ch, a); ch.hitDone = false; ch.hitO = undefined
  const l = Math.hypot(fx - ch.x, fz - ch.z) || 1
  ch.ax = (fx - ch.x) / l; ch.az = (fz - ch.z) / l; ch.yaw = Math.atan2(ch.ax, ch.az)
}

/** M156 s3, a guest: it stands where the host says, its tell running on between two words. Nothing is decided here. */
function easeChampion(ch: Champion, T: Terrain, dt: number) {
  ch.t = Math.max(0, ch.t - dt); ch.hitFlash = Math.max(0, ch.hitFlash - dt)
  if (ch.nX !== undefined && ch.nZ !== undefined) { const k = 1 - Math.exp(-10 * dt); ch.x += (ch.nX - ch.x) * k; ch.z += (ch.nZ - ch.z) * k }
  if (ch.state === 'rise') ch.sink = Math.min(1, ch.t / CHAMP.rise)
  else if (ch.state === 'submerge') { const half = CHAMP.submerge / 2; ch.sink = ch.t > half ? 1 - (ch.t - half) / half : ch.t / half }
  else ch.sink = 0
  ch.y = T.heightAt(ch.x, ch.z)
}
export function stepChampion(c: Combat, T: Terrain, me: { x: number; y: number; z: number }, dt: number, one?: Champion) {
  const ch = one ?? c.champ   // M348 s6: `one` = one of c.champs (bubbles only)
  if (!ch) return
  if (champRemote(c, ch)) { easeChampion(ch, T, dt); return }
  // M156 s3: in a party it fights the NEAREST of us (me first; alone = me, as ever). A downed keeper is not a target.
  let feet = me
  if (c.others?.length) { let best = c.keeper.hp > 0 ? Math.hypot(me.x - ch.x, me.z - ch.z) : 1e9; for (const o of c.others) { const od = Math.hypot(o.x - ch.x, o.z - ch.z); if (od < best) { best = od; feet = o } } }
  const alive = c.keeper.hp > 0 || !!c.others?.length
  ch.t -= dt; ch.hitFlash = Math.max(0, ch.hitFlash - dt)
  const dx = feet.x - ch.x, dz = feet.z - ch.z, d = Math.hypot(dx, dz), dMe = Math.hypot(me.x - ch.x, me.z - ch.z)
  const c2 = !!c.champ2, walk = c2 && !ch.root ? CHAMP2.walk : CHAMP.walk
  if (c2 && champVulnerable(ch)) {   // M357 s1: the column feeds it while rooted; torn free, it re-gathers (left alone, and its own crawlers)
    ch.quietT = (ch.quietT ?? 0) + dt
    partyUp(ch, engagedOf(c, ch, me))   // M357 s2: a mate joins: the bar grows
    ch.kids = c.hollows.filter(h => h.shed === ch.nodeId && h.hp > 0).map(h => h.id)
    const B = barOf(c, ch)
    if (ch.root) {
      if (alive && d < CHAMP2.rouseNear) ch.nearS = (ch.nearS ?? 0) + dt
      if (ch.quietT > 1) ch.hp = Math.min(B, ch.hp + CHAMP2.feed * dt)
      ch.rouseP = ch.tearing ? 1 : rouseFrac((ch.roused ?? 0) * CHAMP2.barHp / B, ch.nearS ?? 0)
      if (!ch.tearing && (ch.state === 'idle' || ch.state === 'recover') && rouses((ch.roused ?? 0) * CHAMP2.barHp / B, ch.nearS ?? 0)) startTear(c, ch)   // M357 s2: the rouse damage is half a bar, whatever its size
    } else {
      if (ch.quietT > CHAMP2.regatherWait) ch.hp = Math.min(B, ch.hp + CHAMP2.regather * dt)
      const R = CHAMP2.radius + CHAMP2.absorbR
      const back = c.hollows.filter(h => h.shed === ch.nodeId && h.hp > 0 && Math.hypot(h.x - ch.x, h.z - ch.z) < R)
      if (back.length) { for (const h of back) ch.hp = Math.min(B, ch.hp + h.hp); c.hollows = c.hollows.filter(h => !back.includes(h)) }
    }
  }
  const fromNode = Math.min(c.keeper.hp > 0 || !c.others?.length ? Math.hypot(me.x - ch.nx, me.z - ch.nz) : 1e9, ...(c.others ?? []).map(o => Math.hypot(o.x - ch.nx, o.z - ch.nz)))
  // leash: walk away and it goes home, healing the bar it was on (broken bars stay broken)
  if (ch.state !== 'home' && ch.state !== 'submerge' && ch.state !== 'rise' && (fromNode > CHAMP.leash || !alive)) {
    ch.state = 'home'; ch.attack = null; ch.queue = []; ch.tearing = false   // M357 s1: a tear cut short by the leash never lands later
  }
  switch (ch.state) {
    case 'rise':
      ch.sink = Math.max(0, ch.t / CHAMP.rise)
      if (ch.t <= 0) { ch.state = 'idle'; ch.t = 0.6; ch.sink = 0 }
      break
    case 'submerge': {
      const half = CHAMP.submerge / 2
      ch.sink = ch.t > half ? 1 - (ch.t - half) / half : ch.t / half   // down, then back up
      if (ch.t <= 0) { ch.state = 'idle'; ch.t = 0.8; ch.sink = 0 }
      break
    }
    case 'home': {
      const hx = ch.nx - ch.x, hz = ch.nz - ch.z, hd = Math.hypot(hx, hz)
      if (hd > 0.5) { ch.x += (hx / hd) * walk * 2 * dt; ch.z += (hz / hd) * walk * 2 * dt; ch.yaw = Math.atan2(hx, hz) }
      ch.hp = Math.min(barOf(c, ch), ch.hp + 40 * CHAMP_SCALE * dt)   // M245: the heal scales with the bar (M245 s2: CHAMP_SCALE)
      if (c2 && hd <= 0.5 && !ch.root) { ch.root = 1; ch.roused = 0; ch.nearS = 0; ch.hp = ch.hp * partyBar(1) / barOf(c, ch); ch.party = 1 }   // M357 s2: rooted again, the party count starts over (its bar back to the solo size, same fraction)   // M357 s1: home, it roots in its column again (the bar it reached stays)
      if (hd <= 0.5 && fromNode < CHAMP.leash - 10 && alive) { ch.state = 'idle'; ch.t = 0.5 }
      // home with nobody near: it sinks back under (prod 11-15: one stuck at home blocked every other node from waking,
      // since only one champion is up at a time). It remembers the bar it reached; broken bars stay broken.
      else if (hd <= 0.5 && fromNode > CHAMP.leash) { (c.dormant ??= {})[ch.nodeId] = ch.bar; dropChamp(c, ch); return }
      break
    }
    case 'idle': {
      ch.yaw = Math.atan2(dx, dz)
      if (d > CHAMP.keepNear && !ch.root) {   // M357 s1: rooted, it does not walk
        // M117 s3: round a building, never through it
        const sfree = structFree(T, ch, CHAMP.radius, CHAMP.height)
        const v = sfree ? steer(sfree, ch.x, ch.z, dx, dz, STEER_LOOK + CHAMP.radius, (ch.sm ??= {}), dt) : { x: dx / d, z: dz / d }
        if (v) {
          const nx = ch.x + v.x * walk * dt, nz = ch.z + v.z * walk * dt
          if (T.walkable(nx, nz) && (!sfree || sfree(nx, nz))) { ch.x = nx; ch.z = nz }
        }
      }
      if (ch.t <= 0) { ch.queue = planCombo(c, ch, d); startAttack(c, ch, ch.queue.shift()!, feet.x, feet.z) }
      break
    }
    case 'windup':
      // a volley keeps tracking during the tell; a lunge and a slam are committed
      if (ch.attack === 'volley') { const l = d || 1; ch.ax = dx / l; ch.az = dz / l; ch.yaw = Math.atan2(ch.ax, ch.az) }
      if (ch.t <= 0) { ch.state = 'act'; ch.t = CHAMP[ch.attack!].act; actStart(c, T, ch, me) }
      break
    case 'act':
      if (ch.attack === 'lunge' && !ch.root) {
        const sp = (c2 ? CHAMP2.lungeLen : CHAMP.lunge.len) / CHAMP.lunge.act, nx = ch.x + ch.ax * sp * dt, nz = ch.z + ch.az * sp * dt, lx0 = ch.x, lz0 = ch.z
        const sfree = structFree(T, ch, CHAMP.radius, CHAMP.height)   // M117 s3: a lunge stops at a wall
        if (T.walkable(nx, nz) && (!sfree || sfree(nx, nz))) { ch.x = nx; ch.z = nz }
        // M357 s3 (?champ2=1): it hurts what its body passes through on the whole way (the capsule swept this step), not only where it stands
        const touches = (p: { x: number; z: number }, r: number) => c2 ? sweptTouch(lx0, lz0, ch.x, ch.z, ch.ax, ch.az, LUNGE_FRONT, r, p.x, p.z) : Math.hypot(p.x - ch.x, p.z - ch.z) < r
        if (!ch.hitDone && (c2 ? touches(me, champDims(c).radius + 0.6 * (c.keeper.hit ?? 1)) : dMe < champDims(c).radius + 0.6 * (c.keeper.hit ?? 1)) && Math.abs(me.y - ch.y) < 2.5 && sees(T, ch.x, ch.y + CHAMP.bodyY, ch.z, me.x, me.y + 0.9, me.z)) { ch.hitDone = true; hurt(c, blow(c, CHAMP.lunge.damage)); shove(c, ch.x, ch.z, me, ch) }
        for (const o of c.others ?? []) if (!ch.hitO?.includes(o.id) && touches(o, champDims(c).radius + 0.6) && Math.abs(o.y - ch.y) < 2.5 && sees(T, ch.x, ch.y + CHAMP.bodyY, ch.z, o.x, o.y + 0.9, o.z)) { (ch.hitO ??= []).push(o.id); c.events.push({ kind: 'hurt-other', id: o.id, dmg: blow(c, CHAMP.lunge.damage), ...kOf(c, ch.x, ch.z, o, ch) }) }
      }
      if (ch.t <= 0) {
        const next = ch.queue.shift()
        if (next) { startAttack(c, ch, next, feet.x, feet.z); ch.t += CHAMP.comboGap }
        else { ch.attack = null; ch.state = 'recover'; ch.t = (c2 ? CHAMP2.recover : CHAMP.recover)[ch.bar] }
      }
      break
    case 'recover':
      if (ch.t <= 0) { ch.state = 'idle'; ch.t = 0.2 }
      break
  }
  ch.y = T.heightAt(ch.x, ch.z)
}

function actStart(c: Combat, T: Terrain, ch: Champion, feet: { x: number; y: number; z: number }) {
  if (ch.tearing) {   // M357 s1: it tears free: the ring lands, chunks come off, and it is loose
    const R = CHAMP2.tear, D = CHAMP2.tear.damage
    if (Math.hypot(feet.x - ch.x, feet.z - ch.z) < R.r && Math.abs(feet.y - ch.y) < 2.5) { hurt(c, D); shove(c, ch.x, ch.z, feet, ch) }
    for (const o of c.others ?? []) if (Math.hypot(o.x - ch.x, o.z - ch.z) < R.r && Math.abs(o.y - ch.y) < 2.5) c.events.push({ kind: 'hurt-other', id: o.id, dmg: D, ...kOf(c, ch.x, ch.z, o, ch) })
    ch.tearing = false; ch.root = 0; ch.quietT = 0; ch.rouseP = 0
    for (let k = 0; k < CHAMP2.tearSheds; k++) shedChunk(c, T, ch)
    c.events.push({ kind: 'champ-free', nodeId: ch.nodeId })
    return
  }
  if (ch.attack === 'lunge' && ch.root) {   // M357 s1: rooted, the arm drags along the locked line from the column (the strip is its tell)
    const A = CHAMP2.reach
    if (inStrip(ch.x, ch.z, ch.ax, ch.az, A.len, A.width, feet.x, feet.z) && Math.abs(feet.y - ch.y) < 2.5) { hurt(c, A.damage); shove(c, ch.x, ch.z, feet, ch) }
    for (const o of c.others ?? []) if (inStrip(ch.x, ch.z, ch.ax, ch.az, A.len, A.width, o.x, o.z) && Math.abs(o.y - ch.y) < 2.5) c.events.push({ kind: 'hurt-other', id: o.id, dmg: A.damage, ...kOf(c, ch.x, ch.z, o, ch) })
    return
  }
  if (ch.attack === 'slam') {
    const d = Math.hypot(feet.x - ch.x, feet.z - ch.z)
    // M117 s3: a wall between takes the slam (cover is real)
    if (d < CHAMP.slam.r && Math.abs(feet.y - ch.y) < 2.5 && sees(T, ch.x, ch.y + CHAMP.bodyY, ch.z, feet.x, feet.y + 0.9, feet.z)) { hurt(c, blow(c, CHAMP.slam.damage)); shove(c, ch.x, ch.z, feet, ch) }
    for (const o of c.others ?? []) if (Math.hypot(o.x - ch.x, o.z - ch.z) < CHAMP.slam.r && Math.abs(o.y - ch.y) < 2.5 && sees(T, ch.x, ch.y + CHAMP.bodyY, ch.z, o.x, o.y + 0.9, o.z)) c.events.push({ kind: 'hurt-other', id: o.id, dmg: blow(c, CHAMP.slam.damage), ...kOf(c, ch.x, ch.z, o, ch) })
  } else if (ch.attack === 'volley') throwVolley(c, ch)
}
/** M357 model s2: seconds a flung glob takes to ease from its fling point onto the fan's line (drawn only) */
export const FLING_EASE = 0.35
/** `ghost` (M156 s3): a guest draws the host's fan; what it hits is the host's to say */
export function throwVolley(c: Combat, ch: Champion, ghost?: boolean) {
    if (ch.root !== undefined) { lobVolley(c, ch, ghost, (CHAMP2 as { fling?: Record<string, [number, number, number][]> }).fling?.[ch.root ? 'rooted' : 'loose']); return }   // M357 s3: a reworked one LOBS a marked line (champ-moves.ts)
    const V = CHAMP.volley, y0 = ch.y + CHAMP.headY
    // M357 model s2: the mantle FLINGS its grey off the crown of drips and the arms (no mouth): each glob is DRAWN leaving its own
    // fling point and easing onto the old fan's line inside FLING_EASE s; the flight (and so what it hits) is the old volley's exactly
    const F = ch.root !== undefined ? CHAMP2.fling[ch.root ? 'rooted' : 'loose'] : null, rx = ch.az, rz = -ch.ax   // its right, in the world
    for (let k = 0; k < V.n; k++) {
      const a = (k / (V.n - 1) - 0.5) * 2 * V.fan, ca = Math.cos(a), sa = Math.sin(a)
      const vx = (ch.ax * ca - ch.az * sa) * V.speed, vz = (ch.ax * sa + ch.az * ca) * V.speed
      const o = F?.[k % F.length], fling: [number, number, number] | undefined = o ? [rx * o[0] + ch.ax * (o[2] - 1), o[1] - CHAMP.headY, rz * o[0] + ch.az * (o[2] - 1)] : undefined
      c.spits.push({ x: ch.x + ch.ax, y: y0, z: ch.z + ch.az, vx, vz, vy: 1.2, life: 3, dmg: V.damage, ...(ghost ? { ghost } : {}), ...(fling ? { fling } : {}) })
    }
}

/** Telegraphs for the scene: what is about to land, and how far through its tell. */
export interface Tell { kind: Attack; x: number; z: number; ax: number; az: number; p: number; r?: number; len?: number; width?: number; lob?: boolean }   // lob (M357 s3): a reworked volley, marked by volley-marks.tsx (no fan)   // r/len/width (M357 s1, ?champ2=1): the tear's ring, the rooted arm's strip
export function tellOf(ch: Champion | undefined): Tell | null {
  if (!ch || ch.state !== 'windup' || !ch.attack) return null
  const w = windupOf(ch, ch.attack)
  const t: Tell = { kind: ch.attack, x: ch.x, z: ch.z, ax: ch.ax, az: ch.az, p: Math.min(1, 1 - ch.t / w) }
  if (ch.tearing) t.r = CHAMP2.tear.r
  else if (ch.root && ch.attack === 'lunge') { t.len = CHAMP2.reach.len; t.width = CHAMP2.reach.width }
  else if (ch.root === 0 && ch.attack === 'lunge') t.len = CHAMP2.lungeLen
  if (ch.root !== undefined && ch.attack === 'volley') t.lob = true
  return t
}
