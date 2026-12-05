// BETA M292 s1 (sprites, 2026-11-29): THE MOVES JSON the Move Workbench (/shimmer/dev/move-bench) saves and the GAME reads.
// Spec: /root/cortex/watch/packets/2026-11-29-fx-pool-move-workbench.md section 3 (Alex yes 11-29).
//
// One entry per move, keyed `keeper:<keeper-moves id>` or `spirit:<engine/moves id>`. An entry is the move's LOOK only: a pool
// preset (fx-pool-core, every knob in its declared bounds), the shared knobs (MOVE_SHARED, also declared, so the bench generates
// those sliders too), a status pill, a note and a sound slot (M298 fills it). Move DESIGN (what it does) is not in here.
//
// ★ The game reads ONLY saved entries (savedMoveFx). A move with no entry plays exactly what it played before (the flash): the
//   code default is "no pool burst", so nothing changes in the game until Alex saves a move. defaultBaseFor() is only the
//   bench's starting family for an unsaved move.
// ★ PURE (no three, no react): tsx tests it (move-fx.test.ts), the save route cleans with it.
import SAVED from './move-fx.json'
import { FX_PRESETS, parsePreset, type FxPreset } from './fx-pool-core'
import { cleanHitFeel, type HitFeel } from './hit-feel'
import { cleanShape, type MoveShape } from './move-shape-core'
import { ALL_MOVES } from '../../engine/moves'
import { stateAoe } from '../../engine/arena-moves'
import { castForMove, openAreaRadius } from '../../play3d/cast'
import { GRAPPLE_TUNE, GRAPPLE_REACH, GRAPPLE_PULL, GRAPPLE_LAUNCH, type GrappleTune } from './grapple'   // M440
import { BUBBLE_SECS, BUBBLE_HP, BUBBLE_RANGE } from './bubble'   // M451

/** the status pill: untuned (nothing saved), tuned (saved), locked (Alex signed it off) */
export const MOVE_STATUS = ['untuned', 'tuned', 'locked'] as const
export type MoveStatus = typeof MOVE_STATUS[number]
// s2: a VARIANT is `<move key>~<n>` (n 2..99): a saved copy Alex can tune beside the real one. The game reads exact keys only, so
// a variant never plays in the game until its settings are copied back onto the move itself ("copy settings from").
export const MOVE_KEY_RE = /^(keeper|spirit):[a-z0-9_-]{1,48}(~[1-9][0-9]?)?$/
export const isMoveKey = (k: unknown): k is string => typeof k === 'string' && MOVE_KEY_RE.test(k)
/** the move a key (or variant key) belongs to */
export const baseKeyOf = (k: string): string => k.replace(/~[0-9]+$/, '')
/** the next free variant key of `key` among `saved` (`keeper:x~2`, then ~3 ...); null when 99 are taken */
export function variantKeyFor(key: string, saved: Readonly<Record<string, unknown>>): string | null {
  const b = baseKeyOf(key)
  for (let n = 2; n <= 99; n++) if (!(`${b}~${n}` in saved)) return `${b}~${n}`
  return null
}

export type MoveAt = 'hand' | 'target'
export interface MoveFxEntry {
  status: MoveStatus
  note: string
  /** the preset family it started from (FX_PRESETS id) */
  base: string
  fx: FxPreset
  /** spatial unit of the burst (world m) */
  scale: number
  /** where it plays: the caster's casting hand, or on the target */
  at: MoveAt
  /** the clip length the bench loops (s) */
  dur: number
  /** M298's sound slot: a sounds.json id or a path, '' = none yet */
  sound: string
  /** s2: this move's own HIT FEEL (every hit-feel.ts knob, in bounds); absent = its hits use the global table (HIT_FEEL) */
  hit?: HitFeel
  /** M409: an optional SHAPE layer beside the particles (move-shape-core: a shockwave RING or a cloud DOME); absent = as before */
  shape?: MoveShape
  /** M426: the move's TARGETING, picked at the top of the bench: placed at a ground spot, thrown from the caster to the target, or
   *  on the caster. Absent = the move's own (targetingFor: cast.ts archetype / castRange). It also sets `at` (where the burst plays). */
  targeting?: MoveTargeting
  /** M426: how long a LOCATION or SELF effect stays (s). It is cast.ts's own `areaSecs` (the placed thing persists areaSecs): on a
   *  keeper move the game places, the open world runs THIS number in place of the code's (benchCastSpec). Absent = the code's. */
  areaSecs?: number
  /** M428 s2: a LOCATION wall's SHAPE on the ground: a disc (cast.ts openAreaRadius) or a LINE across the caster's aim, `lineLen` m
   *  end to end and `lineWidth` m across. Absent = the move's own (cast.ts `line`: Firewall, Firestorm) at its own areaSize length. */
  wallShape?: WallShape
  lineLen?: number
  lineWidth?: number
  /** M435 (Alex 12-05, Stonewall: "instant cover"): a LINE wall's HEIGHT (m) and its SOLID toggle. Solid on = the line stands as
   *  cover for the Duration (blocks the walker, Hollows, rounds and spit: shared/solid-wall.ts); off/absent = the M428 line as before. */
  lineHeight?: number
  lineSolid?: boolean
  /** BETA M451 (Alex 12-05, Threshold = an instant bubble): the bubble's time (s), its strength (shell HP) and how far off a mate may be
   *  (m). Only a bubble move carries them (cast.ts `bubble`); absent = the code's (areaSecs / fieldHp / castRange). */
  bubbleSecs?: number
  bubbleHp?: number
  bubbleRange?: number
  /** M441 (Alex 12-05, Pressure Lance "shoots the player forward like a lance"): a DASH move's distance (m) and speed (m/s). The game
   *  runs these in place of cast.ts's dashDist / dashSpeed (benchCastSpec); absent = the code's. Only a keeper dash move keeps them. */
  dashDist?: number
  dashSpeed?: number
  /** BETA M440 (Alex 12-05, Tidal Arms = a grappling hook): the line's reach (m), its pull speed (m/s) and the launch up at the end
   *  (m/s). Only a grapple move carries them (cast.ts `grapple`); absent = the code's (shared/grapple.ts GRAPPLE). */
  grappleReach?: number
  grapplePull?: number
  grappleLaunch?: number
  /** BETA M442 (Alex 12-05, "make it so i can tune the speed of projectiles"): a keeper PROJECTILE move's bolt speed (m/s). The game
   *  flies the bolt at this in place of cast.ts projSpeed (benchCastSpec `boltSpeed`); its REACH stays the move's own. Absent = the code's. */
  boltSpeed?: number
  /** BETA M449 (Alex 12-05, Meltbore = the defence breaker): a STICKING move's stick time on a body (s), its burn (damage a second while
   *  stuck) and the time it takes to bore through a SOLID wall (s). The game runs these (benchCastSpec `stick`); absent = STICK_CODE. */
  stickSecs?: number
  stickDps?: number
  breakSecs?: number
  /** BETA M453 (Flame Barrage, "a burning flock"): a VOLLEY move's bolt count, its fan (degrees edge to edge) and each bolt's homing
   *  turn rate (degrees a second). The game runs these (benchCastSpec volleyN / volleySpread / volleyTurn); absent = cast.ts volley +
   *  open/ather/volley.ts VOLLEY_CODE. */
  volleyN?: number
  volleySpread?: number
  volleyTurn?: number
}
/** M451: a keeper move that throws a bubble (cast.ts `bubble`: Threshold) */
export const isBubbleMove = (key: string): boolean => { const [side, id] = baseKeyOf(key).split(':'); return side === 'keeper' && !!castForMove(id ?? '').bubble }
/** M451: the bubble a saved entry throws: each knob saved, else the move's own (cast.ts) */
export function bubbleOf(key: string, e: MoveFxEntry | null): { secs: number; hp: number; range: number } {
  const sp = castForMove(baseKeyOf(key).split(':')[1] ?? '')
  return { secs: e?.bubbleSecs ?? sp.areaSecs, hp: e?.bubbleHp ?? sp.fieldHp, range: e?.bubbleRange ?? sp.castRange }
}
/** ★ M450 (Alex 12-05, Hush: "what you see is what it does"): a keeper cast that lays a LINGERING cloud (cast.ts status `linger` or
 *  `hides`) and carries a saved cloud shape (a dome) runs that shape's `duration` as its time: the hide / blind lasts as long as the
 *  cloud is drawn. null = not such a move (the code's areaSecs stands). */
export function cloudSecsOf(key: string, e: MoveFxEntry | null): number | null {
  const [side, id] = baseKeyOf(key).split(':')
  if (side !== 'keeper' || !e?.shape || e.shape.kind !== 'dome') return null
  const sp = castForMove(id ?? '')
  return sp.archetype === 'status' && (sp.linger || sp.hides) ? e.shape.duration : null
}
/** M440: a keeper move whose bolt latches and reels its caster (cast.ts `grapple`: Tidal Arms) */
export const isGrappleMove = (key: string): boolean => { const [side, id] = baseKeyOf(key).split(':'); return side === 'keeper' && !!castForMove(id ?? '').grapple }
/** M440: the grapple's tune for a saved entry (null = none saved): each knob saved, else the code's */
export const grappleOf = (e: MoveFxEntry | null): GrappleTune => ({ reach: e?.grappleReach ?? GRAPPLE_TUNE.reach, pull: e?.grapplePull ?? GRAPPLE_TUNE.pull, launch: e?.grappleLaunch ?? GRAPPLE_TUNE.launch })

// ── M428 s2: WALL SHAPE (Disc / Line), a property of a location move ───────────────────────────────────────────────────────
export const WALL_SHAPES = ['disc', 'line'] as const
export type WallShape = typeof WALL_SHAPES[number]
/** the bounds of a line's saved length and width (m) */
export const LINE_LEN = { min: 2, max: 30, step: 0.5 } as const
export const LINE_WIDTH = { min: 0.5, max: 6, step: 0.1 } as const
/** a line's width when nothing is saved: Shimmer3D's line zone (play3d, MOVE-JOBS 09-29) is 0.9 m either side of its axis */
export const LINE_WIDTH_CODE = 1.8
/** the move's own wall shape: a keeper cast marked `line` in cast.ts (Firewall, Firestorm) is a line, every other a disc */
export function codeWallShape(key: string): WallShape {
  const [side, id] = baseKeyOf(key).split(':')
  return side === 'keeper' && castForMove(id).line ? 'line' : 'disc'
}
/** the move's own line length: cast.ts areaSize (a line cast's length, "17-tile line": Firewall 9, Firestorm 17), in bounds */
export function codeLineLen(key: string): number {
  const [side, id] = baseKeyOf(key).split(':')
  const a = side === 'keeper' ? castForMove(id).areaSize : 0
  return a > 0 ? Math.min(LINE_LEN.max, Math.max(LINE_LEN.min, a)) : 9
}
export const wallShapeOf = (key: string, e: MoveFxEntry): WallShape => e.wallShape ?? codeWallShape(key)
export const lineLenOf = (key: string, e: MoveFxEntry): number => e.lineLen ?? codeLineLen(key)
export const lineWidthOf = (e: MoveFxEntry): number => e.lineWidth ?? LINE_WIDTH_CODE
/** M435: a line's height bounds (m) and its height when nothing is saved */
export const LINE_HEIGHT = { min: 0.3, max: 6, step: 0.1 } as const
export const LINE_HEIGHT_CODE = 2
export const lineHeightOf = (e: MoveFxEntry): number => e.lineHeight ?? LINE_HEIGHT_CODE
/** M435: the solid cover a saved entry stands as ({ len, w, h }): a LINE wall with Solid on, else null */
export const solidLineOf = (key: string, e: MoveFxEntry): { len: number; w: number; h: number } | null => {
  const l = e.lineSolid ? lineOf(key, e) : null
  return l ? { ...l, h: lineHeightOf(e) } : null
}
/** M442: a cast bolt's Speed bounds (m/s, the Move Workbench slider) */
export const BOLT_SPEED = { min: 4, max: 160, step: 1 } as const
/** M442: is this key a keeper PROJECTILE move (cast.ts archetype 'projectile')? Only those carry the Speed knob. M449: a STICKING move
 *  (Meltbore) is a bolt in the open world too, so it carries Speed. */
export function isBoltKeeper(key: string): boolean {
  const [side, id] = baseKeyOf(key).split(':')
  return side === 'keeper' && (castForMove(id ?? '').archetype === 'projectile' || STICK_MOVES.has(id ?? ''))
}
/** M453: a volley's knob bounds (the Move Workbench sliders): bolts, fan (deg edge to edge), homing turn (deg/s) */
export const VOLLEY_N = { min: 1, max: 12, step: 1 } as const
export const VOLLEY_SPREAD = { min: 0, max: 160, step: 1 } as const
export const VOLLEY_TURN = { min: 0, max: 720, step: 5 } as const
/** M453: the volley's fan / turn / cone when nothing is saved (deg edge to edge, deg/s, deg either side of a bolt's line); open/ather/volley.ts reads them */
export const VOLLEY_CODE = { spread: 50, turn: 150, cone: 60 } as const
/** M453: the volley a saved entry flies: each knob saved, else the code's (count = cast.ts volley) */
export function volleyOf(key: string, e: MoveFxEntry | null): { n: number; spread: number; turn: number } {
  const id = baseKeyOf(key).split(':')[1] ?? ''
  return { n: e?.volleyN ?? castForMove(id).volley, spread: e?.volleySpread ?? VOLLEY_CODE.spread, turn: e?.volleyTurn ?? VOLLEY_CODE.turn }
}
/** M453: is this key a keeper VOLLEY move (cast.ts volley > 1: Flame Barrage)? Only those carry the volley knobs. */
export function isVolleyKeeper(key: string): boolean {
  const [side, id] = baseKeyOf(key).split(':')
  return side === 'keeper' && castForMove(id ?? '').volley > 1
}
/** M442: the speed a saved entry's bolt flies at: its saved Speed, else the move's own projSpeed (M449: a sticking move's STICK_CODE.speed) */
export function boltSpeedOf(key: string, e: MoveFxEntry | null): number {
  const id = baseKeyOf(key).split(':')[1] ?? ''
  return e?.boltSpeed ?? (STICK_MOVES.has(id) ? STICK_CODE.speed : castForMove(id).projSpeed)
}
// ── BETA M449 MELTBORE = DEFENCE BREAKER (Alex 12-05) ─────────────────────────────────────────────────────────────────────────
/** the keeper moves whose open-world cast is a STICKING bolt (combat-casts.ts stickOn / stepSticks). cast.ts keeps Meltbore a held
 *  channel for the voxel world's bore (play3d/breach.ts); only the open world's hand (benchCastSpec) turns it into this bolt. */
export const STICK_MOVES: ReadonlySet<string> = new Set(['meltbore'])
/** the code's numbers: the bolt's speed (m/s) and reach (m), the stick time on a body (s), the burn (dmg/s) and the bore (s) */
export const STICK_CODE = { speed: 40, reach: 30, secs: 4, dps: 5, breakSecs: 2.5 } as const
/** the Move Workbench sliders' bounds */
export const STICK_SECS = { min: 0.5, max: 12, step: 0.5 } as const
export const STICK_DPS = { min: 0, max: 40, step: 0.5 } as const
export const BREAK_SECS = { min: 0.5, max: 12, step: 0.5 } as const
export const isStickKeeper = (key: string): boolean => { const [side, id] = baseKeyOf(key).split(':'); return side === 'keeper' && STICK_MOVES.has(id ?? '') }
/** M449: the stick a saved entry runs: each knob saved, else the code's */
export const stickOf = (e: MoveFxEntry | null): { secs: number; dps: number; breakSecs: number } =>
  ({ secs: e?.stickSecs ?? STICK_CODE.secs, dps: e?.stickDps ?? STICK_CODE.dps, breakSecs: e?.breakSecs ?? STICK_CODE.breakSecs })
/** M441: a dash's distance / speed bounds (the Move Workbench sliders) */
export const DASH_DIST = { min: 2, max: 20, step: 0.5 } as const
export const DASH_SPEED = { min: 8, max: 60, step: 1 } as const
/** M441: is this key a keeper DASH move (cast.ts motion 'dash': Pressure Lance)? Only those carry the Distance / Speed knobs. */
export function isDashKeeper(key: string): boolean {
  const [side, id] = baseKeyOf(key).split(':')
  if (side !== 'keeper') return false
  const sp = castForMove(id)
  return sp.archetype === 'impulse' && sp.motion === 'dash'
}
/** M441: the dash a saved entry runs: its saved distance / speed, else the move's own (cast.ts) */
export function dashOf(key: string, e: MoveFxEntry | null): { dist: number; speed: number } {
  const sp = castForMove(baseKeyOf(key).split(':')[1] ?? '')
  return { dist: e?.dashDist ?? sp.dashDist, speed: e?.dashSpeed ?? sp.dashSpeed }
}
/** the saved entry's line ({len, w}) when its wall is a line, else null (a disc) */
export const lineOf = (key: string, e: MoveFxEntry): { len: number; w: number } | null =>
  wallShapeOf(key, e) === 'line' ? { len: lineLenOf(key, e), w: lineWidthOf(e) } : null
/** ★ M443 PUFF + LINE (Alex 12-05: "if i do puff plus line"): a CLOUD on a move saved as a LOCATION with the Line wall shape lays its
 *  puffs along that line (a mist wall, move-shape-core puffLineSeat) in place of a dome. null = a dome (no cloud, or not a line). */
export const puffLineOf = (key: string, e: MoveFxEntry): { len: number; w: number } | null =>
  e.shape?.kind === 'dome' && e.targeting === 'location' ? lineOf(key, e) : null

// ── M426: TARGETING + DURATION (the bench's top section) ───────────────────────────────────────────────────────────────────
export const MOVE_TARGETING = ['location', 'projectile', 'self'] as const
export type MoveTargeting = typeof MOVE_TARGETING[number]
/** the bounds of the saved duration (s) */
export const AREA_SECS = { min: 0.5, max: 30, step: 0.5 } as const
/** where a targeting plays the burst (the old `at` knob): a location and a projectile land on the target, a self effect on the caster */
export const atFor = (t: MoveTargeting): MoveAt => t === 'self' ? 'hand' : 'target'
const PLACED = new Set(['field', 'status', 'terrain', 'veil'])
/** a keeper move the game PLACES on the ground (cast.ts: a field / status / terrain / veil cast with a reach). The saved duration plays
 *  in the game for these only. */
export function isPlacedKeeper(key: string): boolean {
  const [side, id] = baseKeyOf(key).split(':')
  if (side !== 'keeper') return false
  const sp = castForMove(id)
  return PLACED.has(sp.archetype) && (sp.castRange > 0 || sp.archetype === 'field')
}
/** the move's own targeting, read from the game's data: keeper = cast.ts (a projectile cast, a placed cast, else on the keeper);
 *  spirit = the bench's old default `at` (a target-state move travels to the foe, the rest play on her). */
export function targetingFor(key: string, tag = ''): MoveTargeting {
  const [side, id] = baseKeyOf(key).split(':')
  if (side === 'keeper') {
    const sp = castForMove(id)
    return sp.archetype === 'projectile' ? 'projectile' : isPlacedKeeper(key) ? 'location' : 'self'
  }
  return TARGET_TAGS.has(tag) ? 'projectile' : 'self'
}
/** the code's duration for the move (what the bench shows before Alex sets one): cast.ts areaSecs for a placed cast, surgeSecs for a
 *  timed self cast, else 2 s */
export function codeAreaSecs(key: string): number {
  const [side, id] = baseKeyOf(key).split(':')
  const sp = side === 'keeper' ? castForMove(id) : null
  const v = sp ? (isPlacedKeeper(key) ? sp.areaSecs : sp.surgeSecs) : 0
  return v > 0 ? Math.min(AREA_SECS.max, Math.max(AREA_SECS.min, v)) : 2
}
/** the entry's targeting (saved, or the move's own) and its duration (saved, or the code's) */
export const targetingOf = (key: string, e: MoveFxEntry, tag = ''): MoveTargeting => e.targeting ?? targetingFor(key, tag)
export const areaSecsOf = (key: string, e: MoveFxEntry): number => e.areaSecs ?? codeAreaSecs(key)

/** M426, the bench's preview: the bursts one clip fires, in clip seconds. `at` = where: on the ground at the target spot (location),
 *  on the caster (self), or `k` of the way from the casting hand to the target (projectile: a thin trail, then the full burst on
 *  arrival). A location / self clip re-fires every `step` s for its whole duration (`clip` = the duration), so the effect STAYS. */
export interface PreviewEmit { t: number; at: 'ground' | 'caster' | 'path'; k: number; density: number }
export const PREVIEW_MAX_EMITS = 60
/** M442: `travel` (s) = the bolt's own flight time to the target (benchTravel: distance / its Speed); absent = projectileTravel(clip) */
export function previewSchedule(t: MoveTargeting, clip: number, lifeMax: number, travelS?: number): PreviewEmit[] {
  const out: PreviewEmit[] = []
  if (t === 'projectile') {
    const travel = travelS !== undefined && travelS > 0 ? Math.min(clip, travelS) : projectileTravel(clip)
    for (let s = 0; s < travel - 1e-6 && out.length < PREVIEW_MAX_EMITS - 1; s += 0.05) out.push({ t: s, at: 'path', k: s / travel, density: 0.35 })
    out.push({ t: travel, at: 'path', k: 1, density: 1 })
    return out
  }
  const step = Math.max(0.15, lifeMax * 0.6)
  for (let s = 0; s < clip - 1e-6 && out.length < PREVIEW_MAX_EMITS; s += step) out.push({ t: s, at: t === 'self' ? 'caster' : 'ground', k: 1, density: 1 })
  return out
}
/** M442: a keeper bolt's bench flight from the hand to the dummy `dist` m out, at its Speed (boltSpeedOf): what the game flies */
export const benchTravel = (key: string, e: MoveFxEntry | null, dist: number): number | undefined => isBoltKeeper(key) ? dist / Math.max(1, boltSpeedOf(key, e)) : undefined
/** how long a projectile preview takes from the hand to the target (s) */
export const projectileTravel = (clip: number): number => Math.min(0.6, Math.max(0.1, clip * 0.4))
/** the bench clip's length: a location / self effect's duration, else the move's own clip length */
export const clipLength = (t: MoveTargeting, e: MoveFxEntry, secs: number): number => t === 'projectile' ? e.dur : secs

/** M426, the game's half: a keeper cast's spec with the bench's saved duration in place of the code's `areaSecs`, when the move was
 *  saved as a LOCATION move and the game places it (isPlacedKeeper). Anything else = the spec untouched. `saved` = the table (tests). */
/** M428 LASTING WALLS: a saved location STATUS cast also comes back `lasting` (combat-casts runCast stands it as a wall that holds its
 *  statuses on whoever is inside for the whole duration, not once at the cast). A field / terrain cast already stands areaSecs. */
/** M428 s2: a lasting wall also carries its SHAPE: `wallLine` = { len, w } when the move's wall is a line (saved, or cast.ts `line`),
 *  absent = a disc. runCast lays the line across the caster's aim. */
/** M435: a SOLID line (any placed keeper cast saved as a location Line with Solid on: Stonewall) comes back `wallSolid` = { len, w, h }:
 *  runCast stands it as solid cover for the saved Duration in place of the cast's own effect. */
export function benchCastSpec<S extends { moveId: string; areaSecs: number }>(spec: S, saved: (k: string) => MoveFxEntry | null = savedMoveFx): S & { boltSpeed?: number; lasting?: boolean; wallLine?: { len: number; w: number }; wallSolid?: { len: number; w: number; h: number }; stick?: { secs: number; dps: number; breakSecs: number }; volleyN?: number; volleySpread?: number; volleyTurn?: number } {
  const key = `keeper:${spec.moveId}`, e = spec.moveId ? saved(key) : null
  // M449: Meltbore in the open world is a STICKING bolt (combat-casts stepBolts / stepSticks): a projectile at its Speed, its reach the
  // code's, no impact damage of its own (the burn is the damage), with the saved stick / burn / bore
  if (isStickKeeper(key)) return { ...spec, archetype: 'projectile', projSpeed: STICK_CODE.speed, projLife: STICK_CODE.reach / STICK_CODE.speed, damage: 0, chain: 0, shove: 0,
    ...(e?.boltSpeed !== undefined ? { boltSpeed: e.boltSpeed } : {}), stick: stickOf(e) }
  // M441: a keeper DASH (Pressure Lance) runs its Workbench-saved distance / speed
  if (e && isVolleyKeeper(key)) {   // M453: a volley flies its saved count / fan / turn (and Speed); each knob absent = the code's
    const v = { ...(e.boltSpeed !== undefined ? { boltSpeed: e.boltSpeed } : {}), ...(e.volleyN !== undefined ? { volleyN: e.volleyN } : {}),
      ...(e.volleySpread !== undefined ? { volleySpread: e.volleySpread } : {}), ...(e.volleyTurn !== undefined ? { volleyTurn: e.volleyTurn } : {}) }
    return { ...spec, ...v }
  }
  if (e && e.boltSpeed !== undefined && isBoltKeeper(key)) return { ...spec, boltSpeed: e.boltSpeed }   // M442: a keeper bolt flies at its saved Speed
  if (e && isDashKeeper(key) && (e.dashDist !== undefined || e.dashSpeed !== undefined)) { const d = dashOf(key, e); return { ...spec, dashDist: d.dist, dashSpeed: d.speed } }
  if (isBubbleMove(key)) { const b = bubbleOf(key, e); return { ...spec, areaSecs: b.secs, fieldHp: b.hp, castRange: b.range } }   // M451: the bubble's saved time / strength / reach
  if (!e || e.targeting !== 'location' || e.areaSecs === undefined || !isPlacedKeeper(key)) {
    const cloud = cloudSecsOf(key, e)   // M450: a lingering cloud lasts as long as its saved shape is drawn
    return cloud !== null ? { ...spec, areaSecs: cloud } : spec
  }
  const solid = solidLineOf(key, e)
  if (solid) return { ...spec, areaSecs: e.areaSecs, wallSolid: solid }
  if (castForMove(spec.moveId).archetype !== 'status') return { ...spec, areaSecs: e.areaSecs }
  const line = lineOf(key, e)
  return { ...spec, areaSecs: e.areaSecs, lasting: true, ...(line ? { wallLine: line } : {}) }
}
/** M428: the head start (FxEmit.delay, s, <= 0) for a burst a held LOCATION / SELF effect fires `elapsed` s into its `secs`: a burst that
 *  would outlive the effect starts that much older (mid-life, its motion untouched), so every particle is gone by `secs + HELD_FADE_S`
 *  and the look ends with the effect, fading out, instead of hanging on for the preset's whole life. */
export const HELD_FADE_S = 0.6
export const heldDelay = (lifeMax: number, elapsed: number, secs: number): number => -Math.max(0, elapsed + lifeMax - (secs + HELD_FADE_S))

type SharedNum = { key: 'scale' | 'dur'; kind: 'num'; min: number; max: number; step: number; label: string }
type SharedEnum = { key: 'at'; kind: 'enum'; label: string; options: readonly MoveAt[] }
/** The shared knobs, declared like FX_PARAMS so the bench generates their sliders. */
export const MOVE_SHARED: readonly (SharedNum | SharedEnum)[] = [
  { key: 'scale', kind: 'num', min: 0.1, max: 3, step: 0.05, label: 'scale (m)' },
  { key: 'dur', kind: 'num', min: 0.3, max: 4, step: 0.05, label: 'clip length (s)' },
  { key: 'at', kind: 'enum', label: 'plays at', options: ['hand', 'target'] },
]

const KEEPER_BASE: Record<string, string> = {
  projectile: 'sparks', restore: 'mana-motes', surge: 'puff', field: 'ring', terrain: 'puff', status: 'swirl', impulse: 'burst',
  infusion: 'mana-motes', channel: 'swirl', gate: 'swirl', veil: 'puff', stance: 'mana-motes',
}
const SPIRIT_BASE: Record<string, string> = { solid: 'burst', compact: 'ring', expanding: 'ring', ignite: 'burst', flow: 'swirl', scatter: 'sparks', bind: 'swirl' }
/** the bench's starting family for an unsaved move: by cast archetype (keeper) or move state (spirit) */
export function defaultBaseFor(key: string, tag: string): string {
  const b = key.startsWith('spirit:') ? SPIRIT_BASE[tag] : KEEPER_BASE[tag]
  return b && FX_PRESETS[b] ? b : 'burst'
}
const TARGET_TAGS = new Set(['projectile', 'field', 'terrain', 'status', 'solid', 'expanding', 'scatter', 'bind', 'ignite'])
/** an unsaved move as the bench first shows it */
export function defaultEntry(key: string, tag: string): MoveFxEntry {
  const base = defaultBaseFor(key, tag)
  return { status: 'untuned', note: '', base, fx: parsePreset(FX_PRESETS[base], FX_PRESETS[base]), scale: 0.6, at: TARGET_TAGS.has(tag) ? 'target' : 'hand', dur: 1.5, sound: '' }
}

const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v))
const SOUND_RE = /^[A-Za-z0-9_./-]{0,80}$/
/** untrusted (saved JSON / a POST body) -> an entry that is always in bounds; a bad field keeps the default.
 *  `key` (M409 s2): the move it is for; a shape that move may not carry (a cloud on a spirit move) is dropped. */
export function cleanEntry(raw: unknown, key?: string): MoveFxEntry {
  const r = (raw && typeof raw === 'object' && !Array.isArray(raw) ? raw : {}) as Record<string, unknown>
  const base = typeof r.base === 'string' && FX_PRESETS[r.base] ? r.base : 'burst'
  const out: MoveFxEntry = {
    status: MOVE_STATUS.includes(r.status as MoveStatus) && r.status !== 'untuned' ? r.status as MoveStatus : 'tuned',
    note: typeof r.note === 'string' ? r.note.replace(/[\u0000-\u001f]/g, ' ').slice(0, 200) : '',
    base, fx: parsePreset(r.fx, FX_PRESETS[base]), scale: 0.6, at: 'hand', dur: 1.5,
    sound: typeof r.sound === 'string' && SOUND_RE.test(r.sound) ? r.sound : '',
  }
  for (const s of MOVE_SHARED) {
    const v = r[s.key]
    if (s.kind === 'num') { if (typeof v === 'number' && Number.isFinite(v)) out[s.key] = clamp(v, s.min, s.max) }
    else if (s.options.includes(v as MoveAt)) out.at = v as MoveAt
  }
  if (r.hit && typeof r.hit === 'object' && !Array.isArray(r.hit)) out.hit = cleanHitFeel(r.hit)
  const sh = cleanShape(r.shape, key); if (sh) out.shape = sh
  // M426: a known targeting sets where the burst plays (`at`); the duration is kept in bounds, to the half second
  if (MOVE_TARGETING.includes(r.targeting as MoveTargeting)) { out.targeting = r.targeting as MoveTargeting; out.at = atFor(out.targeting) }
  if (typeof r.areaSecs === 'number' && Number.isFinite(r.areaSecs)) out.areaSecs = clamp(Math.round(r.areaSecs / AREA_SECS.step) * AREA_SECS.step, AREA_SECS.min, AREA_SECS.max)
  // M428 s2: the wall's shape, and a line's length / width in bounds (to their step)
  if (WALL_SHAPES.includes(r.wallShape as WallShape)) out.wallShape = r.wallShape as WallShape
  const snap = (v: unknown, b: { min: number; max: number; step: number }) => typeof v === 'number' && Number.isFinite(v) ? clamp(Math.round(Math.round(v / b.step) * b.step * 100) / 100, b.min, b.max) : undefined
  const ll = snap(r.lineLen, LINE_LEN), lw = snap(r.lineWidth, LINE_WIDTH)
  if (ll !== undefined) out.lineLen = ll
  if (lw !== undefined) out.lineWidth = lw
  // M435: a line's height (in bounds, to its step) and its Solid toggle (a keeper move's only: no spirit ever lays cover)
  const lh = snap(r.lineHeight, LINE_HEIGHT)
  if (lh !== undefined) out.lineHeight = lh
  if (r.lineSolid === true && (!key || baseKeyOf(key).startsWith('keeper:'))) out.lineSolid = true
  // M440: the grapple's knobs, in bounds (to their step), on a grapple move only (or an unkeyed entry)
  if (!key || isGrappleMove(key)) {
    const gr = snap(r.grappleReach, GRAPPLE_REACH), gp = snap(r.grapplePull, GRAPPLE_PULL), gl = snap(r.grappleLaunch, GRAPPLE_LAUNCH)
    if (gr !== undefined) out.grappleReach = gr
    if (gp !== undefined) out.grapplePull = gp
    if (gl !== undefined) out.grappleLaunch = gl
  }
  // M442: a bolt's speed (in bounds, to its step), on a keeper projectile move only (or an unkeyed entry)
  if (!key || isBoltKeeper(key)) { const bs = snap(r.boltSpeed, BOLT_SPEED); if (bs !== undefined) out.boltSpeed = bs }
  // M449: a sticking move's stick time / burn / bore (in bounds, to their step), on a sticking move only (or an unkeyed entry)
  if (!key || isStickKeeper(key)) {
    const a = snap(r.stickSecs, STICK_SECS), d = snap(r.stickDps, STICK_DPS), b = snap(r.breakSecs, BREAK_SECS)
    if (a !== undefined) out.stickSecs = a
    if (d !== undefined) out.stickDps = d
    if (b !== undefined) out.breakSecs = b
  }
  // M453: a volley's count / fan / turn (in bounds, to their step), on a volley move only (or an unkeyed entry)
  if (!key || isVolleyKeeper(key)) {
    const vn = snap(r.volleyN, VOLLEY_N), vs = snap(r.volleySpread, VOLLEY_SPREAD), vt = snap(r.volleyTurn, VOLLEY_TURN)
    if (vn !== undefined) out.volleyN = vn
    if (vs !== undefined) out.volleySpread = vs
    if (vt !== undefined) out.volleyTurn = vt
  }
  // M451: the bubble's time / strength / reach (in bounds, to their step), on a bubble move only (or an unkeyed entry)
  if (!key || isBubbleMove(key)) {
    const bs = snap(r.bubbleSecs, BUBBLE_SECS), bh = snap(r.bubbleHp, BUBBLE_HP), br = snap(r.bubbleRange, BUBBLE_RANGE)
    if (bs !== undefined) out.bubbleSecs = bs
    if (bh !== undefined) out.bubbleHp = bh
    if (br !== undefined) out.bubbleRange = br
  }
  // M441: a dash's distance / speed (in bounds, to their step), kept on a keeper move only
  if (!key || baseKeyOf(key).startsWith('keeper:')) {
    const dd = snap(r.dashDist, DASH_DIST), ds = snap(r.dashSpeed, DASH_SPEED)
    if (dd !== undefined) out.dashDist = dd
    if (ds !== undefined) out.dashSpeed = ds
  }
  out.fx.id = base
  return out
}

/** s2 "copy settings from": `from`'s LOOK (family, preset, shared knobs, hit feel) onto `into`; `into` keeps its own status pill,
 *  note and sound slot (those say something about THAT move, not about how it looks) */
export function copySettings(from: MoveFxEntry, into: MoveFxEntry, intoKey?: string): MoveFxEntry {
  const f = cleanEntry(from, intoKey)   // a keeper's cloud copied onto a spirit move stays behind (M409 s2)
  const out: MoveFxEntry = { ...f, status: into.status, note: into.note, sound: into.sound }
  if (!f.hit) delete out.hit
  if (!f.shape) delete out.shape
  if (!f.targeting) delete out.targeting
  if (f.areaSecs === undefined) delete out.areaSecs
  if (!f.wallShape) delete out.wallShape
  if (f.lineLen === undefined) delete out.lineLen
  if (f.lineWidth === undefined) delete out.lineWidth
  if (f.lineHeight === undefined) delete out.lineHeight
  if (!f.lineSolid) delete out.lineSolid
  if (f.bubbleSecs === undefined) delete out.bubbleSecs
  if (f.bubbleHp === undefined) delete out.bubbleHp
  if (f.bubbleRange === undefined) delete out.bubbleRange
  if (f.grappleReach === undefined) delete out.grappleReach
  if (f.grapplePull === undefined) delete out.grapplePull
  if (f.grappleLaunch === undefined) delete out.grappleLaunch
  if (f.dashDist === undefined) delete out.dashDist
  if (f.dashSpeed === undefined) delete out.dashSpeed
  if (f.boltSpeed === undefined) delete out.boltSpeed
  if (f.stickSecs === undefined) delete out.stickSecs
  if (f.stickDps === undefined) delete out.stickDps
  if (f.breakSecs === undefined) delete out.breakSecs
  if (f.volleyN === undefined) delete out.volleyN
  if (f.volleySpread === undefined) delete out.volleySpread
  if (f.volleyTurn === undefined) delete out.volleyTurn
  return out
}
export function cleanMoves(raw: unknown): Record<string, MoveFxEntry> {
  const out: Record<string, MoveFxEntry> = {}
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return out
  for (const [k, v] of Object.entries(raw)) if (isMoveKey(k)) out[k] = cleanEntry(v, k)
  return out
}

// ── M409: the move's AREA (the ring IS the hit area) ─────────────────────────────────────────────────────────────────────────
/** the engine's area radius for a move key, or null where the move has none. Spirit moves: the arena's per-state aoe
 *  (engine/arena-moves stateAoe: today only the EXPANDING state has one). Keeper moves (M409 s2): the placed DISC of a field or
 *  status cast, at the radius the open world's combat sim applies it (cast.ts openAreaRadius = areaSize / 2, floored): Hush 2.5,
 *  Monsoon Veil 3.5 (M409 s3; s2 read areaSize as a radius and drew 2x). */
export function moveArea(key: string): number | null {
  const [side, id] = baseKeyOf(key).split(':')
  if (side === 'keeper') {
    const sp = castForMove(id)
    // M409 s3 (M407 s4 rule, now for every keeper shape): a keeper shape plays only in the OPEN WORLD, whose combat sim reads
    // areaSize as the disc's WIDTH (combat-casts: r = openAreaRadius). So the shape's edge is the zone's edge: Grey Arena 7 -> 3.5,
    // Monsoon Veil 7 -> 3.5, Hush 5 -> 2.5. A line / lane cast is not a disc, so none.
    // M451: a bubble (Threshold) wraps a keeper, it lays no ground disc
    return (sp.holds || sp.archetype === 'status' || sp.archetype === 'field') && sp.areaSize > 0 && !sp.line && !sp.lane && !sp.bubble ? openAreaRadius(sp) : null
  }
  if (side !== 'spirit') return null
  const mv = ALL_MOVES[id]; if (!mv) return null
  const a = stateAoe(mv.state)
  return a > 0 ? a : null
}
/** the radius a shape plays at: on a move with an engine area, THAT number (a ring = the hit area; a keeper's cloud = its hide
 *  zone, e.g. Monsoon Veil 3.5 m), otherwise its own saved knob. (A spirit move carries only a ring, so a spirit cloud never arises.) */
export const shapeRadius = (key: string, s: MoveShape): number => moveArea(key) ?? s.radius

/** M409 s2: where a KEEPER cast's shape stands in the open world: on the ground at the cast's own aim point, the eye's forward
 *  flattened and walked `castForMove(id).castRange` from the feet (the same rule as Shimmer3D / VoxelWorld's placed casts;
 *  castRange 0 = at the feet). `feetY` = eye y minus the eye height. A flat camera forward falls back to straight ahead. */
export function keeperShapeAt(moveId: string, eye: { x: number; z: number }, fwd: { x: number; z: number }, feetY: number): { x: number; y: number; z: number } {
  const r = castForMove(moveId).castRange, l = Math.hypot(fwd.x, fwd.z)
  return l < 1e-6 ? { x: eye.x, y: feetY, z: eye.z } : { x: eye.x + (fwd.x / l) * r, y: feetY, z: eye.z + (fwd.z / l) * r }
}

// ── the game's reader ─────────────────────────────────────────────────────────────────────────────────────────────────────
const BUNDLED = cleanMoves(SAVED)
/** a saved move look, or null (null = the game plays what it always did) */
export const savedMoveFx = (key: string): MoveFxEntry | null => BUNDLED[key] ?? null

// ── s2: SPIRIT moves in the game ──────────────────────────────────────────────────────────────────────────────────────────
// A Clash bout's engine log (clash-fight.ts FightEvent) grows as the ring plays it; a spirit throwing her move is a 'start'
// event with move 'bonded' and its moveId. The ring fires that move's saved burst (if any) from her, once per event.
export interface CastLogEvent { kind: string; side: 0 | 1; move?: string; moveId?: string }
/** the spirit casts in log[from..]: the side and the move key (`spirit:<id>`), in order */
export function spiritCastsIn(log: readonly CastLogEvent[], from: number): { side: 0 | 1; key: string }[] {
  const out: { side: 0 | 1; key: string }[] = []
  for (let i = Math.max(0, from); i < log.length; i++) {
    const e = log[i]
    if (e.kind === 'start' && e.move === 'bonded' && e.moveId) out.push({ side: e.side, key: `spirit:${e.moveId}` })
  }
  return out
}
