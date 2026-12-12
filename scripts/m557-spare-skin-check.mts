// M557 spare skin + M558 skin bump, behind ?lives=1 (desktop 1280). Non-owner, a fresh browser profile (its own device store).
// w  hatch a throwaway life, grant points, buy shed nodes 1..4 at L1 then the spare skin L1 -> L3 through the wheel UI
//    (signed name + fx in the panel; legacy may pay it, no shed gate: 0 sheds reached)
// g  dive, eat your own colour: the skin grows (HUD `spare skin`, toast `skin grown`)
// b  a rival body across your head: no fall, `skin torn`, a flare, the two bodies thrown apart, the rival lives
// s2 (review fixes): with/without shots at play zoom, the own-colour eat frame, the hit burst with the toast cleared, the
//    after-shot held once the whole bodies read apart, the node named on the wheel + its ring + 12 px of floor, regrow shots
// r  the regrow chip counts down (`skin N s`, N <= 30), then the skin grows back (`spare skin`)
// Run: npx tsx scripts/m557-spare-skin-check.mts [--url https://ather.games] [--shots docs/looks/m557-2026-12-11]
import puppeteer, { type Page } from 'puppeteer-core'
import { mkdirSync } from 'node:fs'
import { installGameClock, waitFor, type Clock } from './lib/game-time.mts'

const flag = (n: string, d: string) => { const i = process.argv.indexOf(n); return i > 0 ? process.argv[i + 1] : d }
const URL0 = flag('--url', 'https://ather.games'), SHOTS = flag('--shots', '')
if (SHOTS) mkdirSync(SHOTS, { recursive: true })
let fails = 0
const ok = (c: boolean, m: string) => { console.log(`  ${c ? 'ok ' : 'XX '} ${m}`); if (!c) fails++ }
const sleep = (ms: number) => new Promise(r => setTimeout(r, ms))
const shot = async (p: Page, n: string) => { if (SHOTS) await p.screenshot({ path: `${SHOTS}/${n}.jpg`, type: 'jpeg', quality: 88 }) }
const call = (p: Page, fn: string, ...a: unknown[]) => p.evaluate((f, args) => (window as unknown as Record<string, (...x: unknown[]) => unknown>)[f](...args), fn, a)
const has = (p: Page, sel: string) => p.evaluate((s) => !!document.querySelector(s), sel)
const text = (p: Page, sel: string) => p.evaluate((s) => document.querySelector(s)?.textContent?.trim() ?? '', sel)
const attr = (p: Page, sel: string, a: string) => p.evaluate((s, k) => document.querySelector(s)?.getAttribute(k) ?? null, sel, a)
type Skin = { owned: boolean; up: boolean; regrowIn: number | null; t: number; alive: boolean; flares: number; other: number | null; otherAlive: boolean | null; flareAt: number | null; tornAt: number; sep: number; gap: number; reach: number | null } | null
const hold = (p: Page, on: boolean) => call(p, '__vxHold', on)
const skin = (p: Page) => call(p, '__vxSkin') as Promise<Skin>
const lvl = async (p: Page, id: string) => Number(await attr(p, `[data-vx-node="${id}"]`, 'data-level'))
const buy = async (p: Page, id: string) => {
  const h = await p.$(`[data-vx-node="${id}"] circle:nth-of-type(2)`)
  if (!h) return { ok: false, why: 'no node' }
  await h.click(); await sleep(150)
  const before = await lvl(p, id)
  const dis = await p.evaluate((s) => (document.querySelector(s) as HTMLButtonElement | null)?.disabled ?? true, `[data-vx-buy="${id}"]`)
  if (dis) return { ok: false, why: await attr(p, `[data-vx-buy="${id}"]`, 'data-why') }
  await p.click(`[data-vx-buy="${id}"]`); await sleep(180)
  return { ok: (await lvl(p, id)) === before + 1, why: '' }
}

const DESK = '--blink-settings=primaryHoverType=2,availableHoverTypes=2,primaryPointerType=4,availablePointerTypes=4'
const browser = await puppeteer.launch({ executablePath: process.env.CHROME ?? '/usr/bin/chromium-browser', headless: true, args: ['--no-sandbox', '--disable-dev-shm-usage', DESK] })
try {
  const p = await browser.newPage()
  await p.setViewport({ width: 1280, height: 800 })
  const errs: string[] = []
  p.on('pageerror', e => { if (!errs.length) console.log(`  .. first page error: ${String((e as Error).stack ?? e).slice(0, 600)}`); errs.push(String(e).slice(0, 160)) })
  await p.goto(`${URL0}/voranyx?lives=1&probe=1`, { waitUntil: 'networkidle2', timeout: 60_000 })
  await p.waitForFunction(() => typeof (window as unknown as { __vxLife?: unknown }).__vxLife === 'function', { timeout: 30_000 })
  await sleep(700)
  const clk: Clock = await installGameClock(p)

  // ---- w: the wheel ----
  await p.click('[data-vx-open="0"]'); await sleep(200)
  await p.type('[data-vx-name]', 'Ossel')
  await p.click('[data-vx-niche="water"]'); await sleep(120)
  await p.click('[data-vx-hatch="0"]'); await sleep(400)
  ok((await call(p, '__vxLifeGrant', 0, { points: 40, legacy: 0 })) === true, 'w: a throwaway life (Ossel, water) granted 40 points (probe)')
  await p.click('[data-vx-wheel-open="0"]'); await sleep(500)
  const SK = 'skin:water'
  ok(await has(p, `[data-vx-node="${SK}"]`), 'w: the spare skin node is on the wheel')
  ok((await attr(p, `[data-vx-node="${SK}"]`, 'data-state')) === 'far', `w: fresh hatch: the skin is not reached yet (${await attr(p, `[data-vx-node="${SK}"]`, 'data-state')})`)
  ok((await attr(p, '[data-vx-node="skin:mana"]', 'data-state')) === 'locked', 'w: another colour\'s skin is closed')
  for (let t = 1; t <= 4; t++) { const r = await buy(p, `shed:water:${t}`); ok(r.ok, `w: shed node ${t} L1 (${r.why})`) }
  for (let l = 1; l <= 3; l++) {
    const r = await buy(p, SK)
    ok(r.ok && (await lvl(p, SK)) === l, `w: spare skin L${l} bought, no shed gate (${r.why})`)
  }
  ok((await attr(p, '[data-vx-wheel-sheds]', 'data-vx-wheel-sheds')) === '0', 'w: still 0 sheds reached (the skin is not a shed)')
  ok((await attr(p, `[data-vx-node="${SK}"]`, 'data-state')) === 'max', 'w: the skin is full at L3')
  ok((await text(p, '[data-vx-wheel-sel]')).includes('spare skin'), 'w: the panel names it `spare skin` (signed 12-11k)')
  ok((await text(p, '[data-vx-fx]')) === 'eat your own color to grow a spare skin, a hit tears it instead of you', `w: fx line signed (${await text(p, '[data-vx-fx]')})`)
  // s2: named ON the wheel (signed `spare skin`), with its own-colour ring, clear of its neighbours' cups
  ok((await text(p, `[data-vx-label="${SK}"] [data-vx-label-text]`)) === 'spare skin', `w: the wheel itself names the node \`spare skin\` (${await text(p, `[data-vx-label="${SK}"] [data-vx-label-text]`)})`)
  ok(await has(p, `[data-vx-node="${SK}"] [data-vx-skin-ring]`), 'w: the node wears its own-colour ring')
  // a string body: tsx would wrap a named inner arrow in __name(), which the page does not have
  const clear = await p.evaluate(`(() => {
    const sk = ${JSON.stringify(SK)}, box = (g) => { const b = g.querySelector('circle:nth-of-type(2)').getBoundingClientRect(); return { x: b.x + b.width / 2, y: b.y + b.height / 2, r: b.width / 2 } }
    const me = box(document.querySelector('[data-vx-node="' + sk + '"]')); let min = Infinity
    for (const g of document.querySelectorAll('[data-vx-node]')) { if (g.getAttribute('data-vx-node') === sk || !g.querySelector('circle:nth-of-type(2)')) continue; const o = box(g); min = Math.min(min, Math.hypot(o.x - me.x, o.y - me.y) - o.r - me.r) }
    return min
  })()`) as number
  ok(clear >= 12, `w: at least 12 px of floor between the skin cup and any other cup (${clear.toFixed(1)} px)`)
  await shot(p, 'd-wheel-node')
  await p.click('[data-vx-wheel-back]'); await sleep(300)

  // ---- g: dive, eat your own colour ----
  await p.click('[data-vx-dive="0"]')
  const d = await waitFor(clk, async () => !!((await call(p, '__vxLife')) as { run: unknown }).run, { gameS: 3 })
  ok(d.ok, 'g: dive')
  await call(p, '__vxHome')
  let s = await skin(p)
  ok(!!s && s.owned && !s.up, `g: the dive carries the skin (owned), none grown yet (${JSON.stringify(s)})`)
  ok(!(await has(p, '[data-vx-skin]')), 'g: no skin chip before it grows')
  await sleep(300); await shot(p, 'a1-skin-off') // the with/without pair, play zoom
  await call(p, '__vxSeed', 'water')
  await hold(p, true); await sleep(120); await shot(p, 'e-eat-own-seed'); await hold(p, false) // your own colour, right at the head
  const g = await waitFor(clk, async () => (await skin(p))?.up === true, { gameS: 3 })
  ok(g.ok, 'g: eating your own colour grew the skin')
  await waitFor(clk, async () => has(p, '[data-vx-skin="up"]'), { gameS: 2 })
  ok((await text(p, '[data-vx-skin]')) === 'spare skin', `g: HUD reads \`spare skin\` (${await text(p, '[data-vx-skin]')})`)
  ok((await text(p, '[data-vx-skin-toast]')) === 'skin grown', `g: toast \`skin grown\` (${await text(p, '[data-vx-skin-toast]')})`)
  await call(p, '__vxHome')
  await sleep(300); await shot(p, 'a2-skin-on')

  // ---- b: the bump ----
  ok((await call(p, '__vxRival', 8)) === true, 'b: a rival body laid across your path, 8 u ahead of your head (probe)')
  const b = await waitFor(clk, async () => { const k = await skin(p); return !!k && k.regrowIn !== null }, { gameS: 2 })
  await hold(p, true) // the hit frame, held at once: the burst over the two bodies at contact, and no rival brain runs while we look
  await call(p, '__vxFlare'); await sleep(140)
  await shot(p, 'b-hit-flare')
  ok(!(await has(p, '[data-vx-skin-toast]')), 'b: the `skin grown` toast is gone the moment the skin tears')
  s = await skin(p)
  ok(b.ok && !!s && s.alive && !s.up, `b: the hit tore the skin, no fall (${JSON.stringify(s)})`)
  ok(!!s && s.flareAt !== null && Math.abs(s.flareAt - s.tornAt) < 0.11, `b: a flare was laid the frame the skin tore (flare ${s?.flareAt?.toFixed(2)}, tear ${s?.tornAt.toFixed(2)})`)
  ok(!(await has(p, '[data-vx-cause]')), 'b: no memorial card')
  // thrown apart: the sim stepped in short held slices (s2: shots + HUD waits had pushed the old free-running read to 0.72 s,
  // past the 0.5 s no-collide window, where the rival's brain is free again and it fell: play). Read at 0.35 s after the tear
  const t0 = s?.tornAt ?? 0
  const step = async () => { await hold(p, false); await sleep(30); await hold(p, true); return (await skin(p))! }
  for (let i = 0; i < 400 && ((s?.t ?? 0) - t0) < 0.35; i++) s = await step()
  console.log(`  .. read ${((s?.t ?? 0) - t0).toFixed(2)} sim s after the tear`)
  ok(!!s && s.alive && s.otherAlive === true, 'b: both serpents live')
  ok(!!s && s.reach !== null && s.sep > s.reach + 8, `b: the two bodies are apart (head ${s?.sep.toFixed(0)} u from its body, contact reach ${s?.reach?.toFixed(0)})`)
  await hold(p, false)
  await waitFor(clk, async () => has(p, '[data-vx-skin="torn"]'), { gameS: 1 })
  ok((await text(p, '[data-vx-skin]')) === 'skin torn', `b: HUD reads \`skin torn\` (${await text(p, '[data-vx-skin]')})`)
  await shot(p, 'c2-skin-torn-chip')
  s = await skin(p)
  // the after-shot: the first held step where your whole body reads clear of its whole body (s2: the pass-through now holds
  // while a head still touches the other body, up to SKIN_GHOST_MAX 2 s, so neither falls on the body it was thrown off)
  for (let i = 0; i < 800 && ((s?.t ?? 0) - t0) < 2 && !(s && s.reach !== null && s.gap > s.reach + 10); i++) s = await step()
  console.log(`  .. after-shot ${((s?.t ?? 0) - t0).toFixed(2)} sim s after the tear: body gap ${s?.gap.toFixed(0)} u, reach ${s?.reach?.toFixed(0)}`)
  ok(!!s && s.otherAlive === true && s.reach !== null && s.gap > s.reach + 10, `b: the two whole bodies come apart, both alive (gap ${s?.gap.toFixed(0)} u > reach ${s?.reach?.toFixed(0)} + 10)`)
  await shot(p, 'c-after-apart')
  // s5c (12-11): the thrown-off rival lives right beside you, and the regrow leg runs the sim free ~5 s with no skin, so
  // steering home could put your head back through its body (box, build d216325cb: dead ~2 s after the tear, chip gone,
  // red 3 of 4 runs; which way it went hung on frame timing). Lay its body 1500 u ahead (cruise 96 u/s: out of reach of
  // the leg), still held, then steer home.
  ok((await call(p, '__vxRival', 1500)) === true && ((await skin(p))?.sep ?? 0) > 1000, `r: the rival laid 1500 u ahead, out of the regrow leg's way (probe, head ${(await skin(p))?.sep.toFixed(0)} u from it)`)
  await hold(p, false)
  await call(p, '__vxHome') // steer back for the centre for the regrow leg

  // ---- r: regrow ----
  await waitFor(clk, async () => has(p, '[data-vx-skin="regrow"]'), { gameS: 3 })
  const c1 = await text(p, '[data-vx-skin]')
  const n1 = Number(/^skin (\d+) s$/.exec(c1)?.[1] ?? NaN)
  ok(n1 > 0 && n1 <= 30, `r: the regrow chip counts \`skin N s\` (${c1})`)
  await shot(p, 'f-regrow-chip')
  const tA = (await skin(p))?.t ?? 0
  await waitFor(clk, async () => ((await skin(p))?.t ?? 0) - tA >= 1.6, { gameS: 12 })
  await sleep(250)
  const c2 = await text(p, '[data-vx-skin]')
  const n2 = Number(/^skin (\d+) s$/.exec(c2)?.[1] ?? NaN)
  ok((await skin(p))?.alive === true, 'r: you live through the countdown')
  ok(n2 < n1, `r: it counts down (${c1} -> ${c2})`)
  ok((await call(p, '__vxSkinSoon', 1.5)) === true, 'r: regrow pulled to 1.5 s (probe)')
  const r = await waitFor(clk, async () => (await skin(p))?.up === true, { gameS: 6 })
  await waitFor(clk, async () => has(p, '[data-vx-skin="up"]'), { gameS: 2 })
  ok(r.ok && (await text(p, '[data-vx-skin]')) === 'spare skin', `r: the skin grew back (${await text(p, '[data-vx-skin]')})`)
  await call(p, '__vxHome'); await sleep(250); await shot(p, 'g-regrown')

  ok(errs.length === 0, `no page errors (${errs.length})`)
} finally {
  await browser.close()
}
console.log(`\nM557 spare skin: ${fails ? `FAIL ${fails}` : 'PASS'}`)
process.exit(fails ? 1 : 0)
