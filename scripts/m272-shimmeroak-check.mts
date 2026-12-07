// ── BETA M272 shimmeroak: NEAR / FAR on prod (EDESK: never render the Wilds in the box browser) ──
// READ ONLY: every non-GET request to the site is aborted in the browser (owner login aside), so nothing reaches a save.
// In a thicket (shimmeroak country) the model draws only near (wilds-scene lod 'near', NODE_NEAR_R 80 m + a 12 m relay): the probe
// __nodeTrees.drawn() lists the modelled trees drawn as a model. Without the near/far split a thicket draws ~2000 shimmeroaks as models.
//   OWNER_KEY=... npx tsx scripts/m272-shimmeroak-check.mts [--url https://ather.games] [--gl d3d12]
import puppeteer from 'puppeteer-core'
import { wildsAt } from './lib/wilds-tp.mts'
import { dismissStartCard } from './lib/start-card.mts'
const flag = (n: string, d: string) => { const i = process.argv.indexOf(n); return i > 0 ? process.argv[i + 1] : d }
const url = flag('--url', 'https://ather.games').replace(/\/$/, ''), gl = flag('--gl', 'd3d12'), KEY = process.env.OWNER_KEY ?? ''
const sleep = (ms: number) => new Promise(r => setTimeout(r, ms))
let pass = 0; const fails: string[] = []; const errs: string[] = []; let blocked = 0
const ok = (c: boolean, m: string) => { if (c) { pass++; console.log('  ok  ', m) } else { fails.push(m); console.log('  FAIL', m) } }
const until = async (f: () => Promise<boolean>, ms: number) => { const t = Date.now() + ms; while (Date.now() < t) { if (await f().catch(() => false)) return true; await sleep(1000) } return false }
const glArgs = gl === 'd3d12' ? ['--use-gl=angle', '--use-angle=gl-egl', '--ignore-gpu-blocklist', '--enable-gpu-rasterization'] : ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader']
const glEnv = gl === 'd3d12' ? { ...process.env, GALLIUM_DRIVER: 'd3d12', LD_LIBRARY_PATH: ['/usr/lib/wsl/lib', process.env.LD_LIBRARY_PATH].filter(Boolean).join(':') } : process.env
const br = await puppeteer.launch({ env: glEnv as Record<string, string>, protocolTimeout: 600000, executablePath: process.env.CHROME ?? '/usr/bin/chromium-browser', args: ['--no-sandbox', '--disable-dev-shm-usage', '--mute-audio', ...glArgs] })
try {
  if (!KEY) throw new Error('needs OWNER_KEY')
  const ctx = await br.createBrowserContext(), p = await ctx.newPage()
  p.on('pageerror', e => errs.push(String(e).slice(0, 200)))
  await p.setRequestInterception(true)
  p.on('request', r => { const u = r.url(); if (r.method() !== 'GET' && u.startsWith(url) && !u.includes('/owner')) { blocked++; r.abort() } else r.continue() })
  await p.setViewport({ width: 1280, height: 720 })
  await p.evaluateOnNewDocument('window.__name = (f) => f')
  await p.evaluateOnNewDocument(() => localStorage.setItem('ather:shimmer:birthRune', 'star'))
  await p.goto(`${url}/owner?key=${encodeURIComponent(KEY)}`, { waitUntil: 'domcontentloaded', timeout: 120000 })
  await p.goto(`${url}/shimmer/open/ather?spine=0&hour=13&waymark=greg`, { waitUntil: 'load', timeout: 240000 })
  ok(await until(() => p.evaluate(() => (window as any).__ather?.zone?.() === 'wilds'), 240000), 'in the Wilds')
  await sleep(6000); await dismissStartCard(p, 30000).catch(() => false)
  // M446 s8: the v1 spots (10,210) / (60,260) are STALE on v2 ather2 (first-wilds holds 0 shimmeroak: all Goldwood). Re-picked from the v2 parse
  // (relief OFF, as the game; tiles centred on tile*1000): thickets of the old shape, w1_-1 168 within 67 m / ~1500 in the 230 m ring,
  // w2_0 171 / ~1840, each 4 m clear of any trunk (a travel onto a trunk solid lands at Greg's stone). Asserts unchanged.
  for (const [x, z] of [[1289, -1293], [2032, -502]]) {
    await wildsAt(p, x, z, { yaw: 0, pin: true })   // the game's travel streams the tile first (a bare far tp fell home to the Glade)
    await sleep(4000)
    const d = await p.evaluate(() => { const all = (window as any).__nodeTrees?.drawn?.() ?? []; const so = all.filter((t: any) => t.kind === 'shimmeroak'), gw = all.filter((t: any) => t.kind === 'goldwood')
      return { so: so.length, gw: gw.length, soFull: so.filter((t: any) => t.dep === 0).length } })
    console.log(`  at (${x},${z}): shimmeroak models ${d.so} (full ${d.soFull}), goldwood models ${d.gw}`)
    ok(d.so > 0, `(${x},${z}): shimmeroaks draw as the model near (${d.so})`)
    // 11-30 sweep: the bound scales with the near ring's AREA. 450 was set at NODE_NEAR_R 55 + 12 m relay = 67 m; cb6481db moved it to 80 + 12 = 92 m
    // (comment updated, bound not): 450 x (92/67)^2 = 850, still far under the ~2000 a model-everywhere 230 m ring would draw
    const NEAR_MAX = Math.round(450 * (92 / 67) ** 2)
    ok(d.so < NEAR_MAX, `(${x},${z}): only NEAR shimmeroaks are models (${d.so} < ${NEAR_MAX}; a 230 m ring of thicket is ~2000)`)
  }
  ok(errs.length === 0, `0 page errors (${errs.length}) ${errs.slice(0, 3).join(' | ')}`)
  console.log(`  (read only: ${blocked} writes aborted in the browser)`)
} catch (e) { fails.push(String(e)); console.log('  FAIL', String(e)) }
await br.close()
console.log(fails.length ? `\nFAILED ${fails.length}: ${fails.join('; ')}` : `\nALL PASS (${pass})`); process.exit(fails.length ? 1 : 0)
