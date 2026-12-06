// BETA M492 (12-06): Alex's Ather garden went WHITE ~35 s in (WebGL Context Lost, no recovery). Two modes:
//  --mode prove (default; box, swiftshader, garden only): the page's context-loss guard (shared/gl-loss-guard.tsx) works.
//     A. loseContext() -> window.__glLoss.lost; restoreContext() -> lost false, no card, the renderer draws again (calls > 0,
//        the canvas is not white)  B. loseContext() with NO restore -> the 'Graphics reset' card shows after the grace
//     C. ?underlay=0 drops every underlay mesh (and the default keeps them)  D. 0 page errors
//  --mode soak (EliteDesk, real UHD 630 via mesa d3d12): the garden at 1280x800 held STILL for --soak game seconds, once WITH
//     the M193 underlay and once with ?underlay=0, in ONE run (never loop edesk runs). Every 15 game s: context lost?, draw calls,
//     tris, geometry buffer MB, JS heap; plus the Windows GPU counters (shared / dedicated MB) when powershell.exe answers.
//     Reports; FAILS only if the context is lost in a leg.
//   npx tsx scripts/m492-ctxlost-check.mts [--url https://ather.games] [--mode prove|soak] [--soak 180]
//   tools/edesk-check.sh scripts/m492-ctxlost-check.mts --mode soak --soak 180
import puppeteer from 'puppeteer-core'
import { execSync } from 'node:child_process'
import { mkdirSync, writeFileSync } from 'node:fs'
import { dismissStartCard } from './lib/start-card.mts'
import { installGameClock, waitFor, waitGameSeconds } from './lib/game-time.mts'
const flag = (k: string, d: string) => { const i = process.argv.indexOf(k); return i > 0 ? process.argv[i + 1] : d }
const url = flag('--url', 'https://ather.games').replace(/\/$/, ''), mode = flag('--mode', 'prove'), SOAK = Number(flag('--soak', '180'))
const DIR = flag('--out', 'docs/looks/m492-2026-12-06'); mkdirSync(DIR, { recursive: true })
const sleep = (ms: number) => new Promise(r => setTimeout(r, ms))
const TUT = { v: 1, live: false, greg: { welcome: true, moglins: true, spirits: true, wilds: true }, heard: ['otto', 'tess', 'bonn', 'fennel'], gifts: ['grimoire', 'spike', 'pruner', 'seeds', 'bait', 'rinquest'], b2: 'accepted', baitDay: null, m70: 'none', m70node: null, m70side: 'none', folded: true }
const hw = mode === 'soak'
const glArgs = hw ? ['--use-gl=angle', '--use-angle=gl-egl', '--ignore-gpu-blocklist', '--enable-gpu-rasterization'] : ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader']
const glEnv = hw ? { ...process.env, GALLIUM_DRIVER: 'd3d12', LD_LIBRARY_PATH: ['/usr/lib/wsl/lib', process.env.LD_LIBRARY_PATH].filter(Boolean).join(':') } : process.env
const results: { name: string; ok: boolean; note: string }[] = []
const check = (name: string, ok: boolean, note: string) => { results.push({ name, ok, note }); console.log(`${ok ? 'PASS' : 'FAIL'} ${name}: ${note}`) }
const errs: string[] = []
const br = await puppeteer.launch({ env: glEnv as Record<string, string>, protocolTimeout: 900000, executablePath: process.env.CHROME ?? '/usr/bin/chromium-browser',
  args: ['--no-sandbox', '--disable-dev-shm-usage', '--mute-audio', '--enable-precise-memory-info', '--window-size=1280,800', ...glArgs] })

async function open(q: string) {
  const p = await br.newPage()
  p.on('pageerror', e => errs.push(String(e).slice(0, 160)))
  p.on('console', m => { const t = m.text(); if (/context|M492/i.test(t)) console.log('  [page]', t.slice(0, 140)) })
  await p.setViewport({ width: 1280, height: 800 })
  await p.evaluateOnNewDocument('window.__name = (f) => f')
  await p.evaluateOnNewDocument((tut: unknown) => {
    const w = window as any, hub = new EventTarget(), seen: any = { scenes: [], renderers: [] }
    hub.addEventListener('observe', (e: Event) => { const d = (e as CustomEvent).detail; if (d?.isScene) seen.scenes.push(d); if (d?.render && d?.domElement) seen.renderers.push(d) })
    w.__THREE_DEVTOOLS__ = hub; w.__probe = seen
    localStorage.setItem('ather:epoch', '2'); localStorage.setItem('ather:shimmer:birthRune', 'star'); localStorage.setItem('open.tutorial.v1', JSON.stringify(tut))
    const owned: string[] = []; for (let i = 0; i < 15; i++) for (let j = 0; j < 15; j++) owned.push(`${i},${j}`)
    localStorage.setItem('ather.garden.v1', JSON.stringify({ owned, grey: 0, pages: 9, layout: 3 }))
  }, TUT)
  const clk = await installGameClock(p)
  await p.goto(`${url}/shimmer/open/ather?spine=0&hour=14${q}`, { waitUntil: 'load', timeout: 400000 })
  await p.waitForFunction(() => !!(window as any).__ather?.state && !!(window as any).__green, { timeout: 400000, polling: 1000 })
  await waitGameSeconds(clk, 4, { capRealS: 120 })
  try { await dismissStartCard(p) } catch (e) { console.log('start card stays (headless pointer lock):', String(e).slice(0, 80)) }
  return { p, clk }
}
// one reading off the live renderer: calls/tris of its last frame, unique geometry buffer bytes in the scene, underlay meshes
const read = (p: any) => p.evaluate(() => {
  const w = window as any, pr = w.__probe, R = pr.renderers[pr.renderers.length - 1]; let s: any = null, best = -1
  for (const sc of pr.scenes) { let n = 0; sc.traverse(() => n++); if (n > best) { best = n; s = sc } }
  const seen = new Set<any>(); let bytes = 0, under = 0, underBytes = 0
  const gb = (g: any) => { let b = 0; for (const k in g.attributes) b += g.attributes[k].array?.byteLength ?? 0; if (g.index) b += g.index.array.byteLength; return b }
  s?.traverse((o: any) => { if (!o.geometry || seen.has(o.geometry)) return; seen.add(o.geometry); const b = gb(o.geometry); bytes += b; if (o.userData?.groundUnderlay) { under++; underBytes += b } })
  const gl = R.getContext(), m = (performance as any).memory
  return { lost: gl.isContextLost(), calls: R.info.render.calls, tris: R.info.render.triangles, geoms: R.info.memory.geometries, textures: R.info.memory.textures,
    bufMB: +(bytes / 1048576).toFixed(1), under, underMB: +(underBytes / 1048576).toFixed(1), heapMB: m ? Math.round(m.usedJSHeapSize / 1048576) : null, glLoss: w.__glLoss ?? null, card: !!document.querySelector('[data-gl-loss-card]') }
})
// share of near-white pixels in the canvas frame (a white canvas = the bug)
const whiteShare = (p: any) => p.evaluate(() => new Promise<number>(res => requestAnimationFrame(() => {
  const cv = document.querySelector('canvas') as HTMLCanvasElement, c = document.createElement('canvas'); c.width = 160; c.height = 100
  const x = c.getContext('2d')!; x.drawImage(cv, 0, 0, 160, 100); const d = x.getImageData(0, 0, 160, 100).data; let wh = 0
  for (let i = 0; i < d.length; i += 4) if (d[i] > 240 && d[i + 1] > 240 && d[i + 2] > 240) wh++
  res(wh / (160 * 100))
})))
function winGpu(): { sharedMB: number; dedicatedMB: number } | null {
  try {
    const ps = `$s=(Get-Counter '\\GPU Process Memory(*)\\Shared Usage').CounterSamples|Measure-Object CookedValue -Sum;$d=(Get-Counter '\\GPU Process Memory(*)\\Dedicated Usage').CounterSamples|Measure-Object CookedValue -Sum;"$([math]::Round($s.Sum/1MB)) $([math]::Round($d.Sum/1MB))"`
    const out = execSync(`powershell.exe -NoProfile -Command "${ps.replace(/"/g, '\\"')}"`, { timeout: 30000 }).toString().trim().split(/\s+/).map(Number)
    return Number.isFinite(out[0]) ? { sharedMB: out[0], dedicatedMB: out[1] } : null
  } catch { return null }
}

if (mode === 'prove') {
  const { p, clk } = await open('')
  const r0 = await read(p)
  console.log('start', JSON.stringify(r0))
  const lose = (restore: boolean) => p.evaluate(async (restore: boolean) => {
    const w = window as any, R = w.__probe.renderers[w.__probe.renderers.length - 1], ext = R.getContext().getExtension('WEBGL_lose_context')
    ext.loseContext(); await new Promise(f => setTimeout(f, 800))
    const mid = { lost: R.getContext().isContextLost(), glLoss: w.__glLoss ?? null }
    if (restore) ext.restoreContext()
    return mid
  }, restore)
  const mid = await lose(true)
  console.log('lost', JSON.stringify(mid))
  const back = await waitFor(clk, async () => { const r = await read(p); return !r.lost && r.calls > 0 && r.glLoss && !r.glLoss.lost }, { gameS: 10, capRealS: 120 })
  await waitGameSeconds(clk, 3, { capRealS: 60 })
  const r1 = await read(p), white1 = await whiteShare(p)
  await p.screenshot({ path: `${DIR}/a-restored.png` })
  check('A lose -> restore: scene back', mid.lost && mid.glLoss?.lost === true && back.ok && !r1.lost && r1.calls > 0 && !r1.card && white1 < 0.5,
    `mid lost=${mid.lost} guard=${JSON.stringify(mid.glLoss)} · after restore lost=${r1.lost} calls=${r1.calls} (start ${r0.calls}) tris=${r1.tris} card=${r1.card} white=${(100 * white1).toFixed(1)}%`)
  await lose(false)
  const card = await waitFor(clk, async () => (await read(p).catch(() => ({ card: false }))).card, { gameS: 8, capRealS: 60 })
  await p.screenshot({ path: `${DIR}/b-card.png` })
  const txt = await p.evaluate(() => document.querySelector('[data-gl-loss-card]')?.textContent ?? '')
  check('B lose, no restore: reload card', card.ok && /Graphics reset/.test(txt), `card shown=${card.ok} text="${txt}"`)
  await p.close()
  const off = await open('&underlay=0'), r2 = await read(off.p)
  check('C ?underlay=0', r0.under > 0 && r2.under === 0, `underlay meshes default ${r0.under} (${r0.underMB} MB) · ?underlay=0 ${r2.under} · calls ${r0.calls} -> ${r2.calls}, tris ${r0.tris} -> ${r2.tris}`)
  await off.p.close()
} else {
  const base = winGpu()
  console.log('windows GPU before the browser:', JSON.stringify(base))
  const legs: any[] = []
  for (const [name, q] of [['underlay-on', ''], ['underlay-off', '&underlay=0']] as const) {
    const { p, clk } = await open(q)
    const samples: any[] = []
    let lostAt: number | null = null
    let game = 0
    const t0 = Date.now()
    while (game < SOAK) {
      const w = await waitGameSeconds(clk, 15, { capRealS: 240 })
      game += w.gameS
      const r = await read(p), g = winGpu()
      const s = { gameS: Math.round(game), realS: Math.round((Date.now() - t0) / 1000), ...r, win: g }
      samples.push(s); console.log(`  ${name}`, JSON.stringify(s))
      if (r.lost && lostAt === null) { lostAt = s.realS; break }
      if (Date.now() - t0 > 1500 * 1000) { console.log('  real cap 1500 s'); break }
    }
    await p.screenshot({ path: `${DIR}/soak-${name}.png` }).catch(() => {})
    const last = samples[samples.length - 1], peakShared = Math.max(...samples.map(s => s.win?.sharedMB ?? -1))
    legs.push({ name, lostAt, last, peakSharedMB: peakShared, samples })
    check(`soak ${name}`, lostAt === null, `${lostAt === null ? 'context held' : `CONTEXT LOST at ${lostAt} s real`} · ${last.gameS} game s / ${last.realS} real s · calls ${last.calls} · tris ${last.tris} · geometry buffers ${last.bufMB} MB (underlay ${last.under} meshes, ${last.underMB} MB) · heap ${last.heapMB} MB · win GPU shared peak ${peakShared} MB (before browser ${base?.sharedMB ?? 'n/a'}), dedicated ${last.win?.dedicatedMB ?? 'n/a'} MB`)
    await p.close()
  }
  writeFileSync(`${DIR}/soak-result.json`, JSON.stringify({ base, legs }, null, 1))
}
check('D page errors', errs.length === 0, `${errs.length} ${errs.slice(0, 3).join(' | ')}`)
await br.close()
const fail = results.filter(x => !x.ok).length
console.log(fail ? `${fail} FAIL` : 'ALL PASS')
process.exit(fail ? 1 : 0)
