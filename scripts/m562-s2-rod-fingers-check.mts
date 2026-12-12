// M562 s2 (Alex 12-11 eve): /shimmer/dev/hands, at 1280x800 and 1920x1080, owner. The RINNSTICK sliders move the rod on its own
// (the tip moves, the right mitt stays put); the FINGER sliders close the modelled fingers (the glove's reach along its fingers
// drops) and the hand stays put; the values save into the ONE tune (open:hands-tune.v1) and a reload keeps them; defaults
// (a fresh browser) = today's look (the 11-22 grip, fingers as modelled). Shots: the rod moved off the hand + fingers closed.
// M562 s3: the rinstick sliders now live ONLY with the rinstick action (Actions tab, rinstick cast, paused on key 1, so the
// hand holds still); the fingers sit there too, and moving them no longer jumps to Rest: the tab must stay Actions.
//   OWNER_KEY=... npx tsx scripts/m562-s2-rod-fingers-check.mts [--url https://ather.games] [--out docs/looks/m562-s2-2026-12-11]
import puppeteer from 'puppeteer-core'
import { mkdirSync, readFileSync } from 'node:fs'
const T12 = JSON.parse(readFileSync('docs/handoff/hands-tune-2026-12-12.json', 'utf8')) as Record<string, number>   // M562 s4: Alex's shipped 12-12 tune
const flag = (n: string, d: string) => { const i = process.argv.indexOf(n); return i > 0 ? process.argv[i + 1] : d }
const url = flag('--url', 'https://ather.games'), out = flag('--out', 'docs/looks/m562-s2-2026-12-11')
mkdirSync(out, { recursive: true })
const KEY = process.env.OWNER_KEY; if (!KEY) { console.log('OWNER_KEY not set'); process.exit(2) }
const br = await puppeteer.launch({ protocolTimeout: 300000, executablePath: process.env.CHROME ?? '/usr/bin/chromium-browser', args: ['--no-sandbox', '--disable-dev-shm-usage', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] })
const p = await (await br.createBrowserContext()).newPage()
const errs: string[] = []; p.on('pageerror', e => errs.push(String(e).slice(0, 200)))
await p.evaluateOnNewDocument('window.__name = (f) => f')
await p.goto(`${url}/owner?key=${encodeURIComponent(KEY)}`, { waitUntil: 'load', timeout: 120000 })
let fails = 0
const check = (name: string, c: boolean, detail = '') => { if (!c) fails++; console.log(c ? 'PASS' : 'FAIL', name, detail) }
const sleep = (ms: number) => new Promise(r => setTimeout(r, ms))
type V = { x: number; y: number; z: number }
const d = (a: V | null, b: V | null) => a && b ? Math.hypot(a.x - b.x, a.y - b.y, a.z - b.z) : NaN
const R = () => p.evaluate(() => (window as any).__openHands.R()) as Promise<V>
const tip = () => p.evaluate(() => (window as any).__heldRod?.tip?.() ?? null) as Promise<V | null>
const reach = () => p.evaluate(() => (window as any).__openHands.reach()) as Promise<number>
const setRange = (sel: string, v: number) => p.$eval(sel, (el, v) => {
  const inp = el as HTMLInputElement, set = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!
  set.call(inp, String(v)); inp.dispatchEvent(new Event('input', { bubbles: true }))
}, v)
const settled = async () => { let a = await R(); for (let i = 0; i < 40; i++) { await sleep(150); const b = await R(); if (d(a, b) < 1e-4) return b; a = b } return a }
const open = async () => {
  await p.goto(`${url}/shimmer/dev/hands`, { waitUntil: 'load', timeout: 240000 })
  await p.waitForFunction(() => !!document.querySelector('[data-preview="actions"]') && !!document.querySelector('canvas') && !!(window as any).__openHands, { timeout: 240000 })
  await p.$eval('[data-preview="actions"]', el => (el as HTMLElement).click()); await p.waitForSelector('[data-action="rinstick.cast"]', { timeout: 30000 })
  await p.$eval('[data-action="rinstick.cast"]', el => (el as HTMLElement).click()); await p.$eval('[data-key="0"]', el => (el as HTMLElement).click())   // hold still on key 1
  await p.waitForFunction(() => !!(window as any).__heldRod?.tip?.(), { timeout: 30000 }); await settled()
}
const visible = (sel: string) => p.$eval(sel, el => { el.scrollIntoView({ block: 'center' }); const b = el.getBoundingClientRect(), h = document.elementFromPoint(b.left + b.width / 2, b.top + b.height / 2)
  return b.width > 0 && b.left >= 0 && b.right <= innerWidth + 0.5 && b.top >= 0 && b.bottom <= innerHeight + 0.5 && !!h && (h === el || el.contains(h)) })
for (const [w, h] of [[1280, 800], [1920, 1080]]) {
  await p.setViewport({ width: w, height: h })
  await p.evaluate(() => { localStorage.removeItem('open:hands-tune.v1'); localStorage.removeItem('open:rod-grip.v1') })
  await open()
  const vals0 = JSON.parse(await p.$eval('[data-values]', el => el.textContent ?? '{}'))
  // M562 s4: the shipped look moved to Alex's 12-12 tune (rod re-seated; his curls = the GRIP set, the open CURL_* stay 0)
  check(`${w}: fresh = the shipped look (12-12 grip, grip fingers his, open fingers 0)`, ['X', 'Y', 'Z', 'TILT', 'TURN', 'ROLL', 'LEN'].every(k => Math.abs(vals0[`ROD_${k}`] - T12[`ROD_${k}`]) < 1e-9)
    && ['INDEX', 'MIDDLE', 'FLIPPER', 'THUMB'].every(k => vals0[`GRIP_CURL_${k}`] === T12[`CURL_${k}`] && vals0[`CURL_${k}`] === 0) && vals0.X === 0.345, JSON.stringify(vals0).slice(0, 80))
  const sels = ['X', 'Y', 'Z', 'TILT', 'TURN', 'ROLL', 'LEN'].map(k => `[data-knob="ROD_${k}"]`).concat(['INDEX', 'MIDDLE', 'FLIPPER', 'THUMB'].map(k => `[data-knob="GRIP_CURL_${k}"]`), ['INDEX', 'MIDDLE', 'FLIPPER', 'THUMB'].map(k => `[data-knob="CURL_${k}"]`))
  const vis = await Promise.all(sels.map(visible))
  check(`${w}: every rinnstick + finger slider is on screen and clickable`, vis.every(Boolean), sels.filter((_, i) => !vis[i]).join(' '))
  const h0 = await settled(), t0 = await tip(), r0 = await reach()
  await setRange('[data-knob="ROD_Z"]', 0.16); await setRange('[data-knob="ROD_X"]', 0.12); await setRange('[data-knob="ROD_TILT"]', 0.9); await sleep(600)
  const h1 = await settled(), t1 = await tip()
  check(`${w}: the rinnstick sliders move the rod on its own (the hand stays)`, d(t0, t1) > 0.05 && d(h0, h1) < 1e-3, `tip ${d(t0, t1).toFixed(3)} m, hand ${d(h0, h1).toFixed(4)} m`)
  await p.screenshot({ path: `${out}/rod-moved-${w}.jpg`, type: 'jpeg', quality: 82 })
  // M562 s4: round the rod the right mitt wears the GRIP fingers (closed by default): the open-hand Fingers set does not move it
  for (const k of ['INDEX', 'MIDDLE', 'FLIPPER']) await setRange(`[data-knob="CURL_${k}"]`, 0.8)
  await sleep(600); const rOpenSet = await reach()
  check(`${w}: the open-hand Fingers set leaves the gripping mitt alone`, Math.abs(rOpenSet - r0) < 1e-3, `reach ${r0.toFixed(3)} -> ${rOpenSet.toFixed(3)} m`)
  for (const k of ['INDEX', 'MIDDLE', 'FLIPPER']) await setRange(`[data-knob="GRIP_CURL_${k}"]`, -0.5)
  await setRange('[data-knob="GRIP_CURL_THUMB"]', 0.6); await sleep(600)
  const tabNow = await p.evaluate(() => document.querySelector('[data-tab]')?.getAttribute('data-tab'))
  check(`${w}: the finger sliders keep the tab (Actions)`, tabNow === 'actions' && !!(await p.$('[data-knob="ROD_TILT"]')), `tab ${tabNow}`)
  const h2 = await settled(), r1 = await reach(), t2 = await tip()
  check(`${w}: the grip finger sliders open the gripping fingers (the hand stays)`, r1 > r0 + 0.03 && d(h1, h2) < 1e-3, `reach ${r0.toFixed(3)} -> ${r1.toFixed(3)} m, hand ${d(h1, h2).toFixed(4)} m`)
  await p.screenshot({ path: `${out}/rod-fingers-${w}.jpg`, type: 'jpeg', quality: 82 })
  const saved = await p.evaluate(() => JSON.parse(localStorage.getItem('open:hands-tune.v1') ?? 'null'))
  check(`${w}: saved into the one tune JSON`, Math.abs(saved?.ROD_Z - 0.16) < 0.003 && Math.abs(saved?.ROD_TILT - 0.9) < 0.01 && Math.abs(saved?.GRIP_CURL_INDEX + 0.5) < 0.006 && Math.abs(saved?.CURL_INDEX - 0.8) < 0.006 && saved?.X === 0.345, JSON.stringify(saved).slice(0, 120))
  await open()
  const h3 = await settled(), t3 = await tip(), r3 = await reach()
  const z = await p.$eval('[data-knob="ROD_Z"]', el => Number((el as HTMLInputElement).value)), ci = await p.$eval('[data-knob="GRIP_CURL_INDEX"]', el => Number((el as HTMLInputElement).value))
  check(`${w}: reload keeps the values (sliders, rod, fingers)`, Math.abs(z - 0.16) < 0.003 && Math.abs(ci + 0.5) < 0.006 && d(t2, t3) < 2e-3 && Math.abs(r3 - r1) < 1e-3 && d(h2, h3) < 1e-3, `ROD_Z ${z}, GRIP_CURL_INDEX ${ci}, tip ${d(t2, t3).toFixed(4)}, reach ${r3.toFixed(3)}`)
  await p.evaluate(() => { localStorage.removeItem('open:hands-tune.v1') })
}
check('no page errors', errs.length === 0, errs.slice(0, 3).join(' | '))
await br.close()
console.log(fails ? `FAIL ${fails}` : 'ALL PASS'); process.exit(fails ? 1 : 0)
