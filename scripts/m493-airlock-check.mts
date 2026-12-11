// ── BETA M493 s12: THE AIRLOCK CLOCK (solo, owner: ?crucible=1&squads=4&pad=0) ─────────────────────────────────────────────────
// PROD, OWNER (OWNER_KEY: env / .env; the EliteDesk has it in owner.env). One throwaway keeper, saves stubbed (m360 pattern).
// PASS =
//   a1 the clock runs (canon 300 s a floor): __crucibleSquads.clock() on, the City open, the status line counts ('released in' /
//      'airlocks seal in m:ss')
//   a2 OPEN: the keeper set at the foot of pad 0's City stair walks it (real walker, W held) and arrives on the Dawn
//   a3 the clock jumped past the City's seal: 8 airlocks shut (solid + drawn), the City line 'sealed · pressure dropping', the
//      Dawn line still counting; the keeper on the City loses health to the pressure (no blow, nothing else near)
//   a4 SEALED: the same walk up the same stair stops under its airlock (never reaches the Dawn's y)
//   a5 the airlock from above holds: set on the shut hatch on the Dawn deck, the keeper stays on the Dawn
//   a6 bots: no bot standing on the City at the seal climbs off it afterwards (20 game s); the pressure is taking them
//   a7 control &clock=0: no clock, no airlock words on the status line
//   a8 0 page errors
//   s12b: the four CRU_CLOCK_UI strings are lark 12-10e SIGNED (read from the canon file, word for word): w1 'glyph fades in m:ss'
//      (glyph hold), w2 'airlocks close in m:ss' (open), w3 'airlocks closing — m:ss' (tail), w4 'shut — pressure dropping' (sealed);
//      t1 open = no hatch trim drawn, t2 shut = every shut hatch's trim drawn (frame, hazard, seams, bolts; both faces), plate lighter than the deck
//   shots -> docs/looks/m493-s12-<date>/ (OPEN them)
//   npx tsx scripts/m493-airlock-check.mts [--url https://ather.games] [--out docs/looks/m493-s12-2026-12-11] [--gl d3d12]
import puppeteer, { type Page, type BrowserContext } from 'puppeteer-core'
import { mkdirSync, existsSync, readFileSync } from 'node:fs'
import { installGameClock, waitFor, waitGameSeconds, walkUntilNoProgress } from './lib/game-time.mts'
import { dismissStartCard } from './lib/start-card.mts'
const flag = (n: string, d: string) => { const i = process.argv.indexOf(n); return i > 0 ? process.argv[i + 1] : d }
const url = flag('--url', 'https://ather.games'), out = flag('--out', `docs/looks/m493-s12b-${new Date().toISOString().slice(0, 10)}`)
const GL = flag('--gl', 'swiftshader')
const glArgs = GL === 'd3d12' ? ['--use-gl=angle', '--use-angle=gl-egl', '--ignore-gpu-blocklist', '--enable-gpu-rasterization'] : ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader']
const glEnv = GL === 'd3d12' ? { ...process.env, GALLIUM_DRIVER: 'd3d12', LD_LIBRARY_PATH: ['/usr/lib/wsl/lib', process.env.LD_LIBRARY_PATH].filter(Boolean).join(':') } : process.env
const KEY = process.env.OWNER_KEY || (existsSync('.env') ? /OWNER_KEY=(.+)/.exec(readFileSync('.env', 'utf8'))?.[1]?.trim() : undefined)
if (!KEY) { console.log('no OWNER_KEY (env or .env)'); process.exit(2) }
mkdirSync(out, { recursive: true })
const sleep = (ms: number) => new Promise(r => setTimeout(r, ms))
// s12b: the signed CRU_CLOCK_UI MAIN strings (canon is on this box; the EliteDesk run passes CANON_1210E= the path or falls back to the literal)
const CANON = process.env.CANON_1210E ?? '/root/athernyx/CANON/game/shimmer-lines-batch-2026-12-10e.md'
const SIGNED = ['glyph fades in m:ss', 'airlocks close in m:ss', 'airlocks closing — m:ss', 'shut — pressure dropping']
if (existsSync(CANON)) { const b = readFileSync(CANON, 'utf8'); SIGNED.forEach((t, i) => { const m = b.match(new RegExp('^\\| ' + (i + 1) + ' \\|(?:[^|]*\\|){3} `([^`]+)` \\|', 'm')); if (!m || m[1] !== t) { console.log(`canon row ${i + 1} drifted: "${m?.[1]}" vs "${t}"`); process.exit(2) } }); console.log('  canon 12-10e read: 4 MAIN strings match') }
const esc = (t: string) => t.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
const RX = SIGNED.map(t => new RegExp(esc(t).replace('m:ss', '\\d+:\\d\\d')))
let fails = 0
const ok = (c: unknown, m: string) => { console.log(`${c ? '✓' : '✗'} ${m}`); if (!c) fails++ }
const errs: string[] = []
const br = await puppeteer.launch({ env: glEnv as Record<string, string>, protocolTimeout: 900000, executablePath: process.env.CHROME ?? '/usr/bin/chromium-browser', args: ['--no-sandbox', '--disable-dev-shm-usage', '--mute-audio', ...glArgs, '--disable-background-timer-throttling', '--disable-backgrounding-occluded-windows', '--disable-renderer-backgrounding'] })
const base = { 'open.tutorial.v1': { v: 1, live: false, greg: { welcome: true, moglins: true, spirits: true, wilds: true }, heard: ['otto', 'tess', 'bonn', 'fennel'], gifts: ['grimoire', 'spike', 'pruner', 'seeds', 'bait', 'rinquest'], owned: true } }
async function ctx(): Promise<BrowserContext> {
  const c = await br.createBrowserContext()
  const op = await c.newPage(); await op.goto(`${url}/owner?key=${encodeURIComponent(KEY!)}`, { waitUntil: 'domcontentloaded', timeout: 120000 }); await op.close()
  return c
}
async function open(c: BrowserContext, tag: string): Promise<Page> {
  const p = await c.newPage()
  await p.setViewport({ width: 1280, height: 800, deviceScaleFactor: 1 })
  p.on('pageerror', e => errs.push(`${tag}: ${String(e).slice(0, 180)}`))
  await p.evaluateOnNewDocument('window.__name = (f) => f')
  await p.evaluateOnNewDocument((s: string) => {
    if (location.protocol !== 'https:') return
    { const f = window.fetch.bind(window); window.fetch = (u, i) => ((i?.method ?? 'GET').toUpperCase() !== 'GET' && /save|garden|owner/.test(String(u))) ? Promise.resolve(new Response('{}', { status: 200 })) : f(u, i) }
    // every 'zone' message line ever drawn, stamped with whether the Crucible was up (the observer outlives the line's ttl)
    const seen: { text: string; crucible: boolean }[] = []; (window as any).__zoneSays = seen
    const scan = () => { for (const d of document.querySelectorAll('[data-say="zone"]')) { const t = (d.textContent ?? '').trim(), cu = !!(window as any).__crucible; if (t && !seen.some(s => s.text === t && s.crucible === cu)) seen.push({ text: t, crucible: cu }) } }
    setInterval(scan, 100)
    if (sessionStorage.getItem('m493a')) return; sessionStorage.setItem('m493a', '1')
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
const hideCard = (p: Page) => dismissStartCard(p)
const tough = (p: Page) => p.evaluate(() => { const k = (window as any).__ather.combat?.()?.keeper; if (k) { k.maxHp = 1e6; k.hp = 1e6 } }).catch(() => {})
const status = (p: Page) => p.evaluate(() => document.querySelector('[data-hud="status"]')?.textContent ?? '') as Promise<string>
const hasMini = (p: Page) => p.evaluate(() => !!document.querySelector('canvas[data-map="mini"]')) as Promise<boolean>
const yawTo = (fx: number, fz: number, tx: number, tz: number) => Math.atan2(-(tx - fx), -(tz - fz))
const BIOME = /infected|cleared|meadow|wilds|thicket|marsh|grove|camp/i
const ATHER_TOAST = /wilds|burrfolk|camp|settlement|moglin|infected|cleared|fair|lingston/i
type Floor = { level: number; y: number; x0: number; x1: number; z0: number; z1: number }

type Pt = { x: number; y: number; z: number }
type Hatch = { level: number; x0: number; x1: number; y0: number; y1: number; z0: number; z1: number }
const clockOf = (p: Page) => p.evaluate(() => (window as any).__crucibleSquads?.clock?.() ?? null) as Promise<any>
const hpOf = (p: Page) => p.evaluate(() => (window as any).__ather.combat?.()?.keeper?.hp ?? null) as Promise<number | null>

const OW = await ctx()
const p = await open(OW, 'owner')
const clk = await installGameClock(p)
await load(p, '&crucible=1&squads=4&pad=0')
const shot = async (x: number, y: number, z: number, yaw: number, pitch: number, file: string) => {
  await p.evaluate((x: number, y: number, z: number, yw: number, pt: number) => { const a = (window as any).__ather; a.tp(x, z, yw, y); a.pin(true); a.look(yw, pt) }, x, y, z, yaw, pitch)
  await waitGameSeconds(clk, 2); await sleep(2500); await hideCard(p); await p.screenshot({ path: `${out}/${file}`, type: 'jpeg', quality: 82 })
  console.log(`  shot ${file}`)
  await p.evaluate(() => (window as any).__ather.pin(false))
}
const up = await waitFor(clk, () => p.evaluate(() => !!(window as any).__crucibleSquads?.clock?.()), { gameS: 60, minRealS: 60, capRealS: 400 })
ok(up.ok, `a0. the Crucible + squads + clock are up (${up.gameS.toFixed(0)} game s)`)
if (!up.ok) { console.log('errors:', errs); await br.close(); process.exit(1) }
await waitGameSeconds(clk, 4); await hideCard(p)
const C = await p.evaluate(() => { const c = (window as any).__crucible; return { y: c.y, cx: c.cx, cz: c.cz, half: c.half, pads: c.pads, floors: c.floors, stairs: c.stairs.map((s: any) => ({ level: s.level, foot: s.foot, path: s.path, top: s.top })), climb: c.climb(0) } }) as { y: number; cx: number; cz: number; half: number; pads: (Pt & { yaw: number })[]; floors: { level: number; y: number }[]; stairs: { level: number; foot: Pt; path: Pt[]; top: Pt }[]; climb: { stairs: number[] } }
let k0 = await clockOf(p)
const G = k0.tune.glyphSec, F = k0.tune.floorSec
ok(k0.on && F === 300 && k0.floors[0].phase !== 'sealed' && !k0.floors[0].shut && k0.gates.length === 0, `a1. clock on: tune ${JSON.stringify(k0.tune)}, elapsed ${k0.elapsed.toFixed(1)}, City ${k0.floors[0].phase}, gates ${k0.gates.length}`)
// stand on the City at pad 0 and read the line
await p.evaluate((x: number, z: number, yw: number, y: number) => (window as any).__ather.tp(x, z, yw, y), C.pads[0].x, C.pads[0].z, C.pads[0].yaw, C.y + 0.2)
await waitGameSeconds(clk, 3)
{ const s = await status(p); ok(/Pyramid Zero · City · /.test(s) && (RX[0].test(s) || RX[1].test(s)), `a1. status line counts: "${s.slice(0, 100)}"`) }
// w1: back into the glyph hold (skew the clock to 5 s in), read the line, then return to where it was
{ const k = await clockOf(p); const back = 5 - k.elapsed
  await p.evaluate((s: number) => (window as any).__crucibleSquads.jump(s), back); await waitGameSeconds(clk, 1)
  const s = await status(p); ok(/Pyramid Zero · City · glyph fades in 0:1\d/.test(s) && RX[0].test(s), `w1. glyph hold line (signed "${SIGNED[0]}"): "${s.slice(0, 100)}"`)
  // then past the glyph into the City's open window (the load may still have been in the hold: never return to before G)
  { const k2 = await clockOf(p); await p.evaluate((s: number) => (window as any).__crucibleSquads.jump(s), Math.max(k.elapsed, G + 10) - k2.elapsed) }
  await waitGameSeconds(clk, 1)
  const s2 = await status(p); ok(/Pyramid Zero · City · airlocks close in [45]:\d\d/.test(s2) && RX[1].test(s2), `w2. open line (signed "${SIGNED[1]}"): "${s2.slice(0, 100)}"`)
  const t = (await clockOf(p)).trim; ok(t && t.shown === 0 && t.total > 0, `t1. open: no hatch trim drawn ${JSON.stringify(t)}`) }
await shot(C.pads[0].x, C.y + 1.6, C.pads[0].z, C.pads[0].yaw, 0.02, 'a-city-pad0-clock.jpg')

// the stair pad 0 climbs first
const S = C.stairs[C.climb.stairs[0]], H0 = (k0.hatches as Hatch[])[C.climb.stairs[0]]
const route: Pt[] = [S.foot, ...S.path]
async function walkStair(tag: string) {
  await p.evaluate((x: number, z: number, y: number) => (window as any).__ather.tp(x, z, 0, y), S.foot.x, S.foot.z, S.foot.y + 0.2)
  await p.evaluate(() => { const k = (window as any).__ather.combat?.()?.keeper; if (k) { k.maxHp = 1e6; k.hp = 1e6 } })
  await waitGameSeconds(clk, 1.5)
  await p.evaluate((pts: Pt[]) => {
    const w = window as any, c = w.__cwalk = { k: 1, rem: 1e9, maxY: -1e9 }
    clearInterval(w.__cwalkTimer)
    w.__cwalkTimer = setInterval(() => {
      const s = w.__ather.state(), q = pts[c.k]
      c.maxY = Math.max(c.maxY, s.py)
      if (q && Math.hypot(q.x - s.px, q.z - s.pz) < 0.9 && Math.abs(s.py - q.y) < 1.5) c.k++
      const n = pts[Math.min(c.k, pts.length - 1)]
      let rem = Math.hypot(n.x - s.px, n.z - s.pz) + Math.abs(n.y - s.py)
      for (let i = c.k; i + 1 < pts.length; i++) rem += Math.hypot(pts[i + 1].x - pts[i].x, pts[i + 1].z - pts[i].z) + Math.abs(pts[i + 1].y - pts[i].y)
      c.rem = rem
      w.__ather.look(Math.atan2(-(n.x - s.px), -(n.z - s.pz)), -0.15)
    }, 33)
  }, route)
  await p.keyboard.down('KeyW')
  const res = await walkUntilNoProgress(clk, { dist: () => p.evaluate(() => (window as any).__cwalk.rem), done: () => p.evaluate((n: number) => (window as any).__cwalk.k >= n, route.length), stallGameS: 12, capRealS: 900, minGain: 0.3 })
  await p.keyboard.up('KeyW')
  const r = await p.evaluate(() => { const w = window as any; clearInterval(w.__cwalkTimer); const s = w.__ather.state(); return { k: w.__cwalk.k, maxY: w.__cwalk.maxY, py: s.py } }) as { k: number; maxY: number; py: number }
  console.log(`  ${tag}: ${res.why} k ${r.k}/${route.length} maxY ${r.maxY.toFixed(2)} py ${r.py.toFixed(2)} (${res.gameS.toFixed(0)} game s)`)
  return { ...res, ...r }
}
// a2 OPEN
{ const w = await walkStair('open walk'); ok(w.ok && Math.abs(w.py - C.floors[1].y) < 0.6, `a2. OPEN: walked pad 0's City stair onto the Dawn (py ${w.py.toFixed(2)} vs Dawn ${C.floors[1].y})`) }
// shot of the open opening from the Dawn deck
const hx = (H0.x0 + H0.x1) / 2, hz = (H0.z0 + H0.z1) / 2
const eyeOff = 9
await shot(hx + eyeOff, C.floors[1].y + 3, hz + eyeOff, yawTo(hx + eyeOff, hz + eyeOff, hx, hz), -0.45, 'b-airlock-open-from-dawn.jpg')

// w3: the City's sealing tail (stand on the City, jump to 40 s before the seal)
await p.evaluate((x: number, z: number, yw: number, y: number) => (window as any).__ather.tp(x, z, yw, y), C.pads[0].x, C.pads[0].z, C.pads[0].yaw, C.y + 0.2)
k0 = await clockOf(p)
await p.evaluate((s: number) => (window as any).__crucibleSquads.jump(s), G + F - 40 - k0.elapsed)
await waitGameSeconds(clk, 1)
{ const s = await status(p); ok(/Pyramid Zero · City · airlocks closing — 0:[34]\d/.test(s) && RX[2].test(s), `w3. tail line (signed "${SIGNED[2]}"): "${s.slice(0, 100)}"`) }
// a3 jump past the City's seal
k0 = await clockOf(p)
await p.evaluate((s: number) => (window as any).__crucibleSquads.jump(s), G + F + 2 - k0.elapsed)
await waitGameSeconds(clk, 1)
const k1 = await clockOf(p)
ok(k1.floors[0].shut && k1.gates.length === 8 && k1.gates.every((g: Hatch) => g.level === 1) && !k1.floors[1].shut, `a3. City sealed: elapsed ${k1.elapsed.toFixed(1)}, gates ${k1.gates.length}, Dawn ${k1.floors[1].phase}`)
const drawn = await p.evaluate(() => { const w = window as any; let n = 0; w.__ather?.scene?.()?.traverse?.((o: any) => { if (o.name === 'm493-airlocks') n = o.count }); return n })
console.log(`  airlock mesh instances ${drawn}`)
{ const t = k1.trim, lum = (h: string) => { const v = parseInt(h.slice(1), 16); return 0.2126 * (v >> 16) + 0.7152 * ((v >> 8) & 255) + 0.0722 * (v & 255) }
  ok(t && t.perHatch >= 40 && t.shown === 8 * t.perHatch && lum(t.plate) > lum('#8d8f94'), `t2. shut: every shut hatch's trim drawn + plate lighter than the deck ${JSON.stringify(t)}`) }
const solid = await p.evaluate((h: Hatch) => (window as any).__crucible.at((h.x0 + h.x1) / 2, h.y1 - 1, (h.z0 + h.z1) / 2, 0.1), H0) as string[]
ok(solid.includes('door'), `a3. the shut airlock is solid (${JSON.stringify(solid)})`)
const botsAtSeal = await p.evaluate(() => (window as any).__crucibleSquads.pvp().bodies) as { id: string; level: number; y: number; down: boolean; hp: number }[]
// keeper on the City (pad 0) with plain health: the pressure takes it
await p.evaluate((x: number, z: number, yw: number, y: number) => (window as any).__ather.tp(x, z, yw, y), C.pads[0].x, C.pads[0].z, C.pads[0].yaw, C.y + 0.2)
await p.evaluate(() => { const k = (window as any).__ather.combat?.()?.keeper; if (k) { k.maxHp = 1e6; k.hp = 1e6 } })
await waitGameSeconds(clk, 2)
{ const s = await status(p); ok(/Pyramid Zero · City · shut — pressure dropping/.test(s) && RX[3].test(s), `a3/w4. City sealed line (signed "${SIGNED[3]}"): "${s.slice(0, 100)}"`) }
{ const h0 = await hpOf(p); await waitGameSeconds(clk, 6); const h1 = await hpOf(p)
  ok(h0 !== null && h1 !== null && h0 - h1 >= 10, `a3. the pressure takes the keeper on the sealed City: hp ${h0} -> ${h1} in 6 game s`) }
await shot(C.pads[0].x, C.y + 1.6, C.pads[0].z, C.pads[0].yaw, 0.02, 'c-city-sealed-line.jpg')
await shot(hx + eyeOff, C.floors[1].y + 3, hz + eyeOff, yawTo(hx + eyeOff, hz + eyeOff, hx, hz), -0.45, 'd-airlock-shut-from-dawn.jpg')
// a4 SEALED walk
{ const w = await walkStair('sealed walk'); ok(!w.ok && w.maxY < H0.y0 + 0.2 && w.py < C.floors[1].y - 3, `a4. SEALED: the same walk stops under the airlock (maxY ${w.maxY.toFixed(2)} < hatch bottom ${H0.y0.toFixed(2)}, ${w.why})`)
  await shot(S.path[1].x, S.path[1].y + 1.6, S.path[1].z, yawTo(S.path[1].x, S.path[1].z, S.top.x, S.top.z), 0.5, 'e-under-the-shut-airlock.jpg') }
// a5 from above: stand on the shut hatch on the Dawn deck
await p.evaluate((x: number, z: number, y: number) => (window as any).__ather.tp(x, z, 0, y), hx, hz, C.floors[1].y + 0.3)
await waitGameSeconds(clk, 4)
{ const s = await p.evaluate(() => (window as any).__ather.state()) as { py: number }; const st = await status(p)
  ok(Math.abs(s.py - C.floors[1].y) < 0.6, `a5. on the shut airlock from above the keeper stays on the Dawn (py ${s.py.toFixed(2)})`)
  ok(/Pyramid Zero · Dawn · /.test(st) && RX[1].test(st), `a5. Dawn line still counting: "${st.slice(0, 100)}"`) }
// a6 bots
await waitGameSeconds(clk, 20)
{ const now = await p.evaluate(() => (window as any).__crucibleSquads.pvp().bodies) as { id: string; level: number; down: boolean; hp: number }[]
  const k2 = await clockOf(p)
  const watched = botsAtSeal.filter(b => !b.down && b.level === 0 && Math.abs(b.y - C.y) < 0.3)
  const climbed = watched.filter(b => (now.find(n => n.id === b.id)?.level ?? 0) > 0)
  const hurt = watched.filter(b => { const n = now.find(o => o.id === b.id); return !!n && (n.down || n.hp < b.hp) })
  ok(watched.length > 0 && climbed.length === 0, `a6. bots on the sealed City: ${watched.length} watched, ${climbed.length} climbed off`)
  ok(hurt.length === watched.length, `a6. the pressure is taking them: ${hurt.length}/${watched.length} hurt or down, pressureDowns ${k2.pressureDowns}`) }
await p.close()

// a7 control: &clock=0
{
  const g = await open(OW, 'noclock'), gc = await installGameClock(g)
  await load(g, '&crucible=1&squads=4&pad=0&clock=0')
  await waitFor(gc, () => g.evaluate(() => !!(window as any).__crucibleSquads), { gameS: 60, minRealS: 60, capRealS: 400 })
  await waitGameSeconds(gc, 5)
  const k = await g.evaluate(() => (window as any).__crucibleSquads?.clock?.() ?? null)
  const s = await status(g)
  ok(k === null && /Pyramid Zero/.test(s) && !/airlock|released|sealed|glyph|shut/.test(s), `a7. &clock=0: clock ${JSON.stringify(k)}, status "${s.slice(0, 80)}"`)
  await g.close()
}
ok(errs.length === 0, `a8. no page errors${errs.length ? ': ' + errs.slice(0, 4).join(' | ') : ''}`)
await br.close()
console.log(fails ? `FAIL (${fails})` : 'PASS')
process.exit(fails ? 1 : 0)
