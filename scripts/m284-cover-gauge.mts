// ── BETA M284: WHAT THE GROUND COVER COSTS (owner gauge, shared/perf-gauge.tsx) ───────────────────────────────────────────────
// Owner, fresh scratch keeper, hour 13. In ONE browser session: the garden with each ?cover= look (none = what ships, then the
// previews), reading the gauge (median of --secs samples) and how many pieces the cover laid (window.__cover.total()), then the
// Wilds at Greg's waymark (the paired reading: EliteDesk fps swings ~2x between sessions, so fps only means something next to
// the other zone of the same run). Shots per look. 0 page errors. Run it on the EliteDesk (the Wilds OOM'd the box browser).
//   OWNER_KEY=... npx tsx scripts/m284-cover-gauge.mts [--url https://ather.games] [--gl d3d12] [--vw 390|1280] [--covers none,meadow] [--wilds 1]
import puppeteer from 'puppeteer-core'
import { mkdirSync } from 'fs'
import { dismissStartCard } from './lib/start-card.mts'
const flag = (n: string, d: string) => { const i = process.argv.indexOf(n); return i > 0 ? process.argv[i + 1] : d }
const url = flag('--url', 'https://ather.games').replace(/\/$/, ''), gl = flag('--gl', 'd3d12'), secs = Number(flag('--secs', '10'))
const VW = Number(flag('--vw', '1280')), covers = flag('--covers', 'none,meadow').split(','), wilds = flag('--wilds', '1') === '1'
const out = flag('--out', '/tmp/m284-cover'); mkdirSync(out, { recursive: true })
const KEY = process.env.OWNER_KEY ?? ''
const sleep = (ms: number) => new Promise(r => setTimeout(r, ms))
let pass = 0; const fails: string[] = []; const errs: string[] = []
const ok = (c: boolean, m: string) => { if (c) { pass++; console.log('  ok  ', m) } else { fails.push(m); console.log('  FAIL', m) } }
const until = async (f: () => Promise<boolean>, ms: number) => { const t = Date.now() + ms; while (Date.now() < t) { if (await f().catch(() => false)) return true; await sleep(1000) } return false }
const glArgs = gl === 'd3d12' ? ['--use-gl=angle', '--use-angle=gl-egl', '--ignore-gpu-blocklist', '--enable-gpu-rasterization'] : ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader']
const glEnv = gl === 'd3d12' ? { ...process.env, GALLIUM_DRIVER: 'd3d12', LD_LIBRARY_PATH: ['/usr/lib/wsl/lib', process.env.LD_LIBRARY_PATH].filter(Boolean).join(':') } : process.env
const br = await puppeteer.launch({ env: glEnv as Record<string, string>, protocolTimeout: 600000, executablePath: process.env.CHROME ?? '/usr/bin/chromium-browser', args: ['--no-sandbox', '--disable-dev-shm-usage', '--mute-audio', ...glArgs] })
const med = (v: number[]) => { const s = [...v].sort((a, b) => a - b); return s[Math.floor(s.length / 2)] ?? 0 }
const gauge = (p: any) => p.evaluate(() => { const g = document.querySelector('[data-perf-gauge]') as HTMLElement | null; if (!g) return null; const d = g.dataset; return { fps: +(d.fps || 0), calls: +(d.calls || 0), tris: +(d.tris || 0) } })
async function read(p: any, label: string) {
  await p.keyboard.press('Backquote')
  ok(await until(async () => ((await gauge(p))?.calls ?? 0) > 0, 30000), `${label}: gauge on`)
  await sleep(6000)
  const s: any[] = []
  for (let t = 0; t < secs; t++) { await sleep(1000); const g = await gauge(p); if (g?.calls) s.push(g) }
  const pieces = await p.evaluate(() => (window as any).__cover?.total?.() ?? -1)
  const drawn = await p.evaluate(() => (window as any).__cover?.drawn?.() ?? -1), kinds = await p.evaluate(() => (window as any).__cover?.kinds?.() ?? null)
  const r = { fps: med(s.map(x => x.fps)), calls: med(s.map(x => x.calls)), tris: med(s.map(x => x.tris)), pieces, drawn, kinds }
  console.log(`  READING ${label} ${VW}: fps ${r.fps.toFixed(1)} · calls ${r.calls} · tris ${r.tris} · cover pieces ${pieces} (drawn ${drawn}) ${kinds ? JSON.stringify(kinds) : ''}  [${gl}]`)
  await p.keyboard.press('Backquote'); await sleep(800)
  await p.screenshot({ path: `${out}/${label}-${VW}.png` })
  return r
}
try {
  if (!KEY) throw new Error('needs OWNER_KEY')
  const ctx = await br.createBrowserContext(), p = await ctx.newPage()
  p.on('pageerror', e => errs.push(String(e).slice(0, 200)))
  await p.setViewport(VW === 390 ? { width: 390, height: 844, isMobile: true, hasTouch: true } : { width: VW, height: Math.round(VW * 9 / 16) })
  await p.evaluateOnNewDocument('window.__name = (f) => f')
  await p.evaluateOnNewDocument(() => localStorage.setItem('ather:shimmer:birthRune', 'star'))
  await p.goto(`${url}/owner?key=${encodeURIComponent(KEY)}`, { waitUntil: 'domcontentloaded', timeout: 120000 })
  const rs: Record<string, any> = {}
  for (const c of covers) {
    await p.goto(`${url}/shimmer/open/ather?spine=0&hour=13&cover=${c}`, { waitUntil: 'load', timeout: 240000 })
    ok(await until(() => p.evaluate(() => (window as any).__ather?.zone?.() === 'plot'), 240000), `garden (cover=${c})`)
    await sleep(5000); await dismissStartCard(p, 30000).catch(() => false)
    rs[c] = await read(p, `garden-${c}`)
    if (c === 'none') ok(rs[c].pieces <= 0, `cover=none lays nothing (${rs[c].pieces})`)
    else ok(rs[c].pieces > 0, `cover=${c} lays pieces (${rs[c].pieces})`)
  }
  if (wilds) {
    await p.goto(`${url}/shimmer/open/ather?spine=0&hour=13&waymark=greg`, { waitUntil: 'load', timeout: 240000 })
    ok(await until(() => p.evaluate(() => (window as any).__ather?.zone?.() === 'wilds'), 240000), 'in the Wilds')
    await sleep(8000); await dismissStartCard(p, 30000).catch(() => false)
    rs.wilds = await read(p, 'wilds')
  }
  console.log('  JSON ' + JSON.stringify({ vw: VW, gl, ...rs }))
} catch (e) { ok(false, `crashed: ${String(e).slice(0, 300)}`) }
ok(errs.length === 0, `0 page errors (${errs.length}) ${errs.slice(0, 3).join(' | ')}`)
await br.close()
console.log(`m284-cover-gauge: ${pass} pass, ${fails.length} fail`)
process.exit(fails.length ? 1 : 0)
