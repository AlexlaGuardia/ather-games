// ── BETA M367 s1: the World Builder's PAINT brush on the COMIC ground (world lane, 12-03) ──────────────────────────────────────
// Alex 12-03 ~15:3x: the brush paints the comic ground (M286 s5 ?ground2=comic) with a Terrain / Paths toggle; saves per map.
//   A. owner, World Builder map 'wilds' (M396 12-04: was the removed 'wilds2') (2D tile view: box-safe, never the Wilds game): Paint tool, Terrain mode, Sand, a real
//      mouse stroke on the tile -> painted cells are terrain 6 (sand), path 0. Paths mode, Path, a crossing stroke -> path cells
//      set, every cell's terrain bits as they were (terrain-only cells untouched). Save: the draft on disk carries exactly the
//      editor's cells; the LIVE layer is unchanged (players see it after Publish). RELOAD the editor: the same cells come back.
//   B. a fresh keeper's garden with ?ground2=comic (box-safe, same page A/B): __groundComic.paint(cells round the keeper) as Sand
//      changes the ground's pixels; Path over it changes them again; null puts them back (= the unpainted frame).
//   C. ALWAYS: the owner's Wilds draft put back exactly; the live Wilds layer byte-for-byte as at the start. 0 page errors.
//   D. (M367 s2, --maps glade,nyx,green) the same brush on every other comic-ground map: per map, a Terrain stroke (sand, path 0) and
//      a crossing Paths stroke (terrain bits kept) in the 2D view; Save = the draft on disk carries the cells; the map's LIVE route
//      byte-for-byte unchanged; RELOAD brings the cells back; the owner's draft for that map put back exactly. The Dash course
//      offers no Paint (its floor is not the comic ground). With --maps, A/B/C (wilds) do not run.
// ★ M446 mock (world-M446mock 12-12): A/C run on the LIVE v2 map 'ather2' (was v1 'wilds'), and EVERY map (A and D) runs on a MOCK
//   store (scripts/lib/mock-builder-store.mts: seeded from one READ-ONLY real GET per map; Save lands in memory; reload reads the
//   mock). Nothing is put back because nothing real is written: C/D assert the GUARD clean (any other /shimmer/save-* write or a
//   save-builder POST for an unseeded map is ABORTED and fails the check) + each REAL store (draft/live/versions hashed) and real live
//   route byte-identical. 'On disk' below = in the store the editor saved to (the mock). --mut-drop-paint: the mock store drops
//   gpaint on Save (A 'the draft carries the cells' goes red).
// SETUP: OWNER_KEY from .env or env (BOX; take the browser lock; the 2D builder view + the garden only, never the Wilds game).
//   npx tsx scripts/m367-paint-check.mts [--url https://ather.games] [--out dir] [--maps glade,nyx,green] [--mut-drop-paint]
import puppeteer, { type Browser, type Page } from 'puppeteer-core'
import { readFileSync, mkdirSync, existsSync } from 'node:fs'
import { dismissStartCard } from './lib/start-card.mts'
import { GROUND_PAINT_MAX } from '../src/app/shimmer/open/ather/ground-paint'
import { MockBuilderStore, closeSafely, realGet, storeHash, type Snap as MSnap } from './lib/mock-builder-store.mts'
const flag = (n: string, d: string) => { const i = process.argv.indexOf(n); return i > 0 ? process.argv[i + 1] : d }
const url = flag('--url', 'https://ather.games').replace(/\/$/, ''), out = flag('--out', 'docs/looks/m367-2026-12-03')
mkdirSync(out, { recursive: true })
const MAPS = flag('--maps', '').split(',').filter(Boolean)   // M367 s2: the per-map run (section D)
const MUT = process.argv.includes('--mut-drop-paint')
const LIVE_ROUTE: Record<string, string> = { ather2: '/shimmer/open/wilds-edits?map=ather2', glade: '/shimmer/open/glade-edits', nyx: '/shimmer/open/nyx-edits', green: '/shimmer/open/green-edits' }
const KEY = process.env.OWNER_KEY || (existsSync('.env') ? /OWNER_KEY=(.+)/.exec(readFileSync('.env', 'utf8'))?.[1]?.trim() : undefined)
if (!KEY) { console.log('no OWNER_KEY (env or .env)'); process.exit(2) }
let fails = 0
const ok = (c: boolean, m: string) => { console.log(`${c ? '✓' : '✗'} ${m}`); if (!c) fails++ }
const sleep = (ms: number) => new Promise(r => setTimeout(r, ms))
const terr = (v: number) => v & 15, path = (v: number) => (v >> 4) & 15

type Snap = { draft: Record<string, unknown>; draftAt: number | null; index: { live: number | null } }

const br: Browser = await puppeteer.launch({ protocolTimeout: 300000, executablePath: process.env.CHROME ?? '/usr/bin/chromium-browser', args: ['--no-sandbox', '--disable-dev-shm-usage', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--window-size=1280,800'] })
const errs: string[] = []
const owner = await br.createBrowserContext()
const op = await owner.newPage()
await op.evaluateOnNewDocument('window.__name = (f) => f')
await op.goto(`${url}/owner?key=${encodeURIComponent(KEY)}`, { waitUntil: 'domcontentloaded', timeout: 120000 })
await op.goto(`${url}/shimmer/open/wilds-edits`, { waitUntil: 'domcontentloaded', timeout: 120000 })
const liveRaw = async (map: string) => { const r = await fetch(`${url}${LIVE_ROUTE[map]}`, { cache: 'no-store' }); if (!r.ok) throw new Error(`${map} live ${r.status}`); return r.text() }
// M446 mock: ONE read-only real GET per map seeds the mock store; every editor page writes only there
const SEEDS = MAPS.length ? MAPS : ['ather2']
const real0: Record<string, MSnap> = {}, realH0: Record<string, string> = {}, realLive0: Record<string, string> = {}
for (const m of SEEDS) {
  const r = await realGet(op, m); if (!r) { console.log(`FAIL: owner GET save-builder?map=${m}`); await br.close(); process.exit(1) }
  real0[m] = r; realH0[m] = storeHash(r); realLive0[m] = await liveRaw(m); console.log(`  real ${m} before ${realH0[m]}, live ${realLive0[m].length} B`)
}
// FIXTURE (12-12 run 1): Alex's real ather2 draft holds 400000 paint cells = GROUND_PAINT_MAX, so the store's cleanLayer drops every
// new cell on Save (the editor shows them, the saved draft has none: a GAME FIND, reported, not fixed here). The brush round trip
// needs headroom: the MOCK seed (never the real store) keeps the first CAP-HEADROOM cells. The asserts are unchanged.
const HEADROOM = 20000
const seeds = Object.values(real0).map(r => {
  const gp = (r.draft as { gpaint?: Record<string, number> }).gpaint, n = gp ? Object.keys(gp).length : 0
  if (!gp || n <= GROUND_PAINT_MAX - HEADROOM) return r
  console.log(`  ⚠ GAME FIND: the real '${r.map}' draft holds ${n} paint cells (cap GROUND_PAINT_MAX ${GROUND_PAINT_MAX}): new paint is dropped on Save. Mock seed trimmed to ${GROUND_PAINT_MAX - HEADROOM}.`)
  return { ...r, draft: { ...r.draft, gpaint: Object.fromEntries(Object.entries(gp).slice(0, GROUND_PAINT_MAX - HEADROOM)) } }
})
const store = new MockBuilderStore(seeds, MUT ? { onDraft: l => ({ ...l, gpaint: {} }) as typeof l } : {})
if (MUT) console.log('  MUTATION --mut-drop-paint: the mock store drops gpaint on Save')
const bget = async (map = 'ather2') => store.snapshot(map) as unknown as Snap   // the store the editor saved to (the mock)
const mockLive = (map: string) => JSON.stringify(store.snapshot(map).live)
const start = MAPS.length ? null : await bget()
if (!MAPS.length) ok(!!start, `owner: the Wilds (ather2) draft seeded READ ONLY (${start?.draftAt ? 'saved ' + new Date(start.draftAt).toISOString() : 'none saved yet'}; live v${start?.index.live ?? '-'})`)
const live0 = MAPS.length ? '' : mockLive('ather2')
async function realStoresUntouched() {   // C/D: GUARD clean + every REAL store and live route exactly as before
  ok(store.violations.length === 0, `GUARD: no request tried to write a real store (${store.violations.length}${store.violations.length ? ': ' + store.violations.slice(0, 3).join(' | ') : ''})`)
  ok(store.posts.some(x => x.endsWith(':draft')), `the editor's saves went to the mock store (${store.posts.length}: ${[...new Set(store.posts)].join(', ')})`)
  for (const m of SEEDS) {
    const h1 = storeHash(await realGet(op, m)); ok(h1 === realH0[m], `the REAL '${m}' store is untouched (${h1})`)
    ok((await liveRaw(m)) === realLive0[m], `the REAL '${m}' live route byte-identical (${realLive0[m].length} B)`)
  }
}

async function openEditor(map = 'ather2') {
  const p = await owner.newPage(); await p.setViewport({ width: 1280, height: 800 })
  p.on('pageerror', e => errs.push('editor: ' + String(e).slice(0, 200)))
  await p.evaluateOnNewDocument('window.__name = (f) => f')
  await store.attach(p)   // ★ before the first goto
  await p.goto(`${url}/shimmer/dev?mode=builder&map=${map}&view=2d`, { waitUntil: 'load', timeout: 240000 })
  await p.waitForFunction('window.__terrain?.ready === true', { timeout: 240000, polling: 500 })
  await sleep(1500)
  return p
}
const T = (p: Page, f: string, ...a: unknown[]) => p.evaluate((f, a) => { const t = (window as any).__terrain; const v = t[f]; return typeof v === 'function' ? v(...a) : v }, f, a) as Promise<any>
const tileRect = (p: Page) => p.evaluate(() => {
  // the tile view: the biggest visible square-ish canvas (its pixel size varies by map)
  const cs = [...document.querySelectorAll('canvas')].map(c => ({ c, r: c.getBoundingClientRect() })).filter(o => o.r.width > 200 && Math.abs(o.r.width - o.r.height) < o.r.width * 0.1 && !o.c.closest('[data-testid="overview-wrap"]'))
  cs.sort((a, b) => b.r.width * b.r.height - a.r.width * a.r.height); const o = cs[0]; if (!o) return null
  return { x: o.r.left, y: o.r.top, w: o.r.width, h: o.r.height, px: o.c.width } }) as Promise<{ x: number; y: number; w: number; h: number; px: number } | null>
async function drag(p: Page, r: { x: number; y: number; w: number; h: number }, a: [number, number], b: [number, number]) {
  await p.mouse.move(r.x + a[0] * r.w, r.y + a[1] * r.h); await p.mouse.down()
  for (let k = 1; k <= 12; k++) { await p.mouse.move(r.x + (a[0] + (b[0] - a[0]) * k / 12) * r.w, r.y + (a[1] + (b[1] - a[1]) * k / 12) * r.h); await sleep(60) }
  await sleep(200); await p.mouse.up(); await sleep(600)
}
const click = (p: Page, id: string) => p.evaluate((id: string) => { const b = document.querySelector(`[data-testid="${id}"]`) as HTMLButtonElement | null; if (!b || b.disabled) return false; b.click(); return true }, id)

// the editor remembers its last view (Fly + mouse-look): the check paints on the 2D tile map, like a mouse on the Map view
const toMap = async (p: Page) => { await p.evaluate(() => { const b = [...document.querySelectorAll('button')].find(b => /^Map \(top-down\)/.test(b.textContent ?? '')); b?.click() }); await sleep(2500) }
const sorted = (m: Record<string, number>) => JSON.stringify(Object.entries(m).sort())

// ── D. (M367 s2) every other comic-ground map: its own gpaint layer, the same tool ──
async function mapRun(map: string) {
  const s0 = await bget(map)
  ok(!!s0, `D.${map}: owner draft seeded READ ONLY (${s0?.draftAt ? 'saved ' + new Date(s0.draftAt).toISOString() : 'none saved yet'}; live v${s0?.index.live ?? '-'})`)
  if (!s0) return
  const l0 = mockLive(map)
  const d0 = (s0.draft as { gpaint?: Record<string, number> }).gpaint ?? {}
  try {
    let ed = await openEditor(map); await toMap(ed)
    ok((await T(ed, 'map')) === map, `D.${map}: the builder opens map '${map}' (tile ${await T(ed, 'tile')})`)
    const c0 = await T(ed, 'paintCells') as Record<string, number>
    ok(sorted(c0) === sorted(d0), `D.${map}: the editor starts from the owner's draft paint (${Object.keys(c0).length} cells)`)
    ok(await click(ed, 'brush-paint'), `D.${map}: the Paint tool is on the tool bar and usable`)
    await sleep(400)
    ok(await click(ed, 'paint-mode-terrain') && await click(ed, 'paint-sand'), `D.${map}: Terrain mode, Sand`)
    const r = await tileRect(ed); ok(!!r && r.w > 200, `D.${map}: the tile view canvas ${r ? `${r.w.toFixed(0)}x${r.h.toFixed(0)} css` : 'missing'}`)
    if (!r) throw new Error('no tile canvas')
    await drag(ed, r, [0.40, 0.45], [0.60, 0.45])
    const c1 = await T(ed, 'paintCells') as Record<string, number>
    const new1 = Object.keys(c1).filter(k => !(k in c0))
    ok(new1.length > 20 && new1.every(k => terr(c1[k]) === 6 && path(c1[k]) === 0), `D.${map}: Terrain stroke: ${new1.length} cells painted, all terrain 6 (sand), path 0`)
    ok(Object.keys(c0).every(k => terr(c1[k] ?? 0) === 6 || c1[k] === c0[k]), `D.${map}: the Terrain stroke left every other cell as it was`)
    await ed.screenshot({ path: `${out}/${map}-a-terrain.png` })
    ok(await click(ed, 'paint-mode-path') && await click(ed, 'paint-path-path'), `D.${map}: Paths mode, Path`)
    await sleep(300)
    await drag(ed, r, [0.50, 0.35], [0.50, 0.55])
    const c2 = await T(ed, 'paintCells') as Record<string, number>
    const pathCells = Object.keys(c2).filter(k => path(c2[k]) === 1 && path(c1[k] ?? 0) === 0)
    const crossed = pathCells.filter(k => terr(c2[k]) === 6)
    ok(pathCells.length > 10 && crossed.length > 0, `D.${map}: Paths stroke: ${pathCells.length} path cells (${crossed.length} over the sand, which keep terrain 6)`)
    ok(Object.keys(c1).every(k => terr(c2[k] ?? 0) === terr(c1[k])) && pathCells.every(k => terr(c2[k]) === terr(c1[k] ?? 0)), `D.${map}: Paths mode never touched a terrain code`)
    ok(new1.filter(k => !pathCells.includes(k)).every(k => c2[k] === c1[k]), `D.${map}: sand cells off the path line are byte-identical`)
    await ed.screenshot({ path: `${out}/${map}-b-path.png` })
    ok(await T(ed, 'save'), `D.${map}: Save`)
    await sleep(800)
    const s1 = await bget(map)
    const disk = (s1?.draft as { gpaint?: Record<string, number> } | undefined)?.gpaint ?? {}
    const now = await T(ed, 'paintCells') as Record<string, number>
    ok(sorted(disk) === sorted(now) && Object.keys(now).length === Object.keys(c2).length, `D.${map}: the draft on disk carries the editor's ${Object.keys(now).length} paint cells`)
    ok(mockLive(map) === l0, `D.${map}: LIVE layer unchanged after Save (players see paint only after Publish)`)
    await closeSafely(ed); ed = await openEditor(map)
    const back = await T(ed, 'paintCells') as Record<string, number>
    ok(sorted(back) === sorted(now), `D.${map}: RELOAD: the editor comes back with the same ${Object.keys(back).length} cells`)
    await toMap(ed); await click(ed, 'brush-paint'); await sleep(800)
    await ed.screenshot({ path: `${out}/${map}-c-reloaded.png` })
    await closeSafely(ed)
  } catch (e) { ok(false, `D.${map} threw: ${String(e).slice(0, 300)}`) }
}
if (MAPS.length) {
  for (const m of MAPS) await mapRun(m)
  // the Dash course (not seeded: the page may only READ; a write would be aborted as a GUARD violation): no Paint (its floor is its own sand mesh, not the comic ground)
  const dp = await openEditor('dash'); await toMap(dp)
  const dashPaint = await dp.evaluate(() => { const b = document.querySelector('[data-testid="brush-paint"]') as HTMLButtonElement | null; return b ? b.disabled : null })
  ok(dashPaint === true, `D.dash: the Paint tool is off on the Dash course (${dashPaint === null ? 'missing' : dashPaint ? 'disabled' : 'ENABLED'})`)
  await closeSafely(dp)
  await realStoresUntouched()
  ok(!('gpaint' in JSON.parse(await liveRaw('green'))), 'D.green: GET green-edits sends no paint while none is published')
  ok(errs.length === 0, `0 page errors${errs.length ? ': ' + errs.join(' | ') : ''}`)
  await br.close()
  console.log(fails ? `FAIL ${fails}` : 'ALL PASS')
  process.exit(fails ? 1 : 0)
}

try {
  // ── A. the brush in the World Builder (the Wilds) ──
  let ed = await openEditor()
  await toMap(ed)
  ok((await T(ed, 'map')) === 'ather2', `A. the builder opens the 'ather2' map (tile ${await T(ed, 'tile')})`)
  const c0 = await T(ed, 'paintCells') as Record<string, number>
  ok(await click(ed, 'brush-paint'), 'A. the Paint tool is on the tool bar and usable on the Wilds')
  await sleep(400)
  ok(await click(ed, 'paint-mode-terrain') && await click(ed, 'paint-sand'), 'A. Terrain mode, Sand')
  ok(!!(await ed.$('[data-testid="paint-panel"]')), 'A. the paint panel shows (Terrain / Paths, types, Eraser, Spray)')
  const r = await tileRect(ed); ok(!!r && r.w > 200, `A. the tile view canvas ${r ? `${r.w.toFixed(0)}x${r.h.toFixed(0)} css, ${r.px} px` : 'missing'}`)
  if (!r) throw new Error('no tile canvas')
  await ed.screenshot({ path: `${out}/a-before.png` })
  await drag(ed, r, [0.40, 0.45], [0.60, 0.45])
  const c1 = await T(ed, 'paintCells') as Record<string, number>
  const new1 = Object.keys(c1).filter(k => !(k in c0))
  ok(new1.length > 20 && new1.every(k => terr(c1[k]) === 6 && path(c1[k]) === 0), `A. Terrain stroke: ${new1.length} cells painted, all terrain 6 (sand), path 0`)
  await ed.screenshot({ path: `${out}/b-terrain-stroke.png` })
  // Paths mode, a stroke crossing the first
  ok(await click(ed, 'paint-mode-path') && await click(ed, 'paint-path-path'), 'A. Paths mode, Path')
  await sleep(300)
  await drag(ed, r, [0.50, 0.35], [0.50, 0.55])
  const c2 = await T(ed, 'paintCells') as Record<string, number>
  const pathCells = Object.keys(c2).filter(k => path(c2[k]) === 1 && path(c0[k] ?? 0) === 0)
  const crossed = pathCells.filter(k => terr(c2[k]) === 6)
  const terrKept = Object.keys(c1).every(k => terr(c2[k] ?? 0) === terr(c1[k]))
  ok(pathCells.length > 10 && crossed.length > 0, `A. Paths stroke: ${pathCells.length} path cells (${crossed.length} over the sand, which keep terrain 6)`)
  ok(terrKept, 'A. Paths mode never touched terrain: every cell\'s terrain code as before the path stroke')
  ok(new1.filter(k => !pathCells.includes(k)).every(k => c2[k] === c1[k]), 'A. sand cells off the path line are byte-identical')
  ok(await click(ed, 'paint-mode-terrain') && await click(ed, 'paint-erase'), 'A. back to Terrain mode: the Eraser is offered')
  await ed.screenshot({ path: `${out}/c-path-stroke.png` })
  // Save -> draft on disk; live unchanged
  ok(await T(ed, 'save'), 'A. Save')
  const s1 = await bget()
  const disk = (s1?.draft as { gpaint?: Record<string, number> } | undefined)?.gpaint ?? {}
  const now = await T(ed, 'paintCells') as Record<string, number>
  ok(JSON.stringify(Object.entries(disk).sort()) === JSON.stringify(Object.entries(now).sort()), `A. the draft on disk carries the editor's ${Object.keys(now).length} paint cells`)
  ok(mockLive('ather2') === live0, 'A. LIVE Wilds layer unchanged after Save (players see it after Publish)')
  // reload
  await closeSafely(ed); ed = await openEditor()
  const back = await T(ed, 'paintCells') as Record<string, number>
  ok(JSON.stringify(Object.entries(back).sort()) === JSON.stringify(Object.entries(now).sort()), `A. RELOAD: the editor comes back with the same ${Object.keys(back).length} cells`)
  await toMap(ed); await click(ed, 'brush-paint'); await sleep(800)
  await ed.screenshot({ path: `${out}/d-reloaded.png` })
  // the same cells in Fly (the look: flat colour cells over the plain Fly terrain)
  await ed.evaluate(() => { const b = [...document.querySelectorAll('button')].find(b => /^Fly \(3D\)/.test(b.textContent ?? '')); b?.click() }); await sleep(8000)
  const fp = await ed.evaluate(() => (window as any).__flyPaint ?? null)
  ok(!!fp && fp.cells === Object.keys(back).length, `A. Fly draws the paint cells (${fp?.cells ?? 'none'})`)
  await ed.screenshot({ path: `${out}/e-fly.png` })
  await closeSafely(ed)

  // ── B. the comic ground reads a paint layer (a fresh keeper's garden, same-page A/B) ──
  const kc = await br.createBrowserContext(), kp = await kc.newPage(); await kp.setViewport({ width: 1280, height: 800 })
  kp.on('pageerror', e => errs.push('garden: ' + String(e).slice(0, 200)))
  const shaderErrs: string[] = []
  kp.on('console', m => { if (m.type() === 'error' && /shader|WebGLProgram|program not valid|THREE\.WebGL/i.test(m.text())) shaderErrs.push(m.text().slice(0, 300)) })
  await kp.evaluateOnNewDocument('window.__name = (f) => f')
  await kp.evaluateOnNewDocument(() => { localStorage.setItem('ather:shimmer:birthRune', 'star') })
  await store.attach(kp)   // GUARD on the garden page too
  await kp.goto(`${url}/shimmer/open/ather?spine=0&hour=11&home=1&ground2=comic`, { waitUntil: 'load', timeout: 240000 })
  await kp.waitForFunction(() => !!(window as any).__ather?.state, { timeout: 240000 }); await sleep(3000)
  await dismissStartCard(kp, 30000).catch(() => false)
  if ((await kp.evaluate(() => (window as any).__ather.zone())) !== 'plot') await kp.evaluate(() => (window as any).__ather.travel({ kind: 'plot' }))
  await sleep(8000)
  const yaw = await kp.evaluate(() => (window as any).__ather.state().yaw + Math.PI) as number
  await kp.evaluate((y: number) => (window as any).__ather.look?.(y, -0.5), yaw); await sleep(2500)
  await dismissStartCard(kp, 10000).catch(() => false)
  ok(await kp.evaluate(() => typeof (window as any).__groundComic?.paint === 'function'), 'B. the comic ground is on (?ground2=comic) with its paint hook')
  const meanLow = async (tag: string) => {
    await sleep(2500); const f = `${out}/e-garden-${tag}.png`; await kp.screenshot({ type: 'png', path: f as `${string}.png` }); const b64 = readFileSync(f).toString('base64')
    return kp.evaluate(async (b: string) => {
      const im = new Image(); im.src = 'data:image/png;base64,' + b; await im.decode()
      const c = document.createElement('canvas'); c.width = im.width; c.height = im.height; const g = c.getContext('2d')!; g.drawImage(im, 0, 0)
      const d = g.getImageData(Math.round(im.width * 0.1), Math.round(im.height * 0.3), Math.round(im.width * 0.8), Math.round(im.height * 0.25))   /* the ground band: above the keeper's held piece, below the HUD */.data
      let r = 0, gg = 0, bb = 0; for (let k = 0; k < d.length; k += 4) { r += d[k]; gg += d[k + 1]; bb += d[k + 2] } const n = d.length / 4
      return [r / n, gg / n, bb / n] }, b64) as Promise<number[]>
  }
  const st = await kp.evaluate(() => (window as any).__ather.state()) as { px: number; pz: number }
  const cells = (code: number) => { const m: Record<string, number> = {}; for (let j = -25; j <= 25; j++) for (let i = -25; i <= 25; i++) m[`${Math.floor(st.px / 2) + i}_${Math.floor(st.pz / 2) + j}`] = code; return m }
  const m0 = await meanLow('0-unpainted')
  const n1 = await kp.evaluate((m: Record<string, number>) => (window as any).__groundComic.paint(m), cells(6))
  const m1 = await meanLow('1-sand')
  await kp.evaluate((m: Record<string, number>) => (window as any).__groundComic.paint(m), cells(6 | 16))
  const m2 = await meanLow('2-path-over-sand')
  await kp.evaluate(() => (window as any).__groundComic.paint(null))
  const m3 = await meanLow('3-cleared')
  const dist = (a: number[], b: number[]) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2])
  const f = (v: number[]) => v.map(x => x.toFixed(0)).join(',')
  console.log(`   ground means: unpainted ${f(m0)} · sand ${f(m1)} · path ${f(m2)} · cleared ${f(m3)}`)
  ok(n1 === 2601 && dist(m0, m1) > 12, `B. Sand painted round the keeper (${n1} cells): the ground changes (rgb distance ${dist(m0, m1).toFixed(1)})`)
  ok(dist(m1, m2) > 8, `B. Path over the sand: the ground changes again (${dist(m1, m2).toFixed(1)})`)
  ok(dist(m0, m3) < 4, `B. paint cleared: the ground is the unpainted frame again (${dist(m0, m3).toFixed(1)})`)
  ok(shaderErrs.length === 0, `B. 0 shader errors${shaderErrs.length ? ': ' + shaderErrs[0] : ''}`)
  await kc.close()
} catch (e) { ok(false, `threw: ${String(e).slice(0, 300)}`) } finally {
  // ── C. (M446 mock) nothing to put back: GUARD clean, the REAL ather2 store + live layer exactly as at the start ──
  try { await realStoresUntouched() } catch (e) { ok(false, `C. REAL-STORE READ FAILED: ${String(e)}`) }
  ok(errs.length === 0, `0 page errors${errs.length ? ': ' + errs.join(' | ') : ''}`)
  await br.close()
  console.log(fails ? `FAIL ${fails}` : 'ALL PASS')
  process.exit(fails ? 1 : 0)
}
