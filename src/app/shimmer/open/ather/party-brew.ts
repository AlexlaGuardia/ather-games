// ── A BREWING: alchemy with a party on the host's plot (M57 slice 3a, the PURE model; hub 9bf57e68 #15633) ──────────────────
// CANON (game/alchemy.md): 08-29 a brewing is hosted on a keeper's plot, more hands brew more per ingredient with a DIMINISHING
// return, and it gives MORE, never ONLY (no recipe behind company). 09-16: the host starts the recipe, guests take steps, an
// ingredient AND a performed step are both a contribution, every hand leaves the pour with a bottle, bottle-only (no recipe
// learned), skill follows the hand. 11-21 THE ALCHEMY SET: the recipe opens and closes at the Desk, so the Desk's last step
// IS the pour here (supersedes 09-16's cauldron-last, which named the old four).
// BUILD (Jin): the claim rule, the curve, the split, the boon roll. Everything here is data in, data out, so the relay
// (slice 3b) only ships a Brewing and the actions; every client runs the same functions on the same state.
//   · steps run in DEPENDENCY order, not index order: a step is OPEN once every intermediate it takes has been made (the
//     Health Salve's crush and its simmer can run side by side on two stations).
//   · a hand claims an open step and spends that step's RAW inputs from ITS OWN bag; intermediates come from the brewing's
//     shared pool (made by whoever ran the step before). One step per hand at a time.
//   · the pour: total bottles = max(hands, round(makes × yieldMult(hands))), yieldMult flattens near four; every hand gets 1,
//     the rest goes by contribution (steps run + ingredient units given), the host winning ties. A solo brewing pours exactly
//     what a solo brew does (makes), so the host never loses by opening the fold.
//   · the alchemist boon (alchemist-boon.ts) rolls ONCE PER HAND at the pour; each hit is one more bottle for that hand.
// Run: npx tsx src/app/shimmer/open/ather/party-brew.test.ts
import { ALC_POTIONS, pickFor, stepMakes, type Have } from './alchemy-set'
import { holdUntil } from '@/lib/accounts/brewing-rules'
import { brewLine } from './brew-session-lines'

export interface StepRun { by: string; spent: { id: string; n: number }[]; start: number; ms: number }
export interface Brewing {
  host: string
  potion: string
  /** every hand present (host first); a hand that leaves keeps its share of what it gave */
  hands: string[]
  /** step index -> the run on it (absent = not claimed yet) */
  runs: Record<number, StepRun>
  /** set once the pour has been paid out */
  poured?: boolean
  /** BETA M188 s5: a SCHEDULED brewing's seat plan (absent = an open brewing, any hand any step) */
  plan?: SeatPlan
}
/** M188 s5: the seats keepers took on the Chordstone, carried into the brewing the host starts. `seats`: step -> the keeper
 *  (account name) whose RSVP holds it, or null (opened for sign-up, nobody took it: any hand may). A step NOT in `seats` stays
 *  the host's. The whole plan holds until `until` (host clock, brewing-rules.ts › holdUntil); after it any hand takes any open
 *  step, so a keeper who does not come never stalls the brewing (it gives MORE, never ONLY). */
export interface SeatPlan { seats: Record<number, string | null>; until: number; /** the Chordstone record it came from */ id?: string }

export const MAX_HANDS = 6
const isAlc = (id: string) => id.startsWith('alc:')

/** The host opens a brewing at their Desk with a potion they know. */
export function openBrewing(host: string, potion: string, plan?: SeatPlan): Brewing | null {
  if (!ALC_POTIONS[potion]) return null
  return { host, potion, hands: [host], runs: {}, ...(plan ? { plan } : {}) }
}

/** M188 s5: who step `k` is kept for right now: 'any' hand, the 'host' only, or the keeper named in `name`. */
export type Seat = { kind: 'any' } | { kind: 'host' } | { kind: 'kept'; name: string }
export function seatOf(b: Brewing, k: number, now: number): Seat {
  const p = b.plan
  if (!p || now >= p.until) return { kind: 'any' }
  if (!Object.prototype.hasOwnProperty.call(p.seats, k)) return { kind: 'host' }
  const name = p.seats[k]
  return name ? { kind: 'kept', name } : { kind: 'any' }
}
/** The seat plan of a scheduled brewing (the Chordstone record's seats) started at `started`, both on the host's clock. */
export function planOf(seats: readonly { step: number; name: string | null }[], at: number, started: number, id?: string): SeatPlan {
  const out: Record<number, string | null> = {}
  for (const s of seats) out[s.step] = s.name
  return { seats: out, until: holdUntil(at, started), ...(id ? { id } : {}) }
}
/** Why hand `who` (account name `name`) may not take step `k` under the seat plan, or null when it may. */
export function seatWhy(b: Brewing, who: string, name: string | undefined, k: number, now: number): string | null {
  const s = seatOf(b, k, now)
  if (s.kind === 'host') return who === b.host ? null : brewLine('refuse.host')
  if (s.kind === 'kept') return name && name === s.name ? null : brewLine('refuse.kept', { name: s.name })
  return null
}
export function join(b: Brewing, who: string): Brewing {
  if (b.hands.includes(who) || b.hands.length >= MAX_HANDS || b.poured) return b
  return { ...b, hands: [...b.hands, who] }
}

const runDone = (r: StepRun | undefined, now: number) => !!r && now >= r.start + r.ms
/** What the finished steps have made so far (intermediates and, once the last step is done, the bottles' id). */
export function made(b: Brewing, now: number): Record<number, { id: string; n: number }> {
  const out: Record<number, { id: string; n: number }> = {}
  for (const [k, r] of Object.entries(b.runs)) if (runDone(r, now)) out[+k] = stepMakes(b.potion, +k, r.spent)
  return out
}
/** The intermediates in the shared pool: made by a finished step and not yet spent by a later one. */
export function pool(b: Brewing, now: number): Have {
  const have: Record<string, number> = {}
  for (const m of Object.values(made(b, now))) if (isAlc(m.id)) have[m.id] = (have[m.id] ?? 0) + m.n
  for (const r of Object.values(b.runs)) for (const s of r.spent) if (isAlc(s.id) && s.id in have) have[s.id] -= s.n
  return have
}
/** The steps a hand may claim now: unclaimed, and every intermediate they take is in the pool. */
export function openSteps(b: Brewing, now: number): number[] {
  if (b.poured) return []
  const steps = ALC_POTIONS[b.potion].steps, pl = pool(b, now)
  return steps.map((st, k) => k).filter(k => !b.runs[k] && steps[k].in.filter(s => isAlc(s.id)).every(s => Object.entries(pl).some(([id, n]) => n >= s.n && (id === s.id || id.startsWith(s.id + ':')))))
}
export const busy = (b: Brewing, who: string, now: number) => Object.values(b.runs).some(r => r.by === who && !runDone(r, now))

/** A hand claims step `k`: raw inputs from ITS bag (`have`), intermediates from the pool. Returns the brewing after and what
 *  leaves the hand's bag. Null when the step is not open, the hand is busy or not in the brewing, or its bag is short. */
export function claim(b: Brewing, who: string, k: number, have: Have, now: number): { b: Brewing; spend: { id: string; n: number }[] } | null {
  if (!b.hands.includes(who) || busy(b, who, now) || !openSteps(b, now).includes(k)) return null
  const st = ALC_POTIONS[b.potion].steps[k], raw = { ...st, in: st.in.filter(s => !isAlc(s.id)) }, alc = { ...st, in: st.in.filter(s => isAlc(s.id)) }
  const fromBag = raw.in.length ? pickFor(raw, have) : []
  const fromPool = alc.in.length ? pickFor(alc, pool(b, now)) : []
  if (!fromBag || !fromPool) return null
  return { b: { ...b, runs: { ...b.runs, [k]: { by: who, spent: [...fromBag, ...fromPool], start: now, ms: st.ms } } }, spend: fromBag }
}

export const lastStep = (b: Brewing) => ALC_POTIONS[b.potion].steps.length - 1
/** The pour is ready: the Desk's last step has finished and nothing has been paid yet. */
export const pourReady = (b: Brewing, now: number) => !b.poured && runDone(b.runs[lastStep(b)], now)

/** Bottles a brewing of `hands` pours per `makes`: x1 alone, then x1.9 / x2.35 / x2.58 / x2.69 ..., flattening near four. */
export const yieldMult = (hands: number) => 1 + 1.8 * (1 - Math.pow(0.5, Math.max(1, hands) - 1))
export const totalBottles = (makes: number, hands: number) => Math.max(hands, Math.round(makes * yieldMult(hands)))

/** What each hand gave: steps run, and raw ingredient units out of its own bag. */
export function contribution(b: Brewing): Record<string, { steps: number; gave: number }> {
  const out: Record<string, { steps: number; gave: number }> = {}
  for (const h of b.hands) out[h] = { steps: 0, gave: 0 }
  for (const r of Object.values(b.runs)) {
    const c = (out[r.by] ??= { steps: 0, gave: 0 })
    c.steps++; c.gave += r.spent.filter(s => !isAlc(s.id)).reduce((a, s) => a + s.n, 0)
  }
  return out
}

/** The pour: bottles per hand (every hand at least one; the rest by weight = steps + units given; ties to the host, then
 *  join order), plus one boon roll per hand (`chance` from alchemist-boon.ts). Null when not ready. */
export function pour(b: Brewing, now: number, chance = 0, rnd: () => number = Math.random): { b: Brewing; bottle: string; per: Record<string, number>; extra: Record<string, number> } | null {
  if (!pourReady(b, now)) return null
  const hands = b.hands, bottle = made(b, now)[lastStep(b)].id, total = totalBottles(ALC_POTIONS[b.potion].makes, hands.length)
  const per: Record<string, number> = {}, c = contribution(b), w = (h: string) => c[h].steps + c[h].gave
  for (const h of hands) per[h] = 1
  const order = [...hands].sort((a, z) => w(z) - w(a) || (a === b.host ? -1 : z === b.host ? 1 : hands.indexOf(a) - hands.indexOf(z)))
  const sumW = hands.reduce((a, h) => a + w(h), 0)
  let left = total - hands.length
  if (sumW > 0) for (const h of order) { const k = Math.floor((total - hands.length) * w(h) / sumW); per[h] += k; left -= k }
  for (let i = 0; left > 0; i = (i + 1) % order.length, left--) per[order[i]]++
  const extra: Record<string, number> = {}
  for (const h of hands) { extra[h] = chance > 0 && rnd() < chance ? 1 : 0; per[h] += extra[h] }
  return { b: { ...b, poured: true }, bottle, per, extra }
}

// ── slice 3b: over the relay. The HOST holds the brewing and is the only one that changes it; guests ask. ──────────────────────
//   PB_STATE  host -> each guest in view: { b: Brewing | null, now: host clock }   (on change, and every STATE_MS for arrivals)
//   PB_CLAIM  guest -> host: { k, have }   the guest's bag counts for that step (the host runs claim() on them)
//   PB_GRANT  host -> guest: { k, spend }  the guest takes `spend` out of its own bag   ·   PB_DENY { k, why }
//   PB_POUR   host -> each hand: { bottle, n, extra }  the guest's share lands in its own bag
// Times inside a Brewing are the HOST's clock; a guest reads them through `offset` = host now - own now at the last state.
export const PB_STATE = 'pb:state', PB_CLAIM = 'pb:claim', PB_GRANT = 'pb:grant', PB_DENY = 'pb:deny', PB_POUR = 'pb:pour'
export const STATE_MS = 2000

const okSpent = (x: unknown): x is { id: string; n: number }[] =>
  Array.isArray(x) && x.length <= 12 && x.every(s => !!s && typeof s.id === 'string' && s.id.length <= 48 && Number.isInteger(s.n) && s.n > 0 && s.n <= 99)
/** A brewing that came over the relay: the right shape, a known potion, runs on real steps, or null. */
export function adoptBrewing(x: unknown): Brewing | null {
  if (!x || typeof x !== 'object') return null
  const b = x as Partial<Brewing>
  if (typeof b.host !== 'string' || typeof b.potion !== 'string' || !ALC_POTIONS[b.potion]) return null
  if (!Array.isArray(b.hands) || !b.hands.length || b.hands.length > MAX_HANDS || !b.hands.every(h => typeof h === 'string' && h.length <= 36)) return null
  const steps = ALC_POTIONS[b.potion].steps, runs: Record<number, StepRun> = {}
  for (const [k, r] of Object.entries(b.runs ?? {})) {
    const i = Number(k)
    if (!Number.isInteger(i) || !steps[i] || !r || typeof r.by !== 'string' || !okSpent(r.spent) || !Number.isFinite(r.start) || !Number.isFinite(r.ms)) return null
    runs[i] = { by: r.by, spent: r.spent, start: r.start, ms: r.ms }
  }
  let plan: SeatPlan | undefined
  if (b.plan !== undefined) {
    const p = b.plan as Partial<SeatPlan> | null
    if (!p || typeof p !== 'object' || !Number.isFinite(p.until) || !p.seats || typeof p.seats !== 'object') return null
    const seats: Record<number, string | null> = {}
    for (const [k, v] of Object.entries(p.seats)) {
      const i = Number(k)
      if (!Number.isInteger(i) || !steps[i] || !(v === null || (typeof v === 'string' && v.length <= 36))) return null
      seats[i] = v
    }
    if (p.id !== undefined && (typeof p.id !== 'string' || p.id.length > 40)) return null
    plan = { seats, until: p.until as number, ...(p.id ? { id: p.id } : {}) }
  }
  return { host: b.host, potion: b.potion, hands: [...b.hands], runs, ...(b.poured ? { poured: true } : {}), ...(plan ? { plan } : {}) }
}
export const isClaim = (x: unknown): x is { k: number; have: Have } =>
  !!x && typeof x === 'object' && Number.isInteger((x as { k?: unknown }).k) && !!(x as { have?: unknown }).have && typeof (x as { have: unknown }).have === 'object'
export const isGrant = (x: unknown): x is { k: number; spend: { id: string; n: number }[] } =>
  !!x && typeof x === 'object' && Number.isInteger((x as { k?: unknown }).k) && okSpent((x as { spend?: unknown }).spend ?? [])
export const isPour = (x: unknown): x is { bottle: string; n: number; extra: number } =>
  !!x && typeof x === 'object' && typeof (x as { bottle?: unknown }).bottle === 'string' && Number.isInteger((x as { n?: unknown }).n) && (x as { n: number }).n >= 1 && (x as { n: number }).n <= 30
    && Number.isInteger((x as { extra?: unknown }).extra)

/** The host's answer to a claim, pure: the brewing after (the hand joined if new) and what the hand spends, or why not. */
export function hostClaim(b: Brewing, who: string, k: number, have: Have, now: number, name?: string): { b: Brewing; spend: { id: string; n: number }[] } | { why: string } {
  if (b.poured) return { why: 'This brewing has poured.' }
  if (b.runs[k]) return { why: 'Someone has that step.' }
  const seat = seatWhy(b, who, name, k, now)   // M188 s5: a kept seat waits for its keeper (checked before joining: a refused hand is not added)
  if (seat) return { why: seat }
  const j = join(b, who)
  if (!j.hands.includes(who)) return { why: 'This brewing is full.' }
  if (busy(j, who, now)) return { why: 'You are already working a step.' }
  if (!openSteps(j, now).includes(k)) return { why: 'That step needs an earlier one finished first.' }
  const c = claim(j, who, k, have, now)
  return c ?? { why: 'You are short of what that step takes.' }
}

/** What the panel draws for one step: who has it, how far along, or whether it is open to take. */
export type StepView = { k: number; state: 'done' | 'running' | 'open' | 'waiting'; by?: string; frac?: number; left?: number; seat?: Seat }
export function stepViews(b: Brewing, now: number): StepView[] {
  const open = new Set(openSteps(b, now))
  return ALC_POTIONS[b.potion].steps.map((_, k) => {
    const r = b.runs[k]
    if (r) { const left = Math.max(0, r.start + r.ms - now); return left ? { k, state: 'running', by: r.by, left, frac: r.ms ? 1 - left / r.ms : 1 } : { k, state: 'done', by: r.by } }
    const seat = seatOf(b, k, now)   // M188 s5: an untaken step shows who it is kept for
    return { k, state: open.has(k) ? 'open' : 'waiting', ...(seat.kind === 'any' ? {} : { seat }) }
  })
}

// ── a hand away at the pour keeps its bottles (hub 11-21): the host OWES each other hand its share until that hand ACKS it ──────
//   PB_POUR carries a pour id; the guest gives the bottles once per id (it remembers the ids it took) and answers PB_ACK {pid};
//   the host re-sends what it owes to every hand back in view, until the ack lands. Same rule as plot visits: hide, never forget.
export const PB_ACK = 'pb:ack'
export interface Owed { pid: string; bottle: string; n: number; extra: number }
export type OwedBook = Record<string, Owed[]>   // hand -> what it is owed, oldest first
export const OWED_MAX = 8   // per hand: a bound, not a target (eight pours unclaimed is a hand that is not coming back soon)
/** After a pour: every hand but the host is owed its share under this pour's id. */
export function owe(book: OwedBook, per: Record<string, number>, extra: Record<string, number>, bottle: string, host: string, pid: string): OwedBook {
  const out: OwedBook = { ...book }
  for (const [h, n] of Object.entries(per)) if (h !== host && n > 0) out[h] = [...(out[h] ?? []), { pid, bottle, n, extra: extra[h] ?? 0 }].slice(-OWED_MAX)
  return out
}
/** A hand acked a pour: it is owed that one no longer (a stranger's or an unknown id changes nothing). */
export function acked(book: OwedBook, who: string, pid: string): OwedBook {
  const list = book[who]; if (!list?.some(o => o.pid === pid)) return book
  const rest = list.filter(o => o.pid !== pid), out = { ...book }
  if (rest.length) out[who] = rest; else delete out[who]
  return out
}
export function adoptOwed(x: unknown): OwedBook {
  const out: OwedBook = {}
  if (!x || typeof x !== 'object') return out
  for (const [h, list] of Object.entries(x as Record<string, unknown>)) {
    if (!Array.isArray(list)) continue
    const ok = list.filter((o): o is Owed => !!o && typeof o.pid === 'string' && isPour(o)).slice(-OWED_MAX)
    if (ok.length) out[h] = ok
  }
  return out
}
export const isAck = (x: unknown): x is { pid: string } => !!x && typeof x === 'object' && typeof (x as { pid?: unknown }).pid === 'string' && (x as { pid: string }).pid.length <= 40
/** The guest's side: has this pour id been taken already (a re-send after a lost ack must not pay twice)? Keeps the last 40. */
export function takePour(seen: readonly string[], pid: string): { fresh: boolean; seen: string[] } {
  if (seen.includes(pid)) return { fresh: false, seen: [...seen] }
  return { fresh: true, seen: [...seen, pid].slice(-40) }
}
