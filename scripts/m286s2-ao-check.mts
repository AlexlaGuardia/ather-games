// ── BETA M286 s2: BAKED AO, SEEN (shared/bake-ao.ts) ────────────────────────────────────────────────────────────────────────
// Hour 13, the third-person test view, each zone twice: ?ao=0 (as built before) and the default (the warm contact shade baked in).
//   1. default: the bake ran (window.__bakeAO strength = AO_STRENGTH, n > 0 geometries); ?ao=0: it did not (no __bakeAO)
//   2. --owner: the Backquote gauge both ways: tris the same (colour only), calls within the scene's own jitter
//   3. 0 page errors.  Shots: <zone>-ao0 / <zone>-ao (the look call: Alex picks the strength)
//   npx tsx scripts/m286s2-ao-check.mts [--url https://ather.games] [--owner] [--wilds 0|1] [--glade 0|1] [--gl swiftshader|d3d12] [--vw 1280] [--out dir]
import puppeteer from 'puppeteer-core'
import { mkdirSync } from 'fs'
import { dismissStartCard } from './lib/start-card.mts'
const flag = (n: string, d: string) => { const i = process.argv.indexOf(n); return i > 0 ? process.argv[i + 1] : d }
const url = flag('--url', 'https://ather.games').replace(/\/$/, ''), out = flag('--out', '/tmp/m286s2-ao'), OWNER = process.argv.includes('--owner')
const wilds = flag('--wilds', '0') === '1', glade = flag('--glade', '1') === '1', gl = flag('--gl', 'swiftshader'), VW = Number(flag('--vw', '1280'))
const AO_STRENGTH = 0.55   // shared/bake-ao.ts (this check reads the page, not the module)
mkdirSync(out, { recursive: true })
const KEY = process.env.OWNER_KEY ?? ''
if (OWNER && !KEY) { console.log('FAIL --owner needs OWNER_KEY'); process.exit(1) }
const sleep = (ms: number) => new Promise(r => setTimeout(r, ms))
let pass = 0; const fails: string[] = []; const errs: string[] = []
const ok = (c: boolean, m: string) => { if (c) { pass++; console.log('  ok  ', m) } else { fails.push(m); console.log('  FAIL', m) } }
const until = async (f: () => Promise<boolean>, ms: number) => { const t = Date.now() + ms; while (Date.now() < t) { if (await f().catch(() => false)) return true; await sleep(1000) } return false }
const TUT = { v: 1, live: false, greg: { welcome: true, moglins: true, spirits: true, wilds: true }, heard: ['otto', 'tess', 'bonn', 'fennel'], gifts: ['grimoire', 'spike', 'pruner', 'seeds', 'bait', 'rinquest'], b2: 'accepted', baitDay: null, m70: 'none', m70node: null, m70side: 'none', folded: true }
const glArgs = gl === 'd3d12' ? ['--use-gl=angle', '--use-angle=gl-egl', '--ignore-gpu-blocklist', '--enable-gpu-rasterization'] : ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader']
const glEnv = gl === 'd3d12' ? { ...process.env, GALLIUM_DRIVER: 'd3d12', LD_LIBRARY_PATH: ['/usr/lib/wsl/lib', process.env.LD_LIBRARY_PATH].filter(Boolean).join(':') } : process.env
const br = await puppeteer.launch({ env: glEnv as Record<string, string>, protocolTimeout: 600000, executablePath: process.env.CHROME ?? '/usr/bin/chromium-browser', args: ['--no-sandbox', '--disable-dev-shm-usage', '--mute-audio', ...glArgs] })
const med = (v: number[]) => { const s = [...v].sort((a, b) => a - b); return s[Math.floor(s.length / 2)] ?? 0 }
const READ: Record<string, { calls: number; tris: number; fps: number }> = {}
async function run(ao: boolean) {
  const tag = ao ? 'ao' : 'ao0', q = ao ? '' : '&ao=0'
  const p = await (await br.createBrowserContext()).newPage()
  p.on('pageerror', e => errs.push(`${tag}: ${String(e).slice(0, 200)}`))
  await p.setViewport({ width: VW, height: Math.round(VW * 10 / 16) })
  await p.evaluateOnNewDocument('window.__name = (f) => f')
  await p.evaluateOnNewDocument((tut: unknown) => {
    if (sessionStorage.getItem('m286s2')) return; sessionStorage.setItem('m286s2', '1')
    localStorage.setItem('ather:shimmer:birthRune', 'star')
    localStorage.setItem('open.tutorial.v1', JSON.stringify(tut))
  }, TUT)
  if (OWNER) await p.goto(`${url}/owner?key=${encodeURIComponent(KEY)}`, { waitUntil: 'domcontentloaded', timeout: 120000 })
  const gauge = () => p.evaluate(() => { const g = document.querySelector('[data-perf-gauge]') as HTMLElement | null; if (!g) return null; const d = g.dataset; return { fps: +(d.fps || 0), calls: +(d.calls || 0), tris: +(d.tris || 0) } })
  const readG = async (n: number) => { const s: { fps: number; calls: number; tris: number }[] = []; for (let t = 0; t < n; t++) { await sleep(1000); const g = await gauge(); if (g?.calls) s.push(g) } return { fps: med(s.map(x => x.fps)), calls: med(s.map(x => x.calls)), tris: med(s.map(x => x.tris)) } }
  async function zone(label: string, v: boolean) {
    await dismissStartCard(p, 30000).catch(() => false)
    // first person, no pin (pin puts the camera at the eye, i.e. inside the third-person keeper's hat), looking a touch down the
    // spawn's own heading so the feet of the trees / rocks / walls ahead are in frame; the same spawn both runs, so the frames match
    await p.evaluate((pt: number) => { const a = (window as any).__ather; a.look?.(a.state().yaw, pt) }, v ? -0.22 : -0.12)
    await sleep(3500)
    const b = await p.evaluate(() => JSON.parse(JSON.stringify((window as any).__bakeAO ?? null))) as { strength: number; n: number } | null
    // a fresh keeper's garden builds none of the baked pieces (no filler / node trees / settlement there): null is right THERE only
    if (ao && label === 'garden') ok(b === null || Math.abs(b.strength - AO_STRENGTH) < 1e-9, `${label} default: ${b ? `baked (strength ${b.strength}, ${b.n} geometries)` : 'no baked pieces in a fresh garden'}`)
    else if (ao) ok(!!b && Math.abs(b.strength - AO_STRENGTH) < 1e-9 && b.n > 0, `${label} default: baked (strength ${b?.strength}, ${b?.n} geometries)`)
    else ok(b === null, `${label} ?ao=0: nothing baked (${JSON.stringify(b)})`)
    await p.screenshot({ path: `${out}/${label}-${tag}.png` })
    if (OWNER) {
      await p.keyboard.press('Backquote')
      ok(await until(async () => ((await gauge())?.calls ?? 0) > 0, 30000), `${label} ${tag}: gauge on`)
      await sleep(2500); const r = await readG(8); READ[`${label}-${tag}`] = r
      console.log(`  READING ${label} ${tag} ${VW} [${gl}]: calls ${r.calls} tris ${r.tris} fps ${r.fps.toFixed(1)}`)
      await p.keyboard.press('Backquote'); await sleep(800)
    }
  }
  await p.goto(`${url}/shimmer/open/ather?spine=0&hour=13&home=1&tune=1${q}`, { waitUntil: 'load', timeout: 240000 })
  await p.waitForFunction(() => !!(window as any).__ather?.state, { timeout: 240000 }); await sleep(3000)
  if ((await p.evaluate(() => (window as any).__ather.zone())) !== 'plot') await p.evaluate(() => (window as any).__ather.travel({ kind: 'plot' }))
  ok(await until(() => p.evaluate(() => (window as any).__ather.zone() === 'plot'), 60000), `${tag}: on the keeper's own plot`)
  await sleep(4000); await zone('garden', true)
  if (glade) {
    await p.evaluate(() => (window as any).__ather.travel({ kind: 'glade' }))
    ok(await until(() => p.evaluate(() => (window as any).__ather.zone() === 'glade'), 120000), `${tag}: in the Glade`)
    await sleep(8000); await zone('glade', false)
  }
  if (wilds) {
    await p.goto(`${url}/shimmer/open/ather?spine=0&hour=13&waymark=greg&tune=1${q}`, { waitUntil: 'load', timeout: 240000 })
    ok(await until(() => p.evaluate(() => (window as any).__ather?.zone?.() === 'wilds'), 240000), `${tag}: in the Wilds`)
    await sleep(8000); await zone('wilds', true)
  }
  await p.close()
}
try { await run(false); await run(true) } catch (e) { ok(false, `crashed: ${String(e).slice(0, 300)}`) }
if (OWNER) for (const z of ['garden', ...(glade ? ['glade'] : []), ...(wilds ? ['wilds'] : [])]) {
  const a = READ[`${z}-ao0`], b = READ[`${z}-ao`]
  // colour only: the same geometry draws. tris within 3% (the scene's own drift: folk walk, culling), calls within 5
  ok(!!a && !!b && a.tris > 0 && Math.abs(a.tris - b.tris) <= 0.03 * a.tris && Math.abs(a.calls - b.calls) <= 5, `${z}: gauge unchanged by the bake (calls ${a?.calls} -> ${b?.calls}, tris ${a?.tris} -> ${b?.tris})`)
}
ok(errs.length === 0, `0 page errors (${errs.length}) ${errs.slice(0, 3).join(' | ')}`)
await br.close()
console.log(`m286s2-ao-check: ${pass} pass, ${fails.length} fail`)
process.exit(fails.length ? 1 : 0)
