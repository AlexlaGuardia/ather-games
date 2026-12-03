// ── BETA M286 s5: COMIC GROUND on PROD: live (bare url) vs ?ground2=comic | comicA | comicB, 1280x800 game camera ─────────────
// Alex 12-03 ~14:2x: "what if we went for a comic book look instead of realism ... very minimal on how much we put on each tile".
// s5 = flat cel fill (3 flat bands from a world-space macro field) + sparse ink marks per ~1.5 m cell (grass: hatch ticks (A) /
// V tufts + dots (B) / both (comic); path pebble outlines; stone cracks; loam/soil dashes), no tile pixels, no new texture.
// Legs: live, comic, comicA, comicB. Each visits the garden, the Glade lawn and the Wilds meadow (v1), shoots CLOSE + MID, reads
// rAF frame time, GL draws per frame and texture upload bytes; then a 4th zone: the NEW Meadows plane (?wilds2=1, Greg's waymark)
// on its own load. The 'comic' leg also runs a SAME-PAGE A/B per zone (window.__groundComic.on off/on, alternated, 3x, medians).
// Asserts: bare url has no __groundComic (default unchanged); each comic leg has it with its mode (0/1/2) and the 16 KB noise;
// 0 page / 0 shader errors; same-page comic frame time <= off + 3 ms per zone; comic texture bytes <= live + 64 KB; the garden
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
const B64 = flag('--b64', '0') === '1', VW = 1280, VH = 800
mkdirSync(out, { recursive: true })
const sleep = (ms: number) => new Promise(r => setTimeout(r, ms))
let pass = 0; const fails: string[] = []; const errs: string[] = []; const shaderErrs: string[] = []
const ok = (c: boolean, m: string) => { if (c) { pass++; console.log('  ok  ', m) } else { fails.push(m); console.log('  FAIL', m) } }
const until = async (f: () => Promise<boolean>, ms: number) => { const t = Date.now() + ms; while (Date.now() < t) { if (await f().catch(() => false)) return true; await sleep(1000) } return false }
const TUT = { v: 1, live: false, greg: { welcome: true, moglins: true, spirits: true, wilds: true }, heard: ['otto', 'tess', 'bonn', 'fennel'], gifts: ['grimoire', 'spike', 'pruner', 'seeds', 'bait', 'rinquest'], b2: 'accepted', baitDay: null, m70: 'none', m70m: 'none' }
const MEADOW = { x: -330, z: 1520 }
const ZONES = ['garden', 'glade', 'wilds', 'meadows'] as const
const LEGS = ['live', 'comic', 'comicA', 'comicB'] as const
const MODE: Record<string, number> = { comic: 0, comicA: 1, comicB: 2 }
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
  if (leg === 'comic' && await p.evaluate(() => !!(window as any).__groundComic?.on)) {
    const offs: number[] = [], ons: number[] = []
    for (let r = 0; r < 3; r++) for (const v of [false, true]) {
      await p.evaluate((v: boolean) => (window as any).__groundComic.on(v), v); await sleep(800)
      ;(v ? ons : offs).push((await frames(p, 3500))[0])
    }
    const med = (a: number[]) => a.slice().sort((x, y) => x - y)[1]
    ab[zone] = [med(offs), med(ons)]
    console.log(`  READING ${zone} same-page frame ms: comic off ${offs.map(x => x.toFixed(1))} on ${ons.map(x => x.toFixed(1))}`)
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
    await p.goto(`${url}/shimmer/open/ather?hour=11&home=1${leg === 'live' ? '' : '&ground2=' + leg}`, { waitUntil: 'load', timeout: 240000 })
    await p.waitForFunction(() => !!(window as any).__ather?.state, { timeout: 240000 }); await sleep(3000)
    await dismissStartCard(p, 30000).catch(() => false)
    if ((await p.evaluate(() => (window as any).__ather.zone())) !== 'plot') await p.evaluate(() => (window as any).__ather.travel({ kind: 'plot' }))
    ok(await until(() => p.evaluate(() => (window as any).__ather.zone() === 'plot'), 60000), `${leg}: on the keeper's plot`)
    await sleep(4000)
    const gc = await p.evaluate(() => { const g = (window as any).__groundComic; return g ? { mode: g.mode, dens: g.dens, noiseBytes: g.noiseBytes } : null })
    if (leg === 'live') ok(gc === null, 'bare url: no comic ground (default unchanged)')
    else ok(!!gc && gc.mode === MODE[leg] && gc.noiseBytes === 16384 && gc.dens === 1, `${leg}: comic ground live, mode ${MODE[leg]} ${JSON.stringify(gc)}`)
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
  // the NEW Meadows plane (M396 ?wilds2=1): its own load, landing at Greg's waymark
  const m = await (await br.createBrowserContext()).newPage()
  m.on('pageerror', e => errs.push(`${leg} meadows: ${String(e).slice(0, 200)}`))
  m.on('console', c => { if (c.type() === 'error' && /shader|WebGLProgram|program not valid|THREE\.WebGL/i.test(c.text())) shaderErrs.push(`${leg} meadows: ${c.text().slice(0, 240)}`) })
  await m.setViewport({ width: VW, height: VH })
  await m.evaluateOnNewDocument('window.__name = (f) => f')
  await m.evaluateOnNewDocument(HOOK)
  await m.evaluateOnNewDocument((tut: unknown) => {
    localStorage.setItem('ather:shimmer:birthRune', 'star'); localStorage.setItem('open.tutorial.v1', JSON.stringify(tut))
    localStorage.setItem('open.rinquest.v1', JSON.stringify({ v: 1, state: 'done', step: 0 }))
  }, { ...TUT, owned: true })
  try {
    await m.goto(`${url}/shimmer/open/ather?hour=11&waymark=greg&wilds2=1${leg === 'live' ? '' : '&ground2=' + leg}`, { waitUntil: 'load', timeout: 240000 })
    ok(await until(() => m.evaluate(() => (window as any).__ather?.zone?.() === 'wilds'), 240000), `${leg}: on the Meadows plane (?wilds2=1)`)
    await sleep(8000); await dismissStartCard(m).catch(() => false)
    for (let i = 0; i < 4 && await m.evaluate(() => /Resume[\s\S]{0,40}Tooltips/.test(document.body.innerText)); i++) { await m.keyboard.press('Escape'); await sleep(600) }
    await spot(m, leg, 'meadows', 0.6)
  } catch (e) { ok(false, `${leg} meadows: crashed ${String(e).slice(0, 300)}`) }
  await m.close()
}

async function sheet() {
  const cell = (f: string) => existsSync(`${out}/${f}`) ? `data:image/jpeg;base64,${readFileSync(`${out}/${f}`).toString('base64')}` : ''
  const W = 460, H = 288
  const NAME: Record<string, string> = { live: 'LIVE today (bare url)', comic: 'COMIC mix (?ground2=comic)', comicA: 'COMIC A hatch ticks (?ground2=comicA)', comicB: 'COMIC B V tufts + dots (?ground2=comicB)' }
  let html = `<html><body style="margin:0;background:#15120f;color:#eee;font:15px system-ui"><div style="padding:8px 10px;font-size:19px">M286 s5: COMIC GROUND vs live on ${url.replace(/^https?:\/\//, '')} (${gl}, 1280x800 game camera, hour 11). Flat cel bands + a few ink marks per cell, no tile pixels. Meadows = the new ?wilds2=1 plane at Greg.</div><table style="border-collapse:collapse"><tr><td></td>`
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
  const A = ab[z]; ok(!!A && A[1] <= A[0] + 3, `${z}: same-page frame time comic on ${A?.[1]?.toFixed(1)} ms vs off ${A?.[0]?.toFixed(1)} ms (<= +3 ms)`)
  for (const l of LEGS.slice(1)) ok(texB[`${z}-${l}`] != null && texB[`${z}-${l}`] <= texB[`${z}-live`] + 65536, `${z}: ${l} texture upload ${texB[`${z}-${l}`]} B <= live ${texB[`${z}-live`]} B + 64 KB`)
}
try {
  const c = await lawnCrop(`${out}/garden-close-live.jpg`)
  for (const l of LEGS.slice(1)) ok(await groundDiff(`${out}/garden-close-live.jpg`, `${out}/garden-close-${l}.jpg`, c) > 1, `garden: ${l} differs on screen from live (lawn)`)
  for (const z of ZONES) { try { const cz = await lawnCrop(`${out}/${z}-close-live.jpg`); console.log(`  READING ${z} lawn high-frequency energy ${(await Promise.all(LEGS.map(async l => `${l} ${(await busy(`${out}/${z}-close-${l}.jpg`, cz)).toFixed(2)}`))).join(' ')}`) } catch { /* missing */ } }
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
