// ── BETA M493 s11: THE CRUCIBLE'S OWN MINIMAP (in a match: ?crucible=1&squads=4&match=<code>, owner) ─────────────────────────
// PROD, OWNER (OWNER_KEY: env / .env; the EliteDesk has it in owner.env). One throwaway keeper, saves stubbed (m360 pattern).
// PASS =
//   n1 in a match on pad 0: the Crucible's own map is up (canvas[data-map=crucible]), the Ather's is NOT (canvas[data-map=mini])
//   n2 it shows the floor: the map's pixels are mostly NOT the void (the City round pad 0), level 0
//   n3 it follows the keeper up: on the Dawn level 1, the Throne 2, the Vault 3, and each floor's picture differs from the last
//   n4 my squad on it: data-mates = my squad's living bodies but me (from __crucibleSquads.pvp()), and no other squad's
//   n5 control, the bare Wilds (no flag): the Ather minimap is there, no Crucible map
//   n6 0 page errors
//   shots -> docs/looks/m493-s11-<date>/: the whole screen + the map crop on each floor (OPEN them)
//   npx tsx scripts/m493-minimap-check.mts [--url https://ather.games] [--out docs/looks/m493-s11-2026-12-10] [--gl d3d12]
import puppeteer, { type Page, type BrowserContext } from 'puppeteer-core'
import { mkdirSync, existsSync, readFileSync } from 'node:fs'
import { installGameClock, waitFor, waitGameSeconds } from './lib/game-time.mts'
const flag = (n: string, d: string) => { const i = process.argv.indexOf(n); return i > 0 ? process.argv[i + 1] : d }
const url = flag('--url', 'https://ather.games'), out = flag('--out', `docs/looks/m493-s11-${new Date().toISOString().slice(0, 10)}`)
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
    if (sessionStorage.getItem('m493n')) return; sessionStorage.setItem('m493n', '1')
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


const cruMap = (p: Page) => p.evaluate(() => { const c = document.querySelector('canvas[data-map="crucible"]') as HTMLCanvasElement | null; if (!c) return null
  const g = c.getContext('2d')!, d = g.getImageData(0, 0, c.width, c.height).data
  // the void is #25262b; count pixels that are clearly something else (the floor + what stands on it)
  let n = 0, t = 0, h = 0
  for (let i = 0; i < d.length; i += 4 * 7) { t++; if (Math.abs(d[i] - 0x25) + Math.abs(d[i + 1] - 0x26) + Math.abs(d[i + 2] - 0x2b) > 24) n++; h = (h * 31 + (d[i] >> 3) * 7 + (d[i + 1] >> 3)) >>> 0 }
  const r = c.getBoundingClientRect()
  return { level: Number(c.dataset.level ?? -1), mates: Number(c.dataset.mates ?? -1), matesHere: Number(c.dataset.matesHere ?? -1), share: n / t, hash: h, box: { x: r.x, y: r.y, w: r.width, h: r.height } } }) as Promise<{ level: number; mates: number; matesHere: number; share: number; hash: number; box: { x: number; y: number; w: number; h: number } } | null>

// ── n1..n4 in a match ──
const OW = await ctx()
const p = await open(OW, 'owner')
const clk = await installGameClock(p)
const code = 'N1' + Math.random().toString(36).slice(2, 8).toUpperCase()
await load(p, `&crucible=1&squads=4&match=${code}&pad=0`)
const up = await waitFor(clk, () => p.evaluate(() => !!(window as any).__crucible), { gameS: 60, minRealS: 60, capRealS: 400 })
ok(up.ok, `n1. in match ${code}: the Crucible is up (${up.gameS.toFixed(0)} game s)`)
if (!up.ok) { console.log('errors:', errs); await br.close(); process.exit(1) }
await waitGameSeconds(clk, 6)
await tough(p); await hideCard(p)
const C = await p.evaluate(() => { const c = (window as any).__crucible; return { y: c.y, cx: c.cx, cz: c.cz, half: c.half, floors: c.floors, ve: c.vaultEntrance } }) as { y: number; cx: number; cz: number; half: number; floors: Floor[]; ve: { x: number; y: number; z: number } }
const m0 = await cruMap(p)
ok(!!m0 && !(await hasMini(p)), `n1. the Crucible's own map is up (${!!m0}), the Ather minimap is not (${!(await hasMini(p))})`)
if (!m0) { console.log('errors:', errs); await br.close(); process.exit(1) }
ok(m0.level === 0 && m0.share > 0.3, `n2. at pad 0 the map shows the City: level ${m0.level}, ${(m0.share * 100).toFixed(0)}% of it not void, box ${JSON.stringify(m0.box)}`)
const shot = async (file: string) => {
  await waitGameSeconds(clk, 2); await sleep(1500); await hideCard(p)
  await p.screenshot({ path: `${out}/${file}.jpg`, type: 'jpeg', quality: 85 })
  const m = await cruMap(p)
  if (m) await p.screenshot({ path: `${out}/${file}-map.jpg`, type: 'jpeg', quality: 92, clip: { x: m.box.x - 6, y: m.box.y - 6, width: m.box.w + 12, height: m.box.h + 12 } })
  console.log(`  shot ${file}`)
}
// n4: my squad (the arena's me + every living body of my squad)
{ const v = await p.evaluate(() => (window as any).__crucibleSquads?.pvp?.()) as { bodies: { id: string; squad: number; level: number; down: boolean }[]; me: { squad: number } | null } | null
  const mine = v?.me ? v.bodies.filter(b => b.squad === v.me!.squad && !b.down).length : -1
  const m = await cruMap(p)
  ok(!!v?.me && m!.mates === mine && mine >= 1 && m!.matesHere >= 1, `n4. my squad on the map: ${m!.mates} mates drawn (${m!.matesHere} on my floor), my squad's living bots ${mine} (squad ${v?.me?.squad}); other squads' bots ${v ? v.bodies.filter(b => b.squad !== v.me?.squad).length : '?'} not drawn`) }
await shot('a-city-pad0')
const hashes = [m0.hash]
const stops: [number, number, number, string][] = [
  [C.cx + C.half * 0.55, C.y + 0.3, C.cz - C.half * 0.55, 'b-city-ne-quarter'],
  [C.cx + 100, C.floors[1].y + 0.3, C.cz + 100, 'c-dawn'],
  [C.cx, C.floors[2].y + 0.3, C.cz + 40, 'd-throne'],
  [C.ve.x, C.ve.y + 0.3, C.ve.z, 'e-vault'],
]
const wantLv = [0, 1, 2, 3], minShare = [0.3, 0.15, 0.15, 0.02]   // the Vault is a 48 m room in a 240 m crop (~4%)
for (const [i, [x, y, z, name]] of stops.entries()) {
  await p.evaluate((x: number, z: number, y: number) => (window as any).__ather.tp(x, z, 0, y), x, z, y)
  await waitGameSeconds(clk, 3)
  const m = await cruMap(p)
  const fresh = !!m && !hashes.includes(m.hash)
  if (m) hashes.push(m.hash)
  ok(!!m && m.level === wantLv[i] && m.share > minShare[i] && fresh, `n3. ${name}: level ${m?.level} (want ${wantLv[i]}), ${((m?.share ?? 0) * 100).toFixed(0)}% not void, picture changed ${fresh}`)
  await shot(name)
}
ok(!(await hasMini(p)), 'n1. still no Ather minimap after the climb')
await p.close()

// ── n5 control: the bare Wilds ──
{ const g = await open(OW, 'bare')
  const gc = await installGameClock(g)
  await load(g, '')
  await waitGameSeconds(gc, 8)
  const mini = await hasMini(g), cru = await cruMap(g)
  ok(mini && !cru, `n5. the bare Wilds: Ather minimap ${mini}, Crucible map ${!!cru}`)
  await g.close() }

ok(errs.length === 0, `n6. ${errs.length} page errors ${JSON.stringify(errs.slice(0, 4))}`)
await br.close()
console.log(fails ? `FAIL ${fails}` : 'ALL PASS')
process.exit(fails ? 1 : 0)
