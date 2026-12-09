// ── GAME SFX (BETA M36) ─ one registry, one AudioContext, a yay gate ───────────────────────────────────────────────────────
// `sounds.json` is the registry: every sound is proposed | yay | nay, and the GAME PLAYS ONLY `yay`. A proposed or nay sound is
// silent in play; Alex votes on /shimmer/dev/sounds (which POSTs /shimmer/save-sound-vote), and the vote is live at the next deploy.
// The synth recipes live here, in code, modelled on gun-sound.ts and played through ITS context and master bus (one AudioContext).
// Sounds are build/feel, not canon.
//
// ── STATUS (M298 audio inventory, 11-29) ── needed (an event that should sound; id + area + desc, NO source yet) -> proposed (a
// candidate exists, unvoted) -> yay | nay. play() sounds ONLY yay, so a `needed` row is silent and costs nothing. The owner page
// /shimmer/dev/sounds counts needed / proposed / yay / nay per area. music + ambience rows carry `place` (garden, wilds-<biome>,
// settlements, nyx, crucible, menus); `mood` stays blank until Alex/Magii write the music direction (nothing invented).
//
// ── CHEAP-AUDIO RULES (M298 s1 spec; s2 IMPLEMENTED: audio-engine.ts decides, run() below + music.ts apply. Sources: synth + CC0/CC-BY) ──
//  1. VOICE CAP 16-24 live voices at once. Over the cap, steal the quietest/oldest by priority (UI + own-gun > own-step > remote).
//  2. REMOTE PLAYERS (footsteps, guns, casts) go through one PannerNode, attenuated by distance and CULLED (no node made) past
//     ~28 m (station-sound HEAR_M is the same idea); never more than 2-3 remote voices per remote player per second.
//  3. BUFFERS DECODED ONCE: decodeAudioData per url once (samples map), shared by every voice; short SFX only. Lazy: a sound's
//     files load on its first request (or when its area loads), never the whole registry at boot.
//  4. MUSIC IS STREAMED, NEVER DECODED: an <audio> media element -> createMediaElementSource on the `music` bus; opus/ogg ~96 kbps;
//     one track at a time (a whole decoded track is ~30 MB of RAM). Lazy per area: fetch only the area you are in (+ the next).
//  5. CROSSFADE 3-5 s at area borders and day/night flips (day/night from the existing day-cycle clock); the combat layer fades
//     in/out over the area music; music RESTS 1-3 min between plays while the ambience bed keeps going.
//  6. AMBIENCE beds are always on per area (code-made or one looped stream); one bed + the water layer at a time, crossfaded.
//  7. No new AudioContext: everything goes through gun-sound's context + masterBus, buses sfx / ui / ambience / music (above).

import registry from './sounds.json'
import { audio, masterBus, noise } from './gun-sound'
import { VoicePool, RemoteGate, BufferCache, distanceLevel, type VoiceKind } from './audio-engine'
import { resolveTake, sourceOfFile, SYNTH, bespokeTake, takeOverrides, type Resolved } from './takes'

export type SoundStatus = 'needed' | 'proposed' | 'yay' | 'nay'
export type BusName = 'sfx' | 'ui' | 'ambience' | 'music'
export type AreaName = 'open' | 'glade' | 'town' | 'indoor'
export interface SoundLayer { files: string[]; chance: number; vol?: number }
export interface SoundRow { id: string; area: string; status: SoundStatus; note: string; desc?: string; /** absent on a `needed` row (nothing sourced yet) */ source?: 'synth' | 'cc0' | 'suno' | 'sonniss' | 'elevenlabs'; /** M338: the takes Alex picked / turned down (files, or 'synth' = the code voice); see ./takes.ts */ picks?: string[]; nays?: string[]; /** M298 s3: a music TRACK row's slot (music-garden-day...); the slot's playlist = its playing tracks */ slot?: string; /** music + ambience slots: where it plays (garden, wilds-woods, settlements, nyx, crucible, menus...) */ place?: string; /** optional one-line mood, ONLY when canon states one (M298: none invented) */ mood?: string; licence?: string; bus?: BusName; files?: string[]; layer?: SoundLayer; /** this sound's own level, 0..1 (default 1): Alex 11-19 'the player sounds come off too loud' -> movement 0.5 */ vol?: number; /** a batch of new takes for Alex's run-through (e.g. '12-02'): the sounds page lists the newest batch's pending rows first, as 'NEW <batch>' */ batch?: string }
export const SOUNDS = registry as unknown as SoundRow[]
export const statusOf = (id: string): SoundStatus | null => SOUNDS.find(s => s.id === id)?.status ?? null
export const BUSES: BusName[] = ['sfx', 'ui', 'ambience', 'music']
export const busOf = (r: SoundRow): BusName => r.bus ?? (r.area === 'ui' ? 'ui' : r.area === 'music' ? 'music' : r.area === 'ambience' ? 'ambience' : 'sfx')

export interface V3 { x: number; y: number; z: number }
export interface PlayOpts { vol?: number; pitch?: number; at?: V3; /** M298 s2: another player's sound (culled past REMOTE_RANGE, lowest steal priority) */ remote?: boolean; /** the remote player's id (rate limit) */ from?: string }
type Bus = { c: AudioContext; out: AudioNode; t: number; vol: number; pitch: number; /** latest stop time any node of this voice was given */ end: number }

// ── variation: a random variant (never the same twice running) + a small pitch/volume wobble ──
export const PITCH_WOBBLE = 0.04, VOL_WOBBLE = 0.1
/** index in [0,n), never `last` when n > 1. `rnd` is injectable for tests. */
export function pickVariant(n: number, last: number, rnd: () => number = Math.random): number {
  if (n <= 1) return 0
  if (last < 0 || last >= n) return Math.min(n - 1, Math.floor(rnd() * n))
  const i = Math.min(n - 2, Math.floor(rnd() * (n - 1))); return i >= last ? i + 1 : i
}
export function wobble(rnd: () => number = Math.random) { return { pitch: 1 + (rnd() * 2 - 1) * PITCH_WOBBLE, vol: 1 + (rnd() * 2 - 1) * VOL_WOBBLE } }
const lastPick = new Map<string, number>()
function nextFile(key: string, files: string[]): string | null {
  if (!files.length) return null
  const i = pickVariant(files.length, lastPick.get(key) ?? -1); lastPick.set(key, i); return files[i]
}

// ── mixer: buses under the master, persisted ──
const BUS_KEY = 'open:sfx-buses.v1'
const clamp01 = (v: number) => (Number.isFinite(v) ? Math.min(1, Math.max(0, v)) : 1)
let busVols: Record<BusName, number> | null = null
function vols() {
  if (!busVols) {
    busVols = { sfx: 1, ui: 1, ambience: 1, music: 1 }
    try { const j = JSON.parse(localStorage.getItem(BUS_KEY) ?? 'null'); if (j && typeof j === 'object') for (const b of BUSES) if (typeof j[b] === 'number') busVols[b] = clamp01(j[b]) } catch { /* fine */ }
  }
  return busVols
}
export const getBusVolume = (b: BusName) => vols()[b]
const busNodes: Partial<Record<BusName, GainNode>> = {}
export function setBusVolume(b: BusName, v: number) {
  const x = clamp01(v); vols()[b] = x
  const n = busNodes[b]; if (n) n.gain.value = x
  try { localStorage.setItem(BUS_KEY, JSON.stringify(vols())) } catch { /* fine */ }
}
function busNode(c: AudioContext, m: AudioNode, b: BusName): AudioNode {
  let n = busNodes[b]
  if (!n) { n = c.createGain(); n.gain.value = vols()[b]; n.connect(m); busNodes[b] = n }
  return n
}

/** The ambience bus input, for ambience.ts (one mixer, one context). */
export const ambienceBus = (c: AudioContext, m: AudioNode): AudioNode => busNode(c, m, 'ambience')
/** The music bus input, for music.ts (M298 s2). */
export const musicBus = (c: AudioContext, m: AudioNode): AudioNode => busNode(c, m, 'music')
/** The sfx bus input, for the courser's continuous voice (M321: open/courser-audio.ts). Same mixer slider as every other sfx. */
export const sfxBus = (c: AudioContext, m: AudioNode): AudioNode => busNode(c, m, 'sfx')

// ── space: a short generated reverb send per area (decaying noise, no files) ──
const AREAS: Record<AreaName, { secs: number; send: number }> = { open: { secs: 0.2, send: 0.03 }, glade: { secs: 0.9, send: 0.16 }, town: { secs: 0.6, send: 0.18 }, indoor: { secs: 0.45, send: 0.28 } }
let area: AreaName = 'open'
let verb: { conv: ConvolverNode; send: GainNode } | null = null
const irCache = new Map<AreaName, AudioBuffer>()
function impulse(c: AudioContext, a: AreaName): AudioBuffer {
  let b = irCache.get(a); if (b) return b
  const n = Math.max(1, Math.floor(c.sampleRate * AREAS[a].secs)); b = c.createBuffer(2, n, c.sampleRate)
  for (let ch = 0; ch < 2; ch++) { const d = b.getChannelData(ch); for (let i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / n, 2.5) }
  irCache.set(a, b); return b
}
function reverb(c: AudioContext, m: AudioNode) {
  if (!verb && typeof c.createConvolver === 'function') {
    const conv = c.createConvolver(), send = c.createGain(); conv.buffer = impulse(c, area); send.gain.value = AREAS[area].send
    send.connect(conv); conv.connect(m); verb = { conv, send }
  }
  return verb
}
/** Pick the room: a short reverb send mixed lightly. `open` is almost dry. */
export function setArea(a: AreaName) {
  if (!AREAS[a]) return
  area = a
  const c = audio(); if (!c || !verb) return
  try { verb.conv.buffer = impulse(c, a); verb.send.gain.value = AREAS[a].send } catch { /* fine */ }
}
export const currentArea = () => area

// ── distance + pan ──
let lpos: V3 = { x: 0, y: 0, z: 0 }
/** Once per frame: where the listener is and which way it faces. */
export function setListener(pos: V3, forward: V3) {
  lpos = pos
  const c = audio(); if (!c) return
  try {
    const l = c.listener as AudioListener & { positionX?: AudioParam }
    if (l.positionX) { l.positionX.value = pos.x; l.positionY.value = pos.y; l.positionZ.value = pos.z; l.forwardX.value = forward.x; l.forwardY.value = forward.y; l.forwardZ.value = forward.z; l.upX.value = 0; l.upY.value = 1; l.upZ.value = 0 }
    else if (l.setPosition) { l.setPosition(pos.x, pos.y, pos.z); l.setOrientation(forward.x, forward.y, forward.z, 0, 1, 0) }
  } catch { /* fine */ }
}
/** lowpass cutoff for a distance: open at 0, closing towards ~900 Hz. */
export const lowpassFor = (d: number) => Math.max(900, 18000 / (1 + d / 12))

/** Build the per-voice chain and return its input. 2D (no `at`) goes straight to the bus. */
function voiceInput(c: AudioContext, m: AudioNode, bus: BusName, at: V3 | undefined, tail: GainNode): AudioNode {
  const bn = busNode(c, m, bus)
  tail.connect(bn)
  const rv = bus === 'sfx' || bus === 'ambience' ? reverb(c, m) : null
  if (rv) tail.connect(rv.send)
  if (!at) return tail
  const d = Math.hypot(at.x - lpos.x, at.y - lpos.y, at.z - lpos.z)
  const lp = c.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = lowpassFor(d); lp.Q.value = 0.5
  const head: AudioNode = lp
  if (typeof c.createPanner === 'function') {
    const p = c.createPanner()
    try { p.panningModel = 'HRTF' } catch { try { p.panningModel = 'equalpower' } catch { /* fine */ } }
    p.distanceModel = 'inverse'; p.refDistance = 4; p.rolloffFactor = 1; p.maxDistance = 80
    if (p.positionX) { p.positionX.value = at.x; p.positionY.value = at.y; p.positionZ.value = at.z } else p.setPosition?.(at.x, at.y, at.z)
    lp.connect(p); p.connect(tail)
  } else lp.connect(tail)
  return head
}

// ── recorded samples: fetched + decoded lazily, cached per url, a failure is silent ──
// M298 s2 rule 3: BufferCache = one fetch + decode per url, ever; every voice shares the AudioBuffer
let cacheCtx: AudioContext | null = null
const samples = new BufferCache<AudioBuffer>(url => fetch(url).then(r => { if (!r.ok) throw new Error(String(r.status)); return r.arrayBuffer() }).then(b => cacheCtx!.decodeAudioData(b)))
function load(c: AudioContext, url: string) { cacheCtx = c; samples.warm(url) }
/** Warm the cache for a row so its first play is not silent. Never throws, never blocks. */
export function preload(id: string) {
  const r = SOUNDS.find(s => s.id === id), c = audio(); if (!r || !c) return
  for (const f of [...(resolveTake(r, !!RECIPES[id])?.files ?? []), ...(r.layer?.files ?? [])]) load(c, f)
}
export const sampleState = (url: string) => samples.state(url)
/** M338 s2: the take a bespoke voice module (courser, radio static, ambience beds) plays for row `id` (see takes.ts bespokeTake);
 *  honours a check's `?take=<id>:<key>` read-only override. */
let overrides: Map<string, string[]> | null = null
export function bespoke(id: string): Resolved {
  if (!overrides) { try { overrides = takeOverrides(window.location.search) } catch { overrides = new Map() } }   // no window (tests, server): none
  return bespokeTake(SOUNDS.find(s => s.id === id), overrides.get(id))
}
/** M338 s2: a recorded take's decoded buffer, through the ONE shared cache (rule 3): ready() waits for it, now() is null until loaded */
export const takeBuffer = { ready: (c: AudioContext, url: string) => { cacheCtx = c; return samples.ready(url) }, now: (c: AudioContext, url: string) => { cacheCtx = c; return samples.get(url) } }
function sample(b: Bus, url: string, vol: number) {
  cacheCtx = b.c
  const s = samples.get(url)   // not loaded yet: starts the one load, silent this time, ready next
  if (!s) return
  b.end = Math.max(b.end, b.t + s.duration / Math.max(0.1, b.pitch))
  const src = b.c.createBufferSource(), g = b.c.createGain(); src.buffer = s; src.playbackRate.value = b.pitch; g.gain.value = b.vol * vol
  src.connect(g).connect(b.out); src.start(b.t)
}

function env(g: GainNode, t: number, peak: number, attack: number, decay: number) {
  g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(Math.max(peak, 0.0002), t + attack); g.gain.exponentialRampToValueAtTime(0.0001, t + attack + decay)
}
/** a filtered noise burst */
function puff(b: Bus, type: BiquadFilterType, freq: number, q: number, gain: number, attack: number, decay: number, at = 0) {
  const t = b.t + at, s = b.c.createBufferSource(); s.buffer = noise(b.c)
  const f = b.c.createBiquadFilter(); f.type = type; f.frequency.value = freq * b.pitch; f.Q.value = q
  const g = b.c.createGain(); env(g, t, gain * b.vol, attack, decay)
  s.connect(f).connect(g).connect(b.out); s.start(t, Math.random()); s.stop(t + attack + decay + 0.05); b.end = Math.max(b.end, t + attack + decay + 0.05)
}
/** a pitched tone, optionally gliding */
function tone(b: Bus, type: OscillatorType, from: number, to: number, gain: number, attack: number, decay: number, at = 0) {
  const t = b.t + at, o = b.c.createOscillator(), g = b.c.createGain()
  o.type = type; o.frequency.setValueAtTime(from * b.pitch, t); o.frequency.exponentialRampToValueAtTime(Math.max(to * b.pitch, 10), t + attack + decay)
  env(g, t, gain * b.vol, attack, decay); o.connect(g).connect(b.out); o.start(t); o.stop(t + attack + decay + 0.05); b.end = Math.max(b.end, t + attack + decay + 0.05)
}

const RECIPES: Record<string, (b: Bus) => void> = {
  'step-grass': b => { puff(b, 'bandpass', 1400, 0.7, 0.09, 0.006, 0.07); puff(b, 'lowpass', 350, 0.7, 0.06, 0.003, 0.05) },   // r2: softer (Alex)
  'step-stone': b => { tone(b, 'triangle', 2600, 2300, 0.12, 0.001, 0.025); puff(b, 'highpass', 4000, 1, 0.06, 0.001, 0.012); tone(b, 'triangle', 2100, 1900, 0.09, 0.001, 0.022, 0.04) },   // r2: domino click-clack (Alex)
  'step-wood': b => { tone(b, 'sine', 130, 65, 0.26, 0.002, 0.12); puff(b, 'bandpass', 320, 4, 0.12, 0.002, 0.1); tone(b, 'sawtooth', 210, 260, 0.018, 0.03, 0.14, 0.05) },   // r2: hollow thud + soft creak (Alex)
  'jump': b => { tone(b, 'sine', 95, 50, 0.3, 0.002, 0.09); puff(b, 'lowpass', 500, 0.6, 0.28, 0.003, 0.11); puff(b, 'bandpass', 900, 0.7, 0.1, 0.03, 0.16, 0.03); puff(b, 'bandpass', 2200, 0.7, 0.06, 0.04, 0.14, 0.05) },   // r3: heavier push-off thump + a body swish (r2 + recorded nay)
  // r6 candidates (Alex 11-19 PM after playtest: jump + double jump need another go); a winner merges into 'jump' / 'air-jump'
  'cand-jump-hop': b => { tone(b, 'sine', 140, 80, 0.22, 0.002, 0.06); puff(b, 'lowpass', 700, 0.7, 0.12, 0.002, 0.05); tone(b, 'sine', 260, 480, 0.05, 0.01, 0.1, 0.02); puff(b, 'bandpass', 1800, 0.8, 0.07, 0.01, 0.1, 0.02) },
  'cand-air-jump-spark': b => { puff(b, 'bandpass', 2000, 0.7, 0.12, 0.01, 0.16); tone(b, 'sine', 880, 1100, 0.05, 0.004, 0.12, 0.03); tone(b, 'sine', 1320, 1660, 0.04, 0.004, 0.14, 0.07) },
  'cand-air-jump-puff': b => { puff(b, 'lowpass', 450, 0.6, 0.2, 0.004, 0.12); tone(b, 'sine', 200, 420, 0.07, 0.01, 0.14); puff(b, 'bandpass', 1200, 0.6, 0.06, 0.02, 0.12, 0.04) },
  'air-jump': b => { puff(b, 'bandpass', 1600, 0.6, 0.16, 0.015, 0.2); tone(b, 'sine', 330, 620, 0.07, 0.01, 0.16); puff(b, 'lowpass', 700, 0.6, 0.12, 0.004, 0.08) },   // new 11-19: double jump = an airy whoosh up + a soft kick
  'slide': b => { puff(b, 'bandpass', 2400, 0.6, 0.16, 0.02, 0.5); puff(b, 'bandpass', 1100, 0.5, 0.12, 0.03, 0.42, 0.04); puff(b, 'lowpass', 420, 0.6, 0.1, 0.01, 0.3) },   // new 11-19: grassy swoosh fading as the slide bleeds off
  'land': b => { tone(b, 'sine', 120, 60, 0.16, 0.002, 0.08); puff(b, 'lowpass', 700, 0.5, 0.26, 0.012, 0.22); puff(b, 'bandpass', 1100, 0.6, 0.08, 0.02, 0.18, 0.03) },   // r2: pushing dirt (Alex)
  'hit-axe-tree': b => { tone(b, 'triangle', 220, 80, 0.34, 0.001, 0.09); puff(b, 'highpass', 3500, 1, 0.18, 0.001, 0.02); puff(b, 'bandpass', 1300, 1.6, 0.2, 0.001, 0.045) },   // r2: sharper (Alex)
  'hit-prune-tree': b => { puff(b, 'highpass', 3200, 1, 0.14, 0.001, 0.04); puff(b, 'bandpass', 2200, 1, 0.12, 0.003, 0.12, 0.03) },
  'hit-pick-crystal': b => { tone(b, 'triangle', 1900, 1700, 0.18, 0.001, 0.14); puff(b, 'highpass', 5000, 1, 0.1, 0.001, 0.03) },
  'hit-prospect-crystal': b => { tone(b, 'sine', 2400, 2300, 0.14, 0.001, 0.3); tone(b, 'sine', 3100, 3000, 0.07, 0.001, 0.22); puff(b, 'highpass', 6000, 1, 0.06, 0.001, 0.02) },
  'pickup-grey-matter': b => { tone(b, 'sine', 300, 340, 0.16, 0.01, 0.09); tone(b, 'sine', 420, 440, 0.1, 0.01, 0.1, 0.05) },
  'pickup-item': b => { tone(b, 'triangle', 660, 680, 0.14, 0.004, 0.07); tone(b, 'triangle', 990, 1000, 0.12, 0.004, 0.1, 0.07) },
  'ui-tap': b => { tone(b, 'sine', 1300, 1100, 0.1, 0.001, 0.03) },
  'ui-panel-open': b => { puff(b, 'bandpass', 900, 1, 0.09, 0.03, 0.1); tone(b, 'sine', 400, 700, 0.06, 0.02, 0.1) },
  'ui-panel-close': b => { puff(b, 'bandpass', 1300, 1, 0.08, 0.02, 0.09); tone(b, 'sine', 700, 380, 0.06, 0.015, 0.09) },
  // batch 2 (11-19, proposed): Hollows, Morel, the gem
  'hollow-windup': b => { puff(b, 'bandpass', 500, 1.2, 0.05, 0.36, 0.1); puff(b, 'bandpass', 1400, 1.5, 0.03, 0.4, 0.08); tone(b, 'sine', 70, 120, 0.1, 0.38, 0.1) },   // a gather: the suck-in rises over the shambler's 0.45 s windup
  'hollow-hit': b => { tone(b, 'sine', 150, 70, 0.22, 0.002, 0.1); puff(b, 'lowpass', 600, 0.8, 0.2, 0.002, 0.09); puff(b, 'bandpass', 1700, 2, 0.06, 0.002, 0.05, 0.015) },   // wet thud, no ring (goop, not metal)
  'hollow-disperse': b => { puff(b, 'bandpass', 1800, 0.8, 0.12, 0.01, 0.55); puff(b, 'lowpass', 400, 0.7, 0.14, 0.005, 0.3); for (const [f, at] of [[520, 0.08], [760, 0.17], [430, 0.27], [640, 0.38]]) tone(b, 'sine', f, f * 1.6, 0.05, 0.003, 0.05, at) },   // falls apart: a hiss + bubbly pops
  'course-buzzer': b => { tone(b, 'square', 196, 192, 0.09, 0.006, 0.55); tone(b, 'sawtooth', 98, 96, 0.06, 0.006, 0.55) },   // M432 s6: the course's start buzzer, low and flat
  'morel-chime': b => { tone(b, 'sine', 1319, 1319, 0.07, 0.004, 0.35); tone(b, 'sine', 2637, 2637, 0.02, 0.004, 0.2); tone(b, 'sine', 1976, 1976, 0.06, 0.004, 0.45, 0.09) },   // E6 then B6, glassy, small
  'gem-pulse': b => { tone(b, 'sine', 2350, 2200, 0.035, 0.002, 0.06) },   // one tiny glass tick: it rides every shot, so it must sit UNDER the gun
  // M59 THE MANA SKIN (11-21, proposed): the pop = a whip-crack (a hard high snap + a falling crack) with glass falling off it;
  // the tick = one soft glassy note per blow the skin swallows, small enough to ride a fight
  'rin-splash': b => { puff(b, 'lowpass', 900, 0.9, 0.5, 0.002, 0.12); puff(b, 'bandpass', 2600, 1.4, 0.3, 0.004, 0.22, 0.02); tone(b, 'sine', 220, 90, 0.12, 0.002, 0.1) },   // M90: a wet slap and spray (proposed)
  'mana-skin-pop': b => { puff(b, 'highpass', 2800, 0.7, 0.55, 0.0006, 0.03); tone(b, 'square', 2600, 260, 0.1, 0.0005, 0.045); puff(b, 'bandpass', 4800, 2.5, 0.2, 0.001, 0.14, 0.008); for (const [f, at] of [[3300, 0.03], [2700, 0.07], [3900, 0.1], [2400, 0.15]]) tone(b, 'sine', f, f * 0.96, 0.05, 0.001, 0.09, at) },
  'mana-skin-tick': b => { tone(b, 'sine', 2900, 2760, 0.07, 0.002, 0.1); tone(b, 'sine', 4350, 4300, 0.025, 0.002, 0.06) },
  // M99 STATION WORKING (11-23, proposed): one PHRASE (~2 s) per call; the station driver (ather/station-sound.ts) repeats it
  // every PHRASE_MS while a carpentry / stonemason bench is crafting, positional, and a sting plays when a run lands.
  'work-carp-saw': b => { for (const [at, f] of [[0, 1700], [0.4, 1300], [0.8, 1700], [1.2, 1300]]) { puff(b, 'bandpass', f, 1.1, 0.07, 0.12, 0.2, at); puff(b, 'highpass', 4200, 0.8, 0.02, 0.1, 0.18, at) } for (const at of [1.75, 1.95]) { tone(b, 'sine', 190, 95, 0.12, 0.002, 0.08, at); puff(b, 'bandpass', 720, 2.5, 0.08, 0.002, 0.05, at) } },   // four saw strokes (push / pull), two mallet taps
  'work-carp-plane': b => { for (const at of [0, 0.7]) { puff(b, 'highpass', 2600, 0.6, 0.06, 0.05, 0.42, at); puff(b, 'bandpass', 900, 0.8, 0.03, 0.08, 0.3, at) } tone(b, 'sawtooth', 240, 300, 0.012, 0.05, 0.18, 1.35); for (const at of [1.6, 1.85, 2.05]) { tone(b, 'sine', 230, 110, 0.1, 0.002, 0.07, at); puff(b, 'bandpass', 820, 2.5, 0.06, 0.002, 0.04, at) } },   // plane shavings, a soft creak, three light taps
  'work-mason-chisel': b => { for (const at of [0, 0.34, 0.68, 1.15]) { tone(b, 'triangle', 2500, 2100, 0.07, 0.001, 0.05, at); puff(b, 'highpass', 4500, 1, 0.05, 0.001, 0.025, at); tone(b, 'sine', 160, 90, 0.06, 0.002, 0.05, at) } puff(b, 'bandpass', 3200, 0.7, 0.03, 0.05, 0.35, 1.45); puff(b, 'bandpass', 5200, 0.9, 0.015, 0.04, 0.25, 1.55) },   // chisel on stone x4, then a little grit falling
  'work-mason-rasp': b => { for (const at of [0, 0.75]) { puff(b, 'bandpass', 1500, 1.4, 0.06, 0.15, 0.4, at); puff(b, 'bandpass', 3800, 1.2, 0.025, 0.12, 0.35, at) } for (const at of [1.6, 1.85]) { tone(b, 'triangle', 1500, 1300, 0.06, 0.001, 0.05, at); tone(b, 'sine', 130, 80, 0.08, 0.002, 0.07, at) } },   // a stone rubbed smooth (two rasps), two set-down knocks
  'work-done-wood': b => { tone(b, 'sine', 210, 120, 0.12, 0.002, 0.08); tone(b, 'sine', 240, 140, 0.1, 0.002, 0.08, 0.12); tone(b, 'triangle', 660, 680, 0.07, 0.004, 0.18, 0.22); tone(b, 'triangle', 990, 1000, 0.06, 0.004, 0.25, 0.32) },   // tok-tok, a small bright two-note
  // M321 COURSER (11-30, proposed): the driving voice is CONTINUOUS (open/courser-audio.ts drives it from the car each frame);
  // these are the review page's short auditions of each layer. In play it is gated: yay here, or ?carsound=1 to try it. M425: the wind layer is removed.
  'courser-engine': b => { for (const [f0, f1, at] of [[32, 200, 0], [120, 205, 0.55], [150, 210, 1.05]]) { tone(b, 'sawtooth', f0, f1, 0.07, 0.05, 0.45, at); tone(b, 'square', f0 / 2, f1 / 2, 0.035, 0.05, 0.45, at) } },   // 1st-2nd-3rd: climb, shift, climb
  'courser-tyre-squeal': b => { puff(b, 'bandpass', 2600, 7, 0.2, 0.06, 0.7); puff(b, 'bandpass', 3400, 9, 0.08, 0.08, 0.6, 0.05) },
  'courser-impact': b => { tone(b, 'sine', 95, 38, 0.4, 0.002, 0.22); puff(b, 'lowpass', 500, 0.8, 0.32, 0.002, 0.16); puff(b, 'bandpass', 1500, 1.2, 0.08, 0.002, 0.08, 0.01) },
  'work-done-stone': b => { tone(b, 'triangle', 1600, 1400, 0.08, 0.001, 0.06); tone(b, 'sine', 140, 80, 0.1, 0.002, 0.08); tone(b, 'sine', 784, 784, 0.06, 0.004, 0.25, 0.18); tone(b, 'sine', 1175, 1175, 0.05, 0.004, 0.32, 0.28) },   // a stone set down, a small glassy two-note
}

/** returns the voice's stop (M499: the review page stops the take it is playing), or null when nothing sounded */
function run(id: string, o: PlayOpts, given?: SoundRow): { stop: () => void; end: number } | null {
  const row = given ?? SOUNDS.find(s => s.id === id); if (!row) return null
  const t = resolveTake(row, !!RECIPES[id]); if (!t) return null   // M338: the PICKED take (or the pre-M338 default when none is picked)
  const files = t.files ?? null, r = t.synth ? RECIPES[id] : null
  if (!files && !r) return null
  const c = audio(), m = masterBus(); if (!c || !m) return null
  try {
    // M298 s2 rules 1-2: decide BEFORE any node exists. A culled remote sound or a refused voice costs nothing.
    const now = c.currentTime
    if (!gate.hear(lpos, o.at, !!o.remote, now, o.from)) return null
    const bus = busOf(row), kind: VoiceKind = bus === 'ui' ? 'ui' : o.remote ? 'remote' : 'own'
    const w = wobble(), vol = (o.vol ?? 1) * (row.vol ?? 1) * w.vol
    const level = vol * (o.at ? distanceLevel(Math.hypot(o.at.x - lpos.x, o.at.y - lpos.y, o.at.z - lpos.z)) : 1)
    if (!pool.admit(kind, level, now)) return null
    const tail = c.createGain(), out = voiceInput(c, m, bus, o.at, tail)
    const b: Bus = { c, out, t: now + 0.003, vol, pitch: (o.pitch ?? 1) * w.pitch, end: now }
    if (r) r(b)
    else {
      const f = nextFile(id, files!); if (f) sample(b, f, 1)
      const L = row.layer
      // M338b: the layer (a Kenney chop / cloth over the take) sounds only under a take of its own source, never over another source's take
      if (L && f && layerFits(f, L.files) && Math.random() < L.chance) { const lf = nextFile(id + '#layer', L.files); if (lf) sample(b, lf, L.vol ?? 1) }
    }
    if (b.end <= now) { try { tail.disconnect() } catch { /* fine */ } return null }   // nothing sounded (a sample still loading): no voice held
    voicesMade++
    const v = { kind, level, start: now, end: b.end, id, stop: () => { try { tail.gain.cancelScheduledValues(c.currentTime); tail.gain.setTargetAtTime(0, c.currentTime, 0.01); setTimeout(() => { try { tail.disconnect() } catch { /* fine */ } }, 80) } catch { /* fine */ } } }
    pool.add(v)
    return { stop: () => { v.end = 0; v.stop() }, end: b.end }   // end 0 = the pool drops it at its next prune
  } catch { /* a sound never breaks the game */ }
  return null
}
const pool = new VoicePool(), gate = new RemoteGate()
let voicesMade = 0
/** Play a sound IN THE GAME. Only a `yay` sound makes noise; proposed and nay are silent. `at` = positional (3D); none = 2D. */
/** probe for checks (sfx-check.mts): how many times each yay id was played this page */
const played: Record<string, number> = {}
/** every request the game made, yay or not (M59: a check can count a PROPOSED sound, which stays silent, by this) */
const asked: Record<string, number> = {}
if (typeof window !== 'undefined') (window as unknown as { __sfx?: object }).__sfx = { played: () => ({ ...played }), asked: () => ({ ...asked }),
  auditionState: () => auditionState(), /** M298 s2: the cheap-audio engine, for checks */ play: (id: string, o?: PlayOpts) => play(id, o), engine: () => { const c = audio(); return { live: pool.count(c?.currentTime ?? 0), cap: pool.cap, stolen: pool.stolen, refused: pool.refused, culled: gate.culled, made: voicesMade, decodes: samples.decodes, listener: { ...lpos } } } }
/** M338b: a layer joins a take only when they share a source (no mixed sources unless Alex picked them) */
export const layerFits = (take: string, layer: string[]) => layer.every(l => sourceOfFile(l) === sourceOfFile(take))
/** M338: which take the game plays for a row (read-only; the page and checks use it): 'synth' or the file list a variant is drawn from */
export function resolveRow(row: SoundRow): string[] { const t = resolveTake(row, !!RECIPES[row.id]); return !t ? [] : t.synth ? [SYNTH] : t.files }
export const hasVoice = (id: string) => !!RECIPES[id]
export function play(id: string, opts: PlayOpts = {}) { asked[id] = (asked[id] ?? 0) + 1; if (statusOf(id) === 'yay') { played[id] = (played[id] ?? 0) + 1; run(id, opts) } }
/** The review page's play button: sounds regardless of status. Never call from the game.
 *  BUG 11-30 (Alex: "the play button doesnt seem to be working"): a recorded row's FIRST press only started the load (run()'s
 *  sample() is silent until decoded) and a row the page got from the live route but the bundle lacks found nothing. So: the page
 *  passes its own row, and a recorded row waits for its files' one load, then plays. Returns when it has sounded (or given up). */
export async function audition(id: string, given?: SoundRow, key: string = id): Promise<void> {
  const r = given ?? SOUNDS.find(x => x.id === id)
  // M499 (Alex 12-07, 8 s takes stacked): ONE audition at a time, page-wide. A press stops whatever is playing; a second press of
  // the take that is playing only stops it. `key` names the take (a row's game Play = its id; a take's Play = id + take key).
  const again = auditionKey === key && auditionSounding()
  stopAudition()
  if (again) return
  const gen = ++auditionGen
  // M298 s3: a music track is STREAMED here too (a media element, never decoded)
  const t = r ? resolveTake(r, !!RECIPES[id]) : null
  if (r?.area === 'music' && t?.files?.length && typeof Audio !== 'undefined') {
    const el = new Audio(t.files[0]); el.dataset.id = id; el.volume = getBusVolume('music'); void el.play().catch(() => {}); auditionEl = el; auditionKey = key
    return
  }
  if (r && t?.files?.length) {
    const c = audio(); if (!c) return   // made + resumed inside the click (the gesture), before the await
    cacheCtx = c
    await Promise.all([...t.files, ...(r.layer?.files ?? [])].map(f => samples.ready(f)))
    if (gen !== auditionGen) return   // another press came while this take loaded: it no longer plays
  }
  const v = run(id, {}, r)
  if (v) { auditionStop = v.stop; auditionKey = key; auditionUntil = v.end }
}
let auditionEl: HTMLAudioElement | null = null, auditionStop: (() => void) | null = null, auditionKey: string | null = null, auditionUntil = 0, auditionGen = 0, auditionStops = 0
function auditionSounding(): boolean {
  if (auditionEl) return !auditionEl.paused && !auditionEl.ended
  if (!auditionStop) return false
  const c = audio()
  return !!c && c.currentTime < auditionUntil
}
/** M499: stop the review page's audition (whatever take is playing) */
export function stopAudition() {
  auditionGen++
  if (auditionEl || auditionStop) auditionStops++
  auditionEl?.pause(); auditionEl = null
  auditionStop?.(); auditionStop = null
  auditionKey = null
}
/** M499 probe for checks: which take the page is auditioning, and how many it has stopped */
export const auditionState = () => ({ key: auditionSounding() ? auditionKey : null, stops: auditionStops })
/** M338: the review page's per-take Play: sounds ONE take of the row (a file, or SYNTH = the code voice), whatever is picked */
export const auditionTake = (id: string, row: SoundRow, key: string) => audition(id, { ...row, picks: [key], nays: undefined }, `${id}|${key}`)

// ── the walker's feet: footsteps on the step cadence, jump and land on the air edge ──
/** The surface underfoot. ⚠ The walker's world (LocoWorld) knows floor height and water, not what the floor is made of, so
 *  this is grass everywhere until a surface query exists. */
export type Surface = 'grass' | 'stone' | 'wood'
export const surfaceUnder = (): Surface => 'grass'
export const STRIDE = 1.9   // metres of ground covered per footfall
let strideLeft = STRIDE, wasAir = false
export interface FeetState { px: number; pz: number; hvx: number; hvz: number; vy: number; airborne: boolean; swimming?: boolean; sliding?: boolean; justAirJumped?: boolean }
let wasSliding = false
/** One call per walker frame, after the locomotion tick. */
export function tickFeet(lc: FeetState, dt: number, surface: Surface = surfaceUnder()) {
  const air = lc.airborne && !lc.swimming
  if (air && !wasAir && lc.vy > 0) play('jump')
  if (lc.justAirJumped) play('air-jump')   // the double jump (one-tick edge from locomotion)
  if (!air && wasAir) { play('land'); strideLeft = STRIDE }
  wasAir = air
  if (lc.sliding && !wasSliding) play('slide')   // the slide's start; no footsteps while it lasts
  wasSliding = !!lc.sliding
  if (air || lc.swimming || lc.sliding) return
  const sp = Math.hypot(lc.hvx, lc.hvz)
  if (sp < 0.5) { strideLeft = Math.min(strideLeft, STRIDE * 0.5); return }
  strideLeft -= sp * dt
  if (strideLeft <= 0) { strideLeft += STRIDE; play(`step-${surface}`, { pitch: 0.94 + Math.random() * 0.12 }) }
}
