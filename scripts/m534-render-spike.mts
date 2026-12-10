// ── BETA M534 (b): THE 90-KEEPER CRUCIBLE RENDER SPIKE, measured (a READING, not a pass/fail gate) ───────────────────────────────
// Drives /spikes/m534 (owner-only, throwaway: src/app/spikes/m534/run.ts) through each config and prints one table row each:
// fps, frame time p50/p95/p99 (rAF intervals), JS cpu ms/frame, draw calls + triangles (renderer.info, per frame, median), est GPU MB.
// Configs: N in --ns (10,30,60,90) x mode game|batched on WebGL, then WebGPU (game mode) per N if the browser gives a WebGPU adapter
// (else ONE probe row says what it got). --secs per config (default 60), shots to --out (docs/looks/m534-<date>/).
//   EliteDesk real GPU:  tools/edesk-check.sh scripts/m534-render-spike.mts --gl d3d12
//   flags: --url https://ather.games  --ns 10,30,60,90  --secs 60  --modes game,batched  --webgpu 1|0  --vsync 0|1 (default 0 = uncapped)
// Owner: OWNER_KEY from env (the EliteDesk's owner.env) or .env.
import puppeteer, { type Browser } from 'puppeteer-core'
import { mkdirSync, existsSync, readFileSync, writeFileSync } from 'node:fs'
const flag = (n: string, d: string) => { const i = process.argv.indexOf(n); return i > 0 ? process.argv[i + 1] : d }
const url = flag('--url', 'https://ather.games'), date = new Date().toISOString().slice(0, 10)
const out = flag('--out', `docs/looks/m534-${date}`), NS = flag('--ns', '10,30,60,90').split(',').map(Number)
const SECS = Number(flag('--secs', '60')), MODES = flag('--modes', 'game,batched').split(','), WEBGPU = flag('--webgpu', '1') === '1'
const GL = flag('--gl', 'swiftshader'), VSYNC = flag('--vsync', '0') === '1'
const KEY = process.env.OWNER_KEY ?? (existsSync('.env') ? (readFileSync('.env', 'utf8').match(/^OWNER_KEY=(.*)$/m)?.[1] ?? '') : '')
if (!KEY) { console.log('no OWNER_KEY'); process.exit(2) }
mkdirSync(out, { recursive: true })
const HW = GL === 'd3d12'
const baseArgs = ['--no-sandbox', '--disable-dev-shm-usage', '--mute-audio', '--enable-precise-memory-info',
  ...(VSYNC ? [] : ['--disable-gpu-vsync', '--disable-frame-rate-limit']),
  ...(HW ? ['--use-gl=angle', '--use-angle=gl-egl', '--ignore-gpu-blocklist', '--enable-gpu-rasterization'] : ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'])]
const env = (HW ? { ...process.env, GALLIUM_DRIVER: 'd3d12', LD_LIBRARY_PATH: ['/usr/lib/wsl/lib', process.env.LD_LIBRARY_PATH].filter(Boolean).join(':') } : process.env) as Record<string, string>
const launch = (extra: string[]) => puppeteer.launch({ protocolTimeout: 180000, executablePath: process.env.CHROME ?? '/usr/bin/chromium-browser', env, args: [...baseArgs, ...extra] })

type Res = Record<string, unknown> & { done?: boolean; error?: string }
const rows: Res[] = []
async function one(br: Browser, n: number, mode: string, gpu: string): Promise<Res> {
  const p = await br.newPage()
  const errs: string[] = []
  p.on('pageerror', e => errs.push(String(e).slice(0, 200)))
  p.on('console', m => { if (m.type() === 'error') errs.push('console: ' + m.text().slice(0, 200)) })
  try {
    await p.setViewport({ width: 1280, height: 800 })
    await p.setCookie({ name: 'ather_owner', value: KEY, domain: new URL(url).hostname, path: '/', httpOnly: true })
    const u = `${url}/spikes/m534?n=${n}&mode=${mode}&gpu=${gpu}&secs=${SECS}`
    const resp = await p.goto(u, { waitUntil: 'domcontentloaded', timeout: 120000 })
    if (resp?.status() !== 200) return { n, mode, gpu, error: `HTTP ${resp?.status()}` }
    const vis = await p.evaluate(() => document.visibilityState)
    await p.waitForFunction('window.__m534 && window.__m534.done', { timeout: (SECS + 240) * 1000, polling: 1000 })
    const r = await p.evaluate(() => (window as unknown as { __m534: Res }).__m534) as Res
    const shot = `${out}/n${n}-${mode}-${gpu}.jpg`
    await new Promise(res => setTimeout(res, 1500))   // UI settle: the page stops drawing a few frames after done
    let shotErr = ''
    try { await Promise.race([p.screenshot({ path: shot as `${string}.jpg`, type: 'jpeg', quality: 80 }), new Promise((_, rej) => setTimeout(() => rej(new Error('shot timeout 60s')), 60000))]) } catch (e) { shotErr = String(e).slice(0, 80) }
    return { ...r, vis, shot: shotErr ? `FAILED ${shotErr}` : shot, errs: errs.slice(0, 4) }
  } catch (e) {
    const st = await p.evaluate(() => JSON.stringify({ s: document.getElementById('m534-status')?.textContent, m: (window as unknown as { __m534?: unknown }).__m534 })).catch(() => '?')
    return { n, mode, gpu, error: String(e).slice(0, 120) + ' state=' + String(st).slice(0, 400), errs: errs.slice(0, 4) }
  } finally { await p.close().catch(() => {}) }
}
const line = (r: Res) => {
  if (r.error) return `| ${r.n} | ${r.mode} | ${r.gpu} | ERROR ${r.error} ${(r.errs as string[] | undefined)?.join(' / ') ?? ''} |`
  const g = r.gpuEst as { totalMB: number; geoMB: number } | undefined
  return `| ${r.n} | ${r.mode} | ${r.gpu}/${r.backend} | ${r.fps} | ${r.p50} | ${r.p95} | ${r.p99} | ${r.cpuP50} | ${r.calls} | ${r.tris} | ${g?.totalMB} (geo ${g?.geoMB}) | ${r.jsHeapMB} | ${r.nearAtEnd} | ${r.shotsPerS} | ${r.tracers} |`
}
console.log(`M534 render spike: ${url} gl=${GL} vsync=${VSYNC ? 'on' : 'OFF (uncapped)'} secs=${SECS}`)
console.log('| N | mode | renderer | fps | p50 ms | p95 ms | p99 ms | JS ms p50 | draw calls | triangles | est GPU MB | JS heap MB | full rigs | shots/s | tracers live |')
console.log('|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|')
let rc = 0
{
  const br = await launch([])
  try {
    for (const mode of MODES) for (const n of NS) { const r = await one(br, n, mode, 'webgl'); rows.push(r); console.log(line(r)); if (r.error) rc = 1 }
    if (rows[0] && !rows[0].error) console.log(`webgl renderer: ${rows[0].glRenderer} · meshes/keeper ${rows[0].meshesPerKeeper} · city parts ${rows[0].cityParts}`)
  } finally { await br.close() }
}
if (WEBGPU) {
  const br = await launch(['--enable-unsafe-webgpu', '--enable-features=Vulkan,WebGPU'])
  try {
    const probe = await one(br, NS[0], 'game', 'webgpu'); rows.push(probe); console.log(line(probe))
    console.log(`webgpu probe: navigator.gpu=${probe.navigatorGpu} adapter=${JSON.stringify(probe.adapter)} backend=${probe.backend}`)
    if (!probe.error && probe.backend === 'webgpu') for (const n of NS.slice(1)) { const r = await one(br, n, 'game', 'webgpu'); rows.push(r); console.log(line(r)) }
  } finally { await br.close() }
}
writeFileSync(`${out}/results.json`, JSON.stringify(rows, null, 1))
console.log(`results -> ${out}/results.json`)
process.exit(rc)
