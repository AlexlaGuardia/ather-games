// BETA M296 s3: the anim editor's FIRST-PERSON panel vs the game's first-person lens (/shimmer/dev/hands = the open world's own
// gloves at fov 75, EYE_STAND). Writes two crops of the same size side by side. Owner (the editor is owner-only).
// Run: OWNER_KEY=... npx tsx scripts/m296s3-fp-compare.mts --out docs/looks/m296s3-2026-11-29
import puppeteer from 'puppeteer-core'
import { mkdirSync } from 'node:fs'
import { dismissStartCard } from './lib/start-card.mts'
const flag = (n: string, d: string) => { const i = process.argv.indexOf(n); return i > 0 ? process.argv[i + 1] : d }
const url = flag('--url', 'https://ather.games'), out = flag('--out', 'docs/looks/m296s3-2026-11-29'), KEY = process.env.OWNER_KEY
mkdirSync(out, { recursive: true })
const sleep = (ms: number) => new Promise(r => setTimeout(r, ms)); const errs: string[] = []
const br = await puppeteer.launch({ protocolTimeout: 300000, executablePath: process.env.CHROME ?? '/usr/bin/chromium-browser', args: ['--no-sandbox', '--disable-dev-shm-usage', '--mute-audio', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] })
let rc = 0
try {
  const P = await (await br.createBrowserContext()).newPage(); await P.setViewport({ width: 1280, height: 860, deviceScaleFactor: 1 })
  P.on('pageerror', e => errs.push(String(e)))
  await P.goto(`${url}/owner?key=${encodeURIComponent(KEY ?? '')}`, { waitUntil: 'domcontentloaded', timeout: 60000 }).catch(() => {})
  await P.evaluateOnNewDocument(() => { const f = window.fetch.bind(window); window.fetch = (u, i) => ((i?.method ?? 'GET').toUpperCase() !== 'GET') ? Promise.resolve(new Response('{}', { status: 200 })) : f(u, i) })
  await P.goto(`${url}/shimmer/dev/anim`, { waitUntil: 'domcontentloaded', timeout: 90000 }).catch(() => {})
  await dismissStartCard(P).catch(() => {})
  for (let i = 0; i < 120; i++) { if (await P.evaluate(() => !!(window as unknown as { __anim?: { state: () => { ready: boolean } } }).__anim?.state().ready).catch(() => false)) break; await sleep(500) }
  await P.evaluate(() => (window as unknown as { __anim: { seek: (u: number) => void } }).__anim.seek(0)); await sleep(1500)
  const r = await P.$eval('[data-panel=fp]', e => { const b = e.getBoundingClientRect(); return { x: b.x, y: b.y, w: b.width, h: b.height } })
  await P.screenshot({ path: `${out}/a-editor-fp.png`, clip: { x: r.x, y: r.y, width: r.w, height: r.h } })
  // the game's lens at the same panel size
  const H = await P.browserContext().newPage();   // same context: the owner cookie (dev pages are owner-gated)
  await H.setViewport({ width: 1280, height: 860, deviceScaleFactor: 1 })
  H.on('pageerror', e => errs.push(String(e)))
  await H.goto(`${url}/shimmer/dev/hands`, { waitUntil: 'domcontentloaded', timeout: 90000 }).catch(() => {}); await dismissStartCard(H).catch(() => {}); await H.waitForSelector('canvas', { timeout: 90000 }).catch(() => {}); await sleep(5000)
  const c = await H.$eval('canvas', e => { const b = e.getBoundingClientRect(); return { x: b.x, y: b.y, w: b.width, h: b.height } })
  await H.screenshot({ path: `${out}/b-game-fp.png`, clip: { x: c.x, y: c.y, width: c.w, height: c.h } })
  console.log(`editor fp panel ${r.w}x${r.h}  game lens canvas ${c.w}x${c.h}`)
} catch (e) { console.log('threw', e); rc = 1 }
console.log(errs.length ? `page errors: ${errs.join(' | ')}` : '0 page errors')
await br.close(); process.exit(rc || (errs.length ? 1 : 0))
