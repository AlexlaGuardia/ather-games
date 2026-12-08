// ── BETA M506 (world-M506s1 12-08): THE NEGLECT IS RETIRED, on prod ──────────────────────────────────────────────────────
// Alex 12-08: delete neglect.ts + the lost-zone void / beam paths (dead since 579a7882: the creep replaced the neglect).
// Owner-free, Wilds = EliteDesk only (tools/edesk-check.sh). ASSERTS:
//   A  the Wilds load (gate landing) and the spread probe no longer carries the neglect hooks (neglect / seedNeglect / neglectTick
//      / lostDepth): FAILS on a build before M506
//   B  an OLD SAVE holding neglect fields (threat / lost / calm in ather.spreadmap.v1, the zone she stands in marked lost) loads:
//      the page reads that zone as not 'lost' (the stored keys are READ only)
//   C  a short walk (25 m, held W, GAME-time stall rule) from there: she walks it (a lost zone used to be a hard edge)
//   D  0 page errors
//   npx tsx scripts/m506-neglect-gone-check.mts [--url https://ather.games]
import puppeteer from 'puppeteer-core'
import { dismissStartCard } from './lib/start-card.mts'
import { wildsAt } from './lib/wilds-tp.mts'
import { installGameClock, waitGameSeconds, walkUntilNoProgress } from './lib/game-time.mts'
const flag = (n: string, d: string) => { const i = process.argv.indexOf(n); return i > 0 ? process.argv[i + 1] : d }
const url = flag('--url', 'https://ather.games').replace(/\/$/, ''), gl = flag('--gl', 'd3d12')
const sleep = (ms: number) => new Promise(r => setTimeout(r, ms))
const fails: string[] = []; const ok = (c: boolean, m: string) => { console.log(c ? '  ok  ' : '  FAIL', m); if (!c) fails.push(m) }
const errs: string[] = []
const TUT = { v: 1, live: false, greg: { welcome: true, moglins: true, spirits: true, wilds: true }, heard: ['otto', 'tess', 'bonn', 'fennel'], gifts: ['grimoire', 'spike', 'pruner', 'seeds', 'bait', 'rinquest'] }
const GATE = { x: -434, z: -54 }, LAND = (() => { const dx = -425 - GATE.x, dz = -7 - GATE.z, l = Math.hypot(dx, dz); return { x: GATE.x + dx / l * 6, z: GATE.z + dz / l * 6 } })()
const KEY = 'ather.spreadmap.v1'
const glArgs = gl === 'd3d12' ? ['--use-gl=angle', '--use-angle=gl-egl', '--ignore-gpu-blocklist', '--enable-gpu-rasterization'] : ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader']
const glEnv = gl === 'd3d12' ? { ...process.env, GALLIUM_DRIVER: 'd3d12', LD_LIBRARY_PATH: ['/usr/lib/wsl/lib', process.env.LD_LIBRARY_PATH].filter(Boolean).join(':') } : process.env
const br = await puppeteer.launch({ env: glEnv as Record<string, string>, protocolTimeout: 600000, executablePath: process.env.CHROME ?? '/usr/bin/chromium-browser', args: ['--no-sandbox', '--disable-dev-shm-usage', '--mute-audio', ...glArgs] })
const pos = (p: import('puppeteer-core').Page) => p.evaluate(() => { const s = (window as any).__ather.state(); return { x: s.px ?? s.x, z: s.pz ?? s.z } }) as Promise<{ x: number; z: number }>
try {
  const p = await (await br.createBrowserContext()).newPage()
  p.on('pageerror', e => errs.push(String(e).slice(0, 200)))
  await p.setViewport({ width: 1280, height: 800 })
  await p.evaluateOnNewDocument('window.__name = (f) => f')
  await p.evaluateOnNewDocument((tut: unknown) => { localStorage.setItem('ather:shimmer:birthRune', 'star'); localStorage.setItem('open.tutorial.v1', JSON.stringify(tut)) }, TUT)
  const clk = await installGameClock(p)
  const load = async () => {
    await p.goto(`${url}/shimmer/open/ather?spine=0&hour=11&home=1`, { waitUntil: 'load', timeout: 240000 })
    await p.waitForFunction(() => !!(window as any).__ather?.state, { timeout: 240000 }); await sleep(3000)
    await dismissStartCard(p, 30000).catch(() => false)
    await wildsAt(p, LAND.x, LAND.z, { pin: false, log: true, settle: 15000 })
    await p.waitForFunction(() => !!(window as any).__spreadMap, { timeout: 120000 })
  }
  // ── A ──
  await load()
  const probe = await p.evaluate(() => { const sm = (window as any).__spreadMap(); return { keys: Object.keys(sm), here: sm.here as string | null, seen: sm.seen as string[] } })
  const gone = ['neglect', 'seedNeglect', 'neglectTick', 'lostDepth'].filter(k => probe.keys.includes(k))
  ok(!gone.length, `A: the Wilds loaded; the spread probe carries no neglect hook (${gone.join(',') || 'none'}; here ${probe.here})`)
  // ── B: an old save with neglect fields ──
  const zone = probe.here ?? probe.seen[0] ?? 'z0,0'
  await p.evaluate((k: string, z: string) => {
    const m = JSON.parse(localStorage.getItem(k) ?? 'null') ?? { v: 1, seen: {}, first: false, grey: {}, zones: 1 }
    localStorage.setItem(k, JSON.stringify({ ...m, threat: { id: z, by: z, at: 1, until: 2 }, lost: { [z]: { at: Date.now(), season: 1 } }, calm: 3 }))
  }, KEY, zone)
  await load()
  const st = await p.evaluate((z: string) => (window as any).__spreadMap().state(z), zone)
  ok(st !== 'lost', `B: the old save loads; ${zone} (marked lost in it) reads ${st}`)
  await waitGameSeconds(clk, 6)
  // ── C: a short walk ──
  const from = await pos(p), to = { x: -425, z: -7 }, aim = Math.min(25, Math.hypot(to.x - from.x, to.z - from.z) - 1)
  await p.evaluate((y: number) => (window as any).__ather.look?.(y, -0.1), Math.atan2(from.x - to.x, from.z - to.z))
  await p.keyboard.down('KeyW')
  let walked = 0
  try {
    const r = await walkUntilNoProgress(clk, { dist: async () => { const s = await pos(p); walked = Math.hypot(s.x - from.x, s.z - from.z); return aim - walked }, done: async () => walked >= aim, stallGameS: 10, capRealS: 300 })
    ok(r.ok, `C: she walks ${walked.toFixed(1)} / ${aim.toFixed(1)} m (${r.why}, ${r.gameS.toFixed(1)} game s)`)
  } finally { await p.keyboard.up('KeyW') }
  await waitGameSeconds(clk, 5)
  const saved = await p.evaluate((k: string) => { const m = JSON.parse(localStorage.getItem(k) ?? 'null'); return m ? Object.keys(m).filter(x => ['threat', 'lost', 'calm'].includes(x)) : null }, KEY)
  console.log('  READING the stored map keys left from the neglect:', JSON.stringify(saved), '(a READ: parseMap drops them; the store loses them on the next map save, unit-tested)')
} catch (e) { fails.push(`threw: ${String(e).slice(0, 300)}`); console.log('  FAIL threw', e) }
ok(!errs.length, `D: 0 page errors (${errs.length}${errs.length ? ': ' + errs.slice(0, 3).join(' | ') : ''})`)
await br.close()
console.log(fails.length ? `M506 FAIL ${fails.length}` : 'M506 ALL PASS')
process.exit(fails.length ? 1 : 0)
