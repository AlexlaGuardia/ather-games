// ── CHEAP-AUDIO ENGINE RULES (BETA M298 s2) ─ pure logic, no DOM, no AudioContext: sfx.ts + music.ts drive it ──────────────────
// The spec is the CHEAP-AUDIO RULES block at the top of sfx.ts. This file holds the parts that decide, so they can be unit tested:
//   VoicePool   rule 1: at most VOICE_CAP live sfx voices; over the cap steal the lowest priority, then quietest, then oldest.
//               UI voices are never stolen (a full pool of UI refuses the new voice instead).
//   hearRemote  rule 2: a remote player's sound past REMOTE_RANGE is CULLED before any node exists; at most REMOTE_PER_SEC per
//               remote player per second. Any positional sound past HEAR_MAX (the panner's maxDistance) is culled too.
//   BufferCache rule 3: decode a url ONCE, lazily on first ask, shared by every voice; a failure is cached (no retry storm).
//   MusicPlan   rules 4-5: which track should play (place + day/night), 3-5 s crossfades, a combat layer, 1-3 min rests.

/** 20 live voices: the middle of Alex's 16-24. A busy moment is ~2 footsteps + a gun burst + 4 Hollow hits/windups + 2 station
 *  phrases + a UI tap (~12-14); 20 leaves headroom for that, while 20 voices x ~3-8 nodes each stays under ~160 live nodes, the
 *  zone where phone Chrome's audio thread starts to crackle. */
export const VOICE_CAP = 20
export const REMOTE_RANGE = 28      // metres: same idea as station-sound's HEAR_M; past it a remote sound makes no node at all
export const HEAR_MAX = 80          // metres: the panner's maxDistance; past it nothing is audible anyway
export const REMOTE_PER_SEC = 3     // per remote player per second

export type VoiceKind = 'ui' | 'own' | 'remote'
const PRIO: Record<VoiceKind, number> = { ui: 3, own: 2, remote: 1 }
export interface Voice { kind: VoiceKind; level: number; start: number; end: number; stop: () => void; id?: string }

export class VoicePool {
  live: Voice[] = []
  stolen = 0
  refused = 0
  constructor(public cap = VOICE_CAP) {}
  /** drop voices that have finished by `now` */
  prune(now: number) { this.live = this.live.filter(v => v.end > now) }
  count(now: number) { this.prune(now); return this.live.length }
  /** May a voice of this kind start now? true = room (a victim was stolen if needed); false = refused, make NO nodes. */
  admit(kind: VoiceKind, level: number, now: number): boolean {
    this.prune(now)
    if (this.live.length < this.cap) return true
    const p = PRIO[kind]
    let victim: Voice | null = null
    for (const v of this.live) {
      if (v.kind === 'ui' || PRIO[v.kind] > p) continue                 // UI is never stolen; never steal above your own priority
      if (!victim || PRIO[v.kind] < PRIO[victim.kind] || (PRIO[v.kind] === PRIO[victim.kind] && (v.level < victim.level || (v.level === victim.level && v.start < victim.start)))) victim = v
    }
    if (!victim) { this.refused++; return false }
    this.live = this.live.filter(v => v !== victim)
    this.stolen++
    try { victim.stop() } catch { /* a stop never breaks the game */ }
    return true
  }
  add(v: Voice) { this.live.push(v) }
}

export interface P3 { x: number; y: number; z: number }
const dist = (a: P3, b: P3) => Math.hypot(a.x - b.x, a.y - b.y, a.z - b.z)
/** inverse-distance level the panner will apply (refDistance 4, rolloff 1): 1 inside 4 m */
export const distanceLevel = (d: number) => 4 / Math.max(4, d)

/** Rule 2 gate. `from` = the remote player's id (rate limit key). Returns false = cull: create nothing. */
export class RemoteGate {
  private seen = new Map<string, number[]>()
  culled = 0
  hear(listener: P3, at: P3 | undefined, remote: boolean, now: number, from = '?'): boolean {
    if (!at) return true
    const d = dist(listener, at)
    if (d > HEAR_MAX || (remote && d > REMOTE_RANGE)) { this.culled++; return false }
    if (!remote) return true
    const t = (this.seen.get(from) ?? []).filter(x => x > now - 1)
    if (t.length >= REMOTE_PER_SEC) { this.seen.set(from, t); this.culled++; return false }
    t.push(now); this.seen.set(from, t); return true
  }
}

/** Rule 3: one decode per url, lazily. `load` fetches + decodes (injected, so a test can count it). */
export class BufferCache<B> {
  private m = new Map<string, B | 'loading' | 'fail'>()
  private waits = new Map<string, Promise<B | null>>()
  decodes = 0
  constructor(private load: (url: string) => Promise<B>) {}
  /** the buffer if ready; otherwise starts the ONE load (first ask) and returns null */
  get(url: string): B | null {
    const s = this.m.get(url)
    if (s === undefined) { this.warm(url); return null }
    return s === 'loading' || s === 'fail' ? null : s
  }
  warm(url: string) {
    if (this.m.has(url)) return
    this.m.set(url, 'loading'); this.decodes++
    try { this.waits.set(url, this.load(url).then(b => { this.m.set(url, b); return b }, () => { this.m.set(url, 'fail'); return null })) } catch { this.m.set(url, 'fail') }
  }
  /** the buffer once its ONE load settles (starts it on first ask); null on a failed load. Never rejects. */
  ready(url: string): Promise<B | null> {
    this.warm(url)
    const s = this.m.get(url)
    return s === 'loading' ? (this.waits.get(url) ?? Promise.resolve(null)) : Promise.resolve(s === 'fail' || s === undefined ? null : s)
  }
  state(url: string): 'none' | 'loading' | 'fail' | 'ready' { const s = this.m.get(url); return s === undefined ? 'none' : s === 'loading' ? 'loading' : s === 'fail' ? 'fail' : 'ready' }
}

// ── MUSIC (rules 4-5) ──
export const XFADE_S = 4            // area border / day-night crossfade (Alex: 3-5 s)
export const COMBAT_IN_S = 1.5, COMBAT_OUT_S = 3
export const REST_MIN_S = 60, REST_MAX_S = 180   // music rests 1-3 min between plays; ambience keeps going
/** M518: the fight must be over this long (audio clock) before its cue fades: a Hollow's blind / lost flicker to 'wander' mid-fight
 *  never drops the cue */
export const COMBAT_HOLD_S = 2.5
/** M519: places whose music is ONE whole-file loop (Foxglove Works loops, a 40 ms crossfade baked in): slot `music-<place>`, no
 *  day/night, looped, no rest. The boss cue (`music-boss-combat`) is a combat-layer slot, looped like every combat layer. */
export const LOOP_PLACES: ReadonlySet<string> = new Set(['shop', 'crucible'])
export const BOSS_SLOT = 'music-boss-combat'
/** boss (M518) = a champion is up and not walking home: the boss cue plays in place of the area's combat layer, wherever you stand */
export interface MusicScene { place: string | null; night: boolean; combat: boolean; boss?: boolean }
export type MusicOp =
  | { op: 'start'; slot: string; url: string; fade: number; loop: boolean; layer: 'area' | 'combat' }
  | { op: 'stop'; slot: string; fade: number; layer: 'area' | 'combat' }
/** the area slot for a scene (sounds.json ids: music-<place>-day|night, music-menus) */
export const areaSlot = (s: MusicScene) => (s.place ? (s.place === 'menus' || LOOP_PLACES.has(s.place) ? `music-${s.place}` : `music-${s.place}-${s.night ? 'night' : 'day'}`) : null)
const loopsSlot = (slot: string) => LOOP_PLACES.has(slot.slice(6))
export const combatSlot = (s: MusicScene) => (s.place && s.place !== 'menus' ? `music-${s.place}-combat` : null)

export class MusicPlan {
  phase: 'idle' | 'playing' | 'resting' = 'idle'
  current: string | null = null
  combat: string | null = null
  restUntil = 0
  /** M518: when the fight last read as on (audio clock); the cue holds COMBAT_HOLD_S past it */
  fightAt = -Infinity
  constructor(private src: (slot: string) => string | null, private rnd: () => number = Math.random) {}
  /** what to do now; the adapter turns ops into media elements + gain ramps */
  update(now: number, s: MusicScene): MusicOp[] {
    const ops: MusicOp[] = []
    const want = areaSlot(s), url = want ? this.src(want) : null
    if (this.phase === 'resting' && (now >= this.restUntil || (want && url && loopsSlot(want)))) this.phase = 'idle'   // M519: a loop place (a shop) never waits out a rest
    if (this.phase === 'idle' && want && url) { ops.push({ op: 'start', slot: want, url, fade: XFADE_S, loop: loopsSlot(want), layer: 'area' }); this.phase = 'playing'; this.current = want }
    else if (this.phase === 'playing' && want !== this.current) {
      ops.push({ op: 'stop', slot: this.current!, fade: XFADE_S, layer: 'area' })
      if (want && url) { ops.push({ op: 'start', slot: want, url, fade: XFADE_S, loop: loopsSlot(want), layer: 'area' }); this.current = want }
      else { this.current = null; this.phase = 'idle' }   // the new area has no music: fade to silence, no rest owed
    }
    // the combat layer: over the area music (or alone in a rest), looped while the fight lasts
    // M518: a champion fight (boss) plays the boss cue wherever you stand; the fight must hold its cue until it ends: once a cue is
    // up it is not swapped for a biome border (or dropped where the new biome has no combat track) while the fight lasts, only
    // raised to the boss cue when a champion joins; and it fades only COMBAT_HOLD_S after the fight last read as on.
    const fight = s.combat || !!s.boss
    if (fight) this.fightAt = now
    const bossUrl = s.boss ? this.src(BOSS_SLOT) : null
    const cw = !fight ? null : bossUrl ? BOSS_SLOT : combatSlot(s), curl = cw ? (cw === BOSS_SLOT ? bossUrl : this.src(cw)) : null
    let cWant = cw && curl ? cw : null
    if (this.combat && (fight ? cWant !== BOSS_SLOT : now - this.fightAt < COMBAT_HOLD_S)) cWant = this.combat   // hold
    if (cWant !== this.combat) {
      if (this.combat) ops.push({ op: 'stop', slot: this.combat, fade: COMBAT_OUT_S, layer: 'combat' })
      if (cWant) ops.push({ op: 'start', slot: cWant, url: curl!, fade: COMBAT_IN_S, loop: true, layer: 'combat' })
      this.combat = cWant
    }
    return ops
  }
  /** the area track played to its end: rest 1-3 min before the next one */
  ended(now: number, slot: string) {
    if (slot !== this.current) return
    this.current = null; this.phase = 'resting'
    this.restUntil = now + REST_MIN_S + this.rnd() * (REST_MAX_S - REST_MIN_S)
  }
}

/** gain automation for one fade: [time, value] start and end points (linear), the adapter applies it to a GainNode */
export const fadeRamp = (now: number, fade: number, from: number, to: number) => ({ t0: now, v0: from, t1: now + fade, v1: to })

// ── COURSER DRIVING AUDIO (BETA M321) ─ the pure half: what the car should sound like this frame. open/courser-audio.ts
// turns it into one small WebAudio graph (engine, tyres, the tunnel's echo, wall thumps). Synthesized, no files.
// Toward a Need for Speed feel: the engine pitch follows the speed through a FAKE gearbox (rpm climbs to the shift point,
// drops a gear, climbs again), the tyres squeal from the slip angle. M425 (Alex 12-04 'the wind doesn't work'): the wind layer
// is REMOVED (model, graph, take, sounds.json row); it is in git history before M425 if it comes back.
export const CAR_IDLE_RPM = 950, CAR_SHIFT_RPM = 6600, CAR_CYL = 4
/** upshift points as a fraction of the courser's top speed (5 gears; top gear ends at top speed) */
export const CAR_GEARS = [0.17, 0.33, 0.5, 0.7, 1]
export const CAR_DOWNSHIFT_HYST = 0.03   // a downshift waits until 3 % of top below the shift point (no flutter at a boundary)
export const SHIFT_DIP_S = 0.12          // the throttle lift at an upshift: engine level dips for this long
export const SQUEAL_SLIP = 0.12          // rad of slip before the tyres sing
export const IMPACT_ACCEL = 80           // m/s² of horizontal velocity change in one frame that only a wall gives (brakes ~12, drift ~21)
export const IMPACT_MIN_DV = 2.5         // m/s: smaller kinks are scrapes, not thumps
export const IMPACT_MAX_DV = 45          // m/s: bigger = a teleport (a reset onto the road), not a hit
export interface CarFrame { driving: boolean; speed: number; top: number; throttle: number; slip: number; vx: number; vz: number; airborne: boolean; inTunnel: boolean; dt: number }
export interface CarSound { on: number; gear: number; rpm: number; engineHz: number; engineGain: number; engineCut: number; squeal: number; squealHz: number; echo: number; impact: number }
const c01 = (v: number) => Math.max(0, Math.min(1, v))

/** the gear a speed fraction sits in, with downshift hysteresis from the gear you were in (1-based) */
export function gearFor(f: number, prev: number): number {
  let g = 1
  while (g < CAR_GEARS.length && f > CAR_GEARS[g - 1]) g++
  if (prev > g && f > CAR_GEARS[g - 1] - CAR_DOWNSHIFT_HYST && prev - g === 1) return prev   // stay up until clearly below
  return g
}
/** rpm in a gear: proportional to speed (a real gearbox), the shift point at the gear's top, never under idle */
export function rpmFor(f: number, gear: number, throttle: number): number {
  const top = CAR_GEARS[Math.max(0, Math.min(CAR_GEARS.length - 1, gear - 1))]
  const r = CAR_SHIFT_RPM * Math.min(f, top + 0.02) / top
  const rev = CAR_IDLE_RPM + Math.max(0, throttle) * 1400 * c01(1 - f / 0.06)   // throttle blipped at a standstill revs it a little
  return Math.max(CAR_IDLE_RPM, r, rev)
}
/** the firing frequency of a 4-cylinder four-stroke: 2 pulses a revolution */
export const engineHzFor = (rpm: number) => rpm / 60 * (CAR_CYL / 2)

/** One car's voice state across frames (gear, shift dip, impact cooldown, last velocity). */
export class CarVoiceModel {
  gear = 1; private dipT = 0; private pvx = 0; private pvz = 0; private had = false; private coolT = 0
  shifts = 0; impacts = 0
  update(f: CarFrame): CarSound {
    const dt = Math.max(0, Math.min(0.1, f.dt))
    if (!f.driving) { this.had = false; this.gear = 1; this.dipT = 0
      return { on: 0, gear: 1, rpm: 0, engineHz: engineHzFor(CAR_IDLE_RPM), engineGain: 0, engineCut: 400, squeal: 0, squealHz: 2400, echo: f.inTunnel ? 1 : 0, impact: 0 } }
    const fr = c01(Math.abs(f.speed) / Math.max(1, f.top))
    const g = gearFor(fr, this.gear)
    if (g > this.gear) { this.dipT = SHIFT_DIP_S; this.shifts++ }
    this.gear = g; this.dipT = Math.max(0, this.dipT - dt)
    const thr = c01(Math.abs(f.throttle))
    const rpm = rpmFor(fr, g, thr), rf = (rpm - CAR_IDLE_RPM) / (CAR_SHIFT_RPM - CAR_IDLE_RPM)
    const dip = this.dipT > 0 ? 0.45 : 1
    const engineGain = (0.05 + 0.07 * fr + 0.05 * thr) * dip
    const engineCut = 260 + (600 + 2600 * rf) * (0.35 + 0.65 * thr) * dip
    // tyres: slip past SQUEAL_SLIP, and only with speed (a slow skid is silent); in the air nothing grips, nothing sings
    const squeal = f.airborne ? 0 : c01((f.slip - SQUEAL_SLIP) / 0.4) * c01((Math.abs(f.speed) - 5) / 12) * 0.16
    const squealHz = 2100 + 900 * c01((f.slip - SQUEAL_SLIP) / 0.5)
    // impact: a one-frame velocity change no brake or drift can make
    let impact = 0
    this.coolT = Math.max(0, this.coolT - dt)
    if (this.had && dt > 0) {
      const dv = Math.hypot(f.vx - this.pvx, f.vz - this.pvz)
      if (dv / dt > IMPACT_ACCEL && dv > IMPACT_MIN_DV && dv < IMPACT_MAX_DV && this.coolT === 0) { impact = c01((dv - IMPACT_MIN_DV) / 16); this.coolT = 0.25; this.impacts++ }
    }
    this.pvx = f.vx; this.pvz = f.vz; this.had = true
    return { on: 1, gear: g, rpm, engineHz: engineHzFor(rpm), engineGain, engineCut, squeal, squealHz, echo: f.inTunnel ? 1 : 0, impact }
  }
}
/** `?carsound=1` turns the courser's voice on before Alex's yay (the M36 gate: proposed sounds are silent in play) */
export const carSoundFlag = (search: string) => new URLSearchParams(search).get('carsound') === '1'

// ── M338 s2: a PICKED recorded take in the courser's voice ─ the same model params drive a looped file instead of the synth ──
/** playback rate of a recorded engine loop: 0.6x at idle up to 1.9x at the shift point (the recording stands in for mid revs) */
export const REC_RATE_IDLE = 0.6, REC_RATE_SHIFT = 1.9
export const engineRateFor = (rpm: number) => REC_RATE_IDLE + (REC_RATE_SHIFT - REC_RATE_IDLE) * c01((rpm - CAR_IDLE_RPM) / (CAR_SHIFT_RPM - CAR_IDLE_RPM))
/** tyre loop rate: follows the synth's squeal pitch around its 2400 Hz centre */
export const squealRateFor = (hz: number) => Math.max(0.7, Math.min(1.4, hz / 2400))
/** the synth's layer levels are tuned for raw oscillators/noise; a normalised recording sits this much louder per unit, so a recorded
 *  layer is driven at level x REC_GAIN (engine 0.05..0.17 -> ~0.15..0.5). A feel number for Alex's look, not a measurement. */
export const REC_GAIN: Record<'engine' | 'squeal' | 'impact', number> = { engine: 3, squeal: 3, impact: 0.9 }

// ── M425 TERRAIN SWITCH (Alex 12-04) ─ one short sound when the wheels cross onto a different ground, never per frame ──
/** what the wheels are on: the drive code's own reading (continent page: the road kind under the car for grip, the ground
 *  layer off road: sand by the water, rock past a cart's grade, grass the rest). road / trail / pass all read as packed dirt. */
export type CourserSurface = 'paved' | 'dirt' | 'grass' | 'sand' | 'rock'
export const COURSER_SURFACES: readonly CourserSurface[] = ['paved', 'dirt', 'grass', 'sand', 'rock']
export function courserSurface(roadKind: 'paved' | 'road' | 'trail' | 'pass' | null, y: number, slope: number): CourserSurface {
  if (roadKind) return roadKind === 'paved' ? 'paved' : 'dirt'
  return y < 1.6 ? 'sand' : slope > 0.75 ? 'rock' : 'grass'   // the same cuts as the continent's groundLayer()
}
export const SURFACE_HOLD_S = 0.2       // a new surface must hold this long under the wheels (no chatter along a road's edge)
export const SURFACE_COOLDOWN_S = 0.6   // and at most one switch sound this often (a weave across a verge = one sound, not ten)
export const SURFACE_MIN_SPEED = 3      // m/s: rolling, not creeping
/** Debounced surface switches for one car. update() returns the NEW surface on the frame a switch is confirmed, else null.
 *  The first reading after getting in (or landing from the air) is taken silently; on foot it forgets the surface. */
export class SurfaceSwitch {
  cur: CourserSurface | null = null; private cand: CourserSurface | null = null; private held = 0; private cool = 0
  switches = 0
  update(o: { driving: boolean; surface: CourserSurface | null | undefined; speed: number; airborne: boolean; dt: number }): CourserSurface | null {
    const dt = Math.max(0, Math.min(0.1, o.dt))
    this.cool = Math.max(0, this.cool - dt)
    if (!o.driving || !o.surface) { this.cur = null; this.cand = null; this.held = 0; return null }
    if (o.airborne) { this.cand = null; this.held = 0; return null }   // in the air nothing touches; keep the last ground
    if (this.cur === null) { this.cur = o.surface; return null }
    if (o.surface === this.cur) { this.cand = null; this.held = 0; return null }
    if (o.surface !== this.cand) { this.cand = o.surface; this.held = 0 }
    this.held += dt
    if (this.held < SURFACE_HOLD_S) return null
    this.cur = o.surface; this.cand = null; this.held = 0
    if (Math.abs(o.speed) < SURFACE_MIN_SPEED || this.cool > 0) return null   // switched, quietly (too slow, or one just sounded)
    this.cool = SURFACE_COOLDOWN_S; this.switches++
    return o.surface
  }
}
/** the sounds.json row a switch onto `s` plays */
export const surfaceSoundId = (s: CourserSurface) => `courser-surface-${s}`
