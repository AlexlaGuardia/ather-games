// ── BETA M310 s2: DRAW DISTANCE as a quality lever, on prod. Owner keeper, hour 13, at Greg's waymark.
//   A. ?quality=low : the fog ends at DAY.fogFar (200), the ground ring settles (0 pending), gauge reading + shot
//   B. ?quality=high: the fog reaches further (300), the ground ring grows, gauge reading + shot (the pair for Alex)
//   C. no pin, Options > Video: Low -> High -> Low with NO reload: each step the fog moves, the ground ring settles with 0 pending
//      (no holes inside the draw ring), the sun shadow map is rebuilt at the tier's size (if shadows are on), 0 page errors
//   tools/edesk-check.sh scripts/m310-draw-check.mts --gl d3d12 --vw 1280
import puppeteer from 'puppeteer-core'
import { mkdirSync } from 'fs'
import { dismissStartCard } from './lib/start-card.mts'
const flag = (n: string, d: string) => { const i = process.argv.indexOf(n); return i > 0 ? process.argv[i + 1] : d }
const url = flag('--url', 'https://ather.games').replace(/\/$/, ''), gl = flag('--gl', 'swiftshader'), VW = Number(flag('--vw', '1280'))
const out = flag('--out', '/tmp/m310-draw'); mkdirSync(out, { recursive: true })
const KEY = process.env.OWNER_KEY ?? ''
const sleep = (ms: number) => new Promise(r => setTimeout(r, ms))
let pass = 0; const fails: string[] = []; const errs: string[] = []
const ok = (c: boolean, m: string) => { if (c) { pass++; console.log('  ok  ', m) } else { fails.push(m); console.log('  FAIL', m) } }
const until = async (f: () => Promise<boolean>, ms: number) => { const t = Date.now() + ms; while (Date.now() < t) { if (await f().catch(() => false)) return true; await sleep(1000) } return false }
const glArgs = gl === 'd3d12' ? ['--use-gl=angle', '--use-angle=gl-egl', '--ignore-gpu-blocklist', '--enable-gpu-rasterization'] : ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader']
const glEnv = gl === 'd3d12' ? { ...process.env, GALLIUM_DRIVER: 'd3d12', LD_LIBRARY_PATH: ['/usr/lib/wsl/lib', process.env.LD_LIBRARY_PATH].filter(Boolean).join(':') } : process.env
const br = await puppeteer.launch({ env: glEnv as Record<string, string>, protocolTimeout: 600000, executablePath: process.env.CHROME ?? '/usr/bin/chromium-browser', args: ['--no-sandbox', '--disable-dev-shm-usage', '--mute-audio', ...glArgs] })
const gauge = (p: any) => p.evaluate(() => { const g = document.querySelector('[data-perf-gauge]') as HTMLElement | null; if (!g) return null; const d = g.dataset; return { fps: +(d.fps || 0), calls: +(d.calls || 0), tris: +(d.tris || 0) } })
const med = (v: number[]) => { const s = [...v].sort((a, b) => a - b); return s[Math.floor(s.length / 2)] ?? 0 }
const read = async (p: any, tag: string) => { const s: any[] = []; for (let t = 0; t < 8; t++) { await sleep(1000); const r = await gauge(p); if (r?.calls) s.push(r) }
  const r = { calls: med(s.map(v => v.calls)), tris: med(s.map(v => v.tris)), fps: med(s.map(v => v.fps)) }; console.log(`  READING ${tag} greg ${VW}: fps ${r.fps.toFixed(1)} · calls ${r.calls} · tris ${r.tris} [${gl}]`); return r }
const state = (p: any) => p.evaluate(() => { const w = window as any; return { far: w.__fog?.far ?? null, pending: w.__groundPending?.() ?? null, built: w.__groundBuilt?.() ?? null, tier: w.__quality?.tier ?? null, shadowOn: !!w.__sunShadow?.on, map: w.__sunShadow?.map ?? 0 } })
const settle = async (p: any, tag: string) => { const t0 = Date.now(); const done = await until(async () => (await state(p)).pending === 0, 120000); const s = await state(p)
  console.log(`  STATE ${tag}: tier ${s.tier} · fog far ${s.far?.toFixed(1)} · ground built ${s.built}, pending ${s.pending} (${((Date.now() - t0) / 1000).toFixed(0)} s) · shadow ${s.shadowOn ? `on, map ${s.map}` : 'off'}`); return { ...s, done } }
const tierShown = (p: any) => p.evaluate(() => (document.querySelector('[data-setting="quality"]') as HTMLElement | null)?.dataset.qualityTier ?? null)
const openOptions = async (p: any) => { await p.keyboard.press('KeyO'); await until(() => p.evaluate(() => !!document.querySelector('[data-panel="options"]')), 8000)
  await p.evaluate(() => { const b = [...document.querySelectorAll('[data-panel="options"] button')].find(x => /^\s*Video\s*$/.test(x.textContent ?? '')) as HTMLElement | undefined; b?.click() })
  return until(() => p.evaluate(() => !!document.querySelector('[data-setting="quality"]')), 8000) }
const closeOptions = async (p: any) => { await p.keyboard.press('KeyO'); await until(() => p.evaluate(() => !document.querySelector('[data-panel="options"]')), 8000) }
const pick = async (p: any, q: 'low' | 'high') => { ok(await openOptions(p), `options open (${q})`); await p.click(`[data-quality="${q}"]`); ok(await until(async () => (await tierShown(p)) === q, 5000), `picked ${q}`); await closeOptions(p) }
const toWilds = async (p: any, qs: string) => { await p.goto(`${url}/shimmer/open/ather?spine=0&hour=13&waymark=greg${qs}`, { waitUntil: 'load', timeout: 240000 })
  ok(await until(() => p.evaluate(() => (window as any).__ather?.zone?.() === 'wilds'), 240000), `in the Wilds (${qs || 'no pin'})`); await sleep(4000); await dismissStartCard(p, 30000).catch(() => false) }
const page = async () => { const ctx = await br.createBrowserContext(), p = await ctx.newPage()
  p.on('pageerror', e => errs.push(String(e).slice(0, 200)))
  await p.setViewport({ width: VW, height: Math.round(VW * 10 / 16) })
  await p.evaluateOnNewDocument('window.__name = (f) => f')
  await p.evaluateOnNewDocument(() => localStorage.setItem('ather:shimmer:birthRune', 'star'))
  await p.goto(`${url}/owner?key=${encodeURIComponent(KEY)}`, { waitUntil: 'domcontentloaded', timeout: 120000 })
  return { ctx, p } }
try {
  if (!KEY) throw new Error('needs OWNER_KEY')
  // A. Low pinned
  { const { ctx, p } = await page(); await toWilds(p, '&quality=low'); await p.keyboard.press('Backquote')
    const s = await settle(p, 'A low'); ok(s.done && s.far !== null && s.far <= 200.5, `Low: fog far ${s.far?.toFixed(1)} <= 200, ground settled`)
    await read(p, 'LOW'); await p.screenshot({ path: `${out}/a-low-greg-${VW}.jpg`, type: 'jpeg', quality: 80 }); (globalThis as any).lowBuilt = s.built; await ctx.close() }
  // B. High pinned
  { const { ctx, p } = await page(); await toWilds(p, '&quality=high'); await p.keyboard.press('Backquote')
    const s = await settle(p, 'B high'); ok(s.done && s.far !== null && s.far > 250, `High: fog far ${s.far?.toFixed(1)} > 250, ground settled`)
    ok(s.built > (globalThis as any).lowBuilt, `High builds a wider ground ring (${(globalThis as any).lowBuilt} -> ${s.built} pieces)`)
    await read(p, 'HIGH'); await p.screenshot({ path: `${out}/b-high-greg-${VW}.jpg`, type: 'jpeg', quality: 80 }); await ctx.close() }
  // C. live switch Low -> High -> Low, no reload
  { const { ctx, p } = await page(); await toWilds(p, ''); await p.keyboard.press('Backquote')
    await pick(p, 'low'); const a = await settle(p, 'C1 low')
    ok(a.done && a.far !== null && a.far <= 200.5, `C1 Low: fog ${a.far?.toFixed(1)}, settled`)
    await pick(p, 'high'); await sleep(1500); const b = await settle(p, 'C2 high')
    ok(b.done && b.far !== null && b.far > 250 && b.built > a.built, `C2 High live: fog ${b.far?.toFixed(1)}, ring grew ${a.built} -> ${b.built}, 0 pending (no holes)`)
    if (b.shadowOn) { ok(await until(async () => (await state(p)).map === 2048, 15000), 'C2 High: the sun shadow map is rebuilt at 2048 live') }
    else console.log('  NOTE shadows are off on this machine (gfx pick): the live map switch was not exercised')
    await p.screenshot({ path: `${out}/c2-live-high-${VW}.jpg`, type: 'jpeg', quality: 75 })
    await pick(p, 'low'); await sleep(1500); const c = await settle(p, 'C3 low')
    ok(c.done && c.far !== null && c.far <= 200.5, `C3 back to Low live: fog ${c.far?.toFixed(1)}, 0 pending (no holes), built ${c.built}`)
    if (c.shadowOn) ok(await until(async () => (await state(p)).map === 1024, 15000), 'C3 Low: the sun shadow map is back to 1024 live')
    await p.screenshot({ path: `${out}/c3-live-low-${VW}.jpg`, type: 'jpeg', quality: 75 })
    await ctx.close() }
} catch (e) { ok(false, `crashed: ${String(e).slice(0, 300)}`) }
ok(errs.length === 0, `0 page errors (${errs.length}) ${errs.slice(0, 3).join(' | ')}`)
await br.close()
console.log(`m310-draw-check: ${pass} pass, ${fails.length} fail`)
process.exit(fails.length ? 1 : 0)
