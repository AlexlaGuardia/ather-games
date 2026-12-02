// M359 perf: the interior switch. Run: npx tsx src/app/shimmer/open/shared/interior-mode.test.ts
import { enterInterior, interiorOn, interiorTags, subscribeInterior, syncPause, interiorPauseAllowed, type PausableRoot } from './interior-mode'

let pass = 0; const fails: string[] = []
const ok = (c: boolean, m: string) => { if (c) pass++; else fails.push(m) }

// 1. holds nest; the world wakes on the last release; a release twice is a no-op
let pings = 0; const un = subscribeInterior(() => { pings++ })
ok(!interiorOn(), 'nothing held: the world runs')
const a = enterInterior('mug-hall')
ok(interiorOn() && interiorTags().join() === 'mug-hall', 'the hall holds the world')
const b = enterInterior('lantern-well')
a(); ok(interiorOn() && interiorTags().join() === 'lantern-well', 'the hall let go, the room still holds')
a(); ok(interiorOn(), 'a second release of the same hold changes nothing')
b(); ok(!interiorOn(), 'the last hold let go: the world runs')
const c1 = enterInterior('x'), c2 = enterInterior('x'); c1(); ok(interiorOn(), 'two holds under one tag: one release keeps it'); c2(); ok(!interiorOn(), 'both released')
ok(pings === 8, `every change is told (${pings})`)
un()

// 2. the root: pause flags it inactive and keeps the clock; resume drops the piled-up delta and puts elapsed back
const fake = () => {
  let now = 100, old = 100
  const st = { inv: 0, clock: { elapsedTime: 12.5, getDelta() { const d = (now - old); old = now; this.elapsedTime += d; return d } }, internal: { active: true }, invalidate() { st.inv++ } }
  return { st, step: (s: number) => { now += s } }
}
{
  const { st, step } = fake()
  let saved = syncPause(st as PausableRoot, true, null)
  ok(saved === 12.5 && st.internal.active === false, 'pause: inactive, elapsed remembered')
  ok(syncPause(st as PausableRoot, true, saved) === 12.5, 'pausing again changes nothing')
  step(240)   // four minutes inside the Mug
  saved = syncPause(st as PausableRoot, false, saved)
  ok(saved === null && st.internal.active === true && st.inv === 1, 'resume: active, the loop restarted')
  ok(st.clock.elapsedTime === 12.5, `resume: elapsed back where it stopped (${st.clock.elapsedTime})`)
  step(0.016); ok(Math.abs(st.clock.getDelta() - 0.016) < 1e-9, 'the first frame back has a normal delta, not the four minutes')
  ok(syncPause(st as PausableRoot, false, null) === null && st.inv === 1, 'resuming a running root does nothing')
}

// 3. the A/B escape
ok(interiorPauseAllowed('?mugroom=1') && interiorPauseAllowed(''), 'paused by default')
ok(!interiorPauseAllowed('?mugroom=1&interiorpause=0'), '?interiorpause=0 keeps the world running')

console.log(`interior-mode: ${pass} pass, ${fails.length} fail`); for (const f of fails) console.log('  ✗ ' + f)
process.exit(fails.length ? 1 : 0)
