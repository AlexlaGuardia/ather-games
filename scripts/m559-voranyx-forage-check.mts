// M559 Voranyx: the wheel's forage nodes reach the live run + the junction lockout is gone, behind ?lives=1 (desktop 1280).
// Non-owner, a fresh browser profile (its own device store).
// j  hatch a throwaway life (water), grant points, buy ALL FIVE sheds through the wheel UI first (the M555 sheds-first
//    buyer), then grant 150 mana seeds and walk the inner water-mana arc: the junction is still buyable past radiant
//    (before M559: refused `sheds-done`, the serpent lost its second colour for good)
// f  dive: the live world holds the wheel's feed + perk multipliers (feed water x1.3, wide mouth x1.2, mote pull x1.15,
//    feed mana x1.15) and the magnet reach is 260 x 1.15; the picked node's signed fx line shows in the panel
// Run: npx tsx scripts/m559-voranyx-forage-check.mts [--url https://ather.games]
import puppeteer, { type Page } from 'puppeteer-core'
import { installGameClock, waitFor, type Clock } from './lib/game-time.mts'

const flag = (n: string, d: string) => { const i = process.argv.indexOf(n); return i > 0 ? process.argv[i + 1] : d }
const URL0 = flag('--url', 'https://ather.games')
let fails = 0
const ok = (c: boolean, m: string) => { console.log(`  ${c ? 'ok ' : 'XX '} ${m}`); if (!c) fails++ }
const sleep = (ms: number) => new Promise(r => setTimeout(r, ms))
const call = (p: Page, fn: string, ...a: unknown[]) => p.evaluate((f, args) => (window as unknown as Record<string, (...x: unknown[]) => unknown>)[f](...args), fn, a)
const text = (p: Page, sel: string) => p.evaluate((s) => document.querySelector(s)?.textContent?.trim() ?? '', sel)
const attr = (p: Page, sel: string, a: string) => p.evaluate((s, k) => document.querySelector(s)?.getAttribute(k) ?? null, sel, a)
const lvl = async (p: Page, id: string) => Number(await attr(p, `[data-vx-node="${id}"]`, 'data-level'))
const pick = async (p: Page, id: string) => { const h = await p.$(`[data-vx-node="${id}"] circle:nth-of-type(2)`); if (!h) return false; await h.click(); await sleep(150); return true }
const buy = async (p: Page, id: string) => {
  if (!(await pick(p, id))) return { ok: false, why: 'no node' }
  const before = await lvl(p, id)
  const dis = await p.evaluate((s) => (document.querySelector(s) as HTMLButtonElement | null)?.disabled ?? true, `[data-vx-buy="${id}"]`)
  if (dis) return { ok: false, why: await attr(p, `[data-vx-buy="${id}"]`, 'data-why') }
  await p.click(`[data-vx-buy="${id}"]`); await sleep(180)
  return { ok: (await lvl(p, id)) === before + 1, why: '' }
}
const near = (a: number | undefined, b: number) => a !== undefined && Math.abs(a - b) < 1e-6

const DESK = '--blink-settings=primaryHoverType=2,availableHoverTypes=2,primaryPointerType=4,availablePointerTypes=4'
const browser = await puppeteer.launch({ executablePath: process.env.CHROME ?? '/usr/bin/chromium-browser', headless: true, args: ['--no-sandbox', '--disable-dev-shm-usage', DESK] })
try {
  const p = await browser.newPage()
  await p.setViewport({ width: 1280, height: 800 })
  const errs: string[] = []
  p.on('pageerror', e => errs.push(String(e).slice(0, 160)))
  await p.goto(`${URL0}/voranyx?lives=1&probe=1`, { waitUntil: 'networkidle2', timeout: 60_000 })
  await p.waitForFunction(() => typeof (window as unknown as { __vxForage?: unknown }).__vxForage === 'function', { timeout: 30_000 })
  await sleep(700)
  const clk: Clock = await installGameClock(p)

  // ---- j: sheds first, then the junction ----
  await p.click('[data-vx-open="0"]'); await sleep(200)
  await p.type('[data-vx-name]', 'Ossel')
  await p.click('[data-vx-niche="water"]'); await sleep(120)
  await p.click('[data-vx-hatch="0"]'); await sleep(400)
  ok((await call(p, '__vxLifeGrant', 0, { points: 120, legacy: 0 })) === true, 'j: a throwaway life (Ossel, water) granted 120 points (probe)')
  await p.click('[data-vx-wheel-open="0"]'); await sleep(500)
  // M559 s3 (lark 12-11m): before radiant a junction keeps the signed 12-11f `at your next shed` lines
  await pick(p, 'junction:inner:water-mana')
  ok((await text(p, '[data-vx-fx]')) === 'a second color on crest and fins, at your next shed', `j: before radiant the junction's signed 12-11f fx line (${await text(p, '[data-vx-fx]')})`)
  await pick(p, 'junction:outer:water-mana')
  ok((await text(p, '[data-vx-fx]')) === 'the second color grows bolder, at your next shed', `j: before radiant the outer junction's 12-11f fx line (${await text(p, '[data-vx-fx]')})`)
  let shedsOk = true
  for (let t = 1; t <= 5; t++) for (let k = 0; k < 3; k++) { const r = await buy(p, `shed:water:${t}`); if (!r.ok) { shedsOk = false; console.log(`  .. shed ${t} L${k + 1}: ${r.why}`) } }
  ok(shedsOk && (await attr(p, '[data-vx-wheel-sheds]', 'data-vx-wheel-sheds')) === '5', 'j: all five sheds bought first (radiant)')
  // the seeds of the second colour come after the last shed
  await p.click('[data-vx-wheel-back]'); await sleep(300)
  ok((await call(p, '__vxLifeGrant', 0, { seeds: { mana: 150 } })) === true, 'j: then 150 mana seeds eaten (probe grant)')
  await p.click('[data-vx-wheel-open="0"]'); await sleep(500)
  const arc = ['feed:inner:water-mana:water', 'feed:inner:water-mana:water', 'perk:inner:water-mana:water', 'perk:inner:water-mana:water',
    'perk:inner:water-mana:mana', 'feed:inner:water-mana:mana']
  let arcOk = true
  for (const id of arc) { const r = await buy(p, id); if (!r.ok) { arcOk = false; console.log(`  .. ${id}: ${r.why}`) } }
  ok(arcOk, 'j: the inner water-mana arc walked (feed water L2, wide mouth L2, mote pull L1, feed mana L1)')
  const J = 'junction:inner:water-mana'
  const jr = await buy(p, J)
  ok(jr.ok && (await lvl(p, J)) === 1, `j: the junction past radiant is BUYABLE (was \`sheds-done\`) (${jr.why})`)
  // M559 s3: past radiant the line is lark 12-11m (signed 8becf87) `at once`, no longer `at your next shed`
  ok((await text(p, '[data-vx-fx]')) === 'a second color on crest and fins, at once', `j: past radiant its signed 12-11m fx line (${await text(p, '[data-vx-fx]')})`)
  await pick(p, 'junction:outer:water-mana')
  ok((await text(p, '[data-vx-fx]')) === 'the second color grows bolder, at once', `j: past radiant the outer junction's 12-11m fx line (${await text(p, '[data-vx-fx]')})`)
  // M559 s2 (Alex, Magii e6f7125): past radiant a junction is NOT a shed: the count stays 5 / 5, the colour shows at once
  const shTxt = await text(p, '[data-vx-wheel-sheds] + div')
  ok((await attr(p, '[data-vx-wheel-sheds]', 'data-vx-wheel-sheds')) === '5' && shTxt === 'sheds 5 / 5', `j: after the junction buy: still '${shTxt}' (not a shed)`)
  const shown = await p.evaluate(() => { try { const s = JSON.parse(localStorage.getItem('voranyx.lives.v1') ?? 'null'); return s?.[0]?.wheel?.shownJunction ?? null } catch { return null } })
  ok(!!shown && shown[J] === 1, `j: its colour shows at once (shownJunction ${JSON.stringify(shown)})`)
  await pick(p, 'perk:inner:water-mana:water')
  ok((await text(p, '[data-vx-fx]')) === 'you eat from a little farther out', `f: wide mouth fx line signed 12-11f (${await text(p, '[data-vx-fx]')})`)
  await pick(p, 'perk:inner:water-mana:mana')
  ok((await text(p, '[data-vx-fx]')) === 'pulls motes in from farther', `f: mote pull fx line signed 12-11f (${await text(p, '[data-vx-fx]')})`)
  await p.click('[data-vx-wheel-back]'); await sleep(300)

  // ---- f: the dive carries the multipliers into the live world ----
  await p.click('[data-vx-dive="0"]')
  const d = await waitFor(clk, async () => !!((await call(p, '__vxLife')) as { run: unknown }).run, { gameS: 3 })
  ok(d.ok, 'f: dive')
  const fo = (await call(p, '__vxForage')) as { forage: { feed: Record<string, number>; perk: Record<string, number> } | null; reach: number } | null
  console.log(`  .. ${JSON.stringify(fo)}`)
  ok(!!fo?.forage, 'f: the live world holds the wheel\'s forage (null before M559)')
  ok(near(fo?.forage?.feed.water, 1.3) && near(fo?.forage?.feed.mana, 1.15) && near(fo?.forage?.feed.storm, 1), 'f: feed water x1.3, feed mana x1.15, storm untouched')
  ok(near(fo?.forage?.perk.water, 1.2) && near(fo?.forage?.perk.mana, 1.15) && near(fo?.forage?.perk.earth, 1), 'f: wide mouth x1.2, mote pull x1.15, dross grazer untouched')
  ok(near(fo?.reach, 260 * 1.15), `f: the magnet reach is 299 (${fo?.reach})`)
  ok(!errs.length, `no page errors (${errs.slice(0, 2).join(' | ')})`)
} finally {
  await browser.close()
}
console.log(fails ? `FAIL ${fails}` : 'PASS m559-voranyx-forage-check')
process.exit(fails ? 1 : 0)
