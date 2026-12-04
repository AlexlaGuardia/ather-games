// ── BETA M395 s0 (Alex 12-04): the World Builder lists no 'wilds2' / Texas map, and its 'Wilds bands' button shows the live Wilds
// with the 5 climate bands. OWNER, on the BOX (inside `coord.sh browser run`), 1280x800. Nothing is saved or published.
//   A. ?mode=builder&map=wilds: no 'wilds2' button, no 'Ather v2' text; a 'Wilds bands' button; no band layer (flag off)
//   B. ?mode=builder&map=wilds&bands=1&view=2d: the whole-map overview carries the band layer (5 labels = plain directions,
//      the Glade + Brightstead + Lingston); top-down screenshot
//   C. the same in Fly (the default view): the ground drawn with the band tint (screenshot)
//   D. ?mode=builder&map=wilds2: the old link falls back to the Wilds (no wilds2 map left)
//   ALWAYS: the wilds draft unchanged; 0 page errors.
//   npx tsx scripts/m395s0-bands-builder-check.mts [--url https://ather.games] [--out docs/looks/m395-s0-2026-12-04]
import puppeteer from 'puppeteer-core'
import { readFileSync, mkdirSync, existsSync } from 'node:fs'
const flag = (n: string, d: string) => { const i = process.argv.indexOf(n); return i > 0 ? process.argv[i + 1] : d }
const url = flag('--url', 'https://ather.games'), out = flag('--out', 'docs/looks/m395-s0-2026-12-04')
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
const draft = () => op.evaluate(async () => { const r = await fetch('/shimmer/save-builder?map=wilds', { cache: 'no-store' }); return r.ok ? JSON.stringify((await r.json()).draft) : null }) as Promise<string | null>
const d0 = await draft()
ok(!!d0, `owner: the wilds draft reads (${d0?.length} B)`)
const w2 = await op.evaluate(async () => (await fetch('/shimmer/save-builder?map=wilds2', { cache: 'no-store' })).status)
ok(w2 === 400, `save-builder no longer knows map=wilds2 (${w2})`)
const open = async (q: string, map = 'wilds') => {
  const p = await owner.newPage(); await p.setViewport({ width: 1280, height: 800 })
  p.on('pageerror', e => errs.push(`${q}: ${String(e).slice(0, 200)}`))
  await p.evaluateOnNewDocument('window.__name = (f) => f')
  await p.goto(`${url}/shimmer/dev?mode=builder&${q}`, { waitUntil: 'load', timeout: 240000 })
  await p.waitForFunction(`window.__terrain?.ready === true && window.__terrain?.map === "${map}"`, { timeout: 240000, polling: 500 })
  return p
}
const bandInfo = (p: Awaited<ReturnType<typeof open>>) => p.evaluate(() => {
  const s = document.querySelector('[data-testid="ov-bands"]')
  return { layer: !!s, labels: [...(s?.querySelectorAll('text[data-band]') ?? [])].map(t => t.textContent), places: [...(s?.querySelectorAll('[data-band-place]') ?? [])].map(g => g.getAttribute('data-band-place')), img: !!s?.querySelector('image')?.getAttribute('href')?.startsWith('data:image/png') }
})
try {
  // A
  let p = await open('map=wilds&view=2d')
  const a = await p.evaluate(() => ({ ids: [...document.querySelectorAll('[data-testid^="map-"]')].map(b => b.getAttribute('data-testid')), text: document.body.innerText }))
  ok(!a.ids.includes('map-wilds2'), `A. the map row has no wilds2 (Texas) button (${a.ids.join(', ')}); M396 v2 12-04 pm: 'Ather v2' (map-ather2) is back on purpose`)
  ok(a.ids.includes('map-bands') && /Wilds bands/.test(a.text), "A. a 'Wilds bands' button")
  const a2 = await bandInfo(p)
  ok(!a2.layer, 'A. flag off: no band layer on the overview')
  await p.screenshot({ path: `${out}/builder-a-off.png` }); await p.close()
  // B
  p = await open('map=wilds&bands=1&view=2d')
  await p.waitForSelector('[data-testid="ov-bands"]', { timeout: 60000 }).catch(() => {})
  const b = await bandInfo(p)
  ok(b.layer && b.img, 'B. the overview carries the band picture')
  ok(JSON.stringify(b.labels) === JSON.stringify(['South', 'The Spine', 'Northwest', 'Northeast', 'East']), `B. 5 labels, plain directions (${b.labels.join(' / ')})`)
  ok(JSON.stringify(b.places) === JSON.stringify(['glade', 'brightstead', 'lingston']), `B. the Glade, Brightstead, Lingston marked (${b.places.join(', ')})`)
  await sleep(1500)
  await p.screenshot({ path: `${out}/builder-b-bands-2d.png` })
  const ov = await p.$('[data-testid="overview-wrap"]'); if (ov) await ov.screenshot({ path: `${out}/builder-b-overview-topdown.png` })
  // a big top-down for the look: the same overview, its box widened in place (display only; the band layer is vector)
  await p.evaluate(() => { const w = document.querySelector<HTMLElement>('[data-testid="overview-wrap"]'); if (!w) return; Object.assign(w.style, { position: 'fixed', left: '0', top: '0', width: '1260px', zIndex: '9999', background: '#0b0f1a', padding: '10px' }); const box = w.children[1] as HTMLElement; if (box) box.style.maxWidth = '1240px' })
  await sleep(800)
  const big = await p.$('[data-testid="overview-wrap"]'); if (big) await big.screenshot({ path: `${out}/builder-b-overview-topdown-big.png` })
  await p.close()
  // C
  p = await open('map=wilds&bands=1')
  await p.waitForFunction('!!window.__builderFly?.cam()', { timeout: 120000, polling: 500 }).catch(() => {})
  await sleep(6000)
  await p.screenshot({ path: `${out}/builder-c-bands-fly.png` })
  ok((await bandInfo(p)).layer, 'C. Fly page: the overview band layer is up too')
  await p.close()
  // D
  p = await open('map=wilds2')
  ok(true, 'D. ?map=wilds2 opens the Wilds (the old link falls back)')
  await p.close()
} finally {
  const d1 = await draft()
  ok(d1 === d0, 'the wilds draft byte-identical (the check never saves)')
  ok(errs.length === 0, `0 page errors${errs.length ? ': ' + errs.join(' | ') : ''}`)
  await br.close()
  console.log(fails ? `FAIL (${fails})` : 'PASS'); process.exit(fails ? 1 : 0)
}
