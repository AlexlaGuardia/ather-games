// ── BETA M272 dawnwood: ONE model out to the fog (no near/far: <= ~72 inside the draw ring), on prod (EDESK: never the box browser) ──
// READ ONLY: every non-GET request to the site is aborted in the browser (owner login aside), so nothing reaches a save.
// In the trails (the foothills: the old giants) __nodeTrees.drawn() lists every modelled tree drawn as a model, with its pruned amount
// (all full here: read only). Dawnwood has no near radius, so EVERY dawnwood in the draw ring is a model, near and far alike.
// Spots from the tile parse (densest 67 m disc, game coords = tile*1000 + local). M446 s8: the old v1 spots (130,1400) / (390,2210) are STALE
// on v2 ather2 (w0_1 holds 0 dawnwood, no tile at (390,2210)); re-picked from the v2 parse (relief OFF, as the game) = the densest discs in
// the two dawnwood tiles nearest the start: w-2_1 (-2005,538) 127 within 67 m, w-2_0 (-2176,26) 191
// (each 4 m clear of any trunk: a waymark travel onto a trunk solid is not walkable and lands at Greg's stone, edesk 1207-122055). The assert (>= 15 drawn) is unchanged.
//   OWNER_KEY=... npx tsx scripts/m272-dawnwood-check.mts [--url https://ather.games] [--gl d3d12] [--shot out.jpg]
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
  for (const [x, z] of [[-2005, 538], [-2176, 26]]) {
    await wildsAt(p, x, z, { yaw: 0, pin: true })   // the game's travel streams the tile first (a bare far tp fell home to the Glade)
    await sleep(4000)
    const d = await p.evaluate((X, Z) => { const all = (window as any).__nodeTrees?.drawn?.() ?? []; const dw = all.filter((t: any) => t.kind === 'dawnwood')
      return { dw: dw.length, full: dw.filter((t: any) => t.dep === 0).length, deps: dw.every((t: any) => t.dep >= 0 && t.dep <= 1), at: (window as any).__ather?.pos?.() ?? null } }, x, z)
    const held = await p.evaluate((X, Z) => ((window as any).__wildsNodes?.(X, Z, 67)?.trees ?? []).filter((t: any) => t.kind === 'dawnwood').length, x, z)
    console.log(`  at (${x},${z}): the game holds ${held} dawnwood within 67 m`)
    const calls = await p.evaluate(() => (window as any).__ather?.calls?.() ?? -1)
    console.log(`  at (${x},${z}): dawnwood models ${d.dw} (full ${d.full}), ${calls} draw calls`)
    ok(d.dw >= 15, `(${x},${z}): the dawnwoods draw as the model (${d.dw}; the game holds ${held} within 67 m here)`)
    ok(d.full === d.dw, `(${x},${z}): read only, nothing pruned: every drawn dawnwood is full (${d.full}/${d.dw})`)
    ok(d.deps, `(${x},${z}): every drawn dawnwood carries a pruned amount 0..1`)
    const shot = flag('--shot', ''); if (shot) await p.screenshot({ path: shot.replace(/(\.\w+)$/, `-${x}_${z}$1`) as `${string}.jpg`, type: 'jpeg', quality: 80 })
  }
  ok(errs.length === 0, `0 page errors (${errs.length}) ${errs.slice(0, 3).join(' | ')}`)
  console.log(`  (read only: ${blocked} writes aborted in the browser)`)
} catch (e) { fails.push(String(e)); console.log('  FAIL', String(e)) }
await br.close()
console.log(fails.length ? `\nFAILED ${fails.length}: ${fails.join('; ')}` : `\nALL PASS (${pass})`); process.exit(fails.length ? 1 : 0)
