// BETA M532 s2: a line that ENDS with no new line said after it leaves the screen. The store used to notify only when a line was
// said, so the HUD (useSyncExternalStore on this store) kept drawing an expired line until the next one came (the M526 tester's
// 50 s toasts). Now the store keeps the snapshot (sayLines) and its own timer at the next line's end.
// Run: npx tsx src/app/shimmer/open/shared/hud-say-expiry.test.ts
import { hudSay, hudSayHeld, sayReady, sayLines, subscribe, _resetSay } from './hud-say'

let pass = 0
const fails: string[] = []
const ok = (c: boolean, m: string) => { if (c) pass++; else fails.push(m) }
const sleep = (ms: number) => new Promise(r => setTimeout(r, ms))
const texts = () => sayLines().map(l => l.text)

async function main() {
  _resetSay()
  let notes = 0
  const un = subscribe(() => { notes++ })

  // 1. one short line, then nothing: the snapshot drops it at its end and the subscriber is TOLD (the HUD's redraw)
  hudSay('Nothing there to take away.', 'info', 0.15)
  ok(texts().join() === 'Nothing there to take away.', `said: the snapshot shows it (${JSON.stringify(texts())})`)
  const a = sayLines()
  ok(sayLines() === a, 'the snapshot is one array per state (same reference twice: useSyncExternalStore needs that)')
  const n0 = notes
  await sleep(400)
  ok(notes > n0, `its end notified the subscriber with no new line said (${notes - n0} notes)`)
  ok(sayLines().length === 0, `its end took it off the snapshot (${JSON.stringify(texts())})`)
  ok(sayLines() !== a, 'a new snapshot reference at the end (React redraws on a new reference)')

  // 2. two lines with different lives: each leaves at its own end
  hudSay('short', 'info', 0.1); hudSay('longer', 'info', 0.4)
  await sleep(250)
  ok(texts().join() === 'longer', `the short one left at its end, the longer stays (${JSON.stringify(texts())})`)
  await sleep(400)
  ok(sayLines().length === 0, `then the longer one left at its own end (${JSON.stringify(texts())})`)

  // 3. nothing changes = no new reference (no redraw storm)
  const b = sayLines(); hudSay('x', 'info', 0); const c = sayLines()
  ok(b === c || (b.length === 0 && c.length === 0), 'a line with no life never shows')

  // 4. a HELD line (said before the page is interactive) is not timed out; once ready it lives its ttl, then leaves on its own
  hudSayHeld('Map updated.', 'info', 0.15)
  await sleep(300)
  ok(texts().join() === 'Map updated.', `held: still up past its ttl before the page is interactive (${JSON.stringify(texts())})`)
  sayReady()
  await sleep(100)
  ok(texts().join() === 'Map updated.', 'ready: up for its ttl from the input')
  await sleep(250)
  ok(sayLines().length === 0, `ready: gone at its end with no new line (${JSON.stringify(texts())})`)

  un()
  console.log(`${fails.length ? 'FAIL' : 'ALL PASS'} hud-say-expiry: ${pass} passed, ${fails.length} failed${fails.length ? '\n  ' + fails.join('\n  ') : ''}`)
  process.exit(fails.length ? 1 : 0)
}
main()
