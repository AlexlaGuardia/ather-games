// BETA M193 s4 (12-11, sprites-M193s4): WHERE is the pale/blue dash row added? 12-10 eve the hub read the game's own frame
// (gl.readPixels in a microtask after the frame's draws) in Alex's live tab while he SAW the dashes: clean, alpha 255. So the
// dashes come after WebGL output. This check puts the two readings side by side on the EliteDesk (= Alex's UHD 630 machine):
//   (a) readPixels of the game frame (same microtask trick), and
//   (b) a capture of the WINDOWS DESKTOP (scripts/m193-s4/shot.ps1, CopyFromScreen in the interactive session via the task
//       M193Shot) = what DWM composed AFTER Chrome's compositor, cropped to the canvas's screen rect,
// at Alex's three catch spots, NO device-metrics emulation (defaultViewport null: Chrome presents at the real window size;
// the extension/CDP screenshot path RESIZES and the dashes went with it). Thin pale rows are found by scripts/lib/hline-detect
// in both; a row in (b) and not in (a) = added by the present side. Run by scripts/m193-s4/run.sh (Chrome via schtasks /it +
// CDP over an ssh -L tunnel). Each chrome launch variant (default D3D11, --use-angle=gl, --disable-gpu-compositing) is a run.
//   npx tsx scripts/m193-s4-desk-check.mts --connect=http://127.0.0.1:9241 --out=<dir> --keys=<json {key: value}>
//     [--q=<extra query>] [--inner=1920x855|max] [--T=18] [--cover=0.12]
// Exit 0 = ran, no desktop-only pale row; 2 = desktop-only pale rows found; 1 = could not run.
import puppeteer, { type Page } from 'puppeteer-core'
import { mkdirSync, writeFileSync, readFileSync, existsSync, unlinkSync } from 'node:fs'
import { execFileSync } from 'node:child_process'
import { join } from 'node:path'
import sharp from 'sharp'
import { dismissStartCard } from './lib/start-card.mts'
import { scanLines, type RowHit } from './lib/hline-detect.mts'

const arg = (k: string) => process.argv.find(a => a.startsWith(`--${k}=`))?.slice(k.length + 3)
const CONNECT = arg('connect') ?? 'http://127.0.0.1:9241'
const OUT = arg('out') ?? 'docs/looks/m193-s4-2026-12-11/run'
const PRIV = arg('priv') ?? '/tmp/m193-s4-priv'   // full-desktop captures (other windows on Alex's screen): never in docs
const Q = arg('q') ?? ''
const INNER = arg('inner') ?? '1920x855'
const T = Number(arg('T') ?? 18), COVER = Number(arg('cover') ?? 0.12)
const KEYS = arg('keys') ? JSON.parse(readFileSync(arg('keys')!, 'utf8')) as Record<string, string> : {}
const url = process.argv.slice(2).find(a => !a.startsWith('--')) ?? 'https://ather.games'
const sleep = (ms: number) => new Promise(r => setTimeout(r, ms))
const deg = (d: number) => -d * Math.PI / 180   // hearth-hud headingDeg: heading = -yaw
// Alex's three 12-10 catches (hub row notes): plot zone, day, eye height
const SPOTS = [
  { id: 'a', x: -139.0, z: 117.3, compass: 32, pitch: -0.06 },
  { id: 'b', x: -130.8, z: 126.7, compass: 35, pitch: -0.06 },
  { id: 'c', x: -192.7, z: 91.5, compass: 116, pitch: -0.06 },
  { id: 'c2', x: -192.7, z: 91.5, compass: 116, pitch: -0.15 },
  // CANARY (last): spot c + a DOM dashed PALE 1-px line (half-alpha sky white, 14 px dash / 8 px gap) at y 430: in the desktop,
  // never in the frame. The run FAILS if the desktop-only test misses it (a clean verdict would mean nothing)
  { id: 'k-canary', x: -192.7, z: 91.5, compass: 116, pitch: -0.06, canary: true },
] as { id: string; x: number; z: number; compass: number; pitch: number; canary?: boolean }[]
mkdirSync(OUT, { recursive: true }); mkdirSync(PRIV, { recursive: true })
const SSH = ['-o', 'BatchMode=yes', '-o', 'ConnectTimeout=10', 'hp-elitedesk']
const ssh = (cmd: string) => execFileSync('ssh', [...SSH, cmd], { encoding: 'utf8', timeout: 60000 }).replace(/\r/g, '')

async function deskShot(name: string): Promise<string> {
  ssh('del C:\\Users\\user\\serberus\\m193\\desk.png.done 2>nul & schtasks /run /tn M193Shot >nul')
  for (let i = 0; i < 40; i++) {
    await sleep(500)
    if (/x/.test(ssh('type C:\\Users\\user\\serberus\\m193\\desk.png.done 2>nul & echo.'))) break
  }
  const f = join(PRIV, `${name}-desk-full.png`)
  execFileSync('scp', ['-q', '-o', 'BatchMode=yes', 'hp-elitedesk:C:/Users/user/serberus/m193/desk.png', f], { timeout: 60000 })
  return f
}

// the game frame, read in a microtask right after the first draw call of the next frame (three draws a whole frame inside
// one rAF callback, so the microtask runs after the LAST draw and before Chrome takes the buffer): PNG data URL + alpha stats
async function readFrame(p: Page): Promise<{ png: Buffer; w: number; h: number; alphaMin: number; draws: number }> {
  const r = await p.evaluate(() => new Promise<{ url: string; w: number; h: number; alphaMin: number; draws: number }>((res, rej) => {
    const cs = [...document.querySelectorAll('canvas')].sort((a, b) => b.width * b.height - a.width * a.height)
    const c = cs[0]; const gl = c.getContext('webgl2') as WebGL2RenderingContext
    if (!gl) return rej(new Error('no webgl2'))
    const names = ['drawElements', 'drawArrays', 'drawElementsInstanced', 'drawArraysInstanced', 'drawRangeElements'] as const
    const orig: Record<string, any> = {}; let armed = true, draws = 0
    const restore = () => { for (const n of names) (gl as any)[n] = orig[n] }
    for (const n of names) {
      orig[n] = (gl as any)[n]
      ;(gl as any)[n] = function (...a: unknown[]) {
        draws++
        if (armed) { armed = false; queueMicrotask(() => {
          restore()
          const fb = gl.getParameter(gl.FRAMEBUFFER_BINDING), rfb = gl.getParameter(gl.READ_FRAMEBUFFER_BINDING)
          gl.bindFramebuffer(gl.FRAMEBUFFER, null)
          const w = gl.drawingBufferWidth, h = gl.drawingBufferHeight, px = new Uint8Array(w * h * 4)
          gl.readPixels(0, 0, w, h, gl.RGBA, gl.UNSIGNED_BYTE, px)
          gl.bindFramebuffer(gl.FRAMEBUFFER, fb); gl.bindFramebuffer(gl.READ_FRAMEBUFFER, rfb)
          let alphaMin = 255; for (let i = 3; i < px.length; i += 4) if (px[i] < alphaMin) alphaMin = px[i]
          const oc = document.createElement('canvas'); oc.width = w; oc.height = h
          const cx = oc.getContext('2d')!, im = cx.createImageData(w, h)
          for (let y = 0; y < h; y++) { const s = (h - 1 - y) * w * 4; im.data.set(px.subarray(s, s + w * 4), y * w * 4) }
          for (let i = 3; i < im.data.length; i += 4) im.data[i] = 255
          cx.putImageData(im, 0, 0)
          res({ url: oc.toDataURL('image/png'), w, h, alphaMin, draws })
        }) }
        return orig[n].apply(gl, a)
      }
    }
    setTimeout(() => { restore(); rej(new Error('no draw in 20 s')) }, 20000)
  }))
  return { png: Buffer.from(r.url.split(',')[1], 'base64'), w: r.w, h: r.h, alphaMin: r.alphaMin, draws: r.draws }
}

const grey = async (buf: Buffer | string) => { const { data, info } = await sharp(buf).greyscale().raw().toBuffer({ resolveWithObject: true }); return { g: new Uint8Array(data.buffer, data.byteOffset, data.length), w: info.width, h: info.height } }
const pale = (g: Uint8Array, w: number, h: number) => scanLines(g, w, h, { edge: 3, T, minCover: COVER }).filter(r => r.sign > 0)

const br = await puppeteer.connect({ browserURL: CONNECT, protocolTimeout: 180000, defaultViewport: null })
let rc = 1
try {
  const p = (await br.pages())[0] ?? await br.newPage()
  const errs: string[] = []
  p.on('pageerror', e => errs.push(String(e).slice(0, 160)))
  const cdp = await p.createCDPSession()
  const { windowId } = await cdp.send('Browser.getWindowForTarget') as { windowId: number }
  // size the window so the page's inner size is Alex's (1920x855), or maximize
  const fit = async () => {
    if (INNER === 'max') { await cdp.send('Browser.setWindowBounds', { windowId, bounds: { windowState: 'maximized' } }); await sleep(800); return }
    const [iw, ih] = INNER.split('x').map(Number)
    await cdp.send('Browser.setWindowBounds', { windowId, bounds: { windowState: 'normal' } }); await sleep(300)
    let W = iw + 16, H = ih + 100
    for (let k = 0; k < 4; k++) {
      await cdp.send('Browser.setWindowBounds', { windowId, bounds: { left: -Math.round((W - iw) / 2), top: 0, width: W, height: H } }); await sleep(700)
      const s = await p.evaluate(() => [innerWidth, innerHeight])
      if (s[0] === iw && s[1] === ih) break
      W += iw - s[0]; H += ih - s[1]
    }
  }
  await p.evaluateOnNewDocument('window.__name = (f) => f')
  await p.evaluateOnNewDocument((keys: Record<string, string>) => {
    if (sessionStorage.getItem('m193s4')) return; sessionStorage.setItem('m193s4', '1')
    localStorage.clear(); localStorage.setItem('ather:epoch', '2'); localStorage.setItem('ather:shimmer:birthRune', 'star')
    for (const [k, v] of Object.entries(keys)) localStorage.setItem(k, v)
    // read-only copy of Alex's keys: nothing from this tab is ever written back to a save
    const f = window.fetch.bind(window); window.fetch = (u, i) => ((i?.method ?? 'GET').toUpperCase() !== 'GET' && /save|garden|owner/.test(String(u))) ? Promise.resolve(new Response('{}', { status: 200 })) : f(u, i)
  }, KEYS)
  await fit()
  await p.goto(`${url}/shimmer/open/ather?spine=0&hour=15${Q ? '&' + Q : ''}`, { waitUntil: 'domcontentloaded', timeout: 300000 })
  const t0 = Date.now(); let up = false
  while (Date.now() - t0 < 240000) {
    up = await p.evaluate(() => { const w = window as any; return !!w.__ather?.state && !!w.__green }).catch(() => false)
    if (up) break; await sleep(1000)
  }
  if (!up) throw new Error('game never came up')
  await sleep(8000)
  try { await dismissStartCard(p, 15000) } catch { /* not shown */ }
  await fit(); await p.bringToFront(); await sleep(2000)
  const env = await p.evaluate(() => { const cs = [...document.querySelectorAll('canvas')].sort((a, b) => b.width * b.height - a.width * a.height); const c = cs[0]
    const g = c.getContext('webgl2') as WebGL2RenderingContext | null, e = g?.getExtension('WEBGL_debug_renderer_info'), r = c.getBoundingClientRect()
    return { renderer: g && e ? g.getParameter(e.UNMASKED_RENDERER_WEBGL) : null, attrs: g?.getContextAttributes(), samples: g?.getParameter(g.SAMPLES), cw: c.width, ch: c.height,
      css: [r.left, r.top, r.width, r.height], inner: [innerWidth, innerHeight], outer: [outerWidth, outerHeight], screenXY: [screenX, screenY], dpr: devicePixelRatio, ua: navigator.userAgent.match(/Chrome\/[\d.]+/)?.[0] } })
  console.log(`ENV ${JSON.stringify(env)}`)
  const results: unknown[] = []
  let deskOnly = 0, canary = false
  for (const s of SPOTS) {
    await p.evaluate((q: typeof s, yaw: number) => { const A = (window as any).__ather; A.tp(q.x, q.z, yaw); A.look(yaw, q.pitch) }, s, deg(s.compass))
    if (s.canary) await p.evaluate(() => { const d = document.createElement('div'); d.id = 'm193-canary'
      d.style.cssText = 'position:fixed;left:0;top:430px;width:100vw;height:1px;z-index:2147483647;pointer-events:none;background:repeating-linear-gradient(90deg,rgba(225,238,255,0.55) 0 14px,transparent 14px 22px)'
      document.body.appendChild(d) })
    await sleep(4000)
    const fr = await readFrame(p)
    const deskF = await deskShot(`${s.id}`)
    const fr2 = await readFrame(p)   // a second read AFTER the desktop shot: brackets it (motion between = fr vs fr2 diff)
    const rpFile = join(OUT, `${s.id}-readpixels.png`); writeFileSync(rpFile, fr.png)
    const A = await grey(fr.png), A2 = await grey(fr2.png)
    // locate the canvas on the desktop: start from the window geometry, refine over +-14 px by least |diff| (downscaled)
    const D0 = await sharp(deskF).raw().toBuffer({ resolveWithObject: true })
    const dw = D0.info.width, dh = D0.info.height
    const x0 = Math.round(env.screenXY[0] + (env.outer[0] - env.inner[0]) / 2), y0 = Math.round(env.screenXY[1] + env.outer[1] - env.inner[1] - (env.outer[0] - env.inner[0]) / 2)
    const Dg = await grey(deskF)
    // the scene box: no HUD (hotbar / compass top, minimap + chips right, vitals + hands bottom), the horizon inside it
    const BOX = { x0: Math.round(A.w * 0.06), x1: Math.round(A.w * 0.8), y0: Math.round(A.h * 0.2), y1: Math.round(A.h * 0.78) }
    let best = { dx: x0, dy: y0, e: Infinity }
    for (let dy = y0 - 14; dy <= y0 + 14; dy++) for (let dx = x0 - 14; dx <= x0 + 14; dx++) {
      if (dx < 0 || dy < 0 || dx + A.w > dw || dy + A.h > dh) continue
      let e = 0, n = 0
      for (let y = BOX.y0; y < BOX.y1; y += 5) for (let x = BOX.x0; x < BOX.x1; x += 5) { e += Math.abs(A.g[y * A.w + x] - Dg.g[(y + dy) * dw + x + dx]); n++ }
      if (e / n < best.e) best = { dx, dy, e: e / n }
    }
    if (!isFinite(best.e)) throw new Error(`canvas ${A.w}x${A.h} does not fit the desktop ${dw}x${dh} at ${x0},${y0}`)
    const deskCrop = join(OUT, `${s.id}-desktop.png`)
    await sharp(deskF).extract({ left: best.dx, top: best.dy, width: A.w, height: A.h }).png().toFile(deskCrop)
    const B = await grey(deskCrop)
    const box = (G: { g: Uint8Array; w: number }) => { const bw = BOX.x1 - BOX.x0, bh = BOX.y1 - BOX.y0, o = new Uint8Array(bw * bh)
      for (let y = 0; y < bh; y++) o.set(G.g.subarray((y + BOX.y0) * G.w + BOX.x0, (y + BOX.y0) * G.w + BOX.x1), y * bw); return { g: o, w: bw, h: bh } }
    const Ab = box(A), Bb = box(B)
    const ra = pale(Ab.g, Ab.w, Ab.h).map(r => ({ ...r, y: r.y + BOX.y0 })), rb = pale(Bb.g, Bb.w, Bb.h).map(r => ({ ...r, y: r.y + BOX.y0 }))
    // a row the DESKTOP has and the frame does not: hline rows only in (b), or a row with >= 40 scene pixels >= 20 grey levels
    // brighter on the desktop than in the frame (the dashes are pale: brighter than the grass/haze they sit on)
    const brighter: { y: number; n: number }[] = []
    for (let y = BOX.y0; y < BOX.y1; y++) { let n = 0; for (let x = BOX.x0; x < BOX.x1; x++) if (B.g[y * A.w + x] - A.g[y * A.w + x] >= 20 && B.g[y * A.w + x] - A2.g[y * A.w + x] >= 20) n++; if (n >= 40) brighter.push({ y, n }) }   // 40: an animated spirit's blob gave n 12-15 (12-11 run 1); the canary row gives ~900
    const only = [...rb.filter(r => !ra.some(q => Math.abs(q.y - r.y) <= 1)), ...brighter]
    // per-row mean |desktop - readPixels| (a present-side row shows as a spike over its neighbours)
    const rowD: number[] = []; for (let y = 0; y < A.h; y++) { let e = 0; for (let x = 0; x < A.w; x++) e += Math.abs(A.g[y * A.w + x] - B.g[y * A.w + x]); rowD.push(e / A.w) }
    let motion = 0; for (let i = 0; i < A.g.length; i += 13) motion += Math.abs(A.g[i] - A2.g[i]); motion /= A.g.length / 13
    const spikes = rowD.map((d, y) => ({ y, d, nb: (rowD[y - 2] ?? d) / 2 + (rowD[y + 2] ?? d) / 2 })).filter(r => r.d > r.nb + 6 && r.d > 2 * r.nb).slice(0, 12)
    // amplified diff image (x8) for the eye
    const diff = Buffer.alloc(A.w * A.h); for (let i = 0; i < diff.length; i++) diff[i] = Math.min(255, Math.abs(A.g[i] - B.g[i]) * 8)
    await sharp(diff, { raw: { width: A.w, height: A.h, channels: 1 } }).png().toFile(join(OUT, `${s.id}-diff-x8.png`))
    const r = { spot: s, align: best, alphaMin: fr.alphaMin, draws: fr.draws, readPale: ra, deskPale: rb, deskOnly: only, brighter, rowSpikes: spikes, motionRP: +motion.toFixed(2), meanDiff: +(rowD.reduce((a, b) => a + b, 0) / rowD.length).toFixed(2) }
    if (s.canary) { await p.evaluate(() => document.getElementById('m193-canary')?.remove()); canary = only.filter(q => Math.abs(q.y - 430) <= 1).length > 0
      console.log(`CANARY ${canary ? 'SEEN' : 'MISSED'}`) } else deskOnly += only.length
    results.push(r)
    console.log(`SPOT ${s.id} (${s.x},${s.z}) c${s.compass} p${s.pitch}: align ${best.dx},${best.dy} err ${best.e.toFixed(2)} · alphaMin ${fr.alphaMin} draws ${fr.draws} · pale rows readPixels ${ra.length} desktop ${rb.length} DESKTOP-ONLY ${only.length} ${JSON.stringify(only.slice(0, 4))} · row spikes ${JSON.stringify(spikes.slice(0, 4).map(q => [q.y, +q.d.toFixed(1), +q.nb.toFixed(1)]))} · meanDiff ${r.meanDiff} motion(rp-rp) ${r.motionRP}`)
    try { unlinkSync(deskF) } catch { /* kept */ }
  }
  writeFileSync(join(OUT, 'summary.json'), JSON.stringify({ env, q: Q, inner: INNER, results, errs }, null, 1))
  if (errs.length) console.log(`PAGE ERRORS ${errs.length}: ${errs.slice(0, 3).join(' | ')}`)
  console.log(`RESULT ${deskOnly ? 'DESKTOP-ONLY PALE ROWS ' + deskOnly : 'NO DESKTOP-ONLY ROW'} · ${SPOTS.length} spots · T${T} cover ${COVER}`)
  rc = !canary ? 1 : deskOnly ? 2 : 0
  if (!canary) console.log('CANARY MISSED: the desktop-only test cannot see a faint dashed pale line; the verdict means nothing')
} catch (e) { console.error('m193-s4:', e) }
await br.disconnect()
process.exit(rc)
