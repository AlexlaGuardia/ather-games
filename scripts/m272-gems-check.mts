// ── BETA M272 gems: the four GEM mining nodes drawn as their built models (node-gems.ts), on prod. EDESK only (never the box browser).
// PART A (anonymous, a fresh browser context, every non-GET to the site aborted so nothing leaves the browser): the context's own
//   mined store (localStorage 'open.mined.v1', what prospecting.ts mineCommit writes after a mine) is seeded before load:
//   one node of each kind worked (its timer far off) and one Dinloid on a timer that runs out during the run. At each kind's spot
//   window.__nodeGems.drawn() must list that kind drawn as the model (full ones at dep 0), the worked node at dep 1 (stubs);
//   the timed Dinloid reads dep 1 while cut, then 0 once its timer ends (regrown). 0 page errors.
// PART B (--gauge, owner, read only): the M283 gauge at the densest gem spot (w-5_-2, 43 gems inside the 230 m ring) @1280:
//   median calls / tris and the gem rows of __ather.breakdown(). `--gauge-only` runs only this (the before reading).
//   [OWNER_KEY=...] npx tsx scripts/m272-gems-check.mts [--url https://ather.games] [--gl d3d12] [--gauge] [--gauge-only] [--shot out.jpg]
// Spots + ids from the tile parse (game coords = tile * 1000 + local), outcrop nodes first (a grid node can sit in a cloud void).
import puppeteer, { type Page } from 'puppeteer-core'
import { dismissStartCard } from './lib/start-card.mts'
const flag = (n: string, d: string) => { const i = process.argv.indexOf(n); return i > 0 ? process.argv[i + 1] : d }
const url = flag('--url', 'https://ather.games').replace(/\/$/, ''), gl = flag('--gl', 'd3d12'), KEY = process.env.OWNER_KEY ?? ''
const gaugeOnly = process.argv.includes('--gauge-only'), doGauge = gaugeOnly || process.argv.includes('--gauge'), shot = flag('--shot', '')
const sleep = (ms: number) => new Promise(r => setTimeout(r, ms))
let pass = 0; const fails: string[] = []; const errs: string[] = []; let blocked = 0
const ok = (c: boolean, m: string) => { if (c) { pass++; console.log('  ok  ', m) } else { fails.push(m); console.log('  FAIL', m) } }
const until = async (f: () => Promise<boolean>, ms: number) => { const t = Date.now() + ms; while (Date.now() < t) { if (await f().catch(() => false)) return true; await sleep(1000) } return false }
const glArgs = gl === 'd3d12' ? ['--use-gl=angle', '--use-angle=gl-egl', '--ignore-gpu-blocklist', '--enable-gpu-rasterization'] : ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader']
const glEnv = gl === 'd3d12' ? { ...process.env, GALLIUM_DRIVER: 'd3d12', LD_LIBRARY_PATH: ['/usr/lib/wsl/lib', process.env.LD_LIBRARY_PATH].filter(Boolean).join(':') } : process.env
const med = (v: number[]) => { const s = [...v].sort((a, b) => a - b); return s[Math.floor(s.length / 2)] ?? 0 }

// each kind: where to stand, the nodes seeded as worked (any one drawn is enough)
const SPOTS: { kind: string; name: string; at: [number, number]; worked: string[] }[] = [
  { kind: 'water', name: 'Aqual', at: [150, -545], worked: ['w0_-1:o-1_-10', 'w0_-1:c4'] },
  { kind: 'violet', name: 'Fuli', at: [-585, 220], worked: ['w-1_0:o-10_3'] },
  { kind: 'storm', name: 'Rhyloid', at: [-1010, -2400], worked: ['w-1_-2:o-17_-42', 'w-1_-2:c1'] },
  { kind: 'earth', name: 'Dinloid', at: [-330, 1520], worked: ['w0_2:o-6_25'] },
]
const REGROW_ID = 'w0_2:c0', REGROW_S = 330   // the timed Dinloid (by the earth spot): its timer ends this long after the seed
const LONG = 9 * 60_000                        // a worked node's timer left (under every gem's reset, so it reads as cut)

async function launch() { return puppeteer.launch({ env: glEnv as Record<string, string>, protocolTimeout: 600000, executablePath: process.env.CHROME ?? '/usr/bin/chromium-browser', args: ['--no-sandbox', '--disable-dev-shm-usage', '--mute-audio', ...glArgs] }) }
async function page(br: Awaited<ReturnType<typeof launch>>, vw: number, vh: number) {
  const ctx = await br.createBrowserContext(), p = await ctx.newPage()
  p.on('pageerror', e => errs.push(String(e).slice(0, 200)))
  await p.setRequestInterception(true)
  p.on('request', r => { const u = r.url(); if (r.method() !== 'GET' && u.startsWith(url) && !u.includes('/owner')) { blocked++; r.abort() } else r.continue() })
  await p.setViewport({ width: vw, height: vh })
  await p.evaluateOnNewDocument('window.__name = (f) => f')
  await p.evaluateOnNewDocument(() => localStorage.setItem('ather:shimmer:birthRune', 'star'))
  return p
}
const goTo = async (p: Page, x: number, z: number, settle = 15000) => {
  await p.evaluate((X, Z) => { const g = (window as any).__ather; g.pin?.(false); g.tp(X, Z, 0) }, x, z)
  await sleep(settle)
  await p.evaluate((X, Z) => { const g = (window as any).__ather; g.tp(X, Z, 0); g.pin?.(true) }, x, z)
  await sleep(3000)
}
const drawn = (p: Page) => p.evaluate(() => (window as any).__nodeGems?.drawn?.() ?? null) as Promise<{ id: string; dep: number; kind: string }[] | null>

const br = await launch()
try {
  if (!gaugeOnly) {
    console.log('PART A: the four gems, modelled; worked = stubs; regrow (anonymous, read only)')
    const p = await page(br, 1280, 720)   // desktop only (Alex 11-30, M305): 1280 is the matrix
    await p.goto(`${url}/shimmer/open/ather?hour=13&waymark=greg`, { waitUntil: 'load', timeout: 240000 })
    ok(await until(() => p.evaluate(() => (window as any).__ather?.zone?.() === 'wilds'), 240000), 'in the Wilds')
    await sleep(6000); await dismissStartCard(p, 30000).catch(() => false)
    ok(await p.evaluate(() => !!(window as any).__nodeGems), 'the gem probe is live (node-gems build on prod)')
    // DISCOVER: the live layer can place a kind's nodes elsewhere than the committed parse: at each spot take what is drawn; a kind
    // whose listed ids are not drawn works its first drawn one instead; the regrow node = a spare full Aqual
    let regrowId = REGROW_ID, regrowSpot = SPOTS[3]
    for (const S of SPOTS) {
      await goTo(p, ...S.at)
      await until(async () => ((await drawn(p)) ?? []).some(t => t.kind === S.kind), 90000)
      const ids = ((await drawn(p)) ?? []).filter(t => t.kind === S.kind).map(t => t.id)
      if (ids.length && !ids.some(id => S.worked.includes(id))) S.worked = [ids[0]]
      const spare = ids.filter(id => !S.worked.includes(id))
      if (S.kind === 'water' && spare.length) { regrowId = spare[0]; regrowSpot = S }
      console.log(`  discover ${S.name}: ${ids.length} drawn; working ${S.worked.join(',')}`)
    }
    // SEED the context's own mined store (what a mine writes), then reload so prospecting reads it
    const seedAt = Date.now()
    await p.evaluate((ids: string[], regrow: string, at: number, long: number, rs: number) => {
      const m: Record<string, number> = {}; for (const id of ids) m[id] = at + long; m[regrow] = at + rs * 1000
      localStorage.setItem('open.mined.v1', JSON.stringify(m))
    }, SPOTS.flatMap(s => s.worked), regrowId, seedAt, LONG, REGROW_S)
    await p.reload({ waitUntil: 'load', timeout: 240000 })
    ok(await until(() => p.evaluate(() => (window as any).__ather?.zone?.() === 'wilds'), 240000), 'reloaded into the Wilds with the seeded store')
    await sleep(6000); await dismissStartCard(p, 30000).catch(() => false)
    for (const S of SPOTS) {
      await goTo(p, ...S.at)
      // a far hop streams new tiles in: wait (up to 90 s) until this kind is drawn before reading
      await until(async () => ((await drawn(p)) ?? []).some(t => t.kind === S.kind), 90000)
      const d = (await drawn(p)) ?? [], mine = d.filter(t => t.kind === S.kind), w = mine.filter(t => S.worked.includes(t.id))
      const full = mine.filter(t => !S.worked.includes(t.id) && t.id !== regrowId)
      console.log(`  ${S.name} at (${S.at}): ${mine.length} drawn as the model (${full.filter(t => t.dep === 0).length} full), worked ${w.map(t => `${t.id}=${t.dep.toFixed(2)}`).join(' ') || 'none drawn'}`)
      ok(mine.length >= 1, `${S.name}: found near and drawn as the model (${mine.length})`)
      ok(w.length >= 1 && w.every(t => t.dep > 0.99), `${S.name}: the worked node reads DEPLETED (stubs, dep 1): ${w.map(t => t.dep.toFixed(2)).join(',')}`)
      ok(full.every(t => t.dep === 0), `${S.name}: every unworked one stands full (${full.length})`)
      ok(d.every(t => t.dep >= 0 && t.dep <= 1), `${S.name}: every drawn gem carries a depleted amount 0..1`)
      if (shot) await p.screenshot({ path: shot.replace(/(\.\w+)$/, `-${S.kind}$1`) as `${string}.jpg`, type: 'jpeg', quality: 80 })
    }
    // the timed node: cut while its timer runs, regrown (dep 0) once it ends
    await goTo(p, ...regrowSpot.at)
    await until(async () => ((await drawn(p)) ?? []).some(t => t.id === regrowId), 60000)
    const before = (await drawn(p))?.find(t => t.id === regrowId)
    const leftS = (seedAt + REGROW_S * 1000 - Date.now()) / 1000
    console.log(`  timed ${regrowSpot.name} ${regrowId}: dep ${before?.dep ?? 'not drawn'} with ${leftS.toFixed(0)} s left`)
    ok(!!before && (leftS < 30 || before.dep > 0.99), `regrow: the timed node is drawn and still cut (${before?.dep}, ${leftS.toFixed(0)} s left)`)
    if (leftS > 0) await sleep(leftS * 1000 + 4000)
    const after = (await drawn(p))?.find(t => t.id === regrowId)
    ok(!!after && after.dep === 0, `regrow: once its timer ends it stands full again (dep ${after?.dep})`)
    if (shot) await p.screenshot({ path: shot.replace(/(\.\w+)$/, `-regrown$1`) as `${string}.jpg`, type: 'jpeg', quality: 80 })
    await p.browserContext().close()
  }
  if (doGauge) {
    console.log('PART B: M283 gauge @1280 at the densest gem spot (owner, read only)')
    if (!KEY) throw new Error('--gauge needs OWNER_KEY')
    const p = await page(br, 1280, 720)
    await p.goto(`${url}/owner?key=${encodeURIComponent(KEY)}`, { waitUntil: 'domcontentloaded', timeout: 120000 })
    await p.goto(`${url}/shimmer/open/ather?hour=13&waymark=greg`, { waitUntil: 'load', timeout: 240000 })
    ok(await until(() => p.evaluate(() => (window as any).__ather?.zone?.() === 'wilds'), 240000), 'gauge: in the Wilds')
    await sleep(6000); await dismissStartCard(p, 30000).catch(() => false)
    await goTo(p, -4920, -2320, 25000)
    await until(async () => ((await drawn(p)) ?? []).length >= 20, 120000)   // the far hop streams the tiles in
    const gauge = () => p.evaluate(() => { const g = document.querySelector('[data-perf-gauge]') as HTMLElement | null; if (!g) return null; const d = g.dataset; return { fps: +(d.fps || 0), calls: +(d.calls || 0), tris: +(d.tris || 0) } })
    await p.keyboard.press('Backquote')
    ok(await until(async () => ((await gauge())?.calls ?? 0) > 0, 30000), 'gauge on')
    await sleep(5000)
    const s: { fps: number; calls: number; tris: number }[] = []
    for (let t = 0; t < 12; t++) { await sleep(1000); const g = await gauge(); if (g?.calls) s.push(g) }
    const gems = ((await drawn(p)) ?? []).length
    console.log(`  READING gems (-4920,-2320) 1280 [${gl}]: calls ${med(s.map(x => x.calls))} · tris ${med(s.map(x => x.tris))} · fps ${med(s.map(x => x.fps)).toFixed(1)} · gems drawn as models ${gems}`)
    const b = await p.evaluate(() => (window as any).__ather?.breakdown?.(2))
    if (b) [...b.byGeometry].sort((a: any, c: any) => c.tris - a.tris).slice(0, 10).forEach((x: any) => console.log(`    ${String(x.calls).padStart(4)} calls ${String(x.tris).padStart(8)} tris  ${x.key}`))
    if (shot) await p.screenshot({ path: shot.replace(/(\.\w+)$/, `-gauge$1`) as `${string}.jpg`, type: 'jpeg', quality: 80 })
  }
  ok(errs.length === 0, `0 page errors (${errs.length}) ${errs.slice(0, 3).join(' | ')}`)
  console.log(`  (read only: ${blocked} writes aborted in the browser)`)
} catch (e) { fails.push(String(e)); console.log('  FAIL', String(e)) }
await br.close()
console.log(fails.length ? `\nFAILED ${fails.length}: ${fails.join('; ')}` : `\nALL PASS (${pass})`); process.exit(fails.length ? 1 : 0)
