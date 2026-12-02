// The keeper ledger's hold on the ONE server purse (BETA M368 s3b; the hook is trade-ui.tsx › useLedger, the server is
// lib/accounts/purse.ts). Pure: the network and the ledger write come in as functions, so purse-mirror.test.ts drives it.
//
// What it guarantees (each one is a case in purse-mirror.test.ts, mutation-checked):
//   · a change made BEFORE the purse answered is still sent (s3 dropped it: the tycoon's away-catch-up runs on the first
//     commit, before /api/purse answers, and the link's snap wrote the server number over it, every reload).
//   · ONE move in flight at a time; changes made meanwhile are summed and sent next. The ledger snaps to the server only
//     when nothing is owed or in flight, so a reply that is already stale never rolls back a newer change.
//   · a move the network lost is owed and retried (never dropped, never sent twice: only the unsent sum is retried; a move
//     whose reply was lost is not resent). Unsent Marks at page hide go out once by beacon (drain()).
//   · a refused spend snaps back to the server's number (the server is the authority).
//   · the first link pours the ledger's Marks once (source keeper:ledger); changes during that pour are sent after it.
export const PURSE_SOURCE = 'keeper:ledger'
/** M373: the SERVER credited the purse (an exchange Marks claim) and the ledger must take the new balance WITHOUT sending a
 *  move (the Marks are already there). detail: { marks: number } = the purse right after the credit. useLedger listens. */
export const PURSE_CREDITED_EVENT = 'ather:purse-credited'

// M372: a credit over what the game can pay comes back `clamped` (the server landed less than asked). The mirror never
// re-sends the difference: the reply's `marks` is the truth, and it is snapped to once nothing of ours is pending.
export type PursePost = (body: Record<string, unknown>) => Promise<{ ok: boolean; marks: number | null; clamped?: boolean }>

export class PurseMirror {
  linked = false
  owed = 0
  inflight = false
  fails = 0
  /** consecutive network failures before it stops retrying on its own (the next change, or link, tries again) */
  static MAX_RETRIES = 5

  constructor(
    private post: PursePost,
    private snap: (marks: number) => void,
    private later: (fn: () => void) => void = fn => { setTimeout(fn, 5000) },
  ) {}

  /** the ledger's Marks moved by `delta` (whole Marks) */
  change(delta: number) {
    const d = Math.round(delta)
    if (!d) return
    this.owed += d
    this.fails = 0
    void this.flush()
  }

  /** the purse answered GET. `localMarks` = the ledger's Marks right now (poured once if this ledger never was). false = not linked. */
  async link(view: { marks: number; migrated: string[] }, localMarks: () => number): Promise<boolean> {
    if (this.linked) return true
    let marks: number | null = view.marks
    if (!view.migrated.includes(PURSE_SOURCE)) {
      const amount = Math.max(0, Math.floor(localMarks()))
      this.owed = 0                                    // every change so far is inside `amount`
      const r = await this.post({ op: 'migrate', source: PURSE_SOURCE, amount })
      marks = r.marks
      if (marks === null) return false                 // not poured: the next load pours the whole ledger
    }
    this.linked = true
    if (this.owed !== 0) await this.flush()            // changes made before the answer (or during the pour) go now
    else this.snap(marks)
    return true
  }

  async flush(): Promise<void> {
    if (!this.linked || this.inflight || this.owed === 0) return
    const d = this.owed
    this.owed = 0
    this.inflight = true
    const r = await this.post({ op: 'move', delta: d })
    this.inflight = false
    if (r.marks === null) {                             // lost on the way: still owed
      this.owed += d
      if (++this.fails <= PurseMirror.MAX_RETRIES) this.later(() => { void this.flush() })
      return
    }
    this.fails = 0
    if (this.owed !== 0) return this.flush()            // more came in meanwhile: the last reply snaps
    this.snap(r.marks)
  }

  /** another tab / the Magi table / the server itself (an exchange claim, M373) moved the purse: take its number when nothing
   *  of ours is pending. Answers whether it was taken (false = busy: re-read the purse a little later). */
  refresh(marks: number): boolean {
    if (!this.linked || this.inflight || this.owed !== 0) return false
    this.snap(marks)
    return true
  }

  /** the page is going: hand over what was never sent (the caller beacons it) and forget it */
  drain(): number {
    if (!this.linked) return 0
    const d = this.owed
    this.owed = 0
    return d
  }
}
