// M260 s5 prod check (Alex 11-29: "bits of water"): on the Dash map a Water click inside a dug hollow fills the WHOLE hollow, flat,
// to its rim; flat sand and a hollow open to the floor's edge keep the old brush (a disc at ground + 1 m), never flooding the map.
//   owner: the World Builder on map 'dash' with a SCRATCH store (every save-builder call answered in the page; the real store is
//   only read, hash before/after) seeded with a copy of the real draft, two 24 m patches of it levelled to 0 so the dig is known.
//   1. dig a bowl with the Lower brush (__terrain.stroke), hover: the tag says it fills the hollow; ONE click: every new water cell
//      sits at one level, inside the rim; every cell of the bowl under that level is wet (none left dry).
//   2. a trench dug open to the floor's edge: one click = the brush disc at ground + 1 m (no flood).
//   3. New pool, a click on flat sand: the brush disc at 1.0 m (no flood).
//   4. Fly + Play draw the filled bowl (__builderFly.dashWater(), __dashPlay.water wet cells).
//   5. the real store untouched; 6. no page errors.
//   OWNER_KEY=... npx tsx scripts/m260-basin-fill-check.mts [--url https://ather.games] [--out dir]
import puppeteer, { type Page, type HTTPRequest } from 'puppeteer-core'
import { createHash } from 'crypto'
import { readFileSync, existsSync, mkdirSync } from 'node:fs'
const flag = (n: string, d: string) => { const i = process.argv.indexOf(n); return i > 0 ? process.argv[i + 1] : d }
const url = flag('--url', 'https://ather.games'), out = flag('--out', '/tmp/m260s5')
mkdirSync(out, { recursive: true })
const KEY = process.env.OWNER_KEY || (existsSync('.env') ? /OWNER_KEY=(.+)/.exec(readFileSync('.env', 'utf8'))?.[1]?.trim() : undefined)
if (!KEY) { console.log('no OWNER_KEY'); process.exit(2) }
let fails = 0
const ok = (c: boolean, m: string) => { console.log(`${c ? '✓' : '✗'} ${m}`); if (!c) fails++ }
const sleep = (ms: number) => new Promise(r => setTimeout(r, ms))
const hash = (v: unknown) => createHash('sha256').update(JSON.stringify(v)).digest('hex').slice(0, 16)
type W = any
const N = 91, C = 90, HALF = 45
const vid = (x: number, z: number) => (z + HALF) * N + (x + HALF)
// the spots (world = tile-local on the dash floor)
const BOWL = { x: 20, z: -25 }, TRENCH = { x: -41, z: 30 }, FLAT = { x: -31, z: 37 }
const seed = JSON.parse(readFileSync('data/builder/dash/draft.json', 'utf8'))
const ground: Record<string, number> = { ...(seed.tiles?.dash ?? {}) }
const level = (x0: number, x1: number, z0: number, z1: number) => { for (let z = z0; z <= z1; z++) for (let x = x0; x <= x1; x++) delete ground[String(vid(x, z))] }
level(BOWL.x - 12, BOWL.x + 12, BOWL.z - 12, BOWL.z + 12); level(-45, -28, 22, 40)
const layer = { v: 1, tiles: { ...(seed.tiles ?? {}), dash: ground }, water: {}, falls: seed.falls ?? {}, props: seed.props ?? [], course: seed.course }
const S = { draft: layer, draftAt: Date.now(), live: layer, index: { map: 'dash', live: 1, versions: [{ v: 1, at: new Date().toISOString(), note: 'scratch', size: {} }] } }
const snapOf = () => ({ map: 'dash', draft: S.draft, draftAt: S.draftAt, live: S.live, index: S.index, state: 'matches live' })
const errs: string[] = []
const br = await puppeteer.launch({ protocolTimeout: 300000, executablePath: process.env.CHROME ?? '/usr/bin/chromium-browser', args: ['--no-sandbox', '--disable-dev-shm-usage', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] })
try {
  const ctx = await br.createBrowserContext(), o: Page = await ctx.newPage()
  o.on('pageerror', e => errs.push(String(e).slice(0, 200)))
  await o.setViewport({ width: 1280, height: 900 }); await o.evaluateOnNewDocument('window.__name = (f) => f')
  await o.goto(`${url}/owner?key=${encodeURIComponent(KEY)}`, { waitUntil: 'domcontentloaded', timeout: 120000 })
  await o.goto(`${url}/shimmer/open/wilds-edits`, { waitUntil: 'domcontentloaded', timeout: 120000 })
  const real = () => o.evaluate(async () => { const r = await fetch('/shimmer/save-builder?map=dash', { cache: 'no-store', headers: { 'x-m247-real': '1' } }); const j = r.ok ? await r.json() : null; return j ? { d: JSON.stringify(j.draft), l: JSON.stringify(j.live), v: j.index?.live } : null })
  const h0 = hash(await real())
  await o.setRequestInterception(true)
  o.on('request', (r: HTTPRequest) => {
    if (r.url().includes('/shimmer/save-builder') && !r.headers()['x-m247-real']) { r.respond({ status: 200, contentType: 'application/json', body: JSON.stringify({ ...snapOf(), ok: true }) }); return }
    r.continue()
  })
  await o.goto(`${url}/shimmer/dev?view=2d&mode=terrain&map=dash`, { waitUntil: 'load', timeout: 240000 })
  await o.waitForFunction('window.__terrain?.ready === true && window.__terrain.map === "dash"', { timeout: 120000, polling: 300 })
  await sleep(1500)
  ok(!!(await o.$('[data-testid="dash-play"]')), `0. the builder opens map 'dash' on a scratch copy of the draft (${Object.keys(ground).length} sculpted vertices)`)
  // dig: the bowl (closed) and a trench out through the floor's west edge
  await o.evaluate((b, t) => { const T = (window as W).__terrain; T.stroke('lower', b.x, b.z, 7, 0.2, 30); for (let x = -49; x <= -37; x += 2) T.stroke('lower', x, t.z, 4, 0.2, 6 + (-37 - x))   /* deeper toward the edge: open, no dip in it */ }, BOWL, TRENCH)
  await sleep(800)
  await o.click('[data-testid="brush-water"]'); await sleep(400)
  const cv = (await (await o.$('[data-testid="terrain-canvas"]'))!.boundingBox())!
  const at = (p: { x: number; z: number }) => ({ px: cv.x + (p.x + HALF + 0.5) / C * cv.width, py: cv.y + (p.z + HALF + 0.5) / C * cv.height })
  const L = () => o.evaluate(() => (window as W).__terrain?.layer?.()) as Promise<any>
  const click = async (p: { x: number; z: number }) => { const q = at(p); await o.mouse.move(q.px - 2, q.py); await o.mouse.move(q.px, q.py); await sleep(400); const tag = await o.$eval('[data-testid="water-level-tag"]', e => e.textContent ?? '').catch(() => ''); await o.mouse.down(); await sleep(120); await o.mouse.up(); await sleep(600); return tag }
  const cellsOf = (lay: any) => (lay?.water?.dash ?? {}) as Record<string, number>
  const g = (lay: any) => (lay?.tiles?.dash ?? {}) as Record<string, number>
  const lo = (G: Record<string, number>, k: number) => { const i = k % C, j = (k - i) / C; return Math.min(...[[i, j], [i + 1, j], [i, j + 1], [i + 1, j + 1]].map(([a, b]) => (G[String(b * N + a)] ?? 0))) }
  const ctr = (k: number) => { const i = k % C, j = (k - i) / C; return { x: i + 0.5 - HALF, z: j + 0.5 - HALF } }
  // 1. the bowl
  const l0 = await L(), G0 = g(l0), bottom = (G0[String(vid(BOWL.x, BOWL.z))] ?? 0) / 10
  const tag1 = await click(BOWL)
  const l1 = await L(), W1 = cellsOf(l1)
  const nw = Object.entries(W1).filter(([k]) => !(k in cellsOf(l0)))
  const vals = [...new Set(nw.map(([, v]) => v))], lv = vals[0]
  const outside = nw.filter(([k]) => { const c = ctr(+k); return Math.hypot(c.x - BOWL.x, c.z - BOWL.z) > 9 }).length
  let dry = 0, inBowl = 0
  for (let k = 0; k < C * C; k++) { const c = ctr(k); if (Math.hypot(c.x - BOWL.x, c.z - BOWL.z) > 9) continue; if (lo(G0, k) < lv) { inBowl++; if (!(String(k) in W1)) dry++ } }
  console.log(`   bowl: bottom ${bottom.toFixed(1)} m, tag '${tag1}', ${nw.length} new cells at ${vals.map(v => v / 10)} m`)
  ok(bottom < -1.5, `1a. the Lower brush dug a bowl (${bottom.toFixed(1)} m deep)`)
  ok(tag1.startsWith('fills the hollow'), `1b. hovering the bowl, the tag says the click fills it ('${tag1}')`)
  ok(nw.length >= 60 && vals.length === 1 && lv <= 1 && lv > bottom * 10, `1c. ONE click fills the bowl with one flat sheet (${nw.length} cells at ${vals.map(v => v / 10).join(',')} m; a brush dab would be ~78 cells at ${(bottom + 1).toFixed(1)} m)`)
  ok(outside === 0, `1d. no water outside the bowl's rim (${outside} cells over 9 m out)`)
  ok(dry === 0 && inBowl === nw.length, `1e. every cell of the bowl under the sheet is wet (${inBowl} under, ${dry} left dry)`)
  await o.screenshot({ path: `${out}/1-bowl-2d.png` })
  // 2. the trench open to the edge: the brush, not a flood
  const tGround = (G0[String(vid(TRENCH.x, TRENCH.z))] ?? 0) / 10
  const tag2 = await click(TRENCH)
  const l2 = await L(), n2 = Object.entries(cellsOf(l2)).filter(([k, v]) => W1[k] !== v), v2 = [...new Set(n2.map(([, v]) => v))]
  ok(tGround < -0.5 && n2.length > 0 && n2.length <= 100 && v2.length === 1 && tag2.startsWith(`water ${(v2[0] / 10).toFixed(1)} m · 1.0 m deep`), `2. a trench open to the edge (${tGround.toFixed(1)} m): the brush disc at the cursor's ground + 1 m, no flood (${n2.length} cells at ${v2.map(v => v / 10)} m; tag '${tag2}')`)
  // 3. New pool, then flat sand: the brush at 1.0 m
  await o.click('[data-testid="water-level-reset"]').catch(() => {}); await sleep(300)
  const tag3 = await click(FLAT)
  const l3 = await L(), W2 = cellsOf(l2), n3 = Object.entries(cellsOf(l3)).filter(([k, v]) => W2[k] !== v), v3 = [...new Set(n3.map(([, v]) => v))]
  ok(n3.length >= 50 && n3.length <= 100 && v3.length === 1 && v3[0] === 10, `3. flat sand: the brush disc at 1.0 m, no flood (${n3.length} cells at ${v3.map(v => v / 10)} m; tag '${tag3}')`)
  // 4. Fly + Play draw the bowl
  const wetBowl = inBowl
  await o.click('[data-testid="view-fly"]'); await sleep(4000)
  const fly = await o.evaluate(() => (window as W).__builderFly?.dashWater?.() ?? 0) as number
  await o.evaluate((b) => { const f = (window as W).__builderFly; f?.lookAt?.(b.x, b.z) }, BOWL).catch(() => {})
  await o.screenshot({ path: `${out}/4-fly.png` })
  ok(fly >= wetBowl, `4a. Fly draws the filled bowl (${fly} wet cells drawn, bowl ${wetBowl})`)
  await o.click('[data-testid="dash-play"]'); await sleep(2500)
  const play = await o.evaluate(() => (window as W).__dashPlay?.water ?? 0) as number
  await o.screenshot({ path: `${out}/4-play.png` })
  ok(play >= wetBowl, `4b. Play draws the filled bowl (${play} wet cells, bowl ${wetBowl})`)
  const h1 = hash(await real())
  ok(h0 === h1, `5. the real 'dash' store is untouched (${h0} -> ${h1})`)
  ok(errs.length === 0, `6. no page errors (${errs.slice(0, 2).join(' | ')})`)
} finally { await br.close() }
console.log(fails ? `FAIL ${fails} · shots ${out}` : `ALL PASS · shots ${out}`)
process.exit(fails ? 1 : 0)
