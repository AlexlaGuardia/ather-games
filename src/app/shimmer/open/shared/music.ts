// ── MUSIC BUS (BETA M298 s2) ─ streamed area music, crossfaded, day/night, a combat layer, rests between plays ────────────────
// Rules 4-5 of the CHEAP-AUDIO block in sfx.ts. A track is an <audio> element -> createMediaElementSource -> its own gain -> the
// `music` bus: STREAMED, never decodeAudioData'd (a decoded track is ~30 MB of RAM). Only the track for where you are is fetched,
// at the moment it starts. MusicPlan (audio-engine.ts) decides; this file applies its ops.
// Sources (M298 s3): one sounds.json row PER TRACK (`music-garden-day-1`, source suno, `slot: 'music-garden-day'`); a slot's playlist =
// its track rows that are `proposed` or `yay` with files (a `nay` drops the track, no track = the slot stays silent, no element made).
// Music is the one place a `proposed` row sounds in play: Alex hears it in place and votes on /shimmer/dev/sounds. A slot rotates
// through its takes (random start, the next take after each play). `__music.override(slot, url)` lets a check feed a slot a url.
// The page calls setMusicScene({ place, combat }) a few times a second; night comes from the day-cycle clock here.

import { audio, masterBus } from './gun-sound'
import { SOUNDS, musicBus, type SoundRow } from './sfx'
import { MusicPlan, fadeRamp, LOOP_PLACES, BOSS_SLOT, type MusicOp, type MusicScene } from './audio-engine'
import { dayProgress, getPhase, setTimePin } from '../../engine/day-cycle'

const overrides = new Map<string, string | null>()
/** a music row that sounds in play: proposed or yay, with a file (needed = nothing sourced, nay = Alex said no) */
export const musicPlays = (r: SoundRow) => (r.status === 'proposed' || r.status === 'yay') && !!r.files?.length
/** a slot's playlist: its playing track rows' first files, in id order (pure, for the unit test) */
export function slotPlaylist(rows: SoundRow[], slot: string): string[] {
  return rows.filter(r => r.area === 'music' && (r.slot ?? r.id) === slot && musicPlays(r)).sort((a, b) => a.id.localeCompare(b.id, 'en', { numeric: true })).map(r => r.files![0])
}
const lists = new Map<string, string[]>(), turn = new Map<string, number>()
/** the url a slot plays now, or null (no source: silent, no element made). Stable between calls; next() moves to the next take. */
export function musicSource(slot: string): string | null {
  if (overrides.has(slot)) return overrides.get(slot) ?? null
  let l = lists.get(slot); if (!l) { l = slotPlaylist(SOUNDS, slot); lists.set(slot, l) }
  if (!l.length) return null
  if (!turn.has(slot)) turn.set(slot, Math.floor(Math.random() * l.length))
  return l[turn.get(slot)! % l.length]
}
/** M317: a slot fed from code instead of sounds.json (continent/concerts.ts: an artist's picked takes). An empty list is ignored, so
 *  the slot stays what sounds.json says (nothing = silent, no element made). */
export function registerPlaylist(slot: string, urls: readonly string[]) { if (urls.length) lists.set(slot, [...urls]) }
/** after a take has played: the slot's next take comes up */
export const nextTake = (slot: string) => { if (turn.has(slot)) turn.set(slot, turn.get(slot)! + 1) }

interface Track { slot: string; el: HTMLAudioElement; src: MediaElementAudioSourceNode; g: GainNode; layer: 'area' | 'combat' }
let tracks: Track[] = []
let plan: MusicPlan | null = null
let scene: MusicScene = { place: null, night: false, combat: false }
let pinnedPlace: string | null = null
let lastTick = -1

/** night = the day-cycle's night phase (dusk/dawn keep the day track; a flip crossfades) */
export const isNightNow = () => getPhase(dayProgress()) === 'night'

function rampGain(g: GainNode, now: number, fade: number, to: number) {
  const r = fadeRamp(now, fade, g.gain.value, to)
  try { g.gain.cancelScheduledValues(r.t0); g.gain.setValueAtTime(r.v0, r.t0); g.gain.linearRampToValueAtTime(r.v1, r.t1) } catch { /* fine */ }
}

/** apply plan ops to a context (exported for the unit test with a fake context + element factory) */
export function applyOps(ops: MusicOp[], c: AudioContext, out: AudioNode, make: (url: string) => HTMLAudioElement, onEnded: (slot: string) => void) {
  const now = c.currentTime
  for (const o of ops) {
    if (o.op === 'stop') {
      for (const t of tracks.filter(t => t.slot === o.slot && t.layer === o.layer && !(t as Track & { dying?: boolean }).dying)) {
        (t as Track & { dying?: boolean }).dying = true
        rampGain(t.g, now, o.fade, 0)
        setTimeout(() => { try { t.el.pause(); t.el.removeAttribute('src'); t.el.load(); t.src.disconnect(); t.g.disconnect() } catch { /* fine */ } tracks = tracks.filter(x => x !== t) }, o.fade * 1000 + 200)
      }
    } else {
      const el = make(o.url)
      el.crossOrigin = 'anonymous'; el.preload = 'auto'; el.loop = o.loop
      const src = c.createMediaElementSource(el), g = c.createGain()
      g.gain.value = 0; src.connect(g); g.connect(out)
      rampGain(g, now, o.fade, 1)
      if (!o.loop) el.addEventListener('ended', () => onEnded(o.slot))
      tracks.push({ slot: o.slot, el, src, g, layer: o.layer })
      void el.play()?.catch?.(() => { /* autoplay refused: the next gesture's tick retries nothing; silent is fine */ })
    }
  }
}

// ── the duck (BETA M332 s2): the area/zone tracks feed the bus through one gain, so the courser radio (which feeds the bus directly,
// open/radio/radio-player.ts) can lay the area music low under it and give it back when it goes off. 1 = full.
let duck: { c: AudioContext; g: GainNode } | null = null, duckTo = 1
function areaOut(c: AudioContext, m: AudioNode): GainNode {
  if (!duck || duck.c !== c) { const g = c.createGain(); g.gain.value = duckTo; g.connect(musicBus(c, m)); duck = { c, g } }
  return duck.g
}
/** M332 s2: ease the area/zone music toward `to` (0..1, 1 = full) over ~3 tau seconds; cheap to call every frame (a no-op unless it
 *  changes). The radio is not under it. */
export function setMusicDuck(to: number, tau = 0.6) {
  if (to === duckTo) return
  duckTo = to
  const c = audio(), m = masterBus(); if (!c || !m) return
  const p = areaOut(c, m).gain, t = c.currentTime
  try {
    if (p.cancelAndHoldAtTime) p.cancelAndHoldAtTime(t); else { const v = p.value; p.cancelScheduledValues(t); p.setValueAtTime(v, t) }
    p.setTargetAtTime(to, t, tau)
  } catch { /* fine */ }
}
export const musicDuck = () => ({ target: duckTo, gain: duck ? duck.g.gain.value : null })

function tick() {
  const c = audio(), m = masterBus(); if (!c || !m) return
  if (!plan) plan = new MusicPlan(musicSource)
  const s: MusicScene = { ...scene, place: pinnedPlace ?? scene.place, night: isNightNow() }
  const ops = plan.update(c.currentTime, s)
  for (const o of ops) if (o.op === 'stop' && o.layer === 'combat') nextTake(o.slot)   // the next fight gets the slot's other take
  if (ops.length) applyOps(ops, c, areaOut(c, m), u => new Audio(u), slot => { nextTake(slot); plan?.ended(c.currentTime, slot) })
}

/** The page: where the keeper is (garden, wilds-<biome>, settlements, nyx, crucible, shop, menus; null = no music) + in a fight
 *  (+ M518 boss: a champion is up, so the boss cue plays; shared/music-scene.ts reads both off the combat sim). */
export function setMusicScene(s: { place: string | null; combat?: boolean; boss?: boolean }) {
  scene = { place: s.place, night: scene.night, combat: !!s.combat, boss: !!s.boss }
  const now = typeof performance !== 'undefined' ? performance.now() : 0
  if (now - lastTick < 250) return
  lastTick = now
  // no source anywhere for this scene and nothing playing: do not even make the AudioContext
  if (!tracks.length && !plan?.current && !plan?.combat && !anySource(pinnedPlace ?? scene.place) && !(scene.boss && musicSource(BOSS_SLOT))) return
  tick()
}
/** BETA M333: does this place have any track to play (a check's override counts)? A Sorbz with no audio yet keeps the area music. */
export const placeHasMusic = (place: string) => anySource(place)
function anySource(place: string | null) {
  if (!place) return false
  return ['day', 'night', 'combat'].some(v => musicSource(`music-${place}-${v}`)) || ((place === 'menus' || LOOP_PLACES.has(place)) && !!musicSource(`music-${place}`))
}
/** leaving the page: fade everything out */
export function stopMusic() {
  scene = { place: null, night: false, combat: false }; pinnedPlace = null
  if (!tracks.length) { plan = null; return }
  const c = audio(); if (!c) return
  if (plan) { plan.update(c.currentTime, scene); plan = null }
  applyOps(tracks.map(t => ({ op: 'stop' as const, slot: t.slot, fade: 1, layer: t.layer })), c, c.destination, u => new Audio(u), () => {})
}

if (typeof window !== 'undefined') (window as unknown as { __music?: object }).__music = {
  /** checks only: feed a slot a url for this tab (null = clear) */
  override: (slot: string, url: string | null) => { if (url === null) overrides.delete(slot); else overrides.set(slot, url) },
  /** checks only: pin the place (an area change without walking into another area) */
  pin: (place: string | null) => { pinnedPlace = place; lastTick = -1; setMusicScene({ place: scene.place, combat: scene.combat, boss: scene.boss }) },
  tick: () => { lastTick = -1; setMusicScene({ place: scene.place, combat: scene.combat, boss: scene.boss }) },
  /** checks only (M298 s3): pin the day-cycle clock to an hour in this tab (null = wall time), to flip day/night in place */
  hour: (h: number | null) => { setTimePin(h); lastTick = -1; setMusicScene({ place: scene.place, combat: scene.combat, boss: scene.boss }) },
  /** checks only: the music bus level as the mixer holds it (the options slider sets it) */
  bus: () => { const c = audio(), m = masterBus(); return c && m ? (musicBus(c, m) as GainNode).gain.value : null },
  /** checks only (M332 s2): the area music's duck under the courser radio: the target and the gain now (null = no node yet) */
  duck: () => musicDuck(),
  state: () => ({ place: scene.place, pinned: pinnedPlace, combat: scene.combat, boss: !!scene.boss, phase: plan?.phase ?? 'idle', current: plan?.current ?? null, combatSlot: plan?.combat ?? null,
    restIn: plan && plan.phase === 'resting' ? plan.restUntil - (audio()?.currentTime ?? 0) : null,
    tracks: tracks.map(t => ({ slot: t.slot, src: t.el.currentSrc || t.el.src, layer: t.layer, gain: t.g.gain.value, dying: !!(t as Track & { dying?: boolean }).dying, t: t.el.currentTime, paused: t.el.paused })) }),
}
