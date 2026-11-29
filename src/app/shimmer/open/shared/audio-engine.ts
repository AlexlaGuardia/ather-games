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
    try { void this.load(url).then(b => { this.m.set(url, b) }, () => { this.m.set(url, 'fail') }) } catch { this.m.set(url, 'fail') }
  }
  state(url: string): 'none' | 'loading' | 'fail' | 'ready' { const s = this.m.get(url); return s === undefined ? 'none' : s === 'loading' ? 'loading' : s === 'fail' ? 'fail' : 'ready' }
}

// ── MUSIC (rules 4-5) ──
export const XFADE_S = 4            // area border / day-night crossfade (Alex: 3-5 s)
export const COMBAT_IN_S = 1.5, COMBAT_OUT_S = 3
export const REST_MIN_S = 60, REST_MAX_S = 180   // music rests 1-3 min between plays; ambience keeps going
export interface MusicScene { place: string | null; night: boolean; combat: boolean }
export type MusicOp =
  | { op: 'start'; slot: string; url: string; fade: number; loop: boolean; layer: 'area' | 'combat' }
  | { op: 'stop'; slot: string; fade: number; layer: 'area' | 'combat' }
/** the area slot for a scene (sounds.json ids: music-<place>-day|night, music-menus) */
export const areaSlot = (s: MusicScene) => (s.place ? (s.place === 'menus' ? 'music-menus' : `music-${s.place}-${s.night ? 'night' : 'day'}`) : null)
export const combatSlot = (s: MusicScene) => (s.place && s.place !== 'menus' ? `music-${s.place}-combat` : null)

export class MusicPlan {
  phase: 'idle' | 'playing' | 'resting' = 'idle'
  current: string | null = null
  combat: string | null = null
  restUntil = 0
  constructor(private src: (slot: string) => string | null, private rnd: () => number = Math.random) {}
  /** what to do now; the adapter turns ops into media elements + gain ramps */
  update(now: number, s: MusicScene): MusicOp[] {
    const ops: MusicOp[] = []
    const want = areaSlot(s), url = want ? this.src(want) : null
    if (this.phase === 'resting' && now >= this.restUntil) this.phase = 'idle'
    if (this.phase === 'idle' && want && url) { ops.push({ op: 'start', slot: want, url, fade: XFADE_S, loop: false, layer: 'area' }); this.phase = 'playing'; this.current = want }
    else if (this.phase === 'playing' && want !== this.current) {
      ops.push({ op: 'stop', slot: this.current!, fade: XFADE_S, layer: 'area' })
      if (want && url) { ops.push({ op: 'start', slot: want, url, fade: XFADE_S, loop: false, layer: 'area' }); this.current = want }
      else { this.current = null; this.phase = 'idle' }   // the new area has no music: fade to silence, no rest owed
    }
    // the combat layer: over the area music (or alone in a rest), looped while the fight lasts
    const cw = s.combat ? combatSlot(s) : null, curl = cw ? this.src(cw) : null
    const cWant = cw && curl ? cw : null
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
