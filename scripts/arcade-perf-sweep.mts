// ARCADE PERF SWEEP (world lane 12-06): real-GPU frame pacing of every public cabinet (+ Gravitar / Lucernyx with an owner key)
// on the TITLE view and on a LIVE run (endless / non-daily), at 1920x1080 and 1280x800 desktop.
// Per leg: rAF/s median + p5 (from frame deltas), long frames > 50 ms, JS heap (MB), the GL renderer (proves the GPU), canvas px.
// Red = median < 50 fps or > 3 long frames in the window.
// NO daily-board writes: every POST to /api/arcade is ABORTED at the network layer, and no leg picks Daily.
// Run on the EliteDesk (real UHD 630 via mesa d3d12 over /dev/dxg):
//   tools/edesk-check.sh scripts/arcade-perf-sweep.mts [--url https://ather.games] [--gl d3d12|swiftshader] [--secs 8] [--games a,b] [--vp 1920x1080,1280x800]
import puppeteer from 'puppeteer-core'
const flag = (n: string, d: string) => { const i = process.argv.indexOf(n); return i > 0 ? process.argv[i + 1] : d }
const url = flag('--url', 'https://ather.games').replace(/\/$/, ''), gl = flag('--gl', 'd3d12'), secs = Number(flag('--secs', '8'))
const KEY = process.env.OWNER_KEY ?? ''
const PUBLIC = ['manana', 'rekindle', 'ward', 'updraft', 'seedfall', 'voranyx', 'driftling', 'squall', 'dewdrop', 'vault', 'atherdash']
const OWNER = ['gravitar', 'lucernyx']
const games = flag('--games', '') ? flag('--games', '').split(',') : [...PUBLIC, ...(KEY ? OWNER : [])]
const vps = flag('--vp', '1920x1080,1280x800').split(',').map(s => s.split('x').map(Number) as [number, number])
// A/B probes for a red: --css '<rules>' injects a style on every page; --noshadow makes canvas shadowBlur a no-op
const DSF = Number(flag('--dsf', '1')) // device scale factor (a hi-DPI desktop)
// --desk: headless Chrome answers hover:none, so without it every page is the COLUMN cabinet (screen capped at VW css px, canvasDpr = dpr);
// --desk copies the real '@media (hover: hover) and (pointer: fine)' block in (as m476-crisp-check does) = what a mouse desktop gets
const DESK = process.argv.includes('--desk')
const DESKTOP_CSS = `document.addEventListener('DOMContentLoaded', () => { for (const s of document.querySelectorAll('style')) { const t = s.textContent || ''; const i = t.indexOf('@media (hover: hover) and (pointer: fine)'); if (i < 0) continue; const a = t.indexOf('{', i); let d = 0, j = a; for (; j < t.length; j++) { if (t[j] === '{') d++; else if (t[j] === '}') { d--; if (d === 0) break } } const st = document.createElement('style'); st.setAttribute('data-m473-desktop', ''); st.textContent = t.slice(a + 1, j); document.head.appendChild(st); break } })`
const QS = flag('--q', '') // a query string on every game URL, e.g. --q '?gpu2d=1' (M483 A/B)
const CSS = flag('--css', ''), NOSHADOW = process.argv.includes('--noshadow'), CPU2D = process.argv.includes('--cpu2d') // --cpu2d: every 2d context asks willReadFrequently (software raster)
const sleep = (ms: number) => new Promise(r => setTimeout(r, ms))
const glArgs = gl === 'd3d12' ? ['--use-gl=angle', '--use-angle=gl-egl', '--ignore-gpu-blocklist', '--enable-gpu-rasterization'] : ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader']
const glEnv = gl === 'd3d12' ? { ...process.env, GALLIUM_DRIVER: 'd3d12', LD_LIBRARY_PATH: ['/usr/lib/wsl/lib', process.env.LD_LIBRARY_PATH].filter(Boolean).join(':') } : process.env
const br = await puppeteer.launch({ env: glEnv as Record<string, string>, protocolTimeout: 600000, executablePath: process.env.CHROME ?? '/usr/bin/chromium-browser', args: ['--no-sandbox', '--disable-dev-shm-usage', '--mute-audio', '--enable-precise-memory-info', ...glArgs] })

const btn = (p: any, re: RegExp) => p.evaluate((s: string, f: string) => { const b = [...document.querySelectorAll('button')].find(x => new RegExp(s, f).test((x.textContent || '').trim())); if (b) (b as HTMLButtonElement).click(); return !!b }, re.source, re.flags)
const startVisible = (p: any) => p.evaluate(() => { const b = [...document.querySelectorAll('button')].find(x => /START/.test(x.textContent || '')); return !!b && !!(b as HTMLElement).offsetParent })
const blurFocus = (p: any) => p.evaluate(() => (document.activeElement as HTMLElement | null)?.blur?.())
const enterStart = async (p: any) => { for (let i = 0; i < 3 && (await startVisible(p)); i++) { await blurFocus(p); await p.keyboard.press('Enter'); await sleep(700) } }
// into a live NON-DAILY run from the title
const START: Record<string, (p: any) => Promise<void>> = {
  manana: async p => { await btn(p, /^Endless/i); await sleep(1200) },
  rekindle: async p => { await p.keyboard.press('Enter'); await sleep(700); await btn(p, /^Endless$/i); await sleep(800) },
  vault: async p => {
    const jumps = () => p.evaluate(() => !!document.querySelector('[data-jumps]'))
    if (!(await jumps())) { await btn(p, /^endless$/i); await sleep(300) }
    for (let i = 0; i < 3 && (!(await jumps()) || (await startVisible(p))); i++) { await blurFocus(p); await p.keyboard.press('Enter'); await sleep(800) }
  },
}
// light input during the live window so a run lasts (an end card mid-window is reported as `ended`)
const KEEP: Record<string, (p: any, ms: number) => Promise<void>> = {
  updraft: async (p, ms) => { const t = Date.now(); while (Date.now() - t < ms) { await p.keyboard.press('Space'); await sleep(240) } },
  vault: async (p, ms) => { const t = Date.now(); while (Date.now() - t < ms) { await p.keyboard.press('Space'); await sleep(650) } },
}
const END = /OUT OF MOVES|Rekindled|The line breaks|Down he goes|Shattered|Snatched|Rooted|Scattered|Swallowed|The Deep Holds|Unmade|collared|warren cleared|the grey takes the light|takes you/i

// the probe: its own rAF loop, frame deltas in a ring, started/stopped from the outside
const PROBE = () => {
  const w = window as any
  w.__pf = { on: false, d: [] as number[], last: 0, js: 0 }
  // every rAF callback's own run time (the page's, not ours): mean JS ms per frame, to tell main-thread from GPU/compositor bound
  const raf0 = window.requestAnimationFrame.bind(window)
  window.requestAnimationFrame = (cb: FrameRequestCallback) => raf0((t: number) => { const t0 = performance.now(); try { cb(t) } finally { if (w.__pf.on) w.__pf.js += performance.now() - t0 } })
  const tick = (t: number): void => { const s = w.__pf; if (s.on) { if (s.last) s.d.push(t - s.last); s.last = t } raf0(tick) }
  raf0(tick)
}
const begin = (p: any) => p.evaluate(() => { const s = (window as any).__pf; s.d = []; s.last = 0; s.js = 0; s.on = true })
const finish = (p: any) => p.evaluate(() => {
  const s = (window as any).__pf; s.on = false
  const d = [...s.d].sort((a: number, b: number) => a - b), n = d.length
  const q = (f: number) => d[Math.min(n - 1, Math.floor(f * n))] ?? 0
  const m = (performance as any).memory
  const cs = [...document.querySelectorAll('canvas')].map(c => `${c.width}x${c.height}`).join('+')
  return { n, med: q(0.5) ? 1000 / q(0.5) : 0, p5: q(0.95) ? 1000 / q(0.95) : 0, long: s.d.filter((x: number) => x > 50).length, worst: d[n - 1] ?? 0, js: n ? s.js / n : 0,
    heap: m ? m.usedJSHeapSize / 1048576 : NaN, vis: document.visibilityState, canvases: cs, ended: false }
})
const renderer = (p: any) => p.evaluate(() => {
  try { const g = document.createElement('canvas').getContext('webgl') as WebGLRenderingContext; const e = g.getExtension('WEBGL_debug_renderer_info'); return e ? g.getParameter(e.UNMASKED_RENDERER_WEBGL) : g.getParameter(g.RENDERER) } catch { return 'no webgl' }
})

type Row = { game: string; vp: string; leg: string; med: number; p5: number; long: number; worst: number; js: number; heap: number; canvases: string; ended: boolean; note: string }
const rows: Row[] = []
let blocked = 0, gpu = ''
const ctx = await br.createBrowserContext()
if (KEY) { const p = await ctx.newPage(); await p.goto(`${url}/owner?key=${encodeURIComponent(KEY)}`, { waitUntil: 'domcontentloaded', timeout: 120000 }); await sleep(1500); await p.close() }
for (const [W, H] of vps) for (const g of games) {
  const p = await ctx.newPage()
  try {
    await p.setViewport({ width: W, height: H, deviceScaleFactor: DSF })
    await p.setRequestInterception(true)
    p.on('request', (r: any) => { if (r.method() === 'POST' && r.url().includes('/api/arcade')) { blocked++; r.abort() } else r.continue() })
    await p.evaluateOnNewDocument('window.__name = (f) => f')
    await p.evaluateOnNewDocument(PROBE)
    if (DESK) await p.evaluateOnNewDocument(DESKTOP_CSS)
    if (CSS) await p.evaluateOnNewDocument((css: string) => { document.addEventListener('DOMContentLoaded', () => { const st = document.createElement('style'); st.textContent = css; document.head.appendChild(st) }) }, CSS)
    if (CPU2D) await p.evaluateOnNewDocument(() => { const g0 = HTMLCanvasElement.prototype.getContext as any; (HTMLCanvasElement.prototype as any).getContext = function (k: string, o?: any) { return g0.call(this, k, k === '2d' ? { ...(o || {}), willReadFrequently: true } : o) } })
    if (NOSHADOW) await p.evaluateOnNewDocument(() => { Object.defineProperty(CanvasRenderingContext2D.prototype, 'shadowBlur', { set() {}, get() { return 0 }, configurable: true }) })
    await p.goto(`${url}/${g}${QS}`, { waitUntil: 'networkidle2', timeout: 90000 })
    if (new URL(p.url()).pathname !== `/${g}`) { rows.push({ game: g, vp: `${W}x${H}`, leg: 'title', med: 0, p5: 0, long: 0, worst: 0, js: 0, heap: NaN, canvases: '', ended: false, note: `redirected to ${new URL(p.url()).pathname}` }); continue }
    if (!gpu) gpu = await renderer(p)
    await sleep(2500)
    await begin(p); await sleep(secs * 1000)
    const t = await finish(p)
    rows.push({ game: g, vp: `${W}x${H}`, leg: 'title', ...t, ended: false, note: t.vis !== 'visible' ? `tab ${t.vis}` : '' })
    await (START[g] ?? enterStart)(p); await sleep(1000)
    await begin(p)
    if (KEEP[g]) await KEEP[g](p, secs * 1000); else await sleep(secs * 1000)
    const r = await finish(p)
    const ended = await p.evaluate((s: string) => new RegExp(s, 'i').test(document.body.innerText), END.source)
    rows.push({ game: g, vp: `${W}x${H}`, leg: 'play', ...r, ended, note: r.vis !== 'visible' ? `tab ${r.vis}` : '' })
  } catch (e: any) { rows.push({ game: g, vp: `${W}x${H}`, leg: 'err', med: 0, p5: 0, long: 0, worst: 0, js: 0, heap: NaN, canvases: '', ended: false, note: String(e?.message ?? e).slice(0, 80) }) }
  finally { await p.close().catch(() => {}) }
  const l = rows.slice(-2).map(x => `${x.leg} ${x.med.toFixed(0)}/${x.p5.toFixed(0)} long ${x.long}`).join(' · ')
  console.log(`  ${g.padEnd(10)} ${W}x${H}  ${l}`)
}
await br.close()
console.log(`\nGPU: ${gl}${CSS ? ` · css ${CSS}` : ''}${DESK ? ' · DESKTOP block injected' : ' · COLUMN layout (no --desk)'}${NOSHADOW ? ' · NOSHADOW' : ''}${CPU2D ? ' · CPU2D' : ''}${DSF !== 1 ? ` · dsf ${DSF}` : ''}${QS ? ` · ${QS}` : ''} · renderer ${gpu} · ${secs} s windows · POSTs to /api/arcade blocked: ${blocked}`)
console.log('| game | viewport | leg | rAF/s median | p5 | long >50ms | worst ms | JS ms/frame | heap MB | canvas px | note | verdict |')
console.log('|---|---|---|---|---|---|---|---|---|---|---|---|')
let reds = 0
for (const r of rows) {
  const red = r.leg === 'err' || r.med < 50 || r.long > 3
  if (red && !r.note.startsWith('redirected')) reds++
  console.log(`| ${r.game} | ${r.vp} | ${r.leg} | ${r.med.toFixed(1)} | ${r.p5.toFixed(1)} | ${r.long} | ${r.worst.toFixed(0)} | ${r.js.toFixed(1)} | ${isNaN(r.heap) ? '-' : r.heap.toFixed(1)} | ${r.canvases} | ${[r.ended ? 'run ended in window' : '', r.note].filter(Boolean).join('; ')} | ${red ? 'RED' : 'ok'} |`)
}
console.log(`\nREDS ${reds}`)
process.exit(0)
