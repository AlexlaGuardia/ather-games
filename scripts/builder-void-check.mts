// ── WORLD BUILDER: THE VOID BRUSH (BETA M104, world lane, 11-23) ──────────────────────────────────────────────────────────────
// Alex 11-23: "an eraser to remove the lines that are marked for it.. a few areas that the voids dont make too much sense".
// The voids are generated (wilds-voids makeVoids); the builder's void brush stores erase/paint cells in the Wilds DRAFT layer
// (`voids`, void-edits.ts), applied over makeVoids everywhere voids are read. End to end:
//   A. a generated void strip P near the first tile (pure field, the same files the game reads), and a neck whose paint seals a
//      region (the pure guard, world/void-guard.ts)
//   B. owner opens ?mode=builder (the Wilds): P is void in the draft field, the tile view pixel there is void-dark
//   C. ERASE across P (the hook = the brush's own path): the draft field says ground at P, the tile re-parses and its pixel is not
//      void-dark, the ground at P stands at the rim (not the pit), the overview's void pixels in that tile drop; Save: LIVE UNCHANGED
//   D. (prod) PUBLISH: the public wilds-edits carries the voids; a fresh keeper walks across where the void was: never falls, ends on
//      the far side; the game's ground at P is the rim
//   E. PAINT over the sealing neck, Publish: REFUSED, the status names the zone, live unchanged (nothing written)
//      (s43: the seal = strokes over one region's open border, world/void-seal-pick, judged on draft + erase + paint MERGED)
//   G. (s43, prod) the REAL route's guard on ather2: POST action 'check' with the sealing voids -> 409 naming the zone; the real
//      draft's own voids -> 200 (a dry run of Publish's refusal: the route reads and writes nothing)
//   F. ALWAYS: the REAL store (draft + live + versions of ather2, glade, nyx) byte-for-byte as at the start. Brush disabled on the
//      Glade with its note. 0 page errors.
// ★ M446 s42: READ ONLY against prod (ather.games is Alex's live save): the editor opens the v2 Wilds (map=ather2) and every
//   save-builder call it makes is answered IN THE PAGE by a mock store (builder-fly's pattern): Save, Publish and the 409 land
//   there, never on the real draft / live layer. The keeper tab (D) is served the mock's published layer at WILDS_EDITS_URL (the
//   zone-wilds-nyx scratch-layer pattern). The mock refuses a publish the way the route does (voidGuard over the v2 data, 409 +
//   its message), so E tests the editor's handling of a refusal, NOT the route's guard. A safety net rolls the real map back if its
//   live version moved anyway (and fails).
// SETUP: OWNER_KEY from .env or env (BOX; take the browser lock).
//   npx tsx scripts/builder-void-check.mts [--url https://ather.games] [--out dir] [--local]   (--local: no publish, no keeper)
import puppeteer, { type Browser, type Page, type HTTPRequest } from 'puppeteer-core'
import { readFileSync, mkdirSync, existsSync } from 'node:fs'
import { makeVoids, type IndexLike } from '../src/app/shimmer/open/ather/wilds-voids'
import { paintVoids } from '../src/app/shimmer/open/ather/void-edits'
import { voidGuard } from '../src/app/shimmer/world/void-guard'
import { pickSeal } from '../src/app/shimmer/world/void-seal-pick'
import { withGlade, type Network } from '../src/app/shimmer/open/ather/network'
import { WILDS_DIR, WILDS_EDITS_URL } from './lib/wilds-data.mts'   // M446: the live (v2) Wilds data root
const flag = (n: string, d: string) => { const i = process.argv.indexOf(n); return i > 0 ? process.argv[i + 1] : d }
const url = flag('--url', 'https://ather.games'), out = flag('--out', '/tmp/builder-void-check'), LOCAL = process.argv.includes('--local')
mkdirSync(out, { recursive: true })
const KEY = process.env.OWNER_KEY || (existsSync('.env') ? /OWNER_KEY=(.+)/.exec(readFileSync('.env', 'utf8'))?.[1]?.trim() : undefined)
if (!KEY) { console.log('no OWNER_KEY (env or .env)'); process.exit(2) }
let fails = 0
const ok = (c: boolean, m: string) => { console.log(`${c ? '✓' : '✗'} ${m}`); if (!c) fails++ }
const sleep = (ms: number) => new Promise(r => setTimeout(r, ms))

// ── A. the pure picks ──
const index = JSON.parse(readFileSync(WILDS_DIR + 'tiles.json', 'utf8')) as IndexLike & { tiles: { name: string; tx: number; ty: number }[] }
const net = withGlade(JSON.parse(readFileSync(WILDS_DIR + 'network-s1.json', 'utf8')) as Network)
const V0 = makeVoids(index, net)
// M446 s42: v2's first-wilds has no generated voids at all: the strip is picked on the nearest tile that has one (first-wilds first,
// then by distance from the origin); P is in WORLD coords, the tile's centre is (tx, ty) * 1000
let P: { x: number; z: number; ax: number; az: number } | null = null, PT = { name: 'first-wilds', tx: 0, ty: 0 }
for (const t of [...index.tiles].sort((a, b) => Math.hypot(a.tx, a.ty) - Math.hypot(b.tx, b.ty) || a.name.localeCompare(b.name))) {
  if (P) break
  if (!existsSync(WILDS_DIR + t.name + '.bin')) continue
  const raw = new Int16Array(readFileSync(WILDS_DIR + t.name + '.bin').buffer.slice(0)), ox = t.tx * 1000, oz = t.ty * 1000
  const n = Math.round(Math.sqrt(raw.length)), rawAt = (x: number, z: number) => raw[Math.round((z - oz + 500) / (1000 / (n - 1))) * n + Math.round((x - ox + 500) / (1000 / (n - 1)))] / 10
  PT = t
  for (let z = oz - 420; z <= oz + 420 && !P; z += 6) for (let x = ox - 420; x <= ox + 420 && !P; x += 6) {
  if (V0.weight(x, z) < 1 || V0.crossingNear(x, z, 150)) continue
  for (const [ax, az] of [[1, 0], [0, 1]]) {
    const a = { x: x - ax * 34, z: z - az * 34 }, b = { x: x + ax * 34, z: z + az * 34 }
    if (V0.weight(a.x, a.z) === 0 && V0.weight(b.x, b.z) === 0 && !V0.protectedAt(a.x, a.z) && Math.min(rawAt(a.x, a.z), rawAt(b.x, b.z), rawAt(x, z)) > 8
      && Math.abs(rawAt(a.x, a.z) - rawAt(b.x, b.z)) < 6 && V0.regionAt(a.x, a.z) !== V0.regionAt(b.x, b.z)) { P = { x, z, ax, az }; break }
  }
  }
}
ok(!!P, `A. a generated void strip: ${P ? `on ${PT.name}, (${P.x}, ${P.z}) across ${P.ax ? 'x' : 'z'}` : 'none on any tile'}`)
// M446 s42: the seal is judged on the voids the editor will hold at E: the draft's own cells + C's erase at P + the seal's paint.
// ★ M446 s43: MERGED the way the editor merges a stroke (TerrainEditor voidStroke: mergeEdits(cur, paintVoids(cur, ...))).
// paintVoids returns only the stroke's DELTA: s42 judged the delta alone (32 cells of paint, no draft) and picked a neck the real
// draft (32.6k cells, the owner's erases open a 320 m seam beside it) does not seal -> E red 2 = a CHECK bug, not the game. The
// seal is now the shared world/void-seal-pick (strokes over a region's open border), and the same voids without it must pass.
let seal: { strokes: [number, number][]; r: number; zone: string; voids: Record<string, number> } | null = null
function pickSealOn(base: Record<string, number> | undefined) {
  const erased = { ...(base ?? {}), ...paintVoids(base as any, P!.x, P!.z, 40, -1) }
  const why0 = voidGuard(index, net, erased, 'ather2')
  console.log(`   pickSeal: base ${Object.keys(base ?? {}).length} cells, with the erase at P ${Object.keys(erased).length}; guard ${why0 ? 'REFUSES already: ' + why0 : 'passes'}`)
  if (why0) return
  const p = pickSeal(index, net, erased, 'ather2')
  if (p) seal = { strokes: p.strokes, r: p.r, zone: p.zone, voids: p.voids }
}
if (!P) process.exit(1)

type Maps = Record<string, Record<string, number>>
type LayerJ = { tiles?: Maps; water?: Maps; falls?: Maps; voids?: Record<string, number> }
interface Snap { draft: LayerJ; draftAt: number | null; live: LayerJ; index: { live: number | null; versions: { v: number; note: string; from?: number }[] }; state: string }
const pubRaw = async (m: string) => { const r = await fetch(url + (m === 'ather2' ? WILDS_EDITS_URL : `/shimmer/open/${m}-edits`), { cache: 'no-store' }); if (!r.ok) throw new Error(`${m}-edits ${r.status}`); return r.text() }

const br: Browser = await puppeteer.launch({ protocolTimeout: 300000, executablePath: process.env.CHROME ?? '/usr/bin/chromium-browser', args: ['--no-sandbox', '--disable-dev-shm-usage', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] })
const errs: string[] = []
const owner = await br.createBrowserContext()
const op = await owner.newPage()
await op.evaluateOnNewDocument('window.__name = (f) => f')
await op.goto(`${url}/owner?key=${encodeURIComponent(KEY)}`, { waitUntil: 'domcontentloaded', timeout: 120000 })
await op.goto(`${url}/shimmer/open/wilds-edits`, { waitUntil: 'domcontentloaded', timeout: 120000 })
const bget = (map: string) => op.evaluate(async (m: string) => {
  for (let i = 0; i < 6; i++) { const r = await fetch(`/shimmer/save-builder?map=${m}`, { cache: 'no-store' }); if (r.ok) return r.json(); await new Promise(z => setTimeout(z, 1500)) }
  return null }, map) as Promise<Snap | null>
// M446 s39: the editor opens the v2 Wilds (builder map 'ather2'): snapshot, publish check and ROLLBACK must name that map, not v1 'wilds'
// (before, a prod run published on ather2 and rolled back 'wilds'). bpost sends { map: WM, ...body } as the page arg.
const WM = 'ather2'
const bpost = (body: Record<string, unknown>) => op.evaluate(async (b: Record<string, unknown>) => { const r = await fetch('/shimmer/save-builder', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(b) }); return { status: r.status, j: await r.json() } }, { map: WM, ...body }) as Promise<{ status: number; j: Snap & { error?: string } }>
const start = await bget(WM), gladeStart = await bget('glade'), nyxStart = await bget('nyx')
const idx0 = { ather2: JSON.stringify(start?.index), glade: JSON.stringify(gladeStart?.index), nyx: JSON.stringify(nyxStart?.index) }
ok(!!start && !!gladeStart && !!nyxStart, `owner: GET save-builder answers (wilds live v${start?.index.live ?? '-'}, ${start?.index.versions.length ?? '?'} versions)`)
if (!start || !gladeStart || !nyxStart) { await br.close(); process.exit(1) }
const liveRaw0 = { wilds: await pubRaw(WM), glade: await pubRaw('glade'), nyx: await pubRaw('nyx') }
const liveV0 = start.index.live
pickSealOn(start.draft.voids)
const SEAL = seal as unknown as NonNullable<typeof seal>
ok(!!SEAL, `A. paint strokes that seal a region, over the draft's voids + the erase at P: ${SEAL ? `${SEAL.strokes.length} strokes (r ${SEAL.r}) from (${SEAL.strokes[0]}) -> ${SEAL.zone}` : 'none'}`)
if (!SEAL) { await br.close(); process.exit(1) }
// ── the mock store (M446 s42): what the editor's save-builder calls see; the real store is never written ──
const mock = { draft: start.draft as LayerJ, draftAt: start.draftAt, live: liveRaw0.wilds, index: JSON.parse(JSON.stringify(start.index)) as Snap['index'] }
const mockSnap = (): Snap => ({ draft: mock.draft, draftAt: mock.draftAt, live: JSON.parse(mock.live), index: mock.index, state: 'mock' })
const posts: string[] = []
function mockReply(r: HTTPRequest) {
  const json = (status: number, j: unknown) => r.respond({ status, contentType: 'application/json', body: JSON.stringify(j) })
  if (r.method() !== 'POST') { const m = new URL(r.url()).searchParams.get('map'); if (m === WM) json(200, { map: WM, ...mockSnap() }); else r.continue(); return }
  const b = JSON.parse(r.postData() ?? '{}'); posts.push(`${b.map}:${b.action}`)
  if (b.map !== WM) { json(400, { error: `check mock: unexpected map ${b.map}` }); return }
  if (b.action === 'draft') { mock.draft = b.layer; mock.draftAt = Date.now(); json(200, { ok: true, map: WM, ...mockSnap() }); return }
  if (b.action === 'publish') {
    const why = mock.draft.voids ? voidGuard(index, net, mock.draft.voids as any, 'ather2') : ''
    console.log(`   mock publish: ${Object.keys(mock.draft.voids ?? {}).length} void cells, guard ${why ? 'REFUSES' : 'passes'}`)
    if (why) { json(409, { error: why, refused: 'voids' }); return }
    const v = Math.max(0, ...mock.index.versions.map(q => q.v)) + 1
    mock.live = JSON.stringify(mock.draft); mock.index = { live: v, versions: [...mock.index.versions, { v, note: String(b.note ?? '') }] }
    json(200, { ok: true, map: WM, ...mockSnap() }); return
  }
  json(400, { error: `check mock: action ${b.action} not mocked` })
}

let ed: Page | null = null
async function openEditor(qs = '', mockStore = true) {
  const p = await owner.newPage(); await p.setViewport({ width: 1280, height: 900 })
  p.on('pageerror', e => errs.push('editor: ' + String(e).slice(0, 200)))
  await p.evaluateOnNewDocument('window.__name = (f) => f')
  if (mockStore) await p.setRequestInterception(true)
  if (mockStore) p.on('request', (r: HTTPRequest) => { if (r.url().includes('/shimmer/save-builder')) mockReply(r); else r.continue() })
  await p.goto(`${url}/shimmer/dev?mode=builder${qs || `&map=${WM}`}`, { waitUntil: 'load', timeout: 240000 })
  await p.waitForFunction('window.__terrain?.ready === true', { timeout: 240000, polling: 500 })
  return p
}
const T = (p: Page, f: string, ...a: unknown[]) => p.evaluate((f, a) => { const t = (window as any).__terrain; const v = t[f]; return typeof v === 'function' ? v(...a) : v }, f, a) as Promise<any>
const tilePx = (p: Page, x: number, z: number) => p.evaluate((x: number, z: number) => {
  const c = [...document.querySelectorAll('canvas')].find(c => c.width === c.height && c.width > 200 && c.width < 300) as HTMLCanvasElement | undefined; if (!c) return null
  const t = (window as any).__terrain, o = t.origin(), i = Math.round((x - o.x + 500) / (1000 / (c.width - 1))), j = Math.round((z - o.z + 500) / (1000 / (c.width - 1)))
  const d = c.getContext('2d')!.getImageData(i - 1, j - 1, 3, 3).data; let r = 0, g = 0, b = 0; for (let k = 0; k < d.length; k += 4) { r += d[k]; g += d[k + 1]; b += d[k + 2] } return [r / 9, g / 9, b / 9] }, x, z) as Promise<number[] | null>
const ovVoidPx = (p: Page) => p.evaluate(() => {   // void (NONE) pixels in the open tile's overview box
  const o = (window as any).__overview; if (!o) return -1
  const cs = [...document.querySelectorAll('[data-testid="overview-wrap"] canvas')] as HTMLCanvasElement[], c = cs[0]; if (!c) return -1
  const ctx = c.getContext('2d')!, d = ctx.getImageData(0, 0, c.width, c.height).data
  const t = (window as any).__terrain, name = t.tile, names: string[] = o.names(); if (!names.includes(name)) return -1
  // the open tile is lit amber; count NONE-coloured pixels across the whole canvas (only the open tile changes between reads)
  let nn = 0; for (let k = 0; k < d.length; k += 4) if (d[k] < 40 && d[k + 1] < 40 && d[k + 2] < 50 && d[k + 3] > 0) nn++
  return nn })
const lum = (c: number[] | null) => c ? 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2] : -1

try {
  // ── B. the draft field before ──
  ed = await openEditor()
  if (PT.name !== 'first-wilds') {
    await ed.select('select', PT.name)
    await ed.waitForFunction((t: string) => (window as any).__terrain?.tile === t && (window as any).__terrain?.ready === true, { timeout: 240000, polling: 300 }, PT.name)
    await sleep(1500)
  }
  ok((await T(ed, 'tile')) === PT.name && (await T(ed, 'map')) === WM, `B. the builder on the v2 Wilds (${await T(ed, 'map')}), tile ${await T(ed, 'tile')} (the strip's ${PT.name})`)
  const o = await T(ed, 'origin'), lx = P.x - o.x, lz = P.z - o.z
  const before = await T(ed, 'voidAt', lx, lz), pxB = await tilePx(ed, P.x, P.z), hB = await T(ed, 'heightAt', lx, lz), hRim = await T(ed, 'heightAt', lx - P.ax * 34, lz - P.az * 34)
  await sleep(4000); const ovB = await ovVoidPx(ed)
  ok(!!before && before.isVoid && before.w >= 0.99, `B. P is void in the draft field (w ${before?.w?.toFixed(2)}), ground ${hB?.toFixed(1)} m vs rim ${hRim?.toFixed(1)} m; tile pixel lum ${lum(pxB).toFixed(0)}`)
  await ed.screenshot({ path: `${out}/1-before.png` })

  // ── C. ERASE across P ──
  const rev0 = await T(ed, 'voidRev')
  ok(await T(ed, 'voidStroke', lx, lz, 40, -1), 'C. erase stroke (r 40) across P')
  await ed.waitForFunction((r: number) => (window as any).__terrain.voidRev > r && (window as any).__terrain.ready, { timeout: 120000, polling: 300 }, rev0)
  await sleep(1500)
  const after = await T(ed, 'voidAt', lx, lz), pxA = await tilePx(ed, P.x, P.z), hA = await T(ed, 'heightAt', lx, lz)
  ok(!!after && !after.isVoid && after.w === 0, `C. the draft field says ground at P (w ${after?.w})`)
  ok(Math.abs(hA - hRim) < 6 && hA > hB + 15, `C. the re-parsed tile: ground at P ${hA?.toFixed(1)} m stands at the rim (${hRim?.toFixed(1)} m), not the pit (${hB?.toFixed(1)} m)`)
  ok(lum(pxA) > lum(pxB) + 25, `C. tile view: P is no longer void-dark (lum ${lum(pxB).toFixed(0)} -> ${lum(pxA).toFixed(0)})`)
  await sleep(3000); const ovA = await ovVoidPx(ed)
  ok(ovB > 0 && ovA < ovB, `C. overview: void pixels ${ovB} -> ${ovA}`)
  await ed.screenshot({ path: `${out}/2-erased.png` })
  ok(await T(ed, 'save'), 'C. Save')
  const s1 = mockSnap()
  ok(!!s1.draft.voids && Object.keys(s1.draft.voids).length === await T(ed, 'voidCells'), `C. the saved draft (mock store) carries ${Object.keys(s1.draft.voids ?? {}).length} void cells`)
  ok(mock.live === liveRaw0.wilds && (await pubRaw(WM)) === liveRaw0.wilds, 'C. LIVE UNCHANGED after Save (mock + real: players see nothing until Publish)')

  // ── D. PUBLISH + a keeper walks across ──
  if (!LOCAL) {
    ok(await T(ed, 'publish', 'check: builder-void-check erase'), 'D. Publish (mock store)')
    const L = JSON.parse(mock.live) as LayerJ
    ok(!!L.voids && Object.keys(L.voids).length === Object.keys(s1.draft.voids!).length && (await pubRaw(WM)) === liveRaw0.wilds,
      `D. the mock's live layer carries the voids (${Object.keys(L.voids ?? {}).length} cells); the REAL public layer unchanged`)
    const kc = await br.createBrowserContext(), kp = await kc.newPage(); await kp.setViewport({ width: 1100, height: 760 })
    let served = 0   // the keeper reads the mock's published layer where the game reads the live one
    await kp.setRequestInterception(true)
    kp.on('request', r => { if (r.method() === 'GET' && r.url().includes(WILDS_EDITS_URL)) { served++; r.respond({ status: 200, contentType: 'application/json', body: mock.live }) } else r.continue() })
    kp.on('pageerror', e => errs.push('keeper: ' + String(e).slice(0, 200)))
    await kp.evaluateOnNewDocument('window.__name = (f) => f')
    await kp.evaluateOnNewDocument(() => { localStorage.setItem('ather:shimmer:birthRune', 'star') })
    await kp.goto(`${url}/shimmer/open/ather?spine=0&hour=13&home=1`, { waitUntil: 'load', timeout: 240000 })
    await kp.waitForFunction(() => typeof (window as any).__ather?.tp === 'function', { timeout: 240000 })
    await sleep(3000)
    const A = (f: string, ...a: unknown[]) => kp.evaluate((f, a) => (window as any).__ather[f](...a), f, a) as Promise<any>
    const poll = async (f: () => Promise<boolean>, ms = 30000) => { for (let t = 0; t < ms; t += 700) { if (await f().catch(() => false)) return true; await sleep(700) } return false }
    for (let i = 0; i < 12 && (await A('zone')) !== 'wilds'; i++) {
      await A('travel', { kind: 'waymark', w: { id: 'void-brush', tile: PT.name, x: P.x - P.ax * 34 - PT.tx * 1000, y: 0, z: P.z - P.az * 34 - PT.ty * 1000, biome: 2, made: 0 } })   // a waymark is in its tile's own coords
      await poll(async () => (await A('zone')) === 'wilds', 15000)
    }
    ok((await A('zone')) === 'wilds' && served > 0, `D. a fresh keeper in the Wilds, served the mock's layer (${served} reads of ${WILDS_EDITS_URL})`)
    await sleep(6000)
    await kp.mouse.click(550, 380); await sleep(800)
    const yaw = Math.atan2(-P.ax, -P.az)
    // a tree may grow on the erased ground now (it is ground): try a few lanes across, side by side, until one is clear of trunks
    let fell = false, crossed = false, last = { x: 0, z: 0 }, lane = 0
    const bx = P.az, bz = P.ax   // sideways along the strip
    for (const off of [0, 9, -9, 18, -18]) {
      lane = off
      await A('tp', P.x - P.ax * 24 + bx * off, P.z - P.az * 24 + bz * off, yaw)   // just outside the generated lip (VOID_HALF + VOID_FADE = 22)
      await poll(async () => (await kp.evaluate(() => (window as any).__groundPending?.() ?? 0)) === 0, 120000)
      await sleep(2000)
      if (off === 0) {
        const gP = await A('ground', P.x, P.z) as number, gRim = await A('ground', P.x - P.ax * 30, P.z - P.az * 30) as number
        ok(Math.abs(gP - gRim) < 6, `D. the game's ground at P ${gP.toFixed(1)} m = the rim's ${gRim.toFixed(1)} m (no pit)`)
      }
      await kp.evaluate(() => window.dispatchEvent(new KeyboardEvent('keydown', { code: 'F24' }))); await A('look', yaw, -0.2)
      await kp.keyboard.down('KeyW')
      const t0 = Date.now(); let lastAlong = -99, still = Date.now(), side = 0
      while (Date.now() - t0 < 150000) {   // the box renders a few fps in SwiftShader: the walk is slow
        const s = await kp.evaluate(() => { const st = (window as any).__ather.state(); return { x: st.px, z: st.pz, f: !!(window as any).__ather.falling?.() } })
        last = s; if (s.f) fell = true
        const along = (s.x - P.x) * P.ax + (s.z - P.z) * P.az
        if (along > 23) { crossed = true; break }   // past the far lip
        if (along > lastAlong + 0.5) { lastAlong = along; still = Date.now() }   // progress: 0.5 m in 8 s, or it is blocked
        if (Date.now() - still > 8000) {   // blocked (a trunk): step round it like a player would, then on
          if (++side > 6) break
          const k = side % 2 ? 'KeyA' : 'KeyD'; await kp.keyboard.up('KeyW'); await kp.keyboard.down(k); await sleep(900 * Math.ceil(side / 2)); await kp.keyboard.up(k); await kp.keyboard.down('KeyW'); still = Date.now()
        }
        await sleep(120)
      }
      await kp.keyboard.up('KeyW')
      console.log(`   lane ${off} m: ${((last.x - P.x) * P.ax + (last.z - P.z) * P.az).toFixed(1)} m past P after ${((Date.now() - t0) / 1000).toFixed(0)} s, ${side} sidesteps`)
      if (crossed || fell) break
    }
    await kp.screenshot({ path: `${out}/3-keeper-crossed.png` })
    ok(!fell && crossed, `D. the keeper walked across where the void was (lane ${lane} m): fell ${fell}, ended at (${last.x.toFixed(1)}, ${last.z.toFixed(1)}), ${((last.x - P.x) * P.ax + (last.z - P.z) * P.az).toFixed(1)} m past P`)
    await kc.close()
  }

  // ── E. PAINT a seal: Publish refused, naming the zone ──
  const liveMid = mock.live, idxMid = mock.index
  const rev1 = await T(ed, 'voidRev')
  let painted = 0   // one stroke per field rebuild: voidStroke refuses (false) while the field rebuilds after the last one (s43 run 1: 2/21)
  for (const [x, z] of SEAL.strokes) {
    const rv = await T(ed, 'voidRev')
    await ed.waitForFunction(() => (window as any).__terrain.ready === true, { timeout: 120000, polling: 300 })
    if (await T(ed, 'voidStroke', x - o.x, z - o.z, SEAL.r, 1)) { painted++; await ed.waitForFunction((r: number) => (window as any).__terrain.voidRev > r, { timeout: 120000, polling: 300 }, rv) }
  }
  ok(painted === SEAL.strokes.length, `E. paint the seal: ${painted}/${SEAL.strokes.length} strokes (r ${SEAL.r}) from (${SEAL.strokes[0]})`)
  await ed.waitForFunction((r: number) => (window as any).__terrain.voidRev > r, { timeout: 120000, polling: 300 }, rev1)
  ok(await T(ed, 'voidCells') === Object.keys(SEAL.voids).length, `E. the editor holds the picked voids (${await T(ed, 'voidCells')} cells, pick ${Object.keys(SEAL.voids).length})`)
  const okPub = await T(ed, 'publish', 'check: builder-void-check seal')
  await sleep(500)
  const st = await T(ed, 'status')
  ok(!okPub && /Publish refused/.test(st) && st.includes(SEAL.zone), `E. Publish REFUSED naming the zone: "${st}"`)
  ok(mock.live === liveMid && mock.index.versions.length === idxMid.versions.length && posts.some(q => q === `${WM}:publish`), 'E. nothing written (mock): live + history unchanged')
  await ed.screenshot({ path: `${out}/4-refused.png` })

  // ── G. (M446 s43) the REAL route's guard on the v2 map: action 'check' = Publish's refusal on a given layer, nothing written ──
  const gSeal = await bpost({ action: 'check', layer: { v: 1, tiles: {}, water: {}, falls: {}, voids: SEAL.voids } })
  ok(gSeal.status === 409 && (gSeal.j as any).refused === 'voids' && String(gSeal.j.error).includes(SEAL.zone), `G. prod route REFUSES the sealing ather2 layer: ${gSeal.status} "${gSeal.j.error ?? JSON.stringify(gSeal.j).slice(0, 120)}"`)
  const gPass = await bpost({ action: 'check', layer: { v: 1, tiles: {}, water: {}, falls: {}, voids: { ...(start.draft.voids ?? {}) } } })
  ok(gPass.status === 200 && (gPass.j as any).guarded === true, `G. prod route passes the real draft's own voids (${gPass.status}, guarded ${(gPass.j as any).guarded})`)

  // the Glade: brush disabled, one-line note
  const gp = await openEditor('&map=glade', false)   // read only (no stroke, no save): no interception (it slowed the Glade's model loads past 240 s on the edesk); F still checks the Glade's store
  const g = await gp.evaluate(() => ({ dis: (document.querySelector('[data-testid="brush-void"]') as HTMLButtonElement | null)?.disabled, note: document.querySelector('[data-testid="void-note"]')?.textContent ?? '' }))
  ok(g.dis === true && /no cloud voids/.test(g.note), `the Glade: void brush disabled, note "${g.note}"`)
  await gp.close()
} catch (e) { ok(false, `threw: ${String(e).slice(0, 300)}`) } finally {
  // ── F. the REAL store as at the start (nothing reached it: the mock took every save) ──
  ok(posts.length > 0 && posts.every(q => q.startsWith(`${WM}:`)), `F. the editor's ${posts.length} save-builder POSTs went to the mock store (${[...new Set(posts)].join(', ')})`)
  const wNow = await bget(WM)
  if (wNow && liveV0 !== null && wNow.index.live !== liveV0) {   // safety net: the real live version moved after all = put it back AND fail
    const r = await bpost({ action: 'rollback', v: liveV0 })
    ok(false, `F. REAL live moved v${liveV0} -> v${wNow.index.live}: rolled back (${r.status}, now v${r.j.index?.live})`)
  }
  const end = { wilds: await pubRaw(WM), glade: await pubRaw('glade'), nyx: await pubRaw('nyx') }
  ok(end.wilds === liveRaw0.wilds, `F. Wilds live layer byte-for-byte as at the start (${end.wilds.length} bytes)`)
  ok(end.glade === liveRaw0.glade && end.nyx === liveRaw0.nyx, 'F. Glade + Nyx live layers unchanged')
  const ge = await bget('glade'), ne = await bget('nyx'), we = await bget(WM)
  ok(JSON.stringify(ge?.draft) === JSON.stringify(gladeStart.draft) && JSON.stringify(ne?.draft) === JSON.stringify(nyxStart.draft), 'F. Glade + Nyx drafts unchanged')
  ok(JSON.stringify(we?.draft) === JSON.stringify(start.draft) && JSON.stringify(we?.draftAt) === JSON.stringify(start.draftAt), 'F. the REAL ather2 draft as at the start (layer + its time)')
  ok(JSON.stringify(we?.index) === idx0.ather2 && JSON.stringify(ge?.index) === idx0.glade && JSON.stringify(ne?.index) === idx0.nyx, 'F. version histories of ather2, glade, nyx unchanged')
  ok(errs.length === 0, `0 page errors${errs.length ? ': ' + errs.join(' | ') : ''}`)
  await br.close()
  console.log(fails ? `FAIL ${fails}` : 'ALL PASS')
  process.exit(fails ? 1 : 0)
}
