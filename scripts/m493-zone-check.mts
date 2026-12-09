// ── BETA M493 s9: THE CRUCIBLE IS ITS OWN ZONE (in a match: ?crucible=1&squads=4&match=<code>, owner) ─────────────────────────
// PROD, OWNER (OWNER_KEY: env / .env; the EliteDesk has it in owner.env). One throwaway keeper, saves stubbed (m360 pattern).
// PASS =
//   z1 in a match on pad 0: the Crucible is up, its own air (__crucibleAir; the live fog starts >= 440 m, not the Wilds' 80..200)
//   z2 NO minimap (canvas[data-map=mini] absent) in the Crucible
//   z3 the status line names the floor ('Pyramid Zero · City' ... 'Throne'), never a biome / ground word (infected, cleared,
//      Meadows, Wilds) at the pad, on each quarter of the City and in the Throne room
//   z4 NO Ather place toast ('zone' message line: The Wilds, Burrfolk camp, a settlement, Infected ground) after the Crucible is
//      up, while the keeper is set down across the City's four quarters + the Throne (each one stood on for 4 game s)
//   z5 control, the bare Wilds (no flag): the Ather minimap is there and the status line has its biome line (rules scoped)
//   z6 0 page errors
//   shots -> docs/looks/m493-s9-<date>/: whole map from above, each quarter from above, the pyramid from outside, a street at eye
//   level, the throne room (OPEN them: a fog / void frame is a FAIL, not a look)
//   npx tsx scripts/m493-zone-check.mts [--url https://ather.games] [--out docs/looks/m493-s9-2026-12-09] [--gl d3d12]
import puppeteer, { type Page, type BrowserContext } from 'puppeteer-core'
import { mkdirSync, existsSync, readFileSync } from 'node:fs'
import { installGameClock, waitFor, waitGameSeconds } from './lib/game-time.mts'
const flag = (n: string, d: string) => { const i = process.argv.indexOf(n); return i > 0 ? process.argv[i + 1] : d }
const url = flag('--url', 'https://ather.games'), out = flag('--out', `docs/looks/m493-s9-${new Date().toISOString().slice(0, 10)}`)
const GL = flag('--gl', 'swiftshader')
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
    if (sessionStorage.getItem('m493z')) return; sessionStorage.setItem('m493z', '1')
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
const status = (p: Page) => p.evaluate(() => document.querySelector('[data-hud="status"]')?.textContent ?? '') as Promise<string>
const hasMini = (p: Page) => p.evaluate(() => !!document.querySelector('canvas[data-map="mini"]')) as Promise<boolean>
const yawTo = (fx: number, fz: number, tx: number, tz: number) => Math.atan2(-(tx - fx), -(tz - fz))
const BIOME = /infected|cleared|meadow|wilds|thicket|marsh|grove|camp/i
const ATHER_TOAST = /wilds|burrfolk|camp|settlement|moglin|infected|cleared|fair|lingston/i
type Floor = { level: number; y: number; x0: number; x1: number; z0: number; z1: number }

// ── z1..z4 in a match ──
const OW = await ctx()
const p = await open(OW, 'owner')
const clk = await installGameClock(p)
const code = 'S9' + Math.random().toString(36).slice(2, 8).toUpperCase()
await load(p, `&crucible=1&squads=4&match=${code}&pad=0`)
const up = await waitFor(clk, () => p.evaluate(() => !!(window as any).__crucible), { gameS: 60, minRealS: 60, capRealS: 400 })
ok(up.ok, `z1. in match ${code}: the Crucible is up (${up.gameS.toFixed(0)} game s)`)
if (!up.ok) { console.log('errors:', errs); await br.close(); process.exit(1) }
await waitGameSeconds(clk, 6)
await tough(p); await hideCard(p)
const C = await p.evaluate(() => { const c = (window as any).__crucible; return { y: c.y, cx: c.cx, cz: c.cz, half: c.half, pads: c.pads, floors: c.floors } }) as { y: number; cx: number; cz: number; half: number; pads: { x: number; y: number; z: number; yaw: number }[]; floors: Floor[] }
const air = await p.evaluate(() => { const w = window as any; return { air: w.__crucibleAir ?? null, near: w.__fog?.near ?? null, far: w.__fog?.far ?? null } })
ok(!!air.air && air.near >= 440 && air.far > air.near, `z1. the Crucible's own air: ${JSON.stringify(air.air)}, live fog ${air.near}..${air.far}`)
ok(!(await hasMini(p)), 'z2. no minimap in the Crucible (canvas[data-map=mini] absent)')
{ const s = await status(p); ok(/Pyramid Zero · City/.test(s) && !BIOME.test(s.replace(/Pyramid Zero · \w+/, '')), `z3. at pad 0 the status line names the floor: "${s.slice(0, 120)}"`) }
// stand on each quarter of the City, then the Throne: the line follows the floor, no toast names an Ather place
const Q = [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([sx, sz]) => ({ x: C.cx + sx * C.half * 0.55, z: C.cz + sz * C.half * 0.55 }))
for (const [i, q] of Q.entries()) {
  await p.evaluate((x: number, z: number, y: number) => (window as any).__ather.tp(x, z, 0, y), q.x, q.z, C.y + 0.3)
  await waitGameSeconds(clk, 4)
  const s = await status(p)
  ok(/Pyramid Zero/.test(s) && !BIOME.test(s.replace(/Pyramid Zero · \w+/, '')), `z3. City quarter ${i}: "${s.slice(0, 90)}"`)
}
const F = C.floors
await p.evaluate((x: number, z: number, y: number) => (window as any).__ather.tp(x, z, 0, y), C.cx, C.cz + 40, F[2].y + 0.3)
await waitGameSeconds(clk, 4)
{ const s = await status(p); ok(/Pyramid Zero · Throne/.test(s), `z3. the Throne: "${s.slice(0, 90)}"`) }
const says = await p.evaluate(() => (window as any).__zoneSays) as { text: string; crucible: boolean }[]
const bad = says.filter(s => s.crucible && ATHER_TOAST.test(s.text))
ok(bad.length === 0, `z4. no Ather place toast with the Crucible up (${says.filter(s => s.crucible).length} zone lines after it came up: ${JSON.stringify(says.filter(s => s.crucible).map(s => s.text))}; before it: ${JSON.stringify(says.filter(s => !s.crucible).map(s => s.text))})`)

// ── shots (pinned camera; the keeper teleported to the eye) ──
const shot = async (x: number, y: number, z: number, yaw: number, pitch: number, file: string) => {
  await p.evaluate((x: number, y: number, z: number, yw: number, pt: number) => { const a = (window as any).__ather; a.tp(x, z, yw, y); a.pin(true); a.look(yw, pt) }, x, y, z, yaw, pitch)
  await waitGameSeconds(clk, 2); await sleep(2500); await hideCard(p); await p.screenshot({ path: `${out}/${file}`, type: 'jpeg', quality: 82 })
  const lk = await p.evaluate(() => { const s = (window as any).__ather.state(); return { px: s.px, py: s.py, pz: s.pz } })
  console.log(`  shot ${file}: eye (${lk.px.toFixed(0)}, ${lk.py.toFixed(0)}, ${lk.pz.toFixed(0)}) pitch ${pitch}`)
  await p.evaluate(() => (window as any).__ather.pin(false))
}
await shot(C.cx, C.y + 300, C.cz + 120, 0, -1.2, 'a-whole-map-from-above.jpg')
const QN = ['nw', 'ne', 'se', 'sw']
for (const [i, q] of Q.entries()) await shot(q.x, C.y + 150, q.z + 70, 0, -1.1, `b-quarter-${QN[i]}-above.jpg`)
await shot(C.cx - 300, C.y + 110, C.cz - 300, yawTo(-300, -300, 0, 0), -0.22, 'c-pyramid-from-outside.jpg')
await shot(C.cx + 120, C.y + 1.6, C.cz + 6, yawTo(120, 6, 0, 6), 0.02, 'd-street-eye-level.jpg')
await shot(C.cx, F[2].y + 1.6, C.cz + 70, 0, 0.02, 'e-throne-room.jpg')
await p.close()

// ── z5 control: the bare Wilds keeps its minimap + biome line ──
{
  const g = await open(OW, 'wilds'), gc = await installGameClock(g)
  await load(g, '')
  await waitFor(gc, async () => (await g.evaluate(() => (window as any).__ather.zone())) === 'wilds' || true, { gameS: 5, capRealS: 60 })
  await g.evaluate(() => (window as any).__ather.wmGoto?.()).catch(() => {})
  const r = await waitFor(gc, async () => (await hasMini(g)) && (await g.evaluate(() => (window as any).__ather.zone())) === 'wilds', { gameS: 40, minRealS: 30, capRealS: 300 })
  const s = await status(g)
  ok(r.ok && !(await g.evaluate(() => !!(window as any).__crucibleAir)), `z5. the bare Wilds: minimap ${await hasMini(g)}, zone ${await g.evaluate(() => (window as any).__ather.zone())}, status "${s.slice(0, 90)}", no Crucible air`)
  await g.close()
}
ok(errs.length === 0, `z6. no page errors${errs.length ? ': ' + errs.slice(0, 4).join(' | ') : ''}`)
await br.close()
console.log(fails ? `FAIL (${fails})` : 'PASS')
process.exit(fails ? 1 : 0)
