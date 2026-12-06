// ── BETA M286 s4a: CALM GROUND on PROD: live (bare url) vs ?ground2=calm, same session, 1280x800 game camera ─────────────
// Alex 12-03 RESET: the A/B/C grass all reuse one image, too large + sharp, it calls the eye. s4a = texture only: grass/loam/soil
// lose the tile pattern, path/stone/sand keep it blurred at half contrast, world-space macro hue/brightness noise, gentle distance tone.
// Legs: 'live' (bare url, today) and 'calm'. Each visits the garden, the Glade lawn and the Wilds meadow, shoots CLOSE + MID,
// reads rAF frame time, GL draws per frame and texture upload bytes (a WebGL hook: every texImage/texStorage level-0 byte, 4 B/px),
// and on the calm leg a SAME-PAGE A/B (window.__groundCalm.on off/on, alternated, 3x each, medians).
// Asserts: bare url has no __groundCalm (default unchanged); calm has it (64 px noise); 0 page / 0 shader errors; same-page calm frame
// time <= off + 3 ms per zone; calm texture bytes <= live + 64 KB; the garden lawn is QUIETER on calm (mean abs Laplacian of the lawn
// crop's luminance, the high-frequency energy, lower than live) and differs on screen.
//   npx tsx scripts/m286s4a-calm-check.mts [--url https://ather.games] [--gl d3d12|swiftshader] [--out dir] [--b64 1]
// Wilds leg: run on the EliteDesk only (tools/edesk-check.sh), never in the box browser.
import puppeteer, { type Page } from 'puppeteer-core'
import sharp from 'sharp'
import { mkdirSync, readFileSync, writeFileSync, existsSync } from 'fs'
import { dismissStartCard } from './lib/start-card.mts'
import { wildsAt } from './lib/wilds-tp.mts'
const flag = (n: string, d: string) => { const i = process.argv.indexOf(n); return i > 0 ? process.argv[i + 1] : d }
const url = flag('--url', 'https://ather.games').replace(/\/$/, ''), out = flag('--out', '/tmp/m286s4a-calm'), gl = flag('--gl', 'd3d12')
const B64 = flag('--b64', '0') === '1', VW = 1280, VH = 800
mkdirSync(out, { recursive: true })
const sleep = (ms: number) => new Promise(r => setTimeout(r, ms))
let pass = 0; const fails: string[] = []; const errs: string[] = []; const shaderErrs: string[] = []
const ok = (c: boolean, m: string) => { if (c) { pass++; console.log('  ok  ', m) } else { fails.push(m); console.log('  FAIL', m) } }
const until = async (f: () => Promise<boolean>, ms: number) => { const t = Date.now() + ms; while (Date.now() < t) { if (await f().catch(() => false)) return true; await sleep(1000) } return false }
const TUT = { v: 1, live: false, greg: { welcome: true, moglins: true, spirits: true, wilds: true }, heard: ['otto', 'tess', 'bonn', 'fennel'], gifts: ['grimoire', 'spike', 'pruner', 'seeds', 'bait', 'rinquest'], b2: 'accepted', baitDay: null, m70: 'none', m70m: 'none' }
const MEADOW = { x: -330, z: 1520 }
const ZONES = ['garden', 'glade', 'wilds'] as const
const LEGS = ['live', 'calm'] as const
const glArgs = gl === 'd3d12' ? ['--use-gl=angle', '--use-angle=gl-egl', '--ignore-gpu-blocklist', '--enable-gpu-rasterization'] : ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader']
const glEnv = gl === 'd3d12' ? { ...process.env, GALLIUM_DRIVER: 'd3d12', LD_LIBRARY_PATH: ['/usr/lib/wsl/lib', process.env.LD_LIBRARY_PATH].filter(Boolean).join(':') } : process.env
const br = await puppeteer.launch({ env: glEnv as Record<string, string>, protocolTimeout: 600000, executablePath: process.env.CHROME ?? '/usr/bin/chromium-browser', args: ['--no-sandbox', '--disable-dev-shm-usage', '--mute-audio', ...glArgs] })
const ft: Record<string, number> = {}, draws: Record<string, number> = {}, ab: Record<string, [number, number]> = {}, texB: Record<string, number> = {}, mem: Record<string, unknown> = {}

/** WebGL hook (before any page script): draw-call counter + texture upload bytes (level 0, 4 B/px) */
const HOOK = () => {
  const w = window as any; w.__m286 = { draws: 0, texBytes: 0, texUploads: 0 }
  for (const C of [w.WebGL2RenderingContext, w.WebGLRenderingContext].filter(Boolean)) {
    const P = C.prototype
    for (const k of ['drawElements', 'drawArrays', 'drawElementsInstanced', 'drawArraysInstanced']) { const o = P[k]; if (o) P[k] = function (...a: unknown[]) { w.__m286.draws++; return o.apply(this, a) } }
    const sz = (a: any[], dims: number) => {
      // texImage2D(target, level, ifmt, w, h, border, fmt, type, src) | texImage2D(target, level, ifmt, fmt, type, source)
      if (a[1] !== 0) return 0
      if (dims === 2) return typeof a[3] === 'number' && typeof a[4] === 'number' && a.length >= 8 ? a[3] * a[4] * 4 : (a[5]?.width ?? a[5]?.videoWidth ?? 0) * (a[5]?.height ?? a[5]?.videoHeight ?? 0) * 4
      return a[3] * a[4] * a[5] * 4
    }
    for (const [k, d] of [['texImage2D', 2], ['texImage3D', 3]] as const) { const o = P[k]; if (o) P[k] = function (...a: any[]) { const b = sz(a, d); if (b) { w.__m286.texBytes += b; w.__m286.texUploads++ } return o.apply(this, a) } }
    for (const [k, d] of [['texStorage2D', 2], ['texStorage3D', 3]] as const) { const o = P[k]; if (o) P[k] = function (...a: any[]) { const b = d === 2 ? a[3] * a[4] * 4 : a[3] * a[4] * a[5] * 4; w.__m286.texBytes += b; w.__m286.texUploads++; return o.apply(this, a) } }
  }
}

/** mean frame time (ms) + GL draws per frame over ms of rAF */
async function frames(p: Page, ms: number) {
  return p.evaluate((ms: number) => new Promise<[number, number]>(res => { const w = window as any; let n = 0; const d0 = w.__m286.draws, t0 = performance.now(); const f = () => { n++; if (performance.now() - t0 < ms) requestAnimationFrame(f); else res([(performance.now() - t0) / n, (w.__m286.draws - d0) / n]) }; requestAnimationFrame(f) }), ms)
}
/** high-frequency energy of a crop: mean |Laplacian| of luminance (0-255 scale) */
async function busy(f: string, c: { left: number; top: number; width: number; height: number }) {
  const { data, info } = await sharp(f).extract(c).greyscale().raw().toBuffer({ resolveWithObject: true })
  const W = info.width, H = info.height; let s = 0, n = 0
  for (let y = 1; y < H - 1; y++) for (let x = 1; x < W - 1; x++) { const i = y * W + x; s += Math.abs(4 * data[i] - data[i - 1] - data[i + 1] - data[i - W] - data[i + W]); n++ }
  return s / n
}
async function groundDiff(a: string, b: string, crop: { left: number; top: number; width: number; height: number }) {
  const [x, y] = await Promise.all([a, b].map(f => sharp(f).extract(crop).raw().toBuffer()))
  let s = 0; for (let i = 0; i < x.length; i++) s += Math.abs(x[i] - y[i]); return s / x.length
}
async function greenness(buf: Buffer) {
  const { data, info } = await sharp(buf).extract({ left: 200, top: 300, width: 880, height: 380 }).raw().toBuffer({ resolveWithObject: true })
  let g = 0; for (let i = 0; i < data.length; i += info.channels) if (data[i + 1] > data[i] + 18 && data[i + 1] > data[i + 2] + 18) g++
  return g / (data.length / info.channels)
}
/** the greenest 480x300 window of a frame (the lawn crop), scored on the live frame, used for both legs */
async function lawnCrop(f: string) {
  let best = { left: 400, top: 380, width: 480, height: 300 }, bestG = -1
  for (const left of [40, 360, 640]) for (const top of [110, 280, 450]) {
    const c = { left, top, width: 480, height: 300 }
    const { data, info } = await sharp(f).extract(c).raw().toBuffer({ resolveWithObject: true })
    let g = 0; for (let i = 0; i < data.length; i += info.channels) if (data[i + 1] > data[i] + 18 && data[i + 1] > data[i + 2] + 18) g++
    if (g > bestG) { bestG = g; best = c }
  }
  return best
}
const lawnYaw: Record<string, number> = {}
async function frameLawn(p: Page, zone: string, yaw0: number) {
  if (lawnYaw[zone] != null) return lawnYaw[zone]
  let best = yaw0, bestG = -1
  for (let k = 0; k < 8; k++) {
    const y = yaw0 + k * Math.PI / 4
    await p.evaluate((y: number) => (window as any).__ather.look?.(y, -0.6), y); await sleep(1200)
    const g = await greenness(Buffer.from(await p.screenshot({ type: 'png' })))
    if (g > bestG) { bestG = g; best = y }
  }
  console.log(`  READING ${zone}: lawn yaw ${best.toFixed(2)} (green ${(bestG * 100).toFixed(0)}% of the ground band)`)
  return (lawnYaw[zone] = best)
}
async function spot(p: Page, leg: string, zone: string, yaw: number | null) {
  yaw = await frameLawn(p, zone, yaw ?? await p.evaluate(() => (window as any).__ather.state().yaw) as number)
  const look = (pitch: number) => p.evaluate((y: number | null, pt: number) => { const a = (window as any).__ather; a.look?.(y ?? a.state().yaw, pt) }, yaw, pitch)
  await look(-0.6); await sleep(2500)
  await p.screenshot({ path: `${out}/${zone}-close-${leg}.jpg`, type: 'jpeg', quality: 90 })
  await look(-0.28); await sleep(2500)
  await p.screenshot({ path: `${out}/${zone}-mid-${leg}.jpg`, type: 'jpeg', quality: 90 })
  const [t, d] = await frames(p, 6000); ft[`${zone}-${leg}`] = t; draws[`${zone}-${leg}`] = d
  texB[`${zone}-${leg}`] = await p.evaluate(() => (window as any).__m286.texBytes)
  mem[`${zone}-${leg}`] = await p.evaluate(() => (window as any).__glMemory?.() ?? null)
  if (await p.evaluate(() => !!(window as any).__groundCalm?.on)) {
    const offs: number[] = [], ons: number[] = []
    for (let r = 0; r < 3; r++) for (const v of [false, true]) {
      await p.evaluate((v: boolean) => (window as any).__groundCalm.on(v), v); await sleep(800)
      ;(v ? ons : offs).push((await frames(p, 3500))[0])
    }
    const med = (a: number[]) => a.slice().sort((x, y) => x - y)[1]
    ab[zone] = [med(offs), med(ons)]
    console.log(`  READING ${zone} same-page frame ms: calm off ${offs.map(x => x.toFixed(1))} on ${ons.map(x => x.toFixed(1))}`)
  }
  console.log(`  READING ${zone} ${leg} [${gl} ${VW}]: frame ${t.toFixed(1)} ms (${(1000 / t).toFixed(1)} fps), ${d.toFixed(0)} draws/frame, tex upload ${(texB[`${zone}-${leg}`] / 1048576).toFixed(2)} MB, glMemory ${JSON.stringify(mem[`${zone}-${leg}`])}`)
}

async function run(leg: string) {
  const p = await (await br.createBrowserContext()).newPage()
  p.on('pageerror', e => errs.push(`${leg}: ${String(e).slice(0, 200)}`))
  p.on('console', m => { if (m.type() === 'error' && /shader|WebGLProgram|program not valid|THREE\.WebGL/i.test(m.text())) shaderErrs.push(`${leg}: ${m.text().slice(0, 240)}`) })
  await p.setViewport({ width: VW, height: VH })
  await p.evaluateOnNewDocument('window.__name = (f) => f')
  await p.evaluateOnNewDocument(HOOK)
  await p.evaluateOnNewDocument((tut: unknown, k: string) => {
    if (sessionStorage.getItem(k)) return; sessionStorage.setItem(k, '1')
    localStorage.setItem('ather:shimmer:birthRune', 'star')
    localStorage.setItem('open.tutorial.v1', JSON.stringify(tut))
  }, TUT, `m286s4a-${leg}`)
  try {
    await p.goto(`${url}/shimmer/open/ather?spine=0&hour=11&home=1${leg === 'calm' ? '&ground2=calm' : ''}`, { waitUntil: 'load', timeout: 240000 })
    await p.waitForFunction(() => !!(window as any).__ather?.state, { timeout: 240000 }); await sleep(3000)
    await dismissStartCard(p, 30000).catch(() => false)
    if ((await p.evaluate(() => (window as any).__ather.zone())) !== 'plot') await p.evaluate(() => (window as any).__ather.travel({ kind: 'plot' }))
    ok(await until(() => p.evaluate(() => (window as any).__ather.zone() === 'plot'), 60000), `${leg}: on the keeper's plot`)
    await sleep(4000)
    const gc = await p.evaluate(() => { const g = (window as any).__groundCalm; return g ? { px: g.px, bytes: g.bytes } : null })
    if (leg === 'live') ok(gc === null, 'bare url: no calm ground (default unchanged)')
    else ok(!!gc && gc.px === 64 && gc.bytes === 16384, `calm: the 64 px noise is live ${JSON.stringify(gc)}`)
    const yaw0 = await p.evaluate(() => (window as any).__ather.state().yaw + Math.PI) as number
    await spot(p, leg, 'garden', yaw0)
    await p.evaluate(() => (window as any).__ather.travel({ kind: 'glade' }))
    ok(await until(() => p.evaluate(() => (window as any).__ather.zone() === 'glade'), 120000), `${leg}: in the Glade`)
    await sleep(6000)
    await p.evaluate(() => { const a = (window as any).__ather, gx = -212, gz = 212, sx = gx + 15, sz = gz + 12; a.gladeAt(sx, sz, Math.atan2(sx - gx, sz - gz) + Math.PI) })
    await sleep(3000)
    await spot(p, leg, 'glade', null)
    await wildsAt(p, MEADOW.x, MEADOW.z, { yaw: 0.6, pin: true, log: false })
    await sleep(6000)
    await spot(p, leg, 'wilds', 0.6)
  } catch (e) { ok(false, `${leg}: crashed ${String(e).slice(0, 300)}`) }
  await p.close()
}

async function sheet() {
  const cell = (f: string) => existsSync(`${out}/${f}`) ? `data:image/jpeg;base64,${readFileSync(`${out}/${f}`).toString('base64')}` : ''
  const W = 600, H = 375
  const NAME: Record<string, string> = { live: 'LIVE today (bare url)', calm: 'CALM (?ground2=calm)' }
  let html = `<html><body style="margin:0;background:#15120f;color:#eee;font:15px system-ui"><div style="padding:8px 10px;font-size:19px">M286 s4a: CALM GROUND vs live on ${url.replace(/^https?:\/\//, '')} (${gl}, 1280x800 game camera, hour 11). Texture only: no tile pattern on grass, soft world-space colour patches, gentle distance tone.</div><table style="border-collapse:collapse"><tr><td></td>`
  for (const l of LEGS) html += `<td style="text-align:center;padding:4px">${NAME[l]}</td>`
  html += '</tr>'
  for (const z of ZONES) for (const d of ['close', 'mid']) {
    html += `<tr><td style="padding:4px 8px;writing-mode:vertical-rl;transform:rotate(180deg)">${z} ${d}</td>`
    for (const l of LEGS) { const s = cell(`${z}-${d}-${l}.jpg`); html += `<td style="padding:2px"><div style="width:${W}px;height:${H}px;background:#000">${s ? `<img src="${s}" width=${W} height=${H}>` : 'missing'}</div></td>` }
    html += '</tr>'
  }
  for (const z of ZONES) {
    html += `<tr><td style="padding:4px 8px;writing-mode:vertical-rl;transform:rotate(180deg)">${z} lawn 1:1</td>`
    for (const l of LEGS) {
      const f = `${out}/${z}-close-${l}.jpg`, ref = `${out}/${z}-close-live.jpg`
      const s = existsSync(f) ? `data:image/jpeg;base64,${(await sharp(f).extract(await lawnCrop(existsSync(ref) ? ref : f)).jpeg({ quality: 90 }).toBuffer()).toString('base64')}` : ''
      html += `<td style="padding:2px"><div style="width:${W}px;height:${H}px;background:#000">${s ? `<img src="${s}" width=480 height=300>` : 'missing'}</div></td>`
    }
    html += '</tr>'
  }
  html += '</table></body></html>'
  const p = await (await br.createBrowserContext()).newPage()
  await p.setViewport({ width: 60 + 2 * (W + 4), height: 300 + 9 * (H + 4) })
  await p.setContent(html, { waitUntil: 'load' })
  await p.screenshot({ path: `${out}/sheet.jpg`, type: 'jpeg', quality: 84, fullPage: true })
  await p.close()
}

try { for (const l of LEGS) await run(l); await sheet() } catch (e) { ok(false, `crashed: ${String(e).slice(0, 300)}`) }
for (const z of ZONES) {
  console.log(`  READING ${z}: separate-load frame ms live ${ft[`${z}-live`]?.toFixed(1)} / calm ${ft[`${z}-calm`]?.toFixed(1)}; draws/frame ${draws[`${z}-live`]?.toFixed(0)} / ${draws[`${z}-calm`]?.toFixed(0)}; tex upload MB ${(texB[`${z}-live`] / 1048576)?.toFixed(2)} / ${(texB[`${z}-calm`] / 1048576)?.toFixed(2)}`)
  const A = ab[z]; ok(!!A && A[1] <= A[0] + 3, `${z}: same-page frame time calm on ${A?.[1]?.toFixed(1)} ms vs off ${A?.[0]?.toFixed(1)} ms (<= +3 ms)`)
  ok(texB[`${z}-calm`] != null && texB[`${z}-calm`] <= texB[`${z}-live`] + 65536, `${z}: calm texture upload ${texB[`${z}-calm`]} B <= live ${texB[`${z}-live`]} B + 64 KB`)
}
try {
  const c = await lawnCrop(`${out}/garden-close-live.jpg`)
  const bl = await busy(`${out}/garden-close-live.jpg`, c), bc = await busy(`${out}/garden-close-calm.jpg`, c)
  ok(bc < bl, `garden lawn quieter: high-frequency energy calm ${bc.toFixed(2)} < live ${bl.toFixed(2)}`)
  ok(await groundDiff(`${out}/garden-close-live.jpg`, `${out}/garden-close-calm.jpg`, c) > 1, 'garden: calm differs on screen from live (lawn)')
  for (const z of ['glade', 'wilds']) { try { const cz = await lawnCrop(`${out}/${z}-close-live.jpg`); console.log(`  READING ${z} lawn high-frequency energy live ${(await busy(`${out}/${z}-close-live.jpg`, cz)).toFixed(2)} calm ${(await busy(`${out}/${z}-close-calm.jpg`, cz)).toFixed(2)}`) } catch { /* missing */ } }
} catch { ok(false, 'garden frames missing') }
ok(errs.length === 0, `0 page errors (${errs.length}) ${errs.slice(0, 3).join(' | ')}`)
ok(shaderErrs.length === 0, `0 shader errors (${shaderErrs.length}) ${shaderErrs.slice(0, 3).join(' | ')}`)
await br.close()
if (B64) {
  for (const f of ['sheet.jpg', ...ZONES.flatMap(z => ['close', 'mid'].flatMap(d => LEGS.map(l => `${z}-${d}-${l}.jpg`)))]) {
    try { console.log(`B64_BEGIN ${f}\n${readFileSync(`${out}/${f}`).toString('base64')}\nB64_END`) } catch { /* missing */ }
  }
}
writeFileSync(`${out}/done.txt`, `${pass} pass ${fails.length} fail`)
console.log(`m286s4a-calm-check: ${pass} pass, ${fails.length} fail`)
process.exit(fails.length ? 1 : 0)
