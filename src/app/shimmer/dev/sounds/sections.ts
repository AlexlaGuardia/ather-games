// BETA M92 (Alex 11-22): the sounds page declutter. PENDING (proposed, unvoted) is the working list at the top; NAY rows carry
// Remove / Try again; APPROVED (yay) folds into a collapsed list at the bottom. Pure, so the page and the route share it.
type Voted = { id: string; status: string }   // string, not the union: the route reads raw JSON rows

// 12-02 (Alex: "so I can go through and yay or nay it"): the NEWEST batch's pending rows (row.batch, e.g. '12-02') sit in their own
// group at the very top, 'NEW <batch>', and leave the Pending list (each row lands in exactly one section). Voted = it leaves NEW.
type Batched = Voted & { batch?: string }
/** the newest batch any pending row carries ('' = none). Batches are 'MM-DD' strings, so the string max is the newest (one year) */
export const newestBatch = (rows: Batched[]): string => rows.filter(r => r.status === 'proposed' && r.batch).reduce((m, r) => (r.batch! > m ? r.batch! : m), '')
export function sections<T extends Batched>(rows: T[]) {
  const nb = newestBatch(rows), isNew = (r: T) => !!nb && r.status === 'proposed' && r.batch === nb
  return { batch: nb, fresh: rows.filter(isNew), needed: rows.filter(r => r.status === 'needed'), pending: rows.filter(r => r.status === 'proposed' && !isNew(r)), nay: rows.filter(r => r.status === 'nay'), approved: rows.filter(r => r.status === 'yay') }
}

/** M494 (arcade SFX): a batch spans many areas (11 cabinets at once), so the NEW group renders one sub-group per area, first-seen order */
export function byArea<T extends { area: string }>(rows: T[]): { area: string; rows: T[] }[] {
  const by = new Map<string, T[]>()
  for (const r of rows) { const g = by.get(r.area); if (g) g.push(r); else by.set(r.area, [r]) }
  return [...by].map(([area, rs]) => ({ area, rows: rs }))
}

/** REMOVE drops a NAY'd row from sounds.json (the game falls back to silent: play() only sounds a yay row). Only a nay row:
 *  a yay or pending row is one tap from a vote, never one tap from deletion. Returns the same array when it refuses. */
export function removeNay<T extends Voted>(rows: T[], id: string): { ok: boolean; rows: T[]; why?: string } {
  const row = rows.find(r => r.id === id)
  if (!row) return { ok: false, rows, why: `unknown sound id: ${id.slice(0, 60)}` }
  if (row.status !== 'nay') return { ok: false, rows, why: `only a nay sound can be removed (${id} is ${row.status})` }
  return { ok: true, rows: rows.filter(r => r.id !== id) }
}

// BETA M298 (audio inventory): per-area counts so the gaps are visible. `needed` = an event that should sound and has nothing yet.
export const STATUS_ORDER = ['needed', 'proposed', 'yay', 'nay'] as const
export type CountRow = { area: string; needed: number; proposed: number; yay: number; nay: number; total: number }
/** one row per area (first-seen order) + a TOTAL row last; an unknown status counts toward total only (never crashes the page) */
export function areaCounts<T extends Voted & { area: string }>(rows: T[]): CountRow[] {
  const by = new Map<string, CountRow>()
  const total: CountRow = { area: 'TOTAL', needed: 0, proposed: 0, yay: 0, nay: 0, total: 0 }
  for (const r of rows) {
    let c = by.get(r.area); if (!c) { c = { area: r.area, needed: 0, proposed: 0, yay: 0, nay: 0, total: 0 }; by.set(r.area, c) }
    for (const x of [c, total]) { x.total++; if ((STATUS_ORDER as readonly string[]).includes(r.status)) x[r.status as typeof STATUS_ORDER[number]]++ }
  }
  return [...by.values(), total]
}
/** the page filter: a status ('' = all) and an area ('' = all) */
export function filterRows<T extends Voted & { area: string }>(rows: T[], status: string, area: string): T[] {
  return rows.filter(r => (!status || r.status === status) && (!area || r.area === area))
}
