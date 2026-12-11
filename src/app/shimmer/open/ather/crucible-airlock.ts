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

/** the HUD's clock words for the floor the keeper stands on (plain functional labels, @lark may reword: CRU_CLOCK_UI) */
export function clockLine(st: AirlockState, level: number, tune: ClockTune = DEFAULT_TUNE): string {
  if (st.glyph) return `released in ${mmss(st.glyphIn)}`
  const f = st.floors[level]
  if (!f || f.phase === 'none') return ''
  if (!SEALS[level]) return f.phase === 'sealed' ? 'time' : mmss(sealIn(st, level, tune))
  if (f.phase === 'sealing') return `airlocks sealing ${mmss(f.endsIn)}`
  if (f.phase === 'sealed') return 'sealed · pressure dropping'
  return `airlocks seal in ${mmss(sealIn(st, level, tune))}`
}

export { TUNING as PHASE_TUNING }

// ── the gate: ONE clock at a time, alive exactly while the Crucible's squads are mounted (crucible-view.tsx); the HUD line reads it ──
let live: { st: AirlockState; tune: ClockTune } | null = null
export const airlockLive = () => live
export function setAirlockLive(v: { st: AirlockState; tune: ClockTune } | null) { live = v }
/** the status line's clock part for a floor (page.tsx appends it to 'Pyramid Zero · City'); '' with no clock */
export const liveClockLine = (level: number) => (live ? clockLine(live.st, level, live.tune) : '')
