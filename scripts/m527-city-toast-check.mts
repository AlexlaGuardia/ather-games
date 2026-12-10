// ── BETA M527 (world-M527toast 12-10): THE CITY PLACE TOAST, on prod ─────────────────────────────────────────────────────────────
// Walk from the Wilds into Brightstead (its city ring, districts.ts BRIGHTSTEAD_CITY, the city system's bound) and back out:
//   E  walking in across the ring, the message line says 'Brightstead' (a zone line, name only), ONCE
//   S  standing on the ring's edge (pacing a few m back and forth inside the 30 m margin) says nothing more
//   L  walking out past the margin says the zone line again (the HUD's 'Spirit Meadows · ...' words), and no 'Brightstead'
//   P  set down on the plaza's streets from outside (the travel the map uses), the line says 'Brightstead'
// LOOKS (into --out): a-enter.jpg (the toast up just inside), b-leave.jpg (the zone toast just outside), c-plaza.jpg (the streets)
// Wilds = EliteDesk only:  tools/edesk-check.sh scripts/m527-city-toast-check.mts [--url https://ather.games] [--out docs/looks/m527-2026-12-10]
import puppeteer, { type Page } from 'puppeteer-core'
import { mkdirSync } from 'fs'
import { dismissStartCard } from './lib/start-card.mts'
import { wildsAt } from './lib/wilds-tp.mts'
import { installGameClock, walkUntilNoProgress, waitGameSeconds, type Clock } from './lib/game-time.mts'
import { BRIGHTSTEAD_CITY as B } from '../src/app/shimmer/open/ather/districts'
import { CITY_PLACE_OUT } from '../src/app/shimmer/open/ather/city-place'
const flag = (n: string, d: string) => { const i = process.argv.indexOf(n); return i > 0 ? process.argv[i + 1] : d }
const url = flag('--url', 'https://ather.games').replace(/\/$/, '')
const out = flag('--out', 'docs/looks/m527-2026-12-10'); mkdirSync(out, { recursive: true })
const R = B.ring, PLAZA = { x: -425, z: -7 }, START_OUT = 45, IN_TO = 25, NAME = 'Brightstead'
const sleep = (ms: number) => new Promise(r => setTimeout(r, ms))
const fails: string[] = []; const ok = (c: boolean, m: string) => { console.log(c ? '  ok  ' : '  FAIL', m); if (!c) fails.push(m) }
const TUT = { v: 1, live: false, greg: { welcome: true, moglins: true, spirits: true, wilds: true }, heard: ['otto', 'tess', 'bonn', 'fennel'], gifts: ['grimoire', 'spike', 'pruner', 'seeds', 'bait', 'rinquest'], b2: 'accepted', baitDay: null }
const glArgs = ['--use-gl=angle', '--use-angle=gl-egl', '--ignore-gpu-blocklist', '--enable-gpu-rasterization']
const glEnv = { ...process.env, GALLIUM_DRIVER: 'd3d12', LD_LIBRARY_PATH: ['/usr/lib/wsl/lib', process.env.LD_LIBRARY_PATH].filter(Boolean).join(':') }
const br = await puppeteer.launch({ env: glEnv as Record<string, string>, protocolTimeout: 600000, executablePath: process.env.CHROME ?? '/usr/bin/chromium-browser', args: ['--no-sandbox', '--disable-dev-shm-usage', '--mute-audio', ...glArgs] })
const errs: string[] = []
try {
  const ctx = await br.createBrowserContext(), p = await ctx.newPage()
  p.on('pageerror', e => errs.push(String(e).slice(0, 200)))
  await p.setViewport({ width: 1280, height: 800 })
  await p.evaluateOnNewDocument('window.__name = (f) => f')
  await p.evaluateOnNewDocument((tut: unknown) => { localStorage.setItem('ather:shimmer:birthRune', 'star'); localStorage.setItem('open.tutorial.v1', JSON.stringify(tut)) }, TUT)
  // the message line, every line as it is drawn (m432-opening-check's recorder)
  await p.evaluateOnNewDocument(() => {
    const w = window as any; w.__say = []
    const rec = (n: Node) => { const els = n instanceof Element ? [...(n.matches('[data-say]') ? [n] : []), ...n.querySelectorAll('[data-say]')] : []; for (const e of els) w.__say.push({ at: performance.now(), kind: e.getAttribute('data-say'), text: e.textContent ?? '' }) }
    const go = () => new MutationObserver(ms => { for (const m of ms) m.addedNodes.forEach(rec) }).observe(document.documentElement, { childList: true, subtree: true })
    if (document.documentElement) go(); else document.addEventListener('DOMContentLoaded', go)
  })
  const clk: Clock = await installGameClock(p)
  await p.goto(`${url}/shimmer/open/ather?spine=0&hour=11&home=1`, { waitUntil: 'load', timeout: 240000 })
  await p.waitForFunction(() => !!(window as any).__ather?.state, { timeout: 240000 }); await sleep(3000)
  await dismissStartCard(p, 30000).catch(() => false)
  const tough = () => p.evaluate(() => { const k = (window as any).__ather.combat?.()?.keeper; if (k) { k.maxHp = 1e6; k.hp = 1e6 } })
  await tough().catch(() => null); const toughT = setInterval(() => { void tough().catch(() => null) }, 2000)
  const pos = () => p.evaluate(() => { const g = (window as any).__ather.state(); return { x: g.px ?? g.x, z: g.pz ?? g.z } }) as Promise<{ x: number; z: number }>
  const dC = async () => { const q = await pos(); return Math.hypot(q.x - R.x, q.z - R.z) }
  const says = async (since: number) => ((await p.evaluate(() => (window as any).__say)) as { at: number; kind: string; text: string }[]).slice(since)
  const nSay = async () => (await p.evaluate(() => (window as any).__say.length)) as number
  const where = () => p.evaluate(() => document.querySelector('[data-hud="status"] span')?.textContent ?? null) as Promise<string | null>   // the HUD's where chip (status[0])
  const zone = () => p.evaluate(() => (window as any).__ather.zone()) as Promise<string>
  /** face the point (yaw 0 = -z, pi/2 = -x) and hold W until `done` or no progress toward `to` */
  const walk = async (to: { x: number; z: number }, done: () => Promise<boolean>) => {
    const q = await pos(), yaw = Math.atan2(-(to.x - q.x), -(to.z - q.z))
    await p.keyboard.press('ShiftLeft'); await sleep(200)
    await p.evaluate((x: number, z: number, y: number) => { const g = (window as any).__ather; g.tp?.(x, z, y) }, q.x, q.z, yaw); await sleep(600)
    await p.evaluate((y: number) => (window as any).__ather.look?.(y, -0.05), yaw); await sleep(400)
    await p.keyboard.down('KeyW')
    const r = await walkUntilNoProgress(clk, { dist: async () => { const s = await pos(); return Math.hypot(s.x - to.x, s.z - to.z) }, done, stallGameS: 12, capRealS: 420 })
    await p.keyboard.up('KeyW'); return r
  }
  // 1) a start in the Wilds, START_OUT m outside the ring, on the side facing the plaza first (then round the ring)
  const a0 = Math.atan2(PLAZA.z - R.z, PLAZA.x - R.x)
  let start: { x: number; z: number; a: number } | null = null
  for (let k = 0; k < 8 && !start; k++) {
    const a = a0 + (k % 2 ? 1 : -1) * Math.ceil(k / 2) * Math.PI / 4, x = R.x + Math.cos(a) * (R.r + START_OUT), z = R.z + Math.sin(a) * (R.r + START_OUT)
    try { await wildsAt(p, x, z, { settle: 6000, timeout: 150000 }); const d = await dC(); if (d > R.r + CITY_PLACE_OUT && (await zone()) === 'wilds') start = { x, z, a } }
    catch (e) { console.log(`  (start at angle ${a.toFixed(2)} refused: ${String(e).slice(0, 120)})`) }
  }
  if (!start) { ok(false, 'no Wilds ground outside the Brightstead ring to start from'); throw new Error('no start') }
  await waitGameSeconds(clk, 3, { capRealS: 60 })
  const w0 = await where(); console.log(`  READING start (${start.x.toFixed(0)}, ${start.z.toFixed(0)}) ${(await dC() - R.r).toFixed(1)} m outside the ring; HUD where: ${w0}`)
  ok(!!w0 && !w0.includes(NAME), `outside the ring the HUD names the zone, not the city ('${w0}')`)
  // E: walk in
  let n0 = await nSay()
  const inPt = { x: R.x + Math.cos(start.a) * (R.r - IN_TO - 20), z: R.z + Math.sin(start.a) * (R.r - IN_TO - 20) }
  const wi = await walk(inPt, async () => (await dC()) < R.r - IN_TO)
  const dIn = await dC(); console.log(`  READING walk in: ${wi.why}, ${wi.gameS?.toFixed?.(1)} game s, now ${(R.r - dIn).toFixed(1)} m inside`)
  await sleep(800)
  await p.screenshot({ path: `${out}/a-enter.jpg`, type: 'jpeg', quality: 82 }); console.log(`  LOOK ${out}/a-enter.jpg`)
  let ls = await says(n0); const inNames = ls.filter(l => l.kind === 'zone' && l.text === NAME).length
  console.log(`  READING lines on the way in: ${JSON.stringify(ls.map(l => `${l.kind}:${l.text}`))}`)
  ok(dIn < R.r, `the walk crossed the ring (${(R.r - dIn).toFixed(1)} m inside)`)
  ok(inNames === 1, `E: walking in said '${NAME}' as a zone line exactly once (${inNames})`)
  ok(ls.filter(l => l.kind === 'zone' && l.text.includes(NAME) && l.text !== NAME).length === 0, `E: name only, no subtitle`)
  const wIn = await where(); ok(!!wIn && wIn.startsWith(NAME), `inside, the HUD's where reads the city ('${wIn}')`)
  // S: pace the edge, inside the margin (ring - 10 .. ring + CITY_PLACE_OUT - 10), by short tp steps along the radius
  n0 = await nSay()
  for (let k = 0; k < 8; k++) {
    const d = k % 2 ? R.r - 8 : R.r + CITY_PLACE_OUT - 10
    await p.evaluate((x: number, z: number) => (window as any).__ather.tp?.(x, z), R.x + Math.cos(start.a) * d, R.z + Math.sin(start.a) * d)
    await waitGameSeconds(clk, 0.6, { capRealS: 20 })
  }
  ls = await says(n0); console.log(`  READING lines pacing the edge: ${JSON.stringify(ls.map(l => `${l.kind}:${l.text}`))}`)
  ok(ls.filter(l => l.kind === 'zone' && (l.text === NAME || l.text === w0 || /Meadows|·/.test(l.text))).length === 0, `S: 8 steps across the ring line inside the ${CITY_PLACE_OUT} m margin said no city / zone line`)
  // L: walk out
  n0 = await nSay()
  const wo = await walk({ x: start.x + Math.cos(start.a) * 30, z: start.z + Math.sin(start.a) * 30 }, async () => (await dC()) > R.r + CITY_PLACE_OUT + 8)
  const dOut = await dC(); console.log(`  READING walk out: ${wo.why}, now ${(dOut - R.r).toFixed(1)} m outside`)
  await sleep(800)
  await p.screenshot({ path: `${out}/b-leave.jpg`, type: 'jpeg', quality: 82 }); console.log(`  LOOK ${out}/b-leave.jpg`)
  ls = await says(n0); console.log(`  READING lines on the way out: ${JSON.stringify(ls.map(l => `${l.kind}:${l.text}`))}`)
  const wOut = await where()
  ok(dOut > R.r + CITY_PLACE_OUT, `the walk left past the margin (${(dOut - R.r).toFixed(1)} m outside)`)
  ok(ls.some(l => l.kind === 'zone' && !!wOut && l.text === wOut && !l.text.includes(NAME)), `L: walking out said the zone line again ('${wOut}')`)
  ok(!ls.some(l => l.text === NAME), 'L: no city line on the way out')
  // P: set down on the plaza from outside
  n0 = await nSay()
  await wildsAt(p, PLAZA.x + 20, PLAZA.z + 20, { settle: 8000, timeout: 150000 })
  await waitGameSeconds(clk, 2, { capRealS: 60 })
  await p.screenshot({ path: `${out}/c-plaza.jpg`, type: 'jpeg', quality: 82 }); console.log(`  LOOK ${out}/c-plaza.jpg`)
  ls = await says(n0); console.log(`  READING lines arriving on the plaza: ${JSON.stringify(ls.map(l => `${l.kind}:${l.text}`))}; where '${await where()}'`)
  ok(ls.some(l => l.kind === 'zone' && l.text === NAME), `P: arriving on Brightstead's streets said '${NAME}'`)
  clearInterval(toughT); await ctx.close()
} catch (e) { if (!fails.length) ok(false, `crashed: ${String(e).slice(0, 300)}`) }
finally { await br.close() }
if (errs.length) console.log(`  page errors: ${errs.slice(0, 5).join(' | ')}`)
console.log(fails.length ? `M527 CHECK FAIL (${fails.length})` : 'M527 CHECK ALL PASS'); process.exit(fails.length ? 1 : 0)
