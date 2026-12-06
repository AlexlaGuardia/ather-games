// ATHERDASH human-ish bot (M463 s3): plays the pure sim with human limits so a ramp can be
// measured, not guessed. Not imported by the page.
//  - sees a gate when it appears at the horizon, decides after a choice reaction time
//    (lognormal, median RT_MED s), and can only start sliding once the gate before it has
//    passed (sliding early hits that wall);
//  - one key press per lane, presses PRESS_GAP s apart;
//  - hops aiming the middle of the hop at the pit, with gaussian timing error.
// It drives the real tick()/swap()/jump(), so the sim decides every pass and crash.
import { mulberry32 } from '@/lib/arcade/rng'

// the slice of the sim API the bot needs (structural, so a baseline copy can be measured too)
export interface SimApi {
  makeWorld(seed: number): any
  start(w: any): void
  swap(w: any, dir: number): void
  jump(w: any): void
  tick(w: any, dt: number): { crash: boolean; fell: boolean }
  speedAt(dist: number): number
  GATE_HIT_Z: number
  JUMP_DUR: number
}

export const RT_MED = 0.4 // s, median choice reaction (4 doors)
export const RT_SIGMA = 0.3 // lognormal spread
export const PRESS_GAP = 0.1 // s between two lane presses
export const HOP_SD = 0.06 // s, hop timing error (sd)

export interface BotRun { time: number; score: number; dist: number; death: 'wall' | 'pit' | 'none' }

export function runBot(api: SimApi, seed: number, botSeed: number, maxT = 600, dt = 1 / 60, rtMed = RT_MED): BotRun {
  const w = api.makeWorld(seed); api.start(w)
  const rng = mulberry32(botSeed >>> 0)
  const gauss = () => { let u = 0; while (u === 0) u = rng(); return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * rng()) }
  const seen = new Map<object, number>() // gate/pit → time it may be acted on (gate) / timing error (pit)
  let t = 0, nextPress = 0
  while (w.state === 'playing' && t < maxT) {
    for (const g of w.gates) if (!seen.has(g)) seen.set(g, t + rtMed * Math.exp(RT_SIGMA * gauss()))
    for (const p of w.pits) if (!seen.has(p)) seen.set(p, HOP_SD * gauss())
    const g = w.gates.find((x: any) => !x.resolved)
    if (g && t >= seen.get(g)! && t >= nextPress && g.lane !== w.lane) {
      api.swap(w, g.lane - w.lane); nextPress = t + PRESS_GAP
    }
    const sp = api.speedAt(w.dist)
    for (const p of w.pits) {
      if (p.resolved || w.air > 0) continue
      const tHit = (p.z - api.GATE_HIT_Z) / sp
      if (tHit <= api.JUMP_DUR / 2 + seen.get(p)!) { api.jump(w); break }
    }
    const ev = api.tick(w, dt); t += dt
    if (ev.crash || ev.fell) return { time: t, score: w.score, dist: w.dist, death: ev.crash ? 'wall' : 'pit' }
  }
  return { time: t, score: w.score, dist: w.dist, death: 'none' }
}

export interface BotStats { n: number; past60: number; past120: number; past180: number; past240: number; medianT: number; medianScore: number; deathsBefore120: string }
/** many seeds × one bot seed each; the before-120 death list is the early-game fingerprint */
export function botStats(api: SimApi, n = 300, maxT = 600): BotStats {
  const runs: BotRun[] = []
  for (let s = 1; s <= n; s++) runs.push(runBot(api, s * 7919, s * 104729, maxT))
  const frac = (T: number) => runs.filter((r) => r.time > T).length / n
  const med = (a: number[]) => { const b = [...a].sort((x, y) => x - y); return b[b.length >> 1] }
  return {
    n,
    past60: frac(60), past120: frac(120), past180: frac(180), past240: frac(240),
    medianT: med(runs.map((r) => r.time)), medianScore: med(runs.map((r) => r.score)),
    deathsBefore120: runs.map((r, i) => (r.time <= 120 ? `${i}:${r.time.toFixed(3)}:${r.score}` : '')).filter(Boolean).join(','),
  }
}

/** perfect play to `until` dist, logging where each gate (+ its lane) and pit spawned: the course itself */
export function courseLog(api: SimApi, seed: number, until: number): { gates: [number, number][]; pits: number[] } {
  const w = api.makeWorld(seed); api.start(w)
  const gates: [number, number][] = [], pits: number[] = []
  for (let i = 0; i < 400000 && w.dist < until && w.state === 'playing'; i++) {
    const g = w.gates.find((x: any) => !x.resolved); if (g) { w.lane = g.lane; w.x = g.lane }
    if (w.air <= 0 && w.pits.some((p: any) => !p.resolved && p.z - api.GATE_HIT_Z < 0.1)) api.jump(w)
    const ga = w.nextGateAt, pa = w.nextPitAt
    api.tick(w, 1 / 120)
    if (w.nextGateAt !== ga) gates.push([ga, w.gates[w.gates.length - 1].lane])
    if (w.nextPitAt !== pa && pa <= w.dist) pits.push(pa) // a pit spawned at pa
  }
  return { gates, pits }
}
/** FNV-1a of a course prefix (dist < upTo), for "the first two minutes are unchanged" */
export function courseHash(api: SimApi, seed: number, upTo: number): string {
  const c = courseLog(api, seed, upTo + 2)
  const s = c.gates.filter(([d]) => d < upTo).map(([d, l]) => `g${d.toFixed(4)}:${l}`).join('|') + '#' + c.pits.filter((d) => d < upTo).map((d) => d.toFixed(4)).join('|')
  let h = 0x811c9dc5
  for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 0x01000193) >>> 0 }
  return `${c.gates.filter(([d]) => d < upTo).length}g${c.pits.filter((d) => d < upTo).length}p-${h.toString(16)}`
}
