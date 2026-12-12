// ── BETA M572: the World Builder's paint CAP (world lane, world-M572 12-12) ─────────────────────────────────────────────────────
// Alex 12-12: his ather2 draft held exactly the old GROUND_PAINT_MAX (400 000), so new paint showed in the editor and was silently
// dropped on Save. Raised to 1 000 000 (measured, see ground-paint.ts) + a visible counter / warning; the brush refuses past the cap.
//   A. the mock store seeded READ ONLY from Alex's real ather2 draft (asserted 400 000 cells): the counter reads 400 000 / 1 000 000
//      (level ok); a Sand stroke paints NEW cells; Save keeps every one (draft = 400 000 + new, no gpaintOver); RELOAD brings them back.
//   B. a mock seed padded to 95% of the cap (synthetic cells 400 km off, never drawn): the counter turns 'near' (amber).
//   C. a mock seed padded to exactly the cap: a stroke adds NO cell, the counter is 'full' (red) with the 'Paint full' line, the
//      status says it, and the Fly hook's paintStroke answers false (refused).
//   s2 (world-M572s2): A also asserts the MAP counter is in view at 40% (any fill, whenever the Paint brush is on) + shoots the PANEL
//      counter at 40%; C shoots a stroke mid-drag AT the cap, asserts the 'Paint full' banner and the settlement chip do not overlap,
//      then ERASES at the cap (count drops), paints again into the freed room (count rises, still <= cap) and Save keeps the result.
//   Z. ALWAYS: the GUARD clean (nothing tried to write a real store), the REAL ather2 store + live route byte-identical. 0 page errors.
// SETUP: OWNER_KEY from .env or env (BOX; take the browser lock; the 2D builder view only, never the Wilds game).
//   npx tsx scripts/m572-paint-cap-check.mts [--url https://ather.games] [--out docs/looks/m572-2026-12-12] [--mut-old-cap]
//   --mut-old-cap: the seed is trimmed to nothing and A expects the counter to read the OLD cap (goes red: proves the read is live)
import puppeteer, { type Browser, type Page } from 'puppeteer-core'
import { readFileSync, mkdirSync, existsSync } from 'node:fs'
import { GROUND_PAINT_MAX, GP_CELL } from '../src/app/shimmer/open/ather/ground-paint'
import { MockBuilderStore, closeSafely, realGet, storeHash, type Snap as MSnap } from './lib/mock-builder-store.mts'
const flag = (n: string, d: string) => { const i = process.argv.indexOf(n); return i > 0 ? process.argv[i + 1] : d }
const url = flag('--url', 'https://ather.games').replace(/\/$/, ''), out = flag('--out', 'docs/looks/m572-s2-2026-12-12')
const MUT = process.argv.includes('--mut-old-cap')
const LEGS = flag('--legs', 'A,B,C').split(',')   // run legs separately when the box is slow
mkdirSync(out, { recursive: true })
const KEY = process.env.OWNER_KEY || (existsSync('.env') ? /OWNER_KEY=(.+)/.exec(readFileSync('.env', 'utf8'))?.[1]?.trim() : undefined)
if (!KEY) { console.log('no OWNER_KEY (env or .env)'); process.exit(2) }
let fails = 0
const ok = (c: boolean, m: string) => { console.log(`${c ? '✓' : '✗'} ${m}`); if (!c) fails++ }
const sleep = (ms: number) => new Promise(r => setTimeout(r, ms))
const LIVE = '/shimmer/open/wilds-edits?map=ather2'
type GP = Record<string, number>

const br: Browser = await puppeteer.launch({ protocolTimeout: 300000, executablePath: process.env.CHROME ?? '/usr/bin/chromium-browser', args: ['--no-sandbox', '--disable-dev-shm-usage', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--window-size=1280,800'] })
const errs: string[] = []
const owner = await br.createBrowserContext()
const op = await owner.newPage()
await op.evaluateOnNewDocument('window.__name = (f) => f')
await op.goto(`${url}/owner?key=${encodeURIComponent(KEY)}`, { waitUntil: 'domcontentloaded', timeout: 120000 })
await op.goto(`${url}${LIVE}`, { waitUntil: 'domcontentloaded', timeout: 120000 })
const liveRaw = async () => { const r = await fetch(`${url}${LIVE}`, { cache: 'no-store' }); if (!r.ok) throw new Error(`live ${r.status}`); return r.text() }
const real0 = await realGet(op, 'ather2') as MSnap | null
if (!real0) { console.log('FAIL: owner GET save-builder?map=ather2'); await br.close(); process.exit(1) }
const realH0 = storeHash(real0), realLive0 = await liveRaw()
const gp0 = ((real0.draft as { gpaint?: GP }).gpaint ?? {}) as GP, n0 = Object.keys(gp0).length
console.log(`  real ather2 before ${realH0}, draft gpaint ${n0}, live ${realLive0.length} B`)
ok(n0 === 400_000, `A. Alex's real ather2 draft holds 400 000 paint cells, the OLD cap (${n0}); seeded into the mock READ ONLY`)
const pad = (gp: GP, to: number): GP => { const g = { ...gp }; for (let k = 0, n = Object.keys(g).length; n < to; k++) { const key = `${200000 + (k % 2000)}_${200000 + Math.floor(k / 2000)}`; if (!(key in g)) n++; g[key] = 1 + (k % 7) } return g }
const withPaint = (gp: GP): MSnap => ({ ...real0, draft: { ...real0.draft, gpaint: gp } as MSnap['draft'] })

let store: MockBuilderStore
const stores: MockBuilderStore[] = []
async function openEditor() {
  const p = await owner.newPage(); await p.setViewport({ width: 1280, height: 800 })
  p.on('pageerror', e => errs.push('editor: ' + String(e).slice(0, 200)))
  await p.evaluateOnNewDocument('window.__name = (f) => f')
  await store.attach(p)   // ★ before the first goto
  await p.goto(`${url}/shimmer/dev?mode=builder&map=ather2&view=2d`, { waitUntil: 'load', timeout: 240000 })
  await p.waitForFunction('window.__terrain?.ready === true', { timeout: 240000, polling: 500 })
  await sleep(1500)
  await p.evaluate(() => { const b = [...document.querySelectorAll('button')].find(b => /^Map \(top-down\)/.test(b.textContent ?? '')); b?.click() }); await sleep(2500)
  return p
}
const T = (p: Page, f: string, ...a: unknown[]) => p.evaluate((f, a) => { const t = (window as any).__terrain; const v = t[f]; return typeof v === 'function' ? v(...a) : v }, f, a) as Promise<any>
const click = (p: Page, id: string) => p.evaluate((id: string) => { const b = document.querySelector(`[data-testid="${id}"]`) as HTMLButtonElement | null; if (!b || b.disabled) return false; b.click(); return true }, id)
const tileRect = (p: Page) => p.evaluate(() => {
  const cs = [...document.querySelectorAll('canvas')].map(c => ({ c, r: c.getBoundingClientRect() })).filter(o => o.r.width > 200 && Math.abs(o.r.width - o.r.height) < o.r.width * 0.1 && !o.c.closest('[data-testid="overview-wrap"]'))
  cs.sort((a, b) => b.r.width * b.r.height - a.r.width * a.r.height); const o = cs[0]; if (!o) return null
  return { x: o.r.left, y: o.r.top, w: o.r.width, h: o.r.height } }) as Promise<{ x: number; y: number; w: number; h: number } | null>
async function drag(p: Page, a: [number, number], b: [number, number], midShot?: string) {
  const r = await tileRect(p); if (!r) throw new Error('no tile canvas')
  await p.mouse.move(r.x + a[0] * r.w, r.y + a[1] * r.h); await p.mouse.down()
  for (let k = 1; k <= 12; k++) { await p.mouse.move(r.x + (a[0] + (b[0] - a[0]) * k / 12) * r.w, r.y + (a[1] + (b[1] - a[1]) * k / 12) * r.h); await sleep(60) }
  await sleep(200); if (midShot) await p.screenshot({ path: midShot })   // s2: the brush still down, mid-stroke
  await p.mouse.up(); await sleep(600)
}
const mapCounter = (p: Page) => p.evaluate(() => { const e = document.querySelector('[data-testid="paint-count-map"]'); if (!e) return null; const r = e.getBoundingClientRect(); return { t: e.textContent ?? '', in: r.top >= 0 && r.bottom <= innerHeight && r.left >= 0 && r.right <= innerWidth && r.width > 0 } })
const nCells = async (p: Page) => Object.keys(await T(p, 'paintCells') as GP).length
const counter = (p: Page) => p.evaluate(() => { const e = document.querySelector('[data-testid="paint-count"]') as HTMLElement | null; const f = document.querySelector('[data-testid="paint-full"]') as HTMLElement | null
  return e ? { n: +(e.dataset.n ?? -1), level: e.dataset.level, text: e.textContent ?? '', color: getComputedStyle(e).color, full: !!f && f.getBoundingClientRect().height > 0, status: [...document.querySelectorAll('div')].map(d => d.textContent ?? '').find(t => /^Paint full:/.test(t)) ?? '' } : null })
async function paintTool(p: Page, tag: string) {
  ok(await click(p, 'brush-paint'), `${tag}: the Paint tool`); await sleep(400)
  ok(await click(p, 'paint-mode-terrain') && await click(p, 'paint-sand'), `${tag}: Terrain mode, Sand`); await sleep(300)
}

try {
  // ── A. Alex's real 400k (seeded unchanged): new paint saves and survives a reload ──
  if (LEGS.includes('A')) {
  store = new MockBuilderStore([MUT ? withPaint({}) : real0]); stores.push(store)
  let ed = await openEditor(); await paintTool(ed, 'A')
  const ca = await counter(ed)
  ok(!!ca && ca.n === 400_000 && ca.level === 'ok' && ca.text.includes('400,000 / 1,000,000'), `A. counter beside the brush: "${ca?.text}" (level ${ca?.level})`)
  const ma = await mapCounter(ed)
  ok(!!ma?.in && ma.t.includes('400,000 / 1,000,000'), `A. s2: at 40% the counter is ON THE MAP, in view (always while the Paint brush is on): "${ma?.t}"`)
  const pan = await ed.evaluate(() => { const e = document.querySelector('[data-testid="paint-panel"]') as HTMLElement | null; e?.scrollIntoView({ block: 'center' }); const c = e?.querySelector('[data-testid="paint-count"]'); const r = c?.getBoundingClientRect(); return { t: c?.textContent ?? '', in: !!r && r.top >= 0 && r.bottom <= innerHeight && r.width > 0 } })
  await sleep(400)
  ok(pan.in && pan.t.includes('400,000 / 1,000,000'), `A. s2: the PANEL counter at 40%, in view: "${pan.t}"`)
  await ed.screenshot({ path: `${out}/a-panel-counter-400k.png` })
  const c0 = await T(ed, 'paintCells') as GP
  await drag(ed, [0.40, 0.45], [0.60, 0.45])
  const c1 = await T(ed, 'paintCells') as GP, fresh = Object.keys(c1).filter(k => !(k in c0))
  ok(fresh.length > 20, `A. a Sand stroke painted ${fresh.length} NEW cells over the 400 000`)
  const ca2 = await counter(ed); ok(ca2?.n === 400_000 + fresh.length, `A. the counter follows: ${ca2?.n}`)
  await ed.screenshot({ path: `${out}/a-400k-stroke.png` })
  ok(await T(ed, 'save'), 'A. Save')
  const d1 = (store.snapshot('ather2').draft as { gpaint?: GP }).gpaint ?? {}
  ok(Object.keys(d1).length === 400_000 + fresh.length && fresh.every(k => d1[k] === c1[k]), `A. the saved draft keeps EVERY new cell (${Object.keys(d1).length} = 400 000 + ${fresh.length}); before M572 it kept 0`)
  const st = await ed.evaluate(() => [...document.querySelectorAll('div')].map(d => d.textContent ?? '').find(t => /were NOT kept/.test(t)) ?? '')
  ok(!st, 'A. no "NOT kept" save warning (nothing was cut)')
  await closeSafely(ed); ed = await openEditor()
  const c2 = await T(ed, 'paintCells') as GP
  ok(fresh.every(k => c2[k] === c1[k]) && Object.keys(c2).length === Object.keys(d1).length, `A. RELOAD: the new cells come back (${Object.keys(c2).length})`)
  await closeSafely(ed)
  }

  // ── B. near the cap: amber ──
  if (LEGS.includes('B')) {
  store = new MockBuilderStore([withPaint(pad(gp0, Math.round(GROUND_PAINT_MAX * 0.95)))]); stores.push(store)
  let ed = await openEditor(); await paintTool(ed, 'B')
  const cb = await counter(ed)
  ok(!!cb && cb.level === 'near' && /nearly full/.test(cb.text) && !cb.full, `B. at 95%: "${cb?.text}" (level ${cb?.level}, colour ${cb?.color})`)
  ok(await ed.evaluate(() => { const e = document.querySelector('[data-testid="paint-count-map"]'); const r = e?.getBoundingClientRect(); return !!r && r.top >= 0 && r.bottom <= innerHeight && /nearly full/.test(e!.textContent ?? '') }), 'B. the amber counter is on the map, in view')
  await ed.screenshot({ path: `${out}/b-near-cap.png` })
  await closeSafely(ed)
  }

  // ── C. at the cap: the brush refuses visibly ──
  if (LEGS.includes('C')) {
  store = new MockBuilderStore([withPaint(pad(gp0, GROUND_PAINT_MAX))]); stores.push(store)
  let ed = await openEditor(); await paintTool(ed, 'C')
  const p0 = await T(ed, 'paintCells') as GP
  await drag(ed, [0.40, 0.45], [0.60, 0.45], `${out}/c-stroke-at-cap-mid.png`)
  const p1 = await T(ed, 'paintCells') as GP, add = Object.keys(p1).filter(k => !(k in p0))
  ok(add.length === 0 && Object.keys(p1).length === GROUND_PAINT_MAX, `C. at the cap a stroke adds no cell (${add.length}; ${Object.keys(p1).length} cells)`)
  const cc = await counter(ed)
  ok(!!cc && cc.level === 'full' && cc.full && /Paint full/.test(cc.text), `C. counter: "${cc?.text}" (level ${cc?.level}, colour ${cc?.color})`)
  ok(!!cc?.status, `C. the status says it: "${cc?.status}"`)
  const onMap = await ed.evaluate(() => { const e = document.querySelector('[data-testid="paint-count-map"]'); if (!e) return null; const r = e.getBoundingClientRect(); return { t: e.textContent ?? '', in: r.top >= 0 && r.bottom <= innerHeight && r.left >= 0 && r.right <= innerWidth } })
  ok(!!onMap?.in && /Paint full/.test(onMap.t), `C. the counter + 'Paint full' sit ON the map beside the brush, in view: "${onMap?.t}"`)
  const ret = await T(ed, 'paintStroke', 0, 0, 6, 'terrain', 6, 1), p2 = await T(ed, 'paintCells') as GP
  ok(Object.keys(p2).length === GROUND_PAINT_MAX, `C. the Fly hook's paintStroke adds no cell either (answered ${ret}; ${Object.keys(p2).length} cells)`)
  // s2: the banner reads in full: the settlement chip sits below it, never over it
  const ov = await ed.evaluate(() => { const a = document.querySelector('[data-testid="map-status"]')?.getBoundingClientRect(), b = document.querySelector('[data-testid="settle-here"]')?.getBoundingClientRect()
    return { banner: !!a, chip: !!b, overlap: !!a && !!b && a.left < b.right && b.left < a.right && a.top < b.bottom && b.top < a.bottom, gap: a && b ? Math.round(b.top - a.bottom) : null } })
  ok(ov.banner && ov.chip && !ov.overlap, `C. s2: the 'Paint full' banner and the settlement chip both show and do not overlap (chip ${ov.gap}px below)`)
  await ed.screenshot({ path: `${out}/c-at-cap-refused.png` })
  // s2: erase still works AT the cap, and the freed room takes paint again
  ok(await click(ed, 'paint-mode-path') && await click(ed, 'paint-path-erase'), 'C. s2: Paths mode, Eraser (Alex\'s 400 000 cells are all path paint, code 16)'); await sleep(300)
  const e0 = await nCells(ed)
  // erase across real painted cells (path-only ones, so a path erase removes the whole key): the open tile's own paint
  const o = await T(ed, 'origin') as { x: number; z: number }, sz = await T(ed, 'size') as { x: number; z: number }
  const uv = Object.entries(gp0).filter(([, v]) => (v & 0xf0) && !(v & 0x0f)).map(([k]) => { const [i, j] = k.split('_').map(Number); return [((i + 0.5) * GP_CELL - (o.x - sz.x / 2)) / sz.x, ((j + 0.5) * GP_CELL - (o.z - sz.z / 2)) / sz.z] as [number, number] })
    .filter(([u, v]) => u > 0.15 && u < 0.85 && v > 0.15 && v < 0.85)
  const at = uv[Math.floor(uv.length / 2)]
  console.log(`  ${uv.length} path-painted cells inside the tile; erasing across (${at?.map(n => n.toFixed(3)).join(', ')})`)
  if (at) await drag(ed, [at[0] - 0.03, at[1]], [at[0] + 0.03, at[1]])
  const e1 = await nCells(ed)
  console.log(`  erase at the cap: ${e0} -> ${e1} cells (${e0 - e1} freed)`)
  ok(e0 === GROUND_PAINT_MAX && e1 < e0, `C. s2: ERASE works at the cap: ${e0} -> ${e1}`)
  const ce = await counter(ed); ok(!!ce && ce.n === e1 && ce.level !== 'full', `C. s2: the counter follows the erase: "${ce?.text}" (level ${ce?.level})`)
  ok(!ce?.status, `C. s2: the 'Paint full' banner goes once an erase frees room ("${ce?.status.slice(0, 40)}")`)
  await ed.screenshot({ path: `${out}/d-erased-at-cap.png` })
  ok(await click(ed, 'paint-mode-terrain') && await click(ed, 'paint-sand'), 'C. s2: Terrain, Sand again'); await sleep(300)
  await drag(ed, [0.40, 0.45], [0.60, 0.45])
  const e2 = await nCells(ed)
  console.log(`  paint into the freed room: ${e1} -> ${e2} cells`)
  ok(e2 > e1 && e2 <= GROUND_PAINT_MAX, `C. s2: after the erase a stroke paints again (${e1} -> ${e2}, <= cap)`)
  ok(await T(ed, 'save'), 'C. s2: Save')
  const ds = Object.keys((store.snapshot('ather2').draft as { gpaint?: GP }).gpaint ?? {}).length
  ok(ds === e2, `C. s2: the saved (mock) draft holds ${ds} = the editor's ${e2}`)
  await closeSafely(ed)
  }
} catch (e) { ok(false, 'threw: ' + String(e).slice(0, 300)) }

// ── Z. nothing real written ──
const viol = stores.flatMap(s => s.violations)
ok(viol.length === 0, `GUARD: no request tried to write a real store (${viol.length}${viol.length ? ': ' + viol.slice(0, 3).join(' | ') : ''})`)
const h1 = storeHash(await realGet(op, 'ather2')); ok(h1 === realH0, `the REAL ather2 store is untouched (${h1})`)
ok((await liveRaw()) === realLive0, `the REAL ather2 live route byte-identical (${realLive0.length} B)`)
ok(errs.length === 0, `0 page errors${errs.length ? ': ' + errs.join(' | ') : ''}`)
await br.close()
console.log(fails ? `\n${fails} FAILED` : '\nALL PASS')
process.exit(fails ? 1 : 0)
