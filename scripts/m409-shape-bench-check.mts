// BETA M409 s1: SPIRIT MOVE SHAPE LAYERS in the Move Workbench (/shimmer/dev/move-bench). OWNER, desktop 1280x800. NOTHING IS SAVED
// (the shape is set on the draft only; Alex tunes + saves in the bench).
// Proves: a spirit move shows the shape group (none / shockwave ring / cloud dome) generated from SHAPE_PARAMS; a no-shape draft
// plays no shape (as before); a RING on an area move (Bolt Rush, expanding) is LOCKED to the engine's area radius (arena-moves
// stateAoe) and draws ONE extra call per panel; a DOME (Mist Cloud) draws its puffs as one instanced call per panel and hides the
// dummy from the caster when it plays on the target (the domeHides hook preview); a keeper move shows no shape group; 0 page errors.
//   OWNER_KEY=... npx tsx scripts/m409-shape-bench-check.mts [--url https://ather.games] [--shots docs/looks/m409-2026-12-03]
import puppeteer, { type Page } from 'puppeteer-core'
import { mkdirSync } from 'fs'
import { dismissStartCard } from './lib/start-card.mts'
const flag = (n: string, d: string) => { const i = process.argv.indexOf(n); return i > 0 ? process.argv[i + 1] : d }
const url = flag('--url', 'https://ather.games').replace(/\/$/, ''), shots = flag('--shots', ''), KEY = process.env.OWNER_KEY
const RING_MOVE = flag('--ring', 'spirit:bolt_rush'), DOME_MOVE = flag('--dome', 'spirit:mist_cloud'), AREA = 1.4
if (shots) mkdirSync(shots, { recursive: true })
if (!KEY) { console.error('no OWNER_KEY'); process.exit(2) }
const sleep = (ms: number) => new Promise(r => setTimeout(r, ms)); let fails = 0
const ok = (c: boolean, m: string) => { console.log(`${c ? 'PASS' : 'FAIL'} ${m}`); if (!c) fails++ }
const errs: string[] = []
type SH = { kind: string; radius: number; area: number | null; hidden: boolean; ring: boolean; dome: boolean; puffs: number } | null
type MB = { calls: number; t: number; frames: number; shape?: SH }

const br = await puppeteer.launch({ protocolTimeout: 600000, executablePath: process.env.CHROME ?? '/usr/bin/chromium-browser', args: ['--no-sandbox', '--disable-dev-shm-usage', '--mute-audio', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] })
try {
  const P: Page = await (await br.createBrowserContext()).newPage(); await P.setViewport({ width: 1280, height: 800, deviceScaleFactor: 1 })
  P.on('pageerror', e => errs.push(String(e).slice(0, 300)))
  await P.evaluateOnNewDocument('window.__name = (f) => f')
  await P.goto(`${url}/owner?key=${encodeURIComponent(KEY)}`, { waitUntil: 'domcontentloaded', timeout: 60000 }).catch(() => {})
  await sleep(1500)
  // nothing may write: every non-GET is answered locally (this check never saves)
  await P.evaluateOnNewDocument(() => { const f = window.fetch.bind(window)
    window.fetch = (u, i) => ((i?.method ?? 'GET').toUpperCase() !== 'GET') ? Promise.resolve(new Response('{}', { status: 200 })) : f(u, i)
    navigator.sendBeacon = () => true })
  const waitFor = async (f: () => Promise<boolean>, ms = 60000) => { const t0 = Date.now(); while (Date.now() - t0 < ms) { if (await f().catch(() => false)) return true; await sleep(500) } return false }
  const shot = (n: string) => shots ? P.screenshot({ path: `${shots}/${n}.png` }) : Promise.resolve()
  const mb = () => P.evaluate(() => (window as unknown as { __moveBench?: unknown }).__moveBench ?? null) as Promise<MB | null>
  const setInput = (sel: string, v: string) => P.evaluate((sel: string, v: string) => {
    const el = document.querySelector(sel) as HTMLInputElement | HTMLSelectElement | null; if (!el) return false
    const proto = el instanceof HTMLSelectElement ? HTMLSelectElement.prototype : HTMLInputElement.prototype
    Object.getOwnPropertyDescriptor(proto, 'value')!.set!.call(el, v); el.dispatchEvent(new Event(el instanceof HTMLSelectElement ? 'change' : 'input', { bubbles: true })); return true
  }, sel, v)
  const tap = (sel: string) => P.evaluate((sel: string) => { const e = document.querySelector(sel) as HTMLElement | null; e?.click(); return !!e }, sel)
  const pause = () => P.evaluate(() => { const b = document.querySelector('[data-act="play"]') as HTMLElement | null; if (b?.textContent === 'Pause') b.click() })
  const scrubTo = async (u: number) => { await setInput('[data-knob="scrub"]', String(u)); await sleep(700); return mb() }

  await P.goto(`${url}/shimmer/dev/move-bench`, { waitUntil: 'domcontentloaded', timeout: 90000 }).catch(() => {})
  await dismissStartCard(P).catch(() => {})
  ok(await waitFor(async () => ((await mb())?.frames ?? 0) > 5 && await P.evaluate(() => document.querySelectorAll('[data-move]').length > 0), 120000), 'the workbench opened and its canvas draws')

  // a keeper move: no shape group
  await tap('[data-move^="keeper:"]'); await sleep(800)
  ok(await P.evaluate(() => !document.querySelector('[data-shape-group]')), 'a keeper move shows no shape group')

  // RING on an area move
  ok(await tap(`[data-move="${RING_MOVE}"]`), `picked ${RING_MOVE}`); await sleep(1200)
  ok(await P.evaluate(() => !!document.querySelector('[data-shape-group]')), 'a spirit move shows the shape group')
  await pause()
  await setInput('[data-knob="dur"]', '1.5'); await sleep(400)
  const none = await scrubTo(0.35)   // baseline: this move's particle-only draw calls at the moment the ring is read
  ok(none?.shape === null, 'no shape on the draft = no shape plays (as before)')
  const calls0 = none?.calls ?? -1
  await setInput('[data-knob="shape.kind"]', 'ring'); await sleep(800)
  const knobs = await P.evaluate(() => [...document.querySelectorAll('[data-shape-group] [data-knob]')].map(e => e.getAttribute('data-knob')))
  const area = await P.evaluate(() => document.querySelector('[data-shape-area]')?.getAttribute('data-shape-area'))
  ok(knobs.includes('shape.grow') && knobs.includes('shape.thickness') && knobs.includes('shape.rim') && knobs.includes('shape.afterBeam') && !knobs.includes('shape.radius'), `ring knobs generated, radius locked (${knobs.join(',')})`)
  ok(Number(area) === AREA, `radius locked to the move's area: ${area} m (want ${AREA})`)
  const r1 = await scrubTo(0.35)
  console.log('   ring', JSON.stringify(r1?.shape), 'calls', calls0, '->', r1?.calls)
  ok(r1?.shape?.kind === 'ring' && r1.shape.radius === AREA && r1.shape.area === AREA && r1.shape.ring, `ring plays at the area radius ${r1?.shape?.radius} m`)
  ok((r1?.calls ?? 0) - calls0 === 2, `ring = one draw call per panel (${calls0} -> ${r1?.calls})`)
  await shot('a-ring-bolt-rush')
  await setInput('[data-knob="shape.color"]', '#ffb03a'); await setInput('[data-knob="shape.thickness"]', '0.5'); await sleep(300)
  await scrubTo(0.3); await shot('b-ring-tuned')

  // DOME (cloud) on Mist Cloud, played on the target: hides the dummy from the caster
  ok(await tap(`[data-move="${DOME_MOVE}"]`), `picked ${DOME_MOVE}`); await sleep(1200)
  await pause()
  await setInput('[data-knob="shape.kind"]', 'dome'); await sleep(400)
  await setInput('[data-knob="at"]', 'target'); await setInput('[data-knob="dur"]', '4'); await sleep(400)
  const dk = await P.evaluate(() => [...document.querySelectorAll('[data-shape-group] [data-knob]')].map(e => e.getAttribute('data-knob')))
  ok(['shape.radius', 'shape.duration', 'shape.churn', 'shape.density', 'shape.color', 'shape.opacity'].every(k => dk.includes(k)), `dome knobs generated (${dk.join(',')})`)
  await setInput('[data-knob="shape.kind"]', ''); await sleep(500)
  const base = await scrubTo(0.5)   // the same moment with no shape: the particle-only draw calls of THIS move
  await setInput('[data-knob="shape.kind"]', 'dome'); await sleep(500)
  const d0 = await scrubTo(0.02)
  const d1 = await scrubTo(0.5)
  console.log('   dome', JSON.stringify(d1?.shape), 'calls', d1?.calls)
  ok(d1?.shape?.kind === 'dome' && d1.shape.dome && d1.shape.puffs === 10 && d1.shape.radius === 3, `dome plays: ${d1?.shape?.puffs} puffs at its own radius ${d1?.shape?.radius} m (the move's area ${d1?.shape?.area} sizes rings only)`)
  ok((d1?.calls ?? 0) - (base?.calls ?? 0) === 2, `dome = one instanced draw per panel (${base?.calls} -> ${d1?.calls})`)
  ok(d1?.shape?.hidden === true, 'the dummy inside the dome is hidden from the caster outside (hook preview)')
  await shot('c-dome-mist-cloud')
  await setInput('[data-knob="shape.density"]', '12'); await setInput('[data-knob="shape.churn"]', '2'); await sleep(300)
  const d2 = await scrubTo(0.6)
  ok(d2?.shape?.puffs === 12, `density knob drives the puff count live (${d2?.shape?.puffs})`)
  ok(d0 !== null, 'scrub read')
  await shot('d-dome-dense')
  await setInput('[data-knob="shape.kind"]', ''); await sleep(500)
  const back = await scrubTo(0.5)
  ok(back?.shape === null && (back?.calls ?? -1) === base?.calls, `shape off again: back to the particle-only calls (${back?.calls} = ${base?.calls})`)
} finally { await br.close() }
ok(errs.length === 0, `0 page errors${errs.length ? ': ' + errs.join(' | ') : ''}`)
console.log(fails ? `RESULT FAIL (${fails})` : 'RESULT PASS')
process.exit(fails ? 1 : 0)
