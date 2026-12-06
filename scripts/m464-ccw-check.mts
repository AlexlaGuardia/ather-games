// M464 Rekindle counter-clockwise turns, on prod (or ARG url). Endless machine (no daily, no posts).
//  D) 1280x800 mouse: left-click turns a tile clockwise, right-click counter-clockwise, one charge each;
//     the board swallows the browser context menu.
//  E) 390x844 REAL touch (CDP Input.dispatchTouchEvent): a short tap turns clockwise; a long-press turns
//     counter-clockwise and does NOT also fire the clockwise tap (one charge, not two).
// Probe: window.__rekindle.rot(r, c) (page.tsx). Shots to <outdir>.
// Usage: npx tsx --import ./scripts/lib/no-arcade-post.mts scripts/m464-ccw-check.mts [outdir] [baseUrl]
import puppeteer from 'puppeteer-core'
import { mkdirSync } from 'fs'
const out = process.argv[2] ?? 'docs/looks/m464-ccw-2026-12-06'; mkdirSync(out, { recursive: true })
const base = process.argv[3] ?? 'https://ather.games'
const sleep = (ms: number) => new Promise(r => setTimeout(r, ms))
let fails = 0
const check = (ok: boolean, msg: string) => { console.log(`${ok ? 'PASS' : 'FAIL'} ${msg}`); if (!ok) fails++ }
const errs: string[] = []
const br = await puppeteer.launch({ protocolTimeout: 120000, executablePath: '/usr/bin/chromium-browser', args: ['--no-sandbox', '--disable-dev-shm-usage', '--mute-audio'] })

async function open(w: number, h: number, touch: boolean) {
  const ctx = await br.createBrowserContext(); const p = await ctx.newPage()
  await p.setViewport({ width: w, height: h, isMobile: touch, hasTouch: touch, deviceScaleFactor: touch ? 2 : 1 })
  if (touch) await p.setUserAgent('Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0 Mobile/15E148 Safari/604.1')
  p.on('pageerror', (e: any) => errs.push(`${w} ` + String(e).slice(0, 200)))
  await p.evaluateOnNewDocument('window.__name = (f) => f')
  // every contextmenu the page sees: was it swallowed?
  await p.evaluateOnNewDocument(() => { (window as any).__cm = []; window.addEventListener('contextmenu', (e) => (window as any).__cm.push(e.defaultPrevented)) })
  await p.goto(`${base}/rekindle`, { waitUntil: 'networkidle2', timeout: 60000 }); await sleep(1200)
  // title: pick endless, START
  await p.evaluate(() => { const b = [...document.querySelectorAll('button')].find(x => /^endless$/i.test((x.textContent || '').trim())); (b as HTMLButtonElement | undefined)?.click() })
  await sleep(200)
  await p.evaluate(() => { const b = [...document.querySelectorAll('button')].find(x => /START/.test(x.textContent || '')); (b as HTMLButtonElement | undefined)?.click() })
  await sleep(900)
  return p
}
const state = (p: any) => p.evaluate(() => {
  const c = document.querySelector('canvas')!.getBoundingClientRect()
  const lab = [...document.querySelectorAll('span')].find(x => /left · par/.test(x.textContent || ''))?.textContent || ''
  const rk = (window as any).__rekindle
  let tile: number[] | null = null
  for (let r = 0; r < 5 && !tile; r++) for (let q = 0; q < 5 && !tile; q++) if (rk?.rot(r, q) != null) tile = [r, q]
  return { rect: { x: c.left, y: c.top, w: c.width, h: c.height }, left: parseInt(lab), tile, probe: !!rk }
})
const rot = (p: any, t: number[]) => p.evaluate((r: number, c: number) => (window as any).__rekindle.rot(r, c), t[0], t[1])
const left = (p: any) => p.evaluate(() => parseInt([...document.querySelectorAll('span')].find(x => /left · par/.test(x.textContent || ''))?.textContent || ''))

// ── D) 1280 mouse ────────────────────────────────────────────────────────────
{
  const p = await open(1280, 800, false)
  const s = await state(p)
  check(s.probe && !!s.tile && Number.isFinite(s.left), `D0 1280: endless board up, probe + charge label read ${JSON.stringify(s)}`)
  if (s.tile) {
    const [r, c] = s.tile, x = s.rect.x + (c + 0.5) * s.rect.w / 5, y = s.rect.y + (r + 0.5) * s.rect.h / 5
    const r0 = await rot(p, s.tile)
    await p.mouse.click(x, y); await sleep(250)
    const r1 = await rot(p, s.tile), l1 = await left(p)
    check(r1 === ((r0 + 1) & 3) && l1 === s.left - 1, `D1 1280: left-click turns clockwise, one charge (rot ${r0}->${r1}, left ${s.left}->${l1})`)
    await p.screenshot({ path: `${out}/a-cw-1280.png` })
    await p.mouse.click(x, y, { button: 'right' }); await sleep(250)
    const r2 = await rot(p, s.tile), l2 = await left(p)
    check(r2 === r0 && l2 === s.left - 2, `D2 1280: right-click turns counter-clockwise, one charge (rot ${r1}->${r2}, left ${l1}->${l2})`)
    await p.mouse.click(x, y, { button: 'right' }); await sleep(250)
    const r3 = await rot(p, s.tile)
    check(r3 === ((r0 + 3) & 3), `D3 1280: a second right-click keeps turning counter-clockwise (rot ${r2}->${r3})`)
    await p.screenshot({ path: `${out}/b-ccw-1280.png` })
    // the board swallows the context menu: real right-clicks above, plus a synthetic one
    const synth = await p.evaluate(() => document.querySelector('canvas')!.dispatchEvent(new MouseEvent('contextmenu', { bubbles: true, cancelable: true })))
    const cm: boolean[] = await p.evaluate(() => (window as any).__cm)
    check(!synth && cm.length > 0 && cm.every(Boolean), `D4 1280: no browser context menu on the board (contextmenu seen ${cm.length}, all prevented ${cm.every(Boolean)})`)
  }
  await p.close()
}

// ── E) 390 real touch ────────────────────────────────────────────────────────
{
  const p = await open(390, 844, true)
  const cdp = await p.createCDPSession()
  const touch = (type: string, x: number, y: number) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: type === 'touchEnd' ? [] : [{ x, y, id: 1, radiusX: 4, radiusY: 4, force: 1 }] })
  const s = await state(p)
  check(s.probe && !!s.tile && Number.isFinite(s.left), `E0 390: endless board up, probe + charge label read ${JSON.stringify(s)}`)
  if (s.tile) {
    const [r, c] = s.tile, x = s.rect.x + (c + 0.5) * s.rect.w / 5, y = s.rect.y + (r + 0.5) * s.rect.h / 5
    const r0 = await rot(p, s.tile)
    await touch('touchStart', x, y); await sleep(70); await touch('touchEnd', x, y); await sleep(300)
    const r1 = await rot(p, s.tile), l1 = await left(p)
    check(r1 === ((r0 + 1) & 3) && l1 === s.left - 1, `E1 390: a tap turns clockwise, one charge (rot ${r0}->${r1}, left ${s.left}->${l1})`)
    await touch('touchStart', x, y); await sleep(800)
    const rHeld = await rot(p, s.tile)
    await touch('touchEnd', x, y); await sleep(300)
    const r2 = await rot(p, s.tile), l2 = await left(p)
    check(rHeld === r0, `E2 390: a long-press turns counter-clockwise while still held (rot ${r1}->${rHeld})`)
    check(r2 === r0 && l2 === s.left - 2, `E3 390: releasing a long-press does not also fire the clockwise tap (rot ${r2}, left ${l1}->${l2}: one charge)`)
    const cm: boolean[] = await p.evaluate(() => (window as any).__cm)
    check(cm.every(Boolean), `E4 390: any contextmenu from the long-press was swallowed (seen ${cm.length})`)
    await p.screenshot({ path: `${out}/c-longpress-390.png` })
  }
  await p.close()
}
check(errs.length === 0, `no page errors (${errs.join(' | ')})`)
await br.close()
console.log(fails ? `RESULT FAIL (${fails})` : 'RESULT PASS')
process.exit(fails ? 1 : 0)
