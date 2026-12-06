// M409 s3: the keeper cloud radius = the zone the open world applies (cast.ts openAreaRadius: Monsoon Veil 3.5, Hush 2.5; s2 drew 7 / 5).
// BETA M409 s2: THE CLOUD IS THE KEEPER'S (Alex 12-04). OWNER, desktop 1280x800. NOTHING IS SAVED (every non-GET answered locally).
// Proves, on the Move Workbench: keeper:monsoon-veil offers ring + cloud dome and plays its saved cloud at its HIDE radius (7 m,
// locked: cast.ts areaSize); a SPIRIT move offers the ring only (no cloud). In the open world (the Ather plot, NOT the Wilds): a cast
// of Monsoon Veil (the real `ather-cast` announcement use-casts fires) draws the cloud dome at radius 7 on the ground at its aim
// point; Hush draws it at 5. 0 page errors.
//   OWNER_KEY=... npx tsx scripts/m409s3-keeper-cloud-radius-check.mts [--url https://ather.games] [--shots docs/looks/m409-s3-2026-12-04]
import puppeteer, { type Page } from 'puppeteer-core'
import { mkdirSync } from 'fs'
import { dismissStartCard } from './lib/start-card.mts'
import { passBirthKit } from './lib/birth-kit.mts'
const flag = (n: string, d: string) => { const i = process.argv.indexOf(n); return i > 0 ? process.argv[i + 1] : d }
const url = flag('--url', 'https://ather.games').replace(/\/$/, ''), shots = flag('--shots', ''), KEY = process.env.OWNER_KEY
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
  ok(await tap('[data-move="keeper:monsoon-veil"]'), 'picked keeper:monsoon-veil'); await sleep(1500)
  const kk = await kinds()
  ok(kk.join() === ',ring,dome', `a keeper move offers ring + cloud dome (${kk.join('|')})`)
  await pause()
  const kv = await P.evaluate(() => (document.querySelector('[data-knob="shape.kind"]') as HTMLSelectElement | null)?.value)
  const area = await P.evaluate(() => document.querySelector('[data-shape-area]')?.getAttribute('data-shape-area'))
  const label = await P.evaluate(() => (document.querySelector('[data-shape-area]') as HTMLElement | null)?.innerText.trim())
  const m1 = await scrubTo(0.4)
  console.log('   bench monsoon', JSON.stringify(m1?.shape))
  ok(kv === 'dome' && m1?.shape?.kind === 'dome' && m1.shape.dome && m1.shape.radius === 3.5 && Number(area) === 3.5 && /locked to this move.s zone$/.test(label ?? ''), `Monsoon Veil's saved cloud dome plays at its zone radius 3.5 (combat r), locked: ${m1?.shape?.radius} m (shown ${area}, '${label}')`)
  await shot('a-bench-monsoon-veil-cloud')
  ok(await tap('[data-move="spirit:mist_cloud"]'), 'picked spirit:mist_cloud'); await sleep(1200)
  const sk = await kinds()
  ok(sk.join() === ',ring', `a spirit move offers the ring only, no cloud (${sk.join('|')})`)
  await shot('b-bench-spirit-ring-only')
  ok(await tap('[data-move="spirit:bolt_rush"]'), 'picked spirit:bolt_rush'); await sleep(1000)
  ok((await kinds()).join() === ',ring', 'another spirit move: ring only')

  // ── the open world (the Ather plot) ──
  await P.goto(`${url}/shimmer/open/ather?spine=0&hour=13`, { waitUntil: 'load', timeout: 240000 }).catch(() => {})
  await dismissStartCard(P).catch(() => {})
  ok(await waitFor(() => P.evaluate(() => !!(window as unknown as { __moveFx?: unknown }).__moveFx), 180000), 'the plot mounted the move-fx listener (open-hands)')
  // a fresh browser is unborn: be born (the default rune), accept the look and the kit, so the shot shows the world
  if (await waitFor(() => P.evaluate(() => !!document.querySelector('[data-panel="birth"]')), 20000)) {
    await sleep(800)
    await P.evaluate(() => { for (const e of document.querySelectorAll<HTMLElement>('button')) if (/^BE BORN/i.test((e.innerText ?? '').trim())) { e.click(); break } })
    await waitFor(() => P.evaluate(() => !!document.querySelector('[data-creator-done]')), 45000)
    await P.evaluate(() => (document.querySelector('[data-creator-done]') as HTMLElement | null)?.click())
    await passBirthKit(P, 15000)
  }
  ok(await waitFor(() => P.evaluate(() => !document.querySelector('[data-panel="birth"], [data-panel="birth-kit"], [data-creator-done]')), 30000), 'born: the world is on screen')
  await sleep(3000); await dismissStartCard(P).catch(() => {}); await sleep(800)
  type KS = { keeperShape?: { key: string; kind: string; radius: number; x: number; y: number; z: number }; live?: { ring: boolean; dome: boolean; puffs: number } }
  const cast = (id: string) => P.evaluate((id: string) => {
    window.dispatchEvent(new CustomEvent('ather-cast', { detail: { moveId: id } }))
    const w = window as unknown as { __moveFx: { keeperShape?: unknown; shapeLive?: () => unknown } }
    return { keeperShape: w.__moveFx.keeperShape, live: w.__moveFx.shapeLive?.() }
  }, id) as Promise<KS>
  const mv = await cast('monsoon-veil')
  console.log('   open monsoon', JSON.stringify(mv))
  ok(mv.keeperShape?.key === 'keeper:monsoon-veil' && mv.keeperShape.kind === 'dome' && mv.keeperShape.radius === 3.5, `a cast of Monsoon Veil draws the cloud dome at its zone radius ${mv.keeperShape?.radius} m (want 3.5)`)
  ok(!!mv.live?.dome && mv.live.puffs === 12, `the dome is in the scene (${mv.live?.puffs} puffs)`)
  await sleep(900); await shot('c-open-monsoon-veil-cloud')
  const still = await P.evaluate(() => (window as unknown as { __moveFx: { shapeLive?: () => { dome: boolean } } }).__moveFx.shapeLive?.())
  ok(!!still?.dome, 'still standing ~1 s later (it lingers its 12 s)')
  const hu = await cast('hush')
  ok(hu.keeperShape?.key === 'keeper:hush' && hu.keeperShape.kind === 'dome' && hu.keeperShape.radius === 2.5, `Hush draws it at ${hu.keeperShape?.radius} m (want 2.5)`)
  await sleep(900); await shot('d-open-hush-cloud')
} finally { await br.close() }
ok(errs.length === 0, `0 page errors${errs.length ? ': ' + errs.join(' | ') : ''}`)
console.log(fails ? `RESULT FAIL (${fails})` : 'RESULT PASS')
process.exit(fails ? 1 : 0)
