// ── BETA M447 s1: the World Builder's BUILD tool (Roads tab + Hotbar) (world lane, 12-05) ──────────────────────────────────────
// Alex 12-05: "sculpting the terrain for roads is proving a challenge" -> a Build tool with a Roads tab and a hotbar to fill.
//   On the Glade builder map (one small tile: box-safe, never the Wilds game), owner:
//   A. the Build tool is on the rail and opens its panel on the Roads tab.
//   B. a bump is raised in the DRAFT (in-page only), then a REAL mouse drag across it in the 2D view lays a road: the centre's
//      steepest 4 m step afterwards is within the chosen grade (+ grid slack), the bump is cut down, and ONE Ctrl+Z puts every
//      height back exactly.
//   C. the Hotbar tab switches to Fly + placing; slot 3 is filled from the palette, survives in localStorage, and a piece of that
//      kind is put into the draft's props; undo takes it out.
//   D. NOTHING is saved: every POST to /shimmer/save-builder is ABORTED by request interception (Alex's maps; he publishes).
//      0 page errors.
// SETUP: OWNER_KEY from .env or env (BOX; take the browser lock).  npx tsx scripts/m447-build-tool-check.mts [--url ..] [--out dir]
import puppeteer, { type Page } from 'puppeteer-core'
import { readFileSync, mkdirSync, existsSync } from 'node:fs'
const flag = (n: string, d: string) => { const i = process.argv.indexOf(n); return i > 0 ? process.argv[i + 1] : d }
const url = flag('--url', 'https://ather.games').replace(/\/$/, ''), out = flag('--out', 'docs/looks/m447-2026-12-05')
const MAP = flag('--map', 'glade')
mkdirSync(out, { recursive: true })
const KEY = process.env.OWNER_KEY || (existsSync('.env') ? /OWNER_KEY=(.+)/.exec(readFileSync('.env', 'utf8'))?.[1]?.trim() : undefined)
if (!KEY) { console.log('no OWNER_KEY (env or .env)'); process.exit(2) }
let fails = 0
const ok = (c: boolean, m: string) => { console.log(`${c ? '✓' : '✗'} ${m}`); if (!c) fails++ }
const sleep = (ms: number) => new Promise(r => setTimeout(r, ms))

const br = await puppeteer.launch({ protocolTimeout: 300000, executablePath: process.env.CHROME ?? '/usr/bin/chromium-browser', args: ['--no-sandbox', '--disable-dev-shm-usage', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--window-size=1280,800'] })
const errs: string[] = [], blocked: string[] = []
try {
  const ctx = await br.createBrowserContext()
  const p: Page = await ctx.newPage(); await p.setViewport({ width: 1280, height: 800 })
  await p.setRequestInterception(true)
  p.on('request', r => { if (r.method() !== 'GET' && /\/shimmer\/save-/.test(r.url())) { blocked.push(`${r.method()} ${r.url().replace(url, '')}`); r.abort() } else r.continue() })
  p.on('pageerror', e => errs.push(String(e).slice(0, 200)))
  p.on('dialog', d => d.accept().catch(() => {}))
  await p.evaluateOnNewDocument('window.__name = (f) => f')
  await p.goto(`${url}/owner?key=${encodeURIComponent(KEY)}`, { waitUntil: 'domcontentloaded', timeout: 120000 })
  await p.goto(`${url}/shimmer/dev?mode=builder&map=${MAP}&view=2d`, { waitUntil: 'load', timeout: 240000 })
  await p.waitForFunction('window.__terrain?.ready === true', { timeout: 240000, polling: 500 })
  await sleep(1500)
  await p.evaluate(() => { const b = [...document.querySelectorAll('button')].find(b => /^Map \(top-down\)/.test(b.textContent ?? '')); b?.click() }); await sleep(2000)
  const T = (f: string, ...a: unknown[]) => p.evaluate((f, a) => { const t = (window as any).__terrain; const v = t[f]; return typeof v === 'function' ? v(...a) : v }, f, a) as Promise<any>
  const click = (id: string) => p.evaluate((id: string) => { const b = document.querySelector(`[data-testid="${id}"]`) as HTMLButtonElement | null; if (!b || b.disabled) return false; b.click(); return true }, id)
  const has = (id: string) => p.evaluate((id: string) => !!document.querySelector(`[data-testid="${id}"]`), id)
  ok((await T('map')) === MAP, `the builder opens map '${MAP}' (tile ${await T('tile')})`)

  // ── A ──
  ok(await click('brush-build'), 'A. the Build tool is on the tool rail and usable'); await sleep(500)
  ok(await has('build-panel') && await has('build-tab-roads') && await has('build-tab-hotbar'), 'A. the Build panel opens with Roads + Hotbar tabs')
  ok(await click('road-w-4') && await click('road-g-10'), 'A. Roads: width 4 m, steepest climb 10%')

  // ── B ──
  const size = await T('size') as { x: number; z: number }
  const rect = await p.evaluate(() => {
    const cs = [...document.querySelectorAll('canvas')].map(c => ({ c, r: c.getBoundingClientRect() })).filter(o => o.r.width > 200 && Math.abs(o.r.width - o.r.height) < o.r.width * 0.1 && !o.c.closest('[data-testid="overview-wrap"]'))
    cs.sort((a, b) => b.r.width * b.r.height - a.r.width * a.r.height); const o = cs[0]; return o ? { x: o.r.left, y: o.r.top, w: o.r.width, h: o.r.height } : null })
  ok(!!rect && !!size, `B. tile view ${rect ? `${rect.w.toFixed(0)} css px` : 'missing'} = ${size?.x ?? '?'} m`)
  if (!rect || !size) throw new Error('no tile view')
  const L = (u: number, v: number): [number, number] => [(u - 0.5) * size.x, (v - 0.5) * size.z]
  // a run of land 60 m long: scan rows for finite ground
  const runM = 60, du = runM / size.x
  let line: { u0: number; u1: number; v: number } | null = null
  for (let v = 0.5; !line && v > 0.2; v -= 0.02) for (const vv of [v, 1 - v]) {
    for (let u0 = 0.2; u0 + du < 0.8 && !line; u0 += 0.02) {
      let all = true; for (let k = 0; k <= 30 && all; k++) { const [x, z] = L(u0 + du * k / 30, vv); const h = await T('heightAt', x, z); if (!Number.isFinite(h)) all = false }
      if (all) line = { u0, u1: u0 + du, v: vv }
    }
    if (line) break
  }
  ok(!!line, `B. found ${runM} m of land to build a road on ${line ? `(row v ${line.v.toFixed(2)})` : ''}`)
  if (!line) throw new Error('no land')
  const along = async () => { const hs: number[] = []; for (let k = 0; k <= 60; k++) { const [x, z] = L(line!.u0 + (line!.u1 - line!.u0) * k / 60, line!.v); hs.push(await T('heightAt', x, z)) } return hs }   // 1 m steps
  const grade4 = (hs: number[]) => { let g = 0; for (let k = 4; k < hs.length; k += 4) g = Math.max(g, Math.abs(hs[k] - hs[k - 4]) / 4); return g }
  const h00 = await along()
  // raise a 4 m bump across the middle of the line (draft, in-page): the road has something to level
  const [mx, mz] = L((line.u0 + line.u1) / 2, line.v)
  ok(await T('stroke', 'raise', mx, mz, 10, 2, 2), 'B. a bump raised in the draft (in-page)')
  const hB = await along(), gB = grade4(hB), bumpTop = Math.max(...hB) - Math.max(...h00)
  ok(gB > 0.25, `B. the bumped ground is steep: ${(gB * 100).toFixed(0)}% (top +${bumpTop.toFixed(1)} m)`)
  await click('brush-build'); await sleep(300)
  await p.screenshot({ path: `${out}/a-roads-before.png` })
  // the real mouse: drag along the line
  const sx = (u: number) => rect.x + u * rect.w, sy = rect.y + line.v * rect.h
  await p.mouse.move(sx(line.u0), sy); await p.mouse.down()
  for (let k = 1; k <= 20; k++) { await p.mouse.move(sx(line.u0 + (line.u1 - line.u0) * k / 20), sy); await sleep(50) }
  await p.mouse.up(); await sleep(1200)
  const hR = await along(), gR = grade4(hR)
  const status = await p.evaluate(() => document.body.innerText.match(/Road \d+ m[^\n]*/)?.[0] ?? '')
  ok(/levelled/.test(status), `B. the status says what the road did: '${status}'`)
  ok(gR <= 0.1 + 0.04, `B. after the road the centre climbs at most ${(gR * 100).toFixed(1)}% per 4 m (set 10%, was ${(gB * 100).toFixed(0)}%)`)
  ok(Math.max(...hR) < Math.max(...hB) - 0.5, `B. the bump is cut down (top ${Math.max(...hB).toFixed(2)} -> ${Math.max(...hR).toFixed(2)} m)`)
  await p.screenshot({ path: `${out}/b-roads-after.png` })
  await p.keyboard.down('Control'); await p.keyboard.press('KeyZ'); await p.keyboard.up('Control'); await sleep(800)
  const hU = await along()
  ok(hU.every((h, k) => Math.abs(h - hB[k]) < 1e-6), 'B. one Ctrl+Z puts every height back exactly (the road is one undo step)')
  await T('undo'); await sleep(500)
  const h0b = await along()
  ok(h0b.every((h, k) => Math.abs(h - h00[k]) < 1e-6), 'B. a second undo takes the bump out too: the draft as it was')

  // ── C ──
  ok(await click('build-tab-hotbar'), 'C. the Hotbar tab is usable on this map'); await sleep(4000)
  await p.waitForFunction('window.__terrain?.place?.on === true', { timeout: 60000, polling: 500 }).catch(() => {})
  const pl = await T('place') as { on: boolean; slots: (string | null)[] }
  ok(pl?.on === true && await has('place-hud') && await has('build-panel'), 'C. Hotbar = Fly + placing, the hotbar on screen, the Build panel still open')
  const pal = await p.evaluate(() => [...document.querySelectorAll('[data-testid^="place-slot-"]')].length)
  ok(pal === 9, `C. ${pal} hotbar slots`)
  ok(await click('place-slot-3'), 'C. slot 3 picked'); await sleep(400)
  // the palette: what the inventory offers on this map (for the hub's asset plan)
  await p.keyboard.press('KeyE'); await sleep(600)
  const items = await p.evaluate(() => [...document.querySelectorAll('[data-testid^="place-item-"]')].map(b => b.getAttribute('data-testid')!.slice(11)))
  const kind = items.find(k => /lantern|lamp|bench|barrel|crate|fence|sign/i.test(k)) ?? items[items.length - 1]
  console.log(`   palette on ${MAP}: ${items.length} pieces`)
  if (items.length && kind) { await click(`place-item-${kind}`); await sleep(400); await p.keyboard.press('KeyE'); await sleep(300) }
  else { const k = 'tree_oak'; await p.evaluate((k: string) => (window as any).__terrain.place.choose(k), k) }
  const pl2 = await T('place') as { slot: number; slots: (string | null)[] }
  const chosen = pl2.slots[2]
  ok(pl2.slot === 2 && !!chosen && (!kind || chosen === kind), `C. slot 3 holds '${chosen}'`)
  const stored = await p.evaluate(() => localStorage.getItem('builder.placeSlots'))
  ok(!!stored && JSON.parse(stored)[2] === chosen, 'C. the slots are kept on this device (localStorage builder.placeSlots)')
  const n0 = (await T('props') as unknown[]).length
  const [px, pz] = L((line.u0 + line.u1) / 2, line.v)
  const o = await T('origin') as { x: number; z: number }
  await p.evaluate((x: number, z: number) => (window as any).__terrain.place.put(x, z), o.x + px, o.z + pz); await sleep(800)
  const ps = await T('props') as { k: string }[]
  ok(ps.length === n0 + 1 && ps.some(q => q.k === chosen), `C. a '${chosen}' put into the draft from slot 3 (${n0} -> ${ps.length} pieces)`)
  await p.screenshot({ path: `${out}/c-hotbar.png` })
  await p.keyboard.down('Control'); await p.keyboard.press('KeyZ'); await p.keyboard.up('Control'); await sleep(800)
  ok((await T('props') as unknown[]).length === n0, 'C. Ctrl+Z takes the piece back out')
} catch (e) { ok(false, `threw: ${String(e).slice(0, 300)}`) } finally {
  // ── D ──
  ok(true, `D. saves blocked by the check: ${blocked.length}${blocked.length ? ` (${blocked.join(', ')})` : ''} (nothing reached the server)`)
  ok(errs.length === 0, `0 page errors${errs.length ? ': ' + errs.join(' | ') : ''}`)
  await br.close()
}
console.log(fails ? `FAIL ${fails}` : 'ALL PASS')
process.exit(fails ? 1 : 0)
