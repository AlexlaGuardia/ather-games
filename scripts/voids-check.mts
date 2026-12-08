// M41 s1+2: cloud voids in the Wilds, in the real page. SETUP (stated): born keeper (birthRune), the Wilds entered by the fold map's
// own `travel` hook, then `tp` to a spot just outside a void's lip (positions are plumbing); every move after is the real W key.
//   1. a void edge: the ground drops away at the border (read from the real ground), a neck beside it is level land
//   2. walking into the void FALLS: with no crossing used yet the keeper is set down at the last waymark (Greg's stone)
//   3. walking ACROSS a crossing works: the keeper ends up in the next region, and is not thrown back
//   4. stepping into the void after that sets the keeper down at the crossing just used
//   5. 0 page errors
//   COORD_WIN=world npx tsx scripts/voids-check.mts http://localhost:3201 [--out dir] [--mut-offline]
// M446 s26 (12-08): the v2 map's void-brush layer (world/ather2-edits.json, ~32k cells) erased or widened every border beside the
// shown necks: no straight strip with land on BOTH sides is left. So the setup reads the GAME's void weight (__ather.voidAt) on lines
// across the neck's border and picks, per leg, a land -> deep transition: leg 2 from the -u side, leg 4 from the +u side (the side
// the keeper crossed to). Asserts unchanged. --mut-offline = the old pick (the bake's field, no brush): must go red.
import puppeteer, { type Page } from 'puppeteer-core'
import { mkdirSync, readFileSync } from 'node:fs'
import { makeVoids, VOID_HALF, VOID_FADE, type IndexLike } from '../src/app/shimmer/open/ather/wilds-voids'
import { withGlade, type Network } from '../src/app/shimmer/open/ather/network'
import { GREG_WAYMARK } from '../src/app/shimmer/open/ather/waymarks'
import { WILDS_DIR, liveVoidEdits } from './lib/wilds-data.mts'   // M446: the live (v2) Wilds data root
import { installGameClock, waitFor, waitGameSeconds } from './lib/game-time.mts'
const url = process.argv[2] ?? 'http://localhost:3201', oi = process.argv.indexOf('--out'), out = oi > 0 ? process.argv[oi + 1] : '/tmp/voids-check'
mkdirSync(out, { recursive: true })
const sleep = (ms: number) => new Promise(r => setTimeout(r, ms))
let fails = 0
const ok = (c: boolean, m: string) => { console.log(`${c ? '✓' : '✗'} ${m}`); if (!c) fails++ }
const index = JSON.parse(readFileSync(WILDS_DIR + 'tiles.json', 'utf8')) as IndexLike & { tiles: { name: string; tx: number; ty: number }[] }
const net = withGlade(JSON.parse(readFileSync(WILDS_DIR + 'network-s1.json', 'utf8')) as Network)
const V0 = makeVoids(index, net)   // the bake alone (the old pick; --mut-offline)
const V = makeVoids(index, net, [], await liveVoidEdits(url))   // as the page: the bake + the live brush layer (necks it kills are not shown)
// --mut-offline (mutation): pick the edge on the offline bake's field again (the stale pick): must go red
const MUT_OFFLINE = process.argv.includes('--mut-offline')
if (MUT_OFFLINE) console.log('   MUTATION applied: --mut-offline (edge from the offline void field)')

// the necks nearest Moonwell first; the first whose border has a clean land -> deep transition on each side (read in the page, below)
const GX = GREG_WAYMARK.x, GZ = GREG_WAYMARK.z
const necks = (MUT_OFFLINE ? V0 : V).crossings.filter(c => c.kind === 'neck').sort((a, b) => Math.hypot(a.x - GX, a.z - GZ) - Math.hypot(b.x - GX, b.z - GZ))
let neck = necks[0]
const acrossOf = (n: typeof neck) => n.axis === 'v' ? { x: 1, z: 0 } : { x: 0, z: 1 }, alongOf = (n: typeof neck) => n.axis === 'v' ? { x: 0, z: 1 } : { x: 1, z: 0 }
let across = acrossOf(neck), along = alongOf(neck)
const tileOf = (x: number, z: number) => index.tiles.find(t => t.tx === Math.floor((x + 500) / 1000) && t.ty === Math.floor((z + 500) / 1000))!
const yawTo = (dx: number, dz: number) => Math.atan2(-dx, -dz)
const side = (x: number, z: number) => Math.sign((x - neck.x) * across.x + (z - neck.z) * across.z)

const br = await puppeteer.launch({ protocolTimeout: 300000, executablePath: '/usr/bin/chromium-browser', args: ['--no-sandbox', '--disable-dev-shm-usage', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] })
const errs: string[] = []
const p: Page = await (await br.createBrowserContext()).newPage(); await p.setViewport({ width: 960, height: 540 })
p.on('pageerror', e => errs.push(String(e).slice(0, 200)))
await p.evaluateOnNewDocument('window.__name = (f) => f')
await p.evaluateOnNewDocument(() => { localStorage.setItem('ather:shimmer:birthRune', 'star') })
const clk = await installGameClock(p)
await p.goto(`${url}/shimmer/open/ather?spine=0&hour=13&home=1`, { waitUntil: 'load', timeout: 240000 })
await p.waitForFunction(() => typeof (window as any).__ather?.tp === 'function', { timeout: 240000 })
await sleep(3000)
const poll = async (f: () => Promise<boolean>, ms = 30000) => { for (let t = 0; t < ms; t += 700) { if (await f().catch(() => false)) return true; await sleep(700) } return false }
const A = (f: string, ...a: unknown[]) => p.evaluate((f, a) => (window as any).__ather[f](...a), f, a)
const st = () => A('state') as Promise<{ px: number; py: number; pz: number }>
const shot = async (n: string) => { await sleep(3000); try { await p.screenshot({ path: `${out}/${n}.png` }) } catch { /* slow frame */ } }
const near = (s: { px: number; pz: number }, x: number, z: number, r: number) => Math.hypot(s.px - x, s.pz - z) < r

// the pick, on the GAME's void field (read at home: the page builds it with the index, before any Wilds tile)
const R = VOID_HALF + VOID_FADE + 3, U = 80, STEP = 2
type Leg = { x: number; z: number; dir: 1 | -1; deep: { x: number; z: number } }   // start (on land, 3 m out of the lip), walk dir along `across`
const lines = (n: typeof neck) => { const a = alongOf(n), c = acrossOf(n), out: { x: number; z: number }[][] = []
  for (const d of [40, 50, 60, 70, 80, 90, 100, 110, 120, 130, 140, 150]) for (const sg of [1, -1]) {
    const row: { x: number; z: number }[] = []; for (let u = -U; u <= U; u += STEP) row.push({ x: n.x + a.x * d * sg + c.x * u, z: n.z + a.z * d * sg + c.z * u }); out.push(row) }
  return out }
const readW = async (pts: { x: number; z: number }[][]) => p.evaluate(`(${JSON.stringify(pts)}).map(r => r.map(q => window.__ather.voidAt(q.x, q.z).w))`) as Promise<number[][]>
// a land -> deep transition on one line: >= 8 m of land (w 0), then >= 10 m of deep (w > 0.99) going `dir` (+1 = +u); the land side
// must be the leg's side of the border (u < 0 for leg 2, u > 0 for leg 4)
function legOf(row: { x: number; z: number }[], w: number[], dir: 1 | -1): Leg | null {
  const n = row.length, mid = (n - 1) / 2
  for (let k = 0; k < n; k++) {
    const i = dir === 1 ? k : n - 1 - k, at = (j: number) => i + dir * j
    if ((i - mid) * dir >= 0) break   // land past the border's centre line: not this leg's side
    let land = true; for (let j = -4; j <= 0; j++) land &&= at(j) >= 0 && at(j) < n && w[at(j)] === 0
    if (!land || !(at(1) >= 0 && at(1) < n && w[at(1)] > 0)) continue   // i = the LAST land sample before the lip
    let lip = 1; while (lip < 20 && at(lip) < n && w[at(lip)] < 0.99) lip++
    let deep = true; for (let j = lip; j < lip + 5; j++) deep &&= at(j) >= 0 && at(j) < n && w[at(j)] > 0.99
    if (deep) return { x: row[at(-1)].x, z: row[at(-1)].z, dir, deep: row[at(lip + 2)] }   // start 2 m + back on land
  }
  return null
}
// the page's field is up when it reads deep where the live field (bake + brush) is deep
const probe = lines(necks[0]).flat().find(q => V.weight(q.x, q.z) > 0.99)
if (probe) await poll(async () => ((await readW([[probe]]).catch(() => [[0]]))[0][0] ?? 0) > 0.99, 120000)
// a leg's start must be land the game holds: the keeper stands there (not falling, not moved) a game 1.5 s after the tp
const holds = async (L: Leg, tag: string) => {
  await waitGameSeconds(clk, 1.5, { minRealS: 1.5 })
  const s = await st(), f = await A('falling'), w = await gw(L.x, L.z)
  ok(!f && w === 0 && Math.hypot(s.px - L.x, s.pz - L.z) < 1, `${tag} starts on land the game holds (void weight ${w.toFixed(2)}, falling ${!!f}, keeper ${s.px.toFixed(1)}, ${s.pz.toFixed(1)} vs ${L.x}, ${L.z})`)
}
const gw = async (x: number, z: number) => (await readW([[{ x, z }]]))[0][0]
let leg2: Leg | null = null, leg4: Leg | null = null
for (const n of necks) {
  const L = lines(n), W = MUT_OFFLINE ? L.map(r => r.map(q => V0.weight(q.x, q.z))) : await readW(L)
  if (!MUT_OFFLINE && (await readW([[n]]))[0][0] > 0) continue   // the game has the neck itself under void
  let a: Leg | null = null, b: Leg | null = null
  for (let k = 0; k < L.length && !(a && b); k++) { a ??= legOf(L[k], W[k], 1); b ??= legOf(L[k], W[k], -1) }
  if (a && b) { neck = n; across = acrossOf(n); along = alongOf(n); leg2 = a; leg4 = b; break }
}
ok(!!leg2 && !!leg4, `a land -> deep edge on each side of the neck at (${neck.x}, ${neck.z}) axis ${neck.axis}: leg 2 from (${leg2?.x}, ${leg2?.z}), leg 4 from (${leg4?.x}, ${leg4?.z})`)
if (!leg2 || !leg4) { await br.close(); process.exit(1) }
const edge = leg2.deep

// into the Wilds at the neck's tile
const T = tileOf(neck.x, neck.z)
for (let i = 0; i < 12 && (await A('zone')) !== 'wilds'; i++) {   // the travel hook can be refused while the page settles: retry (as minimap-voids-check; pass 6 found this one calling it once)
  await A('travel', { kind: 'waymark', w: { id: 'voids-check', tile: T.name, x: neck.x - T.tx * 1000 - across.x * 30, y: 0, z: neck.z - T.ty * 1000 - across.z * 30, biome: 2, made: 0 } })
  await poll(async () => (await A('zone')) === 'wilds', 15000)
}
ok((await A('zone')) === 'wilds', 'in the Wilds')
if ((await A('zone')) !== 'wilds') { await br.close(); console.log('voids-check: FAIL (never reached the Wilds)'); process.exit(1) }
await sleep(8000); await p.mouse.click(480, 300); await sleep(800)

// 1. the ground: a lip, then the deep at the border; the neck is land
const gEdge = (await A('ground', edge.x, edge.z)) as number, gLip = Math.max(...await Promise.all([30, 40, 50, 60].map(d => A('ground', edge.x - across.x * d, edge.z - across.z * d) as Promise<number>))), gNeck = (await A('ground', neck.x, neck.z)) as number
ok(gEdge < 1 && gNeck - gEdge > 3, `1. the crust is gone at the border (ground ${gEdge.toFixed(1)} m, the deep floor; neighbouring land reads up to ${gLip.toFixed(1)} m)`)
ok(gNeck - gEdge > 3, `1. the neck is land (${gNeck.toFixed(1)} m) beside the deep (${gEdge.toFixed(1)} m)`)

// 2. into the void with no crossing used: the last waymark (Greg's stone)
const startX = leg2.x, startZ = leg2.z   // the -u side, on land just out of the lip (the game's field)
await A('tp', startX, startZ, yawTo(across.x, across.z)); await holds(leg2, '2.'); await A('look', yawTo(across.x, across.z), -0.55); await sleep(2500)
await shot('void-edge')
await A('look', yawTo(across.x, across.z), -0.15); await sleep(500)
await p.keyboard.down('KeyW')
const fell = (await waitFor(clk, async () => { const s = await st(); return near(s, GREG_WAYMARK.x, GREG_WAYMARK.z, 10) }, { gameS: 200, capRealS: 900, pollMs: 700 })).ok
await p.keyboard.up('KeyW')
ok(fell, `2. walking into the void falls: no crossing used, so the keeper is set down at the last waymark (${JSON.stringify(await st())})`)
await sleep(4000)

// 3. across the neck: from the -u side to the +u side on foot (u = the way across)
await p.mouse.click(480, 300)
const D = VOID_HALF + 8
await A('tp', neck.x - across.x * D, neck.z - across.z * D, yawTo(across.x, across.z)); await A('look', yawTo(across.x, across.z), -0.1); await sleep(2000)
await shot('neck')
await p.keyboard.down('KeyW')
const crossed = (await waitFor(clk, async () => { const s = await st(); const d = Math.hypot(s.px - neck.x, s.pz - neck.z); return side(s.px, s.pz) === 1 && d > 10 && d < 60 }, { gameS: 200, capRealS: 900, pollMs: 700 })).ok
await p.keyboard.up('KeyW')
const sc = await st()
ok(crossed, `3. walking across the crossing works: the keeper ends on the far side (${sc.px.toFixed(1)}, ${sc.pz.toFixed(1)}; neck ${neck.x}, ${neck.z})`)

// 4. then into the void beside the neck, from the far side: set down at the crossing, not at Greg's stone
await A('tp', leg4.x, leg4.z, yawTo(-across.x, -across.z)); await holds(leg4, '4.'); await A('look', yawTo(-across.x, -across.z), -0.15); await sleep(2000)
await p.keyboard.down('KeyW')
const back = (await waitFor(clk, async () => near(await st(), neck.x, neck.z, 9), { gameS: 200, capRealS: 900, pollMs: 700 })).ok
await p.keyboard.up('KeyW')
const s4 = await st()
ok(back && !near(s4, GREG_WAYMARK.x, GREG_WAYMARK.z, 30), `4. over the edge again: set down at the crossing just used (${s4.px.toFixed(1)}, ${s4.pz.toFixed(1)}; neck ${neck.x}, ${neck.z})`)
await shot('after-fall')
ok(errs.length === 0, `5. 0 page errors${errs.length ? ': ' + errs.join(' | ') : ''}`)
await br.close()
console.log(fails ? `FAIL ${fails}` : 'ALL PASS')
process.exit(fails ? 1 : 0)
