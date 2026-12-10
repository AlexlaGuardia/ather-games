// ── BETA M525 (world-M525 12-10, Alex playtest: "the trees ... are kinda just growing everywhere.. can we keep them off anywhere the
// paths were painted"): NO WILDS TREE ON A PAINTED PATH, on prod ─────────────────────────────────────────────────────────────────────
// Reads Alex's PUBLISHED paint layer (/shimmer/open/wilds-edits?map=ather2, gpaint cells with a path code) the page itself reads, then
// stands the keeper at Brightstead's plaza + the centre of the N biggest painted clusters across the Wilds (wildsAt), waits (game
// time) until the game holds trees there (window.__wildsNodes, the live WildsWorld.treesNear) and ASSERTS:
//   A  0 tree trunks within MARGIN (1.5 m) of a painted path cell's edge, over every spot (the trees the game stands, not a model)
//   B  non-vacuous: trees were read at >= 3 spots, and >= 1 spot sampled painted cells inside its radius
//   C  0 page errors
// READ (not asserted): per spot the trees on/near paint vs off it; the before/after OFF-path counts are compared by hand (ids still
// count, so an off-path tree never moves or vanishes).
// LOOK: one painted Brightstead street (the first on-path tree the run finds near the plaza, or --shot x,z,yaw) into --out.
// Before M525: Wilds trees stand on Alex's painted streets -> A FAILS. Wilds = EliteDesk only (tools/edesk-check.sh).
//   npx tsx scripts/m525-trees-off-paths-check.mts [--url https://ather.games] [--out docs/looks/m525-2026-12-10] [--tag before|after] [--spots 5] [--shot x,z,yaw]
import puppeteer from 'puppeteer-core'
import { mkdirSync } from 'fs'
import { dismissStartCard } from './lib/start-card.mts'
import { wildsAt } from './lib/wilds-tp.mts'
import { installGameClock, waitFor } from './lib/game-time.mts'
const flag = (n: string, d: string) => { const i = process.argv.indexOf(n); return i > 0 ? process.argv[i + 1] : d }
const url = flag('--url', 'https://ather.games').replace(/\/$/, ''), tag = flag('--tag', 'after'), NSPOTS = +flag('--spots', '5')
const out = flag('--out', 'docs/looks/m525-2026-12-10'); mkdirSync(out, { recursive: true })
const shotArg = flag('--shot', '')
const MARGIN = 1.5, R = 120, CELL = 2
const sleep = (ms: number) => new Promise(r => setTimeout(r, ms))
const fails: string[] = []; const ok = (c: boolean, m: string) => { console.log(c ? '  ok  ' : '  FAIL', m); if (!c) fails.push(m) }
const errs: string[] = []
const TUT = { v: 1, live: false, greg: { welcome: true, moglins: true, spirits: true, wilds: true }, heard: ['otto', 'tess', 'bonn', 'fennel'], gifts: ['grimoire', 'spike', 'pruner', 'seeds', 'bait', 'rinquest'], b2: 'accepted', baitDay: null }
const PLAZA = { x: -510, z: 125 }

// ── the published paint: path cells (high nibble) ──
const ed = await (await fetch(`${url}/shimmer/open/wilds-edits?map=ather2`, { cache: 'no-store' } as RequestInit)).json() as { gpaint?: Record<string, number> }
const path = new Set<string>()
for (const [k, v] of Object.entries(ed.gpaint ?? {})) if ((v >> 4) & 15) path.add(k)
console.log(`  READING published paint: ${Object.keys(ed.gpaint ?? {}).length} cells, ${path.size} path cells`)
ok(path.size > 0, 'the published layer has painted path cells')
const cellOf = (v: number) => Math.floor(v / CELL)
/** distance from (x, z) to the nearest painted path cell's rect, if within r (else Infinity) */
function pathDist(x: number, z: number, r: number): number {
  let best = Infinity
  for (let j = cellOf(z - r); j <= cellOf(z + r); j++) for (let i = cellOf(x - r); i <= cellOf(x + r); i++) {
    if (!path.has(`${i}_${j}`)) continue
    const dx = Math.max(i * CELL - x, 0, x - (i + 1) * CELL), dz = Math.max(j * CELL - z, 0, z - (j + 1) * CELL)
    best = Math.min(best, Math.hypot(dx, dz))
  }
  return best <= r ? best : Infinity
}
// spots: Brightstead's plaza + the painted cell nearest the centroid of each of the N biggest 500 m clusters
const clusters = new Map<string, { n: number; sx: number; sz: number; cells: [number, number][] }>()
for (const k of path) {
  const [i, j] = k.split('_').map(Number), x = (i + 0.5) * CELL, z = (j + 0.5) * CELL, ck = `${Math.floor(x / 500)},${Math.floor(z / 500)}`
  const c = clusters.get(ck) ?? { n: 0, sx: 0, sz: 0, cells: [] }; c.n++; c.sx += x; c.sz += z; c.cells.push([x, z]); clusters.set(ck, c)
}
const spots: { name: string; x: number; z: number }[] = [{ name: 'brightstead-plaza', ...PLAZA }]
for (const [ck, c] of [...clusters].sort((a, b) => b[1].n - a[1].n).slice(0, NSPOTS)) {
  const mx = c.sx / c.n, mz = c.sz / c.n
  const [x, z] = c.cells.reduce((a, b) => (Math.hypot(b[0] - mx, b[1] - mz) < Math.hypot(a[0] - mx, a[1] - mz) ? b : a))
  if (Math.hypot(x - PLAZA.x, z - PLAZA.z) < R) continue
  spots.push({ name: `cluster ${ck} (${c.n} cells)`, x, z })
}

const glArgs = ['--use-gl=angle', '--use-angle=gl-egl', '--ignore-gpu-blocklist', '--enable-gpu-rasterization']
const glEnv = { ...process.env, GALLIUM_DRIVER: 'd3d12', LD_LIBRARY_PATH: ['/usr/lib/wsl/lib', process.env.LD_LIBRARY_PATH].filter(Boolean).join(':') }
const br = await puppeteer.launch({ env: glEnv as Record<string, string>, protocolTimeout: 600000, executablePath: process.env.CHROME ?? '/usr/bin/chromium-browser', args: ['--no-sandbox', '--disable-dev-shm-usage', '--mute-audio', ...glArgs] })
try {
  const p = await (await br.createBrowserContext()).newPage()
  p.on('pageerror', e => errs.push(String(e).slice(0, 200)))
  await p.setViewport({ width: 1280, height: 800 })
  await p.evaluateOnNewDocument('window.__name = (f) => f')
  await p.evaluateOnNewDocument((tut: unknown) => { localStorage.setItem('ather:shimmer:birthRune', 'star'); localStorage.setItem('open.tutorial.v1', JSON.stringify(tut)) }, TUT)
  const clk = await installGameClock(p)
  await p.goto(`${url}/shimmer/open/ather?spine=0&hour=11&home=1`, { waitUntil: 'load', timeout: 240000 })
  await p.waitForFunction(() => !!(window as any).__ather?.state, { timeout: 240000 }); await sleep(3000)
  await dismissStartCard(p, 30000).catch(() => false)
  type T = { id: string; x: number; z: number; kind: string }
  let onTotal = 0, offTotal = 0, read = 0, painted = 0, shot: { x: number; z: number; yaw: number } | null = null
  for (const s of spots) {
    try { await wildsAt(p, s.x, s.z, { pin: true, settle: 8000 }) } catch (e) { console.log(`  (spot ${s.name} (${s.x.toFixed(0)}, ${s.z.toFixed(0)}): no landing: ${String(e).slice(0, 120)}; skipped)`); continue }
    const near = () => p.evaluate((x: number, z: number, r: number) => ((window as any).__wildsNodes?.(x, z, r)?.trees ?? []) as T[], s.x, s.z, R)
    await waitFor(clk, async () => (await near()).length > 0, { gameS: 20, capRealS: 180 }).catch(() => null)
    await sleep(3000)
    const trees = (await near()).filter(t => Math.hypot(t.x - s.x, t.z - s.z) <= R)
    let cellsIn = 0
    for (const k of path) { const [i, j] = k.split('_').map(Number); if (Math.hypot((i + 0.5) * CELL - s.x, (j + 0.5) * CELL - s.z) <= R) cellsIn++ }
    const on = trees.filter(t => pathDist(t.x, t.z, MARGIN) <= MARGIN)
    const offN = trees.length - on.length
    console.log(`  READING ${s.name} @ (${s.x.toFixed(0)}, ${s.z.toFixed(0)}) r${R}: ${trees.length} trees, ${on.length} on/within ${MARGIN} m of paint, ${offN} off it; ${cellsIn} painted cells in range`
      + (on.length ? `; e.g. ${on.slice(0, 3).map(t => `${t.id} (${t.x.toFixed(1)}, ${t.z.toFixed(1)}) d${pathDist(t.x, t.z, MARGIN).toFixed(2)}`).join(', ')}` : ''))
    if (trees.length) read++; if (cellsIn) painted++
    onTotal += on.length; offTotal += offN
    if (s.name === 'brightstead-plaza' && on.length && !shot) { const t = on.sort((a, b) => Math.hypot(a.x - s.x, a.z - s.z) - Math.hypot(b.x - s.x, b.z - s.z))[0]; shot = { x: t.x, z: t.z, yaw: 0 } }
  }
  console.log(`  READING TOTAL: ${onTotal} trees on/near paint, ${offTotal} off it (${read} spots read)`)
  ok(onTotal === 0, `A: 0 Wilds trees within ${MARGIN} m of a painted path (got ${onTotal})`)
  ok(read >= 3 && painted >= 1, `B: non-vacuous: trees read at ${read} spots (>= 3), painted cells in range at ${painted} (>= 1)`)
  // ── the look: one painted Brightstead street ──
  if (shotArg) { const [x, z, yaw] = shotArg.split(',').map(Number); shot = { x, z, yaw } }
  if (shot) {
    console.log(`  SHOT spot --shot ${shot.x.toFixed(1)},${shot.z.toFixed(1)},${shot.yaw}`)
    const bx = shot.x + Math.sin(shot.yaw) * 14, bz = shot.z + Math.cos(shot.yaw) * 14
    await wildsAt(p, bx, bz, { pin: true, yaw: shot.yaw, settle: 8000 }).catch(e => console.log(`  (shot landing: ${String(e).slice(0, 120)})`))
    await p.evaluate((yaw: number) => (window as any).__ather.look?.(yaw, -0.12), shot.yaw); await sleep(4000)
    await p.screenshot({ path: `${out}/${tag}-brightstead-street.jpg`, type: 'jpeg', quality: 80 })
    console.log(`  LOOK ${out}/${tag}-brightstead-street.jpg`)
  } else console.log('  (no on-path tree near the plaza and no --shot: no look taken)')
  ok(errs.length === 0, `C: 0 page errors (${errs.length}${errs.length ? ': ' + errs.slice(0, 2).join(' | ') : ''})`)
} finally { await br.close() }
console.log(fails.length ? `FAIL ${fails.length}` : 'ALL PASS'); process.exit(fails.length ? 1 : 0)
