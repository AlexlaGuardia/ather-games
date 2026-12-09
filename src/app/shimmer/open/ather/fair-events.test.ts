// fair-events.ts (BETA M384 s2: the carnival's weekly rotation) + the roving Fair off under ?carnival=1.
// Run: npx tsx src/app/shimmer/open/ather/fair-events.test.ts
import { weekOf, weekStart, WEEK_MS, fairWeek, fairWeekNow, clashBrackets, nextOnPlot, FAIR_VARIANTS, EVENT_PLOTS, FAIR_EVENTS, type FairEvent } from './fair-events'
import { CARNIVAL_PLOTS, withoutRovingFair, carnivalParts, carnivalEventAt, eventBoardSpot } from './carnival'
import { atcWorld } from './lingston'
import { tentsOf, tentAtDoor, nearFair, fairDoor, TENT_PLAN, type Network } from './network'
import { CLASH_OPEN } from './fair-clash-rules'
let pass = 0
const fails: string[] = []
const ok = (c: boolean, m: string) => { if (c) pass++; else fails.push(m) }

// 1. the week: Monday 00:00 UTC, 7 real days
const mon = Date.UTC(2026, 11, 7)   // Mon 7 Dec 2026
ok(new Date(weekStart(weekOf(mon))).getUTCDay() === 1 && weekStart(weekOf(mon)) === mon, 'a week starts on Monday 00:00 UTC')
ok(weekOf(mon - 1) === weekOf(mon) - 1 && weekOf(mon + WEEK_MS - 1) === weekOf(mon) && weekOf(mon + WEEK_MS) === weekOf(mon) + 1, 'the week rolls at the Monday boundary, not before')
ok(weekOf(Date.UTC(2026, 11, 13, 23, 59)) === weekOf(mon), 'Sunday night is still the same week')
// 2. deterministic: the same week = the same rotation, whatever the clock inside it (every client agrees)
for (let w = 2900; w < 2960; w++) {
  const a = JSON.stringify(fairWeek(w)), b = JSON.stringify(fairWeekNow(weekStart(w) + 3.3 * 86_400_000))
  if (a !== b) { ok(false, `week ${w}: mid-week clock gives a different rotation`); break }
}
ok(JSON.stringify(fairWeek(2950)) === JSON.stringify(fairWeek(2950)), 'pure: the same answer twice')
// 3. every week is well formed: 1-3 live plots, distinct plots + distinct variants, the rest "coming", both rides, an open Clash bracket
const open = clashBrackets()
ok(open.length === TENT_PLAN.filter(t => t.contest === 'clash' && CLASH_OPEN[t.level!]).length && open.every(b => CLASH_OPEN[b.level]), `only open Clash brackets rotate (${open.map(b => b.level)})`)
let wellFormed = true
for (let w = -20; w < 400; w++) {
  const f = fairWeek(w), plots = f.live.map(l => l.plot), vars = f.live.map(l => l.variant)
  if (f.live.length < 1 || f.live.length > 3 || new Set(plots).size !== plots.length || new Set(vars).size !== vars.length
    || f.coming.length + f.live.length !== 3 || f.coming.some(c => plots.includes(c)) || f.rides.length !== 2
    || !open.some(b => b.tent === f.clash.tent && b.level === f.clash.level) || f.end - f.start !== WEEK_MS) { wellFormed = false; ok(false, `week ${w} malformed: ${JSON.stringify(f)}`); break }
}
ok(wellFormed, 'weeks -20..400: 1-3 live plots, no plot or variant twice, the rest coming, both rides, an open bracket')
// 4. reachability: within N weeks from ANY start, every (plot, variant) pair runs, every open Clash bracket is featured, every
//    live-count 1/2/3 happens
const N_EVENTS = 9
for (const w0 of [0, 1, 2, 5, 2950, 2951, 2952, 2953]) {
  const pairs = new Set<string>(), br = new Set<number>(), counts = new Set<number>()
  for (let w = w0; w < w0 + N_EVENTS; w++) { const f = fairWeek(w); f.live.forEach(l => pairs.add(`${l.plot}/${l.variant}`)); counts.add(f.live.length) }
  for (let w = w0; w < w0 + open.length; w++) br.add(fairWeek(w).clash.tent)
  ok(pairs.size === EVENT_PLOTS.length * FAIR_VARIANTS.length, `from week ${w0}: all ${EVENT_PLOTS.length * FAIR_VARIANTS.length} plot x variant pairs within ${N_EVENTS} weeks (${pairs.size})`)
  ok(br.size === open.length, `from week ${w0}: all ${open.length} open Clash brackets within ${open.length} weeks (${br.size})`)
  ok(counts.size === 3, `from week ${w0}: 1, 2 and 3 live plots all happen`)
}
// 5. the calendar overrides a week; the next week falls back to the cycle
ok(FAIR_EVENTS.length === 0, 'the hand-kept calendar is empty for now (fallback runs)')
const cal: FairEvent[] = [{ week: 3000, plot: 'event-2', variant: 'smash-hard' }]
ok(JSON.stringify(fairWeek(3000, cal).live) === JSON.stringify([{ plot: 'event-2', variant: 'smash-hard' }]) && fairWeek(3000, cal).coming.join() === 'event-1,event-3', 'a listed week runs exactly its calendar entries')
ok(JSON.stringify(fairWeek(3001, cal)) === JSON.stringify(fairWeek(3001)), 'an unlisted week falls back to the cycle')
// 6. a coming plot's board names the next week it runs
for (const p of EVENT_PLOTS) { const n = nextOnPlot(p, 2950); ok(!!n && n.week > 2950 && fairWeek(n.week).live.some(l => l.plot === p && l.variant === n.variant), `${p}: the coming board's next event is real`) }
// 7. the plots the rotation names are the carnival's reserved plots
ok(CARNIVAL_PLOTS.filter(p => p.reserved).map(p => p.id).join() === EVENT_PLOTS.join(), 'EVENT_PLOTS = the carnival\'s reserved plots')
// 8. the dressing follows the week: a live plot gets its arch + pennants in the variant's canvas, a coming plot keeps its crates
const byCount = (n: number) => { for (let w = 2950; ; w++) if (fairWeek(w).live.length === n) return fairWeek(w) }
const f = byCount(3)
const tints = (w: ReturnType<typeof fairWeek> | undefined) => carnivalParts(w).filter(q => q.mat.startsWith('tint:#') && FAIR_VARIANTS.some(v => q.mat === `tint:${v.tint}`) && q.y < 5).length
ok(f.live.length === 3 && carnivalParts(f).filter(q => q.mat === 'crate').length === 0, 'all three live: no "coming" crates')
ok(carnivalParts().filter(q => q.mat === 'crate').length === 9, 'no week given (s1): three covered crates on each reserved plot')
const one = byCount(1); ok(one.live.length === 1 && carnivalParts(one).filter(q => q.mat === 'crate').length === 6, 'one live: the other two keep their crates')
ok(tints(f) > tints(one) && tints(one) > tints(undefined), `live plots carry their canvas (${tints(undefined)} < ${tints(one)} < ${tints(f)})`)
// 9. E at a reserved plot's board finds that plot; not at its middle
for (const p of CARNIVAL_PLOTS.filter(q => q.reserved)) { const b = eventBoardSpot(p), w = atcWorld(b.x, b.z), m = atcWorld(p.x, p.z); ok(carnivalEventAt(w.x, w.z) === p.id && carnivalEventAt(m.x, m.z) === null, `E at ${p.id}'s board`) }
// 10. THE ROVING FAIR IS OFF under the flag: no tent, no big top, no door, no "near the Fair"
const roving: Network = { v: 1, season: 1, settlements: [], paths: [], fair: { x: 900, z: 900, yaw: 0, path: 'a-b' }, tents: TENT_PLAN.map((t, i) => ({ ...t, x: 900 + i * 500, z: 900, yaw: 0, path: 'a-b' })) }
const off = withoutRovingFair(roving), door = fairDoor(roving.tents![0])
ok(tentsOf(roving).length === 7 && tentAtDoor(roving, door.x, door.z) !== null && nearFair(roving, 900, 900), 'the fixture: a roving Fair with 7 tents answers at its door')
ok(tentsOf(off).length === 0 && tentAtDoor(off, door.x, door.z) === null && !nearFair(off, 900, 900), 'under the flag: no roving tent, no door, no "near the Fair"')
ok(roving.tents!.length === 7 && roving.fair !== null, 'retiring it does not touch the loaded bake (the default URL keeps it)')

console.log(`${pass} pass, ${fails.length} fail`)
if (fails.length) { for (const x of fails) console.log('  FAIL', x); process.exit(1) }
