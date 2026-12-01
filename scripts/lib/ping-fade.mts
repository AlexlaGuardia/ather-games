// ── M347 leg 5 judge (assets-m347regress 12-01): did B keep A's ping until it faded on its own (~8 s), or was it dropped early?
// Read off B's in-page sampler (every 200 ms). 12-01 the edesk ran at load 55-58 with five swiftshader checks at once, and B's
// main thread stalled up to 49 s: the sampler's last 'held' sample then read age 0.5-2.7 s and the next one 'gone', which the
// old assert called an early drop. A stall is not a drop: the ping's age keeps running in page time across it.
// So the judge asks two things the stall cannot fake:
//   1. no CLEAR: the store's rev (window.__pings.rev, bumped by every put / clear; a natural fade bumps nothing) never moved
//      from the first held sample to the first gone one. A remount's clearPings() bumps it, stall or no stall.
//   2. the AGE: the last held sample is <= 8 s (TTL) and the ping is gone only once its age, carried to the gone sample's page
//      time, has reached 7.4 s. A continuous sampler that sees it vanish at 2 s fails this.
// rev -1 = an old build with no rev probe: rule 1 cannot be judged and the verdict says so (rule 2 still runs).
export type FadeSample = { t: number; n: number; age: number; rev?: number }
export function judgeFade(log: readonly FadeSample[], ttl = 8, min = 7.4): { ok: boolean; why: string } {
  const k0 = log.findIndex(x => x.n > 0)
  if (k0 < 0) return { ok: false, why: 'B never held the ping' }
  const k1 = log.findIndex((x, k) => k > k0 && x.n === 0)
  if (k1 < 0) return { ok: false, why: 'B never let it go' }
  const held = log[k1 - 1], gone = log[k1], gap = gone.t - held.t, carried = held.age + gap
  const revs = log.slice(k0, k1 + 1).map(x => x.rev ?? -1)
  const noRev = revs.every(r => r < 0)
  const cleared = !noRev && revs.some(r => r !== revs[0])
  const why = `held to age ${held.age.toFixed(2)} s, gone at ${carried.toFixed(2)} s (sampler gap ${gap.toFixed(2)} s${gap > 1 ? ', B stalled' : ''})${noRev ? ', no rev probe' : cleared ? `, store rev moved ${revs[0]} -> ${revs[revs.length - 1]} = CLEARED` : ', no clear'}`
  return { ok: !cleared && held.age <= ttl && carried >= min, why }
}
