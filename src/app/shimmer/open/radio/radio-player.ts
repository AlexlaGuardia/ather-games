// ── THE COURSER RADIO, PLAYED (BETA M332) ── the client half of radio.ts: the tuner (T), the voice + static on the music bus, the store
// the HUD reads. GATE: everything here is off unless ?radio=1 is on the URL (Alex's look) or the three host rows in sounds.json are
// yay (M36: the game plays only yay; ?radio=1 = try it before the vote, as ?carsound=1 does for the courser's voice).
// The Driver (continent/page.tsx) calls tickRadio every frame with whether the keeper is in the courser and the kind of the nearest
// road; on foot the radio is silent and its HUD is gone. One <audio> element for the host (short mp3s, public/open/radio) and one for
// a track's take (none downloaded yet), each through createMediaElementSource on gun-sound's one AudioContext, music bus.
import { audio, masterBus, noise } from '../shared/gun-sound'
import { musicBus, statusOf, bespoke, takeBuffer } from '../shared/sfx'
import { setMusicDuck, musicDuck } from '../shared/music'
import { dayProgress, getPhase } from '../../engine/day-cycle'
import { setAt, SET_STARTS } from '../continent/concerts'
import { ALBUMS } from '../shared/sorbz'
import { STUDIOS, STATIC_BELOW, duckTarget, hostLine, nextTune, playlist, receptionAt, spotAt, voiceKey, type HostLine, type Stage, type Track } from './radio'
import VOICES from './voices.json'

export const RADIO_KEY = 'KeyT'
export const HOST_ROWS = STUDIOS.map(s => `radio-host-${s.id}`)
export const radioFlag = (search: string) => new URLSearchParams(search).get('radio') === '1'
let enabled: boolean | null = null
export function radioOn(): boolean {
  if (enabled === null) enabled = typeof window !== 'undefined' && (radioFlag(window.location.search) || HOST_ROWS.every(r => statusOf(r) === 'yay'))
  return enabled
}

const LISTS: Track[][] = STUDIOS.map(s => playlist(s, ALBUMS))
const HAVE = new Set<string>(VOICES as string[])
const stage: Stage = { setAt: h => setAt(h), starts: SET_STARTS }
const clock = (ms: number) => { const p = dayProgress(ms); return { hour: p * 24, night: getPhase(p) === 'night' } }

export interface RadioState {
  driving: boolean; tune: number; tuning: boolean
  station: string | null; host: string | null; blurb: string | null
  track: Track | null; talk: boolean; block: number; line: HostLine | null
  reception: number; static: boolean
  /** the host's voice file for this break exists and is playing / was played */
  voiced: boolean
}
let st: RadioState = { driving: false, tune: 0, tuning: false, station: null, host: null, blurb: null, track: null, talk: false, block: -1, line: null, reception: 1, static: false, voiced: false }
const subs = new Set<() => void>()
export const subscribeRadio = (f: () => void) => { subs.add(f); return () => { subs.delete(f) } }
export const radioState = () => st
const publish = (n: RadioState) => { if (JSON.stringify(n) !== JSON.stringify(st)) { st = n; subs.forEach(f => f()) } }

// ── the tuner ──
let tunedAt = -1e9, blurbUntil = 0
const blurbSeen = new Set<number>()
function tune() {
  const t = nextTune(st.tune)
  tunedAt = performance.now()
  if (t >= 0 && !blurbSeen.has(t)) { blurbSeen.add(t); blurbUntil = tunedAt + 4000 }
  // drawn at once (the frame loop may be slow): the new station's name + host, 'Tuning…' until the next frames settle it
  publish({ ...st, tune: t, tuning: true, station: t >= 0 ? STUDIOS[t].station : null, host: t >= 0 ? STUDIOS[t].host : null, track: null, line: null, voiced: false })
  stopVoice(); lineK = -1
}
let keyed = false
function arm() {
  if (keyed || typeof window === 'undefined') return
  keyed = true
  window.addEventListener('keydown', e => { if (e.code === RADIO_KEY && !e.repeat && st.driving) tune() })
  ;(window as unknown as { __radio: unknown }).__radio = {
    state: () => ({ ...st, now: Date.now() }), tune, lists: () => LISTS.map(l => l.map(t => t.title)),
    audible: () => ({ voice: g?.voice.gain.value ?? 0, static: g?.stat.gain.value ?? 0, playing: !!g && !g.el.paused, /** M338 s2 */ staticTake: g ? staticTake ?? 'synth' : null, staticLoaded }),
    /** M332 s2: the area music's duck under the radio (shared/music.ts) */
    duck: () => musicDuck(),
  }
}

// ── audio ──
interface Graph { c: AudioContext; el: HTMLAudioElement; voice: GainNode; song: HTMLAudioElement; songG: GainNode; stat: GainNode }
let g: Graph | null = null, staticTake: string | null = null, staticLoaded = false
function graph(): Graph | null {
  if (g) return g
  const c = audio(), m = masterBus(); if (!c || !m) return null
  const bus = musicBus(c, m)
  const mk = () => { const el = new Audio(); el.preload = 'auto'; const gn = c.createGain(); gn.gain.value = 0; c.createMediaElementSource(el).connect(gn).connect(bus); return [el, gn] as const }
  const [el, voice] = mk(), [song, songG] = mk()
  // static: looped noise through a wide bandpass (the radio between stations, and the frontier)
  const stat = c.createGain(); stat.gain.value = 0
  const rec = bespoke('radio-static').files   // M338 s2: Alex's picked recorded static, looped on the same gain; else the code voice
  if (rec?.length) {
    staticTake = rec[Math.floor(Math.random() * rec.length)]
    stat.connect(bus)
    void takeBuffer.ready(c, staticTake).then(b => { if (!b) return; try { const s = c.createBufferSource(); s.buffer = b; s.loop = true; s.connect(stat); s.start(0, Math.random() * b.duration); staticLoaded = true } catch { /* fine */ } })
  } else {
    const n = c.createBufferSource(); n.buffer = noise(c); n.loop = true
    const bp = c.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.value = 2400; bp.Q.value = 0.6
    n.connect(bp).connect(stat).connect(bus); n.start()
  }
  g = { c, el, voice, song, songG, stat }
  return g
}
let voicedK = -1, voicedSt = -1, songK = -1, lineK = -1, lineSt = -1
function stopVoice() { if (g) { g.el.pause(); g.song.pause() } voicedK = -1; songK = -1 }
const ease = (n: GainNode, v: number) => { if (g) n.gain.setTargetAtTime(v, g.c.currentTime, 0.12) }

/** every frame from the Driver: `driving` = in the courser; `roadKind` = the nearest road's kind (null = none near). The Driver also
 *  calls it once with driving false when it unmounts (leaving the continent), so the radio goes quiet and the area music comes back. */
export function tickRadio(driving: boolean, roadKind: string | null, dt: number) {
  if (!radioOn()) return
  arm()
  const now = Date.now(), tuning = performance.now() - tunedAt < 600
  const target = receptionAt(roadKind), reception = st.reception + (target - st.reception) * Math.min(1, dt * 1.5)
  const r = Math.abs(target - reception) < 0.01 ? target : reception
  if (!driving) {
    if (st.driving) { stopVoice(); blurbSeen.clear() }
    if (g) { ease(g.voice, 0); ease(g.songG, 0); ease(g.stat, 0) }
    setMusicDuck(duckTarget(false, st.tune))   // M332 s2: out of the courser, the area music comes back
    publish({ ...st, driving: false, reception: r })
    return
  }
  const i = st.tune, studio = i >= 0 ? STUDIOS[i] : null, list = i >= 0 ? LISTS[i] : []
  const sp = studio ? spotAt(i, list, now) : null
  let line = st.line, voiced = st.voiced
  if (studio && sp && (sp.k !== lineK || i !== lineSt)) {
    lineK = sp.k; lineSt = i
    // a new break (or a new station): what the host says in it (null in the quiet hour, or while the track runs)
    const prevT0 = spotAt(i, list, sp.t0 - 1)?.t0 ?? sp.t0
    line = hostLine(studio, list, sp, prevT0, clock, stage)
    voiced = false
  }
  const lost = r < STATIC_BELOW
  setMusicDuck(duckTarget(true, i))   // M332 s2: a station on = the area music laid low under it; off (T past Deep Night) = back
  const a = graph()
  if (a && studio && sp) {
    // the host: start the break's line once (joining late seeks into it)
    const key = line ? voiceKey(studio, line.text) : null
    if (sp.talk && line && key && HAVE.has(key) && (voicedK !== sp.k || voicedSt !== i) && sp.at < 8) {
      voicedK = sp.k; voicedSt = i; voiced = true
      a.el.src = `/open/radio/${key}.mp3`; a.el.currentTime = sp.at; void a.el.play().catch(() => { voicedK = -1 })
    }
    // the track's take, when there is one (none downloaded yet: the slot is silent)
    if (!sp.talk && sp.track.file && songK !== sp.k) { songK = sp.k; a.song.src = sp.track.file; a.song.currentTime = sp.at; void a.song.play().catch(() => { songK = -1 }) }
    ease(a.voice, tuning ? 0 : r)
    ease(a.songG, tuning ? 0 : r * 0.9)
    ease(a.stat, tuning ? 0.16 : (1 - r) * 0.14)
  } else if (a) { ease(a.voice, 0); ease(a.songG, 0); ease(a.stat, tuning ? 0.16 : 0) }
  publish({
    driving: true, tune: i, tuning, station: studio?.station ?? null, host: studio?.host ?? null,
    blurb: studio && performance.now() < blurbUntil ? studio.blurb : null,
    track: sp?.track ?? null, talk: !!sp?.talk, block: sp?.k ?? -1, line: studio ? line : null,
    reception: Math.round(r * 100) / 100, static: lost, voiced,
  })
}
