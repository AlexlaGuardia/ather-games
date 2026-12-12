// BETA M493 s12: THE AIRLOCK CLOCK in the open-world Crucible (plan s3's unbuilt half: "airlocks animate shut on the clock;
// pressure damage; HUD timer"). Canon (game/pyramid-zero.md, the Match Shape ruling 2026-08-03): each floor stays passable for its
// window, then its airlocks close and the pressure drops ("slowly killing"); ascension = survive AND reach the stairs before the
// seal. The clock itself is play3d's crucible-phases.ts (a pure function of elapsed seconds, one answer on every client); this file
// maps it onto crucible-map.ts's floors:
//   City (level 0), Dawn (1)  open -> sealing (a warning tail) -> SEALED: every stair up from that floor is shut (its airlock
//                             fills the opening in the floor above: crucible-map.ts CrucibleStair.hatch) and the floor drains
//                             (pressure dps, ramped); bots no longer start up a sealed floor's stair.
//   Throne (2)                its clock runs, but it never seals and never drains: Alex 12-08 Q5 = when the Throne's time is up
//                             the Puppet Guards turn on the survivors until one squad is left (a later slice). The way to the
//                             Vault is the wooden door, not an airlock.
//   Vault (3)                 no clock.
// Elapsed: solo = game seconds since the squads mounted (the match's own t: a slow box sees the same match, only slower); a match
// room = wall seconds since the room's first keeper (rank 1's `since`): every client reads the same clock without a word on the relay.
// PURE (no react, no three). Test: crucible-airlock.test.ts.
import { crucibleAt, DEFAULT_TUNE, TUNING, type ClockTune, type LevelPhase } from '../../play3d/crucible-phases'
import type { Crucible, CrucibleStair, CruciblePart } from './crucible-map'
import { liveResultLine } from './crucible-guards'   // BETA M493 s13

export interface AirlockTune extends ClockTune { on: boolean }

/** ?crucible=1&squads=N: the clock runs (canon 5 min a floor); &clock=0 = off (the s11 page); &floorSec=30..600 = a test match */
export function airlockTune(search: string): AirlockTune {
  const q = new URLSearchParams(search)
  const f = Number(q.get('floorSec'))
  const floorSec = Number.isFinite(f) && f >= 30 && f <= 600 ? f : DEFAULT_TUNE.floorSec
  // a short test floor keeps the warning tail's share of the canon floor (45 of 300)
  return { on: q.get('clock') !== '0', floorSec, glyphSec: DEFAULT_TUNE.glyphSec, warnSec: Math.round(DEFAULT_TUNE.warnSec * floorSec / DEFAULT_TUNE.floorSec) }
}

/** the floors that seal (City, Dawn). The Throne does not (Q5: the Guards finish it), the Vault has no clock. */
export const SEALS = [true, true, false, false] as const

export interface FloorClock { level: number; phase: LevelPhase | 'none'; endsIn: number; shut: boolean; dps: number }
export interface AirlockState { elapsed: number; glyph: boolean; glyphIn: number; floors: FloorClock[] }

export function airlockAt(elapsed: number, tune: ClockTune = DEFAULT_TUNE): AirlockState {
  const s = crucibleAt(elapsed, tune)
  const floors: FloorClock[] = [0, 1, 2, 3].map(level => {
    const l = s.levels[level]
    if (!l) return { level, phase: 'none', endsIn: 0, shut: false, dps: 0 }
    const seals = SEALS[level]
    return { level, phase: l.phase, endsIn: l.endsIn, shut: seals && l.phase === 'sealed', dps: seals ? l.pressureDps : 0 }
  })
  return { elapsed: s.elapsed, glyph: s.matchPhase === 'glyph', glyphIn: Math.max(0, tune.glyphSec - s.elapsed), floors }
}

/** may a body start up this stair now? (its floor not sealed) */
export const stairOpen = (st: AirlockState, stair: Pick<CrucibleStair, 'level'>) => !st.floors[stair.level]?.shut

/** the shut airlocks as solid parts (kind 'door': a sealed door, the map's own word): one per stair whose floor is sealed.
 *  `keep(box)` false = leave that one open this frame (the keeper is inside its box: never seal a body into a wall). */
export function shutGates(c: Pick<Crucible, 'stairs'>, st: AirlockState, keep: (b: CrucibleStair['hatch']) => boolean = () => true): CruciblePart[] {
  const out: CruciblePart[] = []
  for (const s of c.stairs) if (st.floors[s.level]?.shut && keep(s.hatch)) out.push({ ...s.hatch, kind: 'door', chamber: s.chamber, level: s.level + 1 })
  return out
}

/** replace the live gate list in place (crucible-map's solids() reads the same array); true = it changed */
export function setGates(c: Pick<Crucible, 'gates'>, next: CruciblePart[]): boolean {
  const same = next.length === c.gates.length && next.every((g, i) => c.gates[i] && g.x0 === c.gates[i].x0 && g.z0 === c.gates[i].z0 && g.level === c.gates[i].level)
  if (same) return false
  c.gates.length = 0; c.gates.push(...next)
  return true
}

const mmss = (s: number) => { const t = Math.max(0, Math.ceil(s)); return `${Math.floor(t / 60)}:${String(t % 60).padStart(2, '0')}` }

/** seconds until this floor's window ends (its seal on City / Dawn; the Throne's time), whatever phase it is in */
export function sealIn(st: AirlockState, level: number, tune: ClockTune = DEFAULT_TUNE): number {
  const f = st.floors[level]
  if (!f || f.phase === 'none' || f.phase === 'sealed') return 0
  const warn = Math.min(tune.warnSec, tune.floorSec / 2)
  return f.phase === 'pending' ? f.endsIn + tune.floorSec : f.phase === 'open' ? f.endsIn + warn : f.endsIn
}

/** the Throne's time spent: the guards' turn (lark 12-12b row 4 SIGNED); also the turn's cue on the screen (crucible-throne-cue.tsx) */
export const THRONE_SPENT = 'the guards turn'
/** the HUD's clock words for the floor the keeper stands on (CRU_CLOCK_UI: lark 12-10e SIGNED by Alex, athernyx 5af3b01; the Throne's
 *  two: lark 12-12b SIGNED, Magii 2fb708c, CANON/game/shimmer-lines-batch-2026-12-12b.md rows 3 + 4) */
export function clockLine(st: AirlockState, level: number, tune: ClockTune = DEFAULT_TUNE): string {
  if (st.glyph) return `glyph fades in ${mmss(st.glyphIn)}`
  const f = st.floors[level]
  if (!f || f.phase === 'none') return ''
  if (!SEALS[level]) return f.phase === 'sealed' ? THRONE_SPENT : `guards turn in ${mmss(sealIn(st, level, tune))}`
  if (f.phase === 'sealing') return `airlocks closing — ${mmss(f.endsIn)}`
  if (f.phase === 'sealed') return 'shut — pressure dropping'
  return `airlocks close in ${mmss(sealIn(st, level, tune))}`
}

// ── s12b: a SHUT airlock reads as a closed HATCH, not a pit (review s12 point 3). Graybox trim in the Crucible's palette, drawn on
//    BOTH faces (the deck above and the underside the stair climbs into): a dark frame round the rim with gold hazard blocks on it,
//    the split seam down the long axis (two leaves), cross seams every leaf panel, and a row of bolts each side of the split. ──
export type TrimKind = 'frame' | 'hazard' | 'seam' | 'bolt'
export interface TrimBox { kind: TrimKind; x0: number; x1: number; y0: number; y1: number; z0: number; z1: number }
/** colours (the body plate is HATCH_PLATE, lighter than the deck slab so a shut hatch never reads as a hole) */
export const HATCH_PLATE = '#a29c8e'
export const TRIM_COL: Record<TrimKind, string> = { frame: '#34312c', hazard: '#c9a640', seam: '#1e1d1b', bolt: '#cfc8b8' }
export const TRIM = { rim: 0.45, haz: 1.2, seam: 0.14, bolt: 0.2, boltStep: 1.5, panel: 7.5, lift: 0.06 }
export function hatchTrim(h: { x0: number; x1: number; y0: number; y1: number; z0: number; z1: number }): TrimBox[] {
  const out: TrimBox[] = []
  const alongX = h.x1 - h.x0 >= h.z1 - h.z0
  // work in (a = long axis, b = short axis) and map back
  const a0 = alongX ? h.x0 : h.z0, a1 = alongX ? h.x1 : h.z1, b0 = alongX ? h.z0 : h.x0, b1 = alongX ? h.z1 : h.x1
  const bm = (b0 + b1) / 2, R = TRIM.rim, L = TRIM.lift
  for (const face of [1, -1] as const) {
    // top face: from the deck up; underside: from the hatch bottom down
    const base = face === 1 ? h.y1 + 0.04 : h.y0
    const put = (kind: TrimKind, pa0: number, pa1: number, pb0: number, pb1: number, t: number) => {
      const y0 = face === 1 ? base : base - t, y1 = face === 1 ? base + t : base
      out.push(alongX ? { kind, x0: pa0, x1: pa1, z0: pb0, z1: pb1, y0, y1 } : { kind, x0: pb0, x1: pb1, z0: pa0, z1: pa1, y0, y1 })
    }
    // the frame (dark) round the rim
    put('frame', a0, a1, b0, b0 + R, L); put('frame', a0, a1, b1 - R, b1, L)
    put('frame', a0, a0 + R, b0 + R, b1 - R, L); put('frame', a1 - R, a1, b0 + R, b1 - R, L)
    // hazard blocks on the frame: every other HAZ-long run, a hair proud of it (dark frame shows between = the stripes)
    const H = TRIM.haz
    for (let a = a0, i = 0; a < a1 - 1e-6; a += H, i++) if (i % 2 === 0) {
      const e = Math.min(a + H, a1); put('hazard', a, e, b0, b0 + R, L + 0.02); put('hazard', a, e, b1 - R, b1, L + 0.02)
    }
    for (let b = b0 + R, i = 1; b < b1 - R - 1e-6; b += H, i++) if (i % 2 === 0) {
      const e = Math.min(b + H, b1 - R); put('hazard', a0, a0 + R, b, e, L + 0.02); put('hazard', a1 - R, a1, b, e, L + 0.02)
    }
    // the split (two leaves meet down the long axis) + cross seams between leaf panels
    put('seam', a0 + R, a1 - R, bm - TRIM.seam / 2, bm + TRIM.seam / 2, L - 0.02)
    const np = Math.max(1, Math.round((a1 - a0) / TRIM.panel))
    for (let k = 1; k < np; k++) { const a = a0 + (k * (a1 - a0)) / np; put('seam', a - TRIM.seam / 2, a + TRIM.seam / 2, b0 + R, b1 - R, L - 0.02) }
    // bolts: a row each side of the split
    const B = TRIM.bolt, off = 0.5
    for (let a = a0 + R + TRIM.boltStep / 2; a < a1 - R - B; a += TRIM.boltStep)
      for (const b of [bm - off - B, bm + off]) put('bolt', a, a + B, b, b + B, L + 0.04)
  }
  return out
}

export { TUNING as PHASE_TUNING }

// ── the gate: ONE clock at a time, alive exactly while the Crucible's squads are mounted (crucible-view.tsx); the HUD line reads it ──
let live: { st: AirlockState; tune: ClockTune } | null = null
export const airlockLive = () => live
export function setAirlockLive(v: { st: AirlockState; tune: ClockTune } | null) { live = v }
/** the status line's clock part for a floor (page.tsx appends it to 'Pyramid Zero · City'); '' with no clock */
/** s13: once my match is decided (crucible-guards.ts: won / out) that word stands in place of the clock */
export const liveClockLine = (level: number) => liveResultLine() || (live ? clockLine(live.st, level, live.tune) : '')
