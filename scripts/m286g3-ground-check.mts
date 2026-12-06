// ── BETA M286 s3: GROUND2 tuft-SHAPE concepts on PROD: ?ground2=1 (s2, reference) vs ?ground2=A|B|C, same session ─────────────
// Alex 12-02: the s2 tufts read as green LEAVES laid flat. s3 = three shape directions (A fine fanned blades, B short dark-root
// strokes, C mixed heights + seed heads); clumps + light re-rendered, empty + stones = s2's; mix, green, shader unchanged.
// s3b (bold A/B/C, same flags): lawn framing = of 8 yaws the one whose close frame is greenest, picked on the s2 leg and
// reused by A/B/C (same camera for every column); the sheet carries a 1:1 lawn crop row per zone (2.7x the cell).
// Each leg loads its own strip (asserted by URL); per leg the same-page fps A/B (mix uniform off/on) + still-camera flicker.
// (adapted from m286g2-ground-check.mts, whose header follows)
// Alex 12-02 picked B (clumps) + a MIX of four grass tiles (clumps / empty / light / stones) blended by a per-zone weight map
// (ground-look.tsx GROUND2). For each leg (off, on) it visits the garden, the Glade and the Wilds meadow, shoots each spot CLOSE
// (looking down) and MID (toward the horizon), reads rAF fps for 6 s at the mid view, and shoots the mid view twice 600 ms apart
// with the camera still: a seam that flickers shows as a frame-to-frame difference in the ground half.
// fps: at each ON spot the mix's uniform is flipped off/on in the SAME page (window.__ground2.on), 3x each, medians compared;
// the separate-load fps is printed as a reading only (load-to-load drift on the EliteDesk exceeds 3 fps).
// Asserts: ON loaded the 4-layer 1024 strip and all 4 variants lead somewhere in the active map (window.__ground2); OFF has no
// __ground2; 0 page errors, 0 shader errors; same-page mix-on fps >= mix-off fps - 3 per zone; ON flicker <= OFF flicker + 1.5 (mean abs, 0-255);
// the garden ON frame differs from OFF (the mix is actually on screen).
//   npx tsx scripts/m286g2-ground-check.mts [--url https://ather.games] [--gl d3d12|swiftshader] [--out dir] [--b64 1]
// Wilds leg: run on the EliteDesk only (tools/edesk-check.sh), never in the box browser.
import puppeteer, { type Page } from 'puppeteer-core'
import sharp from 'sharp'
import { mkdirSync, readFileSync, writeFileSync, existsSync } from 'fs'
import { dismissStartCard } from './lib/start-card.mts'
import { wildsAt } from './lib/wilds-tp.mts'
const flag = (n: string, d: string) => { const i = process.argv.indexOf(n); return i > 0 ? process.argv[i + 1] : d }
const url = flag('--url', 'https://ather.games').replace(/\/$/, ''), out = flag('--out', '/tmp/m286g3b-ground'), gl = flag('--gl', 'd3d12')
const B64 = flag('--b64', '0') === '1', VW = 1280, VH = 800
mkdirSync(out, { recursive: true })
const sleep = (ms: number) => new Promise(r => setTimeout(r, ms))
let pass = 0; const fails: string[] = []; const errs: string[] = []; const shaderErrs: string[] = []
const ok = (c: boolean, m: string) => { if (c) { pass++; console.log('  ok  ', m) } else { fails.push(m); console.log('  FAIL', m) } }
const until = async (f: () => Promise<boolean>, ms: number) => { const t = Date.now() + ms; while (Date.now() < t) { if (await f().catch(() => false)) return true; await sleep(1000) } return false }
const TUT = { v: 1, live: false, greg: { welcome: true, moglins: true, spirits: true, wilds: true }, heard: ['otto', 'tess', 'bonn', 'fennel'], gifts: ['grimoire', 'spike', 'pruner', 'seeds', 'bait', 'rinquest'], b2: 'accepted', baitDay: null, m70: 'none', m70m: 'none' }
const MEADOW = { x: -330, z: 1520 }
const ZONES = ['garden', 'glade', 'wilds'] as const
const LEGS = ['1', 'A', 'B', 'C'] as const
const STRIP: Record<string, string> = { '1': '/open/ground2/grass2.webp', A: '/open/ground2/grass2-a.webp', B: '/open/ground2/grass2-b.webp', C: '/open/ground2/grass2-c.webp' }
const glArgs = gl === 'd3d12' ? ['--use-gl=angle', '--use-angle=gl-egl', '--ignore-gpu-blocklist', '--enable-gpu-rasterization'] : ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader']
const glEnv = gl === 'd3d12' ? { ...process.env, GALLIUM_DRIVER: 'd3d12', LD_LIBRARY_PATH: ['/usr/lib/wsl/lib', process.env.LD_LIBRARY_PATH].filter(Boolean).join(':') } : process.env
const br = await puppeteer.launch({ env: glEnv as Record<string, string>, protocolTimeout: 600000, executablePath: process.env.CHROME ?? '/usr/bin/chromium-browser', args: ['--no-sandbox', '--disable-dev-shm-usage', '--mute-audio', ...glArgs] })
const fps: Record<string, number> = {}, flick: Record<string, number> = {}, ab: Record<string, [number, number]> = {}

async function fpsFor(p: Page, ms: number) {
  return p.evaluate((ms: number) => new Promise<number>(res => { let n = 0; const t0 = performance.now(); const f = () => { n++; if (performance.now() - t0 < ms) requestAnimationFrame(f); else res(n * 1000 / (performance.now() - t0)) }; requestAnimationFrame(f) }), ms)
}
/** mean abs difference of the lower (ground) half between two jpgs, HUD corners excluded */
async function groundDiff(a: string, b: string, crop = { left: 200, top: 430, width: 880, height: 230 }) {
  const [x, y] = await Promise.all([a, b].map(f => sharp(f).extract(crop).raw().toBuffer()))
  let s = 0; for (let i = 0; i < x.length; i++) s += Math.abs(x[i] - y[i]); return s / x.length
}

/** fraction of lawn-green pixels (G well above R and B) in the frame's centre-lower ground band, HUD corners excluded */
async function greenness(buf: Buffer) {
  const { data, info } = await sharp(buf).extract({ left: 200, top: 300, width: 880, height: 380 }).raw().toBuffer({ resolveWithObject: true })
  let g = 0; for (let i = 0; i < data.length; i += info.channels) if (data[i + 1] > data[i] + 18 && data[i + 1] > data[i + 2] + 18) g++
  return g / (data.length / info.channels)
}
const lawnYaw: Record<string, number> = {}
/** the greenest 480x300 window of a frame (the lawn crop: off the keeper, off the path); scored on the s2 frame, used for every leg */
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
/** s3b: frame the LAWN, not the path: try 8 yaws looking down, keep the greenest; picked once (s2 leg), reused by every leg */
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
  await p.screenshot({ path: `${out}/${zone}-close-${leg}.jpg`, type: 'jpeg', quality: 88 })
  await look(-0.28); await sleep(2500)
  await p.screenshot({ path: `${out}/${zone}-mid-${leg}.jpg`, type: 'jpeg', quality: 88 })
  await sleep(600)
  await p.screenshot({ path: `${out}/${zone}-mid2-${leg}.jpg`, type: 'jpeg', quality: 88 })
  flick[`${zone}-${leg}`] = await groundDiff(`${out}/${zone}-mid-${leg}.jpg`, `${out}/${zone}-mid2-${leg}.jpg`)
  fps[`${zone}-${leg}`] = await fpsFor(p, 6000)
  if (await p.evaluate(() => !!(window as any).__ground2?.on)) {
    // the same-page A/B: the mix's uniform off/on at the same spot, alternated so drift hits both sides
    const offs: number[] = [], ons: number[] = []
    for (let r = 0; r < 3; r++) for (const v of [false, true]) {
      await p.evaluate((v: boolean) => (window as any).__ground2.on(v), v); await sleep(800)
      ;(v ? ons : offs).push(await fpsFor(p, 3500))
    }
    const med = (a: number[]) => a.slice().sort((x, y) => x - y)[1]
    ab[`${zone}-${leg}`] = [med(offs), med(ons)]
    console.log(`  READING ${zone} ${leg} same-page A/B: mix off ${offs.map(x => x.toFixed(1))} on ${ons.map(x => x.toFixed(1))}`)
  }
  console.log(`  READING ${zone} ${leg} [${gl} ${VW}]: fps ${fps[`${zone}-${leg}`].toFixed(1)} flicker ${flick[`${zone}-${leg}`].toFixed(2)}`)
}

async function run(leg: string) {
  const p = await (await br.createBrowserContext()).newPage()
  p.on('pageerror', e => errs.push(`${leg}: ${String(e).slice(0, 200)}`))
  p.on('console', m => { if (m.type() === 'error' && /shader|WebGLProgram|program not valid|THREE\.WebGL/i.test(m.text())) shaderErrs.push(`${leg}: ${m.text().slice(0, 240)}`) })
  await p.setViewport({ width: VW, height: VH })
  await p.evaluateOnNewDocument('window.__name = (f) => f')
  await p.evaluateOnNewDocument((tut: unknown, k: string) => {
    if (sessionStorage.getItem(k)) return; sessionStorage.setItem(k, '1')
    localStorage.setItem('ather:shimmer:birthRune', 'star')
    localStorage.setItem('open.tutorial.v1', JSON.stringify(tut))
  }, TUT, `m286g3-${leg}`)
  try {
    await p.goto(`${url}/shimmer/open/ather?spine=0&hour=11&home=1&ground2=${leg}`, { waitUntil: 'load', timeout: 240000 })
    await p.waitForFunction(() => !!(window as any).__ather?.state, { timeout: 240000 }); await sleep(3000)
    await dismissStartCard(p, 30000).catch(() => false)
    if ((await p.evaluate(() => (window as any).__ather.zone())) !== 'plot') await p.evaluate(() => (window as any).__ather.travel({ kind: 'plot' }))
    ok(await until(() => p.evaluate(() => (window as any).__ather.zone() === 'plot'), 60000), `${leg}: on the keeper's plot`)
    await sleep(4000)
    const yaw0 = await p.evaluate(() => (window as any).__ather.state().yaw + Math.PI) as number
    await spot(p, leg, 'garden', yaw0)
    await p.evaluate(() => (window as any).__ather.travel({ kind: 'glade' }))
    ok(await until(() => p.evaluate(() => (window as any).__ather.zone() === 'glade'), 120000), `${leg}: in the Glade`)
    await sleep(6000)
    // the Glade lawn, away from the central path (s1's spot was mostly path)
    await p.evaluate(() => { const a = (window as any).__ather, gx = -212, gz = 212, sx = gx + 15, sz = gz + 12; a.gladeAt(sx, sz, Math.atan2(sx - gx, sz - gz) + Math.PI) })
    await sleep(3000)
    await spot(p, leg, 'glade', null)
    await wildsAt(p, MEADOW.x, MEADOW.z, { yaw: 0.6, pin: true, log: false })
    await sleep(6000)
    await spot(p, leg, 'wilds', 0.6)
    const g2 = await p.evaluate(() => (window as any).__ground2 ?? null) as { loaded: boolean; url: string; layers: number; px: number; shares: number[] } | null
    ok(!!g2 && g2.loaded && g2.url === STRIP[leg] && g2.layers === 4 && g2.px === 1024 && g2.shares.every(s => s > 0.01), `${leg}: its strip ${STRIP[leg]} loaded 4 x 1024 ${JSON.stringify({ ...g2, on: undefined })}`)
  } catch (e) { ok(false, `${leg}: crashed ${String(e).slice(0, 300)}`) }
  await p.close()
}

const NAME: Record<string, string> = { '1': 's2 TODAY (?ground2=1, leaf tufts)', A: 'A bold: wide blades fanned (?ground2=A)', B: 'B bold: fat strokes, dark roots (?ground2=B)', C: 'C bold: mixed heights + seed heads (?ground2=C)' }
async function sheet() {
  const cell = (f: string) => existsSync(`${out}/${f}`) ? `data:image/jpeg;base64,${readFileSync(`${out}/${f}`).toString('base64')}` : ''
  const tile = (f: string) => existsSync(f) ? `data:image/png;base64,${readFileSync(f).toString('base64')}` : ''
  const W = 480, H = 300, T = 'docs/looks/m286-ground3b-2026-12-02/tiles'
  let html = `<html><body style="margin:0;background:#15120f;color:#eee;font:15px system-ui"><div style="padding:8px 10px;font-size:19px">M286 s3b: BOLD grass tufts (same three shapes, same mix + green; A/B/C take less vertex tint) on ${url.replace(/^https?:\/\//, '')} (${gl}, 1280x800, hour 11). Left column = s2 today; try ?ground2=A, B, C.</div><table style="border-collapse:collapse"><tr><td></td>`
  for (const l of LEGS) html += `<td style="text-align:center;padding:4px">${NAME[l]}<br><img src="${tile(`${T}/${l}-clumps.png`)}" width=150 height=150> <img src="${tile(`${T}/${l}-light.png`)}" width=150 height=150><br><span style="opacity:.7">clumps · light tile (4 m)</span></td>`
  html += '</tr>'
  for (const z of ZONES) for (const d of ['close', 'mid']) {
    html += `<tr><td style="padding:4px 8px;writing-mode:vertical-rl;transform:rotate(180deg)">${z} ${d}</td>`
    for (const l of LEGS) { const s = cell(`${z}-${d}-${l}.jpg`); html += `<td style="padding:2px"><div style="width:${W}px;height:${H}px;background:#000">${s ? `<img src="${s}" width=${W} height=${H}>` : 'missing'}</div></td>` }
    html += '</tr>'
  }
  // the 1:1 lawn crop (2.7x the cell): the grass itself at the game camera
  const crops: Record<string, string> = {}
  for (const z of ZONES) for (const l of LEGS) { const f = `${out}/${z}-close-${l}.jpg`, ref = `${out}/${z}-close-1.jpg`; if (existsSync(f)) crops[`${z}-${l}`] = `data:image/jpeg;base64,${(await sharp(f).extract(await lawnCrop(existsSync(ref) ? ref : f)).jpeg({ quality: 88 }).toBuffer()).toString('base64')}` }
  for (const z of ZONES) {
    html += `<tr><td style="padding:4px 8px;writing-mode:vertical-rl;transform:rotate(180deg)">${z} lawn 1:1</td>`
    for (const l of LEGS) html += `<td style="padding:2px"><div style="width:${W}px;height:${H}px;background:#000">${crops[`${z}-${l}`] ? `<img src="${crops[`${z}-${l}`]}" width=${W} height=${H}>` : 'missing'}</div></td>`
    html += '</tr>'
  }
  html += '</table></body></html>'
  const p = await (await br.createBrowserContext()).newPage()
  await p.setViewport({ width: 60 + 4 * (W + 4), height: 300 + 9 * (H + 4) })
  await p.setContent(html, { waitUntil: 'load' })
  await p.screenshot({ path: `${out}/sheet.jpg`, type: 'jpeg', quality: 82, fullPage: true })
  await p.close()
}

try { for (const l of LEGS) await run(l); await sheet() } catch (e) { ok(false, `crashed: ${String(e).slice(0, 300)}`) }
for (const z of ZONES) {
  console.log(`  READING ${z}: separate-load fps ${LEGS.map(l => `${l} ${fps[`${z}-${l}`]?.toFixed(1)}`).join(' / ')} (load-to-load, not asserted)`)
  for (const l of LEGS) {
    const A = ab[`${z}-${l}`]; ok(!!A && A[1] >= A[0] - 3, `${z} ${l}: same-page fps mix on ${A?.[1]?.toFixed(1)} vs off ${A?.[0]?.toFixed(1)} (drop <= 3, s2's bound)`)
    if (l !== '1') ok(flick[`${z}-${l}`] != null && flick[`${z}-${l}`] <= flick[`${z}-1`] + 1.5, `${z} ${l}: still-camera flicker ${flick[`${z}-${l}`]?.toFixed(2)} vs s2 ${flick[`${z}-1`]?.toFixed(2)} (<= +1.5)`)
  }
}
for (const l of ['A', 'B', 'C']) { try { ok(await groundDiff(`${out}/garden-close-1.jpg`, `${out}/garden-close-${l}.jpg`, await lawnCrop(`${out}/garden-close-1.jpg`)) > 1, `garden: ${l} differs on screen from s2 (close frame, lawn)`) } catch { ok(false, `garden ${l} frames missing`) } }
ok(errs.length === 0, `0 page errors (${errs.length}) ${errs.slice(0, 3).join(' | ')}`)
ok(shaderErrs.length === 0, `0 shader errors (${shaderErrs.length}) ${shaderErrs.slice(0, 3).join(' | ')}`)
await br.close()
if (B64) {
  for (const f of ['sheet.jpg', ...ZONES.flatMap(z => ['close', 'mid'].flatMap(d => LEGS.map(l => `${z}-${d}-${l}.jpg`)))]) {
    try { console.log(`B64_BEGIN ${f}\n${readFileSync(`${out}/${f}`).toString('base64')}\nB64_END`) } catch { /* missing */ }
  }
}
writeFileSync(`${out}/done.txt`, `${pass} pass ${fails.length} fail`)
console.log(`m286g3-ground-check: ${pass} pass, ${fails.length} fail`)
process.exit(fails.length ? 1 : 0)
