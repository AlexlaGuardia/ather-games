// BETA M301 s1 (assets, 2026-11-29): THE SCULPT BENCH in the keeper body bench (/shimmer/dev/keeper-body -> "Sculpt the torso").
// OWNER, phone 390x844. Real mouse on the canvas. Proves: the bench opens the sculpt view; PULL at a point moves the surface out ALONG
// THE NORMAL THERE (mean displacement . normal); PUSH dents it; X-MIRROR moves the twin; SMOOTH lowers roughness; FLATTEN levels to the
// clicked plane; UNDO restores exactly; one drag = one undo step; drag off the piece orbits (mesh untouched) + Reset view; SAVE ->
// GET + the file on disk (this box = prod's cwd) -> reload restores the shape; Reset to pill + save; non-owner GET/POST 403; 0 errors.
// It restores the torso that was saved before it ran (Alex's sculpt is never lost). Every other non-GET request is stubbed.
// M301 s2: the bench runs in ?sculptcheck=1, so every save goes to the zz-check-torso key and his own 'torso' is NEVER written;
// the check snapshots his torso before and asserts it byte-identical after.
//   OWNER_KEY=... npx tsx scripts/m301-sculpt-check.mts [--url https://ather.games] [--file src/app/shimmer/open/shared/sculpts.json] [--shots dir]
import puppeteer, { type Page } from 'puppeteer-core'
import { mkdirSync, readFileSync } from 'fs'
import { dismissStartCard } from './lib/start-card.mts'
const flag = (n: string, d: string) => { const i = process.argv.indexOf(n); return i > 0 ? process.argv[i + 1] : d }
const url = flag('--url', 'https://ather.games'), shots = flag('--shots', ''), FILE = flag('--file', ''), KEY = process.env.OWNER_KEY
if (shots) mkdirSync(shots, { recursive: true })
if (!KEY) { console.error('no OWNER_KEY'); process.exit(2) }
const sleep = (ms: number) => new Promise(r => setTimeout(r, ms)); let fails = 0
const ok = (c: boolean, m: string) => { console.log(`${c ? 'PASS' : 'FAIL'} ${m}`); if (!c) fails++ }
const errs: string[] = []
const API = `${url}/shimmer/save-sculpt`
type V3 = [number, number, number]

{
  const g = await fetch(API, { redirect: 'manual' }), p = await fetch(API, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ piece: 'zz-check-torso', remove: true }), redirect: 'manual' })
  ok(g.status === 403 && p.status === 403, `non-owner refused: GET ${g.status}, POST ${p.status}`)
  const bad = await fetch(API, { method: 'POST', headers: { 'content-type': 'application/json', cookie: 'ather_owner=wrong' }, body: '{"piece":"zz-check-torso","remove":true}', redirect: 'manual' })
  ok(bad.status === 403, `a wrong owner cookie refused: ${bad.status}`)
}

const br = await puppeteer.launch({ protocolTimeout: 600000, executablePath: process.env.CHROME ?? '/usr/bin/chromium-browser', args: ['--no-sandbox', '--disable-dev-shm-usage', '--mute-audio', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] })
let original: unknown = undefined
let p: Page | null = null
try {
p = await (await br.createBrowserContext()).newPage(); await p.setViewport({ width: 1280, height: 800 })
const P = p
P.on('pageerror', e => errs.push(String(e).slice(0, 300)))
await P.evaluateOnNewDocument('window.__name = (f) => f')
await P.goto(`${url}/owner?key=${encodeURIComponent(KEY)}`, { waitUntil: 'domcontentloaded', timeout: 60000 }).catch(() => {})
await sleep(1500)
await P.evaluateOnNewDocument(() => { const f = window.fetch.bind(window)
  window.fetch = (u, i) => ((i?.method ?? 'GET').toUpperCase() !== 'GET' && !String(u).includes('/shimmer/save-sculpt')) ? Promise.resolve(new Response('{}', { status: 200 })) : f(u, i)
  navigator.sendBeacon = () => true })

type S = { count: number; pos: () => number[]; base: () => number[]; mirrorOf: (i: number) => number; nbrs: (i: number) => number[]; state: () => { brush: string; radius: number; strength: number; mirror: boolean; depth: number; loaded: boolean; dirty: boolean }; cam: () => number[] }
const getFile = () => P.evaluate(async () => (await (await fetch('/shimmer/save-sculpt', { cache: 'no-store' })).json()))
const pos = () => P.evaluate(() => (window as unknown as { __sculpt: S }).__sculpt.pos())
const st = () => P.evaluate(() => (window as unknown as { __sculpt: S }).__sculpt.state())
const cam = () => P.evaluate(() => (window as unknown as { __sculpt: S }).__sculpt.cam())
const hitAt = (x: number, y: number) => P.evaluate((x: number, y: number) => (window as unknown as { __sculptHit: (x: number, y: number) => { p: V3; n: V3 } | null }).__sculptHit(x, y), x, y)
const screenOf = (v: V3) => P.evaluate((v: V3) => (window as unknown as { __sculptScreen: (p: V3) => [number, number] }).__sculptScreen(v), v)
const setInput = (sel: string, v: string) => P.evaluate((sel: string, v: string) => {
  const el = document.querySelector(sel) as HTMLInputElement | null; if (!el) return false
  Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!.call(el, v); el.dispatchEvent(new Event('input', { bubbles: true })); return true
}, sel, v)
const tap = async (sel: string) => { await P.click(sel).catch(e => ok(false, `tap ${sel}: ${e}`)); await sleep(250) }
const click = async (x: number, y: number) => { await P.mouse.move(x, y); await P.mouse.down(); await sleep(60); await P.mouse.up(); await sleep(250) }
const shot = async (n: string) => { if (shots) { await sleep(500); await P.screenshot({ path: `${shots}/${n}.png` }) } }
async function openSculpt() {
  await P.goto(`${url}/shimmer/dev/keeper-body?sculptcheck=1`, { waitUntil: 'domcontentloaded', timeout: 90000 })
  await P.waitForSelector('[data-act="sculpt"]', { timeout: 60000 })
  await dismissStartCard(P).catch(() => {})
  await tap('[data-act="sculpt"]')
  await P.waitForFunction(() => (window as unknown as { __sculpt?: S }).__sculpt?.state().loaded && (window as unknown as { __sculptHit?: unknown }).__sculptHit, { timeout: 60000 })
  await sleep(1200)
}
const sub = (a: number[], b: number[], i: number): V3 => [a[i * 3] - b[i * 3], a[i * 3 + 1] - b[i * 3 + 1], a[i * 3 + 2] - b[i * 3 + 2]]
const dot = (a: V3, b: V3) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2]
const len = (a: V3) => Math.hypot(...a)
const near = (arr: number[], p: V3, r: number) => { const o: number[] = []; for (let i = 0; i * 3 < arr.length; i++) if (Math.hypot(arr[i * 3] - p[0], arr[i * 3 + 1] - p[1], arr[i * 3 + 2] - p[2]) < r) o.push(i); return o }
/** the mean displacement of a vertex set between two snapshots */
const meanD = (a: number[], b: number[], ids: number[]): V3 => { const s: V3 = [0, 0, 0]; for (const i of ids) { const d = sub(a, b, i); s[0] += d[0]; s[1] += d[1]; s[2] += d[2] } return [s[0] / ids.length, s[1] / ids.length, s[2] / ids.length] }
const maxDiff = (a: number[], b: number[]) => { let m = 0; for (let i = 0; i < a.length; i++) m = Math.max(m, Math.abs(a[i] - b[i])); return m }

await openSculpt()
const alexTorso = JSON.stringify((await getFile()).sculpts?.torso ?? null)
original = (await getFile()).sculpts?.['zz-check-torso'] ?? null
console.log(`saved torso before the run: ${original ? (original as { offsets: unknown[] }).offsets.length + ' offsets' : 'none'}`)
ok(!!(await P.$('[data-sculpt-bench]')), 'the bench opens the sculpt view')
const s0 = await st()
ok(s0.brush === 'pull' && s0.mirror === true, `defaults: pull, X mirror on (${s0.brush}, ${s0.mirror})`)
const count = await P.evaluate(() => (window as unknown as { __sculpt: S }).__sculpt.count)
ok(count === 6626, `the pill has 6626 vertices (${count})`)
if (original) { await tap('[data-sculpt="reset-pill"]') }
const base = await P.evaluate(() => (window as unknown as { __sculpt: S }).__sculpt.base())
ok(maxDiff(await pos(), base) === 0, 'starts from the pill')
await shot('a-pill')

// PULL at a point right of centre on the front, 45 degrees round
const A: V3 = [0.5 * Math.SQRT1_2, 0.1, 0.5 * Math.SQRT1_2]
const [ax, ay] = await screenOf(A)
const hA = await hitAt(ax, ay)
ok(!!hA && len([hA.p[0] - A[0], hA.p[1] - A[1], hA.p[2] - A[2]]) < 0.03, `the click lands on the piece at A (${hA?.p.map(v => v.toFixed(3))})`)
await setInput('[data-sculpt-strength]', '1'); await setInput('[data-sculpt-radius]', '0.15'); await sleep(200)
const before = await pos()
for (let k = 0; k < 3; k++) await click(ax, ay)
const afterPull = await pos()
{
  const ids = near(before, hA!.p, 0.08), d = meanD(afterPull, before, ids)
  const c = dot(d, hA!.n) / len(d)
  ok(len(d) > 0.005 && c > 0.95, `PULL: the surface moves out along the clicked normal (|d| ${len(d).toFixed(4)} m, cos ${c.toFixed(4)}, n ${hA!.n.map(v => v.toFixed(2))})`)
  ok(Math.abs(d[1]) < 0.3 * len(d), `PULL: not world-up (dy ${d[1].toFixed(4)})`)
  const mp: V3 = [-hA!.p[0], hA!.p[1], hA!.p[2]], mn: V3 = [-hA!.n[0], hA!.n[1], hA!.n[2]]
  const mids = near(before, mp, 0.08), md = meanD(afterPull, before, mids)
  ok(len(md) > 0.005 && dot(md, mn) / len(md) > 0.95 && Math.abs(len(md) - len(d)) < 0.1 * len(d), `MIRROR: the opposite side moves the same, mirrored (|d| ${len(md).toFixed(4)}, cos ${(dot(md, mn) / len(md)).toFixed(4)})`)
  const back = near(before, [0, 0, -0.5], 0.15)
  ok(len(meanD(afterPull, before, back)) === 0, 'PULL: the back is untouched')
  ok((await st()).depth === 3, `three clicks = three undo steps (${(await st()).depth})`)
}
await shot('b-pulled')

// UNDO x3 restores the pill exactly; REDO brings one back
for (let k = 0; k < 3; k++) await tap('[data-sculpt="undo"]')
ok(maxDiff(await pos(), before) === 0, 'UNDO: three undos restore the pill exactly')
await tap('[data-sculpt="redo"]'); ok(maxDiff(await pos(), before) > 0.001, 'REDO: brings a step back')
await tap('[data-sculpt="undo"]')

// PUSH dents
await tap('[data-sculpt-brush="push"]')
for (let k = 0; k < 3; k++) await click(ax, ay)
{
  const after = await pos(), ids = near(before, hA!.p, 0.08), d = meanD(after, before, ids)
  ok(len(d) > 0.005 && dot(d, hA!.n) / len(d) < -0.95, `PUSH: dents in along the normal (|d| ${len(d).toFixed(4)}, cos ${(dot(d, hA!.n) / len(d)).toFixed(4)})`)
}
await shot('c-pushed')
for (let k = 0; k < 3; k++) await tap('[data-sculpt="undo"]')

// SMOOTH: rough it with small pulls, then smooth -> roughness down
// roughness of the SCULPT (offsets from the pill), so the pill's own curve does not count: mean |d_i - mean(d_neighbours)|
const rough = async (ids: number[]) => P.evaluate((ids: number[]) => {
  const s = (window as unknown as { __sculpt: S }).__sculpt, a = s.pos(), b = s.base(), d = a.map((v, i) => v - b[i]); let sum = 0
  for (const i of ids) { const n = s.nbrs(i); let x = 0, y = 0, z = 0; for (const q of n) { x += d[q * 3]; y += d[q * 3 + 1]; z += d[q * 3 + 2] } sum += Math.hypot(x / n.length - d[i * 3], y / n.length - d[i * 3 + 1], z / n.length - d[i * 3 + 2]) }
  return sum / ids.length
}, ids)
await tap('[data-sculpt-brush="pull"]'); await setInput('[data-sculpt-radius]', '0.05'); await sleep(200)
const B: V3 = [0.5 * Math.sin(0.5), -0.15, 0.5 * Math.cos(0.5)]
const [bx, by] = await screenOf(B)
for (const [dx, dy] of [[0, 0], [9, 4], [-7, 8], [4, -9], [-9, -3]]) await click(bx + dx, by + dy)
const zone = near(before, B, 0.12)
const r0 = await rough(zone)
await tap('[data-sculpt-brush="smooth"]'); await setInput('[data-sculpt-radius]', '0.2'); await sleep(200)
const preSmooth = await pos()
for (let k = 0; k < 3; k++) await click(bx, by)
const r1 = await rough(zone)
ok(r1 < r0 * 0.8, `SMOOTH: roughness down (${r0.toFixed(5)} -> ${r1.toFixed(5)})`)
ok(len(meanD(await pos(), preSmooth, near(before, [0, 0, -0.5], 0.15))) === 0, 'SMOOTH: the back is untouched')
await shot('d-smoothed')

// FLATTEN: pull a bump, flatten on it -> distance to the clicked plane spreads less
await tap('[data-sculpt-brush="pull"]'); await setInput('[data-sculpt-radius]', '0.12'); await sleep(200)
const C: V3 = [0.5 * Math.sin(0.6), 0.32, 0.5 * Math.cos(0.6)]
const [cx, cy] = await screenOf(C)
for (let k = 0; k < 4; k++) await click(cx, cy)
await tap('[data-sculpt-brush="flatten"]'); await setInput('[data-sculpt-radius]', '0.2'); await sleep(200)
const hC = await hitAt(cx, cy)
const preFlat = await pos(), fz = near(preFlat, hC!.p, 0.1)
const spread = (a: number[]) => Math.sqrt(fz.reduce((s, i) => { const h = dot([a[i * 3] - hC!.p[0], a[i * 3 + 1] - hC!.p[1], a[i * 3 + 2] - hC!.p[2]], hC!.n); return s + h * h }, 0) / fz.length)
const f0 = spread(preFlat)
await click(cx, cy)
const f1 = spread(await pos())
ok(f1 < f0 * 0.75, `FLATTEN: levels to the clicked surface (rms height off the plane ${f0.toFixed(5)} -> ${f1.toFixed(5)})`)
await shot('e-flattened')

// one DRAG = one undo step
const d0 = (await st()).depth
await tap('[data-sculpt-brush="pull"]'); await setInput('[data-sculpt-radius]', '0.1'); await sleep(200)
const preDrag = await pos()
const D0: V3 = [0.5 * Math.sin(-0.7), -0.3, 0.5 * Math.cos(-0.7)], D1: V3 = [0.5 * Math.sin(-0.2), 0.25, 0.5 * Math.cos(-0.2)]
const [s1x, s1y] = await screenOf(D0), [s2x, s2y] = await screenOf(D1)
await P.mouse.move(s1x, s1y); await P.mouse.down()
for (let k = 1; k <= 14; k++) { await P.mouse.move(s1x + (s2x - s1x) * k / 14, s1y + (s2y - s1y) * k / 14); await sleep(40) }
await P.mouse.up(); await sleep(300)
const postDrag = await pos()
let moved = 0; for (let i = 0; i < count; i++) if (len(sub(postDrag, preDrag, i)) > 1e-5) moved++
ok((await st()).depth === d0 + 1 && moved > 150, `a drag stroke = ONE undo step, ${moved} vertices moved (depth ${d0} -> ${(await st()).depth})`)
await shot('f-stroke')

// ORBIT: a drag off the piece turns the camera, the piece is untouched; Reset view brings it home
const box = (await (await P.$('[data-sculpt-canvas]'))!.boundingBox())!
const c0 = await cam(), p0 = await pos()
await P.mouse.move(box.x + 14, box.y + box.height - 40); await P.mouse.down()
for (let k = 1; k <= 8; k++) { await P.mouse.move(box.x + 14 + k * 10, box.y + box.height - 40); await sleep(30) }
await P.mouse.up(); await sleep(400)
const c1 = await cam()
ok(Math.hypot(c1[0] - c0[0], c1[2] - c0[2]) > 0.2 && maxDiff(await pos(), p0) === 0, `a drag off the piece orbits (cam x ${c0[0].toFixed(2)} -> ${c1[0].toFixed(2)}), the piece is untouched`)
await P.mouse.move(box.x + box.width / 2, box.y + box.height / 2); await P.mouse.wheel({ deltaY: -400 }); await sleep(400)
const c2 = await cam()
ok(Math.hypot(c2[0] - c2[3], c2[1] - c2[4], c2[2] - c2[5]) < Math.hypot(c1[0] - c1[3], c1[1] - c1[4], c1[2] - c1[5]) - 0.1, 'the wheel zooms in')
await tap('[data-sculpt="reset-view"]'); await sleep(300)
const c3 = await cam()
ok(Math.abs(c3[0]) < 1e-3 && Math.abs(c3[1] - 0.35) < 1e-3 && Math.abs(c3[2] - 3.3) < 1e-3, `Reset view: home (${c3.slice(0, 3).map(v => v.toFixed(2))})`)

// SAVE -> GET + file -> reload restores
const sculpted = await pos()
await tap('[data-sculpt="save"]'); await sleep(1500)
const status = await P.$eval('[data-sculpt-status]', e => e.textContent ?? '')
ok(/saved the torso/.test(status), `Save: "${status}"`)
const got = await getFile()
const nOff = got.sculpts?.['zz-check-torso']?.offsets?.length ?? 0
ok(nOff > 100 && got.sculpts['zz-check-torso'].base === got.base, `GET: the torso saved as ${nOff} offsets on ${got.base}`)
if (FILE) {
  const disk = JSON.parse(readFileSync(FILE, 'utf-8'))
  ok(disk['zz-check-torso']?.offsets?.length === nOff, `the repo file holds the same ${disk['zz-check-torso']?.offsets?.length} offsets (${FILE})`)
}
await openSculpt()
const reloaded = await pos()
ok(maxDiff(reloaded, sculpted) < 1.2e-4, `reload restores the sculpt (max diff ${maxDiff(reloaded, sculpted).toExponential(1)})`)
await shot('g-reloaded')

// Reset to pill + save -> the piece leaves the file
await tap('[data-sculpt="reset-pill"]')
ok(maxDiff(await pos(), base) === 0, 'Reset to pill: the plain pill')
await tap('[data-sculpt="save"]'); await sleep(1200)
ok(!(await getFile()).sculpts?.['zz-check-torso'], 'Save after reset: no check torso in the file')
ok(JSON.stringify((await getFile()).sculpts?.torso ?? null) === alexTorso, `Alex's own torso untouched through the run (${alexTorso.length} chars)`)
} finally {
  // put back what was there
  try {
    if (p && original) {
      const r = await p.evaluate(async (o: unknown) => (await fetch('/shimmer/save-sculpt', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ piece: 'zz-check-torso', ...(o as object) }) })).status, original)
      console.log(`restored the saved torso: HTTP ${r}`)
    }
  } catch (e) { console.log(`RESTORE FAILED ${e}`); fails++ }
  ok(errs.length === 0, `0 page errors${errs.length ? ': ' + errs.slice(0, 3).join(' | ') : ''}`)
  await br.close()
}
console.log(fails ? `${fails} FAIL` : 'ALL PASS')
process.exit(fails ? 1 : 0)
