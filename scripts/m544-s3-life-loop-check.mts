// M544 s3: the Voranyx life loop on desktop behind ?lives=1. Non-owner, a fresh browser profile (its own device store).
// off  /voranyx (no flag): today's arcade: the title + start, no hall; Enter starts a run (smoke)
// h    ?lives=1: the hall, 3 slots; hatch a named serpent (name + niche) -> stored
// r    dive; eat >= 1 pip (60 of cap 300); the return chip shows only at 60 s of run time; R -> 3 s sink -> back in the
//      hall, the point banked + runs 1; a reload keeps the life and its points
// k    the sink is still hittable: dive, return, a fall during the sink = a fall
// f    a fall (the arena edge = `struck a sleeping giant`) of a 2-shed serpent writes the memorial card (`how it fell`,
//      `sheds 2 / 5`), empties the slot, legacy 2; the next hatch starts with legacy 2; a reload keeps all of it
// s3b (clarity): the hall hides the stale length row + controls deck and shows the help lines; the hatch picker labels
//      `niche` + a name placeholder; slots + HUD label `points`; before 60 s a `return N s` countdown + a `banks N` cue; the
//      sink bar is labelled (s3c: every label is signed lark 12-11e, sink = `returning, can still be hit`); the card's button reads `back`; the card is opaque over the canvas; the HUD peak = the card's
//      peak; the sink fall is a RIVAL strike (`struck a rival`) and the edge fall a giant: the cause is the sim's, not fixed
// Run: npx tsx scripts/m544-s3-life-loop-check.mts [--url https://ather.games] [--shots docs/looks/m544-s3-2026-12-11]
import puppeteer, { type Page } from 'puppeteer-core'
import { mkdirSync } from 'node:fs'
import { installGameClock, waitFor, waitGameSeconds, type Clock } from './lib/game-time.mts'

const flag = (n: string, d: string) => { const i = process.argv.indexOf(n); return i > 0 ? process.argv[i + 1] : d }
const URL0 = flag('--url', 'https://ather.games'), SHOTS = flag('--shots', '')
if (SHOTS) mkdirSync(SHOTS, { recursive: true })
let fails = 0
const ok = (c: boolean, m: string) => { console.log(`  ${c ? 'ok ' : 'XX '} ${m}`); if (!c) fails++ }
const sleep = (ms: number) => new Promise(r => setTimeout(r, ms))
const shot = async (p: Page, n: string) => { if (SHOTS) await p.screenshot({ path: `${SHOTS}/${n}.jpg`, type: 'jpeg', quality: 82 }) }
type Life = { name: string; runs: number; wheel: { niche: string; points: number; legacy: number; levels: Record<string, number> } }
type Card = { name: string; cause: string; sheds: number }
type Info = { lives: boolean; stored: { slots: (Life | null)[]; memorial: Card[]; legacy: number } | null; run: { slot: number; t: number; intake: number; sinking: boolean; ret: boolean } | null }
const info = (p: Page) => p.evaluate(() => (window as unknown as { __vxLife: () => unknown }).__vxLife()) as Promise<Info>
const call = (p: Page, fn: string, ...a: unknown[]) => p.evaluate((f, args) => (window as unknown as Record<string, (...x: unknown[]) => unknown>)[f](...args), fn, a)
const text = (p: Page, sel: string) => p.evaluate((s) => document.querySelector(s)?.textContent ?? '', sel)
const has = (p: Page, sel: string) => p.evaluate((s) => !!document.querySelector(s), sel)
// a headless run has no hand on the stick: steer for the centre on every poll (else the spawn heading coasts into the edge)
const home = (p: Page) => p.evaluate(() => { const h = (window as unknown as { __vxHome?: () => boolean }).__vxHome; return h ? h() : false })

const DESK = '--blink-settings=primaryHoverType=2,availableHoverTypes=2,primaryPointerType=4,availablePointerTypes=4'
const browser = await puppeteer.launch({ executablePath: process.env.CHROME ?? '/usr/bin/chromium-browser', headless: true, args: ['--no-sandbox', '--disable-dev-shm-usage', '--autoplay-policy=no-user-gesture-required', DESK] })
try {
  const p = await browser.newPage()
  await p.setViewport({ width: 1280, height: 800 })
  const errs: string[] = []
  p.on('pageerror', e => { if (!errs.length) console.log(`  .. first page error: ${String((e as Error).stack ?? e).slice(0, 600)}`); errs.push(String(e).slice(0, 160)) })
  const open = async (q: string): Promise<Clock> => {
    await p.goto(`${URL0}/voranyx?${q}`, { waitUntil: 'networkidle2', timeout: 60_000 })
    await p.waitForFunction(() => typeof (window as unknown as { __vxLife?: unknown }).__vxLife === 'function', { timeout: 30_000 })
    await sleep(800)
    return installGameClock(p)
  }

  // ---- off: today's arcade ----
  let clk = await open('probe=1')
  ok(!(await has(p, '[data-vx-hall]')), 'off: no hall without the flag')
  ok((await info(p)).lives === false, 'off: life game off')
  await shot(p, 'a-flag-off-title')
  await p.keyboard.press('Enter')
  const ran = await waitFor(clk, async () => {
    const s = await p.evaluate(() => (window as unknown as { __vxScore: () => { length: number } | null }).__vxScore())
    return !!s && !(await has(p, '[data-vx-hall]')) && (await p.evaluate(() => !document.body.textContent?.includes('or press Enter')))
  }, { gameS: 4 })
  ok(ran.ok, 'off: Enter starts the arcade run as today')
  await waitGameSeconds(clk, 1.5)
  ok(!(await has(p, '[data-vx-pips]')) && (await p.evaluate(() => /best/.test(document.querySelector('[data-vx-score]')?.textContent ?? ''))), 'off: the score row shows best (no growth pips)')
  await shot(p, 'b-flag-off-run')

  // ---- h: hatch ----
  clk = await open('lives=1&probe=1')
  ok(await has(p, '[data-vx-hall]'), 'h: the hall shows with ?lives=1')
  ok((await p.$$('[data-vx-slot]')).length === 3, 'h: 3 slots')
  await p.click('[data-vx-open="0"]'); await sleep(200)
  await p.type('[data-vx-name]', 'Ossel')
  await p.click('[data-vx-niche="water"]'); await sleep(150)
  ok(!(await has(p, '[data-vx-score]')), 'h(s3b): no stale length row in the hall')
  ok(!(await p.evaluate(() => document.body.textContent?.includes('W A S D / mouse'))), 'h(s3b): no controls deck in the hall')
  ok((await text(p, '[data-vx-niche-label]')).trim() === 'niche', 'h(s3b): the element picker is labelled `niche`')
  ok((await p.evaluate(() => document.querySelector('[data-vx-name]')?.getAttribute('placeholder'))) === 'name', 'h(s3b): the name field placeholder `name`')
  const help = await text(p, '[data-vx-help]')
  ok(['points come from growing in a run.', 'return keeps them. a fall loses them.', 'return opens after 60 s of a run.', 'sheds: how many of its five a serpent reached.', 'the word in the chip is the stage its last shed gave it.', 'legacy: free points every new hatch starts with, from the sheds of the fallen.'].every(x => help.includes(x)), `h(s3c): signed 12-11e help lines (points, points2, return 60 s, sheds, stage, legacy)`)
  ok(!help.includes('hittable') && !help.includes('return to keep them'), 'h(s3c): no s3b placeholder help left')
  await shot(p, 'c0-hatch-picker')
  await p.click('[data-vx-hatch="0"]'); await sleep(400)
  let I = await info(p)
  ok(I.stored?.slots[0]?.name === 'Ossel' && I.stored?.slots[0]?.wheel.niche === 'water', `h: Ossel hatched, water niche, stored (${JSON.stringify(I.stored?.slots[0]?.name)})`)
  ok((await text(p, '[data-vx-dive="0"]')).trim() === 'dive', 'h: the slot offers `dive`')
  ok((await text(p, '[data-vx-slot="0"] [data-vx-points-label]')).trim() === 'points', 'h(s3b): the slot diamond is labelled `points`')
  await shot(p, 'c-hall-hatched')

  // ---- r: dive, a pip, return after 60 s ----
  await p.click('[data-vx-dive="0"]')
  ok(await waitFor(clk, async () => !!(await info(p)).run, { gameS: 3 }).then(r => r.ok), 'r: dive starts a run')
  await home(p)
  const look = await p.evaluate(() => (window as unknown as { __vxScore: () => { length: number } }).__vxScore())
  ok(look?.length === 16, `r: dives at start mass 16 (${look?.length})`)
  for (let i = 0; i < 30 && ((await info(p)).run?.intake ?? 0) < 66; i++) { await home(p); await call(p, '__vxSeed', 'storm'); await waitGameSeconds(clk, 0.6, { minRealS: 0.3 }) }
  I = await info(p)
  ok((I.run?.intake ?? 0) >= 60, `r: ate >= 60 this run (${I.run?.intake})`)
  ok(Number(await p.evaluate(() => document.querySelector('[data-vx-pips]')?.getAttribute('data-vx-pips'))) >= 1, 'r: the growth bar shows >= 1 pip')
  ok(!I.run?.ret && !(await has(p, '[data-vx-return]')), `r: no return chip before 60 s (run ${I.run?.t.toFixed(1)} s)`)
  const wait = (await text(p, '[data-vx-return-wait]')).trim(), waitN = Number(wait.match(/^return (\d+) s$/)?.[1] ?? -1)
  ok(waitN >= 1 && waitN <= 60 && Math.abs(waitN - (60 - (I.run?.t ?? 0))) <= 2, `r(s3b): the countdown \`${wait}\` matches 60 s - run time`)
  ok(/^banks \d+$/.test((await text(p, '[data-vx-banks]')).trim()), `r(s3b): the banks cue (${(await text(p, '[data-vx-banks]')).trim()})`)
  ok((await text(p, '[data-vx-pips-label]')).trim() === 'points', 'r(s3b): the HUD pips are labelled `points`')
  await shot(p, 'd0-return-countdown')
  await call(p, '__vxRunAhead', 60)
  ok((await waitFor(clk, () => has(p, '[data-vx-return]'), { gameS: 2 })).ok, 'r: the return chip shows at 60 s')
  ok((await text(p, '[data-vx-return]')).startsWith('return'), 'r: the chip reads `return`')
  await shot(p, 'd-return-chip')
  await p.keyboard.press('r')
  ok((await waitFor(clk, async () => (await info(p)).run?.sinking === true, { gameS: 1 })).ok, 'r: R starts the sink')
  await home(p)
  await waitGameSeconds(clk, 1.2, { minRealS: 0.5 })
  ok(!!(await info(p)).run, 'r: still in the run mid-sink (3 s)')
  ok((await text(p, '[data-vx-sink-label]')).trim() === 'returning, can still be hit', 'e(s3c): the sink bar reads the signed `returning, can still be hit`')
  await shot(p, 'e-sinking')
  ok((await waitFor(clk, async () => { await home(p); return !(await info(p)).run && (await has(p, '[data-vx-hall]')) }, { gameS: 8 })).ok, 'r: the sink ends in the hall')
  I = await info(p)
  ok((I.stored?.slots[0]?.wheel.points ?? 0) >= 1 && I.stored?.slots[0]?.runs === 1, `r: the return banked ${I.stored?.slots[0]?.wheel.points} pt, runs ${I.stored?.slots[0]?.runs}`)
  ok(!(await has(p, '[data-vx-score]')), 'r(s3b): back in the hall, no stale length row')
  await shot(p, 'f-hall-after-return')
  const pts = I.stored?.slots[0]?.wheel.points ?? 0
  clk = await open('lives=1&probe=1')
  ok(Number(await p.evaluate(() => document.querySelector('[data-vx-slot="0"] [data-vx-points]')?.getAttribute('data-vx-points'))) === pts && pts >= 1, `r: a reload keeps Ossel and ${pts} pt`)

  // ---- k: still hittable in the sink ----
  await p.click('[data-vx-open="1"]'); await sleep(200)
  await p.type('[data-vx-name]', 'Tamsk'); await p.click('[data-vx-niche="storm"]'); await sleep(150); await p.click('[data-vx-hatch="1"]'); await sleep(300)
  await p.click('[data-vx-dive="1"]')
  await waitFor(clk, async () => !!(await info(p)).run, { gameS: 3 })
  await call(p, '__vxRunAhead', 60)
  await waitFor(clk, () => has(p, '[data-vx-return]'), { gameS: 2 })
  await p.click('[data-vx-return]')
  await waitFor(clk, async () => (await info(p)).run?.sinking === true, { gameS: 1 })
  ok(await call(p, '__vxRival') === true, 'k(s3b): (probe) a rival body across the head')
  ok((await waitFor(clk, () => has(p, '[data-vx-fell]'), { gameS: 4 })).ok, 'k: a strike during the sink is a fall')
  I = await info(p)
  ok(I.stored?.slots[1] === null && I.stored?.memorial[0]?.name === 'Tamsk', 'k: Tamsk fell (slot empty, card written)')
  ok(I.stored?.memorial[0]?.cause === 'rival' && (await text(p, '[data-vx-fell] [data-vx-cause]')).trim() === 'struck a rival', `k(s3b): the cause is the sim's: \`${(await text(p, '[data-vx-fell] [data-vx-cause]')).trim()}\``)
  ok((await text(p, '[data-vx-hall-back]')).includes('back'), 'k(s3b): the card button reads `back`')
  await shot(p, 'k-rival-card')
  await p.click('[data-vx-hall-back]'); await sleep(400)

  // ---- f: a 2-shed serpent falls -> memorial + legacy ----
  ok(await call(p, '__vxLifeShed', 0, 2) === true, 'f: (probe) Ossel given sheds 1-2')
  await sleep(300)
  await p.click('[data-vx-dive="0"]')
  await waitFor(clk, async () => !!(await info(p)).run, { gameS: 3 })
  const big = await p.evaluate(() => (window as unknown as { __vxScore: () => { length: number } }).__vxScore())
  ok(big?.length === 36, `f: a 2-shed serpent dives at 36 (${big?.length})`)
  await call(p, '__vxKill')
  ok((await waitFor(clk, () => has(p, '[data-vx-fell]'), { gameS: 4 })).ok, 'f: the fall shows the memorial card')
  const cardTxt = await text(p, '[data-vx-fell] [data-vx-card]')
  console.log(`  .. card: ${cardTxt}`)
  ok(cardTxt.includes('how it fell') && cardTxt.includes('struck a sleeping giant'), 'f: card `how it fell` `struck a sleeping giant`')
  ok(cardTxt.includes('sheds 2 / 5') && cardTxt.includes('ridged'), 'f: card `sheds 2 / 5` + `ridged`')
  ok(['peak length', 'time alive', 'runs survived 1', 'hatched / fell'].every(s => cardTxt.includes(s)), 'f: card labels peak length / time alive / runs survived 1 / hatched / fell')
  const cardBg = await p.evaluate(() => getComputedStyle(document.querySelector('[data-vx-fell] [data-vx-card]')!).backgroundColor)
  ok(/^rgb\(/.test(cardBg), `f(s3b): the card is opaque over the canvas (${cardBg})`)
  const cardPeak = Number(cardTxt.match(/peak length (\d+)/)?.[1] ?? -1), hudPeak = Number((await text(p, '[data-vx-peak]')).match(/(\d+)/)?.[1] ?? -2)
  ok(cardPeak > 0 && hudPeak === cardPeak, `f(s3b): HUD peak ${hudPeak} = card peak ${cardPeak}`)
  await shot(p, 'g-memorial-card')
  I = await info(p)
  ok(I.stored?.slots[0] === null && I.stored?.memorial[0]?.name === 'Ossel' && I.stored?.memorial[0]?.cause === 'giant' && I.stored?.memorial.length === 2, 'f: stored: slot empty, Ossel card first, 2 cards')
  ok(I.stored?.legacy === 2, `f: legacy 2 (${I.stored?.legacy})`)
  await p.click('[data-vx-hall-back]'); await sleep(400)
  await p.click('[data-vx-open="0"]'); await sleep(200)
  await p.type('[data-vx-name]', 'Vell'); await p.click('[data-vx-niche="mana"]'); await sleep(150); await p.click('[data-vx-hatch="0"]'); await sleep(300)
  I = await info(p)
  ok(I.stored?.slots[0]?.name === 'Vell' && I.stored?.slots[0]?.wheel.legacy === 2, `f: the next hatch starts with legacy 2 (${I.stored?.slots[0]?.wheel.legacy})`)

  // ---- reload keeps lives ----
  clk = await open('lives=1&probe=1')
  ok((await p.evaluate(() => document.querySelector('[data-vx-slot="0"]')?.getAttribute('data-life'))) === 'Vell', 'reload: Vell in slot 0')
  ok((await p.$$('[data-vx-memorial] [data-vx-card]')).length === 2, 'reload: 2 memorial cards')
  const causes = await p.evaluate(() => [...document.querySelectorAll('[data-vx-memorial] [data-vx-card]')].map(c => c.getAttribute('data-cause')).join(','))
  ok(causes === 'giant,rival', `reload(s3b): the two cards keep their own causes (${causes})`)
  ok((await p.evaluate(() => document.querySelector('[data-vx-legacy]')?.textContent ?? '')).includes('legacy 2'), 'reload: `legacy 2`')
  await shot(p, 'h-hall-after-reload')
  ok(errs.length === 0, `no page errors (${errs.length}: ${errs[0] ?? 'none'})`)
} finally { await browser.close() }
console.log(fails ? `FAIL ${fails}` : 'PASS'); process.exit(fails ? 1 : 0)
