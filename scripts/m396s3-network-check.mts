// ── M396 s3: THE V2 WILDS' ROAD + SETTLEMENT NETWORK, PLAYED (world, 12-04) ── (keeper() copied from m396s2-swap-check)
// M384 s3 (12-09): the roving Fair is retired (the carnival in Lingston is the default); this check walks the ROVING tents, so it runs on ?carnival=0 (the debug path that keeps them).
// PROD, 1280x800 DESKTOP, a fresh keeper (no account, saves stubbed). Run on the EliteDesk (it renders the Wilds).
// PASS = n1 no flag (v2): the page holds the v2 network (__atherNet) = prod /open/ather2/network-s1.json: 11 settlements at their v2
//   spots, 28+ paths, the fair + 7 tents; n2 the FRONT-DOOR PATH Greg -> Brightstead: every ~75 m along it the keeper's ground is the
//   path's own height (the land meets the road) and finite (no hole, no water), plus real W legs along it at both ends (the keeper
//   walks on it, stays on the ground); n3 a re-sited settlement (Bryonydell, s1-10) stands its buildings (one per trade);
//   n4 the Thistledown Fair's big top spot is dry land beside its path; n5 the minimap + fold map shots (the paths drawn);
//   n6 ?wilds1=1: the old map's network (Bryonydell at its v1 spot), v1 tiles only; n7 0 page errors.
//   npx tsx scripts/m396s3-network-check.mts [--url https://ather.games] [--out docs/looks/m396-s3-2026-12-04]
import puppeteer, { type Page } from 'puppeteer-core'
import { mkdirSync } from 'node:fs'
import { dismissStartCard } from './lib/start-card.mts'
const flag = (n: string, d: string) => { const i = process.argv.indexOf(n); return i > 0 ? process.argv[i + 1] : d }
const url = flag('--url', 'https://ather.games'), out = flag('--out', 'docs/looks/m396-s3-2026-12-04')
mkdirSync(out, { recursive: true })
const sleep = (ms: number) => new Promise(r => setTimeout(r, ms))
let fails = 0
const ok = (c: unknown, m: string) => { console.log(`${c ? '✓' : '✗'} ${m}`); if (!c) fails++ }
const errs: string[] = []
const GREG = { x: -300, z: 300 }
type Net = { settlements: { id: string; name: string; x: number; z: number }[]; paths: { a: string; b: string; pts: number[][] }[]; fair: { x: number; z: number; yaw: number; path: string } | null; tents?: unknown[] }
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
    if (sessionStorage.getItem('m396s3')) return; sessionStorage.setItem('m396s3', '1')
    localStorage.setItem('ather:shimmer:birthRune', 'star')
    localStorage.setItem('open.tutorial.v1', s)
    localStorage.setItem('open.rinquest.v1', JSON.stringify({ v: 1, state: 'done', step: 0 }))
  }, JSON.stringify(TUT))
  await p.goto(`${url}/shimmer/open/ather?spine=0&hour=14&waymark=greg${q}&carnival=0`, { waitUntil: 'load', timeout: 240000 })
  await p.waitForFunction(() => (window as any).__ather?.zone?.() === 'wilds', { timeout: 240000, polling: 1000 })
  await p.waitForFunction(() => typeof (window as any).__ather?.tp === 'function' && typeof (window as any).__ather?.ground === 'function', { timeout: 60000, polling: 500 })
  await p.waitForFunction(() => typeof (window as any).__atherNet === 'function', { timeout: 120000, polling: 1000 }).catch(() => {})
  await sleep(4000); await dismissStartCard(p).catch(() => false)
  for (let i = 0; i < 4 && await p.evaluate(() => /Resume[\s\S]{0,40}Tooltips/.test(document.body.innerText)); i++) { await p.keyboard.press('Escape'); await sleep(600) }
  return p
}
const st = (p: Page) => p.evaluate(() => { const a = (window as any).__ather.state(); return { x: a.px as number, y: a.py as number, z: a.pz as number } })
const tiles = (p: Page) => p.evaluate(() => performance.getEntriesByType('resource').map(e => new URL(e.name).pathname).filter(n => /^\/open\/(wilds|ather2)\/[^/]+\.bin$/.test(n)))
const netOf = (p: Page) => p.evaluate(() => (window as any).__atherNet?.() ?? null) as Promise<Net | null>
const groundAt = async (p: Page, x: number, z: number) => {
  await p.evaluate((a: number, b: number) => (window as any).__ather.tp(a, b, 0), x, z)
  await p.waitForFunction((a: number, b: number) => Number.isFinite((window as any).__ather.ground(a, b)), { timeout: 60000, polling: 400 }, x, z).catch(() => {})
  return p.evaluate((a: number, b: number) => (window as any).__ather.ground(a, b), x, z) as Promise<number>
}

try {
  // ── n1: the v2 network is the page's network ──
  const p = await keeper('')
  const net = await netOf(p)
  const file = await p.evaluate(async () => { const r = await fetch('/open/ather2/network-s1.json'); return r.ok ? r.json() : null }) as Net | null
  ok(!!file && file.settlements.length === 11 && file.paths.length >= 28 && !!file.fair && (file.tents?.length ?? 0) === 7, `n1. prod /open/ather2/network-s1.json: ${file?.settlements.length} settlements, ${file?.paths.length} paths, fair ${file?.fair ? `(${file.fair.x}, ${file.fair.z})` : 'none'}, ${file?.tents?.length} tents`)
  const same = !!net && !!file && file.settlements.every(s => net.settlements.some(n => n.id === s.id && n.name === s.name && Math.hypot(n.x - s.x, n.z - s.z) < 1))
  ok(same && (net?.paths.length ?? 0) >= file!.paths.length, `n1. the page's network (__atherNet) = the v2 bake: ${net?.settlements.length} settlements, ${net?.paths.length} paths`)
  ok((await tiles(p)).every(n => n.startsWith('/open/ather2/')), 'n1. tiles from /open/ather2 only')

  // ── n2: the front-door path, Greg -> Brightstead ──
  const fd = file!.paths.find(q => (q.a === 'greg' && q.b === 'brightstead') || (q.a === 'brightstead' && q.b === 'greg'))!
  ok(!!fd, 'n2. a path joins Greg and Brightstead')
  const pts = fd.pts, end = pts[pts.length - 1]
  ok(Math.hypot(pts[0][0] - GREG.x, pts[0][1] - GREG.z) < 2 && Math.hypot(end[0] - 450, end[1] + 950) < 2, `n2. it runs from Greg's stone (${pts[0][0]}, ${pts[0][1]}) to Brightstead (${end[0]}, ${end[1]})`)
  let worst = 0, holes = 0, n = 0, d = 0, last = pts[0]
  for (let k = 1; k < pts.length; k++) {
    d += Math.hypot(pts[k][0] - last[0], pts[k][1] - last[1]); last = pts[k]
    if (d < 75 && k < pts.length - 1) continue
    d = 0; n++
    const g = await groundAt(p, pts[k][0], pts[k][1])
    if (!Number.isFinite(g) || g <= 0.5) holes++; else worst = Math.max(worst, Math.abs(g - pts[k][2]))
  }
  ok(n >= 15 && holes === 0 && worst < 0.35, `n2. ${n} spots along the path: ground = the path's own height (worst ${worst.toFixed(2)} m), ${holes} holes/water`)
  await p.mouse.click(640, 480); await sleep(800)
  for (const [k0, label] of [[2, 'Greg end'], [pts.length - 12, 'Brightstead end']] as const) {
    const a0 = pts[k0], a1 = pts[k0 + 8], yaw = Math.atan2(-(a1[0] - a0[0]), -(a1[1] - a0[1]))
    await p.evaluate((x: number, z: number, yw: number) => { const X = (window as any).__ather; X.tp(x, z, yw); X.look?.(yw, -0.1) }, a0[0], a0[1], yaw)
    await sleep(2500)
    const s0 = await st(p)
    await p.keyboard.down('ShiftLeft'); await p.keyboard.down('KeyW'); await sleep(9000); await p.keyboard.up('KeyW'); await p.keyboard.up('ShiftLeft')
    const s1 = await st(p), gy = await p.evaluate((x: number, z: number) => (window as any).__ather.ground(x, z), s1.x, s1.z) as number
    const moved = Math.hypot(s1.x - s0.x, s1.z - s0.z)
    // distance from the path line near the leg
    let off = Infinity; for (let k = Math.max(1, k0 - 4); k < Math.min(pts.length, k0 + 30); k++) { const [ax, az] = pts[k - 1], [bx, bz] = pts[k], dx = bx - ax, dz = bz - az, L = dx * dx + dz * dz || 1, t = Math.max(0, Math.min(1, ((s1.x - ax) * dx + (s1.z - az) * dz) / L)); off = Math.min(off, Math.hypot(ax + dx * t - s1.x, az + dz * t - s1.z)) }
    ok(moved > 0.5 && Math.abs(s1.y - gy) < 0.6 && off < 6, `n2. real W on the path (${label}): moved ${moved.toFixed(1)} m, ${off.toFixed(1)} m off the path line, on the ground (|y-ground| ${Math.abs(s1.y - gy).toFixed(2)})`)
    await p.screenshot({ path: `${out}/a-path-${k0 === 2 ? 'greg' : 'brightstead'}.jpg`, type: 'jpeg', quality: 82 })
  }

  // ── n3: a re-sited settlement stands its buildings ──
  const by = file!.settlements.find(s => s.id === 's1-10')!
  await p.evaluate((x: number, z: number) => { const X = (window as any).__ather; X.tp(x, z + 30, 0); X.look?.(0, -0.25) }, by.x, by.z)
  const built = await p.waitForFunction((id: string) => ((((window as any).__settlements?.built?.() ?? []) as { id: string; lots: unknown[] }[]).find(b => b.id === id)?.lots.length ?? 0) >= 1, { timeout: 90000, polling: 1000 }, by.id).then(() => true).catch(() => false)
  const lots = await p.evaluate((id: string) => ((((window as any).__settlements?.built?.() ?? []) as { id: string; lots: { profession: string }[] }[]).find(b => b.id === id)?.lots ?? []).map(l => l.profession), by.id) as string[]
  ok(built, `n3. ${by.name} (${by.id}) at its v2 spot (${by.x}, ${by.z}) stands ${lots.length} buildings: ${lots.join(', ')}`)
  await sleep(3000); await p.screenshot({ path: `${out}/b-settlement-${by.name.toLowerCase()}.jpg`, type: 'jpeg', quality: 82 })

  // ── n4: the Thistledown Fair ──
  const f = file!.fair!
  // the ground read 40 m out in front of the big top's door (the top itself is a solid): a 2 km jump streams new tiles, so wait long
  const fx = f.x + Math.sin(f.yaw) * 40, fz = f.z + Math.cos(f.yaw) * 40
  await p.evaluate((a: number, b: number) => (window as any).__ather.tp(a, b, 0), fx, fz)
  await p.waitForFunction((a: number, b: number) => Number.isFinite((window as any).__ather.ground(a, b)), { timeout: 180000, polling: 1000 }, fx, fz).catch(() => {})
  const fg = await p.evaluate((a: number, b: number) => (window as any).__ather.ground(a, b), fx, fz) as number
  const tentsLive = (await netOf(p))?.tents?.length ?? 0
  ok(Number.isFinite(fg) && fg > 0.5 && tentsLive === 7, `n4. the Thistledown Fair's big top at (${f.x}, ${f.z}) beside ${f.path}: dry land at its door (ground ${fg.toFixed(2)} m), ${tentsLive} tents in the page's network`)
  await p.evaluate((x: number, z: number, yw: number) => { const X = (window as any).__ather; X.tp(x + Math.sin(yw) * 60, z + Math.cos(yw) * 60, yw); X.look?.(yw, -0.15) }, f.x, f.z, f.yaw)
  await sleep(6000); await p.screenshot({ path: `${out}/c-fair.jpg`, type: 'jpeg', quality: 82 })

  // ── n5: the minimap + the fold map (back at Greg's front door) ──
  await p.evaluate((x: number, z: number) => (window as any).__ather.tp(x, z, Math.PI), GREG.x + 40, GREG.z - 60); await sleep(5000)
  await p.screenshot({ path: `${out}/d-minimap.jpg`, type: 'jpeg', quality: 82 })
  let opened = false
  const BOX = '[data-panel="fold-map"] [data-panzoom]'   // m399-waypoints-check's selector
  await p.mouse.click(640, 480); await sleep(800)
  for (let i = 0; i < 6 && !opened; i++) { await p.keyboard.press('KeyM'); await sleep(2500); opened = !!(await p.$(BOX)) }
  ok(opened, 'n5. M opens the fold map')
  await sleep(2500); await p.screenshot({ path: `${out}/e-fold-map.jpg`, type: 'jpeg', quality: 82 })
  await p.keyboard.press('Escape'); await sleep(800)

  // ── n6: ?wilds1=1 = the old map's network, unchanged ──
  const q = await keeper('&wilds1=1')
  const n1 = await netOf(q), b1 = n1?.settlements.find(s => s.id === 's1-10')
  const f1 = await q.evaluate(async () => { const r = await fetch('/open/wilds/network-s1.json'); return r.ok ? r.json() : null }) as Net | null
  ok(!!b1 && !!f1 && f1.paths.length === 15 && Math.hypot(b1.x - by.x, b1.z - by.z) > 100 && (n1?.paths.length ?? 0) >= 15 && f1.settlements.every(s => n1!.settlements.some(t => t.id === s.id)), `n6. ?wilds1=1: the v1 network (Bryonydell at (${b1?.x}, ${b1?.z}), not the v2 spot; ${n1?.paths.length} paths, v1 file ${f1?.paths.length})`)
  ok((await tiles(q)).every(n => n.startsWith('/open/wilds/')), 'n6. ?wilds1=1: v1 tiles only')
  ok(errs.length === 0, `n7. 0 page errors${errs.length ? `: ${errs.slice(0, 3).join(' | ')}` : ''}`)
} finally { await br.close() }
console.log(fails ? `FAIL (${fails})` : 'PASS')
process.exit(fails ? 1 : 0)
