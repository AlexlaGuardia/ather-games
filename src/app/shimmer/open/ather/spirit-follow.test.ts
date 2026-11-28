// The live garden-spirit registry the E pick reads. Run: npx tsx src/app/shimmer/open/ather/spirit-follow.test.ts
// 11-28 desk bug: the pick (walker tick) reads each spirit from the frame BEFORE, so a slow frame must not drop her.
import { spiritLive, liveSpirits, LIVE_MS } from './spirit-follow'
let pass = 0; const fails: string[] = []
const ok = (c: boolean, m: string) => { if (c) pass++; else fails.push(m) }
const now = 1_000_000
spiritLive.set('a', { id: 'a', sp: 'frog', x: 0, y: 0, z: 0, h: 0.5, at: now - 900 })   // drawn one slow (900 ms) frame ago
spiritLive.set('b', { id: 'b', sp: 'fox', x: 0, y: 0, z: 0, h: 0.5, at: now - 5400 })   // the slowest frame measured in a 1440 headless run
spiritLive.set('c', { id: 'c', sp: 'fox', x: 0, y: 0, z: 0, h: 0.5, at: now - 60_000 })   // not drawn for a minute
const ids = liveSpirits(now).map(s => s.id)
ok(ids.includes('a'), 'a spirit drawn one 900 ms frame ago is still pickable')
ok(ids.includes('b'), 'a spirit drawn 5.4 s ago (a slow headless frame) is still pickable')
ok(!ids.includes('c'), 'a spirit not drawn for a minute is not')
ok(LIVE_MS >= 6000 && LIVE_MS <= 15000, `LIVE_MS outlasts a slow frame but stays short (${LIVE_MS})`)
spiritLive.clear()
console.log(fails.length ? `FAIL ${fails.length}\n  ${fails.join('\n  ')}` : `spirit-follow: ${pass} pass`)
process.exit(fails.length ? 1 : 0)
