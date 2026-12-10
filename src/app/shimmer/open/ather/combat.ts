// COMBAT IN THE WILDS — real time, in the walker (Alex 11-14: "everything real time… the hallows will basically be
// the drowned of the ather, the combat should feel like zombies").
//
// ★ CANON: the Hollows are canon (game/shimmer-geography.md › THE HOLLOWS 08-07; look locked in
// design-briefs/hollows.md 08-15: goopy bipeds, ONLY the ranged form floats, no colour of its own, wet so it borrows
// the world's). Their widened role (infesting the Wilds, dropping grey matter) is Alex's revamp, [OPEN] in
// CANON_GAPS. Guns in the Ather: Alex 08-07 (engine/weapons.ts header). The gun table is shared; hit detection is
// ours (each walker owns its own, per weapons.ts).
//
// Zombie feel, as build: slow, relentless, dangerous in NUMBERS not alone. A shambler drifts until it notices you,
// closes at a stagger, then commits to a lunge you can read and side-step. A hit staggers it. Each kill leaves a
// little grey matter to walk over.
//
// ★ PURE. No react, no three. The scene layer feeds it the keeper's eye and aim, and draws what it returns.

import { canFire, spreadDeg, bloomAfterShot, bloomAfterRest, weaponDef, type WeaponDef } from '../../engine/weapons'
import { RANGE_GUNS, M245_HOLLOW_SCALE, pairHand } from '../shared/gunplay'
import { stepChampion, hitChampion, CHAMP, champHitDims, type Champion } from './champion'
import { CHAMP2 } from './champ2'
import { stepCrumbles, type Crumble } from './champ-crumble'
import { easeRemote, NET_HIT_MAX } from '../shared/fight-share'   // M28: a non-host's Hollows ease to the host's snapshot
import { ECON, payReload } from '../shared/vitals-economy'
import { absorbBubble, type Bubble } from '../shared/bubble'   // BETA M451: Threshold's bubble takes a blow first
import { skinCut, type BlowSrc } from '../shared/mana-skin-rule'   // BETA M452: a skin holding the keeper cuts a manalic blow 40%
import { H2, h2Walker, h2Track, h2Chase, h2MayWind, h2Rise, h2Zips, h2EaseSink, h2Flinch, h2Creep, h2Stray, h2Brood, leadAim, h2Mass, h2Bit, h2Roam, h2Roams, walks, formWalker, formScale, mayFuse, h2DropTick, type H2Form } from './hollows2'   // BETA M358 s1 (?hollows2=1): the Hollows pass
import { stepFlit, flitHit, type FlitStep } from './flit-pose'
import { bodyBlocked, segmentHit, lineOfSight, steer, type Structures, type SteerMem } from './obstacles'
import { pickPunchTarget, hollowOutcome, pushDir, FIST_DMG, PUSH_HOLLOW_M, type BoopOutcome } from '../shared/boop'   // M232: the bare fist
import { kickFrom, addKick, mobKnock, type Kick } from './champ-moves'   // BETA M357 s3: knockback (?hollows2=1 / ?champ2=1)
import { ROOT, stepRootwalker, stepHordes, type RootMem, type RootState } from './rootwalkers'   // BETA M131 s1 (?rootwalkers=1): the ring mob

export interface Terrain {
  heightAt: (x: number, z: number) => number
  /** May a Hollow stand here (dry land, no trunk)? */
  walkable: (x: number, z: number) => boolean
  /** M117 s3: the structures (buildings, solid placed pieces) a Hollow steers round and a shot stops on (obstacles.ts). Unset = none. */
  structures?: Structures
  /** BETA M360 s3: the ground a RAY meets, where it differs from heightAt (a tower's footprint: Hollows stand on the roof, a round
   *  fired inside a floor flies over the land, its floors and walls are raySolid's). Unset = heightAt. */
  rayGround?: (x: number, z: number) => number
  /** BETA M360 s3: where along a→b (0..1) the segment first enters a solid (a tower's slabs, walls, stairs), or null */
  raySolid?: (ax: number, ay: number, az: number, bx: number, by: number, bz: number) => number | null
  /** BETA M131 s2c: void ground (M41 cloud voids, M235 lost zones) a Rootwalker never stands on, wakes on, drifts along or raids
   *  through (the page's own stand rule: weight >= FALL_LIP / 2). Unset = no void */
  voidAt?: (x: number, z: number) => boolean
}

/** M120 s2: 'pooler' = the MERGING Hollow (a build word; its in-world name is @lark's). Low, plated, many-legged. */
export type HollowKind = 'shambler' | 'floater' | 'pooler'
/** M358 s3/s4: the pooler's kind was 'crawler' in code until 12-01. In code 'crawler' now means ONLY the champion's shed (canon,
 *  M357: a walker-kind body marked `shed`, never a kind of its own), so no kind string reads as one: the s3 'crawler' -> pooler alias is
 *  gone (s4). Nothing persists the kind as a string and the wire sends its INDEX (fight-share / zone-fight KINDS: 2 = pooler, as it
 *  was). Anything unknown is a walker, as spawnHollow's default. */
export const asHollowKind = (k: unknown): HollowKind => k === 'pooler' ? 'pooler' : k === 'floater' ? 'floater' : 'shambler'
export type HollowState = 'wander' | 'chase' | 'windup' | 'lunge' | 'recover' | 'stagger' | 'charge'
export interface Hollow {
  id: number; kind: HollowKind
  x: number; y: number; z: number; yaw: number
  hp: number; maxHp: number
  state: HollowState; t: number          // seconds left in the current state
  wx: number; wz: number                 // wander target
  lx: number; lz: number                 // lunge direction
  hitFlash: number
  hitThisLunge: boolean
  /** BETA M348 s3 (?bubbles=1): who runs this Hollow when it is not me (zone-fight.ts), and the zone it rose in */
  by?: string; home?: string
  /** BETA M291 hit feel: seconds this Hollow's sim holds still (a landed hit's hit-stop; set by the layer, feel only) */
  hold?: number
  /** cast statuses on this body, seconds left each (combat-casts.ts lays them; stepCombat honours and counts them down) */
  fx?: Partial<Record<HollowFx, number>>
  /** M117 s3: which way round a structure it committed to (obstacles.ts steer) */
  sm?: SteerMem
  /** M120: the pack it moves with (Combat.packs) and its loose slot in the formation round the pack's heading */
  pack?: number; px?: number; pz?: number
  /** M120 floater: zips left before it holds, the spot it is zipping to, shots left in the burst */
  zips?: number; zx?: number; zz?: number; shots?: number
  /** M120 s2 pooler: how many bodies have pooled into this one (1 = never merged); its strength and hp are the sum */
  mass?: number
  /** BETA M358 s3 (?hollows2=1): the density a pooled body reached (hollows2.ts formOf: 3 = stalker, 6 = warden; drawn and hit as a
   *  walker body), the lurch left from its last fuse (s), and where an unaware bit roams round */
  form?: H2Form; lurch?: number; roamAt?: { x: number; z: number }
  /** BETA M358 s4: a crawler's final form: seconds on its drop clock (it runs while it moves; hollows2.ts › h2DropTick) */
  dropT?: number
  /** M120 s3c floater: its pose, stepped here (flit-pose.ts); what a round can hit follows it and FlitBody draws it */
  flit?: FlitStep
  /** M252: crumbling with its champion's ground (champ-crumble.ts): seconds into its dissolve (negative = the front not yet
   *  here). While set it stands still, is no target and does no harm. */
  crumble?: number
  /** BETA M358 s1 (?hollows2=1): seconds left of its sink-and-rise (hollows2.ts › h2Rise); `rose` = it has risen once */
  rise?: number; rose?: boolean
  /** BETA M358 s2: rises so far (a stray may rise twice); `lone` = this rise is a stray's (it comes up close, ahead of the keeper);
   *  `sink` = metres under its ground (the host's rise on the wire: a guest eases to `nsink`) */
  rises?: number; lone?: boolean; sink?: number; nsink?: number
  /** BETA M357 s1 (?champ2=1): a crawler shed by the champion of this node (champ2.ts; placeholder body = a small walker) */
  shed?: string
  /** BETA M131 s1 (?rootwalkers=1): a ROOTWALKER (rootwalkers.ts), a walker body with its own mind: its horde, role, the attack it winds up */
  root?: RootMem
}
/** M120: a pack's shared heading (where its members drift while nobody has noticed the keeper) */
export interface Pack { wx: number; wz: number; t: number }
/** The engine's statuses that mean something to a Hollow (engine/statuses.ts; `revealed`, `silenced`, `sealed`,
 *  `shieldBroken` do not: a Hollow neither hides, casts, nor carries a shield). */
export type HollowFx = 'rooted' | 'disarmed' | 'blinded' | 'slowed' | 'staggered' | 'vulnerable' | 'burning'
export const fxOn = (h: Hollow, k: HollowFx) => (h.fx?.[k] ?? 0) > 0
/** what a cast status does to a Hollow (build; tune with play) */
export const FX = { slowMult: 0.45, vulnerableMult: 1.3, burnDps: 5 * M245_HOLLOW_SCALE } as const   // M245: burn keeps its seconds-to-kill on the 10/3x hp
/** A floater's spit: slow enough to see coming and side-step. */
export interface Spit { x: number; y: number; z: number; vx: number; vy: number; vz: number; life: number; dmg?: number
  /** M120: a floater's shot SPLASHES where it lands: this much to a keeper inside FLOATER.splashR of the landing (a direct hit pays `dmg` instead) */
  splash?: number
  /** M156 s3: drawn only (the host's shot, on a guest's screen) */
  ghost?: boolean
  /** BETA M357 s3 (?champ2=1): a volley glob LOBBED on a ~3 s arc to a marked spot: its own gravity `g`, no direct hit, it splashes
   *  `splashR` m where it lands (champ-moves.ts VOLLEY2); tx/tz = the marked spot, t0 = its flight time */
  lob?: { tx: number; tz: number; g: number; splashR: number; t0: number }
  /** M357 model s2: grey FLUNG off the reworked champion: drawn in the goop (not as a lit spit), starting this far (m) off its
   *  flight at its fling point and easing onto it (champion.ts FLING_EASE). Drawn only: the flight and the hit are the plain spit's */
  fling?: [number, number, number] }
export interface Round { x: number; y: number; z: number; vx: number; vy: number; vz: number; life: number; dmg: number; crit: number
  /** M151: metres a hit shoves the body (a breacher's pellet, behind M151.shell) */
  shove?: number
  /** M177: where it left and whose it is (the streak grows out of the barrel, drawn as that gun's): look only */
  from?: { x: number; y: number; z: number }; gun?: string }
export interface Drop { id: number; x: number; y: number; z: number; amount: number; age: number }

export interface Keeper {
  hp: number; maxHp: number; sinceHurt: number
  ammo: number; reloading: number; sinceShot: number; bloom: number
  /** M148: a burst in flight (rounds still to leave, seconds to the next) and last frame's trigger */
  burstLeft?: number; burstT?: number; wasDown?: boolean
  /** an infusion cast on the gun: rounds hit harder until the combat clock passes this */
  ampUntil?: number
  /** M29 FRAME (keeper-look.ts › FRAME_STATS): `hit` scales how close a blow or a spit must come (Small 0.88, Large 1.16),
   *  `takes` scales what a hit costs (Large 0.9 = +10% defence). Unset = the baseline 1. The page sets both from the look. */
  hit?: number
  takes?: number
  /** where the keeper's feet were on the last stepCombat (M59: which field's Mana Skin holds them when a blow lands) */
  at?: { x: number; z: number }
}
/** what a blow of `amount` costs this keeper (rounded, never below 1 so a hit always registers) */
export const blowCost = (k: Keeper, amount: number) => Math.max(1, Math.round(amount * (k.takes ?? 1)))
export const AMP_MULT = 1.3

export const KEEPER_HP = 100
/** M78: the dials live in shared/vitals-economy.ts (was 8/s) */
export const REGEN_DELAY = ECON.hpDelay, REGEN_RATE = ECON.hpRegen
/** Shambler tuning (build pacing, Jin). M120 (Alex 11-24 'the wilds are tame'): hp 30 -> 45 = five Repeater body shots or three
 *  to the head (sized for a keeper + a party); chase 1.7 -> 2.1 and wander 0.55 -> 0.7 ('a little bit faster'). */
/** M245 (Alex 11-27): hp 45 -> 150 (the guns were re-numbered with it, gunplay.ts M245_DAMAGE). */
export const SHAMBLER = {
  hp: 150, wanderSpeed: 0.7, chaseSpeed: 2.1, notice: 24, forget: 40,
  lungeRange: 2.6, windup: 0.45, lungeSpeed: 6.5, lungeTime: 0.32, recover: 1.1,
  hitReach: 1.15, damage: 14, stagger: 0.28, radius: 0.42, height: 1.75,
}
/** The floater: the one Hollow that floats (design-briefs/hollows.md), the ranged form. Keeps its distance and spits.
 *  M120 (Alex 11-24): it ZIPS 2-3 spots (zipSpeed, inside keepNear..keepFar), then HOLDS (`charge` = the tell) and fires a
 *  burst of `shots` spits `shotGap` apart; each SPLASHES where it lands (splashR / splash). hp 20 -> 30, damage 10 -> 6 a shot (+3 splash on a near miss). */
export const FLOATER = {
  hp: 100, hover: 2.2,   // M245: 30 -> 100
  keepNear: 9, keepFar: 16, notice: 30, forget: 44, speed: 2.1,
  charge: 0.7, recover: 1.8, spitSpeed: 11, spitLife: 3, spitR: 0.35, damage: 6, share: 0.25,
  zipSpeed: 9, zipTime: 0.9, zipPause: 0.25, zipsMin: 2, zipsMax: 3, shots: 3, shotGap: 0.22, splashR: 1.6, splash: 3,
}
/** M120: Hollows come in PACKS (Alex 11-24 'move in groups'): `min`..`max` to a pack, at most `floaters` floaters each, a
 *  loose formation `spread` m round the pack's heading; one member noticing the keeper sets the whole pack on them. */
export const PACK = { min: 3, max: 5, floaters: 1, spread: 3.5, roam: 12, catchUp: 1.7 }
/** M120 s2: THE MERGING HOLLOW (canon c01931e: grey that meets grey POOLS; two of this kind that touch become one larger body,
 *  mass and strength ADDED, without end; only on drained ground; a compacted-mana round still disperses it, however big).
 *  Build calls (Jin): it forms in broods of 2-3 strays that drift toward each other on drained ground (`seekR`) and pool on
 *  touch. hp and damage ADD with mass; speed falls as mass^-speedExp; the body grows on a tapered (log) scale so a big one stays
 *  readable; it flinches less the bigger it is. A round DISPERSES it like any Hollow (hp to 0, it ends; no split, so a merge only
 *  ever lowers the entity count). populate counts a pooler by its MASS, so pooling never pulls in fresh spawns. */
export const POOLER = {
  hp: 120, damage: 8, wanderSpeed: 0.8,   // M245: hp 35 -> 120 (a pooled body still ADDS: 120 x mass)
  chaseSpeed: 2.5, notice: 20, forget: 36,
  lungeRange: 1.9, windup: 0.5, lungeSpeed: 6, lungeTime: 0.3, recover: 1.2, hitReach: 1.0, stagger: 0.24,
  radius: 0.5, bodyY: 0.35, bodyR: 0.5, height: 0.7,
  seekR: 14, touch: 0.25, speedExp: 0.3, scaleK: 0.55, scaleMax: 4, share: 0.22, brood: [2, 3] as [number, number],
  /** M122 (Alex 11-24 night play): a lone pooler STARTS at half its M120 size; the merge curve multiplies from this base */
  scaleBase: 0.5,
}
/** the drawn (and hit) size of a pooler of `mass`: scaleBase (0.5) at mass 1, then the same log taper times the base
 *  (2 -> 0.69, 4 -> 0.88, 8 -> 1.07, capped at scaleMax x the base = 2.0). M122: was 1 / 1.38 / 1.76 / 2.14 (cap 4). */
export const poolerScale = (mass = 1) => POOLER.scaleBase * poolerGrowth(mass)
/** the merge curve alone (1 at mass 1): M122 keeps the SHOT sphere's radius and the pooling TOUCH on this, the M120 numbers. The
 *  keeper rule sim (wilds-merge.test (9)) took champion+brood deaths 7 -> 20 / 200 when they halved too (a newcomer's hip-fire
 *  on a 0.25 m sphere; fewer pools = more fast lone bodies). The look, the aim centre, footprint, reach and lunge are half. */
export const poolerGrowth = (mass = 1) => Math.min(POOLER.scaleMax, 1 + POOLER.scaleK * Math.log(Math.max(1, mass)))
/** a walker's live tuning: the shambler's dials, or a pooler's scaled by its mass */
export function walkerOf(h: Hollow) {
  if (h.form) return formWalker(SHAMBLER, h.form)   // BETA M358 s3/s4: a fused crawler walks as its density
  if (h.shed) { const K = CHAMP2.crawler; return { ...SHAMBLER, damage: SHAMBLER.damage * K.damage, chaseSpeed: SHAMBLER.chaseSpeed * K.speed } }   // M357 s1 (its body and reach stay a walker's: the hit volume is the placeholder's)
  if (h.kind !== 'pooler') return SHAMBLER
  const m = Math.max(1, h.mass ?? 1), s = poolerScale(m), slow = Math.pow(m, -POOLER.speedExp)
  return { ...POOLER, wanderSpeed: POOLER.wanderSpeed * slow, chaseSpeed: POOLER.chaseSpeed * slow, damage: POOLER.damage * m,
    lungeRange: POOLER.lungeRange * s, hitReach: POOLER.hitReach * s, radius: POOLER.radius * s, stagger: POOLER.stagger / m }
}
/** what a body counts for against populate's target (a pooler: its mass) */
export const weightOf = (h: Hollow) => h.root ? ROOT.weight : h.kind === 'pooler' ? Math.max(1, h.mass ?? 1) : 1
/** grey matter a dispersed Hollow leaves */
const dropOf = (c: Combat, h: Hollow) => (h.root ? ROOT.drop : h.kind === 'floater' ? 2 : h.kind === 'pooler' ? Math.min(8, Math.max(1, h.mass ?? 1)) : 1) + Math.floor(rnd(c) * 3)
/** BETA M361: a dead Hollow's grey matter, where it fell. Under ?hollowtest (`c.noPay`) none: a stress test pays nothing.
 *  `amount` is still worked out by the caller, so the sim (and its rnd) runs the same with the flag on or off. */
export function dropGrey(c: Combat, T: Terrain, h: Hollow, amount: number) {
  if (h.root && c.roots) c.roots.settled++   // BETA M131 s1: a Rootwalker settles back into plain ground (the view's dispersal) and leaves its grey matter
  if (!c.noPay) c.drops.push({ id: c.nextId++, x: h.x, y: T.heightAt(h.x, h.z), z: h.z, amount, age: 0 })
}
export const HEAD_Y = 1.55, HEAD_R = 0.26, BODY_Y = 0.85, BODY_R = 0.44
/** M163: the Walker's heavy legs and the ends of its hanging arms count (they were drawn under the body sphere's 0.29 m and a round went through them),
 *  and the body ball is drawn in to the slimmer skin (1.6 -> 1.4). Newcomer Roar vs the champion, 600 fights: 80 -> 66 lost (noise). */
export const LEG_Y = 0.3, LEG_R = 0.36, BODY_FIT = 1.4
export const PICKUP_R = 1.4, MAGNET_R = 4.5

/** A placed field: a ground area at (x,z), `r` m radius, until `until` (c.clock seconds). The numbers are castForMove's. */
export interface CombatField {
  id: number; moveId: string; x: number; y: number; z: number; r: number; until: number; nextTick: number
  dps: number; hps: number; cage: boolean; stopsShots: boolean; colour: string
  /** M59 MANA SKIN (name ruled athernyx ae322a9): the field's shell (spec.fieldHp: Threshold 20, Overpressure 60). While the
   *  keeper stands inside, every blow drains it before health (hurtKeeper). At 0 it POPS once and the field is gone. */
  shell?: number; shellMax?: number; popped?: boolean
  /** M407 s3 GREY ARENA (a `holds` status cloud): these statuses are HELD on every Hollow inside, each frame, and lapse at once when
   *  it walks out (stepFields). `dome` = drawn as a grey dome. `side` = whose it is; `drainsRegen` = a foe keeper inside refills no mana. */
  fx?: HollowFx[]; dome?: boolean; side?: string; drainsRegen?: boolean
  /** M428 LASTING WALL (a bench-saved location status cast, Firewall): `wall` marks it; `fxSecs` = how long its held statuses outlast
   *  the last frame a body stood inside (the move's splashSecs; absent = HOLD_S, the Grey Arena's leave-and-it-lapses). */
  wall?: boolean; fxSecs?: number
  /** M428 s2: a LINE wall (Firewall): its axis angle on the ground, length and width (shared/wall-line.ts WallLine). Absent = a disc
   *  of radius `r`; present = `r` is half its length (a bounding radius) and the footprint is the line's (combat-casts inFieldAt). */
  line?: { ang: number; len: number; w: number }
  /** M435: a SOLID line wall (shared/solid-wall.ts): its height (m). Present = it stands as cover (walker, Hollows, rounds, spit). */
  solid?: number
  /** M428 s3: a wall HEARD from a mate (shared/wall-sync.ts): the caster's socket id and its own id for the wall. Absent = mine. */
  from?: string; rid?: number
}
/** A raised terrain piece (terrain casts): grid cells (1 m, the engine's rounding), each `base` to `base + rise` m tall, until `until`. The numbers are castForMove's. */
export interface CombatPiece {
  id: number; moveId: string; until: number
  cells: { x: number; z: number; base: number; rise: number }[]
}
/** Is the ground cell at (x,z) held by a raised piece? Returns the piece cell's top (m), or null. */
export function solidTop(c: Combat, x: number, z: number): number | null {
  const ps = c.pieces
  if (!ps?.length) return null
  const cx = Math.round(x), cz = Math.round(z)
  for (const p of ps) for (const q of p.cells) if (q.x === cx && q.z === cz) return q.base + q.rise
  return null
}
/** A veil's false keeper: foes that would aim at the keeper aim here until `until` (c.clock seconds). Heat Mirage: decoySecs, decoyOffset. */
export interface CombatDecoy { x: number; z: number; y: number; until: number; moveId: string }
/** M406 s3: a hiding cloud on the ground (see Combat.hides). */
export interface HideZone { x: number; z: number; r: number; until: number; moveId: string }
/** M406 s3: is a keeper standing at `at` hidden from Hollow `h`? Yes when `at` is inside a live hiding cloud and `h` is inside NONE
 *  of the clouds that hold `at` (a foe in the same fog still sees you). Pure. */
export function hiddenFrom(zones: readonly HideZone[] | undefined, now: number, at: { x: number; z: number }, h: { x: number; z: number }): boolean {
  let held = false
  for (const zn of zones ?? []) {
    if (zn.until <= now || Math.hypot(at.x - zn.x, at.z - zn.z) > zn.r) continue
    if (Math.hypot(h.x - zn.x, h.z - zn.z) <= zn.r) return false
    held = true
  }
  return held
}
export interface Combat {
  hollows: Hollow[]; rounds: Round[]; drops: Drop[]; spits: Spit[]
  /** M78: the keeper's mana bar (the page's manaRef object). A reload pays ECON.reloadMana from it; unset = reloads are free. */
  mana?: { cur: number }
  /** M80: the keeper's OWN Mana Skin, charged by holding F (shared/use-skin-charge.ts). Takes a blow after any field's skin;
   *  pops at 0 like it. Unset = none. */
  skin?: { cur: number; cap?: number }
  /** BETA M451 THRESHOLD: the bubble wrapping THIS keeper (shared/bubble.ts; a mate's cast or my own). The layer hands it in each frame
   *  (bubble-view.tsx wornBubble: the store's own object, so a drain here IS the store's). Takes a blow FIRST, before any field skin or
   *  the keeper's own (hurtKeeper). Unset/null = none. */
  bubble?: Bubble | null
  /** BETA M28 shared fights: a NON-HOST in a party. The host runs the Hollows (fight-share.ts snapshots); here they only
   *  ease to the host's word: no AI, no spawning, no spit; a round that hits one flashes it and queues the hit in `netHits`
   *  (slice 3 sends them to the host), and never changes its hp (the host decides that). */
  remote?: boolean
  /** BETA M348 s3 (?bubbles=1, shared/zone-fight.ts): each Hollow is remote by ITS runner (`h.by`), not by `remote` (which then
   *  speaks for the champion only, still the one host's in s3). Unset = the old one-host path exactly. */
  bubbles?: boolean
  /** BETA M493 s5: the Crucible's PvP (ather/crucible-pvp.ts), set by combat-layer ONLY while the Crucible's squads are mounted
   *  (unset everywhere else = no keeper and no bot can be hit, the Wilds as before). `round`: my round stepping a -> b, true = a body
   *  took it; `bolt`: my cast bolt, t along the step of the body it struck. */
  pvp?: { round(ax: number, ay: number, az: number, bx: number, by: number, bz: number, dmg: number, crit: number, gun: string): boolean
    bolt(ax: number, ay: number, az: number, bx: number, by: number, bz: number, damage: number, moveId: string): number | null }
  /** BETA M493 s5 (Alex 12-08): in the Crucible nothing heals passively; set with `pvp` */
  noRegen?: boolean
  /** BETA M358 s1 (?hollows2=1, default off): the Hollows pass (hollows2.ts); `h2` = the keeper's measured velocity */
  hollows2?: boolean; h2?: { fx: number; fz: number; vx: number; vz: number }
  /** BETA M357 s1 (?champ2=1, default off): the reworked champion (champ2.ts): rooted until roused, tears free, sheds crawlers */
  champ2?: boolean
  /** BETA M361 (?hollowtest=N): no Hollow leaves grey matter (dropGrey); the layer also strips kill credit from the page's events */
  noPay?: boolean
  /** BETA M357 s3: this frame's shove on MY keeper (champ-moves.ts; the layer hands it to the walker and clears it). Unset flags off */
  kick?: Kick
  /** #1651 (Alex 11-19: Hollows hunt guests too): the HOST's party mates here, by their synced spot. Each Hollow chases the
   *  NEAREST keeper (me or one of these); what reaches one of them is an event ('hurt-other'), never my hp. Unset = solo. */
  others?: { id: string; x: number; y: number; z: number }[]
  /** M151: metres each body has been shoved by the shell in flight */
  shoved?: Map<number, number>
  netHits?: { id: number; dmg: number; head: boolean; n?: string }[]   // n (M348 s6): the champion's node, for a champion hit under bubbles
  keeper: Keeper; gun: WeaponDef
  nextId: number; seed: number
  clock?: number
  /** M442: projectile casts in flight (combat-casts.ts › launchBolt / stepBolts): each strikes on arrival. */
  bolts?: import('./combat-casts').CastBolt[]
  /** M449: Meltbore bolts STUCK where they landed (combat-casts.ts › stickOn / stepSticks): a body burns, a solid wall is bored. */
  sticks?: import('./combat-casts').CastStick[]
  /** Fields placed by field casts (combat-casts.ts › stepFields): each lasts its spec's secs and ticks on its own clock. */
  fields?: CombatField[]
  /** Terrain raised by terrain casts (combat-casts.ts, stepPieces): Hollows cannot step into a cell, spit stops on it. */
  pieces?: CombatPiece[]
  /** The veil's decoy (combat-casts.ts › runCast 'veil'): Hollows target it instead of the keeper while it lasts. */
  decoy?: CombatDecoy | null
  /** M406 s3: HIDING clouds (a cast whose spec `hides`: Monsoon Veil, Hush), laid by combat-casts.ts › runCast. A keeper (me or a
   *  party mate) standing inside one is lost to every Hollow OUTSIDE it (no acquire, a chase drops); a Hollow inside sees them as
   *  ever. Radius = cast.ts openAreaRadius (the one rule). Gone at `until` (c.clock s); stepCombat expires them. */
  hides?: HideZone[]
  /** M176: the clips of the guns not in hand, and how long the current gun has been stowed (seconds) */
  rack?: Record<string, { gun: Combat['gun']; ammo: number; reloading: number; away: number }>
  away?: number
  /** M127 s1b: a walker (by id) drawn off the keeper this frame by something it can chase but never reach: it walks at this
   *  spot while chasing and stops LURE_STOP m short. It never winds up, lunges or spits at it; the keeper in reach is still
   *  lunged at. Set by the caller every frame; unset = nobody is drawn off. */
  lures?: ReadonlyMap<number, { x: number; z: number }>
  /** The node's champion, when one is up (champion.ts). */
  champ?: Champion
  /** BETA M348 s6 (?bubbles=1 only): the OTHER champions on this page beside `champ` (more I run, for a zone I own each, and ones I draw
   *  by their runner's word). Unset with the flag off, so the one-champion path is untouched. `champ` is set whenever this is not empty. */
  champs?: Champion[]
  /** M252: champions' masks crumbling away (champ-crumble.ts), and the grey-matter drops crumbled Hollows have left so far (checks read it) */
  crumbles?: Crumble[]; crumbleDrops?: number
  /** Champions that went back under, by node: the bar each had reached. */
  dormant?: Record<string, number>
  /** M156 s3: the health a handed-over one had left (used once, as it rises) */
  dormantHp?: Record<string, number>
  /** Events this step, for the scene (sounds, flashes) and the page (grey matter, death). */
  events: CombatEvent[]
  /** M117 s3: shots (rounds + spits) stopped by a structure so far (checks read it; events clear every step) */
  wallHits?: number
  /** M120: floater shots that landed and splashed so far (checks read it; events clear every step) */
  splashes?: number
  /** M120 s2: is this DRAINED (Hollow) ground? Poolers pool only there. Unset = nowhere (the page sets it from the node map). */
  drained?: (x: number, z: number) => boolean
  /** M120 s2: pooler merges so far (checks read it; events clear every step) */
  merges?: number
  /** M120: the packs, by id (a pack with no member left is dropped on the next step) */
  packs?: Record<number, Pack>
  /** BETA M131 s1 (?rootwalkers=1, default off): the hordes on ring 1's edge + counts the checks read. Unset = no Rootwalkers */
  roots?: RootState
}
export type CombatEvent =
  | { kind: 'hit'; id: number; head: boolean; killed: boolean }
  | { kind: 'hurt'; amount: number }
  | { kind: 'skin'; absorbed: number }
  | { kind: 'skin-pop' }
  /** #1651 (host only): a Hollow's blow or spit reached ANOTHER keeper in the party; `dmg` is RAW (their frame applies there) */
  | { kind: 'hurt-other'; id: string; dmg: number; k?: Kick }   // k (M357 s3): its shove, rides the hurt row
  | { kind: 'pickup'; amount: number }
  /** M245 s2: `hand` = which gun of a pair fired (the Twins alternate, LEFT first); unset = a single gun */
  | { kind: 'fired'; hand?: 'left' | 'right' }
  | { kind: 'reload-dry' }
  | { kind: 'down' }
  | { kind: 'champ-wake'; nodeId: string }
  | { kind: 'champ-break'; nodeId: string; bar: number }
  /** BETA M357 s1 (?champ2=1): it tore free of its column; a chunk came off (`crawler` = it took, its Hollow id; else it died off) */
  | { kind: 'champ-free'; nodeId: string }
  | { kind: 'champ-shed'; nodeId: string; x: number; z: number; crawler?: number }
  /** M156 s3: `there` = the party mates present (host's word), `here` = was I (unset = alone, always) */
  | { kind: 'champ-down'; nodeId: string; x?: number; z?: number; there?: string[]; here?: boolean }
  /** BETA M348 s4 (?bubbles=1): the world host took a mate's outcome: clear this node in the ONE ledger (the page writes it, once) */
  | { kind: 'zone-clear'; nodeId: string }
  /** M117 s3: a round or a spit hit a structure here (it stops; nobody behind it is hurt) */
  | { kind: 'impact'; x: number; y: number; z: number; by: 'round' | 'spit' }
  /** M120: a floater's shot landed (ground or wall) and splashed here, FLOATER.splashR round */
  | { kind: 'splash'; x: number; y: number; z: number; hurt: boolean }
  /** M120 s2: pooler `gone` pooled into pooler `id`, which is now `mass` strong */
  | { kind: 'merge'; id: number; gone: number; mass: number; x: number; z: number }
  /** M252: a Hollow crumbled away with its champion's ground (its grey matter is in drops) */
  | { kind: 'crumbled'; id: number; x: number; y: number; z: number }
  /** BETA M131 s1: a Rootwalker's root slam came down along (ax, az) from (x, z) (`hit` = it reached my keeper); its snatch reached out; a horde sent raiders inward */
  | { kind: 'root-slam'; id: number; x: number; z: number; ax: number; az: number; hit: boolean }
  | { kind: 'root-snatch'; id: number; x: number; z: number; hit: boolean }
  | { kind: 'root-raid'; horde: number; n: number }
  /** BETA M131 s2b: a vine's link to my keeper formed / ended (`broke` = they walked past its reach); a roller curled (the creak),
   *  rolled along (ax, az), burst on a hit (the seed scatter; `rallied` = Rootwalkers sped up, 0 when its rally is cooling) */
  | { kind: 'root-vine'; id: number; on: boolean; broke: boolean }
  | { kind: 'root-curl'; id: number }
  | { kind: 'root-roll'; id: number; x: number; z: number; ax: number; az: number }
  | { kind: 'root-burst'; id: number; x: number; z: number; hit: boolean; rallied: number }

export function newCombat(seed = 1, gunId = 'repeater'): Combat {
  const gun: WeaponDef = RANGE_GUNS.find(g => g.id === gunId) ?? weaponDef(gunId)!
  return {
    hollows: [], rounds: [], drops: [], spits: [], gun, nextId: 1, seed, events: [],
    keeper: { hp: KEEPER_HP, maxHp: KEEPER_HP, sinceHurt: 99, ammo: gun.clip, reloading: 0, sinceShot: 99, bloom: 0 },
  }
}

const rnd = (c: Combat) => { c.seed = (c.seed * 1664525 + 1013904223) >>> 0; return c.seed / 4294967296 }

const HP0: Record<HollowKind, number> = { get shambler() { return SHAMBLER.hp }, get floater() { return FLOATER.hp }, get pooler() { return POOLER.hp } }
export function spawnHollow(c: Combat, T: Terrain, x: number, z: number, kind: HollowKind = 'shambler'): Hollow {
  kind = asHollowKind(kind)   // M358 s3: an old 'crawler' is the pooler
  const h: Hollow = {
    id: c.nextId++, kind, x, y: T.heightAt(x, z) + (kind === 'floater' ? FLOATER.hover : 0), z, yaw: rnd(c) * Math.PI * 2,
    hp: HP0[kind], maxHp: HP0[kind], state: 'wander', t: 0, wx: x, wz: z, lx: 0, lz: 0, hitFlash: 0, hitThisLunge: false,
  }
  if (kind === 'pooler') h.mass = 1
  c.hollows.push(h)
  return h
}

/** BETA M28 slice 3: a GUEST's round landed (fight-share relays it to the host). The host applies it as its own round
 *  would (the guest already folded in its own amp; the Hollow's 'vulnerable' is the host's to know). The KILL is not made
 *  here: the next stepCombat gives a Hollow taken to 0 between steps its kill event + drop (1f0e15d2), so a guest's kill
 *  drops exactly once, and the host's drop-watch tells every keeper. Unknown or dead id = ignored (it died first). */
/** #1651: the host says one of its Hollows reached ME (a guest). Raw damage; MY frame's defence applies, as if local. */
export function applyNetHurt(c: Combat, raw: number, src?: BlowSrc) {   // M452: `src` = a relayed keeper's gun / cast (none = a Hollow)
  const k = c.keeper
  if (!(raw > 0) || raw > 50 || k.hp <= 0) return
  hurtKeeper(c, raw, src)
}
/** M258 (Alex 11-28, live MP: the guest "kept playing at 0" with a stuck gun): the host's blows that reached me this frame, and
 *  what they did (hurt / skin / DOWN). The events are TAKEN OUT of c.events and handed back, because the frame loop applies these
 *  BEFORE stepCombat, which starts c.events again: a guest's 'down' pushed there was wiped, so it sat at 0 hp forever (no fold
 *  home, no regen, a held gun and a reload both refused at 0 hp). The caller hands them to the page after the step. */
export function takeNetHurts(c: Combat, raws: readonly number[]): CombatEvent[] {
  const n0 = c.events.length
  for (const r of raws) applyNetHurt(c, r)
  return c.events.splice(n0)
}

// ── M59 THE MANA SKIN ──────────────────────────────────────────────────────────────────────────────────────────────────
/** The field whose Mana Skin holds the keeper right now: the one with the most shell left, among the live, unpopped fields
 *  with a shell whose disc the keeper's feet stand in. None = blows go straight to health. */
export function skinField(c: Combat): CombatField | null {
  const at = c.keeper.at, now = c.clock ?? 0
  if (!at || !c.fields?.length) return null
  let best: CombatField | null = null
  for (const f of c.fields) if ((f.shell ?? 0) > 0 && !f.popped && f.until > now && Math.hypot(at.x - f.x, at.z - f.z) <= f.r && (!best || f.shell! > best.shell!)) best = f
  return best
}
/** What the HUD draws over the health bar: the skin holding the keeper and its full size (0 / 0 = none). */
export function skinOf(c: Combat): { skin: number; skinMax: number } {
  if (c.bubble && c.bubble.hp > 0) return { skin: c.bubble.hp, skinMax: c.bubble.max }   // M451: the bubble around me
  const f = skinField(c)
  if (f) return { skin: f.shell!, skinMax: f.shellMax ?? f.shell! }
  return c.skin && c.skin.cur > 0 ? { skin: c.skin.cur, skinMax: c.skin.cap ?? ECON.skinCap } : { skin: 0, skinMax: 0 }   // M80: the keeper's own
}
function popSkin(c: Combat, f: CombatField) {
  f.shell = 0; f.popped = true; f.until = c.clock ?? 0   // "gone at the first hard blow": the field goes with its skin
  c.events.push({ kind: 'skin-pop' })
}
/** THE one way a blow reaches the keeper. The frame's defence first (blowCost), then the Mana Skin holding them takes what
 *  it can ({kind:'skin'}), popping once at 0 ({kind:'skin-pop'}); only the rest reaches health ({kind:'hurt'}, regen
 *  delay restarts, {kind:'down'} at 0). A blow the skin swallows whole leaves health and its regen alone. */
export function hurtKeeper(c: Combat, raw: number, src?: BlowSrc) {
  const k = c.keeper
  if (k.hp <= 0) return
  let cost = blowCost(k, raw)
  const b = c.bubble
  if (b && b.hp > 0 && cost > 0) {   // M451: the bubble around me takes the blow first, whole
    const r = absorbBubble(b, cost)
    cost = r.rest
    c.events.push({ kind: 'skin', absorbed: r.absorbed })
    if (r.popped) c.events.push({ kind: 'skin-pop' })
  }
  const f = skinField(c)
  // BETA M452 THE MANA SKIN RULE (shared/mana-skin-rule.ts). ORDER (agreed with M451): bubble first (above), THEN while a skin still
  // holds me (a field's shell or my own) a manalic blow (`src`: a gun / a cast) is cut by MANA_SKIN_DR before that skin and health.
  // No `src` = a Hollow's blow: full, as before.
  cost = skinCut(cost, src, !!f || !!(c.skin && c.skin.cur > 0))
  if (f) {
    const absorbed = Math.min(f.shell!, cost)
    f.shell! -= absorbed; cost -= absorbed
    c.events.push({ kind: 'skin', absorbed })
    if (f.shell! <= 0) popSkin(c, f)
  }
  const own = c.skin
  if (cost > 0 && own && own.cur > 0) {   // M80: the keeper's own skin (hold F) takes what is left
    const absorbed = Math.min(own.cur, cost)
    own.cur -= absorbed; cost -= absorbed
    c.events.push({ kind: 'skin', absorbed })
    if (own.cur <= 1e-6) { own.cur = 0; c.events.push({ kind: 'skin-pop' }) }
  }
  if (cost <= 0) return
  k.hp = Math.max(0, k.hp - cost); k.sinceHurt = 0
  c.events.push({ kind: 'hurt', amount: cost })
  if (k.hp <= 0) c.events.push({ kind: 'down' })
}
/** The EMP (Meltbore's shieldStrip, Alex 11-18): pops the skin holding the keeper outright. ⚠ Nothing in the open world aims
 *  a shieldStrip AT the keeper yet (Hollows carry no EMP); this is the hook for when something does. */
export function stripSkin(c: Combat): boolean {
  const f = skinField(c)
  if (!f) return false
  popSkin(c, f); return true
}

/** is this Hollow somebody else's to run? (M348 s3: per Hollow under bubbles; else the whole sim's `remote`) */
export const remoteH = (c: Combat, h: Hollow) => c.bubbles ? h.by !== undefined : !!c.remote

export function applyNetHit(c: Combat, id: number, dmg: number) {
  const h = c.hollows.find(o => o.id === id)
  if (!h || h.hp <= 0 || !(dmg > 0) || dmg > NET_HIT_MAX) return
  h.hp -= dmg * (fxOn(h, 'vulnerable') ? FX.vulnerableMult : 1); h.hitFlash = 0.12
  if (!h.root && h.state !== 'lunge' && h.state !== 'charge' && !(c.hollows2 && h2Flinch(c, h) < 1 && h.state === 'windup')) { h.state = 'stagger'; h.t = (h.kind === 'floater' ? SHAMBLER.stagger : walkerOf(h).stagger) * (c.hollows2 ? h2Flinch(c, h) : 1) }
}

const bodyR = (h: Hollow) => h.root ? ROOT.radius : h.form ? SHAMBLER.radius * formScale(h) : h.kind === 'pooler' ? POOLER.radius * poolerGrowth(h.mass) : SHAMBLER.radius   // M122: pooling touch keeps M120's size
/** M120 s2: pool every touching pair of poolers standing on drained ground. One pass, so a chain of three pools over two steps. */
export function mergePoolers(c: Combat, T: Terrain) {
  if (!c.drained) return   // BETA M358 s4: the s3 pooler fuse (any ground, forms) is retired: poolers pool only as M120 made them
  const cs = c.hollows.filter(h => h.kind === 'pooler' && h.hp > 0 && h.crumble === undefined && !(c.bubbles && h.by !== undefined))
  if (cs.length < 2) return
  const gone = new Set<number>()
  for (let a = 0; a < cs.length; a++) for (let b = a + 1; b < cs.length; b++) {
    const A = cs[a], B = cs[b]
    if (gone.has(A.id) || gone.has(B.id)) continue
    if (Math.hypot(B.x - A.x, B.z - A.z) > bodyR(A) + bodyR(B) + POOLER.touch) continue
    if (!c.drained!(A.x, A.z) || !c.drained!(B.x, B.z)) continue
    const ma = Math.max(1, A.mass ?? 1), mb = Math.max(1, B.mass ?? 1)
    const [K, L] = ma >= mb ? [A, B] : [B, A], m = ma + mb
    const x = (A.x * ma + B.x * mb) / m, z = (A.z * ma + B.z * mb) / m
    if (T.walkable(x, z)) { K.x = x; K.z = z; K.y = T.heightAt(x, z) }
    h2Mass(c, K, m); K.hp += L.hp; K.maxHp += L.maxHp
    if (L.state !== 'wander' && K.state === 'wander') K.state = 'chase'   // an alerted half keeps the whole on the keeper
    K.pack = undefined; gone.add(L.id)
    c.merges = (c.merges ?? 0) + 1
    c.events.push({ kind: 'merge', id: K.id, gone: L.id, mass: m, x: K.x, z: K.z })
  }
  if (gone.size) c.hollows = c.hollows.filter(h => !gone.has(h.id))
}

/** BETA M357 s1 / M358 s4: a CRAWLER (the champion of node `shed`'s shred: a small walker marked with its node; hp CHAMP2.crawler).
 *  Under ?hollows2=1 it lands unaware (a near-sighted bit that wanders round its kind and fuses); flag off it lands on the keeper. */
export function spawnCrawler(c: Combat, T: Terrain, x: number, z: number, shed: string): Hollow {
  const h = spawnHollow(c, T, x, z, 'shambler')
  h.shed = shed; h.hp = h.maxHp = CHAMP2.crawler.hp; h.state = c.hollows2 ? 'wander' : 'chase'
  if (c.hollows2) h.t = 0
  return h
}
/** BETA M358 s4 (?hollows2=1; crawlers come only with ?champ2=1): two crawlers of one champion that BUMP fuse into one (hp summed, the
 *  heavier keeps its id), up to the final form (hollows2.ts › mayFuse); 3 = the stalker, 6 = the final form (h2Mass). Then each final
 *  form that moved drops a crawler at its back every `fuse.dropEvery` s, under the cap (h2DropTick). One pass a step. */
export function fuseCrawlers(c: Combat, T: Terrain, before: Map<number, { x: number; z: number }>, dt: number) {
  if (!c.hollows2) return
  const cs = c.hollows.filter(h => h.shed && h.hp > 0 && h.crumble === undefined && !(c.bubbles && h.by !== undefined))
  const gone = new Set<number>()
  for (let a = 0; a < cs.length; a++) for (let b = a + 1; b < cs.length; b++) {
    const A = cs[a], B = cs[b]
    if (gone.has(A.id) || gone.has(B.id) || !mayFuse(A, B)) continue
    if (Math.hypot(B.x - A.x, B.z - A.z) > bodyR(A) + bodyR(B) + POOLER.touch) continue
    const ma = Math.max(1, A.mass ?? 1), mb = Math.max(1, B.mass ?? 1)
    const [K, L] = ma >= mb ? [A, B] : [B, A], m = ma + mb
    const x = (A.x * ma + B.x * mb) / m, z = (A.z * ma + B.z * mb) / m
    if (T.walkable(x, z)) { K.x = x; K.z = z; K.y = T.heightAt(x, z) }
    h2Mass(c, K, m); K.hp += L.hp; K.maxHp += L.maxHp   // it takes its form and lurches
    if (L.state !== 'wander' && K.state === 'wander') K.state = 'chase'   // an alerted half keeps the whole on the keeper
    gone.add(L.id)
    c.merges = (c.merges ?? 0) + 1
    c.events.push({ kind: 'merge', id: K.id, gone: L.id, mass: m, x: K.x, z: K.z })
  }
  if (gone.size) c.hollows = c.hollows.filter(h => !gone.has(h.id))
  for (const h of c.hollows.slice()) {
    if (h.form !== 'warden' || !h.shed) continue
    const p = before.get(h.id), moved = p ? Math.hypot(h.x - p.x, h.z - p.z) : 0
    if (!h2DropTick(c, h, moved, dt)) continue
    // at its back (away from where it is going), on ground a body may stand on; else where it stands
    const l = moved || 1, bx = p ? (p.x - h.x) / l : -Math.sin(h.yaw), bz = p ? (p.z - h.z) / l : -Math.cos(h.yaw)
    let x = h.x + bx * H2.fuse.dropBack, z = h.z + bz * H2.fuse.dropBack
    if (!T.walkable(x, z)) { x = h.x; z = h.z }
    const k = spawnCrawler(c, T, x, z, h.shed)
    c.events.push({ kind: 'champ-shed', nodeId: h.shed, x, z, crawler: k.id })
  }
}

/** M120: tie these Hollows into one pack: a shared heading where they stand now, each a loose slot round it. */
export function groupPack(c: Combat, ids: number[]): number {
  const hs = c.hollows.filter(h => ids.includes(h.id))
  if (!hs.length) return 0
  const id = c.nextId++, cx = hs.reduce((a, h) => a + h.x, 0) / hs.length, cz = hs.reduce((a, h) => a + h.z, 0) / hs.length
  ;(c.packs ??= {})[id] = { wx: cx, wz: cz, t: 0 }
  for (const h of hs) { h.pack = id; h.px = h.x - cx; h.pz = h.z - cz }
  return id
}

/** Alex 11-15 (cleared ground stays quiet), held for M120's packs: a Hollow that is only WANDERING never steps from drained
 *  ground onto cleared ground (a pack's heading, its own wander, a floater's drift, a pooler seeking its kind). A chaser
 *  still follows the keeper in, and one already standing on cleared ground may walk off it. No drained map = no border. */
export const holdsBorder = (c: Combat, h: Hollow, x: number, z: number) =>
  h.state === 'wander' && !!c.drained && c.drained(h.x, h.z) && !c.drained(x, z)

/** How long after an arrival the keeper's spot is trusted (s): in the first frames the camera still holds the OLD zone's spot. */
export const SETTLE = 1.5
/** Is the strays' top-up due? Never before the keeper has SETTLED (M120 s3c: the first ring could sit round the spot they left). */
export const topUpDue = (popT: number, settled: number) => popT <= 0 && settled > SETTLE
/** May a stray be born at (x, z)? `owner` = who owns the ground (the page's groundOwner: district first inside a ring, M445 s5);
 *  `live` = that owner is an uncleared node near the fight. Unowned ground (no tile) peoples as before; cleared ground stays quiet. */
export const strayGround = (owner: (x: number, z: number) => string | null | undefined, live: (id: string) => boolean) =>
  (x: number, z: number) => { const id = owner(x, z); return !id || live(id) }

/** Keep the Wilds peopled round the keeper: top up in a ring out of sight, in PACKS (M120), cull the far ones. */
/** M156 s5 (Alex 12-01 "let them get spawns as well"): in a party the HOST also peoples the ground round each mate, each with its own
 *  target; a Hollow is kept while it is near ANY of us, and each spot counts every Hollow near it, so two of us together never get two lots. */
export interface MateSpot { x: number; z: number; target: number }
export const POP_KEEP_R = 130
/** M360 s12b: `n` of the keeper's target stand NEAR them (r0..r1 m, on ground `ok` allows): the city's extras, in view */
export interface NearRing { n: number; r0: number; r1: number; ok: (x: number, z: number) => boolean }
export function populate(c: Combat, T: Terrain, kx: number, kz: number, target: number, safe?: { x: number; z: number; r: number }, infested?: (x: number, z: number) => boolean, mates?: readonly MateSpot[], near?: NearRing) {
  const spots: MateSpot[] = [{ x: kx, z: kz, target }, ...(c.bubbles ? [] : mates ?? [])]   // ★ M348 s5: strays round the mates = the one-host path, RETIRED under bubbles (each owner peoples its own zones)
  c.hollows = c.hollows.filter(h => spots.some(s => Math.hypot(h.x - s.x, h.z - s.z) < POP_KEEP_R))
  if (near && near.n > 0) topUpNear(c, T, kx, kz, target, near, spots.length > 1 ? c.hollows.filter(h => Math.hypot(h.x - kx, h.z - kz) < POP_KEEP_R) : c.hollows, safe, infested)
  for (const s of spots) topUp(c, T, s.x, s.z, s.target, spots.length > 1 ? c.hollows.filter(h => Math.hypot(h.x - s.x, h.z - s.z) < POP_KEEP_R) : c.hollows, safe, infested)
}
function topUpNear(c: Combat, T: Terrain, kx: number, kz: number, target: number, R: NearRing, near: Hollow[], safe?: { x: number; z: number; r: number }, infested?: (x: number, z: number) => boolean) {
  const may = (x: number, z: number) => { const d = Math.hypot(x - kx, z - kz); return d >= R.r0 && d <= R.r1 && R.ok(x, z) && T.walkable(x, z) && Number.isFinite(T.heightAt(x, z))
    && !(safe && Math.hypot(x - safe.x, z - safe.z) < safe.r) && !(infested && !infested(x, z)) }
  let have = near.reduce((a, h) => a + (h.root ? 0 : weightOf(h)), 0)
  let close = near.filter(h => !h.root && Math.hypot(h.x - kx, h.z - kz) <= R.r1 && R.ok(h.x, h.z)).length
  const PK = c.hollows2 ? H2.pack : PACK
  for (let tries = 0; close < R.n && have < target && tries < 48; tries++) {
    const a = rnd(c) * Math.PI * 2, r = R.r0 + rnd(c) * (R.r1 - R.r0)
    const x = kx + Math.cos(a) * r, z = kz + Math.sin(a) * r
    if (!may(x, z)) continue
    const want = Math.min(R.n - close, target - have, PK.min + Math.floor(rnd(c) * (PK.max - PK.min + 1)))
    const ids: number[] = []
    let floaters = 0
    for (let mt = 0; ids.length < want && mt < want * 6; mt++) {
      const ma = rnd(c) * Math.PI * 2, mr = ids.length ? 1 + rnd(c) * PACK.spread : 0
      const mx = x + Math.cos(ma) * mr, mz = z + Math.sin(ma) * mr
      if (!may(mx, mz)) continue
      const kind: HollowKind = floaters < PK.floaters && rnd(c) < FLOATER.share ? 'floater' : 'shambler'
      if (kind === 'floater') floaters++
      ids.push(spawnHollow(c, T, mx, mz, kind).id)
    }
    have += ids.length; close += ids.length
    groupPack(c, ids)
  }
}
function topUp(c: Combat, T: Terrain, kx: number, kz: number, target: number, near: Hollow[], safe?: { x: number; z: number; r: number }, infested?: (x: number, z: number) => boolean) {
  const may = (x: number, z: number) => T.walkable(x, z) && Number.isFinite(T.heightAt(x, z)) && !(safe && Math.hypot(x - safe.x, z - safe.z) < safe.r)
    && !(infested && !infested(x, z))   // cleared ground stays quiet (nodes.ts › ownerOf)
  let have = near.reduce((a, h) => a + (h.root ? 0 : weightOf(h)), 0)   // M120 s2: a pooled pooler counts by its mass
  for (let tries = 0; have < target && tries < 24; tries++) {
    const a = rnd(c) * Math.PI * 2, r = 55 + rnd(c) * 45
    const x = kx + Math.cos(a) * r, z = kz + Math.sin(a) * r
    if (!may(x, z)) continue
    const BR = POOLER.brood   // BETA M358 s4: the s3 big pooler broods are retired with the pooler fuse
    if (target - have >= BR[0] && rnd(c) < POOLER.share) {   // M120 s2: a brood of poolers, loose strays a few m apart
      const n = Math.min(target - have, BR[0] + Math.floor(rnd(c) * (BR[1] - BR[0] + 1)))
      for (let m = 0, mt = 0; m < n && mt < n * 4; mt++) {
        const ma = rnd(c) * Math.PI * 2, mr = m ? 4 + rnd(c) * 6 : 0, bx = x + Math.cos(ma) * mr, bz = z + Math.sin(ma) * mr
        if (!may(bx, bz)) continue
        spawnHollow(c, T, bx, bz, 'pooler'); m++; have++
      }
      continue
    }
    const PK = c.hollows2 ? H2.pack : PACK   // M358 s1: 4-6 to a pack, up to two flits
    const want = Math.min(target - have, PK.min + Math.floor(rnd(c) * (PK.max - PK.min + 1)))
    const ids: number[] = []
    let floaters = 0
    for (let m = 0, mt = 0; ids.length < want && mt < want * 4; mt++, m++) {
      const ma = rnd(c) * Math.PI * 2, mr = ids.length ? 1 + rnd(c) * PACK.spread : 0
      const mx = x + Math.cos(ma) * mr, mz = z + Math.sin(ma) * mr
      if (!may(mx, mz)) continue
      const kind: HollowKind = floaters < PK.floaters && rnd(c) < FLOATER.share ? 'floater' : 'shambler'
      if (kind === 'floater') floaters++
      ids.push(spawnHollow(c, T, mx, mz, kind).id)
    }
    have += ids.length
    groupPack(c, ids)
  }
}

/** M120: move each pack's heading on when its members reach it (or it goes stale); drop the packs with nobody left. */
function stepPacks(c: Combat, T: Terrain, dt: number) {
  if (!c.packs) return
  for (const key in c.packs) {
    const id = Number(key), P = c.packs[id], ms = c.hollows.filter(h => h.pack === id)
    if (!ms.length) { delete c.packs[id]; continue }
    P.t -= dt
    const cx = ms.reduce((a, h) => a + h.x, 0) / ms.length, cz = ms.reduce((a, h) => a + h.z, 0) / ms.length
    if (P.t <= 0 || Math.hypot(P.wx - cx, P.wz - cz) < 1.5) {
      for (let k = 0; k < 6; k++) {
        const wx = cx + (rnd(c) - 0.5) * 2 * PACK.roam, wz = cz + (rnd(c) - 0.5) * 2 * PACK.roam
        if (T.walkable(wx, wz) && (!c.drained || c.drained(wx, wz))) { P.wx = wx; P.wz = wz; break }   // never a heading on cleared ground
      }
      P.t = 5 + rnd(c) * 4
    }
  }
}
/** M120: where a pack member drifts while wandering (its slot round the heading), and how far it is from it. */
function packSlot(c: Combat, h: Hollow): { x: number; z: number; far: number } | null {
  const P = h.pack ? c.packs?.[h.pack] : undefined
  if (!P) return null
  const x = P.wx + (h.px ?? 0), z = P.wz + (h.pz ?? 0)
  return { x, z, far: Math.hypot(x - h.x, z - h.z) }
}

/** BETA M151 (Alex 11-25): `hold` = the single-round guns that keep firing while held (their own
 *  fireCd, as the Backbone does since M148), `shell` = a breacher's pellets + shove. Build-time; only tests and the sim turn it on. */
export const M151: { hold: readonly string[]; shell: boolean } = { hold: ['repeater', 'roar', 'lance', 'charred-rifle', 'twins'], shell: true }   // M152 LIVE (Alex 11-29): the Twins fire held, L R L R
/** guns driven by stepTrigger every frame (hold = keeps firing); the rest fire once a pull (auto guns: every frame held) */
export const heldGun = (g: { id: string; burst?: number; charge?: number }) => (g.burst ?? 1) > 1 || (!g.charge && M151.hold.includes(g.id))
/** M151: a pellet's hit shoves a body along its flight, never into anything solid, over the border, or in a committed lunge; a pooled pooler gives less. */
export const SHOVE_MAX = 1.2
function shoveBody(c: Combat, T: Terrain, h: Hollow, r: Round) {
  if (!r.shove || h.hp <= 0 || h.state === 'lunge') return
  const l = Math.hypot(r.vx, r.vz); if (l < 1e-6) return
  const left = SHOVE_MAX - (c.shoved?.get(h.id) ?? 0), m = Math.min(r.shove / weightOf(h), left); if (m <= 0) return
  const nx = h.x + r.vx / l * m, nz = h.z + r.vz / l * m, sfree = structFree(T, h, h.kind === 'pooler' ? POOLER.radius : SHAMBLER.radius)
  if (!T.walkable(nx, nz) || solidTop(c, nx, nz) !== null || (sfree && !sfree(nx, nz)) || holdsBorder(c, h, nx, nz) || (h.root && T.voidAt?.(nx, nz))) return
  h.x = nx; h.z = nz; (c.shoved ??= new Map()).set(h.id, SHOVE_MAX - left + m)
}

/** M232: the bare fist on a Hollow in reach (shared/boop.ts rules). The fist's damage, a stagger, and a SMALL shove only
 *  when the Hollow was standing still (a moving one just flinches). A guest's punch is feedback + a net hit, the host
 *  decides (same as a round, M28). Returns what it did, or null when nothing was in reach. Call AFTER stepCombat (its
 *  events reset at the step's start); a Hollow taken to 0 here dies on the next step (kill event + drop). */
export function punchHollow(c: Combat, T: Terrain, feet: { x: number; y: number; z: number }, yaw: number): { id: number; outcome: BoopOutcome } | null {
  const cands = c.hollows.filter(h => h.hp > 0 && h.crumble === undefined).map(h => ({ id: String(h.id), x: h.x, z: h.z, y: h.y, h }))
  const t = pickPunchTarget({ x: feet.x, z: feet.z, y: feet.y, yaw }, cands); if (!t) return null
  const h = t.h, outcome = hollowOutcome(h.state)
  h.hitFlash = 0.12
  if (remoteH(c, h)) { (c.netHits ??= []).push({ id: h.id, dmg: FIST_DMG, head: false }); c.events.push({ kind: 'hit', id: h.id, head: false, killed: false }); return { id: h.id, outcome } }
  h.hp -= FIST_DMG
  if (!h.root && h.state !== 'lunge' && h.state !== 'charge' && !(c.hollows2 && h2Flinch(c, h) < 1 && h.state === 'windup')) { h.state = 'stagger'; h.t = (h.kind === 'floater' ? SHAMBLER.stagger : walkerOf(h).stagger) * (c.hollows2 ? h2Flinch(c, h) : 1) }
  if (outcome === 'push') {
    const d = pushDir({ x: feet.x, z: feet.z, yaw }, h), m = PUSH_HOLLOW_M / weightOf(h)
    const nx = h.x + d.x * m, nz = h.z + d.z * m, sfree = structFree(T, h, h.kind === 'pooler' ? POOLER.radius : SHAMBLER.radius)
    if (T.walkable(nx, nz) && solidTop(c, nx, nz) === null && !(sfree && !sfree(nx, nz)) && !holdsBorder(c, h, nx, nz)) { h.x = nx; h.z = nz }
  }
  c.events.push({ kind: 'hit', id: h.id, head: false, killed: false })   // a kill is the next step's (its sweep: event + ONE drop)
  return { id: h.id, outcome }
}

/** Pull the trigger along an aim (unit vector). Returns false when the gun cannot fire. */
/** `ads` = aiming down the sights (Alex 11-18): the tighter cone (gunplay's adsSpread), the same rule the range uses. */
export function fire(c: Combat, eye: { x: number; y: number; z: number }, aim: { x: number; y: number; z: number }, ads = false): boolean {
  const k = c.keeper, w = c.gun
  if (!canFire(w, k.sinceShot, k.ammo, k.reloading)) {
    if (k.ammo <= 0 && k.reloading <= 0) reload(c)
    return false
  }
  // a cone around the aim: pick a random direction inside spreadDeg
  const shell = M151.shell ? w as typeof w & { pellets?: number; shove?: number } : undefined, pellets = shell?.pellets ?? 1
  if (pellets > 1) c.shoved = undefined   // each shell shoves afresh
  for (let pel = 0; pel < pellets; pel++) {
    const cone = (spreadDeg(w, k.bloom, ads) * Math.PI) / 180
    const r = Math.sqrt(rnd(c)) * Math.tan(cone), th = rnd(c) * Math.PI * 2
    // two perpendiculars to aim
    const ux = Math.abs(aim.y) < 0.95 ? 0 : 1, uy = Math.abs(aim.y) < 0.95 ? 1 : 0
    let px = aim.y * 0 - aim.z * uy, py = aim.z * ux - aim.x * 0, pz = aim.x * uy - aim.y * ux
    const pl = Math.hypot(px, py, pz) || 1; px /= pl; py /= pl; pz /= pl
    const qx = aim.y * pz - aim.z * py, qy = aim.z * px - aim.x * pz, qz = aim.x * py - aim.y * px
    let dx = aim.x + (px * Math.cos(th) + qx * Math.sin(th)) * r
    let dy = aim.y + (py * Math.cos(th) + qy * Math.sin(th)) * r
    let dz = aim.z + (pz * Math.cos(th) + qz * Math.sin(th)) * r
    const dl = Math.hypot(dx, dy, dz); dx /= dl; dy /= dl; dz /= dl
    const x0 = eye.x + dx * 0.4, y0 = eye.y - 0.08 + dy * 0.4, z0 = eye.z + dz * 0.4
    c.rounds.push({ x: x0, y: y0, z: z0, vx: dx * w.projSpeed, vy: dy * w.projSpeed, vz: dz * w.projSpeed, life: w.projLife, dmg: w.damage, crit: w.crit, ...(pellets > 1 ? { shove: shell!.shove } : {}), from: { x: x0, y: y0, z: z0 }, gun: w.id })
  }
  const hand = (w as { pair?: boolean }).pair ? pairHand(w.clip - k.ammo) : undefined   // M245 s2: a pair alternates hands (R reads it)
  k.ammo--; k.sinceShot = 0; k.bloom = bloomAfterShot(w, k.bloom)
  c.events.push(hand ? { kind: 'fired', hand } : { kind: 'fired' })
  if (k.ammo <= 0) reload(c)
  return true
}

/** M148: a BURST gun's trigger for one frame (call it every frame, before stepCombat). Holding fires burst after burst, the gun's
 *  fireCd from a burst's last round to the next one's first; a burst in flight finishes trigger or not; a tap = one burst. Frame
 *  overshoot is carried, so the rhythm is the same at 20 fps and at 60. Returns the rounds that left. */
export function stepTrigger(c: Combat, eye: { x: number; y: number; z: number }, aim: { x: number; y: number; z: number }, ads: boolean, down: boolean, dt: number): number {
  const k = c.keeper, w = c.gun as typeof c.gun & { burst?: number; burstGap?: number }, gap = w.burstGap ?? 0
  const pressed = down && !k.wasDown; k.wasDown = down
  let n = 0
  const out = (over: number) => { k.sinceShot = 99; if (!fire(c, eye, aim, ads)) return false; k.sinceShot = over; n++; return true }
  if ((k.burstLeft ?? 0) > 0) {
    k.burstT = (k.burstT ?? 0) - dt
    while (k.burstLeft! > 0 && k.burstT! <= 1e-6 && k.ammo > 0 && k.reloading <= 0) { if (!out(Math.max(0, -k.burstT!))) break; k.burstLeft!--; k.burstT! += gap }
    if (k.ammo <= 0 || k.reloading > 0) k.burstLeft = 0
    return n
  }
  if (!down || k.reloading > 0) return 0
  if (k.ammo <= 0) { if (pressed) reload(c); return 0 }   // dry: a fresh pull asks for the reload, a held trigger does not nag
  const late = k.sinceShot - w.fireCd
  if (late < -1e-6) return 0
  const over = late < dt ? Math.max(0, late) : 0
  if (out(over)) { k.burstLeft = k.ammo > 0 ? (w.burst ?? 1) - 1 : 0; k.burstT = gap - over }
  return n
}
/** the burst in flight is dropped (gun put away, swapped, a panel open, the keeper down) */
export function dropBurst(c: Combat) { c.keeper.burstLeft = 0; c.keeper.wasDown = false }

/** M176: would an E press start a reload right now? A full clip, one already running or too little mana = no, and E interacts. */
export function canReload(c: Combat): boolean {
  const k = c.keeper
  return k.hp > 0 && k.reloading <= 0 && k.ammo < c.gun.clip && (!c.mana || c.mana.cur >= ((c.gun as { reloadPay?: number }).reloadPay ?? ECON.reloadMana))
}
/** M176: the gun in hand changes. Each gun keeps its OWN clip: the one put away goes to the rack as it is (a reload already paid for
 *  finishes there), the one drawn comes out as it went in; a gun never drawn this life is full. */
export function swapGun(c: Combat, g: Combat['gun']) {
  const k = c.keeper
  if (c.gun.id === g.id) { c.gun = g; return }
  const rack = (c.rack ??= {}), r = rack[g.id]
  rack[c.gun.id] = { gun: c.gun, ammo: k.ammo, reloading: k.reloading, away: c.away ?? 0 }
  delete rack[g.id]
  c.gun = g; c.away = 0
  k.ammo = r ? Math.min(r.ammo, g.clip) : g.clip; k.reloading = r?.reloading ?? 0; k.bloom = 0
}
/** M176: the guns NOT in hand. Out of hand for ECON.awayReload seconds, a carried gun (`carried`: the loadout's) reloads itself for
 *  exactly a hand reload's mana, paid once; short = it waits. Runs in every zone. `drawn` = the current gun is in hand: its own
 *  running reload is stepCombat's, so pass `tick` where that does not run (outside the Wilds). */
export function stepAway(c: Combat, dt: number, drawn: boolean, carried: readonly string[], tick = false) {
  const k = c.keeper
  if (tick) stepReload(k, c.gun.clip, dt)
  c.away = drawn ? 0 : (c.away ?? 0) + dt
  if (k.hp <= 0) return
  const own = (r: { ammo: number; reloading: number }, away: number, g: Combat['gun']) => {
    if (r.reloading <= 0 && r.ammo < g.clip && away >= ECON.awayReload && carried.includes(g.id) && payReload(c.mana, (g as { reloadPay?: number }).reloadPay)) r.ammo = g.clip
  }
  own(k, c.away, c.gun)   // drawn: away is 0
  for (const r of Object.values(c.rack ?? {})) { stepReload(r, r.gun.clip, dt); r.away += dt; own(r, r.away, r.gun) }
}
function stepReload(r: { ammo: number; reloading: number }, clip: number, dt: number) {
  if (r.reloading > 0) { r.reloading -= dt; if (r.reloading <= 0) { r.reloading = 0; r.ammo = clip } }
}

export function reload(c: Combat) {
  const k = c.keeper
  if (k.reloading > 0 || k.ammo >= c.gun.clip) return
  if (!payReload(c.mana, (c.gun as { reloadPay?: number }).reloadPay)) { c.events.push({ kind: 'reload-dry' }); return }   // M78: a reload spends mana; short = no reload
  k.reloading = c.gun.reloadTime
}

/** Does the ground rise above the segment a→b anywhere along it? Marched at RAY_STEP (BETA M16: the Wilds have hills now, and
 *  a round or a spit stepped ~10-30 m in one slow frame used to test only its END point, so it passed clean through a crest).
 *  The end point is tested too; the start is where the shot was last frame, already above ground. */
export const RAY_STEP = 4
export function throughGround(T: Terrain, ax: number, ay: number, az: number, bx: number, by: number, bz: number): boolean {
  return groundEntry(T, ax, ay, az, bx, by, bz) !== null
}
/** M175: WHERE along a→b (0..1) the segment first goes under the ground, or null when it stays above. The first sample under
 *  is found on throughGround's RAY_STEP march, then bisected against the sample before it (to ~1/256 of a march step), so a
 *  round can be tested against what stands in front of that point before the ground stops it. */
export function groundEntry(T: Terrain, ax: number, ay: number, az: number, bx: number, by: number, bz: number): number | null {
  const L = Math.hypot(bx - ax, bz - az), n = Math.max(1, Math.ceil(L / RAY_STEP)), H = T.rayGround ?? T.heightAt
  const under = (t: number) => ay + (by - ay) * t < H(ax + (bx - ax) * t, az + (bz - az) * t)
  const solid = T.raySolid ? T.raySolid(ax, ay, az, bx, by, bz) : null   // M360 s3: a tower's floor / wall in the way
  for (let k = 1; k <= n; k++) {
    if (solid !== null && solid <= (k - 1) / n) return solid
    if (!under(k / n)) continue
    let lo = (k - 1) / n, hi = k / n
    for (let i = 0; i < 8; i++) { const m = (lo + hi) / 2; if (under(m)) hi = m; else lo = m }
    return solid !== null ? Math.min(solid, lo) : lo
  }
  return solid
}

/** Closest approach of segment a→b to point p, squared. */
function segDist2(ax: number, ay: number, az: number, bx: number, by: number, bz: number, px: number, py: number, pz: number) {
  const dx = bx - ax, dy = by - ay, dz = bz - az, L = dx * dx + dy * dy + dz * dz
  const t = L > 0 ? Math.max(0, Math.min(1, ((px - ax) * dx + (py - ay) * dy + (pz - az) * dz) / L)) : 0
  const ex = ax + dx * t - px, ey = ay + dy * t - py, ez = az + dz * t - pz
  return ex * ex + ey * ey + ez * ez
}

/** One step. `feet` is the keeper's feet position. */
export function stepCombat(c: Combat, T: Terrain, feet: { x: number; y: number; z: number }, dt: number) {
  c.events = []
  c.clock = (c.clock ?? 0) + dt
  const k = c.keeper
  if (c.hides?.length && c.hides.some(zn => zn.until <= (c.clock ?? 0))) c.hides = c.hides.filter(zn => zn.until > (c.clock ?? 0))   // M406 s3
  k.at = { x: feet.x, z: feet.z }   // M59: the skin under the keeper is read from here (hurtKeeper)
  k.sinceShot += dt; k.sinceHurt += dt
  k.bloom = bloomAfterRest(c.gun, k.bloom, dt)
  stepReload(k, c.gun.clip, dt)
  if (k.sinceHurt > REGEN_DELAY && k.hp > 0 && !c.noRegen) k.hp = Math.min(k.maxHp, k.hp + REGEN_RATE * dt)
  // BETA M358 s4: where each crawler's final form stood (its drop clock runs only while it moves)
  const before = new Map<number, { x: number; z: number }>()
  if (c.hollows2) for (const h of c.hollows) if (h.form === 'warden' && h.shed) before.set(h.id, { x: h.x, z: h.z })

  // rounds
  for (const r of c.rounds) {
    const ox = r.x, oy = r.y, oz = r.z
    r.x += r.vx * dt; r.y += r.vy * dt; r.z += r.vz * dt; r.life -= dt
    // M175: the ground CLIPS the step like a wall, it does not void it: a body in front of where the round goes under is still
    // hit (a low pooler at 20 fps, where one 4.5 m step ended underground past it, was unhittable), one behind it never
    const dug = groundEntry(T, ox, oy, oz, r.x, r.y, r.z)
    if (dug !== null) { r.x = ox + (r.x - ox) * dug; r.y = oy + (r.y - oy) * dug; r.z = oz + (r.z - oz) * dug }
    // M117 s3: a wall stops it. Clip the step at the wall first, so a body in front of the wall is still hit, one behind it never
    const wall = T.structures ? segmentHit(T.structures, ox, oy, oz, r.x, r.y, r.z) : null
    if (wall) { r.x = wall.x; r.y = wall.y; r.z = wall.z }
    // M175/M177: the near-cull reads the whole step (its middle, widened by half its length), not its end: a fast round's
    // step is 5-15 m, and a body near the step's START was skipped
    const mx = (ox + r.x) / 2, mz = (oz + r.z) / 2, half = Math.hypot(r.x - ox, r.z - oz) / 2
    let onChamp = false   // M348 s6: every champion on the page (flag off: c.champ alone, as before)
    for (const ch of c.champs?.length ? [c.champ, ...c.champs] : [c.champ]) {
      if (ch && Math.hypot(ch.x - mx, ch.z - mz) < 4 + half) {
        const D = champHitDims(c, ch)   // M357 model s2: torn free, its loose stoop   // M357 s1: ?champ2=1 = the 2.75x body (s2: or a reworked one a runner sent this page)
        const fx = Math.sin(ch.yaw), fz = Math.cos(ch.yaw)   // M357 model s2: the mantle's head and chest hang FORWARD of its feet
        const head = segDist2(ox, oy, oz, r.x, r.y, r.z, ch.x + fx * D.headZ, ch.y + D.headY, ch.z + fz * D.headZ) < D.headR * D.headR
        if (head || segDist2(ox, oy, oz, r.x, r.y, r.z, ch.x + fx * D.bodyZ, ch.y + D.bodyY, ch.z + fz * D.bodyZ) < D.bodyR * D.bodyR * 1.6) {
          r.life = 0; hitChampion(c, T, ch, head, r.dmg, r.crit); onChamp = true; break
        }
      }
    }
    if (onChamp) continue
    if (c.pvp?.round(ox, oy, oz, r.x, r.y, r.z, r.dmg * ((k.ampUntil ?? 0) > (c.clock ?? 0) ? AMP_MULT : 1), r.crit, r.gun ?? c.gun.id)) { r.life = 0; continue }   // BETA M493 s5: a body in the Crucible
    let best: { h: Hollow; head: boolean } | null = null
    for (const h of c.hollows) {
      if (h.hp <= 0 || h.crumble !== undefined || Math.hypot(h.x - mx, h.z - mz) > 6 + half) continue
      if (h.kind === 'floater') {
        if (flitHit(h, ox, oy, oz, r.x, r.y, r.z)) {   // M120 s3c: core, wings, tail, legs (Alex 11-24)
          best = { h, head: false }; break }
        continue
      }
      if (h.kind === 'pooler' && !h.form) {   // M120 s2: low and plated, no head to aim for; the body grows with its mass
        const sc = poolerScale(h.mass), br = POOLER.bodyR * poolerGrowth(h.mass)   // M122: aimed at the drawn body's middle; the sphere keeps M120's size
        if (segDist2(ox, oy, oz, r.x, r.y, r.z, h.x, h.y + POOLER.bodyY * sc, h.z) < br * br * 1.3) { best = { h, head: false }; break }
        continue
      }
      const fs = h.form ? formScale(h) : h.root ? ROOT.scale : 1   // BETA M358 s3: a formed body is hit where its (scaled) walker body is drawn
      if (segDist2(ox, oy, oz, r.x, r.y, r.z, h.x, h.y + HEAD_Y * fs, h.z) < HEAD_R * HEAD_R * fs * fs) { best = { h, head: true }; break }
      if (segDist2(ox, oy, oz, r.x, r.y, r.z, h.x, h.y + BODY_Y * fs, h.z) < BODY_R * BODY_R * BODY_FIT * fs * fs || segDist2(ox, oy, oz, r.x, r.y, r.z, h.x, h.y + LEG_Y * fs, h.z) < LEG_R * LEG_R * fs * fs) best = { h, head: false }
    }
    if (best && remoteH(c, best.h)) {   // M28: a non-host's round: feedback now, the host decides the damage (slice 3)
      const h = best.h, dmg = (best.head ? r.crit : r.dmg) * ((k.ampUntil ?? 0) > (c.clock ?? 0) ? AMP_MULT : 1)
      h.hitFlash = 0.12; r.life = 0
      ;(c.netHits ??= []).push({ id: h.id, dmg, head: best.head })
      c.events.push({ kind: 'hit', id: h.id, head: best.head, killed: false })
      continue
    }
    if (best) {
      const h = best.h
      const mult = (fxOn(h, 'vulnerable') ? FX.vulnerableMult : 1) * ((k.ampUntil ?? 0) > (c.clock ?? 0) ? AMP_MULT : 1)
      h.hp -= (best.head ? r.crit : r.dmg) * mult; h.hitFlash = 0.12; r.life = 0
      if (!h.root && h.state !== 'lunge' && h.state !== 'charge' && !(c.hollows2 && h2Flinch(c, h) < 1 && h.state === 'windup')) { h.state = 'stagger'; h.t = (h.kind === 'floater' ? SHAMBLER.stagger : walkerOf(h).stagger) * (c.hollows2 ? h2Flinch(c, h) : 1) }
      shoveBody(c, T, h, r)
      const killed = h.hp <= 0
      c.events.push({ kind: 'hit', id: h.id, head: best.head, killed })
      if (killed) dropGrey(c, T, h, dropOf(c, h))
    }
    if (wall && r.life > 0) { r.life = 0; impact(c, wall, 'round') }
    else if (dug !== null) r.life = 0   // M175: into the ground, after the bodies in front of it had their chance
  }
  c.rounds = c.rounds.filter(r => r.life > 0)
  // a Hollow taken to 0 OUTSIDE this step (a cast lands between steps) dies like any other: event + drop. A round's kill
  // above already pushed both (11-19, sprites' prod find: it was swept here silently, no kill event, no grey matter).
  for (const h of c.hollows) if (h.hp <= 0 && !(c.bubbles && h.by !== undefined) && !c.events.some(e => e.kind === 'hit' && e.id === h.id && e.killed)) {
    c.events.push({ kind: 'hit', id: h.id, head: false, killed: true })
    dropGrey(c, T, h, dropOf(c, h))
  }
  c.hollows = c.hollows.filter(h => h.hp > 0)

  // hollows
  if (c.hollows2) h2Track(c, feet, dt)   // M358 s1: the keeper's velocity (a flit leads it)
  if (c.bubbles || !c.remote) stepPacks(c, T, dt)
  if (c.roots && (c.bubbles || !c.remote)) stepHordes(c, T, feet, dt)   // BETA M131 s1: the ring's hordes (spawn by the keeper, drift, raid)
  // M120: a pack with one member on the keeper (chasing, winding up, spitting) has ALL its members on them
  const roused = new Set<number>()
  for (const h of c.hollows) if (h.pack && h.state !== 'wander') roused.add(h.pack)
  for (const h of c.hollows) {
    h.hitFlash = Math.max(0, h.hitFlash - dt); h.t -= dt
    const rem = remoteH(c, h)
    if (h.crumble !== undefined && !rem) continue   // M252: crumbling with its champion's ground (stepCrumbles)
    if (rem) { easeRemote(h, dt); h.y = T.heightAt(h.x, h.z) + (h.kind === 'floater' ? FLOATER.hover : 0) - h2EaseSink(h, dt); continue }   // M28: the host's word
    if (h.hold) { h.hold = Math.max(0, h.hold - dt); continue }   // M291: hit-stop (a 30-60 ms hold; the keeper is never held)
    if (c.hollows2 && !h.root && h2Rise(c, h, feet.x, feet.z, Math.hypot(feet.x - h.x, feet.z - h.z), T.heightAt, (x, z) => T.walkable(x, z) && Number.isFinite(T.heightAt(x, z)) && solidTop(c, x, z) === null && !holdsBorder(c, h, x, z), dt, () => rnd(c))) continue   // M358 s1: sinking / rising
    if (h.fx) {
      for (const key in h.fx) { const kk = key as HollowFx; h.fx[kk] = Math.max(0, (h.fx[kk] ?? 0) - dt) }
      if (fxOn(h, 'burning')) h.hp -= FX.burnDps * dt
    }
    const held = fxOn(h, 'rooted') || fxOn(h, 'staggered'), blind = fxOn(h, 'blinded'), unarmed = fxOn(h, 'disarmed')
    // a veil's decoy stands in for the keeper: foes close on it, face it and spit at it (the real keeper is still hit by what reaches them)
    const decoyed = !!c.decoy && c.decoy.until > (c.clock ?? 0)
    let tgt: { x: number; y: number; z: number } = decoyed ? c.decoy! : feet
    // M406 s3: a keeper inside a hiding cloud this Hollow is not in is no target for it (the decoy, when up, still is)
    let ty = feet.y, alive = k.hp > 0 && (decoyed || !hiddenFrom(c.hides, c.clock ?? 0, feet, h))
    // #1651: in a party the host's Hollows hunt the NEAREST keeper (a downed one goes home and leaves `others`)
    if (c.others?.length) {
      let best = alive ? Math.hypot(tgt.x - h.x, tgt.z - h.z) : Infinity
      for (const o of c.others) { if (hiddenFrom(c.hides, c.clock ?? 0, o, h)) continue; const od = Math.hypot(o.x - h.x, o.z - h.z); if (od < best) { best = od; tgt = o; ty = o.y; alive = true } }
    }
    const lost = !alive && k.hp > 0   // M406 s3: everyone it could hunt is hidden from it
    if (h.root) { if (!held) stepRootwalker(c, T, h, feet, tgt, alive, fxOn(h, 'slowed') ? dt * FX.slowMult : dt); continue }   // BETA M131 s1: its own mind (rootwalkers.ts)
    const dx = tgt.x - h.x, dz = tgt.z - h.z, d = Math.hypot(dx, dz)
    if (h.kind === 'floater') {
      // a held, blinded or disarmed floater hangs where it is and spits nothing; a slowed one does all of it at half pace
      if (!(held || blind || unarmed)) stepFloater(c, T, h, { x: tgt.x, y: ty, z: tgt.z }, d, dx, dz, fxOn(h, 'slowed') ? dt * FX.slowMult : dt, alive, !!h.pack && roused.has(h.pack))
      continue
    }
    // blinded: it has lost you, and blunders about; disarmed: it will not wind up to lunge
    if ((blind || lost) && (h.state === 'chase' || h.state === 'windup')) { h.state = 'wander'; h.t = 0 }   // M406 s3: hidden = lost, like blind
    if (unarmed && h.state === 'windup') { h.state = 'chase' }
    let speed = 0, mx = 0, mz = 0
    const W = c.hollows2 ? h2Walker(walkerOf(h), h.kind === 'pooler' ? Math.max(1, h.mass ?? 1) : 0, walks(h) && h2Stray(c, h), h2Bit(c, h)) : walkerOf(h)   // M358 s1: longer reach, longer tell
    switch (h.state) {
      case 'wander': {
        if (alive && !blind && (d < W.notice || (h.pack && roused.has(h.pack) && d < W.forget) || (c.hollows2 && h2Brood(c, h, d, W.forget, true)))) { h.state = 'chase'; break }   // M358 s2: a brood wakes together
        // M120 s2: a pooler on drained ground drifts toward the nearest of its kind (to pool with it)
        if (h2Roams(c, h)) {   // BETA M358 s3/s4: an unaware crawler (a bit or a stalker) wanders aimlessly round its kind (it never seeks one out)
          if (h.t <= 0 || Math.hypot(h.wx - h.x, h.wz - h.z) < 0.5) h2Roam(c, h, () => rnd(c))
          mx = h.wx - h.x; mz = h.wz - h.z; speed = W.wanderSpeed; break
        }
        if (h.kind === 'pooler' && c.drained?.(h.x, h.z)) {
          let o: Hollow | null = null, od = POOLER.seekR
          for (const q of c.hollows) if (q !== h && q.kind === 'pooler' && q.hp > 0) { const qd = Math.hypot(q.x - h.x, q.z - h.z); if (qd < od) { od = qd; o = q } }
          if (o) { mx = o.x - h.x; mz = o.z - h.z; speed = W.wanderSpeed * 1.4; break }
        }
        const slot = packSlot(c, h)
        if (slot) {   // M120: drift with the pack, in a loose slot round its heading; a straggler catches up
          if (slot.far < 0.6) break
          mx = slot.x - h.x; mz = slot.z - h.z; speed = W.wanderSpeed * (slot.far > 3 ? PACK.catchUp : 1)
          break
        }
        if (h.t <= 0 || Math.hypot(h.wx - h.x, h.wz - h.z) < 1) {
          h.wx = h.x + (rnd(c) - 0.5) * 16; h.wz = h.z + (rnd(c) - 0.5) * 16; h.t = 3 + rnd(c) * 4
        }
        mx = h.wx - h.x; mz = h.wz - h.z; speed = W.wanderSpeed
        break
      }
      case 'chase':
        if (d > W.forget || !alive) { h.state = 'wander'; h.t = 0; break }
        if (d < W.lungeRange && !unarmed && (!c.hollows2 || h2MayWind(c, h))) { h.state = 'windup'; h.t = W.windup; h.lx = dx / d; h.lz = dz / d; break }
        mx = dx; mz = dz; speed = W.chaseSpeed * (0.8 + 0.35 * Math.sin(h.id * 1.7 + h.x * 0.3))   // the stagger
        {   // M127 s1b: drawn off: at the lure, stopping short of it
          const lure = c.lures?.get(h.id)
          if (lure) {
            mx = lure.x - h.x; mz = lure.z - h.z; h.yaw = Math.atan2(mx, mz)
            if (Math.hypot(mx, mz) <= LURE_STOP) speed = 0
            break
          }
        }
        // M120: a pack comes in as a loose ARC, not single file: each member leans to its own side until it is close
        if (h.pack && d > 5) { const side = Math.sign(h.px ?? 0) * Math.min(1, Math.hypot(h.px ?? 0, h.pz ?? 0) / PACK.spread) * Math.min(0.6, (d - 5) / 10); mx += -dz * side; mz += dx * side }
        if (c.hollows2) ({ mx, mz, speed } = h2Chase(c, h, tgt.x, tgt.z, d, speed))   // M358 s1: the flank + the surge
        break
      case 'windup':
        if (c.hollows2 && d > 0.01) { h.lx = dx / d; h.lz = dz / d }   // M358 s1: it tracks you through the tell; it commits as it springs
        if (c.hollows2) { const cr = h2Creep(c, h, W.chaseSpeed); if (cr) { mx = h.lx; mz = h.lz; speed = cr } }   // M358 s2: a stray leans in through its tell
        h.yaw = Math.atan2(h.lx, h.lz)
        if (h.t <= 0) { h.state = 'lunge'; h.t = W.lungeTime; h.hitThisLunge = false }
        break
      case 'lunge':
        mx = h.lx; mz = h.lz; speed = W.lungeSpeed
        if (!h.hitThisLunge && !unarmed && Math.hypot(feet.x - h.x, feet.z - h.z) < W.hitReach * (k.hit ?? 1) && Math.abs(feet.y - h.y) < 1.6 && k.hp > 0 && sees(T, h.x, h.y + BODY_Y, h.z, feet.x, feet.y + 0.9, feet.z)) {
          h.hitThisLunge = true
          hurtKeeper(c, W.damage)
          if (c.hollows2) c.kick = addKick(c.kick, kickFrom(h.x, h.z, feet.x, feet.z, mobKnock(h.kind, h.mass), h.lx, h.lz))   // M357 s3: a blow shoves
        }
        if (!h.hitThisLunge && !unarmed && c.others) for (const o of c.others) if (Math.hypot(o.x - h.x, o.z - h.z) < W.hitReach && Math.abs(o.y - h.y) < 1.6) {
          h.hitThisLunge = true; c.events.push({ kind: 'hurt-other', id: o.id, dmg: W.damage, ...(c.hollows2 ? { k: kickFrom(h.x, h.z, o.x, o.z, mobKnock(h.kind, h.mass), h.lx, h.lz) } : {}) }); break   // #1651: their frame applies on their side
        }
        if (h.t <= 0) { h.state = 'recover'; h.t = W.recover }
        break
      case 'recover': case 'stagger':
        if (h.t <= 0) h.state = d < W.notice || (c.hollows2 && alive && h2Brood(c, h, d, W.forget, false)) ? 'chase' : 'wander'   // M358 s2: a brood does not lose you
        break
    }
    if (held) speed = 0
    else if (fxOn(h, 'slowed')) speed *= FX.slowMult
    if (speed > 0) {
      // M117 s3: round a structure, not through it (a lunge is committed: it stops at the wall instead)
      const sfree = structFree(T, h, W.radius)
      if (sfree && h.state !== 'lunge') { const v = steer(sfree, h.x, h.z, mx, mz, STEER_LOOK, (h.sm ??= {}), dt); if (v) { mx = v.x; mz = v.z } }
      const l = Math.hypot(mx, mz) || 1
      const nx = h.x + (mx / l) * speed * dt, nz = h.z + (mz / l) * speed * dt
      // a raised piece is a wall: a Hollow already standing in one (it rose on them) may walk out, never in
      const out = solidTop(c, h.x, h.z) !== null, free = (x: number, z: number) => T.walkable(x, z) && (out || solidTop(c, x, z) === null) && (!sfree || sfree(x, z)) && !holdsBorder(c, h, x, z)
      if (free(nx, nz)) { h.x = nx; h.z = nz }
      else if (free(nx, h.z)) h.x = nx
      else if (free(h.x, nz)) h.z = nz
      else if (h.state === 'wander') h.t = 0
      if (h.state !== 'lunge') h.yaw = Math.atan2(mx, mz)
    }
    h.y = T.heightAt(h.x, h.z)
  }
  // a burn can finish one off between rounds: it drops like any other
  for (const h of c.hollows) if (h.hp <= 0) {
    c.events.push({ kind: 'hit', id: h.id, head: false, killed: true })
    dropGrey(c, T, h, dropOf(c, h))
  }
  c.hollows = c.hollows.filter(h => h.hp > 0)
  stepCrumbles(c, T, dt)   // M252: the fallen champions' ground, and the Hollows crumbling with it
  // M120 s2: poolers that touch on drained ground POOL into one (mass, hp, strength add); the bigger keeps its id
  if (c.bubbles || !c.remote) { mergePoolers(c, T); fuseCrawlers(c, T, before, dt) }   // BETA M358 s4: crawlers that bump fuse
  for (const h of c.hollows) if (h.lurch) h.lurch = Math.max(0, h.lurch - dt)   // BETA M358 s3: the fuse's lurch runs down
  // keep a crowd from stacking into one body
  for (let a = 0; a < c.hollows.length; a++) for (let b = a + 1; b < c.hollows.length; b++) {
    const A = c.hollows[a], B = c.hollows[b], dx = B.x - A.x, dz = B.z - A.z, d = Math.hypot(dx, dz), min = bodyR(A) + bodyR(B)
    if (d > 0.001 && d < min) {
      const p = (min - d) / 2 / d, ax = A.x - dx * p, az = A.z - dz * p, bx = B.x + dx * p, bz = B.z + dz * p
      // a crowd held at the border is not shoved over it (M131 s2c: nor a Rootwalker over the void)
      if (!holdsBorder(c, A, ax, az) && !(A.root && T.voidAt?.(ax, az))) { A.x = ax; A.z = az }
      if (!holdsBorder(c, B, bx, bz) && !(B.root && T.voidAt?.(bx, bz))) { B.x = bx; B.z = bz }
    }
  }

  for (const h of c.hollows) if (h.kind === 'floater') stepFlit(h, dt, c.clock ?? 0, FLOATER.charge)

  const more = c.champs?.length ? c.champs.slice() : undefined   // M348 s6: the others (bubbles only), each its own step even when
  stepChampion(c, T, feet, dt)                                     // c.champ left this frame and one of them moved up into it
  if (more) for (const ch of more) if (ch === c.champ || c.champs?.includes(ch)) stepChampion(c, T, feet, dt, ch)

  // spits
  for (const p of c.spits) {
    const px0 = p.x, py0 = p.y, pz0 = p.z
    p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt; p.vy -= (p.lob ? p.lob.g : 2.5) * dt; p.life -= dt
    if (throughGround(T, px0, py0, pz0, p.x, p.y, p.z)) { p.life = 0; if (p.splash) splash(c, T, p, { x: p.x, y: T.heightAt(p.x, p.z), z: p.z }, feet); continue }
    const wall = T.structures ? segmentHit(T.structures, px0, py0, pz0, p.x, p.y, p.z) : null
    if (wall) { p.life = 0; impact(c, wall, 'spit'); if (p.splash) splash(c, T, p, wall, feet); continue }   // M117 s3: it splashes on the wall; the keeper behind is untouched
    const top = solidTop(c, p.x, p.z)
    if (top !== null && p.y < top) { p.life = 0; continue }   // stopped by a raised piece
    const bx = p.x - feet.x, bz = p.z - feet.z, by = p.y - (feet.y + 0.9)
    if (!p.ghost && !p.lob && k.hp > 0 && bx * bx + bz * bz < (FLOATER.spitR + 0.35 * (k.hit ?? 1)) ** 2 && Math.abs(by) < 1.0) {
      p.life = 0; hurtKeeper(c, p.dmg ?? FLOATER.damage)
    }
    if (p.life > 0 && c.others && !p.lob) for (const o of c.others) {   // #1651: a spit can reach a party mate
      const ox = p.x - o.x, oz = p.z - o.z, oy = p.y - (o.y + 0.9)
      if (ox * ox + oz * oz < (FLOATER.spitR + 0.35) ** 2 && Math.abs(oy) < 1.0) { p.life = 0; c.events.push({ kind: 'hurt-other', id: o.id, dmg: p.dmg ?? FLOATER.damage }); break }
    }
  }
  c.spits = c.spits.filter(p => p.life > 0)

  // drops: drift to the keeper inside the magnet, collect inside the pickup radius
  for (const p of c.drops) {
    p.age += dt
    const dx = feet.x - p.x, dz = feet.z - p.z, d = Math.hypot(dx, dz)
    if (d < MAGNET_R && p.age > 0.4) { const s = Math.min(d, (8 + (MAGNET_R - d) * 3) * dt); p.x += (dx / d) * s; p.z += (dz / d) * s; p.y = T.heightAt(p.x, p.z) }
    if (d < PICKUP_R && p.age > 0.4 && k.hp > 0) { c.events.push({ kind: 'pickup', amount: p.amount }); p.amount = 0 }
  }
  c.drops = c.drops.filter(p => p.amount > 0 && p.age < 300)
}

/** M127 s1b: how far short of a lure a Hollow stops (m) */
export const LURE_STOP = 2.4
/** M117 s3: how far ahead a Hollow looks for a wall (m) */
export const STEER_LOOK = 1.2
/** Where a body of radius r may stand, structures-wise, at the ground under it. One already standing in a structure (spawned
 *  into it, or a building went up round it) is let walk out: null = no structure rule here. */
export function structFree(T: Terrain, h: { x: number; z: number }, r: number, tall: number = SHAMBLER.height): ((x: number, z: number) => boolean) | null {
  const q = T.structures
  if (!q) return null
  const at = (x: number, z: number) => bodyBlocked(q, x, T.heightAt(x, z), z, r, tall)
  if (at(h.x, h.z)) return null
  return (x, z) => !at(x, z)
}
/** No structure between a and b (no structures = it always sees). */
export const sees = (T: Terrain, ax: number, ay: number, az: number, bx: number, by: number, bz: number) => !T.structures || lineOfSight(T.structures, ax, ay, az, bx, by, bz)
/** M120: a floater's shot lands at `at` and splashes: a keeper (or party mate) inside FLOATER.splashR that the landing
 *  can SEE takes `p.splash` (a wall keeps the splash on its own side: the point is read a hand back along the flight). */
function splash(c: Combat, T: Terrain, p: Spit, at: { x: number; y: number; z: number }, feet: { x: number; y: number; z: number }) {
  const v = Math.hypot(p.vx, p.vy, p.vz) || 1, bx = at.x - (p.vx / v) * 0.15, by = at.y - (p.vy / v) * 0.15 + 0.05, bz = at.z - (p.vz / v) * 0.15
  const reach = (o: { x: number; y: number; z: number }, r: number) => Math.hypot(o.x - at.x, o.z - at.z) < r && Math.abs(o.y - at.y) < 1.8 && sees(T, bx, by, bz, o.x, o.y + 0.9, o.z)
  let hurt = false
  const R = p.lob ? p.lob.splashR : FLOATER.splashR   // M357 s3: a champion's glob splashes wider; a guest's copy (ghost) only shows
  if (!p.ghost && c.keeper.hp > 0 && reach(feet, R * (c.keeper.hit ?? 1))) { hurtKeeper(c, p.splash ?? 0); hurt = true }
  if (c.others && !p.ghost) for (const o of c.others) if (reach(o, R)) c.events.push({ kind: 'hurt-other', id: o.id, dmg: p.splash ?? 0 })
  c.splashes = (c.splashes ?? 0) + 1
  c.events.push({ kind: 'splash', x: at.x, y: at.y, z: at.z, hurt })
}
function impact(c: Combat, at: { x: number; y: number; z: number }, by: 'round' | 'spit') {
  c.wallHits = (c.wallHits ?? 0) + 1
  c.events.push({ kind: 'impact', x: at.x, y: at.y, z: at.z, by })
}

function stepFloater(c: Combat, T: Terrain, h: Hollow, feet: { x: number; y: number; z: number }, d: number, dx: number, dz: number, dt: number, alive = c.keeper.hp > 0, roused = false) {
  let mx = 0, mz = 0, speed = 0
  switch (h.state) {
    case 'wander': {
      if ((d < FLOATER.notice || (roused && d < FLOATER.forget)) && alive) { h.state = 'chase'; h.t = 0.3 + rnd(c) * 0.5; h.zips = undefined; h.zx = undefined; break }
      const slot = packSlot(c, h)
      if (slot) { if (slot.far > 0.6) { mx = slot.x - h.x; mz = slot.z - h.z; speed = SHAMBLER.wanderSpeed * (slot.far > 3 ? PACK.catchUp : 1) } break }   // M120: with its pack
      if (h.t <= 0) { h.wx = h.x + (rnd(c) - 0.5) * 20; h.wz = h.z + (rnd(c) - 0.5) * 20; h.t = 4 + rnd(c) * 4 }
      mx = h.wx - h.x; mz = h.wz - h.z; speed = FLOATER.speed * 0.4
      break
    }
    case 'chase': {   // M120: ZIP 2-3 spots round the keeper (inside the keepNear..keepFar band), then hold and burst
      if (d > FLOATER.forget || !alive) { h.state = 'wander'; h.t = 0; break }
      h.yaw = Math.atan2(dx, dz)
      // M117 s3: a wall between: no spit wasted on it; it comes round (and in) until it sees the keeper again
      const see = sees(T, h.x, h.y, h.z, feet.x, feet.y + 0.9, feet.z)
      if (!see) { mx = dx; mz = dz; speed = FLOATER.speed; h.zx = undefined; break }
      h.zips ??= (c.hollows2 ? h2Zips(c, h) : null) ?? FLOATER.zipsMin + Math.floor(rnd(c) * (FLOATER.zipsMax - FLOATER.zipsMin + 1))
      if (h.zx === undefined || h.zz === undefined) {
        if (h.t > 0) break   // the beat between zips: it hangs there
        if (h.zips <= 0 && d < FLOATER.keepFar + 4) { h.state = 'charge'; h.t = FLOATER.charge; h.shots = FLOATER.shots; break }
        if (h.zips <= 0) { mx = dx; mz = dz; speed = FLOATER.speed; break }   // out of range: drift in, then hold
        // the next spot: round the keeper by 25-60 degrees, at a distance inside the band
        const a = Math.atan2(h.x - feet.x, h.z - feet.z) + (rnd(c) < 0.5 ? -1 : 1) * (0.45 + rnd(c) * 0.6)
        const r = FLOATER.keepNear + rnd(c) * (FLOATER.keepFar - FLOATER.keepNear)
        h.zx = feet.x + Math.sin(a) * r; h.zz = feet.z + Math.cos(a) * r; h.t = FLOATER.zipTime
        break
      }
      const zx = h.zx - h.x, zz = h.zz - h.z
      if (Math.hypot(zx, zz) < 0.4 || h.t <= 0) { h.zx = h.zz = undefined; h.zips--; h.t = FLOATER.zipPause; break }
      mx = zx; mz = zz; speed = FLOATER.zipSpeed
      break
    }
    case 'charge':   // the HOLD (its tell), then the burst: `shots` spits, each at where the keeper is now. Committed: it was
      // seeing the keeper when it began to hold, so a keeper who ducks behind a wall mid-burst takes it on the wall (M117)
      h.yaw = Math.atan2(dx, dz)
      if (h.t <= 0) {
        if (c.hollows2) { const L = leadAim(c, feet.x, feet.z, (Math.hypot(dx, dz) || 1) / FLOATER.spitSpeed); dx = L.x - h.x; dz = L.z - h.z }   // M358 s1: it leads you
        const ty = feet.y + 0.9, sy = h.y, l = Math.hypot(dx, dz) || 1, flight = l / FLOATER.spitSpeed
        c.spits.push({ x: h.x, y: sy, z: h.z, vx: (dx / l) * FLOATER.spitSpeed, vz: (dz / l) * FLOATER.spitSpeed, vy: (ty - sy) / flight + 1.25 * flight, life: FLOATER.spitLife, dmg: FLOATER.damage, splash: FLOATER.splash })
        h.shots = (h.shots ?? FLOATER.shots) - 1
        if (h.shots > 0) h.t = FLOATER.shotGap
        else { h.state = 'recover'; h.t = FLOATER.recover; h.zips = undefined }
      }
      break
    case 'recover': case 'stagger':
      h.zx = h.zz = undefined
      mx = -dz; mz = dx; speed = FLOATER.speed * 0.5
      if (h.t <= 0) { h.state = d < FLOATER.notice ? 'chase' : 'wander'; h.t = 0.2 + rnd(c) * 0.4 }
      break
  }
  if (speed > 0) {
    // M117 s3: it floats at body height, so a building is in its way like any wall: round it
    const sfree = structFree(T, h, 0.5, FLOATER.hover + 0.5)
    if (sfree) { const v = steer(sfree, h.x, h.z, mx, mz, STEER_LOOK, (h.sm ??= {}), dt); if (v) { mx = v.x; mz = v.z } }
    const l = Math.hypot(mx, mz) || 1, step = Math.min(speed * dt, l)
    const nx = h.x + (mx / l) * step, nz = h.z + (mz / l) * step
    const free = (x: number, z: number) => Number.isFinite(T.heightAt(x, z)) && (solidTop(c, h.x, h.z) !== null || solidTop(c, x, z) === null) && (!sfree || sfree(x, z)) && !holdsBorder(c, h, x, z)
    if (free(nx, nz)) { h.x = nx; h.z = nz }
    else if (sfree && free(nx, h.z)) h.x = nx   // slide along a wall's face
    else if (sfree && free(h.x, nz)) h.z = nz
    else if (h.state === 'wander' && !h.pack) h.t = 0   // held at the border: pick another drift
  }
  const want = T.heightAt(h.x, h.z) + FLOATER.hover + Math.sin(h.id + performanceSafeNow(c) * 1.3) * 0.25
  h.y += (want - h.y) * Math.min(1, dt * 3)
}
/** A clock that lives in the sim (tests step time), for the floater's bob. */
const performanceSafeNow = (c: Combat) => (c.clock = (c.clock ?? 0))

/** After the fold returns a downed keeper home: full health, a full clip, the Wilds' crowd forgets them. */
export function revive(c: Combat) {
  c.keeper.hp = c.keeper.maxHp; c.keeper.sinceHurt = 99; c.keeper.ammo = c.gun.clip; c.keeper.reloading = 0; c.rack = undefined
  c.hollows = []; c.rounds = []; c.spits = []; c.bolts = []; c.fields = []; c.pieces = []; c.hides = []; c.decoy = null; c.champ = undefined; c.champs = undefined; c.crumbles = []
}
