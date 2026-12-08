// ── BREWINGS ON THE CHORDSTONE: the shared rules (BETA M188 s4) ──────────────────────────────────────────────────────────
// Pure (no node, no React): the server record (brewings.ts) and the client (the Chordstone's brewings card, the map door)
// read the same numbers. Canon (62a71de, game/alchemy.md): the word is 'a brewing', scheduled or not; brewings post to the
// Chordstone; a brewing gives MORE, never ONLY (a seat is a hand, never a key to a recipe). Alex 11-26: a host schedules
// ahead (public / private, the potion, which steps keepers may sign up for); a finder takes a seat and holds an RSVP that
// expires at the scheduled time; 5-20 min before, the host's garden shows at the map's door with a potion icon.

/** the earliest a brewing may be set (from now) and the furthest ahead */
export const BREW_LEAD_MIN_MS = 2 * 60_000
export const BREW_LEAD_MAX_MS = 7 * 24 * 3600_000   // M188 s8 (Alex 12-08: 2 weeks is too long, shorter; the hub picked 7 days)
/** how long before the start the host's garden shows at the map door (Alex: "5-20 min before") */
export const BREW_DOOR_MS = 20 * 60_000
/** upcoming brewings one host may hold at once (a bound, not a target) */
export const BREW_HOST_MAX = 3
/** M188 s6: the Host tab's date + time picker. Days offered: today .. BREW_PICK_DAYS ahead; minutes in BREW_PICK_STEP_MIN steps */
export const BREW_PICK_DAYS = Math.floor(BREW_LEAD_MAX_MS / (24 * 3600_000))
export const BREW_PICK_STEP_MIN = 5
/** the start the picker names: local midnight of today + `day` days, then hour:min (local, so a DST day still reads right) */
export function pickAt(now: number, day: number, hour: number, min: number): number {
  const d = new Date(now)
  d.setHours(0, 0, 0, 0)
  d.setDate(d.getDate() + day)
  d.setHours(hour, min, 0, 0)
  return d.getTime()
}
/** why a picked start would be refused (the server's own words, brewings.ts › hostBrewing), or null when it is fine */
export function pickProblem(at: number, now: number): string | null {
  if (!Number.isFinite(at) || at < now + BREW_LEAD_MIN_MS) return 'Pick a later time'
  if (at > now + BREW_LEAD_MAX_MS) return 'That is too far ahead'
  return null
}
/** the picker's day list: [{ day, label }] for today .. BREW_PICK_DAYS ahead ("Today", "Tomorrow", "Wed 16 Dec") */
export function pickDays(now: number): { day: number; label: string }[] {
  return Array.from({ length: BREW_PICK_DAYS + 1 }, (_, day) => ({
    day, label: day === 0 ? 'Today' : day === 1 ? 'Tomorrow' : dayLabel(pickAt(now, day, 12, 0)),
  }))
}
/** "Wed 16 Dec" */
export const dayLabel = (at: number) => new Date(at).toLocaleDateString(undefined, { weekday: 'short', day: 'numeric', month: 'short' })
/** a sensible first pick: six days out, 19:00 (M188 s8: day 7 at 19:00 would pass the 7-day cap whenever it is before 19:00 now) */
export const PICK_DEFAULT = { day: 6, hour: 19, min: 0 } as const

/** the RSVP is live until the scheduled time; after it, it is gone (Alex: "it expires and disappears after the scheduled time") */
export const rsvpLive = (at: number, now: number) => now < at
/** the map door shows the host's garden from BREW_DOOR_MS before the start until the start */
export const doorOpen = (at: number, now: number) => now >= at - BREW_DOOR_MS && now < at

/** "in 12 min" / "in 2 h 5 min" / "Tue 18:30": a plain label for a start time */
export function whenLabel(at: number, now: number): string {
  const d = at - now
  if (d <= 0) return 'now'
  const m = Math.ceil(d / 60_000)
  if (m < 60) return `in ${m} min`
  if (m < 12 * 60) { const h = Math.floor(m / 60), r = m % 60; return `in ${h} h${r ? ` ${r} min` : ''}` }
  const t = new Date(at)
  // within 6 days the weekday names the day; further out (up to the 7-day cap) the date does ("Wed 16 Dec 18:30")
  const day = d < 6 * 24 * 3600_000 ? t.toLocaleDateString(undefined, { weekday: 'short' }) : dayLabel(at)
  return `${day} ${t.toLocaleTimeString(undefined, { hour: '2-digit', minute: '2-digit' })}`
}

/** clean a host's seat pick: unique step indexes in 0..steps-1, sorted; null = not a pick (empty or out of range) */
export function cleanSeats(x: unknown, steps: number): number[] | null {
  if (!Array.isArray(x) || !x.length || x.length > steps) return null
  const out = new Set<number>()
  for (const v of x) {
    if (typeof v !== 'number' || !Number.isInteger(v) || v < 0 || v >= steps) return null
    out.add(v)
  }
  return [...out].sort((a, b) => a - b)
}

// ── s5: THE SESSION ITSELF. The host starts the scheduled brewing at their Alchemy Desk (canon 09-16: the host starts the
// recipe); the seats keepers took become the party brewing's seat plan (party-brew.ts › SeatPlan).
/** the host may start a scheduled brewing from its door window until this long after its time; the record is kept that long */
export const BREW_START_LATE_MS = 30 * 60_000
/** a taken seat stays its keeper's (and an unopened step the host's) until this long after the start; then any hand may take
 *  any open step, so a keeper who does not come never stalls the brewing (it gives MORE, never ONLY) */
export const SEAT_HOLD_MS = 5 * 60_000
/** the host can start this brewing now */
export const sessionOpen = (at: number, now: number) => now >= at - BREW_DOOR_MS && now < at + BREW_START_LATE_MS
/** the seat plan holds until here (started early = held from the scheduled time; started late = from the start) */
export const holdUntil = (at: number, started: number) => Math.max(at, started) + SEAT_HOLD_MS
