// BETA M397: MAP POLISH A (Alex 12-03, "so it looks and feels nicer"), on the Ather fold map (the ONE map template) at 1280x800.
// A fresh keeper (no owner key) stands 60 m from Gregory's waymark in the Wilds, opens the fold map (M) and asserts:
//   1. the wheel zooms TOWARD the cursor, eased: the content under the cursor stays under it mid-glide and once landed (<= 2 px)
//   2. a careful drag pans by the drag; a flung drag coasts on a little after the release (light inertia)
//   3. a double-click centres that point (zooming in from the whole map)
//   4. a waymark's label is hidden at the whole-map zoom and shows once magnified
//   5. hovering a mark shows its tooltip
//   6. the legend: clicking 'waymark' hides every waymark icon, it is remembered over a reload, clicking again restores
//   7. the minimap: compass rim letters + the nearest waymark's distance
//   8. 0 page errors
// Read-only for the game (a fresh browser context; the filter key it sets is put back).
//   npx tsx scripts/m397-map-polish-check.mts [--url https://ather.games] [--out dir]   (EliteDesk: tools/edesk-check.sh scripts/m397-map-polish-check.mts)
import puppeteer, { type Page } from 'puppeteer-core'
import { mkdirSync } from 'node:fs'
import { wildsAt } from './lib/wilds-tp.mts'
const flag = (n: string, d: string) => { const i = process.argv.indexOf(n); return i > 0 ? process.argv[i + 1] : d }
const URL = flag('--url', 'https://ather.games'), out = flag('--out', '/tmp/m397-map-polish-check')
mkdirSync(out, { recursive: true })
let fails = 0
const ok = (c: boolean, m: string) => { console.log(`${c ? '✓' : '✗'} ${m}`); if (!c) fails++ }
const wait = (ms: number) => new Promise(r => setTimeout(r, ms))
const near = (a: number, b: number, e: number) => Math.abs(a - b) <= e
const BOX = '[data-panel="fold-map"] [data-panzoom]'
type V = { k: number; x: number; y: number }

const br = await puppeteer.launch({ protocolTimeout: 900000, executablePath: process.env.CHROME ?? '/usr/bin/chromium-browser', args: ['--no-sandbox', '--disable-dev-shm-usage', '--use-gl=angle', '--enable-unsafe-swiftshader', '--window-size=1280,800'] })
const errs: string[] = []
try {
  const ctx = await br.createBrowserContext(), p = await ctx.newPage()
  await p.setViewport({ width: 1280, height: 800 })
  p.on('pageerror', e => errs.push(String(e).slice(0, 200)))
  await p.evaluateOnNewDocument('window.__name = (f) => f')
  await p.evaluateOnNewDocument(() => { try { localStorage.setItem('ather:shimmer:birthRune', 'star'); localStorage.setItem('open.chain.v1', JSON.stringify({ v: 1, step: 'dig', past: true, read: true, died: false, pinged: true, nudged: true, hinted: true, flipped: true, page: true, pageRead: true })) } catch { /* sandboxed */ } })

  const load = async () => {
    await p.goto(`${URL}/shimmer/open/ather?spine=0`, { waitUntil: 'load', timeout: 240000 })
    await p.waitForFunction(() => typeof (window as any).__ather?.travel === 'function', { timeout: 240000 })
    await wait(3000)
    await wildsAt(p, -250, 330, { yaw: Math.PI / 4, pin: true })
    await wait(2500)
  }
  const openMap = async () => {
    for (let i = 0; i < 6 && !(await p.$(BOX)); i++) { await p.keyboard.press('KeyM'); await wait(2500) }
    await p.evaluate(() => { for (const a of document.getAnimations()) try { a.finish() } catch { /* infinite */ } })
    await wait(800)
    return !!(await p.$(BOX))
  }
  const view = async (): Promise<V> => { const a = await p.$eval(BOX, el => el.getAttribute('data-view') ?? ''); const [k, x, y] = a.split(',').map(Number); return { k, x, y } }
  const box = async () => p.$eval(BOX, el => { const r = el.getBoundingClientRect(), s = r.width / ((el as HTMLElement).offsetWidth || 1); return { left: r.left + el.clientLeft * s, top: r.top + el.clientTop * s, w: el.clientWidth, h: el.clientHeight, s } })
  const labelOpacity = () => p.evaluate(BOX => { const l = document.querySelector(`${BOX} [data-map-label="waymark"]`); return l ? Number(getComputedStyle(l).opacity) : -1 }, BOX)
  const iconCount = () => p.evaluate(BOX => document.querySelectorAll(`${BOX} [data-map-icon="waymark"]`).length, BOX)
  const reset = async () => { const r = await p.$(`${BOX} [data-map-reset]`); if (r) { await r.click(); await wait(500) } }

  await load()
  ok(await openMap(), 'M opens the fold map with its pan box')
  const b = await box()
  await p.screenshot({ path: `${out}/a-whole-map.png` })
  ok((await view()).k === 1, 'opens on the whole map (k=1)')
  ok(await iconCount() >= 1, `Gregory's waymark is an icon of the family on the map (${await iconCount()})`)
  const l0 = await labelOpacity()
  ok(l0 === 0, `the waymark's label is hidden at the whole-map zoom (opacity ${l0})`)

  // ── 1. wheel zoom toward the cursor, eased ─────────────────────────────────────────────────────────────────────
  const px = b.w * 0.36, py = b.h * 0.42
  await p.mouse.move(b.left + px * b.s, b.top + py * b.s)
  for (let i = 0; i < 4; i++) { await p.mouse.wheel({ deltaY: -120 }); await wait(30) }
  await wait(40)
  const vm = await view()
  ok(vm.k > 1, `the wheel magnifies (mid-glide k=${vm.k.toFixed(3)})`)
  ok(near((px - vm.x) / vm.k, px, 2) && near((py - vm.y) / vm.k, py, 2), `mid-glide the content under the cursor stays under it (${((px - vm.x) / vm.k).toFixed(1)},${((py - vm.y) / vm.k).toFixed(1)} vs ${px.toFixed(1)},${py.toFixed(1)})`)
  for (let i = 0; i < 5; i++) { await p.mouse.wheel({ deltaY: -120 }); await wait(30) }
  await wait(900)
  const v1 = await view(), v1b = (await wait(200), await view())
  ok(v1.k > 2.6 && v1.k === v1b.k, `the glide lands and holds (k=${v1.k.toFixed(3)} then ${v1b.k.toFixed(3)})`)
  ok(near((px - v1.x) / v1.k, px, 2) && near((py - v1.y) / v1.k, py, 2), `landed: the point under the cursor stayed fixed (${((px - v1.x) / v1.k).toFixed(1)},${((py - v1.y) / v1.k).toFixed(1)} vs ${px.toFixed(1)},${py.toFixed(1)})`)
  // ── 4. the label shows once magnified ─────────────────────────────────────────────────────────────────────────
  await reset()
  const g = await p.evaluate(BOX => { const e = document.querySelector(`${BOX} [data-map-icon="waymark"]`)!.getBoundingClientRect(); return { x: e.left + e.width / 2, y: e.top + e.height / 2 } }, BOX)
  await p.mouse.move(g.x, g.y)
  for (let i = 0; i < 9; i++) { await p.mouse.wheel({ deltaY: -120 }); await wait(30) }
  await wait(1000)
  const l1 = await labelOpacity()
  ok(l1 > 0.95, `zoomed in (k=${(await view()).k.toFixed(2)}) the waymark's label shows (opacity ${l1})`)
  // ── 5. tooltip on hover ───────────────────────────────────────────────────────────────────────────────────────
  const g2 = await p.evaluate(BOX => { const e = document.querySelector(`${BOX} [data-map-icon="waymark"]`)!.getBoundingClientRect(); return { x: e.left + e.width / 2, y: e.top + e.height / 2 } }, BOX)
  await p.mouse.move(g2.x + 40, g2.y + 40); await wait(150); await p.mouse.move(g2.x, g2.y); await wait(300)
  const tip = await p.evaluate(BOX => document.querySelector(`${BOX} [data-map-tip]`)?.textContent ?? '', BOX)
  ok(/waymark/i.test(tip), `hovering a mark shows its tooltip ("${tip}")`)
  await p.screenshot({ path: `${out}/b-zoomed-label-tooltip.png` })
  await p.mouse.move(b.left + 5, b.top + 5); await wait(200)
  ok(!(await p.$(`${BOX} [data-map-tip]`)), 'the tooltip goes when the pointer leaves')
  // ── 2. drag pans; a fling coasts ─────────────────────────────────────────────────────────────────────────────
  const cx = b.left + b.w * b.s / 2, cy = b.top + b.h * b.s / 2
  const before = await view()
  const dx = -before.x > 60 ? 40 : -40, dy = -before.y > 60 ? 30 : -30
  await p.mouse.move(cx, cy); await p.mouse.down()
  for (let i = 1; i <= 8; i++) { await p.mouse.move(cx + (dx * b.s * i) / 8, cy + (dy * b.s * i) / 8); await wait(30) }
  await wait(150); await p.mouse.up(); await wait(400)
  const v2 = await view()
  ok(near(v2.x - before.x, dx, 2) && near(v2.y - before.y, dy, 2), `a careful drag pans by the drag (${(v2.x - before.x).toFixed(1)},${(v2.y - before.y).toFixed(1)} vs ${dx},${dy})`)
  const fx = -v2.x > 300 ? 1 : -1
  await p.mouse.move(cx, cy); await p.mouse.down()
  for (let i = 1; i <= 6; i++) { await p.mouse.move(cx + fx * 18 * i, cy); await wait(8) }
  await p.mouse.up()
  const atUp = await view(); await wait(600); const coasted = await view()
  ok(Math.sign(coasted.x - atUp.x) === fx && Math.abs(coasted.x - atUp.x) > 5, `a flung drag coasts on after the release (${(coasted.x - atUp.x).toFixed(1)} px)`)
  // ── 3. double-click centres ──────────────────────────────────────────────────────────────────────────────────
  await reset()
  ok(JSON.stringify(await view()) === '{"k":1,"x":0,"y":0}', 'Reset view brings the whole map back')
  const qx = b.w * 0.42, qy = b.h * 0.6
  await p.mouse.click(b.left + qx * b.s, b.top + qy * b.s, { count: 2 })
  await wait(900)
  const v3 = await view(), ccx = (b.w / 2 - v3.x) / v3.k, ccy = (b.h / 2 - v3.y) / v3.k
  ok(v3.k >= 2 && near(ccx, qx, 3) && near(ccy, qy, 3), `a double-click centres that point (centre shows ${ccx.toFixed(1)},${ccy.toFixed(1)} vs ${qx.toFixed(1)},${qy.toFixed(1)}, k=${v3.k.toFixed(2)})`)
  await reset()
  // ── 6. the legend filters, remembered ────────────────────────────────────────────────────────────────────────
  const legend = '[data-panel="fold-map"] [data-map-legend="waymark"]'
  ok(!!(await p.$(legend)), 'the legend lists the waymark kind')
  await p.click(legend); await wait(400)
  ok(await iconCount() === 0 && (await p.$eval(legend, e => e.getAttribute('data-off'))) === '1', `clicking 'Waymarks' in the legend hides them (${await iconCount()} left)`)
  await p.screenshot({ path: `${out}/c-legend-waymarks-off.png` })
  await load()
  ok(await openMap(), 'the map opens again after a reload')
  ok(await iconCount() === 0 && (await p.$eval(legend, e => e.getAttribute('data-off'))) === '1', `the filter survives the reload (${await iconCount()} waymark icons)`)
  await p.click(legend); await wait(400)
  ok(await iconCount() >= 1 && !(await p.$eval(legend, e => e.getAttribute('data-off'))), `clicking again restores them (${await iconCount()})`)
  // ── 7. the minimap rim + nearest distance ────────────────────────────────────────────────────────────────────
  await p.keyboard.press('Escape'); await wait(1500)
  const mini = await p.$eval('canvas[data-map="mini"]', e => ({ rim: e.getAttribute('data-mini-rim'), near: e.getAttribute('data-mini-near'), r: (() => { const r = e.getBoundingClientRect(); return { x: r.left, y: r.top, w: r.width, h: r.height } })() })).catch(() => null)
  ok(mini?.rim === 'NESW', `the minimap wears its compass rim (${mini?.rim})`)
  const nd = Number(mini?.near)
  ok(!!mini?.near && nd > 30 && nd < 90, `the minimap reads the nearest waymark's distance (${mini?.near} m; Gregory's stands ~58 m off)`)
  if (mini) await p.screenshot({ path: `${out}/d-minimap.png`, clip: { x: mini.r.x - 8, y: mini.r.y - 8, width: mini.r.w + 16, height: mini.r.h + 40 } })
  await p.screenshot({ path: `${out}/e-hud.png` })
  await p.evaluate(() => { for (const k of Object.keys(localStorage)) if (k.includes('open.mapfilter.v1')) localStorage.removeItem(k) })
} catch (e) { ok(false, `check ran (${String(e).slice(0, 300)})`) }
ok(errs.length === 0, `0 page errors (${errs.slice(0, 2).join(' | ')})`)
await br.close()
console.log(fails ? `FAIL ${fails}` : 'ALL PASS')
process.exit(fails ? 1 : 0)
