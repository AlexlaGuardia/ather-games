// M562: the shipped hands defaults at Rest / Run / Jump, through the game's own lens + gloves (/shimmer/dev/hands = OpenHands +
// stepFpHands at fov 75, EYE_STAND). A FRESH browser context, so no saved tune: what a new player sees. Asserts the page reads
// the 12-11 defaults (the Rest sliders) and both mitts are on screen at rest (window.__openHands). Owner page: OWNER_KEY.
//   OWNER_KEY=... npx tsx scripts/m562-hands-poses-shot.mts [--url https://ather.games] [--out docs/looks/m562-2026-12-11]
import puppeteer from 'puppeteer-core'
import { mkdirSync } from 'node:fs'
const flag = (n: string, d: string) => { const i = process.argv.indexOf(n); return i > 0 ? process.argv[i + 1] : d }
const url = flag('--url', 'https://ather.games'), out = flag('--out', 'docs/looks/m562-2026-12-11')
mkdirSync(out, { recursive: true })
const KEY = process.env.OWNER_KEY; if (!KEY) { console.log('OWNER_KEY not set'); process.exit(2) }
const br = await puppeteer.launch({ protocolTimeout: 300000, executablePath: process.env.CHROME ?? '/usr/bin/chromium-browser', args: ['--no-sandbox', '--disable-dev-shm-usage', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] })
const p = await (await br.createBrowserContext()).newPage(); await p.setViewport({ width: 1280, height: 800 })
const errs: string[] = []; p.on('pageerror', e => errs.push(String(e).slice(0, 200)))
await p.evaluateOnNewDocument('window.__name = (f) => f')
await p.goto(`${url}/owner?key=${encodeURIComponent(KEY)}`, { waitUntil: 'load', timeout: 120000 })
await p.goto(`${url}/shimmer/dev/hands`, { waitUntil: 'load', timeout: 240000 })
await p.waitForFunction(() => !!(window as any).__openHands && !!document.querySelector('canvas'), { timeout: 240000 })
let fails = 0
const check = (name: string, c: boolean, detail = '') => { if (!c) fails++; console.log(c ? 'PASS' : 'FAIL', name, detail) }
const want: Record<string, number> = { X: 0.345, Z: -0.425, PITCH: -1.67, ROLL: 0.03, DROP_Y: 0.185, SWING_Z: 0.105, JUMP_SPREAD: 0.2 }
const vals = JSON.parse(await p.$eval('[data-values]', el => el.textContent ?? '{}')) as Record<string, number>
const off = Object.entries(want).filter(([k, v]) => Math.abs((vals[k] ?? NaN) - v) > 1e-9)
check('a fresh browser gets the 12-11 defaults', off.length === 0, off.map(([k, v]) => `${k} ${vals[k]} != ${v}`).join(', '))
for (const id of ['rest', 'run', 'jump']) {
  await p.$eval(`[data-preview="${id}"]`, el => (el as HTMLElement).click())
  await new Promise(r => setTimeout(r, id === 'rest' ? 3000 : 1800))
  if (id === 'rest') {
    const r = await p.evaluate(() => (window as any).__openHands.R()) as { x: number; y: number; z: number }
    check('rest: the right mitt sits where the tune puts it', Math.abs(r.x - 0.345) < 0.02 && Math.abs(r.z + 0.425) < 0.02, `(${r.x.toFixed(3)}, ${r.y.toFixed(3)}, ${r.z.toFixed(3)})`)
  }
  await p.screenshot({ path: `${out}/hands-${id}-1280.jpg`, type: 'jpeg', quality: 82 })
}
check('no page errors', errs.length === 0, errs.slice(0, 3).join(' | '))
await br.close(); console.log(fails ? `FAIL ${fails}` : 'ALL PASS'); process.exit(fails ? 1 : 0)
