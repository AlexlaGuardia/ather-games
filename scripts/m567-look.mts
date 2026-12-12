// BETA M567 s1 look: the right mitt on a gun whose grip shows at the hip, today vs thumb back (a fresh owner profile; nothing kept).
//   OWNER_KEY=... npx tsx scripts/m567-look.mts [--url https://ather.games] [--out docs/looks/m567-s1-2026-12-12] [--gun repeater]
import puppeteer from 'puppeteer-core'
import { mkdirSync } from 'node:fs'
const flag = (n: string, d: string) => { const i = process.argv.indexOf(n); return i > 0 ? process.argv[i + 1] : d }
const url = flag('--url', 'https://ather.games'), out = flag('--out', 'docs/looks/m567-s1-2026-12-12'), gun = flag('--gun', 'repeater')
mkdirSync(out, { recursive: true })
const br = await puppeteer.launch({ protocolTimeout: 300000, executablePath: process.env.CHROME ?? '/usr/bin/chromium-browser', args: ['--no-sandbox', '--disable-dev-shm-usage', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--mute-audio'] })
const p = await (await br.createBrowserContext()).newPage(); await p.setViewport({ width: 1280, height: 800 })
await p.evaluateOnNewDocument('window.__name = (f) => f')
await p.goto(`${url}/owner?key=${encodeURIComponent(process.env.OWNER_KEY!)}`, { waitUntil: 'load', timeout: 120000 })
await p.goto(`${url}/shimmer/dev/guns?gun=${gun}&preview=hip`, { waitUntil: 'load', timeout: 240000 })
await p.waitForFunction(() => !!(window as any).__fpGun?.fingers?.()?.R, { timeout: 240000 })
await new Promise(r => setTimeout(r, 1000))
await p.click('[data-adv-toggle="MR"]')
const set = (k: string, v: number) => p.evaluate((k, v) => { const el = document.querySelector(`[data-knob="${k}"]`) as HTMLInputElement
  Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!.call(el, String(v)); el.dispatchEvent(new Event('input', { bubbles: true })) }, k, v)
const c = (await p.$('canvas'))!, box = (await c.boundingBox())!
const shot = async (name: string) => { await new Promise(r => setTimeout(r, 700))
  const R = await p.evaluate(() => (window as any).__fpGun.mitts().R as number[])
  const cx = box.x + (R[0] + 1) / 2 * box.width, cy = box.y + (1 - R[1]) / 2 * box.height, w = 420, h = 340
  const x = Math.max(box.x, Math.min(box.x + box.width - w, cx - w / 2)), y = Math.max(box.y, Math.min(box.y + box.height - h, cy - h / 2))
  await p.screenshot({ path: `${out}/${name}.jpg`, type: 'jpeg', quality: 88, clip: { x, y, width: w, height: h } })
  await c.screenshot({ path: `${out}/${name}-full.jpg`, type: 'jpeg', quality: 80 }); console.log(name, 'R at', R) }
await shot(`c-${gun}-right-today`)
await set('MR_THUMB_BACK', 0.5); await shot(`d-${gun}-right-thumb-back-0.5`)
await br.close()
