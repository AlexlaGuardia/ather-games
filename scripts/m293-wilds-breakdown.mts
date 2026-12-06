// ── BETA M293: WHO DRAWS WHAT in the Wilds (owner gauge + window.__ather.breakdown(), shared/scene-breakdown.ts) ──────────────
// Owner, fresh scratch keeper, Wilds at Greg's waymark, hour 13. Turns the M283 gauge on, lets the Wilds stream in, then prints:
// the gauge reading (median of --secs samples) and the breakdown tables (per subtree, per geometry signature). 0 page errors.
//   OWNER_KEY=... npx tsx scripts/m293-wilds-breakdown.mts [--url https://ather.games] [--gl swiftshader|d3d12] [--vw 390|1280] [--secs 12] [--top 25]
import puppeteer from 'puppeteer-core'
import { mkdirSync, writeFileSync } from 'fs'
import { dismissStartCard } from './lib/start-card.mts'
const flag = (n: string, d: string) => { const i = process.argv.indexOf(n); return i > 0 ? process.argv[i + 1] : d }
const url = flag('--url', 'https://ather.games').replace(/\/$/, ''), gl = flag('--gl', 'swiftshader'), secs = Number(flag('--secs', '12'))
const VW = Number(flag('--vw', '390')), TOP = Number(flag('--top', '25')), out = flag('--out', '/tmp/m293-breakdown'); mkdirSync(out, { recursive: true })
const KEY = process.env.OWNER_KEY ?? ''
const sleep = (ms: number) => new Promise(r => setTimeout(r, ms))
let pass = 0; const fails: string[] = []; const errs: string[] = []
const ok = (c: boolean, m: string) => { if (c) { pass++; console.log('  ok  ', m) } else { fails.push(m); console.log('  FAIL', m) } }
const until = async (f: () => Promise<boolean>, ms: number) => { const t = Date.now() + ms; while (Date.now() < t) { if (await f().catch(() => false)) return true; await sleep(1000) } return false }
const glArgs = gl === 'd3d12' ? ['--use-gl=angle', '--use-angle=gl-egl', '--ignore-gpu-blocklist', '--enable-gpu-rasterization'] : ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader']
const glEnv = gl === 'd3d12' ? { ...process.env, GALLIUM_DRIVER: 'd3d12', LD_LIBRARY_PATH: ['/usr/lib/wsl/lib', process.env.LD_LIBRARY_PATH].filter(Boolean).join(':') } : process.env
const br = await puppeteer.launch({ env: glEnv as Record<string, string>, protocolTimeout: 600000, executablePath: process.env.CHROME ?? '/usr/bin/chromium-browser', args: ['--no-sandbox', '--disable-dev-shm-usage', '--mute-audio', ...glArgs] })
const med = (v: number[]) => { const s = [...v].sort((a, b) => a - b); return s[Math.floor(s.length / 2)] ?? 0 }
const gauge = (p: any) => p.evaluate(() => { const g = document.querySelector('[data-perf-gauge]') as HTMLElement | null; if (!g) return null; const d = g.dataset; return { fps: +(d.fps || 0), calls: +(d.calls || 0), tris: +(d.tris || 0), geo: +(d.geo || 0) } })
try {
  if (!KEY) throw new Error('needs OWNER_KEY')
  const ctx = await br.createBrowserContext(), p = await ctx.newPage()
  p.on('pageerror', e => errs.push(String(e).slice(0, 200)))
  await p.setViewport(VW === 390 ? { width: 390, height: 844, isMobile: true, hasTouch: true } : { width: VW, height: Math.round(VW * 9 / 16) })
  await p.evaluateOnNewDocument('window.__name = (f) => f')
  await p.evaluateOnNewDocument(() => localStorage.setItem('ather:shimmer:birthRune', 'star'))
  await p.goto(`${url}/owner?key=${encodeURIComponent(KEY)}`, { waitUntil: 'domcontentloaded', timeout: 120000 })
  await p.goto(`${url}/shimmer/open/ather?spine=0&hour=13&waymark=greg`, { waitUntil: 'load', timeout: 240000 })
  ok(await until(() => p.evaluate(() => (window as any).__ather?.zone?.() === 'wilds'), 240000), 'in the Wilds')
  await sleep(6000); await dismissStartCard(p, 30000).catch(() => false)
  await p.keyboard.press('Backquote')
  ok(await until(async () => ((await gauge(p))?.calls ?? 0) > 0, 30000), 'gauge on')
  await sleep(8000)   // stream-in
  const samples: any[] = []
  for (let t = 0; t < secs; t++) { await sleep(1000); const s = await gauge(p); if (s?.calls) samples.push(s) }
  const r = { fps: med(samples.map(s => s.fps)), calls: med(samples.map(s => s.calls)), callsMax: Math.max(...samples.map(s => s.calls)), tris: med(samples.map(s => s.tris)), geo: med(samples.map(s => s.geo)) }
  console.log(`  READING wilds ${VW}: fps ${r.fps.toFixed(1)} · calls ${r.calls} (max ${r.callsMax}) · tris ${r.tris} · geo ${r.geo}  [${gl}]`)
  const b = await p.evaluate(() => (window as any).__ather?.breakdown?.(2))
  ok(!!b, 'breakdown() answers while the gauge is on')
  if (b) {
    console.log(`  BREAKDOWN est: calls ${b.calls} · tris ${b.tris} · culled calls ${b.culledCalls} (gauge says ${r.calls} / ${r.tris})`)
    const fmt = (x: any) => `${String(x.calls).padStart(4)} calls ${String(x.tris).padStart(8)} tris ${String(x.meshes).padStart(4)} meshes ${String(x.culled).padStart(4)} culled  ${x.key}`
    console.log('  -- by subtree --'); b.bySubtree.slice(0, TOP).forEach((x: any) => console.log('   ', fmt(x)))
    console.log('  -- by tris (subtree) --'); [...b.bySubtree].sort((a: any, c: any) => c.tris - a.tris).slice(0, 12).forEach((x: any) => console.log('   ', fmt(x)))
    console.log('  -- by geometry --'); b.byGeometry.slice(0, TOP).forEach((x: any) => console.log('   ', fmt(x)))
    console.log('  -- by tris (geometry) --'); [...b.byGeometry].sort((a: any, c: any) => c.tris - a.tris).slice(0, 12).forEach((x: any) => console.log('   ', fmt(x)))
    writeFileSync(`${out}/breakdown-${VW}.json`, JSON.stringify({ reading: r, b }, null, 1))
  }
  await p.screenshot({ path: `${out}/wilds-${VW}.png` })
} catch (e) { ok(false, `crashed: ${String(e).slice(0, 300)}`) }
ok(errs.length === 0, `0 page errors (${errs.length}) ${errs.slice(0, 3).join(' | ')}`)
await br.close()
console.log(`m293-wilds-breakdown: ${pass} pass, ${fails.length} fail`)
process.exit(fails.length ? 1 : 0)
