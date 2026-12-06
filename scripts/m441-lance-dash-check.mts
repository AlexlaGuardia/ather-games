// ── BETA M441 (Alex 12-05, Move Bench): PRESSURE LANCE IS A DASH + Static Burst in the in-game set, Forked Bolt on the shelf ──
// GAME leg (default; the Wilds never render in the box browser: tools/edesk-check.sh scripts/m441-lance-dash-check.mts):
//   A = an anonymous Hydro-born keeper (no creation pick: the blank bracelet casts her own word, Pressure Lance)
//   1. A is live in the Wilds and her Q plate names Pressure Lance
//   2. OPEN: facing a clear run (scanned with the walker's own bodyFree, window.__lanceProbe), Q dashes her ~its distance along the aim
//   3. WALL: C (a Star-born party mate, ?solidtest=1) lays a SOLID Firewall line (M435) 7 m west; it reaches A's walker; A dashes at it
//      and stops SHORT of it (never through), the dash reports blocked. (The Greg waymark field has no wall within a dash.)
//   B = an anonymous Lightning-born keeper who picked Static Burst at creation (ather:shimmer:birthMove)
//   4. B's Q plate names Static Burst and Q casts it (the plate's cooldown runs)
//   5. 0 page errors (both)
// BENCH leg (--bench; OWNER, this box): Static Burst files In game, Forked Bolt On the shelf; Pressure Lance shows Distance + Speed.
// Before M441: 2, 3, 4 and the bench leg fail.
//   npx tsx scripts/m441-lance-dash-check.mts [--url https://ather.games] [--shots dir]
//   OWNER_KEY=... npx tsx scripts/m441-lance-dash-check.mts --bench
import puppeteer, { type Page } from 'puppeteer-core'
import { mkdirSync } from 'fs'
import { dismissStartCard } from './lib/start-card.mts'
const flag = (n: string, d: string) => { const i = process.argv.indexOf(n); return i > 0 ? process.argv[i + 1] : d }
const url = flag('--url', 'https://ather.games').replace(/\/$/, ''), BENCH = process.argv.includes('--bench')
const shots = flag('--shots', 'docs/looks/m441-2026-12-05'), KEY = process.env.OWNER_KEY
mkdirSync(shots, { recursive: true })
const sleep = (ms: number) => new Promise(r => setTimeout(r, ms)); let fails = 0
const ok = (c: unknown, m: string) => { console.log(`${c ? 'PASS' : 'FAIL'} ${m}`); if (!c) fails++ }
const errs: string[] = []
const launch = () => puppeteer.launch({ protocolTimeout: 600000, executablePath: process.env.CHROME ?? '/usr/bin/chromium-browser',
  args: ['--no-sandbox', '--disable-dev-shm-usage', '--mute-audio', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] })
const poll = async (f: () => Promise<boolean>, ms = 60000, every = 300) => { for (const t0 = Date.now(); Date.now() - t0 < ms; await sleep(every)) { if (await f().catch(() => false)) return true } return false }

type Pose = { x: number; z: number; yaw: number; y: number }
type DashH = { from: { x: number; z: number }; dist: number; speed: number; went: number; blocked: boolean; done: boolean }
const pose = (p: Page) => p.evaluate(() => (window as any).__lanceProbe?.pose?.() ?? null) as Promise<Pose | null>
const dashH = (p: Page) => p.evaluate(() => (window as any).__lanceDash ?? null) as Promise<DashH | null>
const plate = (p: Page) => p.evaluate(() => document.querySelector('[data-hud="casts"]')?.textContent ?? '')
const msgs = (p: Page) => p.evaluate(() => ((document.querySelector('[data-hud="messages"]') as HTMLElement | null)?.innerText ?? '').replace(/\s+/g, ' ').slice(0, 200))
/** Q, the way the page hears it (a real key press, then the window event if nothing came of it) */
/** Q, retried (a first press can land before the page takes keys): up to 3 presses until `cast()` shows the cast happened */
const pressQ = async (p: Page, cast: () => Promise<boolean>) => {
  for (let k = 0; k < 3; k++) {
    await p.keyboard.press('KeyQ')
    if (await poll(cast, 2500, 100)) return true
    console.log(`   Q #${k + 1} took no cast: messages "${await msgs(p)}" · lock ${await p.evaluate(() => !!document.pointerLockElement)}`)
    await p.mouse.click(640, 400); await sleep(400)
  }
  return false
}
/** along yaw from the keeper: how far the body runs free (a half-step rise counts as free, like the dash), up to `max` m */
const freeRun = (p: Page, yaw: number, max: number) => p.evaluate((yaw: number, max: number) => {
  const P = (window as any).__lanceProbe, q = P.pose(), dx = -Math.sin(yaw), dz = -Math.cos(yaw)
  let y = q.y
  for (let d = 0.2; d <= max + 1e-9; d += 0.2) {
    const x = q.x + dx * d, z = q.z + dz * d
    if (P.free(x, z, y)) continue
    if (P.free(x, z, y + 0.55)) { y += 0.5; continue }
    return d - 0.2
  }
  return max
}, yaw, max) as Promise<number>

async function toWilds(p: Page, tag: string, q = '') {
  await p.goto(`${url}/shimmer/open/ather?spine=0&hour=13&waymark=greg${q}`, { waitUntil: 'load', timeout: 240000 })
  await dismissStartCard(p).catch(() => {})
  ok(await poll(async () => !!(await p.evaluate(() => (window as any).__fight && (window as any).__lanceProbe && (window as any).__ather?.look)) && !!(await pose(p)), 240000), `0. ${tag}: live in the Wilds`)
  await sleep(2500); await p.mouse.click(640, 400); await sleep(600)
}
async function newPage(br: Awaited<ReturnType<typeof launch>>, tag: string, store: Record<string, string>) {
  const p = await (await br.createBrowserContext()).newPage(); await p.setViewport({ width: 1280, height: 800, deviceScaleFactor: 1 })
  p.on('pageerror', e => errs.push(`${tag}: ${String(e).slice(0, 200)}`))
  await p.evaluateOnNewDocument('window.__name = (f) => f')
  await p.evaluateOnNewDocument((s: Record<string, string>) => { for (const [k, v] of Object.entries(s)) localStorage.setItem(k, v) }, store)
  return p
}

async function game() {
  const brs = [await launch(), await launch()], CODE = 'LD' + Math.random().toString(36).slice(2, 8).toUpperCase()
  const slabs = (p: Page) => p.evaluate(() => (window as any).__solidWalls?.() ?? []) as Promise<{ cx: number; cz: number; ang: number; w: number; t: number; h: number }[]>
  try {
    // A = Hydro-born (Pressure Lance); C = a Star-born party mate holding Firewall, ?solidtest=1: her Firewall stands as a SOLID line
    // (M435, 6 x 0.8 m, 2.5 m tall, 8 s), relayed to A, whose walker (and so the dash) is blocked by it
    const a = await newPage(brs[0], 'A', { 'ather:shimmer:birthRune': 'hydro', 'ather:mp:party': CODE })
    const c = await newPage(brs[1], 'C', { 'ather:shimmer:birthRune': 'star', 'ather:shimmer:birthMove': JSON.stringify({ birth: 'star', tactical: 'firewall' }), 'ather:mp:party': CODE })
    await toWilds(a, 'A')
    await toWilds(c, 'C', '&solidtest=1')
    ok(await poll(async () => (await plate(a)).includes('Pressure Lance'), 30000), `1. A: the Q plate names Pressure Lance (${(await plate(a)).replace(/\s+/g, ' ').slice(0, 80)})`)
    // 3. WALL first (both stand at the waymark): C faces west and lays the wall 7 m off; A dashes at it
    await c.evaluate(() => (window as any).__ather.look(Math.PI / 2, -0.3)); await sleep(600)
    ok(await pressQ(c, async () => (await slabs(c)).length > 0), '3. C: the solid wall stands (her Firewall, ?solidtest)')
    ok(await poll(async () => (await slabs(a)).length > 0, 8000, 150), '3. A: the wall reached her walker')
    const W = (await slabs(a))[0], q0 = await pose(a)
    if (W && q0) {
      const yaw = Math.atan2(-(W.cx - q0.x), -(W.cz - q0.z)), run = await freeRun(a, yaw, 9)
      console.log(`   wall ${JSON.stringify(W)} · A at ${q0.x.toFixed(1)},${q0.z.toFixed(1)} · heading ${yaw.toFixed(2)}: ${run.toFixed(1)} m free before it`)
      await a.evaluate((y: number) => (window as any).__ather.look(y, -0.15), yaw); await sleep(300)
      await a.screenshot({ path: `${shots}/a-wall-before.jpg`, type: 'jpeg', quality: 82 })
      const p0 = await pose(a)
      ok(await pressQ(a, async () => { const h = await dashH(a); return !!h && Math.hypot(h.from.x - p0!.x, h.from.z - p0!.z) < 0.5 }), '3. A: Q started the dash')
      ok(await poll(async () => !!(await dashH(a))?.done, 8000, 100), '3. A: the dash ended')
      const h2 = await dashH(a); await sleep(300); const q1 = await pose(a)
      const along = p0 && q1 ? (q1.x - p0.x) * -Math.sin(yaw) + (q1.z - p0.z) * -Math.cos(yaw) : -1
      console.log(`   wall dash ${JSON.stringify(h2)} · along the aim ${along.toFixed(2)} m (free run ${run.toFixed(1)} m)`)
      ok(run < 8 && !!h2 && h2.blocked && h2.went < h2.dist, `3. WALL: the dash was stopped (blocked ${h2?.blocked}, went ${h2?.went} of ${h2?.dist} m)`)
      ok(!!h2 && Math.abs(h2.went - run) <= 0.6 && along <= run + 0.3, `3. WALL: stopped SHORT of it (${along.toFixed(2)} m along, the wall face at ${run.toFixed(1)} m), never through`)
      await a.screenshot({ path: `${shots}/b-wall-stopped.jpg`, type: 'jpeg', quality: 82 })
    }
    // 2. OPEN: the clearest heading, after the wall is gone and the cooldown is up
    await poll(async () => (await slabs(a)).length === 0, 15000, 300); await sleep(1500)
    let best = { yaw: 0, run: -1 }
    for (let i = 0; i < 12; i++) { const yaw = (i / 12) * Math.PI * 2, run = await freeRun(a, yaw, 14); if (run > best.run) best = { yaw, run } }
    console.log(`   clearest heading yaw ${best.yaw.toFixed(2)}: ${best.run.toFixed(1)} m free`)
    await a.evaluate((y: number) => (window as any).__ather.look(y, -0.15), best.yaw); await sleep(600)
    const p0 = await pose(a)
    ok(await pressQ(a, async () => { const h = await dashH(a); return !!h && Math.hypot(h.from.x - p0!.x, h.from.z - p0!.z) < 0.5 }), '2. A: Q started the open dash')
    ok(await poll(async () => !!(await dashH(a))?.done, 8000, 100), '2. A: it ended')
    const h1 = await dashH(a), p1 = await pose(a)
    const along = p0 && p1 ? (p1.x - p0.x) * -Math.sin(best.yaw) + (p1.z - p0.z) * -Math.cos(best.yaw) : -1
    console.log(`   open dash ${JSON.stringify(h1)} · along the aim ${along.toFixed(2)} m`)
    ok(!!h1 && best.run >= 10 && !h1.blocked && Math.abs(h1.went - h1.dist) < 0.05, `2. OPEN: went its full distance (${h1?.went} of ${h1?.dist} m), not blocked`)
    ok(!!h1 && along > h1.dist - 0.5 && along < h1.dist + 3, `2. OPEN: the keeper is ~${h1?.dist} m further along the aim (${along.toFixed(2)} m)`)
    await a.screenshot({ path: `${shots}/c-open-dash.jpg`, type: 'jpeg', quality: 82 })
    await a.close(); await c.close()
    // ── B: Static Burst from the in-game set ──
    const b = await newPage(brs[0], 'B', { 'ather:shimmer:birthRune': 'lightning', 'ather:shimmer:birthMove': JSON.stringify({ birth: 'lightning', tactical: 'static-burst' }) })
    await toWilds(b, 'B')
    ok(await poll(async () => (await plate(b)).includes('Static Burst'), 30000), `4. B: the Q plate names Static Burst (${(await plate(b)).replace(/\s+/g, ' ').slice(0, 80)})`)
    ok(await pressQ(b, async () => (await msgs(b)).includes('Static Burst')), `4. B: Q casts it (the HUD says "${await msgs(b)}")`)
  } finally { for (const br of brs) await br.close() }
  ok(errs.length === 0, `5. page errors: ${errs.length} ${errs.join(' | ')}`)
}

async function bench() {
  if (!KEY) { console.error('no OWNER_KEY'); process.exit(2) }
  const br = await launch()
  try {
    const P = await (await br.createBrowserContext()).newPage(); await P.setViewport({ width: 1280, height: 800, deviceScaleFactor: 1 })
    P.on('pageerror', e => errs.push(String(e).slice(0, 300)))
    await P.evaluateOnNewDocument('window.__name = (f) => f')
    await P.goto(`${url}/owner?key=${encodeURIComponent(KEY)}`, { waitUntil: 'domcontentloaded', timeout: 60000 }).catch(() => {})
    await sleep(1500)
    await P.evaluateOnNewDocument(() => { const f = window.fetch.bind(window)   // read-only: never a save
      window.fetch = (u, i) => ((i?.method ?? 'GET').toUpperCase() !== 'GET') ? Promise.resolve(new Response('{}', { status: 200 })) : f(u, i)
      navigator.sendBeacon = () => true })
    await P.goto(`${url}/shimmer/dev/move-bench`, { waitUntil: 'domcontentloaded', timeout: 90000 }).catch(() => {})
    await dismissStartCard(P).catch(() => {})
    ok(await poll(async () => P.evaluate(() => document.querySelectorAll('[data-move]').length > 0), 120000), 'B1. the workbench opened')
    const where = (k: string) => P.evaluate((k: string) => document.querySelector(`[data-move="${k}"]`)?.closest('[data-shelf]')?.getAttribute('data-shelf') ?? null, k)
    ok(await where('keeper:static-burst') === 'in-game', `B2. Static Burst files In game (${await where('keeper:static-burst')})`)
    ok(await where('keeper:forked-bolt') === 'shelf', `B3. Forked Bolt files On the shelf (${await where('keeper:forked-bolt')})`)
    await P.evaluate(() => (document.querySelector('[data-move="keeper:pressure-lance"]') as HTMLElement | null)?.click()); await sleep(1500)
    const dk = await P.evaluate(() => { const s = document.querySelector('[data-dash-knobs]'); return s ? { d: (s.querySelector('[data-knob="dashDist"]') as HTMLInputElement | null)?.value, s: (s.querySelector('[data-knob="dashSpeed"]') as HTMLInputElement | null)?.value, text: (s.textContent ?? '').replace(/\s+/g, ' ') } : null })
    ok(!!dk && !!dk.d && !!dk.s && /Distance/.test(dk.text) && /Speed/.test(dk.text), `B4. Pressure Lance shows Distance + Speed (${JSON.stringify(dk)})`)
    await P.screenshot({ path: `${shots}/d-bench-lance-knobs.jpg`, type: 'jpeg', quality: 82 })
  } finally { await br.close() }
  ok(errs.length === 0, `B5. page errors: ${errs.length} ${errs.join(' | ')}`)
}

await (BENCH ? bench() : game())
console.log(fails ? `${fails} FAIL` : 'ALL PASS')
process.exit(fails ? 1 : 0)
