// ── THE v2 ATHER MAP, PLAYED (BETA M396 s1, world / Jin, 12-03; ?wilds2=1) ─────────────────────────────────────────────────────
// PROD, 1280x800 DESKTOP, a fresh keeper (no account, saves stubbed). Run on the EliteDesk (it renders the Wilds).
// PASS = w1 ?wilds2=1: Greg's waymark lands in the Wilds on FLAT ground (5 m), the tiles come from /open/wilds2 (none from v1);
//   w2 300 m each way (N / E / S / W) from Greg's stone, walked as 6 real 50 m legs (W key): none stopped (no fence, no block), the
//   keeper stays on the plane, and the ground read every 4 m is the plane (no hole); w3 the coast: the prod v2 tiles drawn from above are the Texas outline (map shot) + an in-game overhead;
//   w4 respawn rule: a waymark on a v1 tile the v2 map lacks lands at Greg's stone; w5 WITHOUT the flag: v1 tiles only, the v1
//   index + edit layer digests unchanged, Greg's ground the v1 land (not the plane); w6 0 page errors.
//   npx tsx scripts/m396-wilds2-check.mts [--url https://ather.games] [--out docs/looks/m396-s1-2026-12-03]
import puppeteer, { type Page } from 'puppeteer-core'
import { mkdirSync } from 'node:fs'
import { createHash } from 'node:crypto'
import { writeFileSync } from 'node:fs'   // the map shot is drawn from the prod tiles
import { dismissStartCard } from './lib/start-card.mts'
const flag = (n: string, d: string) => { const i = process.argv.indexOf(n); return i > 0 ? process.argv[i + 1] : d }
const url = flag('--url', 'https://ather.games'), out = flag('--out', 'docs/looks/m396-s1-2026-12-03')
mkdirSync(out, { recursive: true })
const sleep = (ms: number) => new Promise(r => setTimeout(r, ms))
let fails = 0
const ok = (c: unknown, m: string) => { console.log(`${c ? '✓' : '✗'} ${m}`); if (!c) fails++ }
const errs: string[] = []
const GREG = { x: -300, z: 300 }, LAND_Y = 5
const V1_TILES_SHA = 'a3d2625f4a42ec290e049f164ad01b2098e2157e206b30167d7b1566f9e78336'   // public/open/wilds/tiles.json (wilds2-land.test.ts pins it too)
const sha = (b: ArrayBuffer | Buffer) => createHash('sha256').update(Buffer.from(b as ArrayBuffer)).digest('hex')
const br = await puppeteer.launch({ protocolTimeout: 300000, executablePath: process.env.CHROME ?? '/usr/bin/chromium-browser', args: ['--no-sandbox', '--disable-dev-shm-usage', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] })
const TUT = { v: 1, live: false, greg: { welcome: true, moglins: true, spirits: true, wilds: true }, heard: ['otto', 'tess', 'bonn', 'fennel'], gifts: ['grimoire', 'spike', 'pruner', 'seeds', 'bait', 'rinquest'], owned: true }

async function keeper(q: string): Promise<Page> {
  const p: Page = await (await br.createBrowserContext()).newPage()
  await p.setViewport({ width: 1280, height: 800 })
  p.on('pageerror', e => errs.push(`${q}: ${String(e).slice(0, 200)}`))
  await p.evaluateOnNewDocument('window.__name = (f) => f')
  await p.evaluateOnNewDocument((s: string) => {
    if (location.protocol !== 'https:') return
    { const f = window.fetch.bind(window); window.fetch = (u, i) => ((i?.method ?? 'GET').toUpperCase() !== 'GET' && /save|garden|owner/.test(String(u))) ? Promise.resolve(new Response('{}', { status: 200 })) : f(u, i) }
    if (sessionStorage.getItem('m396')) return; sessionStorage.setItem('m396', '1')
    localStorage.setItem('ather:shimmer:birthRune', 'star')
    localStorage.setItem('open.tutorial.v1', s)
    localStorage.setItem('open.rinquest.v1', JSON.stringify({ v: 1, state: 'done', step: 0 }))
  }, JSON.stringify(TUT))
  await p.goto(`${url}/shimmer/open/ather?hour=14&waymark=greg${q}`, { waitUntil: 'load', timeout: 240000 })
  await p.waitForFunction(() => (window as any).__ather?.zone?.() === 'wilds', { timeout: 240000, polling: 1000 })
  await p.waitForFunction(() => typeof (window as any).__ather?.tp === 'function' && typeof (window as any).__ather?.ground === 'function', { timeout: 60000, polling: 500 })
  await sleep(4000); await dismissStartCard(p).catch(() => false)
  for (let i = 0; i < 4 && await p.evaluate(() => /Resume[\s\S]{0,40}Tooltips/.test(document.body.innerText)); i++) { await p.keyboard.press('Escape'); await sleep(600) }
  return p
}
const st = (p: Page) => p.evaluate(() => { const a = (window as any).__ather.state(); return { x: a.px as number, y: a.py as number, z: a.pz as number } })
const tiles = (p: Page) => p.evaluate(() => performance.getEntriesByType('resource').map(e => new URL(e.name).pathname).filter(n => /^\/open\/wilds2?\/[^/]+\.bin$/.test(n)))

try {
  // ── w1: ?wilds2=1 lands at Greg on the flat plane, reading v2 tiles only ──
  const p = await keeper('&wilds2=1')
  const s0 = await st(p), g0 = await p.evaluate((x: number, z: number) => (window as any).__ather.ground(x, z), GREG.x, GREG.z) as number
  const t1 = await tiles(p)
  ok(Math.hypot(s0.x - GREG.x, s0.z - GREG.z) < 12 && Math.abs(g0 - LAND_Y) < 0.01 && Math.abs(s0.y - LAND_Y) < 0.6, `w1. ?wilds2=1: Greg's waymark lands beside his stone (${s0.x.toFixed(1)}, ${s0.z.toFixed(1)}) on flat ground y ${s0.y.toFixed(2)} (plane ${LAND_Y}, ground at the stone ${g0.toFixed(2)})`)
  ok(t1.length >= 4 && t1.every(n => n.startsWith('/open/wilds2/')), `w1. tiles from /open/wilds2 only: ${t1.length} (${t1.slice(0, 4).join(' ')}${t1.length > 4 ? ' ...' : ''})`)
  await p.evaluate(() => (window as any).__ather.look?.(0.6, -0.12))
  await sleep(2500); await p.screenshot({ path: `${out}/a-greg-plane.jpg`, type: 'jpeg', quality: 82 })

  // ── w2: walk 300 m each way from Greg's stone (real W key) ──
  await p.mouse.click(640, 480); await sleep(800)
  // The edesk runs the Wilds at a few fps, so a keeper covers ~0.6 m/s: each 300 m line is walked as 6 real 50 m legs (tp to the leg's
  // start, hold W; a fence or a block stops the keeper, a hole drops them), and the ground is read every 4 m along the whole line.
  for (const [name, yaw, dx, dz] of [['north', 0, 0, -1], ['east', -Math.PI / 2, 1, 0], ['south', Math.PI, 0, 1], ['west', Math.PI / 2, -1, 0]] as const) {
    const legs: string[] = []; let worst = 0, moved = Infinity, lo = Infinity, hi = -Infinity
    for (let k = 0; k < 6; k++) {
      const sx = GREG.x + 3 + dx * 50 * k, sz = GREG.z + 3 + dz * 50 * k
      await p.evaluate((x: number, z: number, yw: number) => { const X = (window as any).__ather; X.tp(x, z, yw); X.look?.(yw, -0.05) }, sx, sz, yaw)
      await p.waitForFunction((x: number, z: number) => Number.isFinite((window as any).__ather.ground(x, z)), { timeout: 60000, polling: 500 }, sx + dx * 50, sz + dz * 50).catch(() => {})
      await sleep(1200)
      const a = await st(p)
      await p.keyboard.down('ShiftLeft'); await p.keyboard.down('KeyW'); await sleep(9000); await p.keyboard.up('KeyW'); await p.keyboard.up('ShiftLeft')
      const e = await st(p), along = (e.x - a.x) * dx + (e.z - a.z) * dz
      moved = Math.min(moved, along); lo = Math.min(lo, a.y, e.y); hi = Math.max(hi, a.y, e.y); legs.push(along.toFixed(1))
    }
    const g = await p.evaluate((x0: number, z0: number, ddx: number, ddz: number) => { const out: number[] = []; for (let d = 0; d <= 300; d += 4) out.push((window as any).__ather.ground(x0 + ddx * d, z0 + ddz * d)); return out }, GREG.x + 3, GREG.z + 3, dx, dz)
    worst = Math.max(...g.map(h => Number.isFinite(h) ? Math.abs(h - LAND_Y) : 1e9))
    ok(moved > 2 && lo > LAND_Y - 0.6 && hi < LAND_Y + 1.2 && worst < 0.01, `w2. ${name} 300 m: 6 walked legs, each moved ${legs.join(' / ')} m (none stopped), keeper y ${lo.toFixed(2)}..${hi.toFixed(2)}; ground every 4 m: ${g.length} reads, worst ${worst.toFixed(3)} m off the plane`)
    if (name === 'north') await p.screenshot({ path: `${out}/b-walk-north.jpg`, type: 'jpeg', quality: 82 })
  }

  // ── w3: the coast. (a) the prod v2 tiles drawn from above: the Texas outline; (b) an in-game overhead over Greg ──
  const idx = await (await fetch(`${url}/open/wilds2/tiles.json`)).json() as { tiles: { name: string; tx: number; ty: number }[] }
  const txs = idx.tiles.map(t => t.tx), tys = idx.tiles.map(t => t.ty), tx0 = Math.min(...txs), ty0 = Math.min(...tys)
  // drawn in the page (a canvas), from the same prod files the game streams
  const drawn = await p.evaluate(async (T: { name: string; tx: number; ty: number }[], tx0: number, ty0: number, W: number, H: number, pins: number[][]) => {
    const c = document.createElement('canvas'); c.width = W; c.height = H
    const g = c.getContext('2d')!, im = g.createImageData(W, H); let land = 0
    for (let k = 0; k < W * H; k++) { im.data[k * 4] = 40; im.data[k * 4 + 1] = 80; im.data[k * 4 + 2] = 140; im.data[k * 4 + 3] = 255 }
    for (const t of T) {
      const b = new Uint8Array(await (await fetch(`/open/wilds2/${t.name}.biome`)).arrayBuffer())
      for (let j = 0; j < 250; j++) for (let i = 0; i < 250; i++) {
        const v = b[j * 250 + i], k = ((t.ty - ty0) * 250 + j) * W + (t.tx - tx0) * 250 + i
        if (v === 0) continue; land++
        const col = v === 1 ? [222, 206, 150] : [120, 190, 90]; im.data[k * 4] = col[0]; im.data[k * 4 + 1] = col[1]; im.data[k * 4 + 2] = col[2]
      }
    }
    g.putImageData(im, 0, 0); g.fillStyle = '#e63232'
    for (const [x, z] of pins) { g.beginPath(); g.arc((x - (tx0 * 1000 - 500)) / 4, (z - (ty0 * 1000 - 500)) / 4, 7, 0, Math.PI * 2); g.fill() }
    return { land, url: c.toDataURL('image/png') }
  }, idx.tiles, tx0, ty0, (Math.max(...txs) - tx0 + 1) * 250, (Math.max(...tys) - ty0 + 1) * 250, [[GREG.x, GREG.z], [-75, 140], [-1700, -1260], [450, -950]])
  writeFileSync(`${out}/c-coast-map.png`, Buffer.from(drawn.url.split(',')[1], 'base64'))
  const land = drawn.land
  const km2 = land * 16 / 1e6
  ok(Math.abs(km2 - 8) < 0.5 && idx.tiles.length >= 9, `w3. prod /open/wilds2: ${idx.tiles.length} tiles, land ${km2.toFixed(2)} km2 (map shot c-coast-map.png: the Texas outline, red = Greg, Glade, Lingston, Brightstead)`)
  await p.evaluate((x: number, z: number) => { const X = (window as any).__ather; X.tp(x, z, 0, 260); X.pin?.(true); X.look?.(0, -1.45) }, GREG.x + 150, GREG.z - 100)
  await sleep(6000); await p.screenshot({ path: `${out}/d-overhead.jpg`, type: 'jpeg', quality: 82 })
  await p.evaluate(() => (window as any).__ather.pin?.(false))

  // ── w4: respawn rule: a waymark on a v1 tile the v2 map does not have lands at Greg's stone ──
  const v1only = 'w-6_3'
  const hasIt = idx.tiles.some(t => t.name === v1only)
  await p.evaluate((x: number, z: number) => (window as any).__ather.tp(x, z, 0), GREG.x + 200, GREG.z - 200); await sleep(1500)
  await p.evaluate((tile: string) => (window as any).__ather.travel({ kind: 'waymark', w: { id: 'm396-v1', tile, x: 0, y: 0, z: 0, biome: 2, made: 0 } }), v1only)
  await sleep(9000)
  const s4 = await st(p)
  ok(!hasIt && Math.hypot(s4.x - GREG.x, s4.z - GREG.z) < 12, `w4. travel to a waymark on ${v1only} (v1 only) lands at Greg's stone: (${s4.x.toFixed(1)}, ${s4.z.toFixed(1)})`)

  // ── w5: flag off = v1 ──
  const q = await keeper('')
  const t5 = await tiles(q), g5 = await q.evaluate((x: number, z: number) => (window as any).__ather.ground(x, z), GREG.x, GREG.z) as number
  ok(t5.length >= 4 && t5.every(n => n.startsWith('/open/wilds/')), `w5. no flag: tiles from /open/wilds only (${t5.length})`)
  ok(Math.abs(g5 - LAND_Y) > 2, `w5. no flag: Greg stands on the v1 land (ground ${g5.toFixed(2)} m), not the plane`)
  const v1Idx = sha(await (await fetch(`${url}/open/wilds/tiles.json`)).arrayBuffer())
  const e1 = await (await fetch(`${url}/shimmer/open/wilds-edits`, { cache: 'no-store' })).text(), e2 = await (await fetch(`${url}/shimmer/open/wilds-edits?map=wilds2`, { cache: 'no-store' })).json() as { tiles?: Record<string, unknown> }
  ok(v1Idx === V1_TILES_SHA, `w5. v1 tiles.json digest unchanged (${v1Idx.slice(0, 12)})`)
  ok(e1.length > 100000 && e1 !== JSON.stringify(e2), `w5. the v1 edit layer is served as before (${(e1.length / 1e6).toFixed(2)} MB); the v2 layer is its own (${Object.keys(e2.tiles ?? {}).length} tiles)`)
  await q.evaluate(() => (window as any).__ather.look?.(0.6, -0.12))
  await sleep(2500); await q.screenshot({ path: `${out}/e-flag-off-greg.jpg`, type: 'jpeg', quality: 82 })
} catch (e) { ok(false, `run: ${String(e).slice(0, 300)}`) }
ok(errs.length === 0, `w6. 0 page errors (${errs.length}${errs.length ? ': ' + errs.slice(0, 3).join(' | ') : ''})`)
await br.close()
console.log(fails ? `FAIL (${fails})` : 'ALL PASS')
process.exit(fails ? 1 : 0)
