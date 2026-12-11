// M544 s5: the solo Silt behind ?lives=1 (desktop 1280). Non-owner, a fresh browser profile (its own device store).
// off  /voranyx (no flag): the arcade run has no Silt (no hazards, no archetypes)
// t    hatch Ossel (water) at 5 sheds, no coil: dive -> start 120, the hard turn tops at 2.29
// z    3 sleeping giants + 5 grey patches laid; rivals carry the 4 archetypes; each one staged and SEEN acting
// g    into a grey patch: it shrinks while it stays, no fall
// c    6 coil levels: dive -> the hard turn tops at 3.39
// f    head on a sleeping giant (in the open, not the edge): a fall, the card reads `struck a sleeping giant`
// Run: npx tsx scripts/m544-s5-silt-check.mts [--url https://ather.games] [--shots docs/looks/m544-s5-2026-12-11]
import puppeteer, { type Page } from 'puppeteer-core'
import { mkdirSync } from 'node:fs'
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
const text = (p: Page, sel: string) => p.evaluate((s) => document.querySelector(s)?.textContent ?? '', sel)
type SiltP = { t: number; grey: number; giants: number; acts: Record<string, number>; arch: Record<string, number>; coil: number; mass: number; alive: boolean; inGrey: boolean; youStruck: boolean } | null
const silt = (p: Page) => call(p, '__vxSilt') as Promise<SiltP>
const near = (a: number, b: number, e: number) => Math.abs(a - b) <= e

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
  const dive = async (clk: Clock) => {
    await p.click('[data-vx-dive="0"]')
    const r = await waitFor(clk, async () => !!((await call(p, '__vxLife')) as { run: unknown }).run, { gameS: 3 })
    await call(p, '__vxHome')
    return r.ok
  }
  // the hard turn: hold a 2.4 rad turn (stasis holds the mass) and read the eased rate's top over ~0.7 game s
  const hardTurn = async (clk: Clock) => {
    await call(p, '__vxTurnTest')
    let top = 0
    await waitFor(clk, async () => { const r = await call(p, '__vxTurn') as { v: number } | null; if (r) top = Math.max(top, Math.abs(r.v)); return false }, { gameS: 0.7 })
    const s = await silt(p)
    return { top, mass: s?.mass ?? 0 }
  }

  // ---- off ----
  let clk = await open('probe=1')
  await p.keyboard.press('Enter')
  await waitGameSeconds(clk, 0.5)
  ok((await call(p, '__vxSilt')) === null, 'off: the arcade run has no Silt (no hazards, no archetypes)')

  // ---- t: shed 5, no coil ----
  clk = await open('lives=1&probe=1')
  await p.click('[data-vx-open="0"]'); await sleep(200)
  await p.type('[data-vx-name]', 'Ossel')
  await p.click('[data-vx-niche="water"]'); await sleep(120)
  await p.click('[data-vx-hatch="0"]'); await sleep(400)
  ok((await call(p, '__vxLifeShed', 0, 5, 0)) === true, 't: Ossel to 5 sheds, no coil (probe)')
  await sleep(200)
  ok(await dive(clk), 't: dive')
  {
    const s = await silt(p)
    ok(!!s && Math.round(s.mass) === 120 && s.coil === 0, `t: start mass 120, coil 0 (${s?.mass}, ${s?.coil})`)
    const r = await hardTurn(clk)
    ok(near(r.top, 2.29, 0.02), `t: a shed-5 serpent turns 2.29 without coil (top ${r.top.toFixed(3)} at mass ${r.mass.toFixed(1)})`)
  }

  // ---- z: the Silt laid + each archetype acting ----
  {
    const s0 = await silt(p)
    ok(!!s0 && s0.giants === 3 && s0.grey === 5, `z: 3 sleeping giants + 5 grey patches laid (${s0?.giants}, ${s0?.grey})`)
    console.log(`  .. rivals by archetype ${JSON.stringify(s0?.arch)} · natural acts so far ${JSON.stringify(s0?.acts)}`)
    for (const arch of ['grazer', 'cutter', 'coiler', 'scavenger']) {
      const before = (await silt(p))?.acts[arch] ?? 0
      const id = await call(p, '__vxStage', arch)
      const r = await waitFor(clk, async () => ((await silt(p))?.acts[arch] ?? 0) > before, { gameS: 4 })
      ok(id !== null && r.ok, `z: ${arch} staged (rival ${id}) and seen acting (acts ${before} -> ${(await silt(p))?.acts[arch]})`)
    }
  }
  await call(p, '__vxOnGiant', 230)
  await waitGameSeconds(clk, 0.5)
  await shot(p, 'a-sleeping-giant')

  // ---- g: a grey patch ----
  {
    await call(p, '__vxIntoGrey')
    await waitGameSeconds(clk, 0.15)
    const s1 = await silt(p)
    // sim time (the page caps a frame at 0.05 s; the clock lib counts 0.1): wait 1.2 s of the SIM's own clock
    await waitFor(clk, async () => ((await silt(p))?.t ?? 0) - (s1?.t ?? 0) >= 1.2, { gameS: 6 })
    const s2 = await silt(p)
    const dt = (s2?.t ?? 0) - (s1?.t ?? 0)
    ok(!!s1 && !!s2 && s1.inGrey && s2.inGrey, 'g: the head is in a grey patch')
    // inside: ~2.5x the full burn on top of the fed burn (~1.7/s at 120); outside a fed 120 burns ~0.13/s
    ok(!!s1 && !!s2 && dt > 0.5 && (s1.mass - s2.mass) / dt > 1.0 && s2.alive, `g: it shrinks while it stays, no fall (${s1?.mass.toFixed(1)} -> ${s2?.mass.toFixed(1)} in ${dt.toFixed(2)} sim s)`)
    await shot(p, 'b-grey-patch')
  }

  // ---- c: coil 6 ----
  clk = await open('lives=1&probe=1') // abandons the run (the life is saved)
  ok((await call(p, '__vxLifeShed', 0, 0, 6)) === true, 'c: buy coil + deep coil to 6 levels (probe)')
  await sleep(200)
  ok(await dive(clk), 'c: dive')
  {
    const s = await silt(p)
    ok(!!s && s.coil === 6 && Math.round(s.mass) === 120, `c: coil 6, start mass 120 (${s?.coil}, ${s?.mass})`)
    const r = await hardTurn(clk)
    ok(near(r.top, 3.39, 0.02), `c: with coil 6 it turns 3.39 (top ${r.top.toFixed(3)} at mass ${r.mass.toFixed(1)})`)
  }

  // ---- f: a fall on a sleeping giant ----
  ok((await call(p, '__vxOnGiant', 0)) === true, 'f: head laid on a sleeping giant (in the open)')
  {
    const r = await waitFor(clk, async () => has(p, '[data-vx-cause]'), { gameS: 4 })
    const s = await silt(p)
    ok(r.ok && !!s && s.youStruck && !s.alive, 'f: the fall came from the giant, not the edge')
    const c = (await text(p, '[data-vx-cause]')).trim()
    ok(c === 'struck a sleeping giant', `f: the memorial card reads the canon cause (${c})`)
    await sleep(400)
    await shot(p, 'c-card-giant')
  }

  ok(errs.length === 0, `no page errors (${errs.length})`)
} finally {
  await browser.close()
}
console.log(`\nM544 s5 silt: ${fails ? `FAIL ${fails}` : 'PASS'}`)
process.exit(fails ? 1 : 0)
