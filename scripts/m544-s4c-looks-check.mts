// M544 s4c: the shed LOOKS behind ?lives=1 (desktop 1280). Non-owner, a fresh browser profile (its own device store).
// off  /voranyx (no flag): the arcade run draws the player with NO stage look (no stage on the probe)
// h    hatch Ossel (water); buy shed 1 to L3 through the wheel UI -> the hall chip `hatchling`; dive: start mass 24 and
//      the player is drawn at stage 1, no second colour
// j    buy shed 2 L1 + the ring to the water-mana junction, buy J L1 -> dive: STILL no layer (it waits for the shed)
// s    buy shed 2 to L3 (the next shed) -> `ridged`; dive: start mass 36, the layer is on: water-mana, layer 1
// g    a storm serpent at 4 sheds dives `glowing` (look shot)
// s4e  in-run real-size shots: storm at 0..5 sheds + storm-earth layer 1 (2 sheds) and 4 (5 sheds), save-written
// sheet  --shots: the look sheet (4 elements x 5 stages + the 4 pairs) from the prod draw code -> <shots>/sheet.jpg
// Run: npx tsx scripts/m544-s4c-looks-check.mts [--url https://ather.games] [--shots docs/looks/m544-s4c-2026-12-11]
import puppeteer, { type Page } from 'puppeteer-core'
import { mkdirSync, writeFileSync } from 'node:fs'
import { installGameClock, waitFor, waitGameSeconds, type Clock } from './lib/game-time.mts'

const flag = (n: string, d: string) => { const i = process.argv.indexOf(n); return i > 0 ? process.argv[i + 1] : d }
const URL0 = flag('--url', 'https://ather.games'), SHOTS = flag('--shots', '')
if (SHOTS) mkdirSync(SHOTS, { recursive: true })
let fails = 0
const ok = (c: boolean, m: string) => { console.log(`  ${c ? 'ok ' : 'XX '} ${m}`); if (!c) fails++ }
const sleep = (ms: number) => new Promise(r => setTimeout(r, ms))
const shot = async (p: Page, n: string) => { if (SHOTS) await p.screenshot({ path: `${SHOTS}/${n}.jpg`, type: 'jpeg', quality: 86 }) }
const call = (p: Page, fn: string, ...a: unknown[]) => p.evaluate((f, args) => (window as unknown as Record<string, (...x: unknown[]) => unknown>)[f](...args), fn, a)
const has = (p: Page, sel: string) => p.evaluate((s) => !!document.querySelector(s), sel)
const attr = (p: Page, sel: string, a: string) => p.evaluate((s, k) => document.querySelector(s)?.getAttribute(k) ?? null, sel, a)
const text = (p: Page, sel: string) => p.evaluate((s) => document.querySelector(s)?.textContent ?? '', sel)
const lvl = async (p: Page, id: string) => Number(await attr(p, `[data-vx-node="${id}"]`, 'data-level'))
type Drawn = { isPlayer: boolean; stage?: number; pair?: string | null; pairLevel?: number; skin: string }
const me = async (p: Page) => {
  const L = await call(p, '__vxLook') as { drawn: Drawn[]; mass: number }
  // the START mass: what the run has on it less what it ate since the dive (s5's Silt can feed it in the first frames)
  const run = ((await call(p, '__vxLife')) as { run: { intake: number } | null }).run
  return { d: L.drawn.find((x) => x.isPlayer) ?? null, mass: Math.round(L.mass - (run?.intake ?? 0)) }
}
const buy = async (p: Page, id: string) => {
  const h = await p.$(`[data-vx-node="${id}"] circle:nth-of-type(2)`)
  if (!h) throw new Error(`no node ${id}`)
  await h.click(); await sleep(120)
  const before = await lvl(p, id)
  const dis = await p.evaluate((s) => (document.querySelector(s) as HTMLButtonElement | null)?.disabled ?? true, `[data-vx-buy="${id}"]`)
  if (dis) return false
  await p.click(`[data-vx-buy="${id}"]`); await sleep(150)
  return (await lvl(p, id)) === before + 1
}
const buyAll = async (p: Page, ids: string[]) => { for (const id of ids) if (!(await buy(p, id))) { console.log(`  .. buy ${id} refused: ${await attr(p, `[data-vx-buy="${id}"]`, 'data-why')}`); return false } return true }

const DESK = '--blink-settings=primaryHoverType=2,availableHoverTypes=2,primaryPointerType=4,availablePointerTypes=4'
const browser = await puppeteer.launch({ executablePath: process.env.CHROME ?? '/usr/bin/chromium-browser', headless: true, args: ['--no-sandbox', '--disable-dev-shm-usage', DESK] })
try {
  const p = await browser.newPage()
  await p.setViewport({ width: 1280, height: 800 })
  const errs: string[] = []
  p.on('pageerror', e => { if (!errs.length) console.log(`  .. first page error: ${String((e as Error).stack ?? e).slice(0, 600)}`); errs.push(String(e).slice(0, 160)) })
  const open = async (q: string): Promise<Clock> => {
    await p.goto(`${URL0}/voranyx?${q}`, { waitUntil: 'networkidle2', timeout: 60_000 })
    await p.waitForFunction(() => typeof (window as unknown as { __vxLife?: unknown }).__vxLife === 'function', { timeout: 30_000 })
    await sleep(700)
    return installGameClock(p)
  }
  // dive slot i and wait until a frame drew the player in the run
  const dive = async (clk: Clock, i: number) => {
    await p.click(`[data-vx-dive="${i}"]`)
    const r = await waitFor(clk, async () => !!((await call(p, '__vxLife')) as { run: unknown }).run && !!(await me(p)).d, { gameS: 3 })
    await call(p, '__vxHome')
    return r.ok
  }

  // ---- off ----
  let clk = await open('probe=1')
  await p.keyboard.press('Enter')
  ok((await waitFor(clk, async () => !!(await me(p)).d && !(await has(p, '[data-vx-hall]')), { gameS: 4 })).ok, 'off: the arcade run starts and draws the player')
  await waitGameSeconds(clk, 0.5)
  {
    const { d } = await me(p)
    ok(!!d && d.stage === undefined && d.pair === undefined, `off: the arcade player wears no stage look (${JSON.stringify(d)})`)
  }

  // ---- h: shed 1 = hatchling ----
  clk = await open('lives=1&probe=1')
  await p.click('[data-vx-open="0"]'); await sleep(200)
  await p.type('[data-vx-name]', 'Ossel')
  await p.click('[data-vx-niche="water"]'); await sleep(120)
  await p.click('[data-vx-hatch="0"]'); await sleep(400)
  ok((await call(p, '__vxLifeGrant', 0, { points: 30, seeds: { mana: 150 } })) === true, 'h: grant 30 points + 150 mana seeds (probe)')
  await p.click('[data-vx-wheel-open="0"]'); await sleep(400)
  ok(await buyAll(p, ['shed:water:1', 'shed:water:1', 'shed:water:1']), 'h: buy shed 1 L1 -> L3 through the wheel')
  await p.click('[data-vx-wheel-back]'); await sleep(250)
  // the home screen (M544 home 46c04a82) names the awake serpent's stage on its status line (was the hall slot chip)
  ok((await text(p, '[data-vx-status-stage]')) === 'hatchling', 'h: the home status line reads `hatchling`')
  await shot(p, 'a-hall-hatchling')
  ok(await dive(clk, 0), 'h: dive')
  {
    const { d, mass } = await me(p)
    ok(mass === 24, `h: start mass 24 (${mass})`)
    ok(d?.stage === 1 && d?.pair === null && d?.pairLevel === 0, `h: drawn at stage 1, no second colour (${JSON.stringify(d)})`)
  }
  await waitGameSeconds(clk, 0.6)
  await shot(p, 'b-run-hatchling')

  // ---- j: J L1 bought, no layer until the next shed ----
  clk = await open('lives=1&probe=1') // abandons the run (the life is saved on every buy)
  await p.click('[data-vx-wheel-open="0"]'); await sleep(400)
  ok(await buyAll(p, ['shed:water:2', 'feed:inner:water-mana:water', 'perk:inner:water-mana:water', 'junction:inner:water-mana']), 'j: buy shed 2 L1, the ring, then the water-mana second colour J L1')
  ok((await lvl(p, 'junction:inner:water-mana')) === 1, 'j: J L1 owned')
  await p.click('[data-vx-wheel-back]'); await sleep(250)
  ok(await dive(clk, 0), 'j: dive')
  {
    const { d } = await me(p)
    ok(d?.stage === 1 && d?.pair === null && d?.pairLevel === 0, `j: NO layer yet, still stage 1 (${JSON.stringify(d)})`)
  }

  // ---- s: the next shed brings it out ----
  clk = await open('lives=1&probe=1')
  await p.click('[data-vx-wheel-open="0"]'); await sleep(400)
  ok(await buyAll(p, ['shed:water:2', 'shed:water:2']), 'j: buy shed 2 to L3 (the next shed)')
  ok((await text(p, '[data-vx-wheel-stage]')) === 'ridged', 's: stage word `ridged`')
  await p.click('[data-vx-wheel-back]'); await sleep(250)
  ok(await dive(clk, 0), 's: dive')
  {
    const { d, mass } = await me(p)
    ok(mass === 36, `s: start mass 36 (${mass})`)
    ok(d?.stage === 2 && d?.pair === 'water-mana' && d?.pairLevel === 1, `s: the layer is on after the shed: water-mana layer 1 (${JSON.stringify(d)})`)
  }
  await waitGameSeconds(clk, 0.6)
  await shot(p, 'c-run-ridged-water-mana')

  // ---- g: a glowing storm serpent (look) ----
  clk = await open('lives=1&probe=1')
  await p.click('[data-vx-open="1"]'); await sleep(200)
  await p.type('[data-vx-name]', 'Tamsk')
  await p.click('[data-vx-niche="storm"]'); await sleep(120)
  await p.click('[data-vx-hatch="1"]'); await sleep(400)
  ok((await call(p, '__vxLifeShed', 1, 4)) === true, 'g: Tamsk to 4 sheds (probe)')
  await sleep(200)
  ok(await dive(clk, 1), 'g: dive')
  {
    const { d, mass } = await me(p)
    ok(d?.stage === 4 && mass === 80, `g: drawn at stage 4 (glowing), start mass 80 (${JSON.stringify(d)} ${mass})`)
  }
  await waitGameSeconds(clk, 0.6)
  await shot(p, 'd-run-glowing-storm')

  // ---- s4e: IN-RUN shots at real size: storm through all 5 stages, then the storm-earth pair at layer 1 and 4 ----
  // The life's wheel is written straight into its save (levels = the sheds up to k; shownJunction = the layers shown),
  // then the page reloads and dives: the run draws it exactly as a real life at that stage.
  {
    const SLOT = 1
    type Slot = { wheel: { levels: Record<string, number>; shownJunction: Record<string, number> } }
    const full = await p.evaluate(() => JSON.parse(localStorage.getItem('voranyx.lives.v1') ?? '[]')) as (Slot | null)[]
    const base = full[SLOT]!.wheel.levels // Tamsk at 4 sheds (g)
    const at = async (k: number, shown: Record<string, number>, want: { stage: number; pair: string | null; pairLevel: number }, name: string) => {
      const levels: Record<string, number> = {}
      for (let s = 1; s <= k; s++) levels[`shed:storm:${s}`] = 3
      for (const [id, l] of Object.entries(base)) if (!id.startsWith('shed:')) levels[id] = l
      for (const id of Object.keys(shown)) levels[id] = Math.max(levels[id] ?? 0, shown[id])
      await p.evaluate((slot, lv, sj) => {
        const a = JSON.parse(localStorage.getItem('voranyx.lives.v1') ?? '[]')
        a[slot].wheel.levels = lv; a[slot].wheel.shownJunction = sj
        localStorage.setItem('voranyx.lives.v1', JSON.stringify(a))
      }, SLOT, levels, shown)
      const c = await open('lives=1&probe=1')
      await p.click(`[data-vx-slot="${SLOT}"]`); await sleep(250) // wake it on the home screen: Dive takes the awake one
      ok(await dive(c, SLOT), `s4e ${name}: dive`)
      const { d } = await me(p)
      ok(d?.stage === want.stage && (d?.pair ?? null) === want.pair && d?.pairLevel === want.pairLevel, `s4e ${name}: drawn ${JSON.stringify(want)} (${JSON.stringify(d)})`)
      await waitGameSeconds(c, 0.6)
      // real size: a 1:1 crop round the canvas centre (the camera holds the head near it) + the full frame
      if (SHOTS) {
        await p.screenshot({ path: `${SHOTS}/run-${name}.jpg`, type: 'jpeg', quality: 90, clip: { x: 478, y: 248, width: 520, height: 320 } })
        await shot(p, `full-${name}`)
      }
    }
    for (let k = 0; k <= 5; k++) await at(k, {}, { stage: k, pair: null, pairLevel: 0 }, `storm-${k}`)
    await at(2, { 'junction:inner:storm-earth': 1 }, { stage: 2, pair: 'storm-earth', pairLevel: 1 }, 'storm-earth-L1')
    await at(5, { 'junction:inner:storm-earth': 2, 'junction:outer:storm-earth': 2 }, { stage: 5, pair: 'storm-earth', pairLevel: 4 }, 'storm-earth-L4')
  }

  // ---- the sheet, from the prod draw code ----
  if (SHOTS) {
    const url = await call(p, '__vxLookSheet', 1600) as string
    ok(typeof url === 'string' && url.startsWith('data:image/jpeg'), 'sheet: drawn')
    writeFileSync(`${SHOTS}/sheet.jpg`, Buffer.from(url.split(',')[1], 'base64'))
  }

  ok(errs.length === 0, `no page errors (${errs.length})`)
} finally {
  await browser.close()
}
console.log(`\nM544 s4c looks: ${fails ? `FAIL ${fails}` : 'PASS'}`)
process.exit(fails ? 1 : 0)
