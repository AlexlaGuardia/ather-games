// ── BETA M272 starwillow: the model NEAR, trunk + weep cone FAR, on prod (EDESK: never render the Wilds in the box browser) ──
// READ ONLY: every non-GET request to the site is aborted in the browser (owner login aside), so nothing reaches a save.
// In the springs of the start tile (willow country: ~150 starwillows within 67 m, 300+ inside the 230 m draw ring) the model draws only near
// (NODE_NEAR_R 80 m + a 12 m relay): __nodeTrees.drawn() lists the modelled trees drawn as a model, each with its pruned amount (all
// full here: nothing is pruned, read only). Spots from the tile parse (first-wilds local, densest willow 67 m discs).
//   OWNER_KEY=... npx tsx scripts/m272-starwillow-check.mts [--url https://ather.games] [--gl d3d12] [--shot out.jpg]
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
  // M446 s8: the v1 spots (-360,-170) / (0,-340) are STALE on v2 ather2 (first-wilds holds 0 starwillow: all Goldwood). Re-picked from the v2
  // parse (relief OFF, as the game) = densest willow discs: w-1_-2 173 within 67 m / ~549 in the 230 m ring, w-1_-3 164 / ~436,
  // each 4 m clear of any trunk (a travel onto a trunk solid lands at Greg's stone). Asserts unchanged.
  for (const [x, z] of [[-1223, -1965], [-1381, -2665]]) {
    await wildsAt(p, x, z, { yaw: 0, pin: true })   // the game's travel streams the tile first (a bare far tp fell home to the Glade)
    await sleep(4000)
    const d = await p.evaluate(() => { const all = (window as any).__nodeTrees?.drawn?.() ?? []; const sw = all.filter((t: any) => t.kind === 'starwillow')
      return { sw: sw.length, swFull: sw.filter((t: any) => t.dep === 0).length, deps: sw.every((t: any) => t.dep >= 0 && t.dep <= 1) } })
    const calls = await p.evaluate(() => (window as any).__ather?.calls?.() ?? -1)
    console.log(`  at (${x},${z}): starwillow models ${d.sw} (full ${d.swFull}), ${calls} draw calls`)
    ok(d.sw >= 20, `(${x},${z}): starwillows draw as the model near (${d.sw})`)
    ok(d.sw < 250, `(${x},${z}): only NEAR starwillows are models (${d.sw} < 250; 300+ stand in the 230 m ring)`)
    ok(d.deps, `(${x},${z}): every drawn starwillow carries a pruned amount 0..1`)
    const shot = flag('--shot', ''); if (shot) await p.screenshot({ path: shot.replace(/(\.\w+)$/, `-${x}_${z}$1`) as `${string}.jpg`, type: 'jpeg', quality: 80 })
  }
  ok(errs.length === 0, `0 page errors (${errs.length}) ${errs.slice(0, 3).join(' | ')}`)
  console.log(`  (read only: ${blocked} writes aborted in the browser)`)
} catch (e) { fails.push(String(e)); console.log('  FAIL', String(e)) }
await br.close()
console.log(fails.length ? `\nFAILED ${fails.length}: ${fails.join('; ')}` : `\nALL PASS (${pass})`); process.exit(fails.length ? 1 : 0)
