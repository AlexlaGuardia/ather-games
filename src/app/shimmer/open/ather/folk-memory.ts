// ── THE SETTLEMENT MOGLINS REMEMBER WHO VISITS (BETA M158 s1, Alex 11-25) ──────────────────────────────────────────────────
// Each settlement keeps, per KEEPER, how many times that keeper visited and when last. A return visit opens each Moglin's hello
// with a remembered greeting that says the keeper's name (folk-memory-lines.ts, placeholders owed to @lark, SIGNED=false).
//
// ★ WHO + WHERE: a GARDEN key (`open.folkMemory.v1`, every keeper on the account's plot shares one record, keyed by keeper id),
//   so two keepers of one account are each remembered by their own name. Local + the cloud save's garden whitelist; no server
//   table: settlements and their folk exist only in the visiting keeper's own world. HOST/GUEST (the row's open question, the
//   simplest call): a guest's visits are recorded in the GUEST's own garden; the host's folk never name a guest's past visits.
// ★ THE NAME: only the player-given keeper name (keeper-roster.ts › keeperName, M66 s3), never an account / login name, and only
//   when it passes spokenName's filter. Anonymous (no roster), unnamed, or a refused name: 'Keeper'. The name is read live at
//   each talk, never stored here (a rename is heard at once; the record holds no player text).
// ★ A VISIT: the first talk opened in a settlement on this page, or one after VISIT_GAP_MS since that keeper's last there. A
//   reload is a new visit (the row's check: visit, reload, visit again = named).
import { REMEMBER, type RememberSlot } from './folk-memory-lines'

export const FOLK_MEMORY_KEY = 'open.folkMemory.v1'
export interface Visit { n: number; last: number }
export interface FolkMemory { v: 1; s: Record<string, Record<string, Visit>>   // settlement id -> keeper id -> visits
  /** M436: keeper id -> the Moglin (folk) ids this keeper has talked to, oldest first (who a Moglin has MET) */ m?: Record<string, string[]> }
export const freshMemory = (): FolkMemory => ({ v: 1, s: {} })

/** A new visit if this keeper's last one here is at least this old (a long play session that comes back later). */
export const VISIT_GAP_MS = 30 * 60 * 1000
/** Visits after which a keeper is a regular. */
export const OFTEN_VISITS = 5
/** Away this long, the greeting is the long-away one. */
export const LONG_AWAY_MS = 7 * 24 * 3600 * 1000
/** Fallback name: a bad, missing or anonymous keeper name. */
export const KEEPER_FALLBACK = 'Keeper'
/** The anonymous keeper's id in the record (no roster). */
export const ANON_KEEPER = 'anon'

export function parseMemory(raw: string | null): FolkMemory {
  try {
    const m = raw ? JSON.parse(raw) : null
    if (!m || m.v !== 1 || typeof m.s !== 'object' || !m.s) return freshMemory()
    const s: FolkMemory['s'] = {}
    for (const [sid, ks] of Object.entries(m.s as Record<string, unknown>)) {
      if (!ks || typeof ks !== 'object') continue
      for (const [kid, v] of Object.entries(ks as Record<string, Visit>)) {
        if (v && Number.isFinite(v.n) && v.n > 0 && Number.isFinite(v.last)) (s[sid] ??= {})[kid] = { n: Math.floor(v.n), last: v.last }
      }
    }
    const met: Record<string, string[]> = {}
    if (m.m && typeof m.m === 'object') for (const [kid, ids] of Object.entries(m.m as Record<string, unknown>)) {
      if (Array.isArray(ids)) { const ok = ids.filter((x): x is string => typeof x === 'string' && x.length > 0 && x.length < 120); if (ok.length) met[kid] = ok.slice(-MET_CAP) }
    }
    return Object.keys(met).length ? { v: 1, s, m: met } : { v: 1, s }
  } catch { return freshMemory() }
}

/** What a talk opening at `sid` makes of the record: a new visit (counted) or the same one (unchanged).
 *  `seen` = visits already counted on this page (`${sid}|${keeper}`), mutated. Returns the record, this visit's number and the
 *  time of the visit BEFORE it (null on a first visit). Pure apart from `seen`. */
export function noteVisit(m: FolkMemory, sid: string, keeper: string, now: number, seen: Set<string>): { mem: FolkMemory; n: number; prevLast: number | null; counted: boolean } {
  const old = m.s[sid]?.[keeper], tag = `${sid}|${keeper}`
  const counted = !old || !seen.has(tag) || now - old.last >= VISIT_GAP_MS
  seen.add(tag)
  if (!counted) return { mem: m, n: old.n, prevLast: old.n > 1 ? old.last : null, counted }
  const n = (old?.n ?? 0) + 1
  return { mem: { ...m, v: 1, s: { ...m.s, [sid]: { ...m.s[sid], [keeper]: { n, last: now } } } }, n, prevLast: old?.last ?? null, counted }
}

/** M436: the most Moglin ids kept per keeper (oldest dropped). */
export const MET_CAP = 400
/** M436: has this keeper talked to this Moglin before? */
export const hasMet = (m: FolkMemory, keeper: string, folkId: string) => !!m.m?.[keeper]?.includes(folkId)
/** M436: the record with this Moglin met by this keeper (the same object when it already was). */
export function withMet(m: FolkMemory, keeper: string, folkId: string): FolkMemory {
  if (hasMet(m, keeper, folkId)) return m
  return { ...m, m: { ...m.m, [keeper]: [...(m.m?.[keeper] ?? []), folkId].slice(-MET_CAP) } }
}

// A short list of words no Moglin will say back (build list, not canon). Three tests, all on the lower-cased name:
//   1. any WORD of the name is on the list ('Dick Wren' refused, 'Dickens' kept: a whole-word match, no Scunthorpe problem);
//   2. letters spelled out one per word ('f u c k') are joined and tested the same way;
//   3. the name squashed to letters CONTAINS one of the LONG, unambiguous ones ('xxnigger', 'Wrenfaggot').
// Digits and symbols never reach here: a name must be letters (+ space ' - .) to be spoken at all.
const REFUSE = new Set(['fuck', 'fucker', 'shit', 'cunt', 'bitch', 'nigger', 'nigga', 'faggot', 'fag', 'retard', 'whore', 'slut', 'rape',
  'rapist', 'cock', 'dick', 'pussy', 'penis', 'vagina', 'porn', 'nazi', 'hitler', 'kike', 'spic', 'chink', 'tranny', 'dyke', 'twat',
  'wank', 'wanker', 'bastard', 'asshole', 'arse', 'cum', 'jizz', 'dildo', 'motherfucker'])
const REFUSE_INSIDE = ['fuck', 'nigger', 'nigga', 'faggot', 'asshole', 'motherf', 'retard', 'rapist', 'hitler', 'tranny']

/** The name a Moglin says: the player's keeper name if it is a plain name and not refused, else 'Keeper'. */
export function spokenName(raw: string | null | undefined): string {
  const name = String(raw ?? '').replace(/\s+/g, ' ').replace(/[\u0000-\u001f\u007f]/g, '').trim().slice(0, 20).trim()
  if (name.length < 2) return KEEPER_FALLBACK
  if (!/^\p{L}[\p{L}\p{M} '’.-]*$/u.test(name)) return KEEPER_FALLBACK   // letters + space ' - . only, starting on a letter
  const words = name.toLowerCase().split(/[^\p{L}]+/u).filter(Boolean)
  if (words.some(w => REFUSE.has(w))) return KEEPER_FALLBACK
  const singles = words.filter(w => w.length === 1).join('')
  if (singles.length >= 3 && [...REFUSE].some(r => singles.includes(r))) return KEEPER_FALLBACK
  const squashed = words.join('')
  if (REFUSE_INSIDE.some(r => squashed.includes(r))) return KEEPER_FALLBACK
  return name
}

/** Put the keeper's name in a line. split/join, so a '$' in a name is never read as a replace pattern. */
export const fillKeeper = (line: string, name: string) => line.split('{KEEPER}').join(name)

/** Which greeting a visit earns, or null (a first visit: nobody remembers you yet). */
export function rememberSlot(n: number, prevLast: number | null, now: number): RememberSlot | null {
  if (n < 2) return null
  if (prevLast !== null && now - prevLast >= LONG_AWAY_MS) return 'longAway'
  return n >= OFTEN_VISITS ? 'often' : 'again'
}

/** The remembered greeting a Moglin opens with on this visit, name filled; null on a first visit. Fixed by the Moglin + the
 *  visit number (one Moglin says one line all visit; the next visit may pick another of the pool). */
export function rememberLine(folkId: string, n: number, prevLast: number | null, now: number, name: string): string | null {
  const slot = rememberSlot(n, prevLast, now); if (!slot) return null
  const pool = REMEMBER[slot], key = `${folkId}#${n}`
  let h = 0; for (let i = 0; i < key.length; i++) h = (h * 31 + key.charCodeAt(i)) >>> 0
  return fillKeeper(pool[h % pool.length], name)
}
