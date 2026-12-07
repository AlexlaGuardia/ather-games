// BETA M494 s2: the arcade cabinets' recorded SFX takes, through Alex's yay/nay gate.
// Each cabinet's events have a sounds.json row `arcade-<game>-<event>` (M494 s1, ElevenLabs takes). A cabinet plays a row's take
// ONLY when the row is `yay`; WHICH take = the shared resolver (takes.ts resolveTake: Alex's picks, else the row's own-source takes
// not nay'd, random per play). proposed / nay / no row = null = the cabinet's own synth cue (or silence) exactly as before.
// Pure: the route (/arcade/sfx-takes) and SfxManager (lib/arcade/sfx.ts) share it, and the unit test reads it.
import { resolveTake, takeOverrides, type TakeRow } from '@/app/shimmer/open/shared/takes'

export type ArcadeRow = TakeRow & { status: string; area?: string; vol?: number }
/** the static route serving the slim arcade rows (built from the committed sounds.json) */
export const TAKES_URL = '/arcade/sfx-takes'
export const rowIdOf = (game: string, event: string) => `arcade-${game}-${event}`

/** the files a cabinet plays for this row, or null = keep the cabinet's synth. `over` = a CHECK's `?take=<row id>:<file>` (read-only,
 *  per page load, never a shipped default): it tries a take of the row as if yay + picked; a key that is not one of the row's files is
 *  ignored. */
export function arcadeTake(row: ArcadeRow | undefined, over?: string[]): string[] | null {
  if (!row) return null
  if (over) { const f = over.filter(k => (row.files ?? []).includes(k)); return f.length ? f : null }
  if (row.status !== 'yay') return null
  return resolveTake(row, false)?.files ?? null
}

/** M494 s4: the title-screen loops' area; the hall's own rows are area arcade-hall (= gameTakes(rows, HALL)) */
export const ATTRACT_AREA = 'arcade-attract'
export const HALL = 'hall'
export type GameTakes = Map<string, { files: string[]; vol: number }>
/** event -> take files for one cabinet; only rows that resolve to a take appear (all proposed = an empty map = zero fetches) */
export function gameTakes(rows: ArcadeRow[], game: string, search = '', opts: { attract?: boolean } = {}): GameTakes {
  const over = takeOverrides(search), out: GameTakes = new Map(), pre = `arcade-${game}-`
  for (const r of rows) {
    // M494 s4: a cabinet that opts in also gets its title-screen loop, the one row `arcade-<game>-attract` filed under area
    // arcade-attract (not arcade-<game>, so the per-cabinet "every row is a played event" test stays about the run's events)
    const mine = r.area === `arcade-${game}` || (opts.attract && r.area === ATTRACT_AREA && r.id === `${pre}attract`)
    if (!mine || !r.id.startsWith(pre)) continue
    const files = arcadeTake(r, over.get(r.id))
    if (files) out.set(r.id.slice(pre.length), { files, vol: r.vol ?? 1 })
  }
  return out
}

/** what the route serves: the arcade rows only, without their prose (the cabinet bundles never import the 300 KB sounds.json) */
export function slimRows(rows: (ArcadeRow & Record<string, unknown>)[]): ArcadeRow[] {
  return rows.filter(r => typeof r.area === 'string' && r.area.startsWith('arcade-')).map(r => {
    const o: ArcadeRow = { id: r.id, area: r.area, status: r.status, source: r.source, files: r.files }
    if (r.picks) o.picks = r.picks
    if (r.nays) o.nays = r.nays
    if (typeof r.vol === 'number') o.vol = r.vol
    return o
  })
}

// ── s2b (pure, unit-tested) ─────────────────────────────────────────────────────────────────────────────────────────────────────
/** a take still decoding when its event fired: how long it may land late and still play (a later take would read as lag) */
export const LATE_TAKE_MS = 600
/** decoded within the window -> 'take'; decoded too late -> 'drop' (the moment passed: neither sound); failed -> 'synth' */
export function lateTake(decoded: boolean, waitedMs: number): 'take' | 'synth' | 'drop' {
  if (!decoded) return 'synth'
  return waitedMs <= LATE_TAKE_MS ? 'take' : 'drop'
}
/** the end screen's `best` cue: a real score that beats the best held before this run */
export const isNewBest = (score: number, prevBest: number) => score > 0 && score > prevBest
/** voranyx `ring`: the void ring is closing on you. Fires once on entering the band `warn` inside the ring; re-arms only after you
 *  get `rearm` further in (no chatter while you skim the edge). Returns [fire, nowNear]. */
export function ringNear(dist: number, radius: number, wasNear: boolean, warn = 260, rearm = 120): [boolean, boolean] {
  if (wasNear) return [false, dist > radius - warn - rearm]
  const near = dist > radius - warn
  return [near, near]
}

// ── s4 (pure, unit-tested) ──────────────────────────────────────────────────────────────────────────────────────────────────────
/** the attract loop's gate: it plays only on the title screen. arm() = the cabinet is back on its title; a `start` event = a run
 *  began, which stops the loop at once (onEvent says so) and refuses any restart (a gesture's deferred start landing after the click
 *  that began the run) until the title is armed again. Other loops (the hall's room) are never gated. */
export class LoopGate {
  private run = false
  arm() { this.run = false }
  /** true = this event began a run: stop the attract loop now */
  onEvent(id: string) { if (id !== 'start') return false; this.run = true; return true }
  may(loop: string) { return loop !== 'attract' || !this.run }
}
