// ── BETA M455 s3: BORDERS — A SHADE PER DISTRICT (owner, desktop 1280x900, ather2, the 2D World Builder) ──
// Alex 12-08: the colours are OK (Brightstead blue, Wilds yellow, lone village brown) and "each district inside a border colour draws
// its own shade of that colour". READ ONLY against prod (ather.games is Alex's live save): every save-builder POST is answered IN THE
// PAGE from a mock and nothing is saved; the REAL store is hashed before and after and must not move.
//   1. the Districts tool's row for C takes the view to C's tile; key 9 = Borders; its legend shows Brightstead's district shades
//      (one swatch per district, all different)
//   2. on that tile find a spot where two districts meet; a REAL drag paints Brightstead across it: the two sides draw DIFFERENT
//      blues (the overlay's colour, read back from the pixels over the bare ground, matches each district's legend swatch)
//   3. a REAL Wilds drag and a REAL Lone village drag inside the city still draw yellow / brown (no shading)
//   4. nothing published, the real store unmoved, 0 page errors
//   OWNER_KEY=... npx tsx scripts/m455-shades-check.mts [--url https://ather.games] [--out dir]
import puppeteer, { type HTTPRequest } from 'puppeteer-core'
import { createHash } from 'crypto'
import { readFileSync, existsSync, mkdirSync } from 'node:fs'
const flag = (n: string, d: string) => { const i = process.argv.indexOf(n); return i > 0 ? process.argv[i + 1] : d }
const url = flag('--url', 'https://ather.games'), out = flag('--out', 'docs/looks/m455-s3-2026-12-08')
mkdirSync(out, { recursive: true })
const KEY = process.env.OWNER_KEY || (existsSync('.env') ? /OWNER_KEY=(.+)/.exec(readFileSync('.env', 'utf8'))?.[1]?.trim() : undefined)
if (!KEY) { console.log('no OWNER_KEY'); process.exit(2) }
let fails = 0
const ok = (c: boolean, m: string) => { console.log(`${c ? '✓' : '✗'} ${m}`); if (!c) fails++ }
const sleep = (ms: number) => new Promise(r => setTimeout(r, ms))
const hash = (v: unknown) => createHash('sha256').update(JSON.stringify(v)).digest('hex').slice(0, 16)
const dist = (a: number[], b: number[]) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2])
type W = any
type V3 = [number, number, number]
const errs: string[] = [], posts: string[] = []
const br = await puppeteer.launch({ protocolTimeout: 300000, executablePath: process.env.CHROME ?? '/usr/bin/chromium-browser', args: ['--no-sandbox', '--disable-dev-shm-usage', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] })
try {
  const o = await br.newPage()
  o.on('pageerror', e => errs.push(String(e).slice(0, 200)))
  await o.setViewport({ width: 1280, height: 900 }); await o.evaluateOnNewDocument('window.__name = (f) => f')
  await o.goto(`${url}/owner?key=${encodeURIComponent(KEY)}`, { waitUntil: 'domcontentloaded', timeout: 120000 })
  await o.goto(`${url}/shimmer/open/wilds-edits`, { waitUntil: 'domcontentloaded', timeout: 120000 })
  const store = () => o.evaluate(async () => (await fetch('/shimmer/save-builder?map=ather2', { cache: 'no-store', headers: { 'x-m455-real': '1' } })).json()) as Promise<any>
  const hashes = (s: any) => ({ draft: hash(s.draft), live: hash(s.live), v: s.index?.live, n: s.index?.versions?.length })
  const real = await store(), h0 = hashes(real)
  console.log(`  real store before ${JSON.stringify(h0)} · draft dpaint ${Object.keys(real.draft?.dpaint ?? {}).length}`)
  let mockDraft: any = null
  await o.setRequestInterception(true)
  o.on('request', (r: HTTPRequest) => {
    if (!r.url().includes('/shimmer/save-builder') || r.headers()['x-m455-real']) { r.continue(); return }
    if (r.method() === 'POST') { const b = JSON.parse(r.postData() ?? '{}'); posts.push(b.action); if (b.action === 'draft') mockDraft = b.layer }
    r.respond({ status: 200, contentType: 'application/json', body: JSON.stringify({ ...real, ok: true, map: 'ather2', draft: mockDraft ?? real.draft, draftAt: Date.now(), state: 'unpublished changes' }) })
  })
  await o.goto(`${url}/shimmer/dev?view=2d&mode=terrain&map=ather2`, { waitUntil: 'load', timeout: 240000 })
  await o.waitForFunction('window.__terrain?.ready === true && window.__terrain?.map === "ather2" && !!window.__terrain?.origin() && typeof window.__terrain?.borderStroke === "function"', { timeout: 240000, polling: 500 })
  await sleep(1500)
  // 1. go to district C's tile (the Districts tool's row), then Borders
  const cities = await o.evaluate(() => (window as W).__terrain.districtCities()) as any[]
  const bs = cities.find(c => c.id === 'brightstead'), dC = bs.districts.find((d: any) => d.key === 'C')
  await o.click('[data-testid="brush-districts"]'); await sleep(500)
  await o.click(`[data-district-row="d:brightstead:C"] button`)
  await o.waitForFunction(`(() => { const g = window.__terrain.origin(); return window.__terrain.ready === true && g && Math.abs(${dC.champ.x} - g.x) <= 600 && Math.abs(${dC.champ.z} - g.z) <= 600 })()`, { timeout: 120000, polling: 500 }).catch(() => {})
  await sleep(2500)
  await o.keyboard.press('Digit9'); await sleep(700)
  ok(await o.evaluate(() => (window as W).__terrain.brush) === 'borders' && await o.evaluate(() => (window as W).__terrain.borders.on) === true, '1. key 9 = Borders, overlay on')
  const sw = await o.$$eval('[data-testid="border-shades-brightstead"] [data-key]', es => es.map(e => ({ key: e.getAttribute('data-key')!, rgb: e.getAttribute('data-rgb')!.split(',').map(Number) })))
  ok(sw.length === bs.districts.length && new Set(sw.map(s => s.rgb.join())).size === sw.length, `1. the legend: ${sw.length} district shades, all different (${sw.map(s => `${s.key} ${s.rgb.join('/')}`).join(' · ')})`)
  ok(sw.every(s => s.rgb[2] >= s.rgb[0] && s.rgb[2] >= s.rgb[1]), '1. every Brightstead shade is a blue')
  const shadeOf = (k: string) => sw.find(s => s.key === k)?.rgb ?? [0, 0, 0]
  // 2. a spot on this tile where two districts meet (nearest seed, the game's districtAt), in the tile's middle
  const g = await o.evaluate(() => (window as W).__terrain.origin()) as { x: number; z: number }
  const sz = await o.evaluate(() => (window as W).__terrain.size()) as { x: number; z: number }
  const own = (x: number, z: number) => {
    if (Math.hypot(x - bs.ring.x, z - bs.ring.z) > bs.ring.r) return null
    let best: string | null = null, bd = Infinity
    for (const d of bs.districts) for (const [sx, sz] of d.seeds) { const e = (sx - x) ** 2 + (sz - z) ** 2; if (e < bd) { bd = e; best = d.key } }
    return best
  }
  const H = 40   // metres either side of the line
  let spot: { x: number; z: number; a: string; b: string } | null = null
  for (let fz = 0.3; fz <= 0.5 && !spot; fz += 0.02) for (let fx = 0.2; fx <= 0.8 && !spot; fx += 0.01) {
    const x = g.x - sz.x / 2 + sz.x * fx, z = g.z - sz.z / 2 + sz.z * fz, a = own(x - H, z), b = own(x + H, z)
    if (a && b && a !== b && own(x - H - 30, z) === a && own(x + H + 30, z) === b) spot = { x, z, a, b }
  }
  ok(!!spot, `2. two districts meet on this tile (${spot ? `${spot.a} | ${spot.b} at ${spot.x.toFixed(0)},${spot.z.toFixed(0)}` : 'none'})`)
  if (!spot) throw new Error('no district line on the tile')
  const cv = await o.evaluate(() => { const r = document.querySelector('[data-testid="terrain-canvas"]')!.getBoundingClientRect(); return { x: r.x, y: r.y, w: r.width, h: r.height } })
  const S = (x: number, z: number) => ({ x: cv.x + (x - (g.x - sz.x / 2)) / sz.x * cv.w, y: cv.y + (z - (g.z - sz.z / 2)) / sz.z * cv.h })
  const drag = async (a: { x: number; y: number }, b: { x: number; y: number }) => {
    await o.mouse.move(a.x, a.y); await o.mouse.down()
    for (let k = 1; k <= 24; k++) { await o.mouse.move(a.x + (b.x - a.x) * k / 24, a.y + (b.y - a.y) * k / 24); await sleep(40) }
    await o.mouse.up(); await sleep(900)
  }
  const px = (pt: { x: number; y: number }) => o.evaluate((X: number, Y: number) => {
    const c = document.querySelector('[data-testid="terrain-canvas"]') as HTMLCanvasElement, r = c.getBoundingClientRect()
    const d = c.getContext('2d')!.getImageData(Math.floor((X - r.x) / r.width * c.width), Math.floor((Y - r.y) / r.height * c.height), 1, 1).data
    return [d[0], d[1], d[2]]
  }, pt.x, pt.y) as Promise<number[]>
  // the overlay is drawn at alpha 0.42 over the ground: its colour = (painted - 0.58 * ground) / 0.42
  const est = (p: number[], q: number[]) => p.map((v, k) => Math.max(0, Math.min(255, Math.round((v - 0.58 * q[k]) / 0.42))))
  const lanes = { city: spot.z, wilds: spot.z + 70, village: spot.z + 140 }
  const pA = S(spot.x - H, lanes.city), pB = S(spot.x + H, lanes.city)
  const pW = S(spot.x, lanes.wilds), pV = S(spot.x, lanes.village)
  const g0 = { A: await px(pA), B: await px(pB), W: await px(pW), V: await px(pV) }
  await o.click('[data-testid="border-city:brightstead"]'); await sleep(300)
  await drag(S(spot.x - H - 25, lanes.city), S(spot.x + H + 25, lanes.city))
  await o.click('[data-testid="border-wilds"]'); await sleep(300)
  await drag(S(spot.x - 40, lanes.wilds), S(spot.x + 40, lanes.wilds))
  await o.click('[data-testid="border-village"]'); await sleep(300)
  await drag(S(spot.x - 40, lanes.village), S(spot.x + 40, lanes.village))
  await sleep(600)
  const cells = await o.evaluate(() => (window as W).__terrain.borderCells()) as Record<string, number>
  const at = (x: number, z: number) => cells[`${Math.floor(x / 8)}_${Math.floor(z / 8)}`] ?? 0
  ok(at(spot.x - H, lanes.city) === 3 && at(spot.x + H, lanes.city) === 3 && at(spot.x, lanes.wilds) === 1 && at(spot.x, lanes.village) === 2,
    `2. the drags painted Brightstead across the line, a Wilds and a village stroke (${at(spot.x - H, lanes.city)} ${at(spot.x + H, lanes.city)} ${at(spot.x, lanes.wilds)} ${at(spot.x, lanes.village)})`)
  const g1 = { A: await px(pA), B: await px(pB), W: await px(pW), V: await px(pV) }
  const eA = est(g1.A, g0.A), eB = est(g1.B, g0.B), eW = est(g1.W, g0.W), eV = est(g1.V, g0.V)
  const wantA = shadeOf(spot.a), wantB = shadeOf(spot.b)
  console.log(`  pixels ${spot.a}: ground ${g0.A} -> ${g1.A} (overlay ~${eA}, swatch ${wantA}) · ${spot.b}: ${g0.B} -> ${g1.B} (overlay ~${eB}, swatch ${wantB})`)
  ok(dist(eA, wantA) < 30 && dist(eB, wantB) < 30, `2. each side draws its own district's shade (${spot.a} off by ${dist(eA, wantA).toFixed(0)}, ${spot.b} off by ${dist(eB, wantB).toFixed(0)}, < 30)`)
  ok(dist(eA, eB) >= 40, `2. the two neighbouring districts draw visibly different blues (${eA} vs ${eB}: ${dist(eA, eB).toFixed(0)} >= 40)`)
  ok(dist(eW, [250, 215, 40]) < 30 && dist(eV, [150, 95, 45]) < 30, `3. Wilds still yellow (~${eW}) and the village still brown (~${eV}) inside the city`)
  await o.screenshot({ path: `${out}/a-district-shades.png` })
  // the look for Alex: the whole tile painted Brightstead (hook strokes, in the page only, never saved) so the district shades read
  await o.evaluate((x0: number, z0: number, w: number, h: number) => {
    for (let z = z0 + 40; z < z0 + h; z += 110) (window as W).__terrain.borderStroke(x0, z, x0 + w, z, 64, 3)
  }, g.x - sz.x / 2, g.z - sz.z / 2, sz.x, sz.z)
  await sleep(1200)
  await o.screenshot({ path: `${out}/c-tile-all-brightstead.png` })
  await o.click('[data-testid="borders-toggle"]'); await sleep(800)
  await o.screenshot({ path: `${out}/b-borders-off.png` })
  // 4.
  ok(!posts.includes('publish') && !posts.includes('rollback'), `4. nothing published (POSTs answered in-page: ${posts.join(',') || 'none'})`)
  const h1 = hashes(await store())
  ok(JSON.stringify(h1) === JSON.stringify(h0), `4. the REAL store did not move (${JSON.stringify(h1)})`)
  ok(errs.length === 0, `0 page errors${errs.length ? ': ' + errs.slice(0, 3).join(' | ') : ''}`)
} finally { await br.close() }
console.log(fails ? `FAIL (${fails} failed)` : 'ALL PASS')
process.exit(fails ? 1 : 0)
