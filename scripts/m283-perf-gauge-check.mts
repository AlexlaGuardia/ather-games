// ── BETA M283: the owner's PERF GAUGE in the open world (shared/perf-gauge.tsx), on the live site at 390x844 ──────────────────
// Non-owner: the Backquote key mounts nothing. Owner: the key toggles the gauge in the Ather garden (plot) and in the Wilds,
// the numbers update live (non-zero draw calls + triangles, fps), a second press hides it. 0 page errors.
// Also prints a BUDGET READING per zone: the median of --secs of gauge samples (fps, calls, tris, geo, tex, heap) plus the
// WebGL renderer, so a reading taken on the EliteDesk with --gl d3d12 says which GPU it came from.
//   OWNER_KEY=... npx tsx scripts/m283-perf-gauge-check.mts [--url https://ather.games] [--gl swiftshader|d3d12] [--secs 20] [--out dir]
import puppeteer from 'puppeteer-core'
import { mkdirSync } from 'fs'
import { dismissStartCard } from './lib/start-card.mts'
const flag = (n: string, d: string) => { const i = process.argv.indexOf(n); return i > 0 ? process.argv[i + 1] : d }
const url = flag('--url', 'https://ather.games').replace(/\/$/, ''), gl = flag('--gl', 'swiftshader'), secs = Number(flag('--secs', '20'))
const out = flag('--out', '/tmp/m283-gauge'); mkdirSync(out, { recursive: true })
const KEY = process.env.OWNER_KEY ?? ''
const VW = Number(flag('--vw', '390'))
const sleep = (ms: number) => new Promise(r => setTimeout(r, ms))
type W = any
let pass = 0; const fails: string[] = []; const errs: string[] = []
const ok = (c: boolean, m: string) => { if (c) { pass++; console.log('  ok  ', m) } else { fails.push(m); console.log('  FAIL', m) } }
const until = async (f: () => Promise<boolean>, ms: number) => { const t = Date.now() + ms; while (Date.now() < t) { if (await f().catch(() => false)) return true; await sleep(1000) } return false }
const glArgs = gl === 'd3d12' ? ['--use-gl=angle', '--use-angle=gl-egl', '--ignore-gpu-blocklist', '--enable-gpu-rasterization'] : ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader']
// WSL on the EliteDesk: mesa's d3d12 gallium driver over /dev/dxg = the real UHD 630 (else llvmpipe, a CPU rasteriser)
const glEnv = gl === 'd3d12' ? { ...process.env, GALLIUM_DRIVER: 'd3d12', LD_LIBRARY_PATH: ['/usr/lib/wsl/lib', process.env.LD_LIBRARY_PATH].filter(Boolean).join(':') } : process.env
const br = await puppeteer.launch({ env: glEnv as Record<string, string>, protocolTimeout: 600000, executablePath: process.env.CHROME ?? '/usr/bin/chromium-browser', args: ['--no-sandbox', '--disable-dev-shm-usage', '--mute-audio', ...glArgs] })

async function game(owner: boolean) {
  const ctx = await br.createBrowserContext(), p = await ctx.newPage()
  p.on('pageerror', e => errs.push(`${owner ? 'owner' : 'guest'}: ${String(e).slice(0, 200)}`))
  await p.setViewport(VW === 390 ? { width: 390, height: 844, isMobile: true, hasTouch: true } : { width: VW, height: Math.round(VW * 9 / 16) })   // --vw 1280 = a desktop reading
  await p.evaluateOnNewDocument('window.__name = (f) => f')
  await p.evaluateOnNewDocument(() => localStorage.setItem('ather:shimmer:birthRune', 'star'))
  if (owner) await p.goto(`${url}/owner?key=${encodeURIComponent(KEY)}`, { waitUntil: 'domcontentloaded', timeout: 120000 })
  return p
}
async function toZone(p: W, q: string, zone: string) {
  await p.goto(`${url}/shimmer/open/ather?hour=13${q}`, { waitUntil: 'load', timeout: 240000 })
  const got = await until(() => p.evaluate((z: string) => (window as W).__ather?.zone?.() === z, zone), 240000)
  await sleep(4000); await dismissStartCard(p, 30000).catch(() => false)
  return got
}
const gauge = (p: W) => p.evaluate(() => { const g = document.querySelector('[data-perf-gauge]') as HTMLElement | null; if (!g) return null; const d = g.dataset; return { fps: +(d.fps || 0), calls: +(d.calls || 0), tris: +(d.tris || 0), geo: +(d.geo || 0), tex: +(d.tex || 0), heap: +(d.heap || 0), text: g.innerText.replace(/\s+/g, ' ') } })
const renderer = (p: W) => p.evaluate(() => { const c = document.createElement('canvas').getContext('webgl2') as WebGL2RenderingContext | null; if (!c) return 'no webgl2'; const e = c.getExtension('WEBGL_debug_renderer_info'); return e ? String(c.getParameter(e.UNMASKED_RENDERER_WEBGL)) : String(c.getParameter(c.RENDERER)) })
const med = (v: number[]) => { const s = [...v].sort((a, b) => a - b); return s[Math.floor(s.length / 2)] ?? 0 }

try {
  // ── guest: the key does nothing, no overlay mounts ──
  const g = await game(false)
  ok(await toZone(g, '', 'plot'), 'guest: in the garden')
  ok(await g.evaluate(async () => (await (await fetch('/api/owner', { cache: 'no-store' })).json()).owner === false), 'guest: /api/owner says not the owner')
  await g.keyboard.press('Backquote'); await sleep(2500)
  ok(!(await g.$('[data-perf-gauge]')), 'guest: Backquote mounts no gauge')
  await g.keyboard.press('Backquote'); await sleep(1500)
  ok(!(await g.$('[data-perf-gauge]')), 'guest: nor a second press')
  await g.screenshot({ path: `${out}/guest-garden.png` })
  await g.close()

  // ── owner: garden then Wilds ──
  if (!KEY) ok(false, 'owner leg needs OWNER_KEY')
  else {
    const o = await game(true)
    for (const [label, q, zone] of [['garden', '', 'plot'], ['wilds', '&waymark=greg', 'wilds']] as const) {
      ok(await toZone(o, q, zone), `owner: in the ${label}`)
      if (label === 'garden') console.log(`  renderer: ${await renderer(o)} (--gl ${gl})`)
      ok(!(await o.$('[data-perf-gauge]')), `owner ${label}: hidden until the key`)
      await o.keyboard.press('Backquote')
      const shown = await until(async () => ((await gauge(o))?.calls ?? 0) > 0, 30000)
      ok(shown, `owner ${label}: Backquote shows the gauge with live numbers`)
      const samples: NonNullable<Awaited<ReturnType<typeof gauge>>>[] = []
      for (let t = 0; t < secs; t++) { await sleep(1000); const s = await gauge(o); if (s && s.calls) samples.push(s) }
      const first = samples[0], changed = samples.some(s => s.fps !== first?.fps || s.tris !== first?.tris || s.heap !== first?.heap)
      ok(samples.length >= secs / 2 && samples.every(s => s.calls > 0 && s.tris > 0 && s.fps > 0), `owner ${label}: every sample has draw calls, tris, fps (${samples.length})`)
      ok(changed, `owner ${label}: the numbers update live`)
      const r = { fps: med(samples.map(s => s.fps)), fpsMin: Math.min(...samples.map(s => s.fps)), calls: med(samples.map(s => s.calls)), callsMax: Math.max(...samples.map(s => s.calls)), tris: med(samples.map(s => s.tris)), trisMax: Math.max(...samples.map(s => s.tris)), geo: med(samples.map(s => s.geo)), tex: med(samples.map(s => s.tex)), heap: med(samples.map(s => s.heap)) }
      console.log(`  READING ${label}: fps ${r.fps.toFixed(1)} (min ${r.fpsMin.toFixed(1)}) · calls ${r.calls} (max ${r.callsMax}) · tris ${r.tris} (max ${r.trisMax}) · geo ${r.geo} · tex ${r.tex} · heap ${r.heap} MB`)
      console.log(`  gauge text: ${samples.at(-1)?.text}`)
      await o.screenshot({ path: `${out}/owner-${label}.png` })
      await o.keyboard.press('Backquote'); await sleep(1500)
      ok(!(await o.$('[data-perf-gauge]')), `owner ${label}: a second press hides it`)
    }
    await o.close()
  }
} catch (e) { ok(false, `crashed: ${String(e).slice(0, 300)}`) }
ok(errs.length === 0, `0 page errors (${errs.length}) ${errs.slice(0, 3).join(' | ')}`)
await br.close()
console.log(`m283-perf-gauge-check: ${pass} pass, ${fails.length} fail`)
process.exit(fails.length ? 1 : 0)
