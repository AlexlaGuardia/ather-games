// BETA M193 repro (12-10, sprites-M193repro): Alex 12-10 "horizontal lines, everywhere but fleeting, mostly on the home plot; is it
// just my machine loading the plot?". DIAGNOSE ONLY. A seeded throwaway keeper (dummy-m193-*, box-seeded, torn down after) with a
// 15x15 plot loads the game on the EliteDesk's REAL GPU (UHD 630, mesa d3d12, --gl=d3d12 like m193-seam-check s5) at 1280x800,
// and a CDP screencast takes every composited frame (jpeg q95) from navigation through the plot streaming in (phase LOAD) and then
// for 60 s on the plot: STAND 20 s, TURN 20 s (yaw sweep + pitch wobble), WALK 20 s (a 12 m square, tp per frame at 3 m/s game time).
// Every frame goes through scripts/lib/hline-detect.mts (thin 1-2 px rows differing from both neighbours the same way across
// >= 35% of the width); rows flagged in >= 20% of a phase's frames are static (HUD rules, scenery) and dropped; the rest group into
// EVENTS (same row +-2, consecutive frames). Beside the frames a page probe logs, per rAF frame, shader compiles / program links /
// texture + buffer uploads / renderbuffer allocations, every 500 ms the scene (ground meshes, meshes, shadow maps, renderer info),
// and the node side logs every finished request; each event prints what happened within +-250 ms of it.
// CANARY: a DOM 1-px dashed pale line at y=300 shows for 250 ms once per phase; the run FAILS if the detector misses any canary
// (proves the screencast -> jpeg -> detector path sees a real 1-px line). Canary rows are excluded from the event list.
//   npx tsx scripts/seeded-edesk.mts m193-burst [--gl=d3d12] [--out=<dir>] [--T=24] [--cover=0.35] [url=https://ather.games]   (--T/--cover: detector sensitivity)
// Hit frames + crops go to --out (default /home/ajin/edesk-out/m193-burst-hits), summary.json beside them.
import puppeteer from 'puppeteer-core'
import { mkdirSync, mkdtempSync, writeFileSync, readFileSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import sharp from 'sharp'
import { loadSeed } from './lib/test-keepers.mts'
import { dismissStartCard } from './lib/start-card.mts'
import { installGameClock, waitGameSeconds } from './lib/game-time.mts'
import { scanLines, staticRows, transientRows, type RowHit } from './lib/hline-detect.mts'

const arg = (k: string) => process.argv.find(a => a.startsWith(`--${k}=`))?.slice(k.length + 3)
const HW = process.argv.includes('--gl=d3d12')
const OUT = arg('out') ?? '/home/ajin/edesk-out/m193-burst-hits'
const url = process.argv.slice(2).find(a => !a.startsWith('--')) ?? 'https://ather.games'
const W = 1280, H = 800, CANARY_Y = 300
const [K] = loadSeed('m193-burst').keepers
const sleep = (ms: number) => new Promise(r => setTimeout(r, ms))
const TUT = { v: 1, live: false, greg: { welcome: true, moglins: true, spirits: true, wilds: true }, heard: ['otto', 'tess', 'bonn', 'fennel'], gifts: ['grimoire', 'spike', 'pruner', 'seeds', 'bait', 'rinquest'], b2: 'accepted', baitDay: null, m70: 'none', m70node: null, m70side: 'none', folded: true }

const frameDir = mkdtempSync(join(tmpdir(), 'm193-burst-'))
rmSync(OUT, { recursive: true, force: true }); mkdirSync(OUT, { recursive: true })
const br = await puppeteer.launch({ protocolTimeout: 600000, executablePath: process.env.CHROME ?? '/usr/bin/chromium-browser',
  env: (HW ? { ...process.env, GALLIUM_DRIVER: 'd3d12', LD_LIBRARY_PATH: ['/usr/lib/wsl/lib', process.env.LD_LIBRARY_PATH].filter(Boolean).join(':') } : process.env) as Record<string, string>,
  args: ['--no-sandbox', '--disable-dev-shm-usage', '--mute-audio', ...(HW ? ['--use-gl=angle', '--use-angle=gl-egl', '--ignore-gpu-blocklist', '--enable-gpu-rasterization'] : ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'])] })
let rc = 1
try {
  const p = await br.newPage()
  const errs: string[] = []
  p.on('pageerror', e => errs.push(String(e).slice(0, 160)))
  await p.setViewport({ width: W, height: H })
  await p.evaluateOnNewDocument('window.__name = (f) => f')
  await p.setCookie({ name: 'ather_session', value: K.cookie, domain: new URL(url).hostname, path: '/', httpOnly: true })
  // keeper state: tutorial done, a 15x15 plot (the m193-seam-check lone garden), under both the bare and the u:<id>: prefix
  await p.evaluateOnNewDocument((tut: unknown, id: string) => {
    localStorage.setItem('ather:epoch', '2')
    const owned: string[] = []; for (let i = 0; i < 15; i++) for (let j = 0; j < 15; j++) owned.push(`${i},${j}`)
    for (const pre of ['', `u:${id}:`]) { localStorage.setItem(`${pre}ather:shimmer:birthRune`, 'star'); localStorage.setItem(`${pre}open.tutorial.v1`, JSON.stringify(tut)); localStorage.setItem(`${pre}ather.garden.v1`, JSON.stringify({ owned, grey: 0, pages: 9, layout: 3 })) }
  }, TUT, K.id)
  // page probe: three devtools hook (scene + renderer), GL call counters per rAF frame, a 500 ms scene snapshot
  await p.evaluateOnNewDocument(`(function () {
    var w = window, hub = new EventTarget(), seen = { scenes: [], renderers: [] }
    hub.addEventListener('observe', function (e) { var d = e.detail; if (d && d.isScene) seen.scenes.push(d); if (d && d.render && d.domElement) seen.renderers.push(d) })
    w.__THREE_DEVTOOLS__ = hub; w.__probe = seen
    var C = { compile: 0, link: 0, texImg: 0, texSub: 0, texStore: 0, texBytes: 0, buf: 0, bufBytes: 0, rb: 0, fbTex: 0 }, frames = [], snaps = []
    w.__m193 = { frames: frames, snaps: snaps, info: {} }
    function wrap(P, name, f) { var o = P[name]; if (!o) return; P[name] = function () { try { f.apply(this, arguments) } catch (e) {} return o.apply(this, arguments) } }
    ;[w.WebGL2RenderingContext, w.WebGLRenderingContext].forEach(function (K) { if (!K) return; var P = K.prototype
      wrap(P, 'compileShader', function () { C.compile++ }); wrap(P, 'linkProgram', function () { C.link++ })
      wrap(P, 'texImage2D', function () { C.texImg++; var a = arguments; if (a.length >= 9 && typeof a[3] === 'number') { C.texBytes += a[3] * a[4] * 4; if (a[8] == null) C.fbTex++ } else if (a[5] && a[5].width) C.texBytes += a[5].width * a[5].height * 4 })
      wrap(P, 'texImage3D', function () { C.texImg++; var a = arguments; if (typeof a[3] === 'number') C.texBytes += a[3] * a[4] * a[5] * 4 })
      wrap(P, 'texSubImage2D', function () { C.texSub++ }); wrap(P, 'texSubImage3D', function () { C.texSub++ })
      wrap(P, 'texStorage2D', function () { C.texStore++; C.texBytes += arguments[3] * arguments[4] * 4 })
      wrap(P, 'texStorage3D', function () { C.texStore++; C.texBytes += arguments[3] * arguments[4] * arguments[5] * 4 })
      wrap(P, 'bufferData', function () { C.buf++; var d = arguments[1]; C.bufBytes += typeof d === 'number' ? d : (d && d.byteLength) || 0 })
      wrap(P, 'bufferSubData', function () { C.buf++; var d = arguments[2]; C.bufBytes += (d && d.byteLength) || 0 })
      wrap(P, 'renderbufferStorage', function () { C.rb++ }); wrap(P, 'renderbufferStorageMultisample', function () { C.rb++ })
    })
    var prev = 0
    function tick(now) { var t = Date.now(), f = { t: t, dt: prev ? Math.round(now - prev) : 0 }, any = false
      for (var k in C) { if (C[k]) { f[k] = C[k]; C[k] = 0; any = true } }
      f.any = any; frames.push(f); prev = now; requestAnimationFrame(tick) }
    requestAnimationFrame(tick)
    setInterval(function () { try {
      var s = null, best = -1; seen.scenes.forEach(function (sc) { var n = 0; sc.traverse(function () { n++ }); if (n > best) { best = n; s = sc } })
      var g = 0, gv = 0, m = 0, sh = []; if (s) s.traverse(function (o) { if (o.isMesh) m++; if (o.isMesh && o.userData && o.userData.gladeGround) { g++; if (o.visible) gv++ }
        if (o.isLight && o.castShadow && o.shadow) { var c = o.shadow.camera; sh.push([o.shadow.mapSize.x, o.shadow.map ? o.shadow.map.width : 0, c ? +(c.right - c.left).toFixed(1) : 0, c ? +o.position.x.toFixed(1) : 0, c ? +o.position.z.toFixed(1) : 0].join('/')) } })
      var r = seen.renderers[seen.renderers.length - 1], cv = document.querySelector('canvas')
      snaps.push({ t: Date.now(), objs: best, meshes: m, ground: g, groundVis: gv, shadow: sh.join(' '), progs: r && r.info && r.info.programs ? r.info.programs.length : -1,
        tex: r ? r.info.memory.textures : -1, geo: r ? r.info.memory.geometries : -1, calls: r ? r.info.render.calls : -1, tris: r ? r.info.render.triangles : -1, cv: cv ? cv.width + 'x' + cv.height : '' })
      if (snaps.length > 2000) snaps.shift()
    } catch (e) {} }, 500)
    w.addEventListener('webglcontextlost', function () { w.__m193.info.lost = Date.now() }, true)
  })()`)
  const clk = await installGameClock(p)
  const reqs: { t: number; u: string; ty: string; st: number }[] = []
  p.on('requestfinished', r => { const u = r.url(); if (u.startsWith('data:')) return; reqs.push({ t: Date.now(), u: u.replace(/^https?:\/\/[^/]+/, '').slice(0, 90), ty: r.resourceType(), st: r.response()?.status() ?? 0 }) })

  // ---- the screencast: every composited frame to disk, timestamped (seconds, wall clock) ----
  const cdp = await p.createCDPSession()
  const frames: { i: number; t: number; file: string; phase: string }[] = []
  let phase = 'load'
  cdp.on('Page.screencastFrame', (e: { data: string; sessionId: number; metadata: { timestamp?: number } }) => {
    const i = frames.length, file = join(frameDir, `f${String(i).padStart(5, '0')}.jpg`)
    writeFileSync(file, Buffer.from(e.data, 'base64'))
    frames.push({ i, t: Math.round((e.metadata.timestamp ?? Date.now() / 1000) * 1000), file, phase })
    cdp.send('Page.screencastFrameAck', { sessionId: e.sessionId }).catch(() => {})
  })
  await cdp.send('Page.startScreencast', { format: 'jpeg', quality: 95, maxWidth: W, maxHeight: H, everyNthFrame: 1 })
  const canaries: { phase: string; t0: number; t1: number }[] = []
  const canary = async () => { const t0 = Date.now()
    await p.evaluate((y: number) => { const d = document.createElement('div'); d.id = 'm193-canary'
      d.style.cssText = `position:fixed;left:0;top:${y}px;width:100vw;height:1px;z-index:2147483647;pointer-events:none;background:repeating-linear-gradient(90deg,#d8ecff 0 14px,transparent 14px 22px)`
      document.body.appendChild(d); setTimeout(() => d.remove(), 250) }, CANARY_Y).catch(() => {})
    await sleep(600); canaries.push({ phase, t0, t1: Date.now() }) }

  const nav0 = Date.now()
  await p.goto(`${url}/shimmer/open/ather?spine=0`, { waitUntil: 'domcontentloaded', timeout: 300000 })
  await sleep(1500); await canary()
  // LOAD ends when the walker is up, the plot ground is in, and the scene's object count has held still for 5 game-seconds
  const cardUp = (): Promise<boolean> => p.evaluate(() => [...document.querySelectorAll('div')].some(d => [...d.childNodes].some(n => n.nodeType === 3 && /Click to play/i.test(n.textContent ?? '')))).catch(() => false)
  const cardLog: string[] = []
  let stableSince = 0, lastObjs = -1, loadOk = false
  while (Date.now() - nav0 < 240000) {
    const s = await p.evaluate(() => { const w = window as any, sn = w.__m193?.snaps; const last = sn?.[sn.length - 1]; return { up: !!w.__ather?.state && !!w.__green, objs: last?.objs ?? -1, gv: last?.groundVis ?? 0, gt: w.__gameClock?.()?.t ?? 0 } }).catch(() => null)
    // run 1 (12-10) captured the whole burst UNDER the desktop 'Click to play' card (a blurred backdrop: no thin line survives it).
    // A player clicks it away at once; so do we, as soon as it shows, so the plot streams in un-blurred.
    if (s?.up && await cardUp()) { try { await dismissStartCard(p, 8000) } catch { /* retried next poll */ } }
    if (s && s.up && s.gv > 0) { if (s.objs !== lastObjs) { lastObjs = s.objs; stableSince = s.gt } else if (s.gt - stableSince >= 5) { loadOk = true; break } }
    await sleep(500)
  }
  const loadEnd = Date.now()
  const st0 = await p.evaluate(() => { const A = (window as any).__ather; return A?.state ? A.state() : null }).catch(() => null) as { px: number; pz: number; yaw: number } | null
  const glinfo = await p.evaluate(() => { const c = document.querySelector('canvas') as HTMLCanvasElement | null; const g = (c?.getContext('webgl2') ?? null) as WebGL2RenderingContext | null
    const e = g?.getExtension('WEBGL_debug_renderer_info'); return g ? { r: e ? g.getParameter(e.UNMASKED_RENDERER_WEBGL) : g.getParameter(g.RENDERER), samples: g.getParameter(g.SAMPLES), depth: g.getParameter(g.DEPTH_BITS), aa: g.getContextAttributes()?.antialias } : null }).catch(() => null)
  console.log(`GLINFO ${JSON.stringify(glinfo)}`)
  console.log(`LOAD ${loadOk ? 'settled' : 'CAP (240 s)'} after ${((loadEnd - nav0) / 1000).toFixed(1)} s · keeper at ${st0 ? `(${st0.px?.toFixed(1)}, ${st0.pz?.toFixed(1)})` : '?'} · frames so far ${frames.length}`)

  // ---- 60 s on the plot: STAND / TURN / WALK, driven in-page by rAF game time (tp + look; no pointer lock needed) ----
  await p.evaluate(() => { const w = window as any; w.__m193drive = { mode: 'stand', x: 0, z: 0, yaw: 0, pitch: -0.06, t: 0, leg: 0 }
    const st = w.__ather.state(); Object.assign(w.__m193drive, { x: st.px, z: st.pz, yaw: st.yaw, x0: st.px, z0: st.pz })
    let prev = 0; const step = (now: number) => { const D = w.__m193drive, dt = prev ? Math.min((now - prev) / 1000, 0.1) : 0; prev = now; D.t += dt
      const A = w.__ather
      if (D.mode === 'turn') { D.yaw += 0.6 * dt; D.pitch = -0.06 + 0.1 * Math.sin(D.t * 0.9); A.look(D.yaw, D.pitch) }
      if (D.mode === 'walk') { const legS = 4, k = Math.floor(D.t / legS) % 4, f = (D.t % legS) / legS
        const dirs = [[0, -1], [1, 0], [0, 1], [-1, 0]], c = [[0, 0], [0, -12], [12, -12], [12, 0]]
        D.x = D.x0 + c[k][0] + dirs[k][0] * 12 * f; D.z = D.z0 + c[k][1] + dirs[k][1] * 12 * f
        D.yaw = Math.atan2(-dirs[k][0], -dirs[k][1]); D.pitch = -0.06; A.tp(D.x, D.z, D.yaw); A.look(D.yaw, D.pitch) }
      if (D.mode !== 'off') requestAnimationFrame(step) }
    requestAnimationFrame(step) })
  const runPhase = async (mode: string, gameS: number) => { phase = mode
    if (await cardUp()) { try { await dismissStartCard(p, 15000) } catch { /* logged below */ } }
    const up = await cardUp(); cardLog.push(`${mode}:${up ? 'CARD UP' : 'clear'}`)
    await p.evaluate((m: string) => { const D = (window as any).__m193drive; D.mode = m; D.t = 0 }, mode)
    await waitGameSeconds(clk, gameS * 0.4, { capRealS: gameS * 6 }); await canary(); await waitGameSeconds(clk, gameS * 0.6, { capRealS: gameS * 9 }) }
  for (const [m, s] of [['stand', 20], ['turn', 20], ['walk', 20]] as const) { const t0 = Date.now(); await runPhase(m, s); console.log(`PHASE ${m} ${((Date.now() - t0) / 1000).toFixed(1)} s real`) }
  await p.evaluate(() => { (window as any).__m193drive.mode = 'off' })
  await cdp.send('Page.stopScreencast').catch(() => {}); await sleep(500)
  const probe = await p.evaluate(() => { const m = (window as any).__m193; return { frames: m.frames, snaps: m.snaps, info: m.info } }) as { frames: Record<string, number>[]; snaps: Record<string, number | string>[]; info: { lost?: number } }
  await br.close()

  // ---- analysis ----
  const fps = (ph: string) => { const fs = frames.filter(f => f.phase === ph); return fs.length > 1 ? +((fs.length - 1) / ((fs[fs.length - 1].t - fs[0].t) / 1000)).toFixed(1) : 0 }
  const rafIn = (a: number, b: number) => probe.frames.filter(f => f.t >= a && f.t < b)
  console.log(`CAPTURE ${frames.length} frames · screencast fps load ${fps('load')} stand ${fps('stand')} turn ${fps('turn')} walk ${fps('walk')} · game rAF fps after load ${(rafIn(loadEnd, Date.now()).length / ((Date.now() - loadEnd) / 1000)).toFixed(1)}${probe.info.lost ? ` · CONTEXT LOST at +${((probe.info.lost - nav0) / 1000).toFixed(1)} s` : ''}`)
  const rows: RowHit[][] = []
  for (const f of frames) { const { data, info } = await sharp(f.file).greyscale().raw().toBuffer({ resolveWithObject: true }); rows.push(scanLines(new Uint8Array(data.buffer, data.byteOffset, data.length), info.width, info.height, { edge: 3, T: Number(arg('T') ?? 24), minCover: Number(arg('cover') ?? 0.35) })) }
  const inCanary = (f: { t: number }) => canaries.some(c => f.t >= c.t0 - 100 && f.t <= c.t1 + 300)
  // canary proof: each canary window has a frame with a line at CANARY_Y +-1
  let canaryMiss = 0
  for (const c of canaries) { const seen = frames.some((f, i) => f.t >= c.t0 - 100 && f.t <= c.t1 + 300 && rows[i].some(r => Math.abs(r.y - CANARY_Y) <= 1)); if (!seen) canaryMiss++; console.log(`CANARY ${c.phase} ${seen ? 'SEEN' : 'MISSED'}`) }
  // static rows per phase; events = non-static rows (not the canary) grouped by row +-2 over consecutive frames
  const statBy = new Map<string, Set<number>>()
  for (const ph of ['load', 'stand', 'turn', 'walk']) statBy.set(ph, staticRows(frames.map((f, i) => f.phase === ph ? rows[i] : null).filter((x): x is RowHit[] => !!x)))
  interface Ev { phase: string; y: number; first: number; last: number; n: number; best: RowHit; bestI: number; single: boolean }
  const evs: Ev[] = []; let open: Ev[] = []
  frames.forEach((f, i) => { const st = statBy.get(f.phase)!, single = new Set(transientRows(rows, i, st).map(r => r.y))
    const hits = rows[i].filter(r => !st.has(r.y) && !(inCanary(f) && Math.abs(r.y - CANARY_Y) <= 1))
    const next: Ev[] = []
    for (const r of hits) { const e = open.find(o => o.phase === f.phase && Math.abs(o.y - r.y) <= 2 && o.last === i - 1)
      if (e) { e.last = i; e.n++; if (r.cover > e.best.cover) { e.best = r; e.bestI = i } if (!next.includes(e)) next.push(e) }
      else { const ne: Ev = { phase: f.phase, y: r.y, first: i, last: i, n: 1, best: r, bestI: i, single: single.has(r.y) }; evs.push(ne); next.push(ne) } }
    open = next })
  const ctx = (t: number) => { const raf = rafIn(t - 250, t + 250).filter(f => f.any), sum: Record<string, number> = {}
    for (const f of raf) for (const k of Object.keys(f)) if (!['t', 'dt', 'any'].includes(k)) sum[k] = (sum[k] ?? 0) + f[k]
    const dts = rafIn(t - 250, t + 250).map(f => f.dt), rq = reqs.filter(r => r.t >= t - 250 && r.t <= t + 250)
    const sn = probe.snaps.filter(s => (s.t as number) <= t + 250).slice(-2)
    return { gl: sum, maxFrameMs: dts.length ? Math.max(...dts) : null, reqs: rq.map(r => `${r.ty}:${r.u}`).slice(0, 6), nReq: rq.length, scene: sn.map(s => `obj${s.objs} gr${s.groundVis}/${s.ground} progs${s.progs} tex${s.tex} calls${s.calls} sh[${s.shadow}] cv${s.cv}`) } }
  // baseline: how often each GL event happens in a random 500 ms window of the phase (so an event's context can be compared)
  const base = (ph: string) => { const fs = frames.filter(f => f.phase === ph); if (!fs.length) return null; const t0 = fs[0].t, t1 = fs[fs.length - 1].t, win = Math.max(1, (t1 - t0) / 500)
    const raf = rafIn(t0, t1), sum: Record<string, number> = {}; for (const f of raf) for (const k of Object.keys(f)) if (!['t', 'dt', 'any'].includes(k)) sum[k] = (sum[k] ?? 0) + f[k]
    return Object.fromEntries(Object.entries(sum).map(([k, v]) => [k, +(v / win).toFixed(2)])) }
  for (const ph of ['load', 'stand', 'turn', 'walk']) console.log(`BASE ${ph} per-500ms ${JSON.stringify(base(ph))} · static rows ${[...statBy.get(ph)!].sort((a, b) => a - b).join(',').slice(0, 120)}`)
  evs.sort((a, b) => b.best.cover - a.best.cover)
  const byPhase = (ph: string) => evs.filter(e => e.phase === ph).length
  console.log(`EVENTS ${evs.length} (load ${byPhase('load')} · stand ${byPhase('stand')} · turn ${byPhase('turn')} · walk ${byPhase('walk')}) · frames with a line: ${new Set(evs.flatMap(e => Array.from({ length: e.n }, (_, k) => e.first + k))).size}/${frames.length}`)
  const saved: unknown[] = []
  for (const [k, e] of evs.slice(0, 30).entries()) { const f = frames[e.bestI], c = ctx(f.t)
    const name = `ev${String(k).padStart(2, '0')}-${e.phase}-y${e.y}-f${f.i}`
    writeFileSync(join(OUT, `${name}.jpg`), readFileSync(f.file))
    const top = Math.max(0, Math.min(H - 60, e.y - 30))
    await sharp(f.file).extract({ left: 0, top, width: W, height: 60 }).resize(W, 240, { kernel: 'nearest' }).jpeg({ quality: 95 }).toFile(join(OUT, `${name}-crop4x.jpg`))
    if (frames[e.bestI - 1]) writeFileSync(join(OUT, `${name}-prev.jpg`), readFileSync(frames[e.bestI - 1].file))
    const rec = { name, phase: e.phase, y: e.y, frames: e.n, ms: frames[e.last].t - frames[e.first].t, single: e.single, at: +((f.t - nav0) / 1000).toFixed(2), best: e.best, ...c }
    saved.push(rec); console.log(`EV ${JSON.stringify(rec)}`) }
  // sample frames (a third and two thirds into each phase): the proof of WHAT the detector looked at (run 1 was all blur)
  for (const ph of ['load', 'stand', 'turn', 'walk']) { const fs = frames.filter(f => f.phase === ph)
    for (const [k, q] of [['a', 1 / 3], ['b', 2 / 3]] as const) { const f = fs[Math.floor(fs.length * q)]; if (f) writeFileSync(join(OUT, `sample-${ph}-${k}-f${f.i}.jpg`), readFileSync(f.file)) } }
  writeFileSync(join(OUT, 'summary.json'), JSON.stringify({ glinfo, loadS: (loadEnd - nav0) / 1000, loadOk, frames: frames.length, fps: { load: fps('load'), stand: fps('stand'), turn: fps('turn'), walk: fps('walk') }, canaries, canaryMiss, events: evs.length, saved, errs, reqs: reqs.length, lost: probe.info.lost ?? null }, null, 1))
  if (errs.length) console.log(`PAGE ERRORS ${errs.length}: ${errs.slice(0, 3).join(' | ')}`)
  console.log(`CARD ${cardLog.join(' ')}`)
  const ok = canaryMiss === 0 && loadOk && frames.length > 50 && cardLog.every(c => c.endsWith('clear'))
  console.log(ok ? `RESULT ok (instrument proven: ${canaries.length} canaries seen) · ${evs.length} line events` : `RESULT FAIL canaryMiss=${canaryMiss} loadOk=${loadOk} frames=${frames.length}`)
  rc = ok ? 0 : 1
} catch (e) { console.error('m193-burst:', e); try { await br.close() } catch { /* */ } }
rmSync(frameDir, { recursive: true, force: true })
process.exit(rc)
