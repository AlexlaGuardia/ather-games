// ── MAGI TAVERNS (BETA M392 s1, plan s7 in docs/plans/m368-magii-phone-plan.md). PURE: shared by the server purse
// (lib/accounts/purse.ts refuses a buy-in at a tavern still hidden) and the lobby (app/magii/taverns-panel.tsx), so both
// unlock by one rule.
//
// Canon (athernyx CANON_GAPS, Alex 12-03): one Magi tavern in every Nyx town, the Citadel too; each a hidden gem found ONLY
// by playing Magi; certain first: Gale Haven, Michivile, Ashfeld. Ashfeld's = THE FALLEN CAP, Gale Haven's = THE SLACK SAIL,
// Michivile's = THE MOORING POST (all RULED 12-03, athernyx e035880). A tavern added later before Magii names it: those rows carry name: null + placeholder: true and the lobby shows the
// plain functional label "<town> tavern" until Magii names them. Never put an invented name here.
//
// The UNLOCK = games finished at any Magi table (the simplest progress signal that already exists): signed in, the server
// counts the account's SETTLED purse_tables rows (a table paid once at its end; the tutorial never settles); signed out, the
// card save's gamesPlayed. Build call, Alex to tune the thresholds + stakes.
import { STAKES } from './purse-rules'
import { roomKey } from '../app/magii/lib/quick-match'

export interface Tavern {
  id: string
  /** canon town (spelling from athernyx world/locations.md) */
  town: string
  /** canon tavern name, or null while Magii has not named it */
  name: string | null
  /** true = the shown name is a functional placeholder (owed to Magii / @lark) */
  placeholder: boolean
  /** games finished before the tavern is found */
  unlockGames: number
  /** the buy-ins its table takes (each one of purse-rules STAKES) */
  stakes: readonly number[]
  /** tables in the room (s1: one) */
  tables: number
  /** the room's colour on the lobby tile */
  accent: string
}

export const TAVERNS: readonly Tavern[] = [
  { id: 'fallen-cap', town: 'Ashfeld', name: 'The Fallen Cap', placeholder: false, unlockGames: 0, stakes: [0, 10], tables: 1, accent: '#c98a4b' },
  // RULED 12-03 (athernyx e035880, glossary 'Slack Sail, the'): Gale Haven's Magi tavern
  { id: 'gale-haven', town: 'Gale Haven', name: 'The Slack Sail', placeholder: false, unlockGames: 5, stakes: [10, 50], tables: 1, accent: '#6fa8c9' },
  // RULED 12-03 (athernyx e035880, glossary 'Mooring Post, the'): Michivile's Magi tavern, by its sky-port
  { id: 'michivile', town: 'Michivile', name: 'The Mooring Post', placeholder: false, unlockGames: 15, stakes: [50, 100], tables: 1, accent: '#9b7fd1' },
]

export const TAVERN_TABLE_PREFIX = 'tav-'

// The player-read tavern words: SIGNED lark batch 12-03m MAIN (athernyx CANON/game/shimmer-lines-batch-2026-12-03m.md),
// word for word, keyed by its line ids (magi-taverns.test reads the canon file). Build notes from the batch: the singular at
// n = 1 ('1 more game', '1 game played'); {tavern} capitalised when it starts a sentence, lower-case 'the' mid-line.
export const TAVERN_LINES = {
  'tavern.title': 'Taverns',
  'tavern.found': 'Found',
  'tavern.locked': 'Locked · {n} more games',
  'tavern.played': '{n} games played',
  'tavern.sit': 'Sit down at {tavern}',
  'tavern.hidden': '{tavern} is still hidden. Play {n} more games of Magi to find it.',
  'tavern.buyin': '{tavern} does not take that buy-in.',
} as const

/** fill a line: {n} with the singular branch at 1 ('games' → 'game'), {tavern} as given */
export function tavernLine(key: keyof typeof TAVERN_LINES, v: { n?: number; tavern?: string } = {}): string {
  let s: string = TAVERN_LINES[key]
  if (v.n !== undefined) s = (v.n === 1 ? s.replace('{n} more games', '{n} more game').replace('{n} games', '{n} game') : s).replace('{n}', String(v.n))
  if (v.tavern !== undefined) s = s.replace('{tavern}', v.tavern)
  return s
}

export function getTavern(id: unknown): Tavern | null {
  return TAVERNS.find(t => t.id === id) ?? null
}

/** what the lobby shows: the canon name (capitalised: 'The Slack Sail'), else the plain "<town> tavern" label */
export function tavernLabel(t: Tavern): string {
  return t.name ?? `${t.town} tavern`
}

/** the name mid-line ('Sit down at the Slack Sail'): a leading 'The' goes lower-case (batch 12-03m note 3) */
export function tavernMid(t: Tavern): string {
  return tavernLabel(t).replace(/^The /, 'the ')
}

export interface TavernView extends Tavern { label: string; open: boolean; gamesLeft: number }

/** the unlock rule, the ONE place: found once `games` reach the tavern's count */
export function found(t: Tavern, games: number): boolean {
  return Math.max(0, Math.floor(Number(games) || 0)) >= t.unlockGames
}

/** every tavern with its state for a player who has finished `games` games */
export function tavernsFor(games: number): TavernView[] {
  const g = Math.max(0, Math.floor(Number(games) || 0))
  return TAVERNS.map(t => ({ ...t, label: tavernLabel(t), open: found(t, g), gamesLeft: Math.max(0, t.unlockGames - g) }))
}

/** the refusal for a tavern still hidden (signed 12-03m tavern.hidden; the name starts the sentence, so capitalised) */
export function lockedLine(t: Tavern, games: number): string {
  const left = Math.max(0, t.unlockGames - Math.max(0, Math.floor(Number(games) || 0)))
  return tavernLine('tavern.hidden', { tavern: tavernLabel(t), n: left })
}

export type SeatResult = { ok: true; tableId: string; tavern: Tavern } | { ok: false; error: string }

/** Sit down at a tavern's table: the ONE routing + unlock rule. `nonce` makes the table id (unique per hand). */
export function tavernSeat(id: unknown, games: number, stake: unknown, nonce: string): SeatResult {
  const t = getTavern(id)
  if (!t) return { ok: false, error: 'No such tavern.' }
  const g = Math.max(0, Math.floor(Number(games) || 0))
  if (!found(t, g)) return { ok: false, error: lockedLine(t, g) }
  const s = Number(stake)
  if (!t.stakes.includes(s) || !(STAKES as readonly number[]).includes(s)) return { ok: false, error: tavernLine('tavern.buyin', { tavern: tavernLabel(t) }) }
  const n = String(nonce).replace(/[^A-Za-z0-9]/g, '').slice(0, 40) || 'x'
  return { ok: true, tableId: `${TAVERN_TABLE_PREFIX}${t.id}-${n}`, tavern: t }
}

/** which tavern a purse table id belongs to (null = not a tavern table) */
export function tavernOfTable(tableId: unknown): Tavern | null {
  if (typeof tableId !== 'string' || !tableId.startsWith(TAVERN_TABLE_PREFIX)) return null
  const rest = tableId.slice(TAVERN_TABLE_PREFIX.length)
  // longest id first so a future 'x' never shadows 'x-y'
  return [...TAVERNS].sort((a, b) => b.id.length - a.id.length).find(t => rest.startsWith(`${t.id}-`)) ?? null
}

// ── M392 s2: SHARED TAVERN ROOMS. A tavern + buy-in tier is one quick-match room (app/magii/lib/quick-match.ts): the players
// who sit down at the same tavern and tier wait in one line and share a table (4 real players, or the wait runs out and the
// regulars fill). The route checks THIS before it lets anyone into the line, so a hidden tavern / wrong buy-in never queues.
export type RoomResult = { ok: true; room: string; tavern: Tavern; stake: number } | { ok: false; error: string; status: 400 | 403 }

/** may a player who has finished `games` games wait in this tavern's room at this buy-in? (403 = hidden, 400 = bad ask) */
export function tavernRoom(id: unknown, games: number, stake: unknown): RoomResult {
  const t = getTavern(id)
  if (!t) return { ok: false, error: 'No such tavern.', status: 400 }
  const seat = tavernSeat(id, games, stake, 'x')
  if (!seat.ok) return { ok: false, error: seat.error, status: found(t, games) ? 400 : 403 }
  return { ok: true, room: roomKey(t.id, Number(stake)), tavern: t, stake: Number(stake) }
}

/** the tavern a room key names (null = the public line or a bad key) */
export function tavernOfRoom(room: unknown): { tavern: Tavern; stake: number } | null {
  const m = typeof room === 'string' ? /^tav:([a-z0-9-]+):(\d+)$/.exec(room) : null
  const t = m ? getTavern(m[1]) : null
  return t && m ? { tavern: t, stake: Number(m[2]) } : null
}

/** the purse table id for one hand at a shared tavern table: `tav-<tavern>-<code>g<deal>` (one buy-in per player per deal) */
export function sharedTavernTableId(t: Tavern, code: string, gen: number): string {
  return `${TAVERN_TABLE_PREFIX}${t.id}-${String(code).replace(/[^A-Za-z0-9]/g, '').slice(0, 16)}g${Math.max(0, Math.floor(gen) || 0)}`
}
