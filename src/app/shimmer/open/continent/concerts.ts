// ── NYX CONCERTS (BETA M317 s1, Alex 11-30): THE VENUE, BUILT SILENT ─────────────────────────────────────────────────────────
// Magii #20589 (RULED-AFK, athernyx 1834bc1): three Alkin performers (Alkin = a people, glossary:60,73), the Nyx is their home; the
// venue and its town are ours. Alex 11-30: "Build silent, I'll pick takes": every artist's track list below is EMPTY until Alex picks
// takes; an empty list = a silent set (and the '(tuning up)' placeholder over the stage). No lyrics or song text on screen.
//   · THE VENUE: an open-air stage at Fernhollow (flat ground ~40 m north-west of the village middle, clear of its lots and lanes, swept
//     by scout 11-30), built from the World Builder's own parts (furniture.ts: low foundations, a stone step, columns, a beam, benches)
//     as a Zone, so the continent draws it, the walker and the courser collide with it and no generated tree stands on it through the
//     SAME readers a published zone build uses (zone-parts.ts). M317 s2 (11-30): PUBLISHED through the World Builder (Nyx layer, zone
//     id VENUE_ID, see venueOf below), so Alex edits it there; the checks that publish + roll back Nyx restore their start version.
//   · THE SCHEDULE: the day clock (engine/day-cycle.ts, 64 real minutes a day, ?hour= pins it) cut into SET_H slots; each slot one
//     artist, in rotation, playing until CHANGE_H before the slot ends (the changeover: an empty stage, the lights down).
//   · THE AUDIO HOOK: a set plays its artist's tracks through the music bus (shared/music.ts) as the place `concert-<id>` while the
//     keeper is within EAR_R of the stage: the bus crossfades the area track out (the duck) and back in when you walk off.
// Pure (concerts.test.ts); concert-view.tsx draws it.
import type { Zone, ZonePiece } from '../../world/builder-zones'
import type { FolkLook } from '../shared/folk-model'
import type { TalkNode } from '../shared/npc-talk'
import { CYCLE_MS } from '../../voxel/clock'

/** one NPC of an act on stage: the frontperson (talks, wears the nameplate) or a band member. An Alkin folk body
 *  (shared/folk-model.tsx, M303 warm earth tones); colours are Jin's. */
export interface Member { id: string; role: 'front' | 'band'; look: FolkLook }
/** an ACT (Alex 11-30: "different artists, some could be bands"): solo or a band (1..n members, members[0] = the frontperson), with
 *  its own genre and track list. The roster is open: add an act here and it joins the rotation. */
export interface Artist {
  id: string; name: string
  /** Alex's notes (/root/music/<id>/README.md), for the hub only: never on screen */
  style: string
  /** urls of Alex's picked takes, in play order. EMPTY until Alex picks (M317: built silent). */
  tracks: readonly string[]
  members: readonly Member[]
}
export type Act = Artist
const solo = (id: string, look: FolkLook): Member[] => [{ id: `${id}-front`, role: 'front', look }]
export const ARTISTS: readonly Artist[] = [
  // may become a band once Magii rules (hub 11-30): add members after the frontperson
  { id: 'lantern-hour', name: 'Lantern Hour', style: 'dreamy indie folk, warm male vocals', tracks: [],
    members: solo('lantern-hour', { skin: '#e8b98f', hair: '#7a4a26', shirt: '#8a6a3f', apron: null, trouser: '#4a3b2c', boot: '#3a2a1c', hat: 'wide', hatColor: '#5b3f2e', beard: true }) },
  { id: 'ivory-ash', name: 'Ivory Ash', style: 'piano blues rap', tracks: [],
    members: solo('ivory-ash', { skin: '#7d5236', hair: '#2b1d14', shirt: '#d8d0bc', vest: '#3e3428', apron: null, trouser: '#3e3428', boot: '#1f1a16', hat: 'cap', hatColor: '#2e1f17' }) },
  { id: 'juniper-wells', name: 'Juniper Wells', style: 'gothic metal, music box / gramophone, female vocals', tracks: [],
    members: solo('juniper-wells', { skin: '#f4dcc8', hair: '#2e1f17', shirt: '#4a2a3a', apron: null, trouser: '#2a221b', boot: '#1f1a16', robe: true, hat: 'none', build: { girth: 0.92 } }) },
]
export const ACTS = ARTISTS
export const artistById = (id: string) => ARTISTS.find(a => a.id === id) ?? null

// ── the schedule ──
/** game hours per slot, nominal (M332: the starts below are the calendar words now, so slots run 2 to 8 hours) */
export const SET_H = 4
/** the last part of a slot is the changeover: nobody on stage, the lights down */
export const CHANGE_H = 0.5
/** M332 (Magii 3e72ab0, lark 11-30e G1): every set starts on a calendar word (world/calendar.md:132-137), so a host can say when
 *  with no clock. M332 s2 (Magii #20812): FIVE sets a day, the first light set dropped: deep night 00, Lastdark 04, Highsun 12,
 *  Lowsun 16, Duskfall 18. The hour of each word is Jin's (dawn 05, dusk 18 on this clock). */
export const SET_STARTS: readonly { h: number; when: 'deep night' | 'Lastdark' | 'Highsun' | 'Lowsun' | 'Duskfall' }[] = [
  { h: 0, when: 'deep night' }, { h: 4, when: 'Lastdark' }, { h: 12, when: 'Highsun' }, { h: 16, when: 'Lowsun' }, { h: 18, when: 'Duskfall' },
]
/** the rotation: day 0 is the old six-set day (Juniper Wells at deep night, Lantern Hour at Lastdark, Ivory Ash at first light, round
 *  again) with the first light set (place 2) gone; each later day every set moves one act on, so the act the drop cost a set gets it
 *  back on the other days (with 3 acts: 5 sets each every 3 days) and every act plays every day. ROT_K = each set's place in the old
 *  six. */
const FIRST = 2, ROT_K = [0, 1, 3, 4, 5]
/** the game day (64 real minutes) a wall time falls in; day 0 = the epoch's. Midnight of each is the day clock's 00 (dayProgress). */
export const dayIndex = (nowMs: number = Date.now()) => Math.floor(nowMs / CYCLE_MS)
export interface SetNow { slot: number; day: number; artist: Artist; live: boolean; start: number; end: number }
/** what the stage holds at `hour` of game day `day` (default: today's): the slot's artist, and whether the set is on (false in the
 *  changeover). An hour past 24 (or below 0) is the next (previous) day's, so 'the next set' can be read across midnight. */
export function setAt(hour: number, day: number = dayIndex()): SetNow {
  const dd = Math.floor(hour / 24), h = hour - dd * 24, d = day + dd, n = ARTISTS.length
  let slot = 0
  while (slot + 1 < SET_STARTS.length && SET_STARTS[slot + 1].h <= h) slot++
  const artist = ARTISTS[(((ROT_K[slot] + FIRST + d) % n) + n) % n], start = SET_STARTS[slot].h, next = slot + 1 < SET_STARTS.length ? SET_STARTS[slot + 1].h : 24
  const end = next - CHANGE_H
  return { slot, day: d, artist, live: h < end, start, end }
}
/** the calendar word a set starting at `start` (an hour from SET_STARTS) is announced with */
export const whenOf = (start: number) => SET_STARTS.find(s => s.h === start)?.when ?? null

// ── the audio hook ──
/** the music bus's place for an artist's set (slots `music-concert-<id>-day` / `-night`, shared/music.ts) */
export const concertPlace = (id: string) => `concert-${id}`
/** within this far of the stage (m) the set is what you hear */
export const EAR_R = 45
/** the place the bus plays where the keeper stands: the live set when near the stage, else the Nyx's own area ('nyx') */
export function musicPlaceAt(hour: number, dist: number, day?: number): string {
  const s = setAt(hour, day)
  return s.live && dist < EAR_R ? concertPlace(s.artist.id) : 'nyx'
}

// ── the venue: a Zone of World Builder parts (zone-local metres from x0, z0; q = quarter turns) ──
export const VENUE_TOWN = 'unnamed-village-24'   // Fernhollow
export const VENUE_ID = 'm317-venue'
/** 22 x 18 m on ground that varies 0.5 m across it (scout 11-30: 41 m from Fernhollow's middle, 38 m from the nearest road) */
export const VENUE_X0 = -497, VENUE_Z0 = 778, VENUE_W = 22, VENUE_D = 18
/** the stage: 4 x 2 low foundations (8 x 4 m, knee high) at the north end, facing south (+z), the audience in front */
export const STAGE = { x0: 7, z0: 2, x1: 15, z1: 6, h: 0.6 }
const P = (id: string, item: string, x: number, z: number, q = 0): ZonePiece => ({ id, item, x, z, q })
export const VENUE_BUILD: readonly ZonePiece[] = [
  ...[8, 10, 12, 14].flatMap((x, i) => [P(`st${i}a`, 'foundation_low', x, 3), P(`st${i}b`, 'foundation_low', x, 5)]),
  P('step', 'found_step', 11, 6.25),
  // the light frame: four columns on the stage's corners, a beam pair across the back
  P('colNW', 'column', 7.3, 2.3), P('colNE', 'column', 14.7, 2.3), P('colSW', 'column', 7.3, 5.7), P('colSE', 'column', 14.7, 5.7),
  P('beamW', 'beam', 9.3, 2.3), P('beamE', 'beam', 12.7, 2.3),
  // seating: three rows of benches with an aisle down the middle (standing room behind)
  ...[10, 12.5, 15].flatMap((z, r) => [7.5, 14.5].flatMap((x, c) => [P(`b${r}${c}a`, 'goldwood_bench', x - 0.9, z), P(`b${r}${c}b`, 'goldwood_bench', x + 0.9, z)])),
]
export const VENUE_ZONE: Zone = { id: VENUE_ID, x0: VENUE_X0, z0: VENUE_Z0, x1: VENUE_X0 + VENUE_W, z1: VENUE_Z0 + VENUE_D, h: 0, tag: null, prev: {}, build: [...VENUE_BUILD] }

// ── the venue as PUBLISHED (M317 s2, 11-30): VENUE_ZONE above is only the SEED that was published once through the World Builder (Nyx
// layer, zone id VENUE_ID); the game reads the venue from the published zones, so an edit in the builder (parts moved, the stage
// rebuilt, the front turned) moves the show with it. The stage = the zone's low foundations; the lamps = its columns; the front =
// the zone's tag front (M114 s3; absent = 's', +z). No foundation in the zone (or no zone) = no show.
export interface Pt { x: number; z: number }
export interface Venue { zone: string; stage: Pt & { yaw: number }; wings: (Pt & { yaw: number })[]; lamps: Pt[]; foundations: Pt[] }
const FRONT_YAW: Record<string, number> = { s: 0, e: Math.PI / 2, n: Math.PI, w: -Math.PI / 2 }
/** the venue in these zones (by id), or null */
export function venueOf(zones: readonly Zone[]): Venue | null {
  const z = zones.find(q => q.id === VENUE_ID); if (!z) return null
  const at = (p: ZonePiece) => ({ x: z.x0 + p.x, z: z.z0 + p.z })
  const found = (z.build ?? []).filter(p => p.item === 'foundation_low').map(at)
  if (!found.length) return null
  const front = z.tag?.front ?? 's', yaw = FRONT_YAW[front] ?? 0
  const xs = found.map(p => p.x), zs = found.map(p => p.z)
  const cx = (Math.min(...xs) + Math.max(...xs)) / 2, cz = (Math.min(...zs) + Math.max(...zs)) / 2
  // the stage's width across its front (centres + a foundation's half width, 1 m); the wings stand 2.4 m past each end, 0.5 m forward
  const across = front === 's' || front === 'n' ? xs : zs
  const half = (Math.max(...across) - Math.min(...across)) / 2 + 1 + 2.4
  const fx = Math.sin(yaw), fz = Math.cos(yaw), lx = Math.cos(yaw), lz = -Math.sin(yaw)   // forward (the audience side), lateral
  const wing = (k: number) => ({ x: cx + lx * half * k + fx * 0.5, z: cz + lz * half * k + fz * 0.5, yaw: yaw - 0.5 * k })
  return { zone: z.id, stage: { x: cx, z: cz, yaw }, wings: [wing(-1), wing(1)], lamps: (z.build ?? []).filter(p => p.item === 'column').map(at), foundations: found }
}
/** the seed's venue (what VENUE_ZONE makes): the check's walk-to spot, and the tests' reference */
export const SEED_VENUE = venueOf([VENUE_ZONE])!

/** world spots of the SEED (x, z; yaw 0 = facing +z): centre stage, and the two wings beside the stage where the others wait */
export const STAGE_SPOT = SEED_VENUE.stage
export const WING_SPOTS = SEED_VENUE.wings
/** the seed's four lamp heads (on the columns' tops), world x, z */
export const LAMPS = SEED_VENUE.lamps
/** band members stand behind the frontperson on stage (offsets from the stage spot, m, in the stage's frame: +z = forward), and beside them in the wings */
const BAND_ON = [[-2.4, -1.1], [2.4, -1.1], [-1.2, -1.5], [1.2, -1.5]], BAND_WING = [[0, -1.3], [1.1, 0.4], [-1.1, 0.4], [0, 1.4]]
export interface Standing { id: string; act: string; role: 'front' | 'band'; x: number; z: number; yaw: number; onStage: boolean }
/** where every member stands now at venue `v`: the live act on stage (frontperson centre, the band behind), the other acts in the wings */
export function standings(hour: number, v: Venue = SEED_VENUE, day?: number): Standing[] {
  const s = setAt(hour, day)
  let w = 0
  return ARTISTS.flatMap(a => {
    const on = s.live && a.id === s.artist.id
    const base = on ? v.stage : v.wings[w++ % v.wings.length]
    const c = Math.cos(base.yaw), sn = Math.sin(base.yaw)
    return a.members.map((m, i) => {
      const o = i === 0 ? [0, 0] : (on ? BAND_ON : BAND_WING)[(i - 1) % 4]
      return { id: m.id, act: a.id, role: m.role, x: base.x + o[0] * c + o[1] * sn, z: base.z - o[0] * sn + o[1] * c, yaw: base.yaw, onStage: on }
    })
  })
}

// ── words: SIGNED, word for word (athernyx CANON/game/shimmer-lines-batch-2026-11-30c.md item 3, MAIN; Alex 11-30 via the hub).
// concerts.test.ts diffs every one against the canon file.
/** the act's greet (E at the frontperson, once per visit) */
export const GREET: Readonly<Record<string, string>> = {
  'lantern-hour': 'Pull up a crate. This set is for everybody still up building something.',
  'ivory-ash': 'Eighty-eight keys — and I owe somebody for every one. Sit down, the next song is on my tab.',
  'juniper-wells': 'Hear the little box winding down? When it stops, I start.',
}
/** the silent set (any act on the stage, no track playing yet): E again after the greet */
export const SILENT_SET = 'Not yet — still tuning. Come back for the set.'
/** PLACEHOLDER (functional label, owed to @lark) */
export const BYE = 'Goodbye.'

/** what the act says on this E: the greet once per visit; after it, the act on a silent stage says the silent-set line (an act in
 *  the wings greets again). `greeted` = this page visit's acts already greeted (the view keeps it; it is updated here). */
export function concertLine(act: string, hour: number, greeted: Set<string>, day?: number): string {
  const s = setAt(hour, day), silent = s.live && s.artist.id === act && s.artist.tracks.length === 0
  const line = greeted.has(act) && silent ? SILENT_SET : GREET[act] ?? SILENT_SET
  greeted.add(act)
  return line
}
/** the talk node (the page's talk system, shared/npc-talk.tsx): the line, then goodbye */
/** BETA M333: the Sorbz stall's door in the talk (canon 105786e: Sorbz are sold at the concerts). SIGNED lark 11-30f 2a MAIN (athernyx 8077130) */
export const BUY_SORBZ = 'Buy a Sorbz'
/** the talk node (the page's talk system, shared/npc-talk.tsx): the line, then (M333) the Sorbz stall, then goodbye */
export const concertTalk = (line: string, bye: () => void, stall?: () => void): TalkNode => ({ line, options: [...(stall ? [{ label: BUY_SORBZ, pick: stall }] : []), { label: BYE, pick: bye }] })
