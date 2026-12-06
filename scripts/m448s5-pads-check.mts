// ── M448 s5 check (Alex 12-06 10:4x: the stand-ins become FOUNDATIONS: a pad + a register desk for the stores, a bar counter
// at the Mug and the Inn, a small office for the Co.; world/nyx-foundations.ts). Behind ?nyxpads=1 until it is the default.
// For EACH lit door on a foundation (bound as the page binds it: Alex's live layer + the bore fit + the Station cut), a fresh
// keeper is set down 5 m out in front of its step and WALKS in (W held): it must reach the desk's door on foot (so no step
// onto the pad is more than the walker climbs), stand on the pad top, and E opens the same panel. The page's pads match the
// node layout (window.__nyxPads). Outdoor doors (lots, yards, smokehouses, the Shipyard) keep their building: m448s3.
// Shots: one per kind (desk / bar / office) + every pad that moved out from a hill or carries a ramp (a slope). 0 page errors.
//   npx tsx scripts/m448s5-pads-check.mts [--url https://ather.games] [--out docs/looks/m448-s5-2026-12-06] [--only <regex>] [--flag nyxpads=1]
import puppeteer, { type Page } from 'puppeteer-core'
import { mkdirSync, readFileSync } from 'node:fs'
import { gunzipSync } from 'node:zlib'
import { dismissStartCard } from './lib/start-card.mts'
import { makeRegion, type RegionMeta } from '../src/app/shimmer/open/region'
import { doorsCached, type Door } from '../src/app/shimmer/open/business/doors'
import { cleanEdits } from '../src/app/shimmer/open/ather/wilds-edits'
import { applyNyxLayer } from '../src/app/shimmer/world/nyx-builder'
import { fitBoreMouths } from '../src/app/shimmer/open/continent/passage-fit'
import { cutStationFor } from '../src/app/shimmer/open/continent/station-cut'
import { setNyxClear } from '../src/app/shimmer/world/nyx-clear'
import { DOOR_ASK } from '../src/app/shimmer/open/continent/door-talk'
import { CO_ASK } from '../src/app/shimmer/open/business/co-lines'
import { foundationCached, type Foundation } from '../src/app/shimmer/world/nyx-foundations'
import { levelPadsOnce, stationKeep } from '../src/app/shimmer/world/nyx-ground'
import { installGameClock, waitFor, walkUntilNoProgress, type Clock } from './lib/game-time.mts'

const flag = (n: string, d: string) => { const i = process.argv.indexOf(n); return i > 0 ? process.argv[i + 1] : d }
const url = flag('--url', 'https://ather.games').replace(/\/$/, ''), out = flag('--out', 'docs/looks/m448-s5-2026-12-06'), only = new RegExp(flag('--only', '.')); mkdirSync(out, { recursive: true })
const sleep = (ms: number) => new Promise(r => setTimeout(r, ms)); let fails = 0
const ok = (c: boolean, m: string) => { console.log(`${c ? 'PASS' : 'FAIL'} ${m}`); if (!c) fails++ }
// M487: a poll that gates an assert counts GAME time (lib/game-time.mts): ms of game time AND of real time, never shorter than before
let clk: Clock | null = null
const poll = async (f: () => Promise<boolean>, ms: number) => { if (clk) return (await waitFor(clk, f, { gameS: ms / 1000 })).ok
  const t = Date.now(); while (Date.now() - t < ms) { if (await f().catch(() => false)) return true; await sleep(500) } return false }

const meta = JSON.parse(readFileSync('public/open/continent.json', 'utf8')) as RegionMeta
const raw = gunzipSync(readFileSync('public/open/continent.bin.gz'))
const R = makeRegion(meta, new Int16Array(raw.buffer, raw.byteOffset, raw.byteLength / 2))
applyNyxLayer(R.meta as never, R.h, cleanEdits(await (await fetch(`${url}/shimmer/open/nyx-edits`, { cache: 'no-store' })).json()))
fitBoreMouths(R); const stCut = cutStationFor(R)
setNyxClear(true)
const lit = new Map(meta.places.flatMap(p => doorsCached(R, p.id).map(d => [d.key, d] as const)))
// M486: the pads level their ground first (world/nyx-ground.ts, as the page does), and stand on it (foundationCached = the leveled pad)
levelPadsOnce(R, lit.values(), stationKeep(stCut, R))
const pads = new Map([...lit].flatMap(([k, d]) => { const f = foundationCached(d, R.heightAt); return f ? [[k, f] as const] : [] }))
const urlFlag = flag('--flag', 'nyxpads=1')
setNyxClear(null)
const smiths = [...lit.keys()].filter(k => k.startsWith('smith:'))
ok(smiths.length === 7, `every school seat's runesmith door is lit (${smiths.join(' ')})`)
ok(pads.size === 38, `38 doors stand on a foundation (${pads.size}: ${[...pads.values()].filter(f => f.kind !== 'desk').length} bar/office)`)
// a stop per lit door: its panel by what the door is (business/shop-panel.tsx, continent/page.tsx)
const kindOf = (d: Door) => d.offer ? `lot:${d.offer.kind}` : d.key.startsWith('smith:') ? 'smith' : d.key.split(':').slice(0, 2).join(':')
const panelOf = (d: Door): { panel: string; answer?: string[] } => {
  if (d.offer) return { panel: '[data-panel="deed-card"]' }
  if (d.key.startsWith('smith:')) return { panel: `[data-seat="${d.key.slice(6)}"]`, answer: [DOOR_ASK.cut] }
  if (d.key === 'front:enchant-temple') return { panel: '[data-panel="idony-panel"]', answer: [DOOR_ASK.inscribe] }
  if (d.key === 'front:trade-co') return { panel: '[data-panel="trade-board"]', answer: [CO_ASK.board, CO_ASK.next] }
  const id = d.key.split(':')[1]
  if (id === 'courseryard') return { panel: '[data-panel="courser-yard"]' }
  if (id === 'courserlot') return { panel: '[data-panel="courser-lot"]' }
  if (id === 'shipyard') return { panel: '[data-panel="shipyard"]' }
  return { panel: `[data-shop="${id}"]` }
}
const STOPS = [...lit.values()].filter(d => pads.has(d.key) && d.key !== 'front:manatech' && only.test(d.key))
  .map(d => ({ what: `${kindOf(d)} ${d.key}`, key: d.key, kind: kindOf(d), ...panelOf(d) }))
const kinds = new Map<string, number>(); for (const s of STOPS) kinds.set(s.kind, (kinds.get(s.kind) ?? 0) + 1)
console.log(`${STOPS.length} stops: ${[...kinds].map(([k, n]) => `${k} x${n}`).join(', ')}`)
const yawTo = (dx: number, dz: number) => Math.atan2(-dx, -dz)

const errs: string[] = []
const br = await puppeteer.launch({ protocolTimeout: 300000, executablePath: process.env.CHROME ?? '/usr/bin/chromium-browser', args: ['--no-sandbox', '--disable-dev-shm-usage', '--mute-audio', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--window-size=1280,800'] })
try {
  const p: Page = await (await br.createBrowserContext()).newPage(); await p.setViewport({ width: 1280, height: 800 })
  clk = await installGameClock(p)
  p.on('pageerror', e => errs.push(String(e).slice(0, 300)))
  // diagnostics for a panel that never shows: every panel that FLASHES open (a walk-off closing it at once still counts)
  await p.evaluateOnNewDocument(() => { const w = window as any; w.__flash = [] as string[]
    new MutationObserver(() => { for (const el of document.querySelectorAll('[data-panel],[data-seat],[data-shop]')) { const t = el.getAttribute('data-panel') ?? (el.hasAttribute('data-seat') ? `seat:${el.getAttribute('data-seat')}` : `shop:${el.getAttribute('data-shop')}`); if (w.__flash.at(-1) !== t) w.__flash.push(t) } })
      .observe(document, { childList: true, subtree: true }) })
  await p.goto(`${url}/shimmer/open/continent?hour=13${urlFlag ? '&' + urlFlag : ''}`, { waitUntil: 'domcontentloaded', timeout: 240000 })
  await p.evaluate(() => { localStorage.setItem('ather:shimmer:birthRune', 'star'); localStorage.removeItem('open.loadout.v1') })
  await p.reload({ waitUntil: 'load', timeout: 240000 })
  await p.waitForFunction('!!window.__drive && !!window.__market', { timeout: 240000 })
  await dismissStartCard(p).catch(() => false)
  await sleep(3000); await p.mouse.click(640, 380).catch(() => {}); await sleep(500)
  for (let k = 0; k < 5 && /Press any key to drive/.test(await p.evaluate(() => document.body.innerText)); k++) { await p.keyboard.press('ShiftLeft'); await sleep(1200) }
  ok(!/Press any key to drive/.test(await p.evaluate(() => document.body.innerText)), 'the drive card is gone (shots are clear)')
  const tp = (x: number, z: number, yaw: number, pitch = -0.08) => p.evaluate(`window.__drive.footTp(${x}, ${z}, ${yaw}, ${pitch})`)
  const reach = () => p.evaluate(() => (window as any).__market?.reach?.() ?? null) as Promise<string | null>
  // close the counter (its x) and then the talk (Esc leaves it): a talk left open carried to the next stop and hid its door
  const open = () => p.evaluate(() => !!document.querySelector('button[aria-label="close"], [data-talk-choices], [data-talk-bubble]'))
  const shut = async () => {
    for (let k = 0; k < 8 && await open(); k++) {
      if (await p.$('button[aria-label="close"]')) await p.click('button[aria-label="close"]').catch(() => {}); else await p.keyboard.press('Escape')
      await sleep(900)
    }
    ok(!(await open()), 'the counter and its talk are closed before the next stop')
  }
  let n = 0; const shot = new Set<string>(); const t0 = Date.now()
  for (const s of STOPS) {
    n++
    const d: Door = lit.get(s.key)!, f: Foundation = pads.get(s.key)!
    const slope = f.shift > 0 || f.ramp > 0
    const first = !shot.has(f.kind) || slope; shot.add(f.kind)
    const tag = `${String(n).padStart(3, '0')}-${f.kind}${slope ? `-slope-shift${f.shift}-ramp${f.ramp.toFixed(1)}` : ''}-${s.key.replace(/[:]/g, '-')}`
    // set down on its way in (s6 f.approach: out in front, up the ramp, or along the street from a side for a door over a shore
    // or a terrace), 2 m past where the walk-in test starts, facing the step
    const ap = f.approach, out5 = ap.from + 2, sx = f.at.x + ap.dx * out5, sz = f.at.z + ap.dz * out5
    if (first) {
      await tp(f.at.x + f.fx * 11 + f.ex * 4, f.at.z + f.fz * 11 + f.ez * 4, yawTo(-f.fx * 11 - f.ex * 4, -f.fz * 11 - f.ez * 4), -0.12); await sleep(3500)
      await p.screenshot({ path: `${out}/${tag}-a.jpg`, quality: 80 })
    }
    await tp(sx, sz, yawTo(-ap.dx, -ap.dz), -0.15); await sleep(1500)
    // the page stands the same pad (window.__nyxPads, near doors only). s6: MarketView lists the near doors on its own tick, which
    // on a slow runner (the EliteDesk, ~1-3 fps) lands 3-5 s after the teleport: wait on the page's list, not a fixed sleep
    const pgQ = `(window.__nyxPads?.() ?? []).find(q => Math.hypot(q.at.x - ${f.at.x}, q.at.z - ${f.at.z}) < 0.05) ?? null`
    await poll(async () => !!(await p.evaluate(pgQ)), 30000)
    const pg = await p.evaluate(pgQ) as { top: number } | null
    ok(!!pg && Math.abs(pg.top - f.top) < 0.05, `${s.what}: the page stands its pad (top ${pg?.top?.toFixed?.(2)} vs ${f.top.toFixed(2)})`)
    // WALK in: hold W until the desk's door is in reach. s6: the cap is the walker's PROGRESS, not the wall clock: the frame loop
    // caps a frame at 0.1 s of game time, so at the EliteDesk's 1-3 fps 9 s of wall clock is ~1-3 m of walk (the 1206-151827
    // "stops 2.1-3.6 m short" was that cap; a box trace walked on through the step). It fails if the walker STALLS (gets no
    // closer for 15 s of wall clock) or 240 s pass. M487: the stall counts GAME time (lib/game-time.mts walkUntilNoProgress: 15 s of
    // game time AND of real time with no 5 cm gained; 1-3 fps = 50-150 s real), the absolute end 300 s of wall clock.
    await p.keyboard.down('KeyW')
    const distNow = async () => Math.hypot(...(await p.evaluate('(() => { const c = window.__drive.camAt(); return [c.x - ' + f.at.x + ', c.z - ' + f.at.z + '] })()') as [number, number]))
    const w0 = Date.now()
    const wk = await walkUntilNoProgress(clk!, { dist: distNow, done: async () => (await reach()) === s.key && (await distNow()) < 2.2, stallGameS: 15, capRealS: 300 })
    const walked = wk.ok, best = wk.best
    await p.keyboard.up('KeyW'); await sleep(600)
    const cam = await p.evaluate('window.__drive.camAt()') as { x: number; y: number; z: number }
    ok(walked, `${s.what}: walked in on foot to its desk (reach ${await reach()}, ${Math.hypot(cam.x - f.at.x, cam.z - f.at.z).toFixed(2)} m from the step, ${Math.round((Date.now() - w0) / 1000)} s${walked ? '' : `, closest ${best.toFixed(2)} m`})`)
    ok(cam.y - f.top > 0.8 && cam.y - f.top < 2.4, `${s.what}: standing on the pad (eye ${(cam.y - f.top).toFixed(2)} m over its top)`)
    if (!walked) { await tp(f.at.x + f.fx * 0.6, f.at.z + f.fz * 0.6, yawTo(-f.fx, -f.fz), -0.2); await poll(async () => (await reach()) === s.key, 8000) }
    let opened = false
    for (let k = 0; k < 12 && !opened; k++) {
      if (await p.$(s.panel)) { opened = true; break }
      const opts = await p.$$eval('[data-talk-option]', bs => bs.map(b => (b.textContent ?? '').trim())).catch(() => [] as string[])
      const want = (s.answer ?? []).map(a => opts.findIndex(o => o.includes(a))).find(i => i >= 0)
      if (opts.length && want !== undefined) await p.click(`[data-talk-option="${want}"]`).catch(() => {})
      else if (!opts.length) await p.keyboard.press('KeyE')
      opened = await poll(async () => !!(await p.$(s.panel)), 3000)
    }
    ok(opened, `${s.what}: E at the desk opens its panel (${s.panel})`)
    if (first) { await sleep(800); await p.screenshot({ path: `${out}/${tag}-b-panel.jpg`, quality: 80 }) }
    if (n % 10 === 0) console.log(`  .. ${n}/${STOPS.length} at ${Math.round((Date.now() - t0) / 1000)} s`)
    await shut()
  }
  ok(errs.length === 0, `0 page errors${errs.length ? ': ' + errs.join(' | ') : ''}`)
} finally { await br.close() }
console.log(fails ? `M448 s5: ${fails} FAIL` : 'M448 s5: ALL PASS')
process.exit(fails ? 1 : 0)
