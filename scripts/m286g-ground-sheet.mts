// ── BETA M286 ground s1: the GROUND TEXTURE concept sheet (today | A | B | C) on PROD, no game change ─────────────────────────
// Alex 12-02: Toon is not the answer; a new painted ground texture (generate art -> 2D, like M362), ground stays flat.
// This is an IN-ENGINE mock, not a paint-over: before the page loads, the check wraps WebGL2 so the ground's own 32 px tile array
// (ground-look.tsx groundTiles: grass, loam, path, stone, sand, soil) is uploaded at 512 px with the direction's seamless tiles in
// layers 0-2 (grass / forest loam / path); stone / sand / soil keep today's pixels (nearest-upscaled, same look). And it patches
// that one fragment shader, for layers 0-2 only: no per-cell 8-way turn (a seamless tile must repeat straight or its edges show),
// a 4 m tile instead of 2 m, and the vertex-colour tint down from 0.7 to TINT, normalised to the new tile's own mean. Real fog,
// light, shadows, scale and repetition. `today` loads with nothing touched.
// Asserts: on A/B/C the swap ran (tile array resized + shader patched) and today's did not; 0 page errors; 0 shader errors.
//   npx tsx scripts/m286g-ground-sheet.mts [--url https://ather.games] [--gl d3d12|swiftshader] [--looks today,A,B,C] [--out dir] [--b64 1]
// Run the Wilds leg on the EliteDesk only (tools/edesk-check.sh): never render the Wilds in the box browser.
import puppeteer, { type Page } from 'puppeteer-core'
import sharp from 'sharp'
import { mkdirSync, readFileSync, writeFileSync, existsSync } from 'fs'
import { dismissStartCard } from './lib/start-card.mts'
import { wildsAt } from './lib/wilds-tp.mts'
const flag = (n: string, d: string) => { const i = process.argv.indexOf(n); return i > 0 ? process.argv[i + 1] : d }
const url = flag('--url', 'https://ather.games').replace(/\/$/, ''), out = flag('--out', '/tmp/m286g-ground'), gl = flag('--gl', 'd3d12')
const LOOKS = flag('--looks', 'today,A,B,C').split(','), B64 = flag('--b64', '0') === '1', VW = 1280, VH = 800
const TILES = 'docs/looks/m286-ground-2026-12-02/tiles', PX = 512, TINT = 0.35, SCALE = 2
mkdirSync(out, { recursive: true })
const sleep = (ms: number) => new Promise(r => setTimeout(r, ms))
let pass = 0; const fails: string[] = []; const errs: string[] = []; const shaderErrs: string[] = []
const ok = (c: boolean, m: string) => { if (c) { pass++; console.log('  ok  ', m) } else { fails.push(m); console.log('  FAIL', m) } }
const until = async (f: () => Promise<boolean>, ms: number) => { const t = Date.now() + ms; while (Date.now() < t) { if (await f().catch(() => false)) return true; await sleep(1000) } return false }
const TUT = { v: 1, live: false, greg: { welcome: true, moglins: true, spirits: true, wilds: true }, heard: ['otto', 'tess', 'bonn', 'fennel'], gifts: ['grimoire', 'spike', 'pruner', 'seeds', 'bait', 'rinquest'], b2: 'accepted', baitDay: null, m70: 'none', m70node: null, m70side: 'none', folded: true }
const MEADOW = { x: -330, z: 1520 }   // the m286s3 meadow
const ZONES = ['garden', 'glade', 'meadow'] as const
const glArgs = gl === 'd3d12' ? ['--use-gl=angle', '--use-angle=gl-egl', '--ignore-gpu-blocklist', '--enable-gpu-rasterization'] : ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader']
const glEnv = gl === 'd3d12' ? { ...process.env, GALLIUM_DRIVER: 'd3d12', LD_LIBRARY_PATH: ['/usr/lib/wsl/lib', process.env.LD_LIBRARY_PATH].filter(Boolean).join(':') } : process.env
const br = await puppeteer.launch({ env: glEnv as Record<string, string>, protocolTimeout: 600000, executablePath: process.env.CHROME ?? '/usr/bin/chromium-browser', args: ['--no-sandbox', '--disable-dev-shm-usage', '--mute-audio', ...glArgs] })

/** a direction's three tiles as raw sRGB RGBA at PX, plus each one's mean linear luminance (the shader's tint normaliser) */
async function payload(look: string) {
  const bufs: Buffer[] = [], mean: number[] = []
  for (const s of ['grass', 'loam', 'path']) {
    const b = await sharp(`${TILES}/${look}-${s}.png`).resize(PX, PX).ensureAlpha().raw().toBuffer(); bufs.push(b)
    const lin = (v: number) => { const c = v / 255; return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4 }
    let r = 0, g = 0, bl = 0; const n = PX * PX
    for (let i = 0; i < n; i++) { r += lin(b[i * 4]); g += lin(b[i * 4 + 1]); bl += lin(b[i * 4 + 2]) }
    mean.push((0.2126 * r + 0.7152 * g + 0.0722 * bl) / n)
  }
  return { b64: Buffer.concat(bufs).toString('base64'), mean }
}

// runs in the page before any game code
function inject(P: { b64: string; mean: number[] }, px: number, tint: number, scale: number) {
  const st = { storage: 0, upload: 0, shader: 0 }; (window as any).__m286g = st
  const G = WebGL2RenderingContext.prototype as any
  const store = G.texStorage3D, sub = G.texSubImage3D, src = G.shaderSource
  let mine: Uint8Array | null = null
  G.texStorage3D = function (t: number, lv: number, f: number, w: number, h: number, d: number) {
    if (t === this.TEXTURE_2D_ARRAY && w === 32 && h === 32 && d === 6) { st.storage++; return store.call(this, t, Math.log2(px) + 1, f, px, px, d) }
    return store.apply(this, arguments)
  }
  G.texSubImage3D = function (t: number, lv: number, x: number, y: number, z: number, w: number, h: number, d: number, fm: number, ty: number, data: Uint8Array) {
    if (t === this.TEXTURE_2D_ARRAY && lv === 0 && w === 32 && h === 32 && d === 6 && st.storage > st.upload && data?.length === 32 * 32 * 4 * 6) {
      if (!mine) { const s = atob(P.b64); mine = new Uint8Array(s.length); for (let i = 0; i < s.length; i++) mine[i] = s.charCodeAt(i) }
      const L = px * px * 4, all = new Uint8Array(L * 6); all.set(mine, 0)
      for (let k = 3; k < 6; k++) for (let j = 0; j < px; j++) for (let i = 0; i < px; i++) {   // stone / sand / soil: today's pixels, nearest-upscaled
        const s = (k * 1024 + Math.floor(j * 32 / px) * 32 + Math.floor(i * 32 / px)) * 4, o = k * L + (j * px + i) * 4
        all[o] = data[s]; all[o + 1] = data[s + 1]; all[o + 2] = data[s + 2]; all[o + 3] = data[s + 3]
      }
      st.upload++
      return sub.call(this, t, 0, 0, 0, 0, px, px, 6, fm, ty, all)
    }
    return sub.apply(this, arguments)
  }
  G.shaderSource = function (sh: WebGLShader, s: string) {
    if (typeof s === 'string' && s.includes('uniform highp sampler2DArray uTiles') && s.includes('float o = floor(h * 8.0);')) {
      const m = P.mean.map(v => v.toFixed(5))
      s = s.replace('float o = floor(h * 8.0);', 'float o = vLayer < 2.5 ? 0.0 : floor(h * 8.0);')
        .split('/ uTileM').join(`/ (uTileM * (vLayer < 2.5 ? ${scale.toFixed(1)} : 1.0))`)
        .replace('max(dot(uMean[L], W), 1e-3)', `max(L == 0 ? ${m[0]} : L == 1 ? ${m[1]} : L == 2 ? ${m[2]} : dot(uMean[L], W), 1e-3)`)
        .replace('diffuseColor.rgb = mix(t.rgb, tinted, uTint);', `diffuseColor.rgb = mix(t.rgb, tinted, L < 3 ? ${tint.toFixed(2)} : uTint);`)
      st.shader++
    }
    return src.call(this, sh, s)
  }
}

async function run(look: string) {
  const p = await (await br.createBrowserContext()).newPage()
  p.on('pageerror', e => errs.push(`${look}: ${String(e).slice(0, 200)}`))
  p.on('console', m => { if (m.type() === 'error' && /shader|WebGLProgram|program not valid|THREE\.WebGL/i.test(m.text())) shaderErrs.push(`${look}: ${m.text().slice(0, 240)}`) })
  await p.setViewport({ width: VW, height: VH })
  await p.evaluateOnNewDocument('window.__name = (f) => f')
  await p.evaluateOnNewDocument((tut: unknown, k: string) => {
    if (sessionStorage.getItem(k)) return; sessionStorage.setItem(k, '1')
    localStorage.setItem('ather:shimmer:birthRune', 'star')
    localStorage.setItem('open.tutorial.v1', JSON.stringify(tut))
  }, TUT, `m286g-${look}`)
  if (look !== 'today') await p.evaluateOnNewDocument(inject, await payload(look), PX, TINT, SCALE)
  const shot = async (zone: string) => { await sleep(3000); await p.screenshot({ path: `${out}/${zone}-${look}.jpg`, type: 'jpeg', quality: 88 }) }
  try {
    await p.goto(`${url}/shimmer/open/ather?spine=0&hour=11&home=1`, { waitUntil: 'load', timeout: 240000 })
    await p.waitForFunction(() => !!(window as any).__ather?.state, { timeout: 240000 }); await sleep(3000)
    await dismissStartCard(p, 30000).catch(() => false)
    if ((await p.evaluate(() => (window as any).__ather.zone())) !== 'plot') await p.evaluate(() => (window as any).__ather.travel({ kind: 'plot' }))
    ok(await until(() => p.evaluate(() => (window as any).__ather.zone() === 'plot'), 60000), `${look}: on the keeper's plot`)
    await sleep(4000)
    await p.evaluate(() => { const a = (window as any).__ather; a.look?.(a.state().yaw + Math.PI, -0.42) })   // turned from the portal, down at the lawn
    await shot('garden')
    await p.evaluate(() => (window as any).__ather.travel({ kind: 'glade' }))
    ok(await until(() => p.evaluate(() => (window as any).__ather.zone() === 'glade'), 120000), `${look}: in the Glade`)
    await sleep(6000)
    await p.evaluate(() => { const a = (window as any).__ather, gx = -212, gz = 212, sx = gx + 2.4, sz = gz - 0.4; a.gladeAt(sx, sz, Math.atan2(gx - sx, gz - sz)) })
    await sleep(3000); await p.evaluate(() => { const a = (window as any).__ather; a.look?.(a.state().yaw, -0.36) })
    await shot('glade')
    await wildsAt(p, MEADOW.x, MEADOW.z, { yaw: 0.6, pin: true, log: false })
    await sleep(6000); await p.evaluate(() => { const a = (window as any).__ather; a.look?.(0.6, -0.3) })
    await shot('meadow')
    const st = await p.evaluate(() => (window as any).__m286g ?? null) as { storage: number; upload: number; shader: number } | null
    if (look === 'today') ok(!st, `today: nothing injected`)
    else ok(!!st && st.storage > 0 && st.upload > 0 && st.shader > 0, `${look}: tile array swapped + shader patched ${JSON.stringify(st)}`)
  } catch (e) { ok(false, `${look}: crashed ${String(e).slice(0, 300)}`) }
  await p.close()
}

async function sheet() {
  const cell = (f: string) => existsSync(`${out}/${f}`) ? `data:image/jpeg;base64,${readFileSync(`${out}/${f}`).toString('base64')}` : ''
  const W = 480, H = 300, sw = (l: string) => l === 'today' ? '' : `<div style="display:flex;gap:4px;justify-content:center;margin-top:4px">${['grass', 'loam', 'path'].map(s => `<img src="data:image/png;base64,${readFileSync(`${TILES}/${l}-${s}.png`).toString('base64')}" width=80 height=80 title="${s}">`).join('')}</div>`
  const NAME: Record<string, string> = { today: 'TODAY (32 px pixel tiles, 2 m, turned per cell)', A: 'A painterly hand-painted', B: 'B stylised blade clumps', C: 'C mossy clover + faint glow motes' }
  let html = `<html><body style="margin:0;background:#15120f;color:#eee;font:15px system-ui"><div style="padding:8px 10px;font-size:20px">M286 ground s1: painted GROUND texture directions, in-engine on ${url.replace(/^https?:\/\//, '')} (${gl}, 1280x800, hour 11). Layers grass / forest loam / path swapped to 512 px seamless tiles at 4 m, no per-cell turn, tint ${TINT}. Stone/sand/soil unchanged.</div><table style="border-collapse:collapse"><tr><td></td>`
  for (const l of LOOKS) html += `<td style="text-align:center;padding:4px;vertical-align:top">${NAME[l] ?? l}${sw(l)}</td>`
  html += '</tr>'
  for (const z of ZONES) {
    html += `<tr><td style="padding:4px 8px;writing-mode:vertical-rl;transform:rotate(180deg)">${z}</td>`
    for (const l of LOOKS) { const s = cell(`${z}-${l}.jpg`); html += `<td style="padding:2px"><div style="width:${W}px;height:${H}px;background:#000">${s ? `<img src="${s}" width=${W} height=${H}>` : 'missing'}</div></td>` }
    html += '</tr>'
  }
  html += '</table></body></html>'
  const p = await (await br.createBrowserContext()).newPage()
  await p.setViewport({ width: 40 + LOOKS.length * (W + 4), height: 200 + ZONES.length * (H + 4) })
  await p.setContent(html, { waitUntil: 'load' })
  await p.screenshot({ path: `${out}/sheet.jpg`, type: 'jpeg', quality: 84, fullPage: true })
  await p.close()
}

try { for (const l of LOOKS) await run(l); await sheet() } catch (e) { ok(false, `crashed: ${String(e).slice(0, 300)}`) }
ok(errs.length === 0, `0 page errors (${errs.length}) ${errs.slice(0, 3).join(' | ')}`)
ok(shaderErrs.length === 0, `0 shader errors (${shaderErrs.length}) ${shaderErrs.slice(0, 3).join(' | ')}`)
await br.close()
if (B64) {
  for (const f of ['sheet.jpg', ...ZONES.flatMap(z => LOOKS.map(l => `${z}-${l}.jpg`))]) {
    try { console.log(`B64_BEGIN ${f}\n${readFileSync(`${out}/${f}`).toString('base64')}\nB64_END`) } catch { /* missing */ }
  }
}
writeFileSync(`${out}/done.txt`, `${pass} pass ${fails.length} fail`)
console.log(`m286g-ground-sheet: ${pass} pass, ${fails.length} fail`)
process.exit(fails.length ? 1 : 0)
