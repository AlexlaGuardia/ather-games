// BETA M333: THE SORBZ + THE SORBZ CRADLE, PLAYED. On the continent at the Nyx concert venue (Fernhollow): real E at an act, 'Buy a Sorbz'
// opens the stall, buy the Sorbz of Wind Me Down (Marks out, the Sorbz in the bag) and a Sorbz Cradle. Home to the plot: hold the Cradle,
// E sets it; aim at it, E (the prompt reads the signed 'E · set a Sorbz'), set the Sorbz; the plot plays the album (window.__sorbz +
// the music bus playing the slot music-sorbz-wind-me-down-*) inside the plot, and NOT 30 m outside it (the garden track again).
// SETUP (stated): trial purse 5,000 Marks; a fresh garden (the starting 3x3). No album has a downloaded take yet, so the check feeds the
// album's bus slot an existing music file (__music.override, the M298 hook) to prove the bus plays THAT slot. 0 page errors. 1280x800.
//   npx tsx scripts/m333-sorbz-check.mts [--url https://ather.games] [--out dir]      (non-owner: tools/edesk-check.sh scripts/m333-sorbz-check.mts)
import puppeteer from 'puppeteer-core'
import { mkdirSync } from 'node:fs'
import { STAGE_SPOT, setAt } from '../src/app/shimmer/open/continent/concerts'
import { SORBZ_PRICE, CRADLE_PRICE, CRADLE_SET, CRADLE_CHANGE, sorbzItem } from '../src/app/shimmer/open/shared/sorbz'
import { aimAt } from './lib/aim.mts'
const flag = (n: string, d: string) => { const i = process.argv.indexOf(n); return i > 0 ? process.argv[i + 1] : d }
const url = flag('--url', 'https://ather.games'), out = flag('--out', '/tmp/m333-sorbz')
mkdirSync(out, { recursive: true })
const sleep = (ms: number) => new Promise(r => setTimeout(r, ms))
const HOUR = 9, act = setAt(HOUR).artist, ALBUM = 'wind-me-down', ITEM = sorbzItem(ALBUM), PURSE = 5000
const res: Record<string, unknown> = { url, act: act.id }
const br = await puppeteer.launch({ protocolTimeout: 300000, executablePath: process.env.CHROME ?? '/usr/bin/chromium-browser', args: ['--no-sandbox', '--disable-dev-shm-usage', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--mute-audio', '--autoplay-policy=no-user-gesture-required'] })
const p = await (await br.createBrowserContext()).newPage(); await p.setViewport({ width: 1280, height: 800 })
const errs: string[] = []; p.on('pageerror', e => errs.push(String(e).slice(0, 200)))
await p.evaluateOnNewDocument('window.__name = (f) => f')
await p.evaluateOnNewDocument((purse: number) => {
  if (sessionStorage.getItem('m333')) return; sessionStorage.setItem('m333', '1')
  localStorage.setItem('ather:shimmer:birthRune', 'star')
  localStorage.setItem('ather:trade:trial-ledger', JSON.stringify({ marks: purse, scale: 2, deeds: 0, active: null, owned: { core: 0, trim: 0, rune: 0 } }))
  const slots: unknown[] = Array(32).fill(null); slots[0] = { id: 'repeater', n: 1 }
  localStorage.setItem('open.inv.v1', JSON.stringify({ v: 1, slots, gifts: ['bait1'] }))
  for (const k of ['open.works.v1']) localStorage.removeItem(k)
}, PURSE)
const poll = async (fn: () => Promise<boolean>, ms = 60000) => { const t = Date.now(); while (Date.now() - t < ms) { if (await fn()) return true; await sleep(500) } return false }
const read = (k: string) => p.evaluate(key => JSON.parse(localStorage.getItem(key) ?? 'null'), k)
const bag = async () => { const r: Record<string, number> = {}; for (const s of ((await read('open.inv.v1'))?.slots ?? []) as ({ id: string; n: number } | null)[]) if (s) r[s.id] = (r[s.id] ?? 0) + s.n; return r }
const shot = async (n: string) => { try { await p.screenshot({ path: `${out}/${n}.png` }) } catch { /* slow frame */ } }
const click = (sel: string) => p.evaluate(s => { const e = document.querySelector<HTMLElement>(s); e?.click(); return !!e }, sel)
const C = (f: string) => p.evaluate((k: string) => { const c = (window as any).__concert; return c ? c[k]() : null }, f) as Promise<any>
const S = () => p.evaluate(() => (window as any).__sorbz?.state() ?? null) as Promise<{ album: string | null; ear: number; set: string | null } | null>
const M = () => p.evaluate(() => (window as any).__music?.state() ?? null) as Promise<{ tracks: { slot: string; dying: boolean; paused: boolean }[] } | null>
let pass = false
try {
  // ── 1. the venue: E at the act, Buy a Sorbz, the stall ──
  await p.goto(`${url}/shimmer/open/continent?hour=${HOUR}`, { waitUntil: 'load', timeout: 240000 })
  await p.waitForFunction(() => !!(window as any).__drive?.state, { timeout: 240000, polling: 1000 }); await sleep(3000)
  await p.mouse.click(640, 400).catch(() => {}); await sleep(500)
  await p.evaluate((x, z) => (window as any).__drive.tp(x + 30, z + 40, 0, 0), STAGE_SPOT.x, STAGE_SPOT.z); await sleep(5000)
  await p.evaluate((x, z) => (window as any).__drive.footTp(x, z, 0, -0.02), STAGE_SPOT.x, STAGE_SPOT.z + 10); await sleep(1500)
  res.near = await poll(async () => (await C('near')) === true, 30000)
  await p.evaluate((x, z) => (window as any).__drive.footTp(x, z, 0, 0.12), STAGE_SPOT.x, STAGE_SPOT.z + 3.4); await sleep(2000)
  res.reach = await poll(async () => (await C('reach')) === act.id, 20000)
  await p.keyboard.press('KeyE')
  res.buyOption = await poll(() => p.evaluate(() => [...document.querySelectorAll('button')].some(e => (e.textContent ?? '').includes('Buy a Sorbz'))), 15000)
  await p.evaluate(() => [...document.querySelectorAll('button')].find(e => (e.textContent ?? '').includes('Buy a Sorbz'))?.click())
  res.stall = await poll(async () => !!(await p.$('[data-panel="shop-panel"] [data-shop="sorbz"], [data-shop="sorbz"]')), 15000)
  res.stock = await p.evaluate(() => [...document.querySelectorAll('[data-sorbz-item],[data-decor-item]')].map(e => e.getAttribute('data-sorbz-item') ?? e.getAttribute('data-decor-item')))
  await shot('m333-1-stall')
  // the grid's tile picks it, the card's Buy 1 buys it (shared/shop-grid.tsx)
  res.boughtSorbz = (await click(`[data-sorbz-item="${ALBUM}"]`)) && (await sleep(500), await click(`[data-buy="${ITEM}"] button`)); await sleep(800)
  res.boughtCradle = (await click('[data-decor-item="sorbz_cradle"]')) && (await sleep(500), await click('[data-buy="sorbz_cradle"] button')); await sleep(800)
  const b1 = await bag(), l1 = await read('ather:trade:trial-ledger')
  res.afterStall = { marks: l1?.marks, sorbz: b1[ITEM] ?? 0, cradle: b1.sorbz_cradle ?? 0 }
  res.bought = b1[ITEM] === 1 && b1.sorbz_cradle === 1 && l1?.marks === PURSE - SORBZ_PRICE - CRADLE_PRICE
  await shot('m333-2-bought')

  // ── 2. home: set the Cradle on the plot ──
  await p.goto(`${url}/shimmer/open/ather?spine=0&hour=14`, { waitUntil: 'load', timeout: 180000 })
  await p.waitForFunction(() => !!(window as any).__ather?.state && !!(window as any).__sorbz, { timeout: 180000 }); await sleep(2500)
  await p.mouse.click(640, 400).catch(() => {}); await sleep(500)
  const tp = async (x: number, z: number, yaw: number) => { await p.evaluate((a, b, c) => (window as any).__ather.tp(a, b, c), x, z, yaw); await sleep(1800) }
  await tp(-130, 102.5, 0)
  const slot = (((await read('open.inv.v1'))?.slots ?? []) as ({ id: string } | null)[]).findIndex(v => v?.id === 'sorbz_cradle')
  res.cradleSlot = slot
  await p.keyboard.press(`Digit${slot + 1}` as any); await sleep(900)
  res.placing = slot >= 0 && slot < 8 && await p.evaluate(() => !!document.querySelector('[data-placing]'))
  await p.keyboard.press('e'); await sleep(1200)
  const pc = ((await read('open.works.v1'))?.pieces ?? []).find((x: { item: string }) => x.item === 'sorbz_cradle') as { id: string; x: number; z: number } | undefined
  res.placed = !!pc && (await bag()).sorbz_cradle === undefined
  if (!pc) throw new Error('the Cradle was not set on the plot')
  // ── 3. E at the Cradle: the signed prompt, set the Sorbz ──
  await p.keyboard.press('Digit1'); await sleep(400)   // the hand back to the gun slot: E means use, not place
  await tp(pc.x, pc.z + 1.8, 0); await aimAt(p, pc.x, pc.z, 0.6)
  res.prompt = await poll(() => p.evaluate((w: string) => document.body.innerText.includes(w), CRADLE_SET), 8000)
  await p.keyboard.press('e')
  res.cradlePanel = await poll(async () => !!(await p.$('[data-panel="cradle"]')), 10000)
  await shot('m333-3-cradle')
  res.set = await click(`[data-cradle-pick="${ALBUM}"] button`); await sleep(1200)
  const pc2 = ((await read('open.works.v1'))?.pieces ?? []).find((x: { id: string }) => x.id === pc.id) as { sorbz?: string }
  res.inCradle = pc2?.sorbz === ITEM && !(await bag())[ITEM]
  // the bus: feed the album's slot a real file (no take is downloaded yet), then read the plot's player inside and outside
  await p.evaluate((a: string) => { const m = (window as any).__music; for (const v of ['day', 'night']) m.override(`music-sorbz-${a}-${v}`, '/open/music/garden-day-1.ogg') }, ALBUM)
  await tp(pc.x + 3, pc.z + 3, 0); await sleep(2500); await p.evaluate(() => (window as any).__music.tick()); await sleep(2500)
  const sIn = await S(), mIn = await M()
  res.inside = { sorbz: sIn, tracks: mIn?.tracks }
  res.playsInside = sIn?.album === ALBUM && sIn.ear === 1 && !!mIn?.tracks.some(t => t.slot.startsWith(`music-sorbz-${ALBUM}-`) && !t.dying)
  res.promptChange = await (async () => { await aimAt(p, pc.x, pc.z, 0.6); return poll(() => p.evaluate((w: string) => document.body.innerText.includes(w), CRADLE_CHANGE), 6000) })()
  await shot('m333-4-playing')
  // ── 4. 30 m past the plot's edge (the starting 3x3 is x -150..-90): the album stops, the garden track again ──
  await tp(-60, 125, 0); await sleep(2500); await p.evaluate(() => (window as any).__music.tick()); await sleep(3000)
  const sOut = await S(), mOut = await M()
  res.outside = { sorbz: sOut, tracks: mOut?.tracks }
  res.stopsOutside = sOut?.album === null && sOut.set === ITEM && sOut.ear === 0 && !(mOut?.tracks ?? []).some(t => t.slot.startsWith('music-sorbz-') && !t.dying)
  // and back in: it plays again
  await tp(pc.x + 3, pc.z + 3, 0); await sleep(2500); await p.evaluate(() => (window as any).__music.tick()); await sleep(2500)
  const sBack = await S(), mBack = await M()
  res.playsAgain = sBack?.album === ALBUM && !!mBack?.tracks.some(t => t.slot.startsWith(`music-sorbz-${ALBUM}-`) && !t.dying)
  pass = res.near === true && res.reach === true && res.buyOption === true && res.stall === true && res.bought === true && res.placed === true && res.prompt === true
    && res.cradlePanel === true && res.inCradle === true && res.playsInside === true && res.stopsOutside === true && res.playsAgain === true && errs.length === 0
} catch (e) { res.error = String(e).slice(0, 300) }
res.pageErrors = errs
console.log(JSON.stringify(res)); console.log(pass ? 'PASS' : 'FAIL'); await br.close(); process.exit(pass ? 0 : 1)
