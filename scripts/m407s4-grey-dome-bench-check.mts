// BETA M407 s4: GREY ARENA's dome is a saved MOVE SHAPE (Move Workbench). OWNER, desktop 1280x800. NOTHING IS SAVED (every
// non-GET answered locally). Proves on the bench: keeper:grey-arena is listed, offers ring + cloud dome, and plays its saved grey
// dome at its HOLD radius (3.5 m = 7 m across, locked: cast.ts openAreaRadius, the open world's disc), not the knob. 0 page errors.
//   OWNER_KEY=... npx tsx scripts/m407s4-grey-dome-bench-check.mts [--url https://ather.games] [--shots docs/looks/m407-s4-2026-12-04]
import puppeteer, { type Page } from 'puppeteer-core'
import { mkdirSync } from 'fs'
import { dismissStartCard } from './lib/start-card.mts'
const flag = (n: string, d: string) => { const i = process.argv.indexOf(n); return i > 0 ? process.argv[i + 1] : d }
const url = flag('--url', 'https://ather.games').replace(/\/$/, ''), shots = flag('--shots', 'docs/looks/m407-s4-2026-12-04'), KEY = process.env.OWNER_KEY
if (shots) mkdirSync(shots, { recursive: true })
if (!KEY) { console.error('no OWNER_KEY'); process.exit(2) }
const sleep = (ms: number) => new Promise(r => setTimeout(r, ms)); let fails = 0
const ok = (c: boolean, m: string) => { console.log(`${c ? 'PASS' : 'FAIL'} ${m}`); if (!c) fails++ }
const errs: string[] = []
type SH = { kind: string; radius: number; area: number | null; ring: boolean; dome: boolean; puffs: number } | null
type MB = { calls: number; t: number; frames: number; shape?: SH }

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
  const waitFor = async (f: () => Promise<boolean>, ms = 60000) => { const t0 = Date.now(); while (Date.now() - t0 < ms) { if (await f().catch(() => false)) return true; await sleep(500) } return false }
  const shot = (n: string) => shots ? P.screenshot({ path: `${shots}/${n}.jpg`, type: 'jpeg', quality: 85 }) : Promise.resolve()
  const mb = () => P.evaluate(() => (window as unknown as { __moveBench?: unknown }).__moveBench ?? null) as Promise<MB | null>
  const setInput = (sel: string, v: string) => P.evaluate((sel: string, v: string) => {
    const el = document.querySelector(sel) as HTMLInputElement | HTMLSelectElement | null; if (!el) return false
    const proto = el instanceof HTMLSelectElement ? HTMLSelectElement.prototype : HTMLInputElement.prototype
    Object.getOwnPropertyDescriptor(proto, 'value')!.set!.call(el, v); el.dispatchEvent(new Event(el instanceof HTMLSelectElement ? 'change' : 'input', { bubbles: true })); return true
  }, sel, v)
  const tap = (sel: string) => P.evaluate((sel: string) => { const e = document.querySelector(sel) as HTMLElement | null; e?.click(); return !!e }, sel)
  const pause = () => P.evaluate(() => { const b = document.querySelector('[data-act="play"]') as HTMLElement | null; if (b?.textContent === 'Pause') b.click() })
  const scrubTo = async (u: number) => { await setInput('[data-knob="scrub"]', String(u)); await sleep(700); return mb() }
  const kinds = () => P.evaluate(() => [...document.querySelectorAll('[data-knob="shape.kind"] option')].map(o => (o as HTMLOptionElement).value))

  // ── the bench ──
  await P.goto(`${url}/shimmer/dev/move-bench`, { waitUntil: 'domcontentloaded', timeout: 90000 }).catch(() => {})
  await dismissStartCard(P).catch(() => {})
  ok(await waitFor(async () => ((await mb())?.frames ?? 0) > 5 && await P.evaluate(() => document.querySelectorAll('[data-move]').length > 0), 120000), 'the workbench opened and its canvas draws')
  ok(await tap('[data-move="keeper:grey-arena"]'), 'picked keeper:grey-arena'); await sleep(1500)
  const kk = await kinds()
  ok(kk.join() === ',ring,dome', `a keeper move offers ring + cloud dome (${kk.join('|')})`)
  await pause()
  const kv = await P.evaluate(() => (document.querySelector('[data-knob="shape.kind"]') as HTMLSelectElement | null)?.value)
  const area = await P.evaluate(() => document.querySelector('[data-shape-area]')?.getAttribute('data-shape-area'))
  const m1 = await scrubTo(0.4)
  console.log('   bench grey-arena', JSON.stringify(m1?.shape))
  ok(kv === 'dome' && m1?.shape?.kind === 'dome' && !!m1.shape.dome && m1.shape.radius === 3.5 && Number(area) === 3.5 && m1.shape.puffs >= 8,
    `Grey Arena's saved grey dome plays at its hold radius, locked: ${m1?.shape?.radius} m (shown ${area}), ${m1?.shape?.puffs} puffs`)
  await shot('a-bench-grey-arena-dome')
  ok(errs.length === 0, `page errors: ${errs.length} ${errs.join(' | ')}`)
} finally { await br.close() }
console.log(fails ? `FAIL (${fails})` : 'PASS'); process.exit(fails ? 1 : 0)
