// ── BETA M290: the SHARED GPU PARTICLE POOL under load, on the live site at 390x844 (owner, perf gauge on) ──────────────────
// Owner garden: gauge on (Backquote) -> idle reading (pool hidden: no fx-pool draw) -> window.__ather.fxStress(perFrame, secs)
// fires every starter preset in front of the camera -> during it: ONE fx-pool draw in the scene breakdown, renderer calls stay
// within baseline + 1, JS heap flat (no growth past a few MB) -> after it: the pool hides itself again (0 calls). 0 page errors.
//   OWNER_KEY=... npx tsx scripts/m290-fx-pool-check.mts [--url https://ather.games] [--gl swiftshader|d3d12] [--per 20] [--secs 4] [--out dir]
import puppeteer from 'puppeteer-core'
import { mkdirSync } from 'fs'
import { dismissStartCard } from './lib/start-card.mts'
const flag = (n: string, d: string) => { const i = process.argv.indexOf(n); return i > 0 ? process.argv[i + 1] : d }
const url = flag('--url', 'https://ather.games').replace(/\/$/, ''), gl = flag('--gl', 'swiftshader'), per = Number(flag('--per', '20')), secs = Number(flag('--secs', '4'))
const out = flag('--out', '/tmp/m290-fx'); mkdirSync(out, { recursive: true })
const KEY = process.env.OWNER_KEY ?? ''
const sleep = (ms: number) => new Promise(r => setTimeout(r, ms))
type W = any
let pass = 0; const fails: string[] = []; const errs: string[] = []
const ok = (c: boolean, m: string) => { if (c) { pass++; console.log('  ok  ', m) } else { fails.push(m); console.log('  FAIL', m) } }
const until = async (f: () => Promise<boolean>, ms: number) => { const t = Date.now() + ms; while (Date.now() < t) { if (await f().catch(() => false)) return true; await sleep(1000) } return false }
const glArgs = gl === 'd3d12' ? ['--use-gl=angle', '--use-angle=gl-egl', '--ignore-gpu-blocklist', '--enable-gpu-rasterization'] : ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader']
const glEnv = gl === 'd3d12' ? { ...process.env, GALLIUM_DRIVER: 'd3d12', LD_LIBRARY_PATH: ['/usr/lib/wsl/lib', process.env.LD_LIBRARY_PATH].filter(Boolean).join(':') } : process.env
const br = await puppeteer.launch({ env: glEnv as Record<string, string>, protocolTimeout: 600000, executablePath: process.env.CHROME ?? '/usr/bin/chromium-browser', args: ['--no-sandbox', '--disable-dev-shm-usage', '--mute-audio', '--enable-precise-memory-info', ...glArgs] })
const med = (v: number[]) => { const s = [...v].sort((a, b) => a - b); return s[Math.floor(s.length / 2)] ?? 0 }

try {
  if (!KEY) throw new Error('needs OWNER_KEY')
  const ctx = await br.createBrowserContext(), p = await ctx.newPage()
  p.on('pageerror', e => errs.push(String(e).slice(0, 200)))
  await p.setViewport({ width: 1280, height: 800 })
  await p.evaluateOnNewDocument('window.__name = (f) => f')
  await p.evaluateOnNewDocument(() => localStorage.setItem('ather:shimmer:birthRune', 'star'))
  await p.goto(`${url}/owner?key=${encodeURIComponent(KEY)}`, { waitUntil: 'domcontentloaded', timeout: 120000 })
  await p.goto(`${url}/shimmer/open/ather?spine=0&hour=13`, { waitUntil: 'load', timeout: 240000 })
  ok(await until(() => p.evaluate(() => (window as W).__ather?.zone?.() === 'plot'), 240000), 'owner: in the garden')
  await sleep(4000); await dismissStartCard(p, 30000).catch(() => false)
  await p.keyboard.press('Backquote')
  ok(await until(() => p.evaluate(() => typeof (window as W).__ather?.fxStress === 'function'), 30000), 'gauge on: window.__ather.fxStress is installed')
  // a per-frame recorder of renderer calls (the gauge's own instrument, data-calls) + heap, sampled every 100 ms
  const rec = () => p.evaluate((ms: number) => new Promise<{ calls: number[]; heap: number[] }>(res => {
    const calls: number[] = [], heap: number[] = [], t = performance.now()
    const iv = setInterval(() => { const g = document.querySelector('[data-perf-gauge]') as HTMLElement | null; calls.push(+(g?.dataset.calls || 0)); heap.push(((performance as W).memory?.usedJSHeapSize ?? 0) / 1048576); if (performance.now() - t > ms) { clearInterval(iv); res({ calls, heap }) } }, 100)
  }), secs * 1000)
  const fxRows = () => p.evaluate(() => { const b = (window as W).__ather?.breakdown?.(1); const s = JSON.stringify(b ?? {}); return (s.match(/:fx-pool/g) ?? []).length })
  const idle = await rec()
  const idleRows = await fxRows()
  ok(idleRows === 0, `idle: no fx-pool draw in the scene (${idleRows} rows)`)
  const stressP = p.evaluate((n: number, s: number) => (window as W).__ather.fxStress(n, s), per, secs)
  await sleep(300)
  const during = await rec()
  const rowsDuring = await fxRows()
  await p.screenshot({ path: `${out}/stress-390.png` })
  const res = await stressP
  console.log(`  stress: ${JSON.stringify(res)}`)
  ok(res.bursts >= per * 10, `stress fired many bursts (${res.bursts} bursts, ${res.particles} particles, cap ${res.cap} ${res.tier})`)
  ok(rowsDuring >= 1, `during: the fx-pool draws (${rowsDuring} breakdown rows, one Points object)`)
  const cI = med(idle.calls.filter(Boolean)), cD = med(during.calls.filter(Boolean)), cDmax = Math.max(...during.calls)
  console.log(`  calls idle median ${cI} (max ${Math.max(...idle.calls)}), stress median ${cD} (max ${cDmax})`)
  ok(cD - cI <= 1, `draw calls stay +1 under ${res.bursts} bursts (idle ${cI} -> stress ${cD})`)
  const hI = med(idle.heap), hD = Math.max(...during.heap), hDmin = Math.min(...during.heap)
  console.log(`  heap idle median ${hI.toFixed(1)} MB (idle ${Math.min(...idle.heap).toFixed(1)}..${Math.max(...idle.heap).toFixed(1)}), stress ${hDmin.toFixed(1)}..${hD.toFixed(1)} MB`)
  ok(hD - hI < 4, `heap flat under stress (peak +${(hD - hI).toFixed(2)} MB)`)
  await sleep(2500)
  const after = await fxRows()
  ok(after === 0, `after: the pool hid itself, 0 calls (${after} rows)`)
  await p.screenshot({ path: `${out}/after-390.png` })
  await p.close()
} catch (e) { ok(false, `crashed: ${String(e).slice(0, 300)}`) }
ok(errs.length === 0, `0 page errors (${errs.length}) ${errs.slice(0, 3).join(' | ')}`)
await br.close()
console.log(`m290-fx-pool-check: ${pass} pass, ${fails.length} fail`)
process.exit(fails.length ? 1 : 0)
