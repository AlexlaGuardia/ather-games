// BETA M422 (play, 12-04): COURSER KEYS ARE WORN, behind ?spine=1.
//   (A) a fresh newborn on the spine arrives at the Travelers Station (act 1): NO courser there; it waits parked outside Kael's yard gate
//       (kaelCourserSpot), also after a reload
//   (B) act 2 (M522, ruled athernyx 2bb64f6, live 12-09): Veyra's pass puts the keys in the pack, WORN, and the keeper's courser
//       waits outside the Station door (<= STATION_PARK_MAX), never at Kael's yard; tracker 'Drive to the yard.'. Then taken off,
//       it stays at the door (so (C) is a put-on). Was (pre-M522): keys from the yard mailbox in the bag, courser at the yard gate.
//   (C) P · Character · Keys: wear them -> that courser comes to the keeper (beside her), saved as hers there
//   (D) take them off -> nothing comes: walk away, it stays; a reload does not bring it either
//   (E) act 3 at the courser: keys only in the pack = no 'E · Get in'; worn = 'E · Get in'
//   npx tsx scripts/m422-keys-check.mts [--url https://ather.games] [--out docs/looks/m422-2026-12-04]
import puppeteer, { type Page } from 'puppeteer-core'
import { mkdirSync, readFileSync } from 'node:fs'
import { gunzipSync } from 'node:zlib'
import { dismissStartCard } from './lib/start-card.mts'
import { passBirthKit } from './lib/birth-kit.mts'
import { makeRegion, type RegionMeta } from '../src/app/shimmer/open/region'
import { doorsCached } from '../src/app/shimmer/open/business/doors'
import { shipyardSites, KAEL_SHIPYARD } from '../src/app/shimmer/open/business/shipyards'
import { plotToWorld, PLOT } from '../src/app/shimmer/open/business/shipyard-plots'
import { spineAt } from '../src/app/shimmer/open/shared/spine'
import { cleanEdits } from '../src/app/shimmer/open/ather/wilds-edits'
import { applyNyxLayer } from '../src/app/shimmer/world/nyx-builder'
import { fitBoreMouths } from '../src/app/shimmer/open/continent/passage-fit'
import { cutStationFor } from '../src/app/shimmer/open/continent/station-cut'
import { stationDoor, STATION_PARK_MAX } from '../src/app/shimmer/open/continent/station-courser'
import { ACT2_QUEST_DRIVE } from '../src/app/shimmer/open/shared/act2-courser-lines'
import { installGameClock, waitFor, waitGameSeconds } from './lib/game-time.mts'
const flag = (n: string, d: string) => { const i = process.argv.indexOf(n); return i > 0 ? process.argv[i + 1] : d }
const url = flag('--url', 'https://ather.games').replace(/\/$/, ''), out = flag('--out', 'docs/looks/m422-2026-12-04'); mkdirSync(out, { recursive: true })
const sleep = (ms: number) => new Promise(r => setTimeout(r, ms)); let fails = 0
const ok = (c: boolean, m: string) => { console.log(`${c ? 'PASS' : 'FAIL'} ${m}`); if (!c) fails++ }
const poll = async (f: () => Promise<boolean>, ms: number) => { const t = Date.now(); while (Date.now() - t < ms) { if (await f().catch(() => false)) return true; await sleep(600) } return false }
const errs: string[] = []
const meta = JSON.parse(readFileSync('public/open/continent.json', 'utf8')) as RegionMeta
const raw = gunzipSync(readFileSync('public/open/continent.bin.gz'))
const R = makeRegion(meta, new Int16Array(raw.buffer, raw.byteOffset, raw.byteLength / 2))
const site = shipyardSites(R).find(q => q.key === KAEL_SHIPYARD)!
const gate = plotToWorld(site.plot.frame, 0, -PLOT / 2 - 12)   // kaelCourserSpot's x/z
const station = doorsCached(R, 'rune-hold').find(d => d.key === 'front:station')!
// M522: the Station door on the live terrain (as m522-courser-station-check): its own copy of the heights, so (A)/(C)-(E) read R as before
const Rn = makeRegion(meta, new Int16Array(raw.buffer, raw.byteOffset, raw.byteLength / 2).slice())
applyNyxLayer(Rn.meta as never, Rn.h, cleanEdits(await (await fetch(`${url}/shimmer/open/nyx-edits`, { cache: 'no-store' })).json()))
fitBoreMouths(Rn); const door = stationDoor(cutStationFor(Rn)!.frame)
const br = await puppeteer.launch({ protocolTimeout: 600000, executablePath: process.env.CHROME ?? '/usr/bin/chromium-browser', args: ['--no-sandbox', '--disable-dev-shm-usage', '--mute-audio', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] })
try {
  const p: Page = await (await br.createBrowserContext()).newPage(); await p.setViewport({ width: 1280, height: 800 })
  p.on('pageerror', e => errs.push(String(e).slice(0, 300)))
  await p.goto(`${url}/shimmer/open/ather?spine=1&hour=13`, { waitUntil: 'load', timeout: 240000 })
  await dismissStartCard(p).catch(() => false)
  const tapText = (re: RegExp) => p.evaluate((src: string) => { const r = new RegExp(src); const el = [...document.querySelectorAll('button,[role=button],div')].find(e => r.test((e as HTMLElement).innerText?.trim() ?? '')) as HTMLElement | undefined; el?.click(); return !!el }, re.source)
  if (await poll(() => p.evaluate(() => !!document.querySelector('[data-panel="birth"]')), 90000)) {
    await tapText(/^BE BORN/)
    await poll(() => p.evaluate(() => !!document.querySelector('[data-creator-done]')), 45000)
    await (await p.$('[data-creator-done]'))?.click().then(() => passBirthKit(p))
  }
  ok(await poll(async () => /\/shimmer\/open\/continent/.test(p.url()), 120000), `newborn on the spine is sent to the continent (${p.url()})`)
  await p.waitForFunction(() => !!(window as any).__drive && !!(window as any).__spine?.state(), { timeout: 240000 }).catch(() => {})
  await sleep(4000); await dismissStartCard(p).catch(() => false)
  const S = () => p.evaluate(() => (window as any).__spine?.state())
  const seat = () => p.evaluate(() => { const s = (window as any).__drive.state(); const f = (window as any).__drive.foot(); return { x: s.x, z: s.z, mode: f.mode, px: f.px, pz: f.pz } })
  const shot = async (n: string) => { try { await p.screenshot({ path: `${out}/${n}` }) } catch { /* slow frame */ } }
  const text = () => p.evaluate(() => document.body.innerText)
  const d2 = (a: { x: number; z: number }, b: { x: number; z: number }) => Math.hypot(a.x - b.x, a.z - b.z)
  const km = (a: { x: number; z: number }) => (d2(a, station.at) / 1000).toFixed(2)
  const tp = (x: number, z: number, yaw = 0) => p.evaluate((a: number, b: number, c: number) => (window as any).__drive.footTp(a, b, c), x, z, yaw)
  const reload = async () => {
    await p.evaluate(() => sessionStorage.removeItem('open.spine.wheel'))
    await p.goto(`${url}/shimmer/open/continent?hour=13`, { waitUntil: 'load', timeout: 240000 })
    await p.waitForFunction(() => !!(window as any).__drive && !!(window as any).__spine?.state(), { timeout: 240000 }).catch(() => {})
    await sleep(5000); await dismissStartCard(p).catch(() => false)
  }
  const store = (suffix: string, f: (v: any) => any) => p.evaluate((sfx: string, fs: string) => { for (let i = 0; i < localStorage.length; i++) { const k = localStorage.key(i)!; if (k.endsWith(sfx)) { const v = JSON.parse(localStorage.getItem(k)!); localStorage.setItem(k, JSON.stringify((0, eval)(fs)(v))); return k } } return null }, suffix, f.toString())
  const worn = () => p.evaluate(() => { for (let i = 0; i < localStorage.length; i++) { const k = localStorage.key(i)!; if (k.endsWith('open.loadout.v1')) return JSON.parse(localStorage.getItem(k)!).keys ?? null } return null })
  // ── (A) act 1, the newborn at the Station ──
  ok((await S())?.act === 1, `act 1 (${(await S())?.act})`)
  { const c = await seat()
    ok(c.mode === 'foot' && d2({ x: c.px, z: c.pz }, station.at) < 120, `(A) the newborn stands at the Station, on foot (${c.mode}, ${d2({ x: c.px, z: c.pz }, station.at).toFixed(0)} m)`)
    ok(d2(c, station.at) > 1000 && d2(c, gate) < 15, `(A) NO courser at the Station: it waits by Kael's yard gate (${km(c)} km from the Station, ${d2(c, gate).toFixed(1)} m from the gate)`) }
  await shot('a-act1-newborn-station-no-courser.png')
  await reload()
  { const c = await seat(); ok(d2(c, gate) < 15 && d2({ x: c.px, z: c.pz }, c) > 500, `(A) after a reload in act 1: still at the gate, not by her (${d2(c, gate).toFixed(1)} m from the gate, ${d2({ x: c.px, z: c.pz }, c).toFixed(0)} m from her)`) }
  // ── (B) act 2 (M522): Veyra's pass hands the keys, worn; the courser waits outside the Station door, never at the yard ──
  const clk = await installGameClock(p)
  const until = async (f: () => Promise<boolean>, gameS: number) => (await waitFor(clk, f, { gameS })).ok   // waitFor returns { ok, ... }: an object is always truthy
  await p.evaluate((sp: string) => { for (let i = 0; i < localStorage.length; i++) { const k = localStorage.key(i)!; if (k.endsWith('open.spine.v1')) localStorage.setItem(k, sp) } }, JSON.stringify(spineAt(2)))   // her pass heard, the yard not reached
  const packKeys = () => p.evaluate(() => { for (let i = 0; i < localStorage.length; i++) { const k = localStorage.key(i)!; if (k.endsWith('open.inv.v1')) return (JSON.parse(localStorage.getItem(k)!).slots as any[]).filter(s => s?.id === 'courser_keys').reduce((n, s) => n + (s.n ?? 1), 0) } return 0 })
  ok((await packKeys()) === 0, `(B) before the pass: no Courser keys in the pack (${await packKeys()})`)
  await reload()
  ok((await S())?.act === 2, `(B) act 2 (${(await S())?.act})`)
  ok(await until(async () => !!(await S())?.courser, 6), `(B) the courser granted, hers (${JSON.stringify((await S())?.courser)})`)
  ok(await until(async () => (await packKeys()) === 1 && (await worn()) === 'courser_keys', 4), `(B) the keys in the pack (${await packKeys()}) and WORN (${await worn()})`)
  const atDoor = await seat()
  ok(d2(atDoor, door) <= STATION_PARK_MAX, `(B) the courser waits outside the Station door (${d2(atDoor, door).toFixed(1)} m, <= ${STATION_PARK_MAX})`)
  ok(d2(atDoor, gate) > 1000, `(B) never a courser at Kael's yard (${(d2(atDoor, gate) / 1000).toFixed(2)} km from the gate)`)
  { const sc = (await S())?.courser; ok(!!sc && d2(sc, atDoor) < 1, `(B) saved where it stands (${JSON.stringify(sc)})`) }
  ok(await until(async () => (await text()).replace(/\s+/g, ' ').includes(ACT2_QUEST_DRIVE), 6), `(B) the tracker: "${ACT2_QUEST_DRIVE}"`)
  await tp(door.x + 6, door.z + 6, 0); await waitGameSeconds(clk, 1.5); await shot('b-act2-courser-at-station-door.png')
  // take them off at the door: it stays put (the put-on in (C) is what calls it)
  await p.keyboard.press('KeyP')
  ok(await poll(() => p.evaluate(() => !!document.querySelector('[data-slot-id="keys"]')), 10000), '(B) P: the Character tab shows a Keys slot')
  await p.click('[data-slot-id="keys"] > button'); await sleep(400)
  await p.click('[data-slot-id="keys"] [data-keys-off]'); await sleep(400)
  await p.keyboard.press('KeyP'); await waitGameSeconds(clk, 1)
  ok((await worn()) === null && (await packKeys()) === 1, `(B) taken off, still in the pack (worn ${await worn()}, pack ${await packKeys()})`)
  { const c = await seat(); ok(d2(c, atDoor) < 1, `(B) none worn: it stays at the door (${d2(c, atDoor).toFixed(1)} m moved)`) }
  // ── (C) wear them: P · Character · Keys ──
  await tp(station.at.x + 30, station.at.z + 30, 0.4); await sleep(1500)
  await p.keyboard.press('KeyP')
  ok(await poll(() => p.evaluate(() => !!document.querySelector('[data-slot-id="keys"]')), 10000), '(C) P: the Character tab shows a Keys slot')
  await p.click('[data-slot-id="keys"] > button'); await sleep(500)
  ok(await poll(() => p.evaluate(() => !!document.querySelector('[data-slot-id="keys"] [data-option="courser_keys"]')), 5000), '(C) the slot drops down the Courser keys')
  await shot('c-character-keys-slot.png')
  await p.click('[data-slot-id="keys"] [data-option="courser_keys"]'); await sleep(500)
  ok((await worn()) === 'courser_keys', `(C) worn (loadout.keys = ${await worn()})`)
  await p.keyboard.press('KeyP'); await sleep(800)
  const her = await seat()
  ok(await poll(async () => { const c = await seat(); return d2(c, { x: c.px, z: c.pz }) < 6 }, 8000), `(C) the courser came to her (${d2(await seat(), { x: her.px, z: her.pz }).toFixed(1)} m; ${km(await seat())} km from the Station)`)
  { const sc = (await S())?.courser, c = await seat(); ok(!!sc && d2(sc, c) < 1, `(C) saved as hers there (${JSON.stringify(sc)})`) }
  await sleep(1500); await shot('d-keys-worn-courser-came.png')
  // ── (D) take them off: nothing comes ──
  await p.keyboard.press('KeyP'); await sleep(600)
  await p.click('[data-slot-id="keys"] > button'); await sleep(400)
  await p.click('[data-slot-id="keys"] [data-keys-off]'); await sleep(400)
  ok((await worn()) === null, `(D) taken off (${await worn()})`)
  await p.keyboard.press('KeyP'); await sleep(600)
  const parked = await seat()
  await tp(station.at.x - 250, station.at.z + 120, 0); await sleep(3000)
  { const c = await seat(); ok(d2(c, parked) < 1 && d2(c, { x: c.px, z: c.pz }) > 100, `(D) none worn, she walks off: it stays parked (${d2(c, parked).toFixed(1)} m moved, ${d2(c, { x: c.px, z: c.pz }).toFixed(0)} m from her)`) }
  await reload()
  { const c = await seat(); ok(d2(c, parked) < 2 && d2(c, { x: c.px, z: c.pz }) > 30, `(D) a reload does not bring it: parked where she left it (${d2(c, parked).toFixed(1)} m off its spot, ${d2(c, { x: c.px, z: c.pz }).toFixed(0)} m from her)`) }
  await shot('e-keys-off-reload-no-courser.png')
  // ── (E) act 3: the wheel wants the keys WORN ──
  // the hint is a passing HUD line and can come and go during the reload's own waits: a recorder on the new document notes it
  await p.evaluateOnNewDocument(() => { const w = window as any; const t = setInterval(() => { if (/Wear the Courser keys: P · Character · Keys/.test(document.body?.textContent ?? '')) { w.__wearSeen = true; clearInterval(t) } }, 200); setTimeout(() => clearInterval(t), 180000) })
  await p.evaluate((sp: string) => { for (let i = 0; i < localStorage.length; i++) { const k = localStorage.key(i)!; if (k.endsWith('open.spine.v1')) localStorage.setItem(k, sp) } }, JSON.stringify(spineAt(3)))
  await reload()
  ok((await S())?.act === 3, `(E) act 3 (${(await S())?.act})`)
  { const c = await seat(); await tp(c.x + 2.2, c.z, 0); await sleep(3000)
    ok(!/E · Get in/i.test(await text()), '(E) keys only in the pack: no "E · Get in"')
    ok(await poll(async () => /Wear the Courser keys: P · Character · Keys/.test(await text()) || await p.evaluate(() => (window as any).__wearSeen === true), 8000), '(E) the hint says to wear them') }
  await shot('f-act3-keys-in-pack-not-worn.png')
  await p.keyboard.press('KeyP'); await sleep(600)
  await p.click('[data-slot-id="keys"] > button'); await sleep(400)
  await p.click('[data-slot-id="keys"] [data-option="courser_keys"]'); await sleep(400)
  await p.keyboard.press('KeyP'); await sleep(800)
  { const c = await seat(); await tp(c.x + 2.2, c.z, 0) }
  ok(await poll(async () => /E · Get in/i.test(await text()), 10000), '(E) worn: "E · Get in"')
  await shot('g-act3-keys-worn-get-in.png')
  ok(errs.length === 0, `0 page errors${errs.length ? ': ' + errs.join(' | ') : ''}`)
} finally { await br.close() }
console.log(fails ? `FAIL ${fails}` : 'ALL PASS'); process.exit(fails ? 1 : 0)
