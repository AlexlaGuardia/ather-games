// ── BETA M435 lark 12-05g (SIGNED all MAIN, athernyx b25e39b): the Move Workbench Line shape keeps Height + Solid, and the Solid
// checkbox carries the MAIN hover tip 'Stands as cover for its Duration.' as its label's title. READ ONLY: nothing is saved.
//   OWNER, desktop 1280x800, box browser: OWNER_KEY=... npx tsx scripts/m435-solid-tip-check.mts [--url https://ather.games]
// Before 12-05g wiring: 2 fails (no title).
import puppeteer from 'puppeteer-core'
import { dismissStartCard } from './lib/start-card.mts'
const flag = (n: string, d: string) => { const i = process.argv.indexOf(n); return i > 0 ? process.argv[i + 1] : d }
const url = flag('--url', 'https://ather.games').replace(/\/$/, ''), KEY = process.env.OWNER_KEY
if (!KEY) { console.error('no OWNER_KEY'); process.exit(2) }
const TIP = 'Stands as cover for its Duration.'
const sleep = (ms: number) => new Promise(r => setTimeout(r, ms)); let fails = 0
const ok = (c: unknown, m: string) => { console.log(`${c ? 'PASS' : 'FAIL'} ${m}`); if (!c) fails++ }
const poll = async (f: () => Promise<boolean>, ms = 60000) => { for (const t0 = Date.now(); Date.now() - t0 < ms; await sleep(400)) { if (await f().catch(() => false)) return true } return false }
const br = await puppeteer.launch({ protocolTimeout: 300000, executablePath: process.env.CHROME ?? '/usr/bin/chromium-browser',
  args: ['--no-sandbox', '--disable-dev-shm-usage', '--mute-audio', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] })
const errs: string[] = []
try {
  const P = await (await br.createBrowserContext()).newPage(); await P.setViewport({ width: 1280, height: 800, deviceScaleFactor: 1 })
  P.on('pageerror', e => errs.push(String(e).slice(0, 300)))
  await P.evaluateOnNewDocument('window.__name = (f) => f')
  await P.goto(`${url}/owner?key=${encodeURIComponent(KEY)}`, { waitUntil: 'domcontentloaded', timeout: 60000 }).catch(() => {})
  await sleep(1500)
  // read only: every non-GET is swallowed, so no save can leave this page
  await P.evaluateOnNewDocument(() => { const f = window.fetch.bind(window)
    window.fetch = (u, i) => ((i?.method ?? 'GET').toUpperCase() !== 'GET') ? Promise.resolve(new Response('{}', { status: 200 })) : f(u, i)
    navigator.sendBeacon = () => true })
  const tap = (sel: string) => P.evaluate((sel: string) => { const e = document.querySelector(sel) as HTMLElement | null; e?.click(); return !!e }, sel)
  await P.goto(`${url}/shimmer/dev/move-bench`, { waitUntil: 'domcontentloaded', timeout: 90000 }).catch(() => {})
  await dismissStartCard(P).catch(() => {})
  ok(await poll(() => P.evaluate(() => document.querySelectorAll('[data-move]').length > 0), 120000), '1. the workbench opened')
  ok(await tap('[data-move="keeper:stonewall"]'), '1. picked keeper:stonewall'); await sleep(1500)
  await tap('[data-targeting="location"]'); await sleep(800)
  await tap('[data-shape-pick="line"]'); await sleep(1000)
  const r = await P.evaluate(() => { const s = document.querySelector('[data-move-setup] [data-wall-shape]')
    const solid = s?.querySelector('[data-knob="lineSolid"]') as HTMLInputElement | null, hgt = s?.querySelector('[data-knob="lineHeight"]')
    return { solidLabel: solid?.closest('label')?.textContent?.trim() ?? null, title: solid?.closest('[title]')?.getAttribute('title') ?? null,
      hgtLabel: hgt?.closest('label')?.firstChild?.textContent?.trim() ?? null } })
  console.log('   ', JSON.stringify(r))
  ok(r.hgtLabel === 'Height', `2. Height labels the line height slider (${r.hgtLabel})`)
  ok(r.solidLabel === 'Solid', `2. Solid labels the toggle (${r.solidLabel})`)
  ok(r.title === TIP, `2. the Solid toggle's title is the signed tip (${r.title})`)
  await P.screenshot({ path: '/tmp/m435-solid-tip.jpg', type: 'jpeg', quality: 80 })
  ok(errs.length === 0, `3. page errors: ${errs.length} ${errs.join(' | ')}`)
} finally { await br.close() }
console.log(fails ? `FAIL (${fails})` : 'PASS'); process.exit(fails ? 1 : 0)
