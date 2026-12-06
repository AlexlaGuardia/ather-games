// ── BETA M443 (Alex 12-05, Move Bench on Hush): THE PUFF FAMILY + the old-Lightning-save Q fill ──
// GAME leg (default; the Wilds never render in the box browser: tools/edesk-check.sh scripts/m443-puff-check.mts):
//   A = an anonymous Mist-born keeper (her own word Hush): Q casts it; the cloud plays 12 puffs at Alex's tuned puff knobs
//   B = an anonymous OLD Lightning save (no creation pick): the Q plate names Static Burst and Q casts it (before M443: empty Q)
// BENCH leg (--bench; OWNER, this box; saves stubbed): Hush shows the puff sliders at Alex's values, a slider reaches the preview,
//   Location + Line lays the cloud along the line with the same sliders.
//   npx tsx scripts/m443-puff-check.mts [--url https://ather.games] [--shots dir]
//   OWNER_KEY=... npx tsx scripts/m443-puff-check.mts --bench
import puppeteer, { type Page } from 'puppeteer-core'
import { mkdirSync } from 'fs'
import { dismissStartCard } from './lib/start-card.mts'
const flag = (n: string, d: string) => { const i = process.argv.indexOf(n); return i > 0 ? process.argv[i + 1] : d }
const url = flag('--url', 'https://ather.games').replace(/\/$/, ''), BENCH = process.argv.includes('--bench')
const shots = flag('--shots', 'docs/looks/m443-2026-12-05'), KEY = process.env.OWNER_KEY
mkdirSync(shots, { recursive: true })
const sleep = (ms: number) => new Promise(r => setTimeout(r, ms)); let fails = 0
const ok = (c: unknown, m: string) => { console.log(`${c ? 'PASS' : 'FAIL'} ${m}`); if (!c) fails++ }
const errs: string[] = []
const launch = () => puppeteer.launch({ protocolTimeout: 600000, executablePath: process.env.CHROME ?? '/usr/bin/chromium-browser',
  args: ['--no-sandbox', '--disable-dev-shm-usage', '--mute-audio', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] })
const poll = async (f: () => Promise<boolean>, ms = 60000, every = 300) => { for (const t0 = Date.now(); Date.now() - t0 < ms; await sleep(every)) { if (await f().catch(() => false)) return true } return false }


const plate = (p: Page) => p.evaluate(() => document.querySelector('[data-hud="casts"]')?.textContent ?? '')
const msgs = (p: Page) => p.evaluate(() => ((document.querySelector('[data-hud="messages"]') as HTMLElement | null)?.innerText ?? '').replace(/\s+/g, ' ').slice(0, 200))
const pressQ = async (p: Page, cast: () => Promise<boolean>) => {
  for (let k = 0; k < 3; k++) {
    await p.keyboard.press('KeyQ')
    if (await poll(cast, 2500, 100)) return true
    console.log(`   Q #${k + 1} took no cast: messages "${await msgs(p)}" · lock ${await p.evaluate(() => !!document.pointerLockElement)}`)
    await p.mouse.click(640, 400); await sleep(400)
  }
  return false
}
async function toWilds(p: Page, tag: string) {
  await p.goto(`${url}/shimmer/open/ather?spine=0&hour=13&waymark=greg`, { waitUntil: 'load', timeout: 240000 })
  await dismissStartCard(p).catch(() => {})
  ok(await poll(async () => !!(await p.evaluate(() => (window as any).__fight && (window as any).__ather?.look)), 240000), `0. ${tag}: live in the Wilds`)
  await sleep(2500); await p.mouse.click(640, 400); await sleep(600)
}
async function newPage(br: Awaited<ReturnType<typeof launch>>, tag: string, store: Record<string, string>) {
  const p = await (await br.createBrowserContext()).newPage(); await p.setViewport({ width: 1280, height: 800, deviceScaleFactor: 1 })
  p.on('pageerror', e => errs.push(`${tag}: ${String(e).slice(0, 200)}`))
  await p.evaluateOnNewDocument('window.__name = (f) => f')
  await p.evaluateOnNewDocument((s: Record<string, string>) => { for (const [k, v] of Object.entries(s)) localStorage.setItem(k, v) }, store)
  return p
}

async function game() {
  const br = await launch()
  try {
    // A = an anonymous Mist-born keeper: her own word is Hush, its saved cloud (Alex's, move-fx.json) plays on the cast
    const a = await newPage(br, 'A', { 'ather:shimmer:birthRune': 'mist' })
    await toWilds(a, 'A')
    ok(await poll(async () => (await plate(a)).includes('Hush'), 30000), `1. A: the Q plate names Hush (${(await plate(a)).replace(/\s+/g, ' ').slice(0, 80)})`)
    await a.evaluate(() => (window as any).__ather.look(0, -0.35)); await sleep(500)
    ok(await pressQ(a, async () => !!(await a.evaluate(() => (window as any).__moveFx?.keeperShape?.key === 'keeper:hush'))), '2. A: Q casts Hush and its cloud plays')
    await sleep(1200)
    const live = await a.evaluate(() => { const m = (window as any).__moveFx; return { shape: m?.keeperShape, live: m?.shapeLive?.() } })
    console.log(`   cloud ${JSON.stringify(live)}`)
    const pf = live.live?.puff
    ok(live.live?.dome && live.live.puffs === 12, `3. the cloud draws Hush's 12 puffs (dome ${live.live?.dome}, puffs ${live.live?.puffs})`)
    ok(!!pf && pf.line === null && Math.abs(pf.reach - live.shape.radius) < 1e-6, `3. a dome, sized to Hush's zone (reach ${pf?.reach} = radius ${live.shape?.radius})`)
    ok(!!pf && pf.size === 0.9 && pf.range === 0.15 && pf.bob === 0.05 && pf.rise === 0 && pf.drift === 0 && pf.soft === 1, `3. ★ puffs at the tuned size = Alex's Hush (size ${pf?.size} x reach, range ${pf?.range}, soft ${pf?.soft})`)
    await a.screenshot({ path: `${shots}/a-wilds-hush-cloud.jpg`, type: 'jpeg', quality: 82 })
    await a.close()
    // B = an OLD Lightning save: born Lightning, no creation pick recorded (before M407), her own word Forked Bolt is shelved (M441)
    const b = await newPage(br, 'B', { 'ather:shimmer:birthRune': 'lightning' })
    await toWilds(b, 'B')
    ok(await poll(async () => (await plate(b)).includes('Static Burst'), 30000), `4. B (old Lightning save): the Q plate names Static Burst (${(await plate(b)).replace(/\s+/g, ' ').slice(0, 80)})`)
    ok(await pressQ(b, async () => (await msgs(b)).includes('Static Burst')), `4. B: Q casts it (the HUD says "${await msgs(b)}")`)
    await b.close()
  } finally { await br.close() }
  ok(errs.length === 0, `5. page errors: ${errs.length} ${errs.join(' | ')}`)
}

const PUFF_KEYS = ['puffSize', 'puffRange', 'rise', 'bob', 'drift', 'fadeIn', 'fadeOut', 'softness', 'density']
async function bench() {
  if (!KEY) { console.error('no OWNER_KEY'); process.exit(2) }
  const br = await launch()
  try {
    const P = await (await br.createBrowserContext()).newPage(); await P.setViewport({ width: 1280, height: 800, deviceScaleFactor: 1 })
    P.on('pageerror', e => errs.push(String(e).slice(0, 300)))
    await P.evaluateOnNewDocument('window.__name = (f) => f')
    await P.goto(`${url}/owner?key=${encodeURIComponent(KEY)}`, { waitUntil: 'domcontentloaded', timeout: 60000 }).catch(() => {})
    await sleep(1500)
    await P.evaluateOnNewDocument(() => { const f = window.fetch.bind(window)   // read-only: never a save (Alex's live bench)
      window.fetch = (u, i) => ((i?.method ?? 'GET').toUpperCase() !== 'GET') ? Promise.resolve(new Response('{}', { status: 200 })) : f(u, i)
      navigator.sendBeacon = () => true })
    await P.goto(`${url}/shimmer/dev/move-bench`, { waitUntil: 'domcontentloaded', timeout: 90000 }).catch(() => {})
    await dismissStartCard(P).catch(() => {})
    ok(await poll(async () => P.evaluate(() => document.querySelectorAll('[data-move]').length > 0), 120000), 'B1. the workbench opened')
    await P.evaluate(() => (document.querySelector('[data-move="keeper:hush"]') as HTMLElement | null)?.click()); await sleep(2000)
    const knobs = () => P.evaluate((keys: string[]) => Object.fromEntries(keys.map(k => [k, (document.querySelector(`[data-shape-group] [data-knob="shape.${k}"]`) as HTMLInputElement | null)?.value ?? null])), PUFF_KEYS) as Promise<Record<string, string | null>>
    const k0 = await knobs()
    console.log(`   Hush puff sliders ${JSON.stringify(k0)}`)
    ok(PUFF_KEYS.every(k => k0[k] !== null), 'B2. Hush (cloud dome) shows every puff slider + the puff count')
    ok(k0.puffSize === '0.9' && k0.puffRange === '0.15' && k0.density === '12' && k0.fadeIn === '0.35' && k0.fadeOut === '0.8' && k0.softness === '1', 'B2. ★ they sit at Alex\'s Hush look (size 0.9, range 0.15, 12 puffs, in 0.35 s, out 0.8 s, soft 1)')
    const mb = () => P.evaluate(() => (window as any).__moveBench?.shape ?? null)
    const s0 = await mb()
    ok(s0?.kind === 'dome' && s0.puff?.line === null && s0.puff?.size === 0.9, `B3. the preview plays a dome at size 0.9 (${JSON.stringify(s0?.puff)})`)
    await P.screenshot({ path: `${shots}/b-bench-hush-puffs.jpg`, type: 'jpeg', quality: 82 })
    // move one slider (draft only: saves are stubbed): the preview's puffs take it
    await P.evaluate(() => { const el = document.querySelector('[data-shape-group] [data-knob="shape.puffSize"]') as HTMLInputElement
      Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!.call(el, '1.6'); el.dispatchEvent(new Event('input', { bubbles: true })) })
    ok(await poll(async () => (await mb())?.puff?.size === 1.6, 8000, 200), `B4. puff size slider -> the preview puffs (${(await mb())?.puff?.size})`)
    // PUFF + LINE: Location + the Line shape lays the cloud along the line
    await P.evaluate(() => (document.querySelector('[data-targeting="location"]') as HTMLElement | null)?.click()); await sleep(600)
    await P.evaluate(() => (document.querySelector('[data-shape-pick="line"]') as HTMLElement | null)?.click()); await sleep(1500)
    const s1 = await mb(), k1 = await knobs(), note = await P.evaluate(() => document.querySelector('[data-puff-line]')?.textContent ?? null)
    console.log(`   puff + line ${JSON.stringify(s1?.puff)} · note "${note}" · sliders ${JSON.stringify(k1)}`)
    ok(!!s1?.puff?.line && s1.puff.line.len > 0 && Math.abs(s1.puff.reach - s1.puff.line.w / 2) < 1e-6, `B5. puff + Line: the preview lays the puffs along a ${s1?.puff?.line?.len} m line`)
    ok(PUFF_KEYS.every(k => k1[k] !== null) && !!note, 'B5. the line of puffs shows the same puff sliders (+ the line note)')
    ok(s1?.puff?.size === 1.6, 'B5. the tuned puff size carries onto the line')
    await P.screenshot({ path: `${shots}/c-bench-puff-line.jpg`, type: 'jpeg', quality: 82 })
  } finally { await br.close() }
  ok(errs.length === 0, `B6. page errors: ${errs.length} ${errs.join(' | ')}`)
}

await (BENCH ? bench() : game())
console.log(fails ? `${fails} FAIL` : 'ALL PASS')
process.exit(fails ? 1 : 0)
