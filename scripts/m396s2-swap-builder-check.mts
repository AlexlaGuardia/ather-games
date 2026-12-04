// ── BETA M396 s1 (redo, Alex 12-04 pm): the World Builder's 'Ather v2' map = the v2 landmass (public/open/ather2) with its 6 zone
// regions + six cities labelled. OWNER, on the BOX (inside `coord.sh browser run`), 1280x800, 2D overview only (no Fly: the box
// never renders the Wilds in 3D). Nothing is saved or published.
//   A. ?mode=builder&map=wilds: the map row lists 'Ather v2' (data-testid map-ather2); the Wilds overview carries no region layer
//   B. ?mode=builder&map=ather2&view=2d: the editor opens the v2 tiles (__terrain.map ather2, its tiles from /open/ather2, none from
//      /open/wilds), the overview draws every tile, and carries the region layer: 6 region labels (canon names) + the places
//      (Glade, Brightstead, Lingston + the five other cities); top-down screenshots (normal + big)
//   C. owner: save-builder answers for map=ather2 (its own draft), and the wilds draft is byte-identical before/after
//   ALWAYS: 0 page errors.
//   npx tsx scripts/m396-ather2-builder-check.mts [--url https://ather.games] [--out docs/looks/m396-v2-2026-12-04]
import puppeteer from 'puppeteer-core'
import { readFileSync, mkdirSync, existsSync } from 'node:fs'
const flag = (n: string, d: string) => { const i = process.argv.indexOf(n); return i > 0 ? process.argv[i + 1] : d }
const url = flag('--url', 'https://ather.games'), out = flag('--out', 'docs/looks/m396-v2-2026-12-04')
mkdirSync(out, { recursive: true })
const KEY = process.env.OWNER_KEY || (existsSync('.env') ? /OWNER_KEY=(.+)/.exec(readFileSync('.env', 'utf8'))?.[1]?.trim() : undefined)
if (!KEY) { console.log('no OWNER_KEY (env or .env)'); process.exit(2) }
let fails = 0
const ok = (c: boolean, m: string) => { console.log(`${c ? '✓' : '✗'} ${m}`); if (!c) fails++ }
const sleep = (ms: number) => new Promise(r => setTimeout(r, ms))
const br = await puppeteer.launch({ protocolTimeout: 300000, executablePath: process.env.CHROME ?? '/usr/bin/chromium-browser', args: ['--no-sandbox', '--disable-dev-shm-usage', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] })
const errs: string[] = []
const owner = await br.createBrowserContext()
const op = await owner.newPage()
await op.goto(`${url}/owner?key=${encodeURIComponent(KEY)}`, { waitUntil: 'domcontentloaded', timeout: 120000 })
await op.goto(`${url}/shimmer/open/nyx-edits`, { waitUntil: 'domcontentloaded', timeout: 120000 })
const draft = (m: string) => op.evaluate(async (m: string) => { const r = await fetch(`/shimmer/save-builder?map=${m}`, { cache: 'no-store' }); return r.ok ? JSON.stringify((await r.json()).draft) : `status ${r.status}` }, m) as Promise<string>
const d0 = await draft('wilds'), a0 = await draft('ather2')
ok(d0.length > 100 && !d0.startsWith('status'), `owner: the wilds draft reads (${d0.length} B)`)
ok(!a0.startsWith('status'), `C. save-builder knows map=ather2 (its own draft, ${a0.length} B)`)
const open = async (q: string, map: string) => {
  const p = await owner.newPage(); await p.setViewport({ width: 1280, height: 800 })
  p.on('pageerror', e => errs.push(`${q}: ${String(e).slice(0, 200)}`))
  await p.evaluateOnNewDocument('window.__name = (f) => f')
  await p.goto(`${url}/shimmer/dev?mode=builder&${q}`, { waitUntil: 'load', timeout: 240000 })
  await p.waitForFunction(`window.__terrain?.ready === true && window.__terrain?.map === "${map}"`, { timeout: 240000, polling: 500 })
  return p
}
const regInfo = (p: Awaited<ReturnType<typeof open>>) => p.evaluate(() => {
  const s = document.querySelector('[data-testid="ov-bands"]')
  return { layer: !!s, labels: [...(s?.querySelectorAll('text[data-band]') ?? [])].map(t => t.textContent), places: [...(s?.querySelectorAll('[data-band-place]') ?? [])].map(g => g.textContent), img: !!s?.querySelector('image')?.getAttribute('href')?.startsWith('data:image/png') }
})
const bins = (p: Awaited<ReturnType<typeof open>>) => p.evaluate(() => performance.getEntriesByType('resource').map(e => new URL(e.name).pathname).filter(n => /^\/open\/(wilds|ather2)\/[^/]+\.bin$/.test(n)))
try {
  // A (M396 s2): no ?map = The Wilds (v2); the map row lists ONE Wilds, no old map, no bands
  let p = await open('view=2d', 'ather2')
  const a = await p.evaluate(() => ({ ids: [...document.querySelectorAll('[data-testid^="map-"]')].map(b => b.getAttribute('data-testid')), btn: document.querySelector('[data-testid="map-ather2"]')?.textContent, txt: document.body.innerText }))
  ok(a.ids.includes('map-ather2') && a.btn === 'The Wilds', `A. the map row lists v2 as 'The Wilds' (${a.ids.join(', ')})`)
  ok(!a.ids.includes('map-wilds') && !a.ids.includes('map-bands') && !/Wilds bands|Ather v2|old Wilds/.test(a.txt), 'A. no old Wilds / Wilds bands / Ather v2 entry')
  ok(!!(await regInfo(p)).layer, 'A. the default overview is v2 (region layer on)')
  await p.screenshot({ path: `${out}/a-builder-default.jpg`, type: 'jpeg', quality: 82 })
  await p.close()
  // B
  p = await open('map=ather2&view=2d', 'ather2')
  await p.waitForSelector('[data-testid="ov-bands"]', { timeout: 60000 }).catch(() => {})
  await p.waitForFunction('window.__overview && window.__overview.drawn() === window.__overview.tiles', { timeout: 180000, polling: 1000 }).catch(() => {})
  await sleep(1500)
  const ov = await p.evaluate('({ tiles: window.__overview.tiles, drawn: window.__overview.drawn(), cols: window.__overview.cols, rows: window.__overview.rows })') as { tiles: number; drawn: number; cols: number; rows: number }
  const b = await bins(p)
  ok(ov.tiles >= 40 && ov.drawn === ov.tiles, `B. overview: ${ov.drawn}/${ov.tiles} v2 tiles drawn (${ov.cols}x${ov.rows} grid)`)
  ok(b.length > 0 && b.every(n => n.startsWith('/open/ather2/')), `B. tiles from /open/ather2 only (${b.length} .bin)`)
  const r = await regInfo(p)
  ok(r.layer && r.img, 'B. the overview carries the region picture')
  ok(JSON.stringify([...r.labels].sort()) === JSON.stringify(['Arid Fields', 'Mana Springs', 'Spirit Meadows', 'Twilight Thicket', 'Wooded Trails', 'the caverns']), `B. 6 region labels (${r.labels.join(' / ')})`)
  ok(['Moonwell Glade', 'Brightstead', 'Lingston', 'Wellspire', 'Duskmarch', 'Sunreach', 'Glintvault', 'Fernwick'].every(n => r.places.includes(n)), `B. places + six cities (${r.places.join(', ')})`)
  await p.screenshot({ path: `${out}/builder-ather2-2d.png` })
  await p.evaluate(() => { const w = document.querySelector<HTMLElement>('[data-testid="overview-wrap"]'); if (!w) return; Object.assign(w.style, { position: 'fixed', left: '0', top: '0', width: '1260px', zIndex: '9999', background: '#0b0f1a', padding: '10px' }); const box = w.children[1] as HTMLElement; if (box) box.style.maxWidth = '1240px' })
  await sleep(1200)
  const big = await p.$('[data-testid="overview-wrap"]'); if (big) await big.screenshot({ path: `${out}/ather2-topdown.png` })
  await p.close()
} catch (e) { ok(false, `run: ${String(e).slice(0, 300)}`) } finally {
  const d1 = await draft('wilds')
  ok(d1 === d0, 'the wilds draft byte-identical (the check never saves)')
  ok(errs.length === 0, `0 page errors${errs.length ? ': ' + errs.join(' | ') : ''}`)
  await br.close()
  console.log(fails ? `FAIL (${fails})` : 'PASS'); process.exit(fails ? 1 : 0)
}
