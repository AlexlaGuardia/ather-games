// ── M359 perf: INTERIOR MODE, the one switch. While a full-screen interior is open over the world (the Kindled Mug's hall, the
// Lantern Well room) the world's R3F root does not tick: no useFrame (traffic, props, folk, weather, the car) and no draw. The save
// intervals, presence and wall-clock timers are plain timers outside the frame loop, so they keep running. On the way out the
// world's clock is resumed where it stopped (no giant first delta, elapsed time unchanged), so the world comes back as it was.
// An interior calls useInterior(tag) for its lifetime; the world's Canvas holds one <InteriorPause/> (interior-pause.tsx).
// ?interiorpause=0 keeps the world running (an A/B escape for the fps check).
import { useEffect } from 'react'

const held = new Map<string, number>()
const subs = new Set<() => void>()
const emit = () => subs.forEach(f => f())

/** hold the world paused under `tag`; returns the release (idempotent). Holds nest: the world wakes when the last is released */
export function enterInterior(tag: string): () => void {
  held.set(tag, (held.get(tag) ?? 0) + 1); emit()
  let done = false
  return () => {
    if (done) return; done = true
    const n = (held.get(tag) ?? 1) - 1
    if (n > 0) held.set(tag, n); else held.delete(tag)
    emit()
  }
}
export const interiorOn = () => held.size > 0
export const interiorTags = () => [...held.keys()]
export function subscribeInterior(f: () => void): () => void { subs.add(f); return () => { subs.delete(f) } }

/** an interior component: the world sleeps while it is mounted (and `on`) */
export function useInterior(tag: string, on = true) {
  useEffect(() => (on ? enterInterior(tag) : undefined), [tag, on])
}

/** the pause can be switched off per load (?interiorpause=0), for an A/B reading */
export const interiorPauseAllowed = (search: string) => new URLSearchParams(search).get('interiorpause') !== '0'

/** the slice of an R3F root state this needs (structural, so the test can hand in a fake) */
export type PausableRoot = {
  clock: { elapsedTime: number; getDelta: () => number }
  internal: { active: boolean }
  invalidate: () => void
}

/** bring a root in line with `want` (paused or not). `saved` is the clock's elapsed time at the pause (null = running);
 *  returns the new `saved`. Pausing flags the root inactive: R3F's loop skips its useFrames and its draw. Resuming throws away
 *  the delta that piled up while paused, puts the elapsed time back where it stopped, flags it active and restarts the loop. */
export function syncPause(st: PausableRoot, want: boolean, saved: number | null): number | null {
  if (want && saved === null) { const s = st.clock.elapsedTime; st.internal.active = false; return s }
  if (!want && saved !== null) {
    st.clock.getDelta(); st.clock.elapsedTime = saved
    st.internal.active = true; st.invalidate()
    return null
  }
  return saved
}
