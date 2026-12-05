// BETA M451 lark 12-05k (Alex SIGNED, athernyx 56cdaf6): the Move Workbench's Threshold bubble knobs read 'Skin HP' (shell is retired),
// keep 'Bubble duration' / 'Range' and the move's-own note. OWNER, desktop 1280x800. Read only: nothing is saved (POSTs stubbed).
//   OWNER_KEY=... npx tsx scripts/m451-skin-hp-check.mts [--url https://ather.games] [--shots dir]
import puppeteer, { type Page } from 'puppeteer-core'
import { mkdirSync } from 'fs'
import { dismissStartCard } from './lib/start-card.mts'
const flag = (n: string, d: string) => { const i = process.argv.indexOf(n); return i > 0 ? process.argv[i + 1] : d }
const url = flag('--url', 'https://ather.games').replace(/\/$/, ''), shots = flag('--shots', ''), KEY = process.env.OWNER_KEY
if (shots) mkdirSync(shots, { recursive: true })
if (!KEY) { console.error('no OWNER_KEY'); process.exit(2) }
const sleep = (ms: number) => new Promise(r => setTimeout(r, ms)); let fails = 0
const ok = (c: boolean, m: string) => { console.log(`${c ? 'PASS' : 'FAIL'} ${m}`); if (!c) fails++ }
const errs: string[] = []
const br = await puppeteer.launch({ protocolTimeout: 600000, executablePath: process.env.CHROME ?? '/usr/bin/chromium-browser', args: ['--no-sandbox', '--disable-dev-shm-usage', '--mute-audio', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] })
try {
  const P: Page = await (await br.createBrowserContext()).newPage(); await P.setViewport({ width: 1280, height: 800, deviceScaleFactor: 1 })
  P.on('pageerror', e => errs.push(String(e).slice(0, 300)))
  await P.evaluateOnNewDocument('window.__name = (f) => f')
  await P.goto(`${url}/owner?key=${encodeURIComponent(KEY)}`, { waitUntil: 'domcontentloaded', timeout: 60000 }).catch(() => {})
  await sleep(1500)
  await P.evaluateOnNewDocument(() => { const f = window.fetch.bind(window)
    window.fetch = (u, i) => ((i?.method ?? 'GET').toUpperCase() !== 'GET') ? Promise.resolve(new Response('{}', { status: 200 })) : f(u, i)
    navigator.sendBeacon = () => true })
  const waitFor = async (f: () => Promise<boolean>, ms = 60000) => { const t0 = Date.now(); while (Date.now() - t0 < ms) { if (await f().catch(() => false)) return true; await sleep(400) } return false }
  await P.goto(`${url}/shimmer/dev/move-bench`, { waitUntil: 'domcontentloaded', timeout: 90000 }).catch(() => {})
  await dismissStartCard(P).catch(() => {})
  ok(await waitFor(() => P.evaluate(() => !!document.querySelector('[data-move="keeper:threshold"]')), 120000), 'the workbench lists keeper:threshold')
  await P.evaluate(() => (document.querySelector('[data-move="keeper:threshold"]') as HTMLElement).click())
  ok(await waitFor(() => P.evaluate(() => !!document.querySelector('[data-bubble-knobs]')), 30000), 'Threshold shows the bubble knobs')
  const r = await P.evaluate(() => {
    const k = document.querySelector('[data-bubble-knobs]')!
    const lab = (knob: string) => (k.querySelector(`[data-knob="${knob}"]`)?.closest('label')?.firstChild?.textContent ?? '').trim()
    return { secs: lab('bubbleSecs'), hp: lab('bubbleHp'), range: lab('bubbleRange'), text: k.textContent ?? '' }
  })
  console.log('   ', JSON.stringify(r))
  ok(r.hp === 'Skin HP', `the strength knob reads 'Skin HP' (got '${r.hp}')`)
  ok(!/shell/i.test(r.text), 'no "shell" anywhere in the bubble knobs')
  ok(r.secs === 'Bubble duration' && r.range === 'Range', `kept: '${r.secs}', '${r.range}'`)
  ok(/move's own: [\d.]+ s, [\d.]+ HP, [\d.]+ m · the game uses these/.test(r.text), 'kept: the move\'s-own note')
  if (shots) await P.screenshot({ path: `${shots}/bench-threshold.jpg`, type: 'jpeg', quality: 82 })
  ok(errs.length === 0, `no page errors (${errs.length}) ${errs.slice(0, 2).join(' | ')}`)
} finally { await br.close() }
console.log(fails ? `m451-skin-hp: ${fails} FAIL` : 'm451-skin-hp: ALL PASS'); process.exit(fails ? 1 : 0)
