// ── LINGSTON = THE GRAND EXCHANGE, the trade hall (BETA M228 s1; canon world/gates.md › LINGSTON IS THE GRAND EXCHANGE,
// Magii fc33140, Alex 11-27). Pure: where the hall stands, its layout in its own frame, the attendants' counter spots and the
// "am I at the counter" test. The hall scene (lingston-hall.tsx), the page's E prompt and the tests all read THIS file.
//
// ★ PLACED (BETA M383 s1, Alex 12-03): Lingston = the ATC's garden (Ather Trading Co.; canon athernyx e302be8 + 583a95c: Benji
// keeps it, the clocktower runs, still the public crossing). It sits at SPOT 2, Brambledelve's three roads (ATC below), laid out
// as a keeper's centre Green on a 300 m square, with the M228 market square (hall, counter, tower, kit houses) behind the Green.
// ★ THE ATC IS THE EXCHANGE: the counter opens the one shared book (exchange-hall-panel.tsx); selling = posting on it.
// TO MOVE IT: change ATC's x / z / yaw. Everything else (the Green, the square, the clearing, the lanterns, the map mark) follows.
// Pure: no React, no three, no localStorage.

/** ★ THE ONE ANCHOR (BETA M383 s1, Alex 12-03 picks): the ATC's GREEN, the centre of Lingston's 300 m garden, at SPOT 2 =
 *  Brambledelve's three roads, 2.1 km NW of spawn (docs/looks/m383-2026-12-03/design.md). yaw: the Green's front (local +z),
 *  where its framed fold-spiral faces and a keeper lands, looks back down the road toward spawn. Everything below hangs off it. */
export const ATC = { x: -1700, z: -1260, yaw: Math.atan2(1700, 1260) } as const
/** the old market square (hall, counter, tower, kit houses) stands this far BEHIND the Green on its axis */
export const SQUARE_BACK = 30
/** the market square's own frame (the M228 hall's anchor): the Green's frame moved SQUARE_BACK back */
export const LINGSTON_STANDIN = { x: ATC.x - Math.sin(ATC.yaw) * SQUARE_BACK, z: ATC.z - Math.cos(ATC.yaw) * SQUARE_BACK, yaw: ATC.yaw } as const
export const LINGSTON = LINGSTON_STANDIN
/** M383 (Alex 12-03 "the center green just in a 300m grid"): Lingston's ground is a 300 m square (a keeper's plot: 15 x 20 m,
 *  plot.ts GRID x SQ) round the Green, kept through the season purge. */
export const ATC_HALF = 150
/** M383 s2 THE KEPT GROUND (the purge-safe gardens' bounds; today only Lingston's square). One list feeds: keptPoints (the spread /
 *  neglect exemptions, below), the Fair's no-go ground (network.ts pickTents / ownerTentSpot), the cloud voids' protected ground
 *  (wilds-voids.ts) and the LEVEL ground (network.ts roadField.level -> relief.ts). y = the level the square is laid at: within a
 *  metre of the raw land's median there (5.6 m), set low enough that the stream bank at its back stays gentle (atc-ground.test). */
export const ATC_LEVEL_Y = 5
export const KEPT_SQUARES: readonly { x: number; z: number; yaw: number; half: number; y: number }[] = [{ x: ATC.x, z: ATC.z, yaw: ATC.yaw, half: ATC_HALF, y: ATC_LEVEL_Y }]
/** how far outside the square's edge the level ground may blend back to the land: relief.ts widens the blend with the height
 *  gap (LEVEL_BANK) from 40 m up to this (soft: no cliff, the roads meet) */
export const KEPT_FADE = 90
/** signed distance from (x, z) to the nearest kept square's edge (<= 0 = on it), and that square */
export function keptEdge(x: number, z: number): { d: number; sq: (typeof KEPT_SQUARES)[number] } | null {
  let best: { d: number; sq: (typeof KEPT_SQUARES)[number] } | null = null
  for (const sq of KEPT_SQUARES) {
    const dx = x - sq.x, dz = z - sq.z, c = Math.cos(sq.yaw), s = Math.sin(sq.yaw)
    const u = Math.abs(dx * c - dz * s) - sq.half, v = Math.abs(dx * s + dz * c) - sq.half
    const d = Math.hypot(Math.max(u, 0), Math.max(v, 0)) + Math.min(Math.max(u, v), 0)
    if (!best || d < best.d) best = { d, sq }
  }
  return best
}
/** within `margin` metres of a kept square (or on it) */
export const inKeptGround = (x: number, z: number, margin = 0) => { const e = keptEdge(x, z); return !!e && e.d < margin }
/** the Green in its own frame: the keeper Green's language (green-view.tsx): kerb ring with four path gaps, four lamps, a landing */
export const ATC_GREEN = { kerbR: 11, lampR: 8, landing: 5 } as const
/** the purge-safe tells: the Green's kerb is GOLD and a ring of lanterns stands round the 300 m edge, lit at every hour */
export const KEPT_GOLD = '#d9b04a', KEPT_LANTERN_STEP = 30
/** the tree clearing: one disc over the Green and the market square behind it (network.ts clearing, blade-grass) */
export const LINGSTON_CLEARING = { x: ATC.x - Math.sin(ATC.yaw) * 15, z: ATC.z - Math.cos(ATC.yaw) * 15, r: 50 } as const
/** the hall's name on the HUD / map (canon: the Grand Exchange is at Lingston) */
export const LINGSTON_NAME = 'Lingston'
export const EXCHANGE_NAME = 'The Grand Exchange'
/** the square's half size (paving), and the tree-clear radius network.ts › clearing() keeps round it */
export const SQUARE_HALF = 17, LINGSTON_CLEAR = LINGSTON_CLEARING.r
/** the hall in the square's frame: an open market hall (columns + roof, no walls) */
export const HALL = { x: 0, z: -5, w: 18, d: 10, h: 4.2 } as const
/** the counter runs along the hall's front, inside it; the attendants stand behind it.
 *  M228 s2 (Alex 11-27 yes): 1.05 m hid the Moglins (~0.9 m tall) to the ears. Now a LOW counter (0.72 m) and the attendants
 *  stand on a STEP (DAIS) behind it, so a keeper at the counter sees each Moglin's head and shoulders (m228-exchange-check 12). */
export const COUNTER = { z: -1.6, half: 6.6, h: 0.72, d: 0.9 } as const
/** the attendants' step behind the counter: from the counter's back face to past the attendants, as long as the counter */
export const DAIS = { h: 0.45, z0: -2.05, z1: -4.0 } as const
/** M228 s1: Jin's count = THREE Moglin attendants (one book, any of them takes an order). Nameless until named (canon). */
export const ATTENDANTS = 3
export const ATTENDANT_X: readonly number[] = [-4.4, -2.2, 3.3]
/** M383 s1: BENJI keeps the ATC (Magii e302be8 / 583a95c) and stands at his counter's middle, among the attendants. He is counter
 *  spot ATTENDANTS (index 3): attendantAt() returns it like any attendant, so E at Benji opens the same Exchange. ★ STAND-IN BODY:
 *  no Benji model exists yet; he is drawn with the folk (Alkin NPC) builder under his own id. */
export const BENJI = ATTENDANTS, BENJI_X = 0.55
export const ATTENDANT_Z = -3.1
/** M385 s3: WEND beside Benji (CANON design-briefs/wend.md): on Strixen's side of him, close in to the counter so his paws rest on
 *  its top (the slab's back edge is COUNTER.z - (d + 0.3) / 2 = -2.2). M385 s5: he IS counter spot WEND (index 4): attendantAt() picks
 *  him when the keeper stands nearer him than Benji, the prompt names him and E opens the same Co. panel (he is its warm face, glossary). */
export const WEND_X = 1.75, WEND_Z = -2.28, WEND = ATTENDANTS + 1
/** the stopped clocktower (a placeholder: a stone tower with a face whose hands do not move) */
export const CLOCKTOWER = { x: 12, z: -10, w: 3.4, h: 15 } as const
/** the kit houses (the settlement trade-house blueprints) on the square's edges, each turned to face the square's centre */
export const FRONTAGE: readonly { profession: 'carpenter' | 'stonemason' | 'jeweler'; x: number; z: number }[] = [
  { profession: 'carpenter', x: -16, z: 4 }, { profession: 'stonemason', x: 16, z: 4 }, { profession: 'jeweler', x: -11, z: -16 },
]
/** every spot behind the counter: the three attendants, then Benji (index BENJI), then Wend (index WEND) */
export const COUNTER_X: readonly number[] = [...ATTENDANT_X, BENJI_X, WEND_X]
/** how near the counter a keeper must stand to speak to an attendant */
export const TALK_R = 3.4

/** the square's frame → world (three.js rotation-y by yaw, then the anchor) */
export function toWorld(lx: number, lz: number, a: { x: number; z: number; yaw: number } = LINGSTON) {
  const c = Math.cos(a.yaw), s = Math.sin(a.yaw)
  return { x: a.x + lx * c + lz * s, z: a.z - lx * s + lz * c }
}
/** world → the square's frame */
export function toLocal(wx: number, wz: number, a: { x: number; z: number; yaw: number } = LINGSTON) {
  const dx = wx - a.x, dz = wz - a.z, c = Math.cos(a.yaw), s = Math.sin(a.yaw)
  return { x: dx * c - dz * s, z: dx * s + dz * c }
}
/** the keeper is on Lingston's ground (the HUD names the place as you walk in) */
export const onLingston = (wx: number, wz: number) => inATC(wx, wz)
/** M383: inside Lingston's 300 m square (the ATC's frame, centred on the Green) */
export function inATC(wx: number, wz: number): boolean { const p = toLocal(wx, wz, ATC); return Math.abs(p.x) <= ATC_HALF && Math.abs(p.z) <= ATC_HALF }
/** each attendant's world spot + the yaw that faces the keeper's side of the counter */
export function attendantSpots(): { i: number; x: number; z: number; yaw: number }[] {
  return COUNTER_X.map((lx, i) => ({ i, ...toWorld(lx, i === WEND ? WEND_Z : ATTENDANT_Z), yaw: LINGSTON.yaw }))
}
/** the attendant a keeper at (wx, wz) can speak to: in front of the counter (the keeper's side), within TALK_R. -1 = none */
export function attendantAt(wx: number, wz: number): number {
  const p = toLocal(wx, wz)
  if (p.z < COUNTER.z || p.z > COUNTER.z + TALK_R) return -1
  let best = -1, bd = Infinity
  COUNTER_X.forEach((lx, i) => { const d = Math.hypot(p.x - lx, p.z - ATTENDANT_Z); if (d < bd && d < TALK_R + 1.6) { bd = d; best = i } })
  return best
}
/** a kit house's pad in world (yaw per settlement-lots: forward = (-sin yaw, -cos yaw) points at the square's centre) */
export function frontageLots() {
  return FRONTAGE.map((f, k) => {
    const w = toWorld(f.x, f.z)
    return { id: `lingston-${k}`, settlement: 'lingston', profession: f.profession, folkId: '', x: w.x, z: w.z, yaw: Math.atan2(w.x - LINGSTON.x, w.z - LINGSTON.z), w: 13.5, d: 8.5 }
  })
}

/** M383: the Green's frame → world */
export const atcWorld = (lx: number, lz: number) => toWorld(lx, lz, ATC)
/** M383: the lanterns on the 300 m edge, every KEPT_LANTERN_STEP m, in the Green's frame (corners once each) */
export function keptLanterns(): { x: number; z: number }[] {
  const out: { x: number; z: number }[] = [], n = Math.round((ATC_HALF * 2) / KEPT_LANTERN_STEP)
  for (let k = 0; k < n; k++) { const t = -ATC_HALF + k * KEPT_LANTERN_STEP; out.push({ x: t, z: -ATC_HALF }, { x: ATC_HALF, z: t }, { x: -t, z: ATC_HALF }, { x: -ATC_HALF, z: -t }) }
  return out
}
/** M383 PURGE-SAFE: the points whose zone the spread never takes back and neglect never loses (page.tsx catchUp feeds these
 *  to rollSections' exempt set and neglect's `never`): the Green and the four corners of the 300 m square, so a square that
 *  straddles a zone edge keeps every zone it touches. */
export function keptPoints(): { x: number; z: number }[] {
  return KEPT_SQUARES.flatMap(sq => [toWorld(0, 0, sq), ...[[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([a, b]) => toWorld(a * sq.half, b * sq.half, sq))])
}
/** M383 "the clocktower RUNS" (Magii 583a95c: Otto mended it): the hands keep the open world's day (nodes.ts GAME_DAY_MS = one
 *  day). A 12-hour dial: the hour hand turns twice a day, the minute hand 24 times. Angles in radians, clockwise from 12. */
export function clockHands(t: number, dayMs = 64 * 60 * 1000): { hour: number; minute: number } {
  const day = (((t % dayMs) + dayMs) % dayMs) / dayMs, TAU = Math.PI * 2
  return { hour: ((day * 2) % 1) * TAU, minute: ((day * 24) % 1) * TAU }
}
