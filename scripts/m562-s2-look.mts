// M562 s2 look: /shimmer/dev/hands at 1280x800 (owner), the Rinnstick preview, a fresh browser. Three frames on one sheet:
// A today (defaults: the rod at its 11-22 grip, Alex's 12-11 rest pose), B the rod moved OFF the hand by its own sliders (the
// hand where A has it), C the fingers closed by their sliders. B and C raise the rest height to -0.30 FOR THE SHOT ONLY, so the
// mitt is in frame (his tune shows only the knuckles at rest). Nothing is saved: the context is thrown away.
//   OWNER_KEY=... npx tsx scripts/m562-s2-look.mts [--url https://ather.games] [--out docs/looks/m562-s2-2026-12-11]
import puppeteer from 'puppeteer-core'
import { mkdirSync, readFileSync } from 'node:fs'
const flag = (n: string, d: string) => { const i = process.argv.indexOf(n); return i > 0 ? process.argv[i + 1] : d }
const url = flag('--url', 'https://ather.games'), out = flag('--out', 'docs/looks/m562-s2-2026-12-11')
mkdirSync(out, { recursive: true })
const KEY = process.env.OWNER_KEY; if (!KEY) { console.log('OWNER_KEY not set'); process.exit(2) }
const br = await puppeteer.launch({ protocolTimeout: 300000, executablePath: process.env.CHROME ?? '/usr/bin/chromium-browser', args: ['--no-sandbox', '--disable-dev-shm-usage', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] })
const p = await (await br.createBrowserContext()).newPage(); await p.setViewport({ width: 1280, height: 800 })
const errs: string[] = []; p.on('pageerror', e => errs.push(String(e).slice(0, 200)))
await p.evaluateOnNewDocument('window.__name = (f) => f')
await p.goto(`${url}/owner?key=${encodeURIComponent(KEY)}`, { waitUntil: 'load', timeout: 120000 })
const sleep = (ms: number) => new Promise(r => setTimeout(r, ms))
const setRange = (sel: string, v: number) => p.$eval(sel, (el, v) => {
  const inp = el as HTMLInputElement, set = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!
  set.call(inp, String(v)); inp.dispatchEvent(new Event('input', { bubbles: true }))
}, v)
await p.goto(`${url}/shimmer/dev/hands?preview=rod`, { waitUntil: 'load', timeout: 240000 })
await p.waitForFunction(() => !!(window as any).__heldRod?.tip?.(), { timeout: 240000 })
const rodView = async () => { await p.$eval('[data-preview="rod"]', el => (el as HTMLElement).click()); await sleep(2500) }
const shot = async (name: string) => { const c = await p.$('canvas'); await c!.screenshot({ path: `${out}/${name}.png` }) }
await rodView(); await shot('a-today')
await setRange('[data-knob="REST_Y"]', -0.3)
await setRange('[data-knob="ROD_X"]', -0.16); await setRange('[data-knob="ROD_Z"]', 0.1); await setRange('[data-knob="ROD_TILT"]', 0.5); await setRange('[data-knob="ROD_ROLL"]', 0.5)
await rodView(); await shot('b-rod-moved')
for (const k of ['INDEX', 'MIDDLE', 'FLIPPER']) await setRange(`[data-knob="CURL_${k}"]`, 0.85)
await setRange('[data-knob="CURL_THUMB"]', 0.7)
await rodView(); await shot('c-fingers-closed')
const vals = await p.$eval('[data-values]', el => el.textContent ?? '')
const img = (n: string) => `data:image/png;base64,${readFileSync(`${out}/${n}.png`).toString('base64')}`
const cap = [['a-today', 'A · today: defaults (the rod at its grip; your 12-11 rest)'], ['b-rod-moved', 'B · Rinnstick sliders: across -0.16, out 0.10, tilt 0.50, roll 0.50 (rest height -0.30 for the shot)'], ['c-fingers-closed', 'C · + Fingers: index / middle / ring+pinky 0.85, thumb 0.70']]
await p.setViewport({ width: 1960, height: 560 })
await p.setContent(`<body style="margin:0;background:#14131a;color:#ddd6ea;font:14px sans-serif;display:flex;gap:10px;padding:10px">${cap.map(([n, t]) => `<figure style="margin:0;width:640px"><img src="${img(n)}" style="width:640px;display:block"><figcaption style="padding:6px 2px">${t}</figcaption></figure>`).join('')}</body>`)
await sleep(500); await p.screenshot({ path: `${out}/sheet.jpg`, type: 'jpeg', quality: 82, fullPage: true })
console.log('values', vals.slice(0, 60), '... errors', errs.length); await br.close()
