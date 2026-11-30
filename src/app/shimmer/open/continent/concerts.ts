// ── NYX CONCERTS (BETA M317 s1, Alex 11-30): THE VENUE, BUILT SILENT ─────────────────────────────────────────────────────────
// Magii #20589 (RULED-AFK, athernyx 1834bc1): three Alkin performers (Alkin = a people, glossary:60,73), the Nyx is their home; the
// venue and its town are ours. Alex 11-30: "Build silent, I'll pick takes": every artist's track list below is EMPTY until Alex picks
// takes; an empty list = a silent set (and the '(tuning up)' placeholder over the stage). No lyrics or song text on screen.
//   · THE VENUE: an open-air stage at Fernhollow (flat ground ~40 m north-west of the village middle, clear of its lots and lanes, swept
//     by scout 11-30), built from the World Builder's own parts (furniture.ts: low foundations, a stone step, columns, a beam, benches)
//     as a Zone, so the continent draws it, the walker and the courser collide with it and no generated tree stands on it through the
//     SAME readers a published zone build uses (zone-parts.ts). It lives in code, not in nyx-edits.json: checks publish and roll back
//     that file several times a day, and a code zone can never be rolled away. Moving it into the builder = one Publish later.
//   · THE SCHEDULE: the day clock (engine/day-cycle.ts, 64 real minutes a day, ?hour= pins it) cut into SET_H slots; each slot one
//     artist, in rotation, playing until CHANGE_H before the slot ends (the changeover: an empty stage, the lights down).
//   · THE AUDIO HOOK: a set plays its artist's tracks through the music bus (shared/music.ts) as the place `concert-<id>` while the
//     keeper is within EAR_R of the stage: the bus crossfades the area track out (the duck) and back in when you walk off.
// Pure (concerts.test.ts); concert-view.tsx draws it.
import type { Zone, ZonePiece } from '../../world/builder-zones'
import type { FolkLook } from '../shared/folk-model'
import type { TalkNode } from '../shared/npc-talk'

export interface Artist {
  id: string; name: string
  /** Alex's notes (/root/music/<id>/README.md), for the hub only: never on screen */
  style: string
  /** urls of Alex's picked takes, in play order. EMPTY until Alex picks (M317: built silent). */
  tracks: readonly string[]
  /** an Alkin folk body (shared/folk-model.tsx, M303 warm earth tones); colours are Jin's */
  look: FolkLook
}
export const ARTISTS: readonly Artist[] = [
  { id: 'lantern-hour', name: 'Lantern Hour', style: 'dreamy indie folk, warm male vocals', tracks: [],
    look: { skin: '#e8b98f', hair: '#7a4a26', shirt: '#8a6a3f', apron: null, trouser: '#4a3b2c', boot: '#3a2a1c', hat: 'wide', hatColor: '#5b3f2e', beard: true } },
  { id: 'ivory-ash', name: 'Ivory Ash', style: 'piano blues rap', tracks: [],
    look: { skin: '#7d5236', hair: '#2b1d14', shirt: '#d8d0bc', vest: '#3e3428', apron: null, trouser: '#3e3428', boot: '#1f1a16', hat: 'cap', hatColor: '#2e1f17' } },
  { id: 'juniper-wells', name: 'Juniper Wells', style: 'gothic metal, music box / gramophone, female vocals', tracks: [],
    look: { skin: '#f4dcc8', hair: '#2e1f17', shirt: '#4a2a3a', apron: null, trouser: '#2a221b', boot: '#1f1a16', robe: true, hat: 'none', build: { girth: 0.92 } } },
]
export const artistById = (id: string) => ARTISTS.find(a => a.id === id) ?? null

// ── the schedule ──
/** game hours per slot (6 slots a day: ~10.7 real minutes each) */
export const SET_H = 4
/** the last part of a slot is the changeover: nobody on stage, the lights down */
export const CHANGE_H = 0.5
/** slot 0 (00:00) opens with Juniper Wells (the gothic set at midnight), then Lantern Hour at 04:00, Ivory Ash at 08:00, round again */
const FIRST = 2
export interface SetNow { slot: number; artist: Artist; live: boolean; start: number; end: number }
/** what the stage holds at `hour` (0..24): the slot's artist, and whether the set is on (false in the changeover) */
export function setAt(hour: number): SetNow {
  const h = ((hour % 24) + 24) % 24, slot = Math.floor(h / SET_H)
  const artist = ARTISTS[(slot + FIRST) % ARTISTS.length], start = slot * SET_H, end = start + SET_H - CHANGE_H
  return { slot, artist, live: h < end, start, end }
}

// ── the audio hook ──
/** the music bus's place for an artist's set (slots `music-concert-<id>-day` / `-night`, shared/music.ts) */
export const concertPlace = (id: string) => `concert-${id}`
/** within this far of the stage (m) the set is what you hear */
export const EAR_R = 45
/** the place the bus plays where the keeper stands: the live set when near the stage, else the Nyx's own area ('nyx') */
export function musicPlaceAt(hour: number, dist: number): string {
  const s = setAt(hour)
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
/** the published zones plus the venue (on the Nyx continent only; the page calls it where it stores the published zones) */
export const withVenue = (zones: readonly Zone[]): Zone[] => [...zones.filter(z => z.id !== VENUE_ID), VENUE_ZONE]

/** world spots (x, z; yaw 0 = facing +z): centre stage, and the two wings beside the stage where the others wait */
export const STAGE_SPOT = { x: VENUE_X0 + 11, z: VENUE_Z0 + 4, yaw: 0 }
export const WING_SPOTS = [{ x: VENUE_X0 + 4.6, z: VENUE_Z0 + 4.5, yaw: 0.5 }, { x: VENUE_X0 + 17.4, z: VENUE_Z0 + 4.5, yaw: -0.5 }]
/** the four lamp heads (on the columns' tops), world x, z */
export const LAMPS = [[7.3, 2.3], [14.7, 2.3], [7.3, 5.7], [14.7, 5.7]].map(([x, z]) => ({ x: VENUE_X0 + x, z: VENUE_Z0 + z }))
/** where each performer stands now: the live artist on stage, the others in the wings (in ARTISTS order) */
export function standings(hour: number): { id: string; x: number; z: number; yaw: number; onStage: boolean }[] {
  const s = setAt(hour)
  let w = 0
  return ARTISTS.map(a => {
    if (s.live && a.id === s.artist.id) return { id: a.id, ...STAGE_SPOT, onStage: true }
    return { id: a.id, ...WING_SPOTS[Math.min(w++, WING_SPOTS.length - 1)], onStage: false }
  })
}

// ── words (placeholders owed to @lark: plain functional lines, no lore) ──
/** PLACEHOLDER, owed to @lark: what a performer says when the keeper talks to them */
export const GREET_PLACEHOLDER: Readonly<Record<string, string>> = {
  'lantern-hour': 'Glad you came by.',
  'ivory-ash': 'Glad you came by.',
  'juniper-wells': 'Glad you came by.',
}
/** PLACEHOLDER, owed to @lark: over the stage during a set with no tracks yet */
export const TUNING_UP = '(tuning up)'
/** PLACEHOLDER (functional label) */
export const BYE = 'Goodbye.'

/** the talk (the page's talk system, shared/npc-talk.tsx): the performer's greeting, then goodbye */
export const concertTalk = (id: string, bye: () => void): TalkNode => ({ line: GREET_PLACEHOLDER[id] ?? GREET_PLACEHOLDER['lantern-hour'], options: [{ label: BYE, pick: bye }] })
