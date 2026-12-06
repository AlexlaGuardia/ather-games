// M463 s2 check (Atherdash feel slice, audit items 2/4/5/8) on prod, 1280x800 desktop + 390x844 phone:
//  #2 the open Mana door's colour is the only purple: wall edge has no hue, pit lip hue >= 60 deg from Mana
//  #4 the ready card shows best + today's Daily leader (matches GET /api/arcade/leaderboard)
//  #5 Esc pauses (world holds), P resumes, window blur pauses; Enter (desk) / Space (phone) restart from the over screen
//  #8 a crash names the open door (the seeded Daily course says which); '+1' pops counted on a pass; reduced motion
//     shows the over card at once (no flash hold)
// The Daily course is known from the pure sim, so the run steers to gate 1 and into a wall at gate 2.
// Phone steers with the deck buttons (taps), so the deck is proven unaffected.
// Daily POSTs are BLOCKED by default (scripts/lib/arcade-post-guard.mts; the check does not assert them); --allow-post sends them.
// Usage: npx tsx scripts/m463-atherdash-s2.mts [outdir] [baseUrl] [--allow-post]
import { testPlayer } from './lib/arcade-post-guard.mts'
import puppeteer from 'puppeteer-core'
import { mkdirSync } from 'fs'
import { makeWorld, start, tick, ELEMENTS, hueSat, hueGap } from '../src/app/atherdash/lib/atherdash.ts'
import { dailySeed } from '../src/lib/arcade/daily.ts'
const out = process.argv[2] ?? 'docs/looks/m463-2026-12-06'; mkdirSync(out, { recursive: true })
const url = process.argv[3] ?? 'https://ather.games'
const sleep = (ms: number) => new Promise(r => setTimeout(r, ms))
let fails = 0
const check = (ok: boolean, msg: string) => { console.log(`${ok ? 'PASS' : 'FAIL'} ${msg}`); if (!ok) fails++ }

// first two gate lanes of today's Daily course
const w = makeWorld(dailySeed()); start(w)
for (let i = 0; i < 20000 && w.gates.length < 2; i++) {
  const pend = w.gates.find(g => !g.resolved); if (pend) { w.lane = pend.lane; w.x = pend.lane } // perfect play so gate 2 spawns
  tick(w, 1 / 120)
}
if (w.gates.length < 2) throw new Error('sim: gate 2 never spawned')
const G1 = w.gates[0].lane, G2 = w.gates[1].lane
const WRONG = G1 !== G2 ? G1 : (G2 === 0 ? 1 : G2 - 1) // lane to sit in for gate 2 (a wall)
console.log('daily gates', G1, G2, 'wall lane', WRONG)

const api = await (await fetch(`${url}/api/arcade/leaderboard?game=atherdash`, { cache: 'no-store' })).json() as any
console.log('GET board', JSON.stringify(api).slice(0, 200))

const br = await puppeteer.launch({ protocolTimeout: 300000, executablePath: '/usr/bin/chromium-browser', args: ['--no-sandbox', '--disable-dev-shm-usage', '--mute-audio'] })
const errs: string[] = []
const hud = (p: any) => p.evaluate(() => { const d = document.querySelector('div.pointer-events-none.absolute.top-5'); return d ? +(d.textContent || 0) : -1 })
const isOver = (p: any) => p.evaluate(() => /takes you/i.test(document.body.innerText))
const dist = (p: any) => p.evaluate(() => +(document.querySelector('canvas')?.dataset.dist ?? -1))
const has = (p: any, sel: string) => p.evaluate((s: string) => !!document.querySelector(s), sel)
const attr = (p: any, sel: string, a: string) => p.evaluate((s: string, a: string) => document.querySelector(s)?.getAttribute(a) ?? null, sel, a)
const text = (p: any, sel: string) => p.evaluate((s: string) => document.querySelector(s)?.textContent?.replace(/\s+/g, ' ').trim() ?? null, sel)
const clickText = (p: any, t: string) => p.evaluate((t: string) => { const b = [...document.querySelectorAll('button')].find(x => x.textContent?.toLowerCase().includes(t)); (b as HTMLButtonElement | undefined)?.click(); return !!b }, t)

async function leg(tag: string, phone: boolean, reduced = false) {
  const ctx = await br.createBrowserContext(); const p = await ctx.newPage()
  if (phone) {
    await p.setUserAgent('Mozilla/5.0 (iPhone; CPU iPhone OS 17_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.5 Mobile/15E148 Safari/604.1')
    await p.setViewport({ width: 390, height: 844, isMobile: true, hasTouch: true, deviceScaleFactor: 2 })
  } else await p.setViewport({ width: 1280, height: 800 })
  if (reduced) await p.emulateMediaFeatures([{ name: 'prefers-reduced-motion', value: 'reduce' }])
  p.on('pageerror', e => errs.push(`${tag} ${String(e).slice(0, 200)}`))
  await p.evaluateOnNewDocument('window.__name = (f) => f')
  await p.evaluateOnNewDocument(testPlayer(tag)) // a recognisable test row, never 'wanderer'
  const shot = (n: string) => p.screenshot({ path: `${out}/${n}.jpg`, type: 'jpeg', quality: 82 })
  const tap = async (label: string) => {
    const b = await p.evaluate((l: string) => { const el = [...document.querySelectorAll('button')].find(x => (x.getAttribute('aria-label') || x.textContent || '').toLowerCase().includes(l)); if (!el) return null; const r = el.getBoundingClientRect(); return { x: r.x + r.width / 2, y: r.y + r.height / 2 } }, label)
    if (b) await p.touchscreen.tap(b.x, b.y)
    return !!b
  }
  const move = async (from: number, to: number) => {
    for (let l = from; l !== to; l += Math.sign(to - from)) {
      if (phone) await tap(to > from ? 'right' : 'left'); else await p.keyboard.press(to > from ? 'ArrowRight' : 'ArrowLeft')
      await sleep(60)
    }
  }
  await p.goto(`${url}/atherdash`, { waitUntil: 'networkidle2', timeout: 120000 }); await sleep(1200)
  check(await clickText(p, 'daily #'), `${tag}: daily mode picked`); await sleep(1500)

  if (!reduced) {
    // #4 ready card: best + today's Daily leader
    const bestT = await text(p, '[data-ready-best]')
    check(!!bestT && /^best \d+$/.test(bestT), `${tag} #4: ready card shows best ("${bestT}")`)
    const lead = await text(p, '[data-ready-leader]')
    if (api.top?.length) {
      const t0 = api.top[0]
      check(!!lead && lead.includes(t0.name) && lead.includes(String(t0.score)) && lead.includes(`#${api.number}`), `${tag} #4: ready card shows today's leader ${t0.name} ${t0.score} ("${lead}")`)
    } else check(lead === null, `${tag} #4: empty board -> no leader line (got "${lead}")`)
    await shot(`${tag}-a-ready`)

    // #2 hazard colours vs the open Mana door
    const door = await attr(p, 'canvas', 'data-door-mana'), wall = await attr(p, 'canvas', 'data-wall-edge'), pit = await attr(p, 'canvas', 'data-pit-lip')
    check(!!wall && hueSat(wall).sat < 0.15, `${tag} #2: wall edge ${wall} has no hue (sat ${wall ? hueSat(wall).sat.toFixed(2) : '-'})`)
    check(!!pit && !!door && hueGap(pit, door) >= 60 && hueGap(pit, ELEMENTS[3].base) >= 60, `${tag} #2: pit lip ${pit} hue far from the Mana door ${door} (gap ${pit && door ? Math.round(hueGap(pit, door)) : '-'})`)
  }

  // start + steer to gate 1
  if (phone) await tap('start'); else await p.keyboard.press('Enter')
  await sleep(150)
  check((await hud(p)) === 0, `${tag}: run started`)
  await move(1, G1)

  if (!reduced) {
    // #5 pause: Esc holds the world, P resumes, blur pauses again
    await p.keyboard.press('Escape'); await sleep(200)
    const d0 = await dist(p); await sleep(700); const d1 = await dist(p)
    check(await has(p, '[data-pause]') && d0 > 0 && d0 === d1, `${tag} #5: Esc pauses (overlay, dist ${d0} -> ${d1})`)
    await shot(`${tag}-b-paused`)
    if (phone) { await tap('hop'); await sleep(300); check(await has(p, '[data-pause]') && (await dist(p)) === d1, `${tag} #5: deck tap while paused does not move the run`) }
    await p.keyboard.press('p'); await sleep(400)
    const d2 = await dist(p)
    check(!(await has(p, '[data-pause]')) && d2 > d1, `${tag} #5: P resumes (dist ${d1} -> ${d2})`)
    await p.evaluate(() => window.dispatchEvent(new Event('blur'))); await sleep(200)
    const d3 = await dist(p); await sleep(500)
    check(await has(p, '[data-pause]') && (await dist(p)) === d3, `${tag} #5: window blur pauses`)
    await p.keyboard.press('Escape'); await sleep(150)
    check(!(await has(p, '[data-pause]')), `${tag} #5: Esc resumes`)
  }

  // #8 pass gate 1 -> a pop; then sit in a wall for gate 2
  for (let i = 0; i < 120 && (await hud(p)) < 1 && !(await isOver(p)); i++) await sleep(50)
  check((await hud(p)) === 1, `${tag}: gate 1 threaded`)
  if (!reduced) await shot(`${tag}-c-pop`)
  check(+((await attr(p, 'canvas', 'data-pops')) ?? 0) >= 1, `${tag} #8: score pop on a threaded gate (pops ${await attr(p, 'canvas', 'data-pops')})`)
  await move(G1, WRONG)
  let op = -1
  for (let i = 0; i < 400; i++) {
    if (await isOver(p)) { op = await p.evaluate(() => { const o = document.querySelector('.atherdash-over'); return o ? +getComputedStyle(o).opacity : -1 }); break }
    await sleep(25)
  }
  if (reduced) check(op === 1, `${tag} #8: reduced motion -> over card at once (opacity ${op})`)
  else check(op >= 0 && op < 0.5, `${tag} #8: over card holds back so the door flash reads (opacity ${op} at crash)`)
  await sleep(900)
  const doorName = await attr(p, '[data-open-door]', 'data-open-door')
  check(doorName === ELEMENTS[G2].name, `${tag} #8: crash names the open door (${doorName}, course says ${ELEMENTS[G2].name})`)
  await shot(`${tag}-d-over-door`)

  if (!reduced) {
    // #5 keyboard restart from the over screen
    await p.evaluate(() => (document.activeElement as HTMLElement | null)?.blur?.())
    await p.keyboard.press(phone ? 'Space' : 'Enter'); await sleep(500)
    check(!(await isOver(p)) && (await has(p, '[data-ready-best]')), `${tag} #5: ${phone ? 'Space' : 'Enter'} on the over screen restarts`)
  }
  await ctx.close()
}

await leg('desk', false)
await leg('phone', true)
await leg('desk-rm', false, true)
check(errs.length === 0, `0 page errors (${JSON.stringify(errs.slice(0, 3))})`)
console.log(fails ? `RESULT FAIL ${fails}` : 'RESULT PASS')
await br.close()
process.exit(fails ? 1 : 0)
