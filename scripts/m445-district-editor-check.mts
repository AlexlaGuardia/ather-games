// ── BETA M445 s3: THE DISTRICTS TOOL in the World Builder (owner, desktop 1280x900, ather2) ──
// READ ONLY against prod (ather.games is Alex's live save): every POST to save-builder is answered IN THE PAGE from a mock (never
// reaches the server); the REAL store (draft + live + index) is hashed before and after and must not move.
//   Builder on ather2, tool 'Districts': the panel lists Brightstead's districts; its row for C goes to C's tile; a REAL drag of one
//   of C's line points moves it in the DRAFT (read back in-page: __terrain.districtEdits / districtCities), the drawn lines change;
//   a REAL drag of C's champion ring moves the champion; nothing is published; 0 page errors.
//   OWNER_KEY=... npx tsx scripts/m445-district-editor-check.mts [--url https://ather.games] [--out dir]
import puppeteer, { type HTTPRequest } from 'puppeteer-core'
import { createHash } from 'crypto'
import { readFileSync, existsSync, mkdirSync } from 'node:fs'
import { BRIGHTSTEAD_CITY } from '../src/app/shimmer/open/ather/districts.ts'
const flag = (n: string, d: string) => { const i = process.argv.indexOf(n); return i > 0 ? process.argv[i + 1] : d }
const url = flag('--url', 'https://ather.games'), out = flag('--out', 'docs/looks/m445-s3-2026-12-05')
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
try {
  const o = await br.newPage()
  o.on('pageerror', e => errs.push(String(e).slice(0, 200)))
  await o.setViewport({ width: 1280, height: 900 }); await o.evaluateOnNewDocument('window.__name = (f) => f')
  await o.goto(`${url}/owner?key=${encodeURIComponent(KEY)}`, { waitUntil: 'domcontentloaded', timeout: 120000 })
  await o.goto(`${url}/shimmer/open/wilds-edits`, { waitUntil: 'domcontentloaded', timeout: 120000 })
  const store = () => o.evaluate(async () => (await fetch('/shimmer/save-builder?map=ather2', { cache: 'no-store', headers: { 'x-m445-real': '1' } })).json()) as Promise<any>
  const hashes = (s: any) => ({ draft: hash(s.draft), live: hash(s.live), v: s.index?.live, n: s.index?.versions?.length })
  const real = await store(), h0 = hashes(real)
  console.log(`  real store before ${JSON.stringify(h0)} · draft districts ${(real.draft?.districts ?? []).length} · live ${(real.live?.districts ?? []).length}`)
  let mockDraft: any = null
  await o.setRequestInterception(true)
  o.on('request', (r: HTTPRequest) => {
    if (!r.url().includes('/shimmer/save-builder') || r.method() !== 'POST') { r.continue(); return }
    const b = JSON.parse(r.postData() ?? '{}'); posts.push(b.action)
    if (b.action === 'draft') mockDraft = b.layer
    r.respond({ status: 200, contentType: 'application/json', body: JSON.stringify({ ...real, ok: true, map: 'ather2', draft: mockDraft ?? real.draft, draftAt: Date.now(), state: 'unpublished changes' }) })
  })
  await o.goto(`${url}/shimmer/dev?view=2d&mode=terrain&map=ather2`, { waitUntil: 'load', timeout: 240000 })
  await o.waitForFunction('window.__terrain?.ready === true && window.__terrain?.map === "ather2" && !!window.__terrain?.origin() && typeof window.__terrain?.districtEdits === "function"', { timeout: 240000, polling: 500 })
  await sleep(1500)
  ok(!!(await o.$('[data-testid="brush-districts"]')), '1. the World Builder (ather2) has a Districts tool')
  await o.click('[data-testid="brush-districts"]'); await sleep(500)
  ok(!!(await o.$('[data-testid="districts-panel"]')), '1. it opens its panel')
  const rows = await o.$$eval('[data-district-row]', d => d.map(e => e.getAttribute('data-district-row')))
  ok(rows.length === BRIGHTSTEAD_CITY.districts.length, `1. the panel lists Brightstead's ${BRIGHTSTEAD_CITY.districts.length} districts (${rows.join(', ')})`)
  const C = 'd:brightstead:C', dC = BRIGHTSTEAD_CITY.districts.find(d => d.key === 'C')!
  const e0 = await o.evaluate(() => (window as W).__terrain.districtEdits()) as any[]
  const c0 = (await o.evaluate(() => (window as W).__terrain.districtCities()) as any[])[0].districts.find((d: any) => d.key === 'C')
  await o.click(`[data-district-row="${C}"] button`)
  await o.waitForFunction(`(() => { const g = window.__terrain.origin(); return window.__terrain.ready === true && g && Math.abs(${dC.champ.x} - g.x) <= 600 && Math.abs(${dC.champ.z} - g.z) <= 600 })()`, { timeout: 120000, polling: 500 }).catch(() => {})
  await sleep(2500)
  // a REAL drag of one of C's line points that is on this tile
  const handles = await o.$$eval('[data-testid="district-layer"] [data-dhandle^="brightstead|C|"]', hs => hs.map(h => { const r = h.getBoundingClientRect(); return { id: h.getAttribute('data-dhandle')!, x: r.x + r.width / 2, y: r.y + r.height / 2, w: r.width } }))
  const cv = await o.evaluate(() => { const r = document.querySelector('[data-testid="district-layer"]')!.getBoundingClientRect(); return { x: r.x, y: r.y, w: r.width, h: r.height } })
  const inView = (h: { x: number; y: number }) => h.x > cv.x + 60 && h.x < cv.x + cv.w - 60 && h.y > cv.y + 60 && h.y < cv.y + cv.h - 60
  const seedH = handles.find(h => !h.id.endsWith('|c') && inView(h)), champH = handles.find(h => h.id.endsWith('|c') && inView(h))
  ok(!!seedH && !!champH, `2. C's handles on its tile (${handles.map(h => h.id).join(', ')})`)
  const path0 = await o.$eval('[data-testid="district-layer"] [data-district-city="brightstead"] path', e => e.getAttribute('d') ?? '')
  const drag = async (a: { x: number; y: number }, dx: number, dy: number) => {
    await o.mouse.move(a.x, a.y); await o.mouse.down()
    for (let k = 1; k <= 20; k++) { await o.mouse.move(a.x + dx * k / 20, a.y + dy * k / 20); await sleep(30) }
    await o.mouse.up(); await sleep(800)
  }
  if (seedH) {
    const i = +seedH.id.split('|')[2]
    await drag(seedH, 50, -40)
    const e1 = await o.evaluate(() => (window as W).__terrain.districtEdits()) as any[]
    const c1 = (await o.evaluate(() => (window as W).__terrain.districtCities()) as any[])[0].districts.find((d: any) => d.key === 'C')
    const ed = e1.find(e => e.city === 'brightstead' && e.key === 'C')
    const moved = Math.hypot(c1.seeds[i][0] - c0.seeds[i][0], c1.seeds[i][1] - c0.seeds[i][1])
    ok(!!ed?.seeds && moved > 10 && c1.seeds.every((s: number[], k: number) => k === i || (s[0] === c0.seeds[k][0] && s[1] === c0.seeds[k][1])), `3. the drag moved C's point ${i} ${moved.toFixed(0)} m in the DRAFT (${JSON.stringify(c0.seeds[i])} -> ${JSON.stringify(c1.seeds[i])}); the others stay`)
    ok(e1.length === e0.length + (e0.some(e => e.city === 'brightstead' && e.key === 'C') ? 0 : 1), `3. one edit for C in the draft (${e0.length} -> ${e1.length})`)
    const path1 = await o.$eval('[data-testid="district-layer"] [data-district-city="brightstead"] path', e => e.getAttribute('d') ?? '')
    ok(path1 !== path0 && path1.length > 0, '3. the drawn district lines changed')
    ok(!!(await o.$(`[data-district-row="${C}"][data-moved="1"]`)), '3. the panel marks C moved')
  }
  if (champH) {
    await drag(champH, -45, 35)
    const c2 = (await o.evaluate(() => (window as W).__terrain.districtCities()) as any[])[0].districts.find((d: any) => d.key === 'C')
    ok(Math.hypot(c2.champ.x - c0.champ.x, c2.champ.z - c0.champ.z) > 10, `4. the drag moved C's champion (${JSON.stringify(c0.champ)} -> ${JSON.stringify(c2.champ)})`)
  }
  await o.screenshot({ path: `${out}/a-districts-tool.png` }).catch(() => {})
  ok(!posts.includes('publish') && !posts.includes('rollback'), `5. nothing published (POSTs answered in-page: ${posts.join(',') || 'none'})`)
  await o.setRequestInterception(false)
  const h1 = hashes(await store())
  ok(JSON.stringify(h1) === JSON.stringify(h0), `5. the REAL store did not move (${JSON.stringify(h1)})`)
  ok(errs.length === 0, `0 page errors${errs.length ? ': ' + errs.slice(0, 3).join(' | ') : ''}`)
} finally { await br.close() }
console.log(fails ? `FAIL (${fails} failed)` : 'ALL PASS')
process.exit(fails ? 1 : 0)
