// BETA M431 (world, 12-05): STATION COURSE v2 behind ?spine=1. A fresh newborn on the spine: T1 at Veyra's counter, then the
// course on the cut strip is a closed PATH through spots 1, 2, 3; each spot has standing plates + one MOBILE plate on a loop.
// Asserts: the path loops (finish = start), the mobile plates move and the standing ones do not, a held-W walk from the M432
// spawn spot enters the start gate and starts the clock, spot 2 first does not count, spots 1..3 in order each tick, every
// plate at each spot is hit + counted (the course's hit-scan probe), the start gate finishes the run = pass, act 1 -> 2.
// Shots (docs/looks/m431-2026-12-05/): from the spawn, overhead, each spot, the finish.
//   npx tsx scripts/m431-course-check.mts [--url https://ather.games] [--out docs/looks/m431-2026-12-05]
import puppeteer, { type Page } from 'puppeteer-core'
import { mkdirSync, readFileSync } from 'node:fs'
import { gunzipSync } from 'node:zlib'
import { dismissStartCard } from './lib/start-card.mts'
import { passBirthKit } from './lib/birth-kit.mts'
import { makeRegion, type RegionMeta } from '../src/app/shimmer/open/region'
import { cutStationFor, toW, KEEPER_ST, VEYRA_ST, LANE_T } from '../src/app/shimmer/open/continent/station-cut'
import { playOpening } from './lib/opening.mts'   // M446 s33: T1 = the opening, played (was OPEN_EXIT_1 at the counter)
import { installGameClock, waitFor, type Clock } from './lib/game-time.mts'
const flag = (n: string, d: string) => { const i = process.argv.indexOf(n); return i > 0 ? process.argv[i + 1] : d }
const url = flag('--url', 'https://ather.games').replace(/\/$/, ''), out = flag('--out', 'docs/looks/m431-2026-12-05'); mkdirSync(out, { recursive: true })
const sleep = (ms: number) => new Promise(r => setTimeout(r, ms)); let fails = 0
const ok = (c: boolean, m: string) => { console.log(`${c ? 'PASS' : 'FAIL'} ${m}`); if (!c) fails++ }
// M446 s30 (M432 s5: the start gate counts a 3-2-1 in GAME time): a poll that gates an assert counts game time, never shorter
// than the old wall-clock poll
let clk: Clock | null = null
const poll = async (f: () => Promise<boolean>, ms: number) => { if (clk) return (await waitFor(clk, f, { gameS: ms / 1000, pollMs: 600 })).ok
  const t = Date.now(); while (Date.now() - t < ms) { if (await f().catch(() => false)) return true; await sleep(600) } return false }
const errs: string[] = []
// the layout, from the same pure cut on the same continent (what the page lays at load)
const meta = JSON.parse(readFileSync('public/open/continent.json', 'utf8')) as RegionMeta
const raw = gunzipSync(readFileSync('public/open/continent.bin.gz'))
const R = makeRegion(meta, new Int16Array(raw.buffer, raw.byteOffset, raw.byteLength / 2))
const cut = cutStationFor(R)!
let F = cut.frame   // the pure layout on the raw continent; the page's (on the published builder layer) replaces it below
const face = (dx: number, dz: number) => Math.atan2(-dx, -dz)
const br = await puppeteer.launch({ protocolTimeout: 600000, executablePath: process.env.CHROME ?? '/usr/bin/chromium-browser', args: ['--no-sandbox', '--disable-dev-shm-usage', '--mute-audio', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--window-size=1280,800'] })
async function born(p: Page) {
  await dismissStartCard(p).catch(() => false)
  const tapText = (re: RegExp) => p.evaluate((src: string) => { const r = new RegExp(src); const el = [...document.querySelectorAll('button,[role=button],div')].find(e => r.test((e as HTMLElement).innerText?.trim() ?? '')) as HTMLElement | undefined; el?.click(); return !!el }, re.source)
  if (await poll(() => p.evaluate(() => !!document.querySelector('[data-panel="birth"]')), 90000)) {
    await tapText(/^BE BORN/)
    await poll(() => p.evaluate(() => !!document.querySelector('[data-creator-done]')), 45000)
    await (await p.$('[data-creator-done]'))?.click().then(() => passBirthKit(p))
  }
}
try {
  const p: Page = await (await br.createBrowserContext()).newPage(); await p.setViewport({ width: 1280, height: 800 })
  clk = await installGameClock(p)
  p.on('pageerror', e => errs.push(String(e).slice(0, 300)))
  await p.goto(`${url}/shimmer/open/ather?spine=1&hour=13`, { waitUntil: 'load', timeout: 240000 })
  await born(p)
  ok(await poll(async () => /\/shimmer\/open\/continent/.test(p.url()), 120000), `newborn on the spine is sent to the continent (${p.url()})`)
  await p.waitForFunction(() => !!(window as any).__drive && !!(window as any).__spine && !!(window as any).__course && !!(window as any).__hall, { timeout: 240000 }).catch(() => {})
  await dismissStartCard(p).catch(() => false)
  const S = () => p.evaluate(() => (window as any).__spine?.state())
  const tp = (x: number, z: number, yaw = 0, pitch?: number) => p.evaluate((a: number, b: number, c: number, d: number | null) => d === null ? (window as any).__drive.footTp(a, b, c) : (window as any).__drive.footTp(a, b, c, d), x, z, yaw, pitch ?? null)
  const foot = () => p.evaluate(() => (window as any).__drive.foot()) as Promise<{ px: number; py: number; pz: number }>
  const text = () => p.evaluate(() => document.body.innerText)
  const shot = async (n: string) => { try { await p.screenshot({ path: `${out}/${n}`, type: 'jpeg', quality: 82 }) } catch { /* slow frame */ } }
  const run = () => p.evaluate(() => (window as any).__course.run()) as Promise<{ next: number; hit: number[] } | null>
  const plates = () => p.evaluate(() => (window as any).__course.plates?.() ?? null) as Promise<{ id: number; x: number; z: number; down: boolean }[] | null>
  ok((await S())?.act === 1, `act 1 (${(await S())?.act})`)
  const hall = await p.evaluate(() => { const h = (window as any).__hall; return h ? { f: h.frame() } : null })
  if (hall) F = hall.f
  // T1 opens the course. M446 s33 (as m402-s1 a650f5639 / m402-spine-walk, 052ddc437 M521): the Station door HOLDS while the
  // opening is due (act 1, intro not heard), so the old shortcut (teleport to the counter, E, OPEN_EXIT_1) opens nothing (edesk
  // 1209-232437: that red, then every course assert after it). T1 is the opening's briefing: PLAY it as a keeper (lib/opening.mts).
  // Was: 'E at the counter: T1, the course opens' (OPEN_EXIT_1 in the page text) + four '…' clicks.
  const [kx, kz] = toW(F, ...KEEPER_ST), [vx, vz] = toW(F, ...VEYRA_ST)
  const click = (label: string) => p.evaluate((l: string) => { const b = [...document.querySelectorAll('[data-talk-option]')].find(e => (e as HTMLElement).innerText.replace(/^\s*›?\s*/, '').trim() === l) as HTMLElement | undefined; b?.click(); return !!b }, label)
  { const op = await playOpening(p, clk!)
    ok(op.ok, `the opening plays through (intro heard ${op.intro}, the counter's Veyra back ${op.doorBack}; steps ${op.steps.join(',')}${op.why ? '; ' + op.why : ''})`)
    ok((await S())?.intro === true, `T1 heard: the course opens (intro ${(await S())?.intro})`) }
  // ── the layout: a closed path through spots 1..3, plates at each, mobile ones on loops ──
  const course = await p.evaluate(() => (window as any).__course.course())
  const g = course.gates as { id: string; kind: string; n: number; x: number; z: number; r: number }[]
  const spots = g.filter(q => q.kind === 'spot')
  ok(spots.map(q => q.n).join() === '1,2,3', `three spots in order (${spots.map(q => q.id).join(', ')})`)
  ok(Array.isArray(course.path) && course.path.length > 4 && Math.hypot(course.path[0].x - course.path.at(-1).x, course.path[0].z - course.path.at(-1).z) < 0.01, `the path is drawn as a closed loop (${course.path?.length} corners)`)
  ok(Math.hypot(g[0].x - g.at(-1)!.x, g[0].z - g.at(-1)!.z) < 0.01, 'the finish is the start gate (the path loops back)')
  const nPl = course.plates.length, mob = (course.plates as { id: number; spot: number; loop?: unknown }[]).filter(q => q.loop).map(q => q.id)
  ok(nPl === 9 && mob.length === 3, `${nPl} plates, ${mob.length} mobile`)
  const sp = course.spawn as { x: number; z: number; yaw: number }
  console.log('M432 spawn spot', JSON.stringify(sp))
  // the mobile plates move on their loops, the standing ones do not
  { const a = await plates(); await sleep(1500); const b = await plates()
    ok(!!a && !!b, 'the plates probe answers')
    if (a && b) for (const q of a) { const d = Math.hypot(q.x - b[q.id].x, q.z - b[q.id].z); ok(mob.includes(q.id) ? d > 0.2 : d < 1e-6, `plate ${q.id} ${mob.includes(q.id) ? 'moves on its loop' : 'stands'} (${d.toFixed(2)} m in 1.5 s)`) } }
  // the look: from the spawn down the path, and from above
  await tp(sp.x, sp.z, sp.yaw, -0.12); await sleep(3000); await shot('a-from-spawn.jpg')
  { const [hx, hz] = toW(F, 40, LANE_T + 32), [cx, cz] = toW(F, 38, LANE_T); await tp(hx, hz, face(cx - hx, cz - hz), -0.8); await sleep(3000); await shot('b-overhead.jpg') }
  // ── walk from the spawn into the start gate (held W): the clock starts ──
  await tp(sp.x, sp.z, sp.yaw); await sleep(1200)
  await p.evaluate(() => window.dispatchEvent(new KeyboardEvent('keydown', { code: 'F24' })))
  await p.keyboard.down('KeyW')
  const started = await poll(async () => !!(await run()), 60000)
  await p.keyboard.up('KeyW')
  ok(started, `walked from the spawn into the start gate: the clock runs (${JSON.stringify(await foot())})`)
  if (!started) { await tp(g[0].x, g[0].z, sp.yaw); await poll(async () => !!(await run()), 6000) }
  // out of order: spot 2 first does not count
  await tp(spots[1].x, spots[1].z, sp.yaw); await sleep(2500)
  ok((await run())?.next === 1, `spot 2 before spot 1 does not count (next ${(await run())?.next})`)
  // the spots in order; at each, shoot its plates until each is down (a mobile one may cross a standing one's line)
  const shotNames = ['c-spot1.jpg', 'd-spot2.jpg', 'e-spot3.jpg']
  for (const s of spots) {
    const i = g.indexOf(s)
    const mine = (course.plates as { id: number; spot: number; x: number; z: number }[]).filter(q => q.spot === s.n)
    const cx = mine.reduce((a, q) => a + q.x, 0) / mine.length, cz = mine.reduce((a, q) => a + q.z, 0) / mine.length
    await tp(s.x, s.z, face(cx - s.x, cz - s.z), -0.05)
    ok(await poll(async () => ((await run())?.next ?? -1) > i, 10000), `spot ${s.n} reached in order (next ${(await run())?.next})`)
    await sleep(800); await shot(shotNames[s.n - 1])
    for (const q of mine) {
      let n = 0
      while (n < 12 && !((await run())?.hit ?? []).includes(q.id)) { await p.evaluate((id: number) => (window as any).__course.shoot(id), q.id); n++; if (!((await run())?.hit ?? []).includes(q.id)) await sleep(250) }
      ok(((await run())?.hit ?? []).includes(q.id), `spot ${s.n}: plate ${q.id}${mob.includes(q.id) ? ' (mobile)' : ''} hit + counted (${n} shot${n > 1 ? 's' : ''})`)
    }
  }
  ok(((await run())?.hit.length ?? 0) === nPl, `all ${nPl} plates counted (${(await run())?.hit.length})`)
  // home: the path loops back to the start gate = the finish
  await tp(g[0].x, g[0].z, face(-course.fx, -course.fz))
  ok(await poll(async () => !(await run()), 8000), 'back at the start: the run finishes')
  const last = await p.evaluate(() => (window as any).__course.last())
  ok((await S())?.verdict === 'pass' && last?.missed === 0, `the course step completes: verdict pass (${JSON.stringify(last)} · ${JSON.stringify(await S())})`)
  ok(new RegExp(`plates ${nPl}/${nPl}`).test(await text()), `finish label counts ${nPl}/${nPl}`)
  await sleep(600); await shot('f-finish.jpg')
  // act 1 -> 2 at the desk, as before
  await tp(kx, kz, face(vx - kx, vz - kz)); await sleep(1500)
  await poll(() => p.evaluate(() => (window as any).__hall.reach() === true), 8000)
  await p.keyboard.press('KeyE'); await sleep(1200)
  // M446 s33 (as m402-s1 93d7d4a57): M522 (9873ea832) gave the pass talk Veyra's keys line; answer whatever is still up. Was: four '…'
  for (let i = 0; i < 8 && await p.evaluate(() => !!document.querySelector('[data-talk-option]')); i++) { await click('…'); await sleep(500) }
  ok(await poll(async () => (await S())?.act === 2, 8000), `act 2 after the pass (${(await S())?.act})`)
  ok(errs.length === 0, `0 page errors${errs.length ? ': ' + errs.join(' | ') : ''}`)
} catch (e) { ok(false, `threw: ${String(e).slice(0, 300)}`) } finally { await br.close() }
console.log(fails ? `FAIL ${fails}` : 'ALL PASS'); process.exit(fails ? 1 : 0)
