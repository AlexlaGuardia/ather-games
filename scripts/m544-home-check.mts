// M544 home: the Voranyx HOME SCREEN behind ?lives=1 (desktop 1280; Alex-locked frame docs/looks/m544-final-2026-12-11/home-t3.jpg).
// Non-owner, a fresh browser profile (its own device store).
// off  /voranyx (no flag): no hall, no home (the arcade as today)
// e    ?lives=1, empty: the amber den canvas is painted (warm, not blank), `Voranyx Caverns`, 3 slots (slot 0's hatch spot in
//      the centre), memorial stones + gear present, no dive / wheel without a serpent, legacy shown
// h    hatch Ossel (water) then Tamsk (storm): the newest hatch wakes; status line (element · stage), 5 shed pips,
//      `sheds n / 5`, `peak length`, `legacy`; the draught moves (two frames differ at the tunnel)
// s    tap the sleeper Ossel: she wakes (centre hollow, dive + wheel act on her), Tamsk goes to sleep in a side hollow
// g    the gear opens the signed explainer, back closes it
// w    the wheel cut opens the WheelScreen for the awake serpent, back returns to the den
// m    the memorial stones open the board: 5 fallen ranked by peak length then sheds (Maro, Fenn, Ithe, Coss, Ulka); tap a
//      row = its card (how it fell, stage, time alive, runs survived); back -> the den
// d    dive starts a run with the awake serpent (the home is gone, the run is hers)
// look shots: home / memorial at 1280 and 390x844
// Run: npx tsx scripts/m544-home-check.mts [--url https://ather.games] [--shots docs/looks/m544-home-build-2026-12-11]
import puppeteer, { type Page } from 'puppeteer-core'
import { mkdirSync } from 'node:fs'
import { installGameClock, waitFor, waitGameSeconds } from './lib/game-time.mts'

const flag = (n: string, d: string) => { const i = process.argv.indexOf(n); return i > 0 ? process.argv[i + 1] : d }
const URL0 = flag('--url', 'https://ather.games'), SHOTS = flag('--shots', '')
if (SHOTS) mkdirSync(SHOTS, { recursive: true })
let fails = 0
const ok = (c: boolean, m: string) => { console.log(`  ${c ? 'ok ' : 'XX '} ${m}`); if (!c) fails++ }
const sleep = (ms: number) => new Promise(r => setTimeout(r, ms))
const has = (p: Page, sel: string) => p.evaluate((s) => !!document.querySelector(s), sel)
const shown = (p: Page, sel: string) => p.evaluate((s) => { const e = document.querySelector(s) as HTMLElement | null; return !!e && e.offsetParent !== null }, sel)
const attr = (p: Page, sel: string, a: string) => p.evaluate((s, k) => document.querySelector(s)?.getAttribute(k) ?? null, sel, a)
const text = (p: Page, sel: string) => p.evaluate((s) => document.querySelector(s)?.textContent ?? '', sel)
const call = (p: Page, fn: string, ...a: unknown[]) => p.evaluate((f, args) => (window as unknown as Record<string, (...x: unknown[]) => unknown>)[f](...args), fn, a)
const run = (p: Page) => p.evaluate(() => ((window as unknown as { __vxLife: () => { run: unknown } }).__vxLife()).run)
const shotEl = async (p: Page, n: string) => {
  if (!SHOTS) return
  const el = await p.$('[data-vx-hall]')
  const box = await el?.boundingBox()
  if (box) await p.screenshot({ path: `${SHOTS}/${n}.jpg`, type: 'jpeg', quality: 88, clip: { x: Math.max(0, box.x - 24), y: Math.max(0, box.y - 70), width: box.width + 48, height: box.height + 94 } })
}
// the den canvas: mean colour + the warm share, and a crop hash at the tunnel (the draught moves)
const canvasRead = (p: Page) => p.evaluate(() => {
  const cv = document.querySelector('[data-vx-hall] canvas') as HTMLCanvasElement
  const ctx = cv.getContext('2d')!, d = ctx.getImageData(0, 0, cv.width, cv.height).data
  let r = 0, g = 0, b = 0, warm = 0, n = 0
  for (let i = 0; i < d.length; i += 4 * 97) { r += d[i]; g += d[i + 1]; b += d[i + 2]; if (d[i] > d[i + 2] + 8 && d[i] > 20) warm++; n++ }
  const dive = document.querySelector('[data-vx-dive]')?.getBoundingClientRect(), cr = cv.getBoundingClientRect(), s = cv.width / cr.width
  let sig = 0
  if (dive) {
    const t = ctx.getImageData(Math.round((dive.left - cr.left) * s), Math.round((dive.top - cr.top) * s), Math.max(1, Math.round(dive.width * s)), Math.max(1, Math.round(dive.height * s))).data
    for (let i = 0; i < t.length; i += 4 * 7) sig = (sig * 31 + t[i] + t[i + 1] * 3 + t[i + 2] * 7) >>> 0
  }
  return { r: r / n, g: g / n, b: b / n, warm: warm / n, sig }
})

const FALLEN = [
  { name: 'Ithe', niche: 'earth', peak: 512, sheds: 2, stage: 'voranyx.shed.2', cause: 'coil' },
  { name: 'Coss', niche: 'water', peak: 301, sheds: 1, stage: 'voranyx.shed.1', cause: 'rival' },
  { name: 'Maro', niche: 'storm', peak: 640, sheds: 4, stage: 'voranyx.shed.4', cause: 'rival' },
  { name: 'Ulka', niche: 'mana', peak: 188, sheds: 0, stage: null, cause: 'coil' },
  { name: 'Fenn', niche: 'mana', peak: 512, sheds: 3, stage: 'voranyx.shed.3', cause: 'giant' },
].map((c, i) => ({ ...c, pair: null, timeAlive: 840 + i * 60, runs: 6 - i, hatched: Date.UTC(2026, 11, 4, 12), fell: Date.UTC(2026, 11, 9 - i, 12) }))

const DESK = '--blink-settings=primaryHoverType=2,availableHoverTypes=2,primaryPointerType=4,availablePointerTypes=4'
const browser = await puppeteer.launch({ executablePath: process.env.CHROME ?? '/usr/bin/chromium-browser', headless: true, args: ['--no-sandbox', '--disable-dev-shm-usage', DESK] })
try {
  const p = await browser.newPage()
  await p.setViewport({ width: 1280, height: 800 })
  const errs: string[] = []
  p.on('pageerror', e => { if (!errs.length) console.log(`  .. first page error: ${String((e as Error).stack ?? e).slice(0, 600)}`); errs.push(String(e).slice(0, 160)) })
  const open = async (q: string) => {
    await p.goto(`${URL0}/voranyx?${q}`, { waitUntil: 'networkidle2', timeout: 60_000 })
    await p.waitForFunction(() => typeof (window as unknown as { __vxLife?: unknown }).__vxLife === 'function', { timeout: 30_000 })
    await sleep(900)
  }
  const hatch = async (slot: number, name: string, el: string) => {
    await p.click(`[data-vx-open="${slot}"]`); await sleep(200)
    await p.type('[data-vx-name]', name); await p.click(`[data-vx-niche="${el}"]`); await sleep(120)
    await p.click(`[data-vx-hatch="${slot}"]`); await sleep(400)
  }

  // ---- off ----
  await open('probe=1')
  ok(!(await has(p, '[data-vx-hall]')) && !(await has(p, '[data-vx-home]')), 'off: no hall, no home without the flag')
  ok(await p.evaluate(() => /best/.test(document.querySelector('[data-vx-score]')?.textContent ?? '')), 'off: the arcade score row (best) as today')

  // ---- e: the empty den ----
  await open('lives=1&probe=1')
  ok((await attr(p, '[data-vx-hall]', 'data-vx-home')) === 'nest', 'e: the home (nest view) shows with ?lives=1')
  await sleep(400)
  const c0 = await canvasRead(p)
  ok(c0.warm > 0.5 && c0.r > c0.b && c0.r > 8, `e: the den is painted warm amber (warm ${(c0.warm * 100).toFixed(0)}%, rgb ${c0.r.toFixed(0)}/${c0.g.toFixed(0)}/${c0.b.toFixed(0)})`)
  ok((await text(p, '[data-vx-caverns]')) === 'Voranyx Caverns', 'e: `Voranyx Caverns` at the top')
  ok((await p.$$('[data-vx-slot]')).length === 3, 'e: 3 slots')
  ok((await attr(p, '[data-vx-slot="0"]', 'data-spot')) === 'center' && (await text(p, '[data-vx-open="0"]')).trim() === '+ hatch', 'e: slot 0 = the hatch spot in the centre hollow, `+ hatch`')
  ok((await shown(p, '[data-vx-mem-open]')) && (await shown(p, '[data-vx-gear]')), 'e: memorial stones + gear pebble present')
  ok(!(await has(p, '[data-vx-dive]')) && !(await has(p, '[data-vx-wheel-open]')), 'e: no dive / wheel without a serpent')
  ok((await text(p, '[data-vx-legacy]')) === 'legacy 0', 'e: `legacy 0` shown')

  // ---- h: hatch two ----
  await hatch(0, 'Ossel', 'water')
  ok((await attr(p, '[data-vx-awake]', 'data-vx-awake')) === 'Ossel' && (await attr(p, '[data-vx-dive]', 'data-vx-dive')) === '0', 'h: Ossel hatched and awake (dive = slot 0)')
  await hatch(1, 'Tamsk', 'storm')
  ok((await attr(p, '[data-vx-awake]', 'data-vx-awake')) === 'Tamsk' && (await attr(p, '[data-vx-slot="1"]', 'data-spot')) === 'center', 'h: the newest hatch (Tamsk) wakes in the centre hollow')
  ok((await attr(p, '[data-vx-slot="0"]', 'data-awake')) === '0' && (await attr(p, '[data-vx-slot="0"]', 'data-spot')) === 'left', 'h: Ossel sleeps in the left hollow')
  ok((await attr(p, '[data-vx-slot="2"]', 'data-spot')) === 'right' && (await has(p, '[data-vx-open="2"]')), 'h: slot 2 = the hatch spot, right')
  ok(await call(p, '__vxLifeShed', 0, 3) === true && await call(p, '__vxLifeShed', 1, 4) === true, 'h: (probe) Ossel 3 sheds, Tamsk 4')
  await sleep(400)
  ok((await text(p, '[data-vx-status-el]')).replace(/\s+/g, ' ').trim() === 'storm · glowing', `h: status \`storm · glowing\` (${(await text(p, '[data-vx-status-el]')).trim()})`)
  ok((await attr(p, '[data-vx-shed-pips]', 'data-vx-shed-pips')) === '4' && (await p.$$('[data-vx-shed-pips] i')).length === 5, 'h: 5 shed pips, 4 lit')
  const st = (await text(p, '[data-vx-status]')).replace(/\s+/g, ' ')
  ok(st.includes('sheds 4 / 5') && st.includes('peak length') && st.includes('legacy 0'), `h: status line \`${st.trim()}\``)
  ok((await text(p, '[data-vx-dive]')).trim() === 'dive', 'h: the tunnel reads `dive`')
  ok((await text(p, '[data-vx-slot="1"] [data-vx-points-label]')).trim() === 'points', 'h: each serpent shows its `points`')
  const f1 = await canvasRead(p); await sleep(500); const f2 = await canvasRead(p)
  ok(f1.sig !== f2.sig, 'h: the draught moves (two frames differ at the tunnel)')

  // ---- s: tap the sleeper ----
  await p.click('[data-vx-slot="0"]'); await sleep(400)
  ok((await attr(p, '[data-vx-awake]', 'data-vx-awake')) === 'Ossel' && (await attr(p, '[data-vx-slot="0"]', 'data-spot')) === 'center', 's: tap Ossel -> she wakes, centre hollow')
  ok((await attr(p, '[data-vx-dive]', 'data-vx-dive')) === '0' && (await attr(p, '[data-vx-wheel-open]', 'data-vx-wheel-open')) === '0', 's: dive + wheel act on Ossel')
  ok((await attr(p, '[data-vx-slot="1"]', 'data-awake')) === '0', 's: Tamsk asleep')
  ok((await text(p, '[data-vx-status-el]')).replace(/\s+/g, ' ').trim() === 'water · marked', 's: status `water · marked`')

  // ---- seed the memorial (5 fallen) and reload: the home keeps the pick of the first living (Ossel) ----
  await p.evaluate((m) => localStorage.setItem('voranyx.memorial.v1', JSON.stringify(m)), FALLEN)
  await open('lives=1&probe=1')
  await sleep(500)
  await shotEl(p, 'home-1280')

  // ---- g: gear ----
  ok(!(await shown(p, '[data-vx-settings]')), 'g: settings closed')
  await p.click('[data-vx-gear]'); await sleep(250)
  ok((await shown(p, '[data-vx-settings]')) && (await text(p, '[data-vx-help]')).includes('points come from growing in a run.'), 'g: the gear opens the signed explainer')
  await p.click('[data-vx-gear-back]'); await sleep(200)
  ok(!(await shown(p, '[data-vx-settings]')), 'g: back closes it')
  {
    // s4f: the gear glints: its brightest pixels vs the floor around it (WCAG ratio of the top-5% gear luminance to the mean of
    // a ring 1.0-1.8x the pebble box around it). Pre-s4f the pebble was dark stone + a faint hub line.
    const gc = await p.evaluate(() => {
  ;(globalThis as unknown as { __name?: unknown }).__name ??= (f: unknown) => f // tsx keepNames shim inside the page
      const cv = document.querySelector('[data-vx-hall] canvas') as HTMLCanvasElement
      const ctx = cv.getContext('2d')!, cr = cv.getBoundingClientRect(), s = cv.width / cr.width
      const g = document.querySelector('[data-vx-gear]')!.getBoundingClientRect()
      const cx = (g.left + g.width / 2 - cr.left) * s, cy = (g.top + g.height / 2 - cr.top) * s, hw = (g.width / 2) * s, hh = (g.height / 2) * s
      const lin = (c: number) => { c /= 255; return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4 }
      const lum = (d: Uint8ClampedArray, i: number) => 0.2126 * lin(d[i]) + 0.7152 * lin(d[i + 1]) + 0.0722 * lin(d[i + 2])
      const W = Math.round(hw * 3.6), H = Math.round(hh * 3.6), x0 = Math.round(cx - W / 2), y0 = Math.round(cy - H / 2)
      const d = ctx.getImageData(x0, y0, W, H).data, inner: number[] = []
      let ring = 0, rn = 0
      for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
        const dx = Math.abs(x + x0 - cx) / hw, dy = Math.abs(y + y0 - cy) / hh, i = (y * W + x) * 4, L = lum(d, i)
        if (dx <= 1 && dy <= 1) inner.push(L); else if (dx <= 1.8 && dy <= 1.8) { ring += L; rn++ }
      }
      inner.sort((a, b) => b - a)
      const top = inner.slice(0, Math.max(1, Math.round(inner.length * 0.05)))
      const hi = top.reduce((a, b) => a + b, 0) / top.length, bg = ring / Math.max(1, rn)
      return { ratio: (hi + 0.05) / (bg + 0.05), hi, bg }
    })
    // bar = WCAG 1.4.11 non-text contrast (3:1) for a UI control
    ok(gc.ratio >= 3, `s4f g: the gear glints against the floor (contrast ${gc.ratio.toFixed(2)} >= 3; hi ${gc.hi.toFixed(3)} bg ${gc.bg.toFixed(3)})`)
    // s4f: lark 12-11i SIGNED words on the home (chips lowercase; the memorial board title capitalised in code)
    ok((await attr(p, '[data-vx-gear]', 'aria-label')) === 'settings', 's4f: gear aria `settings` (12-11i)')
    ok((await text(p, '[data-vx-mem-open]')).trim() === 'memorial', `s4f: the stones read \`memorial\` (12-11i chip) (${(await text(p, '[data-vx-mem-open]')).trim()})`)
    ok((await text(p, '[data-vx-mem-title]')).trim() === 'Memorial', `s4f: the memorial board title \`Memorial\` (titled in code) (${(await text(p, '[data-vx-mem-title]')).trim()})`)
    ok((await text(p, '[data-vx-mem-back]')).replace(/\s+/g, ' ').trim() === '← nest', `s4f: back reads \`← nest\` (12-11i) (${(await text(p, '[data-vx-mem-back]')).trim()})`)
  }

  // ---- w: wheel ----
  await p.click('[data-vx-wheel-open="0"]'); await sleep(600)
  ok((await has(p, '[data-vx-wheel]')) && (await text(p, '[data-vx-wheel-name]')).includes('Ossel'), 'w: the wheel cut opens Ossel\'s wheel')
  await p.click('[data-vx-wheel-back]'); await sleep(300)
  ok(!(await has(p, '[data-vx-wheel]')) && (await attr(p, '[data-vx-hall]', 'data-vx-home')) === 'nest' && (await attr(p, '[data-vx-awake]', 'data-vx-awake')) === 'Ossel', 'w: back returns to the den, Ossel still awake')

  // ---- m: memorial ----
  await p.click('[data-vx-mem-open]'); await sleep(400)
  ok((await attr(p, '[data-vx-hall]', 'data-vx-home')) === 'memorial' && (await shown(p, '[data-vx-memorial]')), 'm: the stones open the memorial board')
  const order = await p.evaluate(() => [...document.querySelectorAll('[data-vx-memorial] [data-vx-card]')].map((c) => c.getAttribute('data-vx-card')).join(','))
  ok(order === 'Maro,Fenn,Ithe,Coss,Ulka', `m: ranked by peak length then sheds (${order})`)
  ok((await text(p, '[data-vx-card="Fenn"]')).includes('peak length 512') && (await text(p, '[data-vx-card="Fenn"]')).includes('sheds 3 / 5'), 'm: a row shows peak length + sheds n / 5')
  ok(!(await has(p, '[data-vx-mem-card]')), 'm: no card open before a tap')
  await p.click('[data-vx-card="Fenn"]'); await sleep(300)
  const card = (await text(p, '[data-vx-mem-card]')).replace(/\s+/g, ' ')
  ok(card.includes('how it fell') && card.includes('struck a sleeping giant') && card.includes('marked') && card.includes('time alive') && card.includes('runs survived'), `m: tap Fenn = its card (${card.trim()})`)
  await shotEl(p, 'memorial-1280')
  await p.click('[data-vx-mem-back]'); await sleep(300)
  ok((await attr(p, '[data-vx-hall]', 'data-vx-home')) === 'nest' && !(await shown(p, '[data-vx-memorial]')), 'm: back -> the den')

  // ---- 390x844 look shots ----
  await p.setViewport({ width: 390, height: 844 }); await sleep(700)
  await shotEl(p, 'home-390')
  await p.click('[data-vx-mem-open]'); await sleep(300); await p.click('[data-vx-card="Fenn"]'); await sleep(300)
  await shotEl(p, 'memorial-390')
  await p.click('[data-vx-mem-back]'); await sleep(300)
  await p.setViewport({ width: 1280, height: 800 }); await sleep(700)

  // ---- d: dive ----
  const clk = await installGameClock(p)
  await p.click('[data-vx-dive="0"]')
  const r = await waitFor(clk, async () => !!(await run(p)), { gameS: 3 })
  ok(r.ok && !(await has(p, '[data-vx-hall]')), 'd: dive starts a run, the home is gone')
  ok(((await run(p)) as { slot: number } | null)?.slot === 0, 'd: the run is Ossel\'s (slot 0)')
  await waitGameSeconds(clk, 0.5)

  ok(errs.length === 0, `no page errors (${errs.length})`)
} finally {
  await browser.close()
}
console.log(`\nM544 home: ${fails ? `FAIL ${fails}` : 'PASS'}`)
process.exit(fails ? 1 : 0)
