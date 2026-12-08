// ── BETA M286 s5: COMIC GROUND on PROD: live (bare url) vs ?ground2=comic | comicA | comicB, 1280x800 game camera ─────────────
// Alex 12-03 ~14:2x: "what if we went for a comic book look instead of realism ... very minimal on how much we put on each tile".
// s5 = flat cel fill (3 flat bands from a world-space macro field) + sparse ink marks per ~1.5 m cell (grass: hatch ticks (A) /
// V tufts + dots (B) / both (comic); path pebble outlines; stone cracks; loam/soil dashes), no tile pixels, no new texture.
// Legs: live, comic, comicA, comicB. Each visits the garden, the Glade lawn and the Wilds meadow (v1), shoots CLOSE + MID, reads
// rAF frame time, GL draws per frame and texture upload bytes; (the 4th zone, the ?wilds2 Meadows plane, was retired
// with the map, M396 12-04). The 'comic' leg also runs a SAME-PAGE A/B per zone (window.__groundComic.on off/on, PAIRED rounds, median of pair deltas).
// Asserts (M445 12-07: comic = default): ?ground2=0 has no __groundComic, the bare url has mode 0; each comic leg has it with its mode (0/1/2) and the 16 KB noise;
// 0 page / 0 shader errors; same-page median paired delta (comic - off) <= +3 ms per zone; comic texture bytes <= live + 64 KB; the garden
// lawn differs on screen from live. Draws/frame are READ, not asserted (separate loads drift).
//   npx tsx scripts/m286s5-comic-check.mts [--url https://ather.games] [--gl d3d12|swiftshader] [--out dir] [--b64 1]
// Wilds legs: run on the EliteDesk only (tools/edesk-check.sh), never in the box browser.
import puppeteer, { type Page } from 'puppeteer-core'
import sharp from 'sharp'
import { mkdirSync, readFileSync, writeFileSync, existsSync } from 'fs'
import { dismissStartCard } from './lib/start-card.mts'
import { wildsAt } from './lib/wilds-tp.mts'
const flag = (n: string, d: string) => { const i = process.argv.indexOf(n); return i > 0 ? process.argv[i + 1] : d }
const url = flag('--url', 'https://ather.games').replace(/\/$/, ''), out = flag('--out', '/tmp/m286s5-comic'), gl = flag('--gl', 'd3d12')
const B64 = flag('--b64', '0') === '1', VW = 1280, VH = 800, PAIRS = +flag('--pairs', '5')
mkdirSync(out, { recursive: true })
const sleep = (ms: number) => new Promise(r => setTimeout(r, ms))
let pass = 0; const fails: string[] = []; const errs: string[] = []; const shaderErrs: string[] = []
const ok = (c: boolean, m: string) => { if (c) { pass++; console.log('  ok  ', m) } else { fails.push(m); console.log('  FAIL', m) } }
const until = async (f: () => Promise<boolean>, ms: number) => { const t = Date.now() + ms; while (Date.now() < t) { if (await f().catch(() => false)) return true; await sleep(1000) } return false }
const TUT = { v: 1, live: false, greg: { welcome: true, moglins: true, spirits: true, wilds: true }, heard: ['otto', 'tess', 'bonn', 'fennel'], gifts: ['grimoire', 'spike', 'pruner', 'seeds', 'bait', 'rinquest'], b2: 'accepted', baitDay: null, m70: 'none', m70m: 'none' }
// M445 12-07: the v1 meadow (-330,1520) no longer lands on v2 (wildsAt 'never arrived in w0_2', both legs); the Wilds spot is now
// Brightstead's painted plaza (-510,125), where the comic ground also draws the paint layer (the cost case that matters).
const MEADOW = { x: -510, z: 125 }
const ZONES = ['garden', 'glade', 'wilds'] as const
// M445 (Alex 12-07): comic is now the DEFAULT. 'tiles' = the opt-out ?ground2=0 (the old tile ground, the reference leg);
// 'comic' = the BARE url (the default); --legs tiles,comic runs only those two (the default-flip proof + same-page fps A/B).
const ALL_LEGS = ['tiles', 'comic', 'comicA', 'comicB'] as const
const LEGS = flag('--legs', ALL_LEGS.join(',')).split(',').filter(l => (ALL_LEGS as readonly string[]).includes(l))
const MODE: Record<string, number> = { comic: 0, comicA: 1, comicB: 2 }
const glArgs = gl === 'd3d12' ? ['--use-gl=angle', '--use-angle=gl-egl', '--ignore-gpu-blocklist', '--enable-gpu-rasterization'] : ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader']
const glEnv = gl === 'd3d12' ? { ...process.env, GALLIUM_DRIVER: 'd3d12', LD_LIBRARY_PATH: ['/usr/lib/wsl/lib', process.env.LD_LIBRARY_PATH].filter(Boolean).join(':') } : process.env
const br = await puppeteer.launch({ env: glEnv as Record<string, string>, protocolTimeout: 600000, executablePath: process.env.CHROME ?? '/usr/bin/chromium-browser', args: ['--no-sandbox', '--disable-dev-shm-usage', '--mute-audio', ...glArgs] })
const ft: Record<string, number> = {}, draws: Record<string, number> = {}, ab: Record<string, [number, number, number]> = {}, texB: Record<string, number> = {}, mem: Record<string, unknown> = {}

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
  if (leg === 'comic' && await p.evaluate(() => !!(window as any).__groundComic?.on)) {
    // M445 (world-M502s1 12-08): PAIRED rounds, like m445-shader-split: each pair = off + on back to back on this page, the camera
    // re-aimed before every sample and the idle camera held off (a 1 px mousemove every 2 s), the order flipped every pair (off,on /
    // on,off) so a slow drift cancels; the bound reads the MEDIAN of the per-pair deltas (on - off), so a run-to-run baseline swing
    // (1208: off 27.4 one run, 31+ the next) no longer moves it. Bound unchanged: +3 ms.
    await p.evaluate(() => { const w = window as any; if (!w.__m286hold) w.__m286hold = setInterval(() => window.dispatchEvent(new MouseEvent('mousemove', { movementX: 1 } as MouseEventInit)), 2000) })
    const offs: number[] = [], ons: number[] = [], deltas: number[] = []
    for (let r = 0; r < PAIRS; r++) {
      const pair: Record<string, number> = {}
      for (const v of r % 2 ? [true, false] : [false, true]) {
        await p.evaluate((v: boolean) => (window as any).__groundComic.on(v), v); await look(-0.28); await sleep(900)
        pair[String(v)] = (await frames(p, 3500))[0]
      }
      offs.push(pair.false); ons.push(pair.true); deltas.push(pair.true - pair.false)
    }
    await p.evaluate(() => (window as any).__groundComic.on(true))
    const med = (a: number[]) => { const b = a.slice().sort((x, y) => x - y), m = b.length >> 1; return b.length % 2 ? b[m] : (b[m - 1] + b[m]) / 2 }
    ab[zone] = [med(offs), med(ons), med(deltas)]
    console.log(`  READING ${zone} same-page paired frame ms: off ${offs.map(x => x.toFixed(1))} on ${ons.map(x => x.toFixed(1))} delta ${deltas.map(x => (x >= 0 ? '+' : '') + x.toFixed(1))}`)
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
  }, TUT, `m286s5-${leg}`)
  try {
    await p.goto(`${url}/shimmer/open/ather?spine=0&hour=11&home=1${leg === 'tiles' ? '&ground2=0' : leg === 'comic' ? '' : '&ground2=' + leg}`, { waitUntil: 'load', timeout: 240000 })
    await p.waitForFunction(() => !!(window as any).__ather?.state, { timeout: 240000 }); await sleep(3000)
    await dismissStartCard(p, 30000).catch(() => false)
    if ((await p.evaluate(() => (window as any).__ather.zone())) !== 'plot') await p.evaluate(() => (window as any).__ather.travel({ kind: 'plot' }))
    ok(await until(() => p.evaluate(() => (window as any).__ather.zone() === 'plot'), 60000), `${leg}: on the keeper's plot`)
    await sleep(4000)
    const gc = await p.evaluate(() => { const g = (window as any).__groundComic; return g ? { mode: g.mode, dens: g.dens, noiseBytes: g.noiseBytes } : null })
    if (leg === 'tiles') ok(gc === null, '?ground2=0 opt-out: no comic ground (old tiles)')
    else ok(!!gc && gc.mode === MODE[leg] && gc.noiseBytes === 16384 && gc.dens === 1, `${leg}${leg === 'comic' ? ' (BARE url = default)' : ''}: comic ground live, mode ${MODE[leg]} ${JSON.stringify(gc)}`)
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
  // (M396 12-04: the 4th zone, the ?wilds2 Meadows plane, was retired with the map; the Wilds meadow above is the Wilds leg)
}

async function sheet() {
  const cell = (f: string) => existsSync(`${out}/${f}`) ? `data:image/jpeg;base64,${readFileSync(`${out}/${f}`).toString('base64')}` : ''
  const W = 460, H = 288
  const NAME: Record<string, string> = { tiles: 'OLD TILES (?ground2=0)', comic: 'COMIC mix (bare url, default)', comicA: 'COMIC A hatch ticks (?ground2=comicA)', comicB: 'COMIC B V tufts + dots (?ground2=comicB)' }
  let html = `<html><body style="margin:0;background:#15120f;color:#eee;font:15px system-ui"><div style="padding:8px 10px;font-size:19px">M286 s5: COMIC GROUND vs live on ${url.replace(/^https?:\/\//, '')} (${gl}, 1280x800 game camera, hour 11). Flat cel bands + a few ink marks per cell, no tile pixels.</div><table style="border-collapse:collapse"><tr><td></td>`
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
      const f = `${out}/${z}-close-${l}.jpg`, ref = `${out}/${z}-close-tiles.jpg`
      const s = existsSync(f) ? `data:image/jpeg;base64,${(await sharp(f).extract(await lawnCrop(existsSync(ref) ? ref : f)).jpeg({ quality: 90 }).toBuffer()).toString('base64')}` : ''
      html += `<td style="padding:2px"><div style="width:${W}px;height:${H}px;background:#000">${s ? `<img src="${s}" width=${W} height=${H}>` : 'missing'}</div></td>`
    }
    html += '</tr>'
  }
  html += '</table></body></html>'
  const p = await (await br.createBrowserContext()).newPage()
  await p.setViewport({ width: 60 + LEGS.length * (W + 4), height: 300 + 12 * (H + 4) })
  await p.setContent(html, { waitUntil: 'load' })
  await p.screenshot({ path: `${out}/sheet.jpg`, type: 'jpeg', quality: 84, fullPage: true })
  await p.close()
}

try { for (const l of LEGS) await run(l); await sheet() } catch (e) { ok(false, `crashed: ${String(e).slice(0, 300)}`) }
for (const z of ZONES) {
  console.log(`  READING ${z}: separate-load frame ms ${LEGS.map(l => `${l} ${ft[`${z}-${l}`]?.toFixed(1)}`).join(' / ')}; draws/frame ${LEGS.map(l => draws[`${z}-${l}`]?.toFixed(0)).join(' / ')}; tex upload MB ${LEGS.map(l => (texB[`${z}-${l}`] / 1048576)?.toFixed(2)).join(' / ')}`)
  const A = ab[z]; ok(!!A && A[2] <= 3, `${z}: same-page paired frame time, median of ${PAIRS} pair deltas comic on - off ${A?.[2] >= 0 ? '+' : ''}${A?.[2]?.toFixed(1)} ms <= +3 ms (medians on ${A?.[1]?.toFixed(1)} / off ${A?.[0]?.toFixed(1)} ms)`)
  for (const l of LEGS.slice(1)) ok(texB[`${z}-${l}`] != null && texB[`${z}-${l}`] <= texB[`${z}-tiles`] + 65536, `${z}: ${l} texture upload ${texB[`${z}-${l}`]} B <= tiles ${texB[`${z}-tiles`]} B + 64 KB`)
}
try {
  const c = await lawnCrop(`${out}/garden-close-tiles.jpg`)
  for (const l of LEGS.slice(1)) ok(await groundDiff(`${out}/garden-close-tiles.jpg`, `${out}/garden-close-${l}.jpg`, c) > 1, `garden: ${l} differs on screen from old tiles (lawn)`)
  for (const z of ZONES) { try { const cz = await lawnCrop(`${out}/${z}-close-tiles.jpg`); console.log(`  READING ${z} lawn high-frequency energy ${(await Promise.all(LEGS.map(async l => `${l} ${(await busy(`${out}/${z}-close-${l}.jpg`, cz)).toFixed(2)}`))).join(' ')}`) } catch { /* missing */ } }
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
console.log(`m286s5-comic-check: ${pass} pass, ${fails.length} fail`)
process.exit(fails.length ? 1 : 0)
