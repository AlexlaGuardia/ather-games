// BETA M380 (assets, 2026-12-03): THE ENEMIES GALLERY's brain, /shimmer/dev/enemies (owner: the /shimmer/dev gate, src/proxy.ts).
// Alex 12-03: "a dedicated enemies tool to replace [the walkers tool] and any other mob tools starting to stack up ... like the spirit
// gallery but for enemies". PURE (no React, no three): the roster, a one-mob Combat built with the GAME's own spawners, the stats
// read off the game's own tables, and the director that plays one act by writing the state the sim would (the bodies are the game's,
// they draw whatever the state says). Node test: enemies.test.ts (the roster is checked against the game's own kind unions).
import { newCombat, spawnHollow, spawnCrawler, stepCombat, walkerOf, SHAMBLER, FLOATER, POOLER, type Combat, type Terrain, type Hollow, type HollowKind, type HollowState } from '../../open/ather/combat'
import { H2, formOf, type H2Form } from '../../open/ather/hollows2'
import { CHAMP2 } from '../../open/ather/champ2'
import { CHAMP, wakeChampion, windupOf, dropChamp, type Champion, type Attack, type ChampState } from '../../open/ather/champion'
import { ROOT, newRoots, spawnRootwalker, type RootKind } from '../../open/ather/rootwalkers'
import type { WildsNode } from '../../open/ather/nodes'
import { startCrumble, stepCrumbles, maskProg, CRUMBLE } from '../../open/ather/champ-crumble'

export type MobId = 'walker' | 'flit' | 'pooler' | 'crawler' | 'stalker' | 'warden' | 'champion' | 'rootwalker' | 'vine' | 'roller'
export type BodyKind = 'walker' | 'flit' | 'sprout' | 'champion' | 'root' | 'vine' | 'roller'
export interface Act { id: string; label: string }
export interface Mob { id: MobId; label: string; group: string; body: BodyKind; code: string; acts: Act[]; flag?: string }

// ── the roster, keyed off the game's own unions: a kind added to HollowKind / H2Form / RootKind fails to compile here until it is listed
const BY_HOLLOW: Record<HollowKind, MobId> = { shambler: 'walker', floater: 'flit', pooler: 'pooler' }
const BY_FORM: Record<H2Form, MobId> = { stalker: 'stalker', warden: 'warden' }
const BY_ROOT: Record<RootKind | 'plain', MobId> = { plain: 'rootwalker', vine: 'vine', roller: 'roller' }
/** the two that are no kind of their own: the champion (champion.ts) and its shed (a walker-kind body marked `shed`, canon M357) */
const OTHERS = ['crawler', 'champion'] as const
export const ROSTER_SOURCES = { hollow: BY_HOLLOW, form: BY_FORM, root: BY_ROOT, others: OTHERS }

const A = (id: string, label: string): Act => ({ id, label })
/** M380 s2: the death act (Hollows disperse, the champion goes down, a Rootwalker settles; vine / roller have none in the game yet) */
const DEATH = A('death', 'Death')
const WALKER_ACTS = [A('idle', 'Idle'), A('walk', 'Walk'), A('lunge', 'Lunge'), A('hit', 'Hit'), DEATH]
export const MOBS: Mob[] = [
  { id: BY_HOLLOW.shambler, label: 'Walker', group: 'Hollows', body: 'walker', code: "HollowKind 'shambler'", acts: WALKER_ACTS },
  { id: BY_HOLLOW.floater, label: 'Flit', group: 'Hollows', body: 'flit', code: "HollowKind 'floater'", acts: [A('idle', 'Hover'), A('zip', 'Zip'), A('spit', 'Spit'), A('hit', 'Hit'), DEATH] },
  { id: BY_HOLLOW.pooler, label: 'Pooler', group: 'Hollows', body: 'sprout', code: "HollowKind 'pooler'", acts: WALKER_ACTS },
  { id: 'crawler', label: 'Crawler', group: 'Champion brood', body: 'walker', code: "a walker with `shed` (champ2.ts)", acts: WALKER_ACTS },
  { id: BY_FORM.stalker, label: 'Stalker', group: 'Champion brood', body: 'walker', code: "H2Form 'stalker' (crawlers fused)", acts: WALKER_ACTS },
  { id: BY_FORM.warden, label: 'Warden', group: 'Champion brood', body: 'walker', code: "H2Form 'warden' (final form)", acts: WALKER_ACTS },
  { id: 'champion', label: 'Champion', group: 'Champion brood', body: 'champion', code: 'champion.ts + champ2.ts (the mantle)',
    acts: [A('rooted', 'Rooted'), A('rouse', 'Rouse'), A('tear', 'Tear free'), A('reach', 'Reach'), A('free', 'Torn free'), A('slam', 'Slam'), A('lunge', 'Lunge'), A('volley', 'Volley'), A('hit', 'Hit'), DEATH] },
  { id: BY_ROOT.plain, label: 'Rootwalker', group: 'Rootwalkers', body: 'root', code: 'rootwalkers.ts (body C)', flag: '?rootwalkers=1',
    acts: [A('idle', 'Idle'), A('walk', 'Walk'), A('slam', 'Slam'), A('snatch', 'Snatch'), DEATH] },
  { id: BY_ROOT.vine, label: 'Vine', group: 'Rootwalkers', body: 'vine', code: "RootKind 'vine' (graybox)", flag: '?rootwalkers=1', acts: [A('idle', 'Idle'), A('walk', 'Walk'), A('link', 'Link')] },
  { id: BY_ROOT.roller, label: 'Roller', group: 'Rootwalkers', body: 'roller', code: "RootKind 'roller' (graybox)", flag: '?rootwalkers=1', acts: [A('idle', 'Idle'), A('walk', 'Walk'), A('curl', 'Curl'), A('roll', 'Roll'), A('burst', 'Burst')] },
]
export const mobOf = (id: string | null | undefined): Mob => MOBS.find(m => m.id === id) ?? MOBS[0]

// ── one mob, built by the game's own spawners on flat ground ──
export const FLAT: Terrain = { heightAt: () => 0, walkable: () => true }
export const NODE: WildsNode = { id: 'gallery', tile: 'gallery', biome: 'meadow' as unknown as WildsNode['biome'], x: 0, z: 0, i: 0, j: 0 }
/** a mob's fused mass (stalker 3, warden 6: H2.fuse); a pooler's is the page's slider */
export const massOf = (id: MobId, pooler = 1) => id === 'stalker' ? H2.fuse.stalker : id === 'warden' ? H2.fuse.warden : id === 'pooler' ? pooler : 1
export function spawnMob(id: MobId, opt: { mass?: number; seed?: number } = {}): Combat {
  const c = newCombat(opt.seed ?? 1); c.clock = 0
  if (id === 'champion') { c.champ2 = true; const ch = wakeChampion(c, FLAT, NODE); ch.state = 'idle'; ch.sink = 0; ch.t = 0; c.events = []; return c }
  let h: Hollow
  if (id === 'walker' || id === 'flit' || id === 'pooler') h = spawnHollow(c, FLAT, 0, 0, id === 'walker' ? 'shambler' : id === 'flit' ? 'floater' : 'pooler')
  else if (id === 'crawler' || id === 'stalker' || id === 'warden') {
    c.champ2 = true; c.hollows2 = true; h = spawnCrawler(c, FLAT, 0, 0, NODE.id)
    const m = massOf(id); if (m > 1) { h.mass = m; h.form = formOf(m); h.hp = h.maxHp = CHAMP2.crawler.hp * m }   // a fuse sums the bits' hp (combat.ts fuseCrawlers)
  } else { c.roots = newRoots(); h = spawnRootwalker(c, FLAT, 0, 0, 0, 0, 0, 'horde', id === 'vine' ? 'vine' : id === 'roller' ? 'roller' : undefined) }
  if (id === 'pooler') h.mass = Math.max(1, opt.mass ?? 1)
  h.yaw = 0; h.state = 'wander'; h.t = 99
  return c
}

// ── stats, off the game's tables ──
export interface Stats { hp: string; speed: string; damage: string; drops: string }
const r1 = (n: number) => String(Math.round(n * 100) / 100)
/** grey matter a kill leaves, MEASURED: the mob taken to 0 hp, one stepCombat (its kill + drop), over `n` seeds; min-max */
export function dropRange(id: MobId, n = 24): [number, number] {
  if (id === 'champion') return [CHAMP.chunk, CHAMP.chunk]
  let lo = Infinity, hi = -Infinity
  for (let s = 1; s <= n; s++) {
    const c = spawnMob(id, { seed: s * 7919 }), h = c.hollows[0]; h.hp = 0
    stepCombat(c, FLAT, { x: 400, y: 0, z: 400 }, 1 / 60)
    const got = c.drops.reduce((a, d) => a + d.amount, 0); lo = Math.min(lo, got); hi = Math.max(hi, got)
  }
  return [lo, hi]
}
export function statsOf(id: MobId, pooler = 1): Stats {
  const [lo, hi] = dropRange(id, id === 'champion' ? 1 : 24), drops = `${lo === hi ? lo : `${lo}-${hi}`} grey matter`
  if (id === 'champion') {
    const b = CHAMP2.blow
    return { hp: `${CHAMP2.barHp} x ${CHAMP.bars} bars (+${Math.round(CHAMP2.party.hp * 100)}% a bar per extra keeper)`, speed: `rooted; torn free ${CHAMP2.walk} m/s`,
      damage: `reach ${CHAMP2.reach.damage} · tear ${CHAMP2.tear.damage} · slam ${r1(CHAMP.slam.damage * b)} · lunge ${r1(CHAMP.lunge.damage * b)} · volley ${CHAMP.volley.n} x ${CHAMP.volley.damage}`,
      drops: `${drops} (the first champion: more)` }
  }
  const c = spawnMob(id, { mass: pooler }), h = c.hollows[0]
  if (id === 'flit') return { hp: String(h.maxHp), speed: `${FLOATER.speed} m/s · zips ${FLOATER.zipSpeed} m/s`, damage: `${FLOATER.shots} spits x ${FLOATER.damage} (+${FLOATER.splash} splash)`, drops }
  if (h.root) {
    const v = h.root.v
    const dmg = v === 'vine' ? `drains 1 hp / ${ROOT.vine.tick} s (link ${ROOT.vine.link} m), heals ${ROOT.vine.heal * 100}% of it`
      : v === 'roller' ? `roll ${ROOT.roller.damage} (${ROOT.roller.speed} m/s), burst rallies x${ROOT.roller.rally.mult}`
      : `slam ${ROOT.slam.damage} · snatch ${ROOT.snatch.damage} (pulls ${ROOT.snatch.pull} m)`
    return { hp: String(h.maxHp), speed: `drift ${ROOT.drift} · chase ${ROOT.chase} m/s`, damage: dmg, drops }
  }
  const W = walkerOf(h)
  return { hp: String(h.maxHp), speed: `wander ${r1(W.wanderSpeed)} · chase ${r1(W.chaseSpeed)} m/s`, damage: `lunge ${r1(W.damage)}`, drops }
}

// ── the director: an act = a loop of phases, each the state the sim would be in ──
export interface Phase { s: HollowState | ChampState; d: number; move?: number; attack?: Attack | 'slam' | 'snatch' | 'roll'; flash?: boolean; zip?: boolean; tell?: boolean; link?: boolean; gone?: boolean; tearing?: boolean; rouse?: boolean; root?: 0 | 1 }
const HOLD = 1e9
export function phasesOf(id: MobId, act: string, pooler = 1): Phase[] {
  if (id === 'champion') {
    const w = (a: Attack, root: 0 | 1, tearing = false) => { const ch = { root, tearing, bar: 0 } as Champion; return windupOf(ch, a) }
    switch (act) {
      case 'rouse': return [{ s: 'idle', d: 2.5, root: 1, rouse: true }, { s: 'idle', d: 0.6, root: 1 }]
      case 'tear': return [{ s: 'windup', d: w('slam', 1, true), attack: 'slam', root: 1, tearing: true }, { s: 'idle', d: 1.2, root: 0 }, { s: 'idle', d: 0.6, root: 1 }]
      case 'reach': return [{ s: 'windup', d: w('lunge', 1), attack: 'lunge', root: 1 }, { s: 'act', d: CHAMP.lunge.act, attack: 'lunge', root: 1 }, { s: 'recover', d: CHAMP2.recover[0], root: 1 }]
      case 'free': return [{ s: 'idle', d: HOLD, root: 0 }]
      case 'slam': case 'lunge': case 'volley': { const a = act as Attack
        return [{ s: 'windup', d: w(a, 0), attack: a, root: 0 }, { s: 'act', d: CHAMP[a].act, attack: a, root: 0 }, { s: 'recover', d: CHAMP2.recover[0], root: 0 }, { s: 'idle', d: 0.5, root: 0 }] }
      case 'hit': return [{ s: 'idle', d: 0.9, root: 0, flash: true }]
      case 'death': return [{ s: 'idle', d: 0.6, root: 0, flash: true }, { s: 'idle', d: CRUMBLE.maskT + 1, root: 0, gone: true }]   // the last blow, then down: its ground crumbles away (M380 s3: the whole M252 crumble, then a beat)
      default: return [{ s: 'idle', d: HOLD, root: 1 }]
    }
  }
  if (id === 'flit') switch (act) {
    case 'zip': return [{ s: 'wander', d: FLOATER.zipTime, zip: true, move: FLOATER.zipSpeed * 0.35 }, { s: 'wander', d: FLOATER.zipPause }]
    case 'spit': return [{ s: 'charge', d: FLOATER.charge, tell: true }, { s: 'recover', d: FLOATER.recover * 0.5 }]
    case 'hit': return [{ s: 'stagger', d: 0.9, flash: true }]
    case 'death': return [{ s: 'stagger', d: 0.35, flash: true }, { s: 'wander', d: 2.6, gone: true }]   // the killing hit, then the Dispersal
    default: return [{ s: 'wander', d: HOLD }]
  }
  if (id === 'rootwalker' || id === 'vine' || id === 'roller') switch (act) {
    case 'walk': return [{ s: 'chase', d: HOLD, move: ROOT.chase }]
    case 'slam': return [{ s: 'windup', d: ROOT.slam.windup, attack: 'slam' }, { s: 'recover', d: ROOT.slam.recover, attack: 'slam' }, { s: 'wander', d: 0.6 }]
    case 'snatch': return [{ s: 'windup', d: ROOT.snatch.windup, attack: 'snatch' }, { s: 'recover', d: 1.0, attack: 'snatch' }, { s: 'wander', d: 0.6 }]
    case 'death': return [{ s: 'wander', d: 0.4 }, { s: 'wander', d: 2.4, gone: true }]   // beaten: it settles where it fell (RootSettles)
    case 'link': return [{ s: 'wander', d: HOLD, link: true }]
    case 'curl': return [{ s: 'windup', d: ROOT.roller.curl, attack: 'roll' }, { s: 'windup', d: 1.0, attack: 'roll' }]
    case 'roll': return [{ s: 'charge', d: HOLD, attack: 'roll', move: ROOT.roller.speed * 0.4 }]
    case 'burst': return [{ s: 'windup', d: ROOT.roller.curl, attack: 'roll' }, { s: 'charge', d: 0.6, attack: 'roll', move: ROOT.roller.speed * 0.4 }, { s: 'recover', d: 1.4, attack: 'roll' }]
    default: return [{ s: 'wander', d: HOLD }]
  }
  const W = walkerOf(spawnMob(id, { mass: pooler }).hollows[0])
  switch (act) {
    case 'walk': return [{ s: 'chase', d: HOLD, move: W.chaseSpeed }]
    case 'lunge': return [{ s: 'windup', d: W.windup, tell: true }, { s: 'lunge', d: W.lungeTime }, { s: 'recover', d: W.recover }, { s: 'wander', d: 0.5 }]
    case 'hit': return [{ s: 'stagger', d: Math.max(0.3, W.stagger), flash: true }, { s: 'wander', d: 0.9 }]
    case 'death': return [{ s: 'stagger', d: 0.35, flash: true }, { s: 'wander', d: 2.6, gone: true }]   // the killing hit, then the Dispersal
    default: return [{ s: 'wander', d: HOLD }]
  }
}
/** where in a looping act we are, `u` seconds in: the phase, its index, the seconds left in it */
export function phaseAt(P: Phase[], u: number): { p: Phase; i: number; left: number } {
  const total = P.reduce((a, p) => a + p.d, 0); let x = total > 0 && total < HOLD ? u % total : u
  for (let i = 0; i < P.length; i++) { if (x < P[i].d) return { p: P[i], i, left: P[i].d - x }; x -= P[i].d }
  const i = P.length - 1; return { p: P[i], i, left: 0 }
}
export const WALK_R = 2.2   // a walking act goes round a circle this wide (so it stays on the stage)
/** write phase `p` (with `left` s to go) into the mob: the state its body reads. `dt` advances a walk; returns false = hide the body */
export function applyPhase(c: Combat, id: MobId, p: Phase, left: number, fresh: boolean, dt: number, keeper: { x: number; z: number }): boolean {
  c.clock = (c.clock ?? 0) + dt
  if (id === 'champion') {
    const ch = c.champ; if (!ch) return !p.gone   // taken out by the page for a death (it puts it back)
    ch.state = p.s as ChampState; ch.t = left; ch.attack = (p.attack as Attack) ?? null; ch.tearing = !!p.tearing
    ch.root = p.root ?? 1; ch.rouseP = p.rouse ? Math.min(1, 1 - left / 2.5) : 0; ch.ax = 0; ch.az = 1
    if (fresh && p.flash) ch.hitFlash = 0.15
    ch.hitFlash = Math.max(0, ch.hitFlash - dt)
    return !p.gone
  }
  const h = c.hollows[0]; if (!h) return false
  h.state = p.s as HollowState; h.t = left
  if (fresh && p.flash) h.hitFlash = 0.15
  h.hitFlash = Math.max(0, h.hitFlash - dt)
  if (p.move) { const a = Math.atan2(h.z, h.x) + (p.move * dt) / WALK_R; h.x = Math.cos(a) * WALK_R; h.z = Math.sin(a) * WALK_R; h.yaw = Math.atan2(-Math.sin(a), Math.cos(a)) }
  else if (fresh && !p.gone) { h.x = 0; h.z = 0; h.yaw = 0 }
  if (h.root) {
    h.root.act = p.attack === 'slam' || p.attack === 'snatch' || p.attack === 'roll' ? p.attack : undefined; h.root.ax = 0; h.root.az = 1
    h.root.link = !!p.link; if (p.link) { h.root.lx = keeper.x; h.root.ly = 0; h.root.lz = keeper.z }
    // a roller's next roll a whole rally period off = the roll HIT (rootwalker-variants.tsx RollerBody reads that as the burst)
    if (h.root.v === 'roller') h.root.rollAt = (c.clock ?? 0) + (p.s === 'recover' ? ROOT.roller.again + 5 : 0)
  }
  if (p.zip !== undefined || h.kind === 'floater') {
    const f = h.flit ?? (h.flit = { t: 0, zip: 0, tell: 0, bank: 0, kick: 0, knock: 0, x: h.x, z: h.z, shots: 0 })
    f.t += dt; f.zip += ((p.zip ? 1 : 0) - f.zip) * Math.min(1, dt * 8); f.tell = p.tell ? Math.min(1, 1 - left / FLOATER.charge) : Math.max(0, f.tell - dt * 3)
    f.bank = p.zip ? 0.4 : 0; f.knock = Math.min(1, h.hitFlash * 8)
  }
  return !p.gone
}
// ── M380 s3: how each mob dies in the game. The champion's is NOT a bloom: champion.ts drops it and starts its ground's crumble
// (M252 champ-crumble.ts startCrumble); the layer draws the mask crumbling outward (champ-crumble-view InfectMask). The gallery runs
// the same two calls on its one-mob Combat.
export type Death = 'disperse' | 'settle' | 'crumble'
export const deathOf = (id: MobId): Death => id === 'champion' ? 'crumble' : id === 'rootwalker' || id === 'vine' || id === 'roller' ? 'settle' : 'disperse'
/** the champion falls as champion.ts lets it: out of the sim, and its ground starts to crumble from its node. Returns false if a crumble
 *  already runs there (startCrumble is once per node; the page clears the last one when the act loops back). */
export function fallChampion(c: Combat): boolean {
  const ch = c.champ; dropChamp(c, ch)
  const before = c.crumbles?.length ?? 0
  startCrumble(c, ch?.nodeId ?? NODE.id, ch?.nx ?? NODE.x, ch?.nz ?? NODE.z)
  return (c.crumbles?.length ?? 0) > before
}
/** steps the game's crumbles (stepCrumbles) on the flat stage */
export const stepDeath = (c: Combat, dt: number) => stepCrumbles(c, FLAT, dt)
/** the gallery's node's crumble, 0 (whole) to 1 (gone); null = none running */
export const crumbleProg = (c: Combat) => { const cr = c.crumbles?.find(k => k.nodeId === NODE.id); return cr ? maskProg(cr) : null }

/** the walker-family dials an act's tell reads (WalkerBody: tell = 1 - t / SHAMBLER.windup; a pooler's own) */
export const windupFor = (h: Hollow) => h.kind === 'pooler' ? POOLER.windup : SHAMBLER.windup
