// ── BETA M493 s4: BOTS ON THE CLIMB (?crucible=1&squads=4, owner): 4 squads of 4, bots fill round the keeper ───────────────────
// PROD, OWNER (OWNER_KEY: env / .env; the EliteDesk has it in owner.env). One throwaway keeper, no account; saves stubbed (m360).
// PASS =
//   s1 ?crucible=1&squads=4&pad=0 as the owner: __crucibleSquads up: 16 bodies (15 bots + the keeper), 4 squads of 4 in 4 chambers,
//      the 15 bots in ONE instanced mesh, every body set down within 2 m of its own chamber's middle pad (door 2), the keeper's squad
//      in the keeper's chamber
//   s2 THEY MOVE: within 40 game s every bot has walked > 5 m (its odometer)
//   s3 THEY CLIMB: within 400 game s at least one bot has climbed an airlock stair (level >= 1, y on the Dawn's floor)
//   s4 PERF, same page, same pose (pad 0), the bots drawn vs hidden: calls / tris / fps (vs the s2b baseline 53.4 fps, 95 calls)
//   s5 no flag: ?crucible=1 alone = no bots; the bare URL = no Crucible, no bots
//   s6 0 page errors
//   npx tsx scripts/m493-squads-check.mts [--url https://ather.games] [--out docs/looks/m493-s4-<date>] [--pad 0] [--gl d3d12]
import puppeteer, { type Page, type BrowserContext } from 'puppeteer-core'
import { mkdirSync, existsSync, readFileSync } from 'node:fs'
import { installGameClock, waitFor, waitGameSeconds } from './lib/game-time.mts'
const flag = (n: string, d: string) => { const i = process.argv.indexOf(n); return i > 0 ? process.argv[i + 1] : d }
const url = flag('--url', 'https://ather.games'), out = flag('--out', `docs/looks/m493-s4-${new Date().toISOString().slice(0, 10)}`)
const PAD = Number(flag('--pad', '0')), GL = flag('--gl', 'swiftshader')
const glArgs = GL === 'd3d12' ? ['--use-gl=angle', '--use-angle=gl-egl', '--ignore-gpu-blocklist', '--enable-gpu-rasterization'] : ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader']
const glEnv = GL === 'd3d12' ? { ...process.env, GALLIUM_DRIVER: 'd3d12', LD_LIBRARY_PATH: ['/usr/lib/wsl/lib', process.env.LD_LIBRARY_PATH].filter(Boolean).join(':') } : process.env
const KEY = process.env.OWNER_KEY || (existsSync('.env') ? /OWNER_KEY=(.+)/.exec(readFileSync('.env', 'utf8'))?.[1]?.trim() : undefined)
if (!KEY) { console.log('no OWNER_KEY (env or .env)'); process.exit(2) }
mkdirSync(out, { recursive: true })
const sleep = (ms: number) => new Promise(r => setTimeout(r, ms))
let fails = 0
const ok = (c: unknown, m: string) => { console.log(`${c ? '✓' : '✗'} ${m}`); if (!c) fails++ }
const errs: string[] = []
const br = await puppeteer.launch({ env: glEnv as Record<string, string>, protocolTimeout: 900000, executablePath: process.env.CHROME ?? '/usr/bin/chromium-browser', args: ['--no-sandbox', '--disable-dev-shm-usage', '--mute-audio', ...glArgs, '--disable-background-timer-throttling', '--disable-backgrounding-occluded-windows', '--disable-renderer-backgrounding'] })
const base = { 'open.tutorial.v1': { v: 1, live: false, greg: { welcome: true, moglins: true, spirits: true, wilds: true }, heard: ['otto', 'tess', 'bonn', 'fennel'], gifts: ['grimoire', 'spike', 'pruner', 'seeds', 'bait', 'rinquest'], owned: true } }
async function ctx(owner: boolean): Promise<BrowserContext> {
  const c = await br.createBrowserContext()
  if (owner) { const op = await c.newPage(); await op.goto(`${url}/owner?key=${encodeURIComponent(KEY!)}`, { waitUntil: 'domcontentloaded', timeout: 120000 }); await op.close() }
  return c
}
async function open(c: BrowserContext, tag: string): Promise<Page> {
  const p = await c.newPage()
  await p.setViewport({ width: 1280, height: 800, deviceScaleFactor: 0.5 })
  p.on('pageerror', e => errs.push(`${tag}: ${String(e).slice(0, 180)}`))
  await p.evaluateOnNewDocument('window.__name = (f) => f')
  await p.evaluateOnNewDocument((s: string) => {
    if (location.protocol !== 'https:') return
    { const f = window.fetch.bind(window); window.fetch = (u, i) => ((i?.method ?? 'GET').toUpperCase() !== 'GET' && /save|garden|owner/.test(String(u))) ? Promise.resolve(new Response('{}', { status: 200 })) : f(u, i) }
    if (sessionStorage.getItem('m493')) return; sessionStorage.setItem('m493', '1')
    localStorage.setItem('ather:shimmer:birthRune', 'star')
    for (const [k, v] of Object.entries(JSON.parse(s))) localStorage.setItem(k, typeof v === 'string' ? v : JSON.stringify(v))
  }, JSON.stringify(base))
  const cdp = await p.createCDPSession(); await cdp.send('Emulation.setFocusEmulationEnabled', { enabled: true }).catch(() => {}); await cdp.send('Page.setWebLifecycleState', { state: 'active' }).catch(() => {})
  return p
}
const load = async (p: Page, q: string) => {
  await p.goto(`${url}/shimmer/open/ather?spine=0&hour=13${q}`, { waitUntil: 'load', timeout: 240000 })
  await p.waitForFunction(() => !!(window as any).__ather?.zone && !!(window as any).__ather?.wmNodes, { timeout: 240000, polling: 1000 })
}
const hideCard = (p: Page) => p.evaluate(() => { const hits = [...document.querySelectorAll('div')].filter(d => (d.textContent ?? '').includes('Click to play')); for (const d of hits.filter(d => !hits.some(o => o !== d && d.contains(o)))) (d as HTMLElement).style.visibility = 'hidden' }).catch(() => {})
const tough = (p: Page) => p.evaluate(() => { const k = (window as any).__ather.combat?.()?.keeper; if (k) { k.maxHp = 1e6; k.hp = 1e6 } }).catch(() => {})
const perf = (p: Page, ms = 4000) => p.evaluate((ms: number) => new Promise<{ fps: number; calls: number; tris: number; vis: string }>(res => {
  const w = window as any, C: number[] = [], T: number[] = [], t0 = performance.now(); let n = 0
  const med = (a: number[]) => { const b = [...a].sort((x, y) => x - y); return b.length ? b[b.length >> 1] : -1 }
  const f = () => { n++; const r = (w.__crucibleSquads ?? w.__crucible).info(); C.push(r.calls); T.push(r.tris); if (performance.now() - t0 < ms) requestAnimationFrame(f); else res({ fps: n * 1000 / (performance.now() - t0), calls: med(C), tris: med(T), vis: document.visibilityState }) }
  requestAnimationFrame(f)
}), ms)


type Body = { id: string; bot: boolean; squad: number; chamber: number; sx: number; sz: number; walked: number; x: number; y: number; z: number; level: number; mode: string; climbed: number }
type Sum = { t: number; bodies: number; bots: number; humans: number; climbed: number; maxLevel: number; hunted: number; bodiesAt: Body[] }
const sum = (p: Page) => p.evaluate(() => (window as any).__crucibleSquads?.summary() ?? null) as Promise<Sum | null>

// ── s1 ──
const OW = await ctx(true)
const p = await open(OW, 'owner')
const clk = await installGameClock(p)
await load(p, `&crucible=1&squads=4&pad=${PAD}`)
const up = await waitFor(clk, () => p.evaluate(() => !!(window as any).__crucibleSquads && (window as any).__ather.zone() === 'wilds'), { gameS: 60, minRealS: 60, capRealS: 400 })
ok(up.ok, `s1. ?crucible=1&squads=4 as the owner: the squads are up (${up.gameS.toFixed(0)} game s)`)
if (!up.ok) { console.log('errors:', errs); await br.close(); process.exit(1) }
await tough(p); await hideCard(p)
const C = await p.evaluate(() => { const c = (window as any).__crucible; return { y: c.y, pads: c.pads, floors: c.floors } }) as { y: number; pads: { id: number; chamber: number; door: number; x: number; z: number; yaw: number }[]; floors: { y: number }[] }
const S0 = (await sum(p))!
const drawn = await p.evaluate(() => (window as any).__crucibleSquads.drawn())
ok(S0.bodies === 16 && S0.bots === 15 && S0.humans === 1, `s1. 16 bodies: ${S0.bots} bots + ${S0.humans} keeper`)
ok(drawn === 15, `s1. the 15 bots in ONE instanced mesh (${drawn})`)
const bySquad = [0, 1, 2, 3].map(k => S0.bodiesAt.filter(b => b.squad === k))
ok(bySquad.every(s => s.length === 4) && new Set(S0.bodiesAt.map(b => b.chamber)).size === 4 && bySquad.every(s => new Set(s.map(b => b.chamber)).size === 1), `s1. 4 squads of 4, each in its own chamber (${bySquad.map(s => s[0]?.chamber).join('/')})`)
const offPad = S0.bodiesAt.filter(b => { const pad = C.pads.find(d => d.chamber === b.chamber && d.door === 2)!; return Math.hypot(b.sx - pad.x, b.sz - pad.z) > 2 })
ok(offPad.length === 0, `s1. every body set down within 2 m of its chamber's middle pad (${offPad.length} off)`)
ok(S0.bodiesAt.find(b => !b.bot)?.chamber === C.pads[PAD].chamber, `s1. the keeper's squad is in the keeper's chamber (${C.pads[PAD].chamber})`)
await sleep(1500); await hideCard(p); await p.screenshot({ path: `${out}/a-squad-on-the-pad.png` })

// ── s4 perf (pad 0, early, bots near) ──
{
  await p.evaluate((x: number, z: number, yw: number, y: number) => { const a = (window as any).__ather; a.tp(x, z, yw, y); a.look(yw, -0.12) }, C.pads[PAD].x, C.pads[PAD].z, C.pads[PAD].yaw, C.y + 0.1)
  await sleep(2500)
  const on: Awaited<ReturnType<typeof perf>>[] = [], off: Awaited<ReturnType<typeof perf>>[] = []
  for (let k = 0; k < 3; k++) for (const v of [true, false]) { await p.evaluate((v: boolean) => (window as any).__crucibleSquads.show(v), v); await sleep(800); (v ? on : off).push(await perf(p)) }
  await p.evaluate(() => (window as any).__crucibleSquads.show(true))
  const md = (a: number[]) => { const b = [...a].sort((x, y) => x - y); return b[b.length >> 1] }
  const A = { fps: md(on.map(r => r.fps)), calls: md(on.map(r => r.calls)), tris: md(on.map(r => r.tris)) }, B = { fps: md(off.map(r => r.fps)), calls: md(off.map(r => r.calls)), tris: md(off.map(r => r.tris)) }
  console.log(`  READING s4 [${GL}] pad ${PAD}: BOTS DRAWN ${A.fps.toFixed(1)} fps, ${A.calls} calls, ${A.tris} tris | HIDDEN ${B.fps.toFixed(1)} fps, ${B.calls} calls, ${B.tris} tris (visibility ${on[0].vis}) | s2b baseline 53.4 fps, 95 calls`)
  ok(on[0].vis === 'visible' && A.calls > 0, 's4. perf reported')
  ok(A.calls - B.calls <= 2, `s4. the bots cost ${A.calls - B.calls} draw calls (<= 2: one instanced mesh) and ${A.tris - B.tris} triangles`)
}

// ── s2 they move ──
{
  const r = await waitFor(clk, async () => { const s = await sum(p); return !!s && s.bodiesAt.every(b => !b.bot || b.walked > 5) }, { gameS: 40, capRealS: 600 })
  const s = (await sum(p))!
  const still = s.bodiesAt.filter(b => b.bot && b.walked <= 5)
  const far = s.bodiesAt.filter(b => b.bot).map(b => Math.hypot(b.x - b.sx, b.z - b.sz)).sort((a, b) => b - a)
  ok(r.ok, `s2. every bot walked > 5 m in ${r.gameS.toFixed(0)} game s (${still.length} still: ${still.map(b => b.id).join(',')}; farthest from its pad now ${far[0]?.toFixed(1)} m, nearest ${far[far.length - 1]?.toFixed(1)} m)`)
  await hideCard(p); await p.screenshot({ path: `${out}/b-squads-moving.png` })
}

// ── s3 they climb ──
{
  const r = await waitFor(clk, async () => { const s = await sum(p); return !!s && s.climbed > 0 }, { gameS: 400, capRealS: 2400 })
  const s = (await sum(p))!
  const up1 = s.bodiesAt.filter(b => b.bot && b.level >= 1)
  const onDawn = up1.find(b => b.mode === 'roam' && Math.abs(b.y - C.floors[b.level].y) < 0.1) ?? up1[0]
  ok(r.ok && up1.length > 0, `s3. a bot climbed an airlock stair in ${r.gameS.toFixed(0)} game s (${s.climbed} climbed, max level ${s.maxLevel}, hunted legs ${s.hunted})`)
  if (onDawn) {
    ok(Math.abs(onDawn.y - C.floors[onDawn.level].y) < 2, `s3. ${onDawn.id} stands at y ${onDawn.y.toFixed(2)} on level ${onDawn.level} (floor ${C.floors[onDawn.level].y.toFixed(2)}, +${(C.floors[onDawn.level].y - C.y).toFixed(0)} m)`)
    await p.evaluate((x: number, z: number, y: number) => { const a = (window as any).__ather; a.tp(x - 14, z - 14, Math.atan2(14, 14), y); a.pin(true); a.look(Math.atan2(14, 14), -0.25) }, onDawn.x, onDawn.z, onDawn.y + 6)
    await sleep(3000); await hideCard(p); await p.screenshot({ path: `${out}/c-a-bot-up-a-floor.png` })
    await p.evaluate(() => (window as any).__ather.pin(false))
  }
}
await p.close()

// ── s5 no flag ──
{
  const c = await ctx(true), g = await open(c, 'owner-noflag'), gc = await installGameClock(g)
  await load(g, `&crucible=1&pad=${PAD}`)
  const r = await waitFor(gc, () => g.evaluate(() => !!(window as any).__crucible), { gameS: 60, minRealS: 60, capRealS: 400 })
  await waitGameSeconds(gc, 5)
  const bots = await g.evaluate(() => !!(window as any).__crucibleSquads)
  ok(r.ok && !bots, `s5. ?crucible=1 without &squads: the City (${r.ok ? 'up' : 'NONE'}), no bots (${bots ? 'BOTS' : 'none'})`)
  await load(g, '')
  await waitGameSeconds(gc, 15)
  const bare = await g.evaluate(() => ({ c: !!(window as any).__crucible, b: !!(window as any).__crucibleSquads }))
  ok(!bare.c && !bare.b, `s5. the bare URL: no Crucible (${bare.c}), no bots (${bare.b})`)
  await g.close()
}
ok(errs.length === 0, `s6. no page errors${errs.length ? ': ' + errs.slice(0, 4).join(' | ') : ''}`)
await br.close()
console.log(fails ? `FAIL (${fails})` : 'PASS')
process.exit(fails ? 1 : 0)
