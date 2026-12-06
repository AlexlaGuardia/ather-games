// ── M398 s2 (magi-loanM398s2 12-06): the fog of discovery DRIFTS over unwalked land, behind ?fog=1 (default off) ──
// A FRESH keeper (no walked fog saved) at Greg's waymark. P0 without ?fog the fold map has no drift layer (flag off). With ?fog=1:
// P1 the minimap draws the drift (data-fog-share > 0); P2 M opens the fold map and its drift layer shows unwalked cloud (share S1);
// P3 the drift MOVES (the layer's pixels differ 1.2 s apart); shot before. Then she walks (tp ~120 m steps, a few seconds each);
// P4 the fold map's unwalked share falls (S2 < S1) and the walked grid's rev rose; shot after. P5 0 page errors.
//   npx tsx scripts/m398-fog-drift-shot.mts [--url https://ather.games] [--out docs/looks/m398-s2-2026-12-06]
import puppeteer, { type Page } from 'puppeteer-core'
import { mkdirSync } from 'node:fs'
import { dismissStartCard } from './lib/start-card.mts'
const flag = (n: string, d: string) => { const i = process.argv.indexOf(n); return i > 0 ? process.argv[i + 1] : d }
const url = flag('--url', 'https://ather.games'), out = flag('--out', 'docs/looks/m398-s2-2026-12-06'), tag = flag('--tag', 'after')
mkdirSync(out, { recursive: true })
const sleep = (ms: number) => new Promise(r => setTimeout(r, ms))
let fails = 0
const ok = (c: unknown, m: string) => { console.log(`${c ? '✓' : '✗'} ${m}`); if (!c) fails++ }
const errs: string[] = []
const GREG = { x: -300, z: 300 }
const br = await puppeteer.launch({ protocolTimeout: 300000, executablePath: process.env.CHROME ?? '/usr/bin/chromium-browser', args: ['--no-sandbox', '--disable-dev-shm-usage', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] })
const TUT = { v: 1, live: false, greg: { welcome: true, moglins: true, spirits: true, wilds: true }, heard: ['otto', 'tess', 'bonn', 'fennel'], gifts: ['grimoire', 'spike', 'pruner', 'seeds', 'bait', 'rinquest'], owned: true }

async function keeper(q: string): Promise<Page> {
  const p: Page = await (await br.createBrowserContext()).newPage()
  await p.setViewport({ width: 1280, height: 800 })
  p.on('pageerror', e => errs.push(`${q}: ${String(e).slice(0, 200)}`))
  await p.evaluateOnNewDocument('window.__name = (f) => f')
  await p.evaluateOnNewDocument((s: string) => {
    if (location.protocol !== 'https:') return
    { const f = window.fetch.bind(window); window.fetch = (u, i) => ((i?.method ?? 'GET').toUpperCase() !== 'GET' && /save|garden|owner/.test(String(u))) ? Promise.resolve(new Response('{}', { status: 200 })) : f(u, i) }
    if (sessionStorage.getItem('m398fd')) return; sessionStorage.setItem('m398fd', '1')
    localStorage.setItem('ather:shimmer:birthRune', 'star')
    localStorage.setItem('open.tutorial.v1', s)
    localStorage.setItem('open.rinquest.v1', JSON.stringify({ v: 1, state: 'done', step: 0 }))
  }, JSON.stringify(TUT))
  await p.goto(`${url}/shimmer/open/ather?spine=0&hour=14&waymark=greg${q}`, { waitUntil: 'load', timeout: 240000 })
  await p.waitForFunction(() => (window as any).__ather?.zone?.() === 'wilds', { timeout: 240000, polling: 1000 })
  await p.waitForFunction(() => typeof (window as any).__ather?.tp === 'function' && typeof (window as any).__ather?.ground === 'function', { timeout: 60000, polling: 500 })
  await p.waitForFunction(() => typeof (window as any).__atherNet === 'function', { timeout: 120000, polling: 1000 }).catch(() => {})
  await sleep(4000); await dismissStartCard(p).catch(() => false)
  for (let i = 0; i < 4 && await p.evaluate(() => /Resume[\s\S]{0,40}Tooltips/.test(document.body.innerText)); i++) { await p.keyboard.press('Escape'); await sleep(600) }
  return p
}


const BOX = '[data-panel="fold-map"] [data-panzoom]'
async function openMap(p: Page): Promise<boolean> {
  let opened = !!(await p.$(BOX))
  await p.mouse.click(640, 480); await sleep(600)
  for (let i = 0; i < 6 && !opened; i++) { await p.keyboard.press('KeyM'); await sleep(2500); opened = !!(await p.$(BOX)) }
  return opened
}
async function closeMap(p: Page) { for (let i = 0; i < 4 && await p.$(BOX); i++) { await p.keyboard.press('Escape'); await sleep(800) } }
const driftHash = (p: Page) => p.evaluate(() => { const c = document.querySelector('[data-fog-drift]') as HTMLCanvasElement | null; if (!c) return -1; const d = c.getContext('2d')!.getImageData(0, 0, c.width, c.height).data; let h = 0; for (let i = 3; i < d.length; i += 4 * 7) h = (h * 31 + d[i]) >>> 0; return h })
const share = (p: Page) => p.evaluate(() => { const c = document.querySelector('[data-fog-drift]') as HTMLCanvasElement | null; return c ? { s: Number(c.dataset.fogShare ?? -1), rev: Number(c.dataset.fogRev ?? -1) } : null })

try {
  {
    const p = await keeper('')
    ok(await openMap(p), 'P0a. (no ?fog) M opens the fold map'); await sleep(3000)
    ok(!(await p.$('[data-fog-drift]')), 'P0. without ?fog=1 there is no drift layer (default off)')
    await p.close()
  }
  const p = await keeper('&fog=1')
  await sleep(3000)
  const mini = await p.evaluate(() => (document.querySelector('canvas[data-map="mini"]') as HTMLCanvasElement | null)?.dataset.fogShare ?? null)
  ok(mini !== null && Number(mini) > 0, `P1. the minimap draws the drift (unwalked share ${mini})`)
  await p.screenshot({ path: `${out}/before-a-minimap.jpg`, type: 'jpeg', quality: 88, clip: { x: 1080, y: 0, width: 200, height: 200 } })
  ok(await openMap(p), 'P2a. M opens the fold map'); await sleep(4000)
  const s1 = await share(p)
  ok(s1 && s1.s > 0.3, `P2. the fold map's drift layer covers the unwalked land (share ${s1?.s}, rev ${s1?.rev})`)
  const h1 = await driftHash(p); await sleep(1200); const h2 = await driftHash(p)
  ok(h1 >= 0 && h1 !== h2, `P3. the drift moves (${h1} -> ${h2})`)
  await p.screenshot({ path: `${out}/before-b-fold-map.jpg`, type: 'jpeg', quality: 88 })
  await closeMap(p)
  const here = await p.evaluate(() => { const a = (window as any).__ather; return a.wmGround ? a.wmGround() : null }) as { x: number; z: number } | null
  console.log(`   start ${JSON.stringify(here)}`)
  const o = here ?? { x: GREG.x, z: GREG.z }
  for (const [dx, dz] of [[0, -120], [120, -120], [240, -120], [240, 0]]) { await p.evaluate((x: number, z: number) => (window as any).__ather.tp(x, z, 0), o.x + dx, o.z + dz); await sleep(3500) }
  await sleep(4000)
  ok(await openMap(p), 'P4a. M reopens the fold map'); await sleep(4000)
  const s2 = await share(p)
  ok(!!s1 && !!s2 && s2.s < s1.s && s2.rev > s1.rev, `P4. walking cleared fog: share ${s1?.s} -> ${s2?.s}, rev ${s1?.rev} -> ${s2?.rev}`)
  await p.screenshot({ path: `${out}/after-b-fold-map.jpg`, type: 'jpeg', quality: 88 })
  await closeMap(p); await sleep(1500)
  await p.screenshot({ path: `${out}/after-a-minimap.jpg`, type: 'jpeg', quality: 88, clip: { x: 1080, y: 0, width: 200, height: 200 } })
  ok(errs.length === 0, `P5. 0 page errors${errs.length ? `: ${errs.slice(0, 3).join(' | ')}` : ''}`)
} finally { await br.close() }
console.log(fails ? `FAIL (${fails})` : 'PASS')
process.exit(fails ? 1 : 0)
