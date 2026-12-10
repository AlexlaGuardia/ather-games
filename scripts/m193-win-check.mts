// BETA M193 (12-10, sprites-M193): Alex 12-10 "a THIN PALE LINE across the scene, mostly on the home plot" on his Windows Chrome
// (Intel UHD 630, ANGLE D3D11). Earlier repro legs ran WSL Chromium (SwiftShader or mesa d3d12) and never saw it. This check drives
// a REAL Windows Chrome over CDP (--connect, the M534d path: schtasks /it chrome.exe --remote-debugging-port + an ssh -L tunnel),
// loads the game anonymously with a 15x15 plot (localStorage, as m193-seam-check's lone garden), then sweeps POSES on and around
// the plot (spots x yaws x pitches) and screenshots each (PNG, lossless). Every shot goes through scripts/lib/hline-detect.mts for
// PALE thin rows (brighter than both neighbours, sign +1) below the horizon; rows hit at the same y in >= 30% of all shots are
// static (HUD) and dropped. Hits + 4x crops go to --out with summary.json.
//   npx tsx scripts/m193-win-check.mts --connect=http://127.0.0.1:9241 [--out=<dir>] [--q=<extra query, e.g. sunshadow=0>]
//     [--spots=<n per side, default 3>] [--step=<m, default 14>] [--T=18] [--cover=0.12] [--max=<n>] [url=https://ather.games]
// Exit 0 = ran and found NO pale line; 2 = ran and found pale lines (count printed); 1 = could not run.
import puppeteer from 'puppeteer-core'
import { mkdirSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import sharp from 'sharp'
import { dismissStartCard } from './lib/start-card.mts'
import { scanLines, staticRows, type RowHit } from './lib/hline-detect.mts'

const arg = (k: string) => process.argv.find(a => a.startsWith(`--${k}=`))?.slice(k.length + 3)
const CONNECT = arg('connect') ?? 'http://127.0.0.1:9241'
const OUT = arg('out') ?? 'docs/looks/m193-win-2026-12-10/run'
const Q = arg('q') ?? ''
const SPOTS = Number(arg('spots') ?? 3), STEP = Number(arg('step') ?? 14), MAX = Number(arg('max') ?? 1e9)
const T = Number(arg('T') ?? 18), COVER = Number(arg('cover') ?? 0.12)
const url = process.argv.slice(2).find(a => !a.startsWith('--')) ?? 'https://ather.games'
const W = 1280, H = 800
const sleep = (ms: number) => new Promise(r => setTimeout(r, ms))
const TUT = { v: 1, live: false, greg: { welcome: true, moglins: true, spirits: true, wilds: true }, heard: ['otto', 'tess', 'bonn', 'fennel'], gifts: ['grimoire', 'spike', 'pruner', 'seeds', 'bait', 'rinquest'], b2: 'accepted', baitDay: null, m70: 'none', m70node: null, m70side: 'none', folded: true }
mkdirSync(OUT, { recursive: true })

const br = await puppeteer.connect({ browserURL: CONNECT, protocolTimeout: 180000, defaultViewport: null })
let rc = 1
try {
  const p = await br.newPage()
  const errs: string[] = []
  p.on('pageerror', e => errs.push(String(e).slice(0, 160)))
  await p.setViewport({ width: W, height: H })
  await p.evaluateOnNewDocument('window.__name = (f) => f')
  await p.evaluateOnNewDocument((tut: unknown) => {
    localStorage.setItem('ather:epoch', '2')
    const owned: string[] = []; for (let i = 0; i < 15; i++) for (let j = 0; j < 15; j++) owned.push(`${i},${j}`)
    localStorage.setItem('ather:shimmer:birthRune', 'star'); localStorage.setItem('open.tutorial.v1', JSON.stringify(tut))
    localStorage.setItem('ather.garden.v1', JSON.stringify({ owned, grey: 0, pages: 9, layout: 3 }))
  }, TUT)
  await p.goto(`${url}/shimmer/open/ather?spine=0${Q ? '&' + Q : ''}`, { waitUntil: 'domcontentloaded', timeout: 300000 })
  const t0 = Date.now(); let up = false
  while (Date.now() - t0 < 240000) {
    up = await p.evaluate(() => { const w = window as any; return !!w.__ather?.state && !!w.__green }).catch(() => false)
    if (up) break; await sleep(1000)
  }
  if (!up) throw new Error('game never came up')
  await sleep(8000)
  try { await dismissStartCard(p, 15000) } catch { /* not shown */ }
  await sleep(3000)
  const glinfo = await p.evaluate(() => { const c = document.querySelector('canvas') as HTMLCanvasElement | null; const g = (c?.getContext('webgl2') ?? null) as WebGL2RenderingContext | null
    const e = g?.getExtension('WEBGL_debug_renderer_info'); return g ? { r: e ? g.getParameter(e.UNMASKED_RENDERER_WEBGL) : g.getParameter(g.RENDERER), samples: g.getParameter(g.SAMPLES), depth: g.getParameter(g.DEPTH_BITS), aa: g.getContextAttributes()?.antialias, dpr: devicePixelRatio, cw: c?.width, ch: c?.height } : null }).catch(() => null)
  const st0 = await p.evaluate(() => (window as any).__ather.state()) as { px: number; pz: number; yaw: number }
  console.log(`GLINFO ${JSON.stringify(glinfo)} · spawn (${st0.px.toFixed(1)}, ${st0.pz.toFixed(1)})`)
  // CANARY: a DOM dashed PALE line (half-alpha sky white, 14 px dash / 8 px gap: Alex's 'dashes broken by tufts') over the ground at
  // y=600 for one shot; the run FAILS if the detector misses it (proves screenshot -> PNG -> detector sees a faint 1-px pale line)
  await p.evaluate(() => { const d = document.createElement('div'); d.id = 'm193-canary'
    d.style.cssText = 'position:fixed;left:0;top:600px;width:100vw;height:1px;z-index:2147483647;pointer-events:none;background:repeating-linear-gradient(90deg,rgba(225,238,255,0.55) 0 14px,transparent 14px 22px)'
    document.body.appendChild(d) })
  await sleep(400)
  { const png = await p.screenshot({ type: 'png' }) as Uint8Array; writeFileSync(join(OUT, 'canary.png'), png)
    const { data, info } = await sharp(png).greyscale().raw().toBuffer({ resolveWithObject: true })
    const cr = scanLines(new Uint8Array(data.buffer, data.byteOffset, data.length), info.width, info.height, { edge: 3, T, minCover: COVER }).filter(r => r.sign > 0 && Math.abs(r.y - 600) <= 1)
    console.log(`CANARY ${cr.length ? 'SEEN ' + JSON.stringify(cr[0]) : 'MISSED'}`)
    if (!cr.length) throw new Error('canary missed: the detector cannot see a faint dashed 1-px pale line; a CLEAN result would mean nothing') }
  await p.evaluate(() => document.getElementById('m193-canary')?.remove())
  const poses: { x: number; z: number; yaw: number; pitch: number }[] = []
  for (let i = -SPOTS; i <= SPOTS; i++) for (let j = -SPOTS; j <= SPOTS; j++) for (let k = 0; k < 8; k++) for (const pitch of [-0.03, -0.1, -0.22])
    poses.push({ x: st0.px + i * STEP, z: st0.pz + j * STEP, yaw: k * Math.PI / 4, pitch })
  const shots: { pose: typeof poses[0]; rows: RowHit[]; file: string }[] = []
  let lastSpot = ''
  for (const pose of poses.slice(0, MAX)) {
    const spot = `${pose.x},${pose.z}`
    await p.evaluate((q: typeof pose) => { const A = (window as any).__ather; A.tp(q.x, q.z, q.yaw); A.look(q.yaw, q.pitch) }, pose)
    await sleep(spot !== lastSpot ? 1500 : 350); lastSpot = spot
    const png = await p.screenshot({ type: 'png' }) as Uint8Array
    const { data, info } = await sharp(png).greyscale().raw().toBuffer({ resolveWithObject: true })
    const rows = scanLines(new Uint8Array(data.buffer, data.byteOffset, data.length), info.width, info.height, { edge: 3, T, minCover: COVER }).filter(r => r.sign > 0)
    const file = join(OUT, `s${String(shots.length).padStart(4, '0')}.png`)
    shots.push({ pose, rows, file })
    if (rows.length || shots.length % 24 === 1) writeFileSync(file, png)   // + one sample per spot: what the detector looked at
    if (shots.length % 40 === 0) console.log(`.. ${shots.length}/${Math.min(poses.length, MAX)} shots, ${shots.filter(s => s.rows.length).length} with pale rows`)
  }
  const stat = staticRows(shots.map(s => s.rows), 0.3)
  const hits = shots.map(s => ({ ...s, rows: s.rows.filter(r => !stat.has(r.y)) })).filter(s => s.rows.length)
  for (const h of hits.slice(0, 40)) {
    const r = h.rows.sort((a, b) => b.cover - a.cover)[0], top = Math.max(0, Math.min(H - 60, r.y - 30))
    await sharp(h.file).extract({ left: 0, top, width: W, height: 60 }).resize(W, 240, { kernel: 'nearest' }).png().toFile(h.file.replace('.png', `-y${r.y}-crop4x.png`))
    console.log(`HIT ${h.file} pose ${JSON.stringify(h.pose)} rows ${JSON.stringify(h.rows.slice(0, 3))}`)
  }
  writeFileSync(join(OUT, 'summary.json'), JSON.stringify({ glinfo, q: Q, spawn: st0, shots: shots.length, static: [...stat], hits: hits.map(h => ({ file: h.file, pose: h.pose, rows: h.rows })), errs }, null, 1))
  if (errs.length) console.log(`PAGE ERRORS ${errs.length}: ${errs.slice(0, 3).join(' | ')}`)
  console.log(`RESULT ${hits.length ? 'PALE LINES' : 'CLEAN'} · ${hits.length}/${shots.length} shots with a pale thin row (T${T} cover ${COVER}) · static rows ${[...stat].join(',')}`)
  rc = hits.length ? 2 : 0
  await p.close()
} catch (e) { console.error('m193-win:', e) }
await br.disconnect()
process.exit(rc)
