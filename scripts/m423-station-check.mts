// BETA M423 (world, 12-04): THE TRAVELERS STATION CUT INTO THE HILL, behind ?spine=1. A fresh newborn on the spine lands at the
// Station: the hall stands on a terrace dug level at door height (the hill used to bury its back 5 m), the keeper WALKS in through
// the front door (held W, no teleport), Veyra stands behind her counter, E at the counter = T1 word for word, 'go!' -> the course
// lies on the strip cut along the hall's left (station-cut.ts), the run start -> finish passes, and act 1 -> 2.
// Shots: the cut from above (on the bank), inside the hall, the course from Veyra's spot.
//   npx tsx scripts/m423-station-check.mts [--url https://ather.games] [--out docs/looks/m423-2026-12-04]
import puppeteer, { type Page } from 'puppeteer-core'
import { mkdirSync, readFileSync } from 'node:fs'
import { gunzipSync } from 'node:zlib'
import { dismissStartCard } from './lib/start-card.mts'
import { passBirthKit } from './lib/birth-kit.mts'
import { makeRegion, type RegionMeta } from '../src/app/shimmer/open/region'
import { cleanEdits } from '../src/app/shimmer/open/ather/wilds-edits'
import { applyNyxLayer } from '../src/app/shimmer/world/nyx-builder'
import { fitBoreMouths } from '../src/app/shimmer/open/continent/passage-fit'
import { cutStationFor, toW, toST, KEEPER_ST, VEYRA_ST, LANE_T, START_S } from '../src/app/shimmer/open/continent/station-cut'
import { OPEN_EXIT_1 } from '../src/app/shimmer/open/shared/station-open-lines'   // M432: T1 course-intro retired
const flag = (n: string, d: string) => { const i = process.argv.indexOf(n); return i > 0 ? process.argv[i + 1] : d }
const url = flag('--url', 'https://ather.games').replace(/\/$/, ''), out = flag('--out', 'docs/looks/m423-2026-12-04'); mkdirSync(out, { recursive: true })
const sleep = (ms: number) => new Promise(r => setTimeout(r, ms)); let fails = 0
const ok = (c: boolean, m: string) => { console.log(`${c ? 'PASS' : 'FAIL'} ${m}`); if (!c) fails++ }
const poll = async (f: () => Promise<boolean>, ms: number) => { const t = Date.now(); while (Date.now() - t < ms) { if (await f().catch(() => false)) return true; await sleep(600) } return false }
const errs: string[] = []
// the layout, from the same pure cut on the same continent (what the page lays at load)
const meta = JSON.parse(readFileSync('public/open/continent.json', 'utf8')) as RegionMeta
const raw = gunzipSync(readFileSync('public/open/continent.bin.gz'))
const R = makeRegion(meta, new Int16Array(raw.buffer, raw.byteOffset, raw.byteLength / 2))
const rawLevel = cutStationFor(makeRegion(meta, new Int16Array(raw.buffer.slice(raw.byteOffset, raw.byteOffset + raw.byteLength))))!.frame.level   // its own copy: the cut writes into the grid
// M461 (9caf125ff, 12-06): Rune Hold seats on Alex's published sculpt, so the Station's plan moves with the published layer (5.8 m off
// the raw continent's). The pure cut runs on the ground the page reads (page.tsx: published Nyx layer, then the bore fit, then the cut)
const pub = await (await fetch(`${url}/shimmer/open/nyx-edits`, { cache: 'no-store' })).json()
applyNyxLayer(R.meta, R.h, cleanEdits(pub)); fitBoreMouths(R)
const cut = cutStationFor(R)!
let F = cut.frame   // the pure layout on the published continent; the page's own frame replaces it below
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
  ok((await S())?.act === 1, `act 1 (${(await S())?.act})`)
  const hall = await p.evaluate(() => { const h = (window as any).__hall; return h ? { f: h.frame(), walls: h.walls(), moved: h.moved() } : null })
  ok(!!hall && hall.moved > 100 && hall.walls >= 20, `the cut is laid in the page: ${hall?.moved} grid vertices, ${hall?.walls} retaining wall masses`)
  ok(!!hall && Math.hypot(hall.f.x - F.x, hall.f.z - F.z) < 0.01 && Math.abs(hall.f.yaw - F.yaw) < 1e-6, `the page's hall = the pure layout (level ${hall?.f.level.toFixed(2)} on the published layer, pure ${F.level.toFixed(2)}, ${rawLevel.toFixed(2)} raw)`)
  if (hall) F = hall.f
  // ── walk in through the door: stand on the street 3 m out, facing in, hold W ──
  const [ox, oz] = toW(F, 0, -F.d / 2 - 1.5), [ix, iz] = toW(F, 0, 0)
  await tp(ox, oz, face(ix - ox, iz - oz)); await sleep(1500)
  await p.evaluate(() => window.dispatchEvent(new KeyboardEvent('keydown', { code: 'F24' })))   // as the other walk checks: a key in, so the walker takes input
  // held until inside (the EliteDesk runs a few fps: time, not distance, is what a fixed hold measures)
  await p.keyboard.down('KeyW')
  await poll(async () => { const f = await foot(), [, t] = toST(F, f.px, f.pz); return t > -F.d / 2 + 1.2 }, 90000)
  await p.keyboard.up('KeyW'); await sleep(800)
  { const f = await foot(), [s, t] = toST(F, f.px, f.pz)
    ok(Math.abs(s) < F.w / 2 && t > -F.d / 2 + 0.3 && t < F.d / 2, `walked in through the door: inside the hall at (${s.toFixed(1)}, ${t.toFixed(1)})`)
    ok(Math.abs(f.py - F.floor) < 0.2, `standing on the hall's floor (${f.py.toFixed(2)} vs ${F.floor.toFixed(2)})`) }
  // inside: the floor is flat (the walker's ground at the four corners = the floor)
  const gr = await p.evaluate((pts: number[][]) => pts.map(([x, z]) => (window as any).__drive.groundAt?.(x, z) ?? null), [[-6, -4], [6, -4], [-6, 4.5], [6, 4.5]].map(([s, t]) => toW(F, s, t)))
  if (gr.every(v => v !== null)) ok(gr.every(v => Math.abs(v - F.floor) < 0.05), `ground flat inside: ${gr.map(v => v.toFixed(2)).join(', ')}`)
  // the counter: Veyra stands behind it; E from in front of it = T1
  const [kx, kz] = toW(F, ...KEEPER_ST), [vx, vz] = toW(F, ...VEYRA_ST)
  await tp(kx, kz, face(vx - kx, vz - kz)); await sleep(1500)
  ok(await poll(() => p.evaluate(() => (window as any).__hall.reach() === true), 15000), `in reach of the counter (${JSON.stringify(await p.evaluate(() => (window as any).__hall.dbg?.()))})`)
  await shot('b-inside.jpg')
  await p.keyboard.press('KeyE')
  ok(await poll(async () => (await text()).includes(OPEN_EXIT_1), 8000), `E at the counter: Veyra says T1 ("${OPEN_EXIT_1}")`)
  const click = (label: string) => p.evaluate((l: string) => { const b = [...document.querySelectorAll('[data-talk-option]')].find(e => (e as HTMLElement).innerText.replace(/^\s*›?\s*/, '').trim() === l) as HTMLElement | undefined; b?.click(); return !!b }, label)
  for (let i = 0; i < 3; i++) { await click('…'); await sleep(400) } await click('…'); await sleep(800)
  // 'go!': the marker points at the course, and the course is on the strip along the hall's left
  const course = await p.evaluate(() => (window as any).__course.course())
  { const [s, t] = toST(F, course.x, course.z); ok(Math.abs(s - START_S) < 0.01 && Math.abs(t - LANE_T) < 0.01, `the course starts on the cut strip, left of the hall (${s.toFixed(1)}, ${t.toFixed(1)})`) }
  const tgt = await p.evaluate(() => (window as any).__spine?.target())
  ok(tgt === 'course-start', `go!: the marker points at the course start (${tgt})`)
  // the course from Veyra's spot, out the side door
  { const [sx, sz] = toW(F, F.w / 2 - 3, 0); await tp(sx, sz, face(F.ax, F.az), -0.05) }   // a step from Veyra's counter, looking out the side door
  await sleep(2500); await shot('c-course-from-veyra.jpg')
  // run it start -> finish (gates by teleport, plates by the check hook, as the s1 check)
  const g = course.gates, yaw = Math.atan2(-course.fx, -course.fz)
  await tp(g[0].x, g[0].z, yaw); await poll(async () => !!(await p.evaluate(() => (window as any).__course.run())), 6000)
  const nextIs = () => p.evaluate(() => (window as any).__course.run()?.next ?? -1)
  for (let i = 1; i < g.length - 1; i++) { await tp(g[i].x, g[i].z, yaw); await poll(async () => (await nextIs()) > i, 10000) }
  for (const q of course.plates) for (let n = 0; n < 12 && !((await p.evaluate(() => (window as any).__course.run()))?.hit ?? []).includes(q.id); n++) { await p.evaluate((id: number) => (window as any).__course.shoot(id), q.id); await sleep(150) }   // M431: 9 plates, 3 mobile (one may cross another's line: shoot again)
  await sleep(300); await tp(g[g.length - 1].x, g[g.length - 1].z, 0)
  await poll(async () => !(await p.evaluate(() => (window as any).__course.run())), 6000)
  ok((await S())?.verdict === 'pass', `the run passes (${JSON.stringify(await p.evaluate(() => (window as any).__course.last()))})`)
  // back at the counter: T2 + the pass -> act 2
  await tp(kx, kz, face(vx - kx, vz - kz)); await sleep(1500)
  await poll(() => p.evaluate(() => (window as any).__hall.reach() === true), 8000)
  await p.keyboard.press('KeyE'); await sleep(1200)
  for (let i = 0; i < 4; i++) { await click('…'); await sleep(400) }
  ok(await poll(async () => (await S())?.act === 2, 8000), `act 2 after the pass (${(await S())?.act})`)
  // the cut from above: up on the bank over the strip's far side, looking down across it at the hall
  const [hx, hz] = toW(F, 40, LANE_T + 30), [cx, cz] = toW(F, 20, LANE_T)
  await tp(hx, hz, face(cx - hx, cz - hz), -0.75); await sleep(3000); await shot('a-cut-overhead.jpg')
  ok(errs.length === 0, `0 page errors${errs.length ? ': ' + errs.join(' | ') : ''}`)
} catch (e) { ok(false, `threw: ${String(e).slice(0, 300)}`) } finally { await br.close() }
console.log(fails ? `FAIL ${fails}` : 'ALL PASS'); process.exit(fails ? 1 : 0)
