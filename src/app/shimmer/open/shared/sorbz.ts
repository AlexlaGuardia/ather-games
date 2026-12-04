// ── THE SORBZ + THE SORBZ CRADLE (BETA M333, 11-30) ── pure: no React, no three, no storage ──────────────────────────────────────
// Canon: athernyx CANON_GAPS › [RULED] AMENDS the courser radio (Alex 11-30, 3b012cd) + [RULED-AFK] lark batch 11-30d gaps (105786e):
//   · a SORBZ is the album item: a musical orb holding ONE album, collected; the noun is invariant ('a Sorbz', 'three Sorbz'). It
//     replaces the retired Song Crystal. Sold in the NYX ONLY, for Marks (the M317 concert venue; Nyx shops later). The keeper
//     carries it home to the plot.
//   · the SORBZ CRADLE is plot furniture (ather/furniture.ts `cradle`): a Sorbz set in it plays its album across the WHOLE PLOT
//     (the keeper's owned squares, ather/plot.ts), fading out past the edge. The courser does NOT play a Sorbz (Alex 11-30).
// Words: SIGNED lark batch 11-30d (CANON/game/shimmer-lines-batch-2026-11-30d.md, Alex 11-30, MAIN), word for word; sorbz.test.ts
// diffs every one against the canon file.
// Albums + track lists: /root/music/<act>/ (titles as the SIGNED concerts lyric pass 11-30 retitled them). NO take is downloaded yet
// (Alex picks; Suno downloads are limited): a track's `file` is set only when its audio is in public/ (sorbz.test.ts checks every
// one exists), and a Sorbz plays whichever tracks have one, skipping the rest silently. Prices are Jin's (BETA M333).
import { SQ, GRID_HALF, parseSq } from '../ather/plot'

export interface SorbzTrack { n: number; title: string; /** a public/ url, set only when the audio exists */ file?: string }
export interface Album { id: string; title: string; act: string; actName: string; tracks: readonly SorbzTrack[] }
const t = (titles: string[]): SorbzTrack[] => titles.map((title, i) => ({ n: i + 1, title }))
/** one album per act today (the roster is open: an act's next record is one more row) */
export const ALBUMS: readonly Album[] = [
  { id: 'graveyard-shift', title: 'Graveyard Shift', act: 'lantern-hour', actName: 'Lantern Hour',
    tracks: t(['Night Shift Static', 'Night Builders', 'Ashfeld Lullaby', 'Porch Light', 'Second Wind', 'Half a Plan', 'Small Hours', 'The Long Way Home', 'Morning Holds']) },
  { id: 'last-call-testimony', title: 'Last Call Testimony', act: 'ivory-ash', actName: 'Ivory Ash',
    tracks: t(['Eighty-Eight', 'Put It on My Tab', 'Cold Hands', 'Pawn Shop Halo', 'Coomday Crowd', "Crossroads Ain't a Place", 'Solday Suit', 'Last Call Testimony']) },
  { id: 'wind-me-down', title: 'Wind Me Down', act: 'juniper-wells', actName: 'Juniper Wells',
    tracks: t(['Wind Me Down', 'Paper Walls', 'Glass Teeth', 'The Quiet Room', 'Hollow Sovereigns', 'Ember Lullaby', 'Unbury Me', 'Last Dance in the Ballroom']) },
]
export const albumById = (id: string) => ALBUMS.find(a => a.id === id) ?? null
/** the bag item of an album's Sorbz */
export const sorbzItem = (album: string) => `sorbz_${album.replace(/-/g, '_')}`
export const isSorbz = (item: string | null | undefined) => !!item && item.startsWith('sorbz_') && !!albumOfItem(item)
export const albumOfItem = (item: string) => ALBUMS.find(a => sorbzItem(a.id) === item) ?? null
/** the urls a Sorbz plays, in track order: only the tracks whose audio exists (none yet = an empty list = silent) */
export const playlistOf = (a: Album): string[] => a.tracks.flatMap(x => x.file ? [x.file] : [])
/** the music bus place of a Sorbz playing on the plot (shared/music.ts slots `music-sorbz-<album>-day` / `-night`) */
export const sorbzPlace = (album: string) => `sorbz-${album}`

// ── prices (Jin's, M333): Marks, Nyx only ──
export const SORBZ_PRICE = 300
/** the Cradle's price: ather/furniture.ts sorbz_cradle.sold (kept here for the test + the stall) */
export const CRADLE_PRICE = 1_500
/** the stall's id (business/doors.ts FRONT_SHOPS; the venue's acts open it, continent/concerts.ts concertTalk) */
export const SORBZ_STALL = 'sorbz'

// ── words: SIGNED, word for word (batch 11-30d MAIN) ──
export const SORBZ = 'Sorbz'
export const CRADLE_NAME = 'Sorbz Cradle'
/** B2 */ export const CRADLE_BLURB = 'Holds one Sorbz. Set an album in it and the whole plot can hear it.'
/** B3a */ export const CRADLE_SET = 'E · set a Sorbz'
/** B3b */ export const CRADLE_CHANGE = 'E · change the Sorbz'
/** B3c */ export const CRADLE_TAKE_OUT = 'Take it out'
/** B4 */ export const CRADLE_EMPTY = 'No Sorbz yet. Concerts sell them, and so do some shops.'
/** B5 */ export const CRADLE_IDLE = 'Quiet for now.'
/** B6 */ export const cradleSetToast = (album: string, act: string) => `${album}, by ${act}. The whole plot can hear it.`
/** B7 */ export const CRADLE_OUT_TOAST = 'The plot goes quiet.'
/** C1 */ export const sorbzBlurb = (album: string, act: string) => `A Sorbz of ${album}, by ${act}. Set it in a Sorbz Cradle and your plot plays it.`
/** C1 tile / card label */ export const sorbzLabel = (album: string) => `Sorbz · ${album}`
/** C2 */ export const sorbzBoughtToast = (album: string) => `${album} is yours. Take it home and set it playing.`
/** C3 (SIGNED 11-30d, wired by lark 11-30f 2b, BETA M410): the act on stage says this when the first Sorbz is bought at its show,
 *  once per visit. Keyed by concerts.ts act id; spoken on the mortal side, so Ivory Ash keeps the signed em dash. */
export const FIRST_BUY: Readonly<Record<string, string>> = {
  'lantern-hour': 'Take it home. It sounds best late.',
  'ivory-ash': 'Paid in full — first time this bar has seen that.',
  'juniper-wells': 'Play it after dark. It was never meant for daylight.',
}
/** the C3 line for a buy at `act`'s live show (null = no show on, or that act already said it this visit; `said` is updated) */
export function firstBuyLine(act: string | null | undefined, said: Set<string>): string | null {
  if (!act || said.has(act) || !FIRST_BUY[act]) return null
  said.add(act)
  return FIRST_BUY[act]
}

// ── the plot's ear: where the Cradle is heard ──
/** past the plot's edge the album fades to nothing over this many metres (the bus crossfades it out as you cross) */
export const EDGE_FADE = 8
/** how far (m) a point is from the keeper's plot: 0 inside an owned square, else the distance to the nearest owned square */
export function plotDistance(x: number, z: number, owned: Iterable<string>): number {
  let best = Infinity
  for (const id of owned) {
    const { i, j } = parseSq(id)
    const x0 = i * SQ - GRID_HALF, z0 = j * SQ - GRID_HALF
    const dx = Math.max(x0 - x, 0, x - (x0 + SQ)), dz = Math.max(z0 - z, 0, z - (z0 + SQ))
    const d = Math.hypot(dx, dz)
    if (d < best) best = d
    if (best === 0) return 0
  }
  return best
}
/** the Cradle's level at a point: 1 anywhere on the plot, falling to 0 over EDGE_FADE past its edge */
export const plotEar = (x: number, z: number, owned: Iterable<string>) => Math.max(0, Math.min(1, 1 - plotDistance(x, z, owned) / EDGE_FADE))
/** the album the plot plays at this point: the set Sorbz's album while the keeper can hear it, else null (the area music) */
export function plotAlbumAt(x: number, z: number, owned: Iterable<string>, setSorbz: string | null | undefined): string | null {
  const a = setSorbz ? albumOfItem(setSorbz) : null
  return a && plotEar(x, z, owned) > 0 ? a.id : null
}
