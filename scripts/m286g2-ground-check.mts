// ── BETA M286 s2: GROUND2, the grass MIX (?ground2=1) on PROD, flag OFF vs ON, same session ─────────────────────────────────────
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
const url = flag('--url', 'https://ather.games').replace(/\/$/, ''), out = flag('--out', '/tmp/m286g2-ground'), gl = flag('--gl', 'd3d12')
const B64 = flag('--b64', '0') === '1', VW = 1280, VH = 800
mkdirSync(out, { recursive: true })
const sleep = (ms: number) => new Promise(r => setTimeout(r, ms))
let pass = 0; const fails: string[] = []; const errs: string[] = []; const shaderErrs: string[] = []
const ok = (c: boolean, m: string) => { if (c) { pass++; console.log('  ok  ', m) } else { fails.push(m); console.log('  FAIL', m) } }
const until = async (f: () => Promise<boolean>, ms: number) => { const t = Date.now() + ms; while (Date.now() < t) { if (await f().catch(() => false)) return true; await sleep(1000) } return false }
const TUT = { v: 1, live: false, greg: { welcome: true, moglins: true, spirits: true, wilds: true }, heard: ['otto', 'tess', 'bonn', 'fennel'], gifts: ['grimoire', 'spike', 'pruner', 'seeds', 'bait', 'rinquest'], b2: 'accepted', baitDay: null, m70: 'none', m70m: 'none' }
const MEADOW = { x: -330, z: 1520 }
const ZONES = ['garden', 'glade', 'wilds'] as const
const LEGS = ['off', 'on'] as const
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

async function spot(p: Page, leg: string, zone: string, yaw: number | null) {
  const look = (pitch: number) => p.evaluate((y: number | null, pt: number) => { const a = (window as any).__ather; a.look?.(y ?? a.state().yaw, pt) }, yaw, pitch)
  await look(-0.6); await sleep(2500)
  await p.screenshot({ path: `${out}/${zone}-close-${leg}.jpg`, type: 'jpeg', quality: 88 })
  await look(-0.28); await sleep(2500)
  await p.screenshot({ path: `${out}/${zone}-mid-${leg}.jpg`, type: 'jpeg', quality: 88 })
  await sleep(600)
  await p.screenshot({ path: `${out}/${zone}-mid2-${leg}.jpg`, type: 'jpeg', quality: 88 })
  flick[`${zone}-${leg}`] = await groundDiff(`${out}/${zone}-mid-${leg}.jpg`, `${out}/${zone}-mid2-${leg}.jpg`)
  fps[`${zone}-${leg}`] = await fpsFor(p, 6000)
  if (leg === 'on' && await p.evaluate(() => !!(window as any).__ground2?.on)) {
    // the same-page A/B: the mix's uniform off/on at the same spot, alternated so drift hits both sides
    const offs: number[] = [], ons: number[] = []
    for (let r = 0; r < 3; r++) for (const v of [false, true]) {
      await p.evaluate((v: boolean) => (window as any).__ground2.on(v), v); await sleep(800)
      ;(v ? ons : offs).push(await fpsFor(p, 3500))
    }
    const med = (a: number[]) => a.slice().sort((x, y) => x - y)[1]
    ab[zone] = [med(offs), med(ons)]
    console.log(`  READING ${zone} same-page A/B: mix off ${offs.map(x => x.toFixed(1))} on ${ons.map(x => x.toFixed(1))}`)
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
  }, TUT, `m286g2-${leg}`)
  try {
    await p.goto(`${url}/shimmer/open/ather?spine=0&hour=11&home=1${leg === 'on' ? '&ground2=1' : ''}`, { waitUntil: 'load', timeout: 240000 })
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
    await p.evaluate(() => { const a = (window as any).__ather, gx = -212, gz = 212, sx = gx + 9, sz = gz + 7; a.gladeAt(sx, sz, Math.atan2(sx - gx, sz - gz)) })
    await sleep(3000)
    await spot(p, leg, 'glade', null)
    await wildsAt(p, MEADOW.x, MEADOW.z, { yaw: 0.6, pin: true, log: false })
    await sleep(6000)
    await spot(p, leg, 'wilds', 0.6)
    const g2 = await p.evaluate(() => (window as any).__ground2 ?? null) as { loaded: boolean; layers: number; px: number; shares: number[] } | null
    if (leg === 'off') ok(!g2, 'off: ground2 never loads')
    else ok(!!g2 && g2.loaded && g2.layers === 4 && g2.px === 1024 && g2.shares.every(s => s > 0.01), `on: 4 x 1024 strip loaded, every variant leads somewhere ${JSON.stringify(g2)}`)
  } catch (e) { ok(false, `${leg}: crashed ${String(e).slice(0, 300)}`) }
  await p.close()
}

async function sheet() {
  const cell = (f: string) => existsSync(`${out}/${f}`) ? `data:image/jpeg;base64,${readFileSync(`${out}/${f}`).toString('base64')}` : ''
  const W = 560, H = 350
  let html = `<html><body style="margin:0;background:#15120f;color:#eee;font:15px system-ui"><div style="padding:8px 10px;font-size:19px">M286 s2 GROUND2: grass MIX (clumps / empty / light / stones) behind ?ground2=1, on ${url.replace(/^https?:\/\//, '')} (${gl}, 1280x800, hour 11). Left today, right the mix.</div>`
  html += `<div style="display:flex;gap:6px;padding:0 10px 6px;align-items:end">${['clumps', 'empty', 'light', 'stones'].map(v => `<div style="text-align:center"><img src="data:image/png;base64,${readFileSync(`docs/looks/m286-ground2-2026-12-02/tiles/grass2-${v}.png`).toString('base64')}" width=150 height=150><br>${v}</div>`).join('')}<div style="padding:0 0 0 12px;opacity:.8">four 1024 tiles, 4 m each, one shared mean (today's grass green); blended by a per-zone weight map + noise, each on its own turned lattice</div></div><table style="border-collapse:collapse"><tr><td></td><td style="text-align:center">TODAY (flag off)</td><td style="text-align:center">?ground2=1</td></tr>`
  for (const z of ZONES) for (const d of ['close', 'mid']) {
    html += `<tr><td style="padding:4px 8px;writing-mode:vertical-rl;transform:rotate(180deg)">${z} ${d}</td>`
    for (const l of LEGS) { const s = cell(`${z}-${d}-${l}.jpg`); html += `<td style="padding:2px"><div style="width:${W}px;height:${H}px;background:#000">${s ? `<img src="${s}" width=${W} height=${H}>` : 'missing'}</div></td>` }
    html += '</tr>'
  }
  html += '</table></body></html>'
  const p = await (await br.createBrowserContext()).newPage()
  await p.setViewport({ width: 60 + 2 * (W + 4), height: 400 + 6 * (H + 4) })
  await p.setContent(html, { waitUntil: 'load' })
  await p.screenshot({ path: `${out}/sheet.jpg`, type: 'jpeg', quality: 82, fullPage: true })
  await p.close()
}

try { for (const l of LEGS) await run(l); await sheet() } catch (e) { ok(false, `crashed: ${String(e).slice(0, 300)}`) }
for (const z of ZONES) {
  const a = fps[`${z}-off`], b = fps[`${z}-on`], fa = flick[`${z}-off`], fb = flick[`${z}-on`]
  console.log(`  READING ${z}: separate loads fps on ${b?.toFixed(1)} vs off ${a?.toFixed(1)} (load-to-load, not asserted)`)
  const A = ab[z]; ok(!!A && A[1] >= A[0] - 3, `${z}: same-page fps mix on ${A?.[1]?.toFixed(1)} vs off ${A?.[0]?.toFixed(1)} (drop <= 3)`)
  ok(fa != null && fb != null && fb <= fa + 1.5, `${z}: still-camera flicker on ${fb?.toFixed(2)} vs off ${fa?.toFixed(2)} (<= +1.5)`)
}
try { ok(await groundDiff(`${out}/garden-mid-off.jpg`, `${out}/garden-mid-on.jpg`, { left: 20, top: 330, width: 300, height: 250 }) > 2, 'garden: the mix is on screen (mid frame, the lawn left of the path, differs from today)') } catch { ok(false, 'garden frames missing') }
ok(errs.length === 0, `0 page errors (${errs.length}) ${errs.slice(0, 3).join(' | ')}`)
ok(shaderErrs.length === 0, `0 shader errors (${shaderErrs.length}) ${shaderErrs.slice(0, 3).join(' | ')}`)
await br.close()
if (B64) {
  for (const f of ['sheet.jpg', ...ZONES.flatMap(z => ['close', 'mid'].flatMap(d => LEGS.map(l => `${z}-${d}-${l}.jpg`)))]) {
    try { console.log(`B64_BEGIN ${f}\n${readFileSync(`${out}/${f}`).toString('base64')}\nB64_END`) } catch { /* missing */ }
  }
}
writeFileSync(`${out}/done.txt`, `${pass} pass ${fails.length} fail`)
console.log(`m286g2-ground-check: ${pass} pass, ${fails.length} fail`)
process.exit(fails.length ? 1 : 0)
