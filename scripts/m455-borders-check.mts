// ── BETA M455 s2: THE BORDERS TOOL in the World Builder (owner, desktop 1280x900, ather2, the 2D view) ──
// Alex 12-06: the old Zone tool becomes a district-border paint (a colour per city, Wilds yellow, lone villages brown) with a
// toggle like the POIs. READ ONLY against prod (ather.games is Alex's live save): every POST to save-builder is answered IN THE
// PAGE from a mock, and the page's own GET of the store is answered with the mock's draft (so a reload reads back what Save sent);
// the REAL store (draft + live + index) is hashed before and after and must not move.
//   1. key 9 / the rail picks Borders (the old Zone slot); its panel lists Brightstead, Wilds zone, Lone village, Eraser
//   2. a REAL drag paints Brightstead (code 3), another paints Wilds (code 1): cells in the draft, coloured pixels on the canvas
//   3. the Borders toggle hides the paint (pixel back to the ground) and shows it again
//   4. the Eraser (a REAL drag over the first stroke) clears its cells
//   5. Save sends `dpaint` in the layer; RELOAD reads the same cells back
//   6. old zone data still loads (a building zone in the reloaded draft is listed; the panel offers the old zone tool, which opens)
//   7. nothing published, the real store unmoved, 0 page errors
//   OWNER_KEY=... npx tsx scripts/m455-borders-check.mts [--url https://ather.games] [--out dir]
import puppeteer, { type HTTPRequest, type Page } from 'puppeteer-core'
import { createHash } from 'crypto'
import { readFileSync, existsSync, mkdirSync } from 'node:fs'
const flag = (n: string, d: string) => { const i = process.argv.indexOf(n); return i > 0 ? process.argv[i + 1] : d }
const url = flag('--url', 'https://ather.games'), out = flag('--out', 'docs/looks/m455-s2-2026-12-06')
mkdirSync(out, { recursive: true })
const KEY = process.env.OWNER_KEY || (existsSync('.env') ? /OWNER_KEY=(.+)/.exec(readFileSync('.env', 'utf8'))?.[1]?.trim() : undefined)
if (!KEY) { console.log('no OWNER_KEY'); process.exit(2) }
let fails = 0
const ok = (c: boolean, m: string) => { console.log(`${c ? '✓' : '✗'} ${m}`); if (!c) fails++ }
const sleep = (ms: number) => new Promise(r => setTimeout(r, ms))
const hash = (v: unknown) => createHash('sha256').update(JSON.stringify(v)).digest('hex').slice(0, 16)
type W = any
const errs: string[] = [], posts: string[] = []
const br = await puppeteer.launch({ protocolTimeout: 300000, executablePath: process.env.CHROME ?? '/usr/bin/chromium-browser', args: ['--no-sandbox', '--disable-dev-shm-usage', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] })
const OLD_ZONE = { id: 'zm455old', x0: 0, z0: 0, x1: 12, z1: 12, h: 1, tag: { kind: 'other' }, prev: {} }
try {
  const o = await br.newPage()
  o.on('pageerror', e => errs.push(String(e).slice(0, 200)))
  await o.setViewport({ width: 1280, height: 900 }); await o.evaluateOnNewDocument('window.__name = (f) => f')
  await o.goto(`${url}/owner?key=${encodeURIComponent(KEY)}`, { waitUntil: 'domcontentloaded', timeout: 120000 })
  await o.goto(`${url}/shimmer/open/wilds-edits`, { waitUntil: 'domcontentloaded', timeout: 120000 })
  const store = () => o.evaluate(async () => (await fetch('/shimmer/save-builder?map=ather2', { cache: 'no-store', headers: { 'x-m455-real': '1' } })).json()) as Promise<any>
  const hashes = (s: any) => ({ draft: hash(s.draft), live: hash(s.live), v: s.index?.live, n: s.index?.versions?.length })
  const real = await store(), h0 = hashes(real)
  console.log(`  real store before ${JSON.stringify(h0)} · draft dpaint ${Object.keys(real.draft?.dpaint ?? {}).length} · zones ${(real.draft?.zones ?? []).length}`)
  let mockDraft: any = null, withZone = false
  await o.setRequestInterception(true)
  o.on('request', (r: HTTPRequest) => {
    if (!r.url().includes('/shimmer/save-builder') || r.headers()['x-m455-real']) { r.continue(); return }
    const draftNow = () => { const d = mockDraft ?? real.draft; return withZone ? { ...d, zones: [...(d.zones ?? []), OLD_ZONE] } : d }
    if (r.method() === 'POST') { const b = JSON.parse(r.postData() ?? '{}'); posts.push(b.action); if (b.action === 'draft') mockDraft = b.layer }
    r.respond({ status: 200, contentType: 'application/json', body: JSON.stringify({ ...real, ok: true, map: 'ather2', draft: draftNow(), draftAt: Date.now(), state: 'unpublished changes' }) })
  })
  const open = async () => {
    await o.goto(`${url}/shimmer/dev?view=2d&mode=terrain&map=ather2`, { waitUntil: 'load', timeout: 240000 })
    await o.waitForFunction('window.__terrain?.ready === true && window.__terrain?.map === "ather2" && !!window.__terrain?.origin() && typeof window.__terrain?.borderCells === "function"', { timeout: 240000, polling: 500 })
    await sleep(1500)
  }
  await open()
  const cells = (p: Page) => p.evaluate(() => (window as W).__terrain.borderCells()) as Promise<Record<string, number>>
  const count = (m: Record<string, number>, c?: number) => Object.values(m).filter(v => c === undefined || v === c).length
  const cv = await o.evaluate(() => { const r = document.querySelector('[data-testid="terrain-canvas"]')!.getBoundingClientRect(); return { x: r.x, y: r.y, w: r.width, h: r.height } })
  const P = (u: number, v: number) => ({ x: cv.x + cv.w * u, y: cv.y + cv.h * v })
  const drag = async (a: { x: number; y: number }, b: { x: number; y: number }) => {
    await o.mouse.move(a.x, a.y); await o.mouse.down()
    for (let k = 1; k <= 24; k++) { await o.mouse.move(a.x + (b.x - a.x) * k / 24, a.y + (b.y - a.y) * k / 24); await sleep(40) }
    await o.mouse.up(); await sleep(800)
  }
  const px = (pt: { x: number; y: number }) => o.evaluate((X: number, Y: number) => {
    const c = document.querySelector('[data-testid="terrain-canvas"]') as HTMLCanvasElement, r = c.getBoundingClientRect()
    const d = c.getContext('2d')!.getImageData(Math.floor((X - r.x) / r.width * c.width), Math.floor((Y - r.y) / r.height * c.height), 1, 1).data
    return [d[0], d[1], d[2]]
  }, pt.x, pt.y) as Promise<number[]>
  const d0 = await cells(o)
  // 1. the tool
  await o.keyboard.press('Digit9'); await sleep(500)
  ok(await o.evaluate(() => (window as W).__terrain.brush) === 'borders', '1. key 9 picks the Borders tool (the old Zone slot)')
  ok(!(await o.$('[data-testid="brush-zone"]')) && !!(await o.$('[data-testid="brush-borders"]')), '1. the rail shows Borders, no Zone button')
  const targets = await o.$$eval('[data-testid="borders-panel"] [data-testid^="border-"]', els => els.map(e => e.textContent?.trim() ?? ''))
  ok(targets.some(t => t.startsWith('Brightstead')) && targets.some(t => t.startsWith('Wilds zone')) && targets.some(t => t.startsWith('Lone village')) && targets.some(t => t === 'Eraser'), `1. the panel: ${targets.join(' | ')}`)
  ok(await o.evaluate(() => (window as W).__terrain.borders.on) === true, '1. picking the tool turns the Borders overlay on')
  // 2. paint Brightstead + Wilds
  const A = P(0.25, 0.3), B = P(0.6, 0.3), C = P(0.3, 0.7), D = P(0.7, 0.75)
  const g0 = await px(P(0.42, 0.3))
  await o.click('[data-testid="border-city:brightstead"]'); await sleep(300)
  await drag(A, B)
  const d1 = await cells(o)
  ok(count(d1, 3) > count(d0, 3) + 20, `2. a drag painted Brightstead cells (${count(d0, 3)} -> ${count(d1, 3)})`)
  await o.click('[data-testid="border-wilds"]'); await sleep(300)
  await drag(C, D)
  const d2 = await cells(o)
  ok(count(d2, 1) > count(d1, 1) + 20 && count(d2, 3) === count(d1, 3), `2. a second drag painted Wilds cells (${count(d1, 1)} -> ${count(d2, 1)}), Brightstead kept ${count(d2, 3)}`)
  await sleep(500)
  const g1 = await px(P(0.42, 0.3))
  ok(Math.abs(g1[2] - g0[2]) > 25 || Math.abs(g1[0] - g0[0]) > 25, `2. the canvas shows it (${g0} -> ${g1})`)
  await o.screenshot({ path: `${out}/a-borders-painted.png` })
  // 3. the toggle
  await o.click('[data-testid="borders-toggle"]'); await sleep(800)
  const g2 = await px(P(0.42, 0.3))
  ok(await o.evaluate(() => (window as W).__terrain.borders.on) === false && Math.abs(g2[0] - g0[0]) + Math.abs(g2[1] - g0[1]) + Math.abs(g2[2] - g0[2]) < 12, `3. toggle off hides it (pixel ${g2}, ground ${g0})`)
  await o.screenshot({ path: `${out}/b-borders-hidden.png` })
  await o.click('[data-testid="borders-toggle"]'); await sleep(800)
  const g3 = await px(P(0.42, 0.3))
  ok(await o.evaluate(() => (window as W).__terrain.borders.on) === true && Math.abs(g3[2] - g1[2]) + Math.abs(g3[0] - g1[0]) < 12, `3. toggle on shows it again (${g3})`)
  // 4. the eraser
  await o.click('[data-testid="border-erase"]'); await sleep(300)
  await drag(A, B)
  const d3 = await cells(o)
  ok(count(d3, 3) <= count(d0, 3) + 2 && count(d3, 1) === count(d2, 1), `4. the Eraser cleared the Brightstead stroke (${count(d2, 3)} -> ${count(d3, 3)}), Wilds kept ${count(d3, 1)}`)
  await o.click('[data-testid="border-city:brightstead"]'); await sleep(300)
  await drag(P(0.2, 0.5), P(0.45, 0.55))
  const d4 = await cells(o)
  await o.screenshot({ path: `${out}/c-erased-and-repainted.png` })
  // 5. save + reload
  ok(await o.evaluate(() => (window as W).__terrain.save()) === true, '5. Save answered')
  ok(!!mockDraft && JSON.stringify(Object.entries(mockDraft.dpaint ?? {}).sort()) === JSON.stringify(Object.entries(d4).sort()), `5. Save sent the layer's dpaint (${Object.keys(mockDraft?.dpaint ?? {}).length} cells)`)
  withZone = true
  await open()
  const d5 = await cells(o)
  ok(JSON.stringify(Object.entries(d5).sort()) === JSON.stringify(Object.entries(d4).sort()), `5. RELOAD reads the same ${Object.keys(d5).length} cells back`)
  // 6. old zone data
  const zs = await o.evaluate(() => (window as W).__terrain.zones()) as any[]
  ok(zs.some(z => z.id === OLD_ZONE.id), `6. an old building zone in the draft still loads (${zs.map(z => z.id).join(',')})`)
  await o.click('[data-testid="brush-borders"]'); await sleep(500)
  ok(!!(await o.$('[data-testid="borders-old-zones"]')), '6. the Borders panel lists the old zones')
  await o.screenshot({ path: `${out}/d-reloaded-old-zones.png` })
  await o.click('[data-testid="borders-old-zone-tool"]'); await sleep(500)
  ok(await o.evaluate(() => (window as W).__terrain.brush) === 'zone' && !!(await o.$('[data-testid="zone-hint"]')), '6. its button opens the old zone tool')
  // 7.
  ok(!posts.includes('publish') && !posts.includes('rollback'), `7. nothing published (POSTs answered in-page: ${posts.join(',') || 'none'})`)
  const h1 = hashes(await store())
  ok(JSON.stringify(h1) === JSON.stringify(h0), `7. the REAL store did not move (${JSON.stringify(h1)})`)
  ok(errs.length === 0, `0 page errors${errs.length ? ': ' + errs.slice(0, 3).join(' | ') : ''}`)
} finally { await br.close() }
console.log(fails ? `FAIL (${fails} failed)` : 'ALL PASS')
process.exit(fails ? 1 : 0)
