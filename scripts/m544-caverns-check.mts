// M544 caverns: the life game's arena look behind ?lives=1 (desktop 1280). Non-owner, a fresh browser profile.
// off  /voranyx (no flag): the arcade floor as before (black, no caverns frame)
// on   hatch + dive: the take-C amber floor + the sleeping Ancient drawn; contrast table >= take C's sheet numbers
// trk  the Ancient's inner flank sits on w.radius as the ring closes (natural shrink over game time + a probed radius)
// pk   a head beside the Ancient's head: its hollow-side eye cracks open; away again: it closes
// f    a fall past the rim still writes `struck a sleeping giant` (the sim's cause, unchanged)
// Run: npx tsx scripts/m544-caverns-check.mts [--url https://ather.games] [--shots docs/looks/m544-caverns-build-2026-12-11]
import puppeteer, { type Page } from 'puppeteer-core'
import { mkdirSync } from 'node:fs'
import { installGameClock, waitFor, waitGameSeconds, type Clock } from './lib/game-time.mts'

const flag = (n: string, d: string) => { const i = process.argv.indexOf(n); return i > 0 ? process.argv[i + 1] : d }
const URL0 = flag('--url', 'https://ather.games'), SHOTS = flag('--shots', '')
if (SHOTS) mkdirSync(SHOTS, { recursive: true })
let fails = 0
const ok = (c: boolean, m: string) => { console.log(`  ${c ? 'ok ' : 'XX '} ${m}`); if (!c) fails++ }
const sleep = (ms: number) => new Promise(r => setTimeout(r, ms))
const call = (p: Page, fn: string, ...a: unknown[]) => p.evaluate((f, args) => (window as unknown as Record<string, (...x: unknown[]) => unknown>)[f](...args), fn, a)
const text = (p: Page, sel: string) => p.evaluate((s) => document.querySelector(s)?.textContent ?? '', sel)
type CF = { radius: number; inner: number; centre: number; pts: number; headOnScreen: boolean; eye: number; headX: number; headY: number } | null
const cav = (p: Page) => call(p, '__vxCaverns') as Promise<CF>
// the mean colour of the game canvas (2D) right now
const meanRGB = (p: Page) => p.evaluate(() => {
  const c = [...document.querySelectorAll('canvas')].sort((a, b) => b.width * b.height - a.width * a.height)[0]
  const d = c.getContext('2d')!.getImageData(0, 0, c.width, c.height).data
  let r = 0, g = 0, b = 0, n = 0
  for (let i = 0; i < d.length; i += 64) { r += d[i]; g += d[i + 1]; b += d[i + 2]; n++ }
  return [r / n, g / n, b / n].map(Math.round)
})
const fps = (p: Page) => p.evaluate(`new Promise((res) => { let n = 0; const t0 = performance.now(); const tick = () => { n++; if (performance.now() - t0 < 3000) requestAnimationFrame(tick); else res(+(n / ((performance.now() - t0) / 1000)).toFixed(1)) }; requestAnimationFrame(tick) })`) as Promise<number>
const TAKE_C: Record<string, number> = { mana: 9.12, storm: 9.74, earth: 10.67, water: 5.11, blank: 9.44, grey: 4.66 }

const DESK = '--blink-settings=primaryHoverType=2,availableHoverTypes=2,primaryPointerType=4,availablePointerTypes=4'
const browser = await puppeteer.launch({ executablePath: process.env.CHROME ?? '/usr/bin/chromium-browser', headless: true, args: ['--no-sandbox', '--disable-dev-shm-usage', DESK] })
try {
  const p = await browser.newPage()
  await p.setViewport({ width: 1280, height: 800 })
  const errs: string[] = []
  p.on('pageerror', e => { if (!errs.length) console.log(`  .. first page error: ${String((e as Error).stack ?? e).slice(0, 600)}`); errs.push(String(e).slice(0, 160)) })
  const shot = async (n: string, clip?: { x: number; y: number; width: number; height: number }) => { if (SHOTS) await p.screenshot({ path: `${SHOTS}/${n}.jpg`, type: 'jpeg', quality: 88, ...(clip ? { clip } : {}) }) }
  const open = async (q: string): Promise<Clock> => {
    await p.goto(`${URL0}/voranyx?${q}`, { waitUntil: 'networkidle2', timeout: 60_000 })
    await p.waitForFunction(() => typeof (window as unknown as { __vxLife?: unknown }).__vxLife === 'function', { timeout: 30_000 })
    await sleep(700)
    return installGameClock(p)
  }

  // ---- off: the arcade floor ----
  let clk = await open('probe=1')
  await p.keyboard.press('Enter')
  await waitGameSeconds(clk, 1)
  ok((await cav(p)) === null, 'off: no caverns frame in the arcade')
  const offRGB = await meanRGB(p)
  ok(offRGB[0] < 30 && offRGB[1] < 30 && offRGB[2] < 40, `off: the arcade floor is the old near-black (mean ${offRGB})`)
  const offFps = await fps(p)
  await shot('off-arcade')

  // ---- on: hatch + dive ----
  clk = await open('lives=1&probe=1')
  await p.click('[data-vx-open="0"]'); await sleep(200)
  await p.type('[data-vx-name]', 'Ossel')
  await p.click('[data-vx-niche="water"]'); await sleep(120)
  await p.click('[data-vx-hatch="0"]'); await sleep(400)
  await p.click('[data-vx-dive="0"]')
  ok((await waitFor(clk, async () => !!((await call(p, '__vxLife')) as { run: unknown }).run, { gameS: 3 })).ok, 'on: dive')
  await call(p, '__vxHome')
  await waitGameSeconds(clk, 1)
  const c0 = await cav(p)
  ok(!!c0, 'on: the caverns frame is drawn')
  const onRGB = await meanRGB(p)
  ok(onRGB[0] > 35 && onRGB[0] > onRGB[1] && onRGB[1] > onRGB[2], `on: the floor is the take-C amber (mean ${onRGB})`)
  const ct = await call(p, '__vxCavernsContrast', 0.636) as Record<string, number>
  for (const k of Object.keys(TAKE_C)) ok(ct[k] >= TAKE_C[k], `on: contrast ${k} ${ct[k]} >= take C ${TAKE_C[k]}`)
  console.log(`  .. contrast ${JSON.stringify(ct)}`)
  const onFps = await fps(p)
  await shot('a-run')

  // ---- trk: the Ancient tightens with the ring ----
  {
    const a = await cav(p)
    ok(!!a && a.inner === a.radius && Math.abs(a.centre - a.radius - 120) < 1e-6, `trk: inner flank on the ring (${a?.inner} vs ${a?.radius}, centre ${a?.centre})`)
    await waitGameSeconds(clk, 6)
    const b = await cav(p)
    ok(!!a && !!b && b.radius < a.radius && b.inner === b.radius, `trk: over game time the ring closes and the body follows (${a?.radius.toFixed(1)} -> ${b?.radius.toFixed(1)}, inner ${b?.inner.toFixed(1)})`)
    await call(p, '__vxRadius', 2600)
    await waitGameSeconds(clk, 0.4)
    const c = await cav(p)
    ok(!!c && c.radius <= 2600 && c.radius > 2590 && c.inner === c.radius && Math.abs(c.centre - c.radius - 120) < 1e-6, `trk: probed ring 2600 -> drawn inner ${c?.inner.toFixed(1)}, centre ${c?.centre.toFixed(1)}`)
  }

  // ---- edge view + pk: beside the Ancient's head ----
  await call(p, '__vxNearAncient') // at the rim, inside it, beside the Ancient's head
  await waitGameSeconds(clk, 0.3)
  const e = await cav(p)
  ok(!!e && e.pts > 20, `edge: the Ancient's body drawn along the rim (${e?.pts} pts)`)
  await shot('b-edge')
  // pass 3: beside its BODY, far round the rim from its head (the player's serpent and the Ancient's body side by side)
  await call(p, '__vxNearAncient', 0, 1.6)
  await waitGameSeconds(clk, 0.6)
  const bd = await cav(p)
  ok(!!bd && bd.pts > 20 && !bd.headOnScreen, `body: beside its body the beads are drawn, no head (${bd?.pts} pts, head ${bd?.headOnScreen})`)
  await shot('b2-body')
  await call(p, '__vxNearAncient')
  const pk = await waitFor(clk, async () => ((await cav(p))?.eye ?? 0) > 0.6, { gameS: 3 })
  const h = await cav(p)
  ok(pk.ok && !!h?.headOnScreen, `pk: its eye cracks open beside its head (eye ${h?.eye}, head on screen ${h?.headOnScreen})`)
  await shot('c-head')
  if (SHOTS) {
    // a close-up of the head: zoom in, re-place beside it, then a tight crop round its screen position
    for (let i = 0; i < 4; i++) await p.keyboard.press('=')
    await call(p, '__vxNearAncient')
    await waitGameSeconds(clk, 1.2)
    await shot('d-head-closeup')
    for (let i = 0; i < 4; i++) await p.keyboard.press('-')
  }
  await call(p, '__vxNearAncient', 1400) // the same bearing, 1400 further in: far from its head
  const shut = await waitFor(clk, async () => ((await cav(p))?.eye ?? 1) < 0.1, { gameS: 8 })
  const sc = await cav(p)
  ok(shut.ok, `pk: away from its head the eye closes again (eye ${sc?.eye}, run alive ${!!sc})`)

  // ---- f: a fall at the rim still writes its cause ----
  await call(p, '__vxKill')
  await p.waitForSelector('[data-vx-fell] [data-vx-card]', { timeout: 20_000 }).catch(() => null)
  const card = await text(p, '[data-vx-fell] [data-vx-card]')
  ok(card.includes('how it fell') && card.includes('struck a sleeping giant'), `f: the rim fall card reads \`struck a sleeping giant\``)
  await shot('e-fall')
  console.log(`  .. fps (same session, this browser): arcade ${offFps} · caverns ${onFps}`)
  ok(onFps >= offFps * 0.6, `fps: caverns ${onFps} vs arcade ${offFps} (>= 60%)`)
  ok(errs.length === 0, `no page errors (${errs.length})`)
} finally {
  await browser.close()
}
console.log(fails ? `FAIL ${fails}` : 'PASS')
process.exit(fails ? 1 : 0)
