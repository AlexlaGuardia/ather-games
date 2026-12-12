// M544 s6a: the life game's portrait touch HUD (plan §5) behind ?lives=1 on a touch screen. Non-owner, fresh profiles.
// D  1280x800 desktop (mouse, fine pointer): a life run shows NO touch HUD, the deck + mouse stay, the screen stays square
// T  390x844 touch (hasTouch + isMobile, a coarse pointer): the hall has no HUD; a dive shows it: portrait screen (h/w 1.5),
//    no deck, camera eased out (zoom 0.87); floating stick: a thumb down anywhere on the left 60% is the centre (knob drawn
//    there), a drag up steers -pi/2, right steers 0, a 5 px drag steers nothing (dead zone), a thumb on the right 40% is
//    no stick; the 72 px boost (bottom-right) boosts while held; the Loop chip (top-right) turns the serpentine on, a stick
//    drag ends it; backgrounded = paused, but not while Loop is on; the Return chip (bottom-left, from 60 s) sits ABOVE the
//    stick zone and a tap on it starts the sink
// Run: npx tsx scripts/m544-s6-touch-check.mts [--url https://ather.games] [--shots docs/looks/m544-s6a-2026-12-12]
import puppeteer, { type Page, type Browser } from 'puppeteer-core'
import { mkdirSync } from 'node:fs'
import { installGameClock, waitGameSeconds, type Clock } from './lib/game-time.mts'

const flag = (n: string, d: string) => { const i = process.argv.indexOf(n); return i > 0 ? process.argv[i + 1] : d }
const URL0 = flag('--url', 'https://ather.games'), SHOTS = flag('--shots', '')
if (SHOTS) mkdirSync(SHOTS, { recursive: true })
let fails = 0
const ok = (c: boolean, m: string) => { console.log(`  ${c ? 'ok ' : 'XX '} ${m}`); if (!c) fails++ }
const sleep = (ms: number) => new Promise(r => setTimeout(r, ms))
const shot = async (p: Page, n: string) => { if (SHOTS) await p.screenshot({ path: `${SHOTS}/${n}.jpg`, type: 'jpeg', quality: 82 }) }
type Ctl = { touch: boolean; target: number | null; boosting: boolean; afk: boolean; paused: boolean; zoom: number }
type Info = { lives: boolean; run: { t: number; sinking: boolean; ret: boolean } | null; ctl: Ctl }
const info = (p: Page) => p.evaluate(() => (window as unknown as { __vxLife: () => unknown }).__vxLife()) as Promise<Info>
const call = (p: Page, fn: string, ...a: unknown[]) => p.evaluate((f, args) => (window as unknown as Record<string, (...x: unknown[]) => unknown>)[f](...args), fn, a)
const has = (p: Page, sel: string) => p.evaluate((s) => !!document.querySelector(s), sel)
const rect = (p: Page, sel: string) => p.evaluate((s) => { const r = document.querySelector(s)?.getBoundingClientRect(); return r ? { x: r.left, y: r.top, w: r.width, h: r.height } : null }, sel)
const home = (p: Page) => p.evaluate(() => { const h = (window as unknown as { __vxHome?: () => boolean }).__vxHome; return h ? h() : false })
const near = (a: number | null | undefined, b: number, tol = 0.02) => typeof a === 'number' && Math.abs(a - b) < tol

const DESK = '--blink-settings=primaryHoverType=2,availableHoverTypes=2,primaryPointerType=4,availablePointerTypes=4'
const launch = (extra: string[]) => puppeteer.launch({ executablePath: process.env.CHROME ?? '/usr/bin/chromium-browser', headless: true, args: ['--no-sandbox', '--disable-dev-shm-usage', '--autoplay-policy=no-user-gesture-required', ...extra] })
const open = async (p: Page): Promise<Clock> => {
  await p.goto(`${URL0}/voranyx?lives=1&probe=1`, { waitUntil: 'networkidle2', timeout: 60_000 })
  await p.waitForFunction(() => typeof (window as unknown as { __vxLife?: unknown }).__vxLife === 'function', { timeout: 30_000 })
  await sleep(800)
  return installGameClock(p)
}
const errsOf = (p: Page) => { const errs: string[] = []; p.on('pageerror', e => { if (!errs.length) console.log(`  .. first page error: ${String((e as Error).stack ?? e).slice(0, 600)}`); errs.push(String(e).slice(0, 160)) }); return errs }

let b: Browser | null = null
try {
  // ---- D: desktop 1280, mouse ----
  console.log('D 1280x800 desktop')
  b = await launch([DESK])
  let p = await b.newPage()
  await p.setViewport({ width: 1280, height: 800 })
  let errs = errsOf(p)
  let clk = await open(p)
  await p.click('[data-vx-open="0"]'); await sleep(200)
  await p.type('[data-vx-name]', 'Ossel'); await p.click('[data-vx-niche="water"]'); await sleep(150)
  await p.click('[data-vx-hatch="0"]'); await sleep(400)
  await p.click('[data-vx-dive="0"]'); await waitGameSeconds(clk, 1, { minRealS: 0.5 })
  let I = await info(p)
  ok(!!I.run, 'D: a life run is live')
  ok(I.ctl.touch === false && !(await has(p, '[data-vx-touch]')), 'D: no touch HUD with a mouse')
  ok(await p.evaluate(() => !!document.body.textContent?.includes('W A S D / mouse')), 'D: the deck/keybind plate stays')
  let sr = await rect(p, '[data-vx-screen]')
  ok(!!sr && Math.abs(sr.h / sr.w - 1) < 0.02, `D: the screen stays square (${sr ? (sr.h / sr.w).toFixed(3) : '-'})`)
  ok(near(I.ctl.zoom, 1, 0.001), `D: camera zoom unchanged (${I.ctl.zoom})`)
  await shot(p, 'a-desktop-1280-no-touch-hud')
  ok(errs.length === 0, `D: no page errors (${errs.length})`)
  await b.close(); b = null

  // ---- T: phone 390x844, touch ----
  console.log('T 390x844 touch')
  b = await launch([])
  p = await b.newPage()
  await p.setViewport({ width: 390, height: 844, hasTouch: true, isMobile: true, deviceScaleFactor: 2 })
  errs = errsOf(p)
  clk = await open(p)
  const tap = async (sel: string) => { const r = await rect(p, sel); if (!r) throw new Error(`no ${sel}`); await p.touchscreen.tap(r.x + r.w / 2, r.y + r.h / 2); await sleep(250) }
  ok(await p.evaluate(() => window.matchMedia('(pointer: coarse)').matches), 'T: the page reads a coarse pointer')
  ok(!(await has(p, '[data-vx-touch]')), 'T: the hall shows no touch HUD')
  await tap('[data-vx-open="0"]')
  await p.type('[data-vx-name]', 'Tamsk'); await tap('[data-vx-niche="storm"]')
  await tap('[data-vx-hatch="0"]'); await sleep(200)
  await shot(p, 'b-phone-hall')
  await tap('[data-vx-dive="0"]'); await waitGameSeconds(clk, 1, { minRealS: 0.5 })
  I = await info(p)
  ok(!!I.run && I.ctl.touch, 'T: a dive runs with the touch HUD on')
  ok(await has(p, '[data-vx-touch]'), 'T: the HUD is on the screen')
  ok(!(await p.evaluate(() => !!document.body.textContent?.includes('drag the stick to steer'))), 'T: no deck under the screen (its height went to the screen)')
  sr = await rect(p, '[data-vx-screen]')
  ok(!!sr && Math.abs(sr.h / sr.w - 1.5) < 0.03, `T: portrait screen h/w ${sr ? (sr.h / sr.w).toFixed(3) : '-'} (1.5)`)
  ok(!!sr && sr.y + sr.h <= 844 + 0.5, `T: the screen fits the phone (bottom ${sr ? Math.round(sr.y + sr.h) : '-'} of 844)`)
  ok(near(I.ctl.zoom, 0.87, 0.001), `T: camera eased out ~15% (zoom ${I.ctl.zoom})`)
  const zr = await rect(p, '[data-vx-stick-zone]')
  ok(!!zr && !!sr && Math.abs(zr.w - sr.w * 0.6) < 1.5 && Math.abs(zr.h - sr.h) < 1.5, `T: the stick zone = left 60% of the screen (${zr ? Math.round(zr.w) : '-'} of ${sr ? Math.round(sr.w) : '-'})`)
  const br = await rect(p, '[data-vx-tboost]')
  ok(!!br && Math.abs(br.w - 72) < 0.6 && Math.abs(br.h - 72) < 0.6, `T: boost button 72 px (${br ? `${br.w}x${br.h}` : '-'})`)
  ok(!!br && !!sr && br.x > sr.x + sr.w * 0.6 && br.y > sr.y + sr.h * 0.75, 'T: boost sits bottom-right, off the stick zone')
  const lr = await rect(p, '[data-vx-loop]')
  ok(!!lr && !!sr && lr.x > sr.x + sr.w * 0.6 && lr.y < sr.y + sr.h * 0.15, 'T: Loop chip top-right')
  ok((await p.evaluate(() => document.querySelector('[data-vx-loop]')?.textContent?.trim())) === 'loop', 'T: Loop chip reads the signed word `loop` (12-11d)')

  // the floating stick
  const x0 = sr!.x + sr!.w * 0.3, y0 = sr!.y + sr!.h * 0.6
  await home(p)
  await p.touchscreen.touchStart(x0, y0); await sleep(120)
  const base = await rect(p, '[data-vx-stick-base]')
  ok(!!base && Math.abs(base.x + base.w / 2 - x0) < 1.5 && Math.abs(base.y + base.h / 2 - y0) < 1.5, 'T: the stick centres where the thumb went down')
  const t0 = (await info(p)).ctl.target
  await p.touchscreen.touchMove(x0 + 3, y0 - 4); await sleep(120)
  ok((await info(p)).ctl.target === t0, 'T: a 5 px drag steers nothing (dead zone 10 px)')
  await p.touchscreen.touchMove(x0, y0 - 60); await sleep(150)
  I = await info(p)
  ok(near(I.ctl.target, -Math.PI / 2), `T: drag up steers up (-pi/2; read ${I.ctl.target?.toFixed(3)})`)
  await shot(p, 'c-phone-stick-up')
  await p.touchscreen.touchMove(x0 + 60, y0); await sleep(150)
  I = await info(p)
  ok(near(I.ctl.target, 0), `T: drag right steers right (0; read ${I.ctl.target?.toFixed(3)})`)
  await p.touchscreen.touchEnd(); await sleep(150)
  ok(!(await has(p, '[data-vx-stick-base]')), 'T: the stick hides on release (the serpent glides on its last heading)')
  // a thumb on the right 40% (not the boost / loop) is no stick
  await home(p); const t1 = (await info(p)).ctl.target
  const xr = sr!.x + sr!.w * 0.8, yr = sr!.y + sr!.h * 0.45
  await p.touchscreen.touchStart(xr, yr); await p.touchscreen.touchMove(xr, yr - 70); await sleep(150)
  ok(!(await has(p, '[data-vx-stick-base]')) && (await info(p)).ctl.target === t1, 'T: a drag on the right 40% is no stick')
  await p.touchscreen.touchEnd(); await sleep(100)

  // boost held
  await p.touchscreen.touchStart(br!.x + 36, br!.y + 36); await sleep(150)
  ok((await info(p)).ctl.boosting, 'T: holding boost boosts')
  await shot(p, 'd-phone-boost-held')
  await p.touchscreen.touchEnd(); await sleep(150)
  ok(!(await info(p)).ctl.boosting, 'T: letting go stops the boost')

  // Loop + background pause
  await tap('[data-vx-loop]')
  ok((await info(p)).ctl.afk && (await p.evaluate(() => document.querySelector('[data-vx-loop]')?.getAttribute('data-vx-loop'))) === 'on', 'T: Loop chip turns the serpentine on')
  await shot(p, 'e-phone-loop-on')
  const hide = () => p.evaluate(() => { Object.defineProperty(document, 'visibilityState', { configurable: true, get: () => 'hidden' }); document.dispatchEvent(new Event('visibilitychange')) })
  const show = () => p.evaluate(() => { Object.defineProperty(document, 'visibilityState', { configurable: true, get: () => 'visible' }); document.dispatchEvent(new Event('visibilitychange')) })
  await hide(); await sleep(200)
  ok(!(await info(p)).ctl.paused, 'T: backgrounded with Loop on: keeps looping (no pause)')
  await show(); await sleep(100)
  await p.touchscreen.touchStart(x0, y0); await p.touchscreen.touchMove(x0 - 40, y0 + 40); await sleep(150); await p.touchscreen.touchEnd(); await sleep(100)
  ok(!(await info(p)).ctl.afk, 'T: a stick drag ends Loop')
  await hide(); await sleep(200)
  ok((await info(p)).ctl.paused && !(await has(p, '[data-vx-touch]')), 'T: backgrounded without Loop: paused (HUD hidden under the pause card)')
  await show(); await tap('[data-pause-resume]'); await sleep(200)
  ok(!(await info(p)).ctl.paused && (await has(p, '[data-vx-touch]')), 'T: resume brings the HUD back')

  // Return from 60 s, above the stick zone
  await call(p, '__vxRunAhead', 60); await home(p); await waitGameSeconds(clk, 0.6, { minRealS: 0.3 })
  ok(await has(p, '[data-vx-return]'), 'T: the Return chip shows at 60 s')
  const rr = await rect(p, '[data-vx-return]')
  ok(!!rr && !!sr && rr.x < sr.x + sr.w * 0.5 && rr.y > sr.y + sr.h * 0.8, 'T: Return sits bottom-left')
  ok(!!rr && await p.evaluate((x, y) => !!document.elementFromPoint(x, y)?.closest('[data-vx-return]'), rr.x + rr.w / 2, rr.y + rr.h / 2), 'T: Return is on top of the stick zone (a tap hits it)')
  await shot(p, 'f-phone-return')
  await tap('[data-vx-return]')
  ok(!!(await info(p)).run?.sinking, 'T: a tap on Return starts the sink')
  await shot(p, 'g-phone-sink')
  ok(errs.length === 0, `T: no page errors (${errs.length})`)
} finally {
  if (b) await b.close()
}
console.log(fails ? `FAIL ${fails}` : 'PASS')
process.exit(fails ? 1 : 0)
