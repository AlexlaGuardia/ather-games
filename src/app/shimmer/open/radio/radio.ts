// ── THE COURSER RADIO (BETA M332, 11-30) ── pure: no React, no three, no audio ─────────────────────────────────────────────────────
// Canon: CANON_GAPS › [RULED] stations are STUDIOS with hosts (Alex 11-30, Magii 4d72ff3) + [RULED-AFK] 11-30e G1/G4 (3e72ab0);
// words in radio-lines.ts. The courser radio tunes three stations (the Courser plays no Sorbz). Each station is a studio with one
// Alkin host who talks between the songs of a PLAYLIST of its acts' tracks, round the clock.
//   · ONE CLOCK FOR EVERYONE: the programme is a pure function of wall time (the same clock the day cycle runs on, 64 real minutes a
//     game day), so every keeper tuned to a station hears the same song and the same host line at the same moment. No server.
//   · A programme BLOCK = a host break (TALK_S) then one track (its take's length; PLACEHOLDER_S while no take is downloaded: the
//     HUD shows the title for that long and the slot is silent).
//   · WHAT THE HOST SAYS in a break (G3 is Jin's): the sign-off (B8) on the first break at the Lastdark -> first light turn, then the
//     host stays quiet for the first light hour while the songs run on; a concert going live (B6) or coming within the next set
//     (B5, with the calendar word) for an act of THIS studio (G4); else every 4th break the station ID (B1), else an intro of the
//     next track, an outro of the last, or a bit (B4, never the same bit twice in a row; night bits only at night).
//   · RECEPTION: heartland roads (paved, road: the Citadel's network, shared/road-kit.ts heartland) are clear; on a trail or a pass
//     (the frontier) it fades to static (E6 'Only static out here.').
// radio.test.ts.
import { STUDIOS, fill, type Studio } from './radio-lines'

export interface Track { title: string; act: string; actName: string; album: string; file?: string; secs?: number }
/** an album as the radio needs it (shared/sorbz.ts ALBUMS fits this shape) */
export interface AlbumLike { title: string; act: string; actName: string; tracks: readonly { title: string; file?: string; secs?: number }[] }

/** seconds of host talk before every track (the longest line, ~15 words at the slowest voice, is ~7 s) */
export const TALK_S = 10
/** a track with no take downloaded yet holds its slot this long, silent */
export const PLACEHOLDER_S = 180
/** stations do not start their blocks in step (the ear hears three different programmes, not one) */
const OFFSET_S = [0, 61, 127]

/** a studio's playlist: every track of every album of its acts, in album order */
export function playlist(st: Studio, albums: readonly AlbumLike[]): Track[] {
  return albums.filter(a => st.acts.includes(a.act)).flatMap(a => a.tracks.map(t => ({ title: t.title, act: a.act, actName: a.actName, album: a.title, file: t.file, secs: t.secs })))
}
export const trackSecs = (t: Track) => (t.file && t.secs ? t.secs : PLACEHOLDER_S)
const blockSecs = (t: Track) => TALK_S + trackSecs(t)

/** where a station's programme stands at `nowMs` (wall time, ms) */
export interface Spot {
  /** the absolute block number since the epoch (the break before track `i`); same for every keeper at the same moment */
  k: number; i: number; track: Track
  /** in the host break (true) or the track */
  talk: boolean
  /** seconds into the break / the track */
  at: number
  /** wall time (ms) this block's break began */
  t0: number
}
export function spotAt(stIdx: number, list: readonly Track[], nowMs: number): Spot | null {
  if (!list.length) return null
  const cyc = list.reduce((s, t) => s + blockSecs(t), 0), off = OFFSET_S[stIdx % OFFSET_S.length]
  const sec = nowMs / 1000 + off, c = Math.floor(sec / cyc)
  let p = sec - c * cyc, i = 0
  while (p >= blockSecs(list[i])) { p -= blockSecs(list[i]); i++ }
  const talk = p < TALK_S
  return { k: c * list.length + i, i, track: list[i], talk, at: talk ? p : p - TALK_S, t0: (sec - p - off) * 1000 }
}

// ── the host's line in a break ──
export type LineKind = 'b1' | 'b2' | 'b3' | 'b4' | 'b5' | 'b6' | 'b7' | 'b8'
export interface HostLine { kind: LineKind; text: string }
/** what the clock says at a moment: the game hour (0..24) and whether it is night (engine/day-cycle) */
export interface ClockRead { hour: number; night: boolean }
/** the concerts (continent/concerts.ts), as the host reads them: the set at an hour, and the calendar word of a start */
export interface Stage { setAt(h: number): { slot: number; start: number; live: boolean; artist: { id: string; name: string } }; starts: readonly { h: number; when: string }[] }
/** the sign-off turn (Lastdark -> first light, dawn 05; M332 s2: no set starts there any more, the turn stays) and the quiet hour after it */
export const SIGN_OFF_H = 5, BACK_H = 6
const wrap = (h: number) => ((h % 24) + 24) % 24
/** did the clock cross hour `x` going from `a` to `b` (both 0..24, b at most a few hours after a)? */
const crossed = (a: number, b: number, x: number) => { const d = wrap(b - a); return d > 0 && wrap(x - a) > 0 && wrap(x - a) <= d }
const BITS_STEP = 3   // coprime with the four bits: consecutive breaks never land on the same bit

/** the next set of one of `acts` that starts within (h, h + 4]: the act and its start hour */
function comingSet(stage: Stage, acts: readonly string[], h: number): { act: string; actName: string; start: number; when: string } | null {
  for (const s of stage.starts) {
    const ahead = wrap(s.h - h)
    if (ahead <= 0 || ahead > 4) continue
    const a = stage.setAt(h + ahead + 0.01).artist   // past 24 = tomorrow's set (concerts.ts setAt rolls the day)
    if (acts.includes(a.id)) return { act: a.id, actName: a.name, start: s.h, when: s.when }
  }
  return null
}

/** the line host `st` says in break `k` (before `list[i]`), or null (the quiet hour). `clock(ms)` reads the game clock at a wall time;
 *  `prevT0` = the previous break's start (the event lines fire once, on the first break after the event). */
export function hostLine(st: Studio, list: readonly Track[], sp: Pick<Spot, 'k' | 'i' | 't0'>, prevT0: number, clock: (ms: number) => ClockRead, stage: Stage): HostLine | null {
  const now = clock(sp.t0), was = clock(prevT0), h = now.hour, hp = was.hour, L = st.lines
  if (crossed(hp, h, SIGN_OFF_H)) return { kind: 'b8', text: L.b8 }
  if (h >= SIGN_OFF_H && h < BACK_H) return null
  // B6: an own act's set went live since the last break
  const s = stage.setAt(h), sp0 = stage.setAt(hp)
  if (s.live && st.acts.includes(s.artist.id) && (!sp0.live || sp0.slot !== s.slot)) return { kind: 'b6', text: fill(L.b6, { act: s.artist.name }) }
  // B5: an own act's set comes within the next slot, first heard on this break
  const c = comingSet(stage, st.acts, h), cp = comingSet(stage, st.acts, hp)
  if (c && (!cp || cp.start !== c.start)) return { kind: 'b5', text: fill(L.b5, { act: c.actName, when: c.when }) }
  if (sp.k % 4 === 0) return { kind: 'b1', text: L.b1 }
  const next = list[sp.i], last = list[(sp.i + list.length - 1) % list.length], r = hash(`${st.id}:${sp.k}`) % 3
  if (r === 0) return { kind: 'b2', text: fill(L.b2, { title: next.title, act: next.actName }) }
  if (r === 1) return { kind: 'b3', text: fill(L.b3, { title: last.title, act: last.actName }) }
  const bit = L.b4[(sp.k * BITS_STEP) % L.b4.length]
  if ((bit.night && !now.night) || (bit.before && bit.before !== next.act)) return { kind: 'b2', text: fill(L.b2, { title: next.title, act: next.actName }) }
  return { kind: 'b4', text: bit.text }
}

/** FNV-1a, 32 bit: the deterministic coin (the same on every page), and the voice files' names (the render script uses it too) */
export function hash(s: string): number {
  let h = 0x811c9dc5
  for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 0x01000193) >>> 0 }
  return h >>> 0
}
/** the voice file of a line as the host speaks it (public/open/radio/<this>.mp3): keyed by the voice AND the words, so a changed line
 *  never plays a stale take (no file = the HUD still shows the line) */
export const voiceKey = (st: Studio, text: string) => `${st.id}-${hash(`${st.voice.name}|${st.voice.rate}|${st.voice.pitch}|${text}`).toString(36)}`

// ── reception ──
/** 1 on a heartland road (paved, road), 0 on the frontier (trail, pass); off a road, the nearest road's kind (null = no road near:
 *  the heartland's open ground) */
export const receptionAt = (nearestKind: string | null) => (nearestKind === 'trail' || nearestKind === 'pass' ? 0 : 1)
/** below this (eased) reception the HUD says E6 and the host is lost in static */
export const STATIC_BELOW = 0.25

// ── the duck (M332 s2, a feel default: Alex judges) ──
/** the area/zone music's level while a station plays in the courser (1 = full); off, or on foot, it comes back */
export const RADIO_DUCK = 0.25
export const duckTarget = (driving: boolean, tune: number) => (driving && tune >= 0 ? RADIO_DUCK : 1)

/** the tuner: off, then each station in turn (T) */
export const TUNE_ORDER = [-1, ...STUDIOS.map((_, i) => i)]
export const nextTune = (cur: number) => TUNE_ORDER[(TUNE_ORDER.indexOf(cur) + 1) % TUNE_ORDER.length]
export { STUDIOS }
