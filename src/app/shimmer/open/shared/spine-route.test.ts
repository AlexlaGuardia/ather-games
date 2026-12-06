// BETA M457: a NEWBORN goes to the Station course (spine act 1, the M432 opening) with no device flag at all; a returning
// keeper's save decides where they load. Runs the pure rules (spine.ts) AND the store's real path (spine-store.ts) against
// a fake browser: fresh incognito / returning old-flow / mid-spine / act 1 saved / explicit ?spine=0 / ?spine=1 / ?spinejump.
// npx tsx src/app/shimmer/open/shared/spine-route.test.ts
import { readFileSync } from 'node:fs'
import { newbornRoute, spineOnFor, SPINE_KEY, freshSpine } from './spine'

let pass = 0
const fails: string[] = []
const ok = (c: boolean, m: string) => { if (c) pass++; else fails.push(m) }

// ── the pure rules ──
ok(spineOnFor(null, false, true) && !spineOnFor(null, false, false), 'no flag = auto: on only with a spine')
ok(spineOnFor('1', false, false) && !spineOnFor('0', false, true), "'1' forces on, '0' forces off")
ok(spineOnFor('0', true, false), 'the owner sandbox is always on')
const r = (o: Partial<Parameters<typeof newbornRoute>[0]>) => newbornRoute({ flag: null, sandbox: false, spine: null, newborn: false, spinejump: false, ...o })
ok(r({ newborn: true }) === 'station', 'fresh newborn, no flag -> station')
ok(r({ newborn: false }) === 'stay', 'returning old-flow keeper -> stays')
ok(r({ spine: { act: 1 } }) === 'station', 'act 1 saved -> station')
ok(r({ spine: { act: 3 } }) === 'stay', 'mid-spine -> stays (their act decides)')
ok(r({ newborn: true, flag: '0' }) === 'stay', 'explicit ?spine=0 -> old tutorial')
ok(r({ newborn: true, spinejump: true }) === 'stay', '?spinejump runs first')

// ── the Ather page sends a newborn on only once the look + kit are closed (the rune alone is saved before them) ──
{
  const page = readFileSync(new URL('../ather/page.tsx', import.meta.url), 'utf8'), gate = readFileSync(new URL('../birth-gate.tsx', import.meta.url), 'utf8')
  ok(/useEffect\(\(\) => \{ if \(birthUp \|\| ritualUp\) return; if \(spineRoute\(\) === 'station'\)/.test(page) && /\[birthUp, ritualUp\]\)/.test(page), 'the Ather redirect waits on the birth ritual')
  ok(/onChoose=\{\(\) => \{ setRitual\(true\)/.test(gate) && /onDone=\{\(\) => \{ setKit\(false\); setRitual\(false\) \}\}/.test(gate), 'the ritual runs from the rune to the kit\'s Ready')
}

// ── the store, against a fake browser ──
const ls = new Map<string, string>(), ss = new Map<string, string>()
const mk = (m: Map<string, string>) => ({ getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => void m.set(k, String(v)), removeItem: (k: string) => void m.delete(k), clear: () => m.clear(), key: () => null, get length() { return m.size } })
const g = globalThis as unknown as Record<string, unknown>
g.localStorage = mk(ls); g.sessionStorage = mk(ss)
const loc = { search: '' }
g.window = { location: loc, localStorage: g.localStorage, sessionStorage: g.sessionStorage, addEventListener() {}, removeEventListener() {}, dispatchEvent() { return true } }

async function main() {
  const st = await import('./spine-store')
  const { TUT_KEY, freshTut } = await import('../ather/glade-tutorial')
  const { keeperKey, gardenKey } = await import('@/lib/keeper-local')
  const fresh = (search = '') => { ls.clear(); ss.clear(); loc.search = search; st.resetSpineStoreCache() }

  // 1. fresh incognito: no flag, no save -> station, spine act 1 saved, flag on (so the continent opening plays)
  fresh()
  ok(!st.spineFlagOn(), 'fresh: off before birth (nothing on the old pages changes)')
  ok(st.spineRoute() === 'station', 'FRESH newborn (no flag) -> station')
  const saved = JSON.parse(ls.get(keeperKey(SPINE_KEY)) ?? 'null')
  ok(saved?.act === 1 && saved?.intro === false, 'fresh: act 1 saved, intro not heard (M432 opening gate)')
  st.resetSpineStoreCache()   // the next page (continent) reads it fresh
  ok(st.spineFlagOn() && st.getSpine()?.act === 1, 'fresh: the next page sees the spine on, act 1')

  // 2. returning keeper on the old flow (met Greg): stays, spine stays off, nothing written
  fresh()
  const t = freshTut(); ls.set(gardenKey(TUT_KEY), JSON.stringify({ ...t, greg: { ...t.greg, welcome: true } }))
  ok(st.spineRoute() === 'stay', 'RETURNING old-flow keeper -> stays')
  ok(!st.spineFlagOn() && !ls.has(keeperKey(SPINE_KEY)), 'returning: spine off, no spine written')

  // 2b. played before (a garden) but no tutorial save: stays
  fresh(); ls.set(gardenKey('ather.garden.v1'), '{}')
  ok(st.spineRoute() === 'stay' && !ls.has(keeperKey(SPINE_KEY)), 'returning with a garden -> stays')

  // 3. mid-spine (act 3 saved): stays, spine on
  fresh(); ls.set(keeperKey(SPINE_KEY), JSON.stringify({ ...freshSpine(), act: 3 }))
  ok(st.spineRoute() === 'stay', 'MID-SPINE (act 3) -> stays')
  ok(st.spineFlagOn() && st.getSpine()?.act === 3, 'mid-spine: spine on, act kept')

  // 4. act 1 saved (left before the course) -> station again
  fresh(); ls.set(keeperKey(SPINE_KEY), JSON.stringify(freshSpine()))
  ok(st.spineRoute() === 'station', 'act 1 saved -> station')

  // 5. explicit ?spine=0: the owner's old tutorial, remembered on the device
  fresh('?spine=0')
  ok(st.spineRoute() === 'stay' && !ls.has(keeperKey(SPINE_KEY)), '?spine=0 newborn -> old tutorial, no spine')
  st.resetSpineStoreCache(); loc.search = ''
  ok(st.spineRoute() === 'stay' && ls.get('open.spine.flag') === '0', '?spine=0 remembered on the device')

  // 6. ?spine=1 still forces it; ?spinejump stays put (it reloads itself)
  fresh('?spine=1'); ok(st.spineFlagOn() && st.spineRoute() === 'station', '?spine=1 newborn -> station')
  fresh('?spinejump=3'); ok(st.spineRoute() === 'stay', '?spinejump -> stays')

  console.log(`spine-route: ${pass} pass, ${fails.length} fail`)
  for (const f of fails) console.log('  ✗', f)
  if (fails.length) process.exit(1)
}
main()
