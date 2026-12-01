'use client'
// ── STAGED MOUNT (BETA M44): heavy scene pieces mount ONE PER REACT COMMIT, nearest first, instead of all in one long commit.
// A Wilds tile streaming in used to mount its water mask, void haze, ponds, falls, trees, crystals and path ribbons in a single
// React task (100-330 ms on the EliteDesk after the veil lifted), and a settlement in range mounted every house wall and Moglin
// rig at once (the 11-21 "226 ms commit"). <Staged pri={metres}> renders nothing until the queue grants it a turn; the next turn
// is granted only after the granted piece has COMMITTED (its layout effect ran), on a fresh macrotask, so the browser can paint
// between pieces. Lowest `pri` first (callers pass the distance to the keeper). Throughput does not depend on the frame rate.
// The arrival veil waits for stageIdle() (page.tsx arrive()), so an arrival's own pieces finish behind it, no pop-in.
import { useEffect, useLayoutEffect, useState, type ReactNode } from 'react'

export interface StageItem { pri: number; seq: number; grant: () => void }
/** PURE queue: lowest pri first, ties in arrival order. Exported for the test. */
export class StageQueue {
  private items: StageItem[] = []
  private n = 0
  busy = false
  add(pri: number, grant: () => void): StageItem { const it = { pri, seq: this.n++, grant }; this.items.push(it); return it }
  remove(it: StageItem) { const i = this.items.indexOf(it); if (i >= 0) this.items.splice(i, 1) }
  next(): StageItem | null {
    if (!this.items.length) return null
    let b = 0
    for (let i = 1; i < this.items.length; i++) { const x = this.items[i], y = this.items[b]; if (x.pri < y.pri || (x.pri === y.pri && x.seq < y.seq)) b = i }
    return this.items.splice(b, 1)[0]
  }
  get size() { return this.items.length }
}

/** M44 stage priority of a tile's pieces: metres from the keeper to the tile's nearest edge (0 = the keeper stands on it) */
export const tilePri = (f: { x: number; z: number } | null | undefined, off: { x: number; z: number }, half = 500) =>
  f ? Math.hypot(Math.max(0, Math.abs(f.x - off.x) - half), Math.max(0, Math.abs(f.z - off.z) - half)) : 0

const Q = new StageQueue()
let waiting: StageItem | null = null, guard: ReturnType<typeof setTimeout> | null = null
const kick = () => setTimeout(pump, 0)
function pump() {
  if (Q.busy) return
  const it = Q.next(); if (!it) return
  Q.busy = true; waiting = it
  // a granted piece that never commits (unmounted between grant and render) must not stall the queue
  guard = setTimeout(() => done(it), 400)
  it.grant()
}
function done(it: StageItem) {
  if (waiting !== it) return
  waiting = null; Q.busy = false; if (guard) { clearTimeout(guard); guard = null }
  kick()
}

// 12-01 (M44 quiet edesk: Glade 12 late programs): a zone whose content waits on a FETCH (the Glade's layer + house blueprints,
// no-store each entry) queued nothing, so the veil lifted 3 frames in and the nodes/houses/water mounted in plain sight.
// holdStage(p) counts as pending until p settles; the veil's 3 idle frames then see what it brought commit (still capped at 6 s).
let holds = 0
export function holdStage<T>(p: Promise<T>): Promise<T> { holds++; const end = () => { holds-- }; p.then(end, end); return p }

/** nothing queued, nothing mid-mount, no fetch held: an arrival's pieces have all committed */
export const stageIdle = () => Q.size === 0 && !Q.busy && holds === 0
if (typeof window !== 'undefined') (window as unknown as { __stage?: object }).__stage = { pending: () => Q.size + (Q.busy ? 1 : 0) + holds }

function Committed({ it }: { it: StageItem }) {
  useLayoutEffect(() => { done(it) }, [it])
  return null
}

/** Mounts `children` once the stage queue grants this piece a turn (lowest `pri` first). Stays mounted after. */
export function Staged({ pri, children }: { pri: number; children: ReactNode }) {
  const [it, setIt] = useState<StageItem | null>(null), [on, setOn] = useState(false)
  useEffect(() => {
    let live = true
    const item = Q.add(Number.isFinite(pri) ? pri : 1e9, () => { if (live) { setIt(item); setOn(true) } else done(item) })
    kick()
    return () => { live = false; Q.remove(item); done(item) }
  }, [])   // eslint-disable-line react-hooks/exhaustive-deps -- the turn is taken once, at mount
  return on ? <>{children}{it && <Committed it={it} />}</> : null
}
