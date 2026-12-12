// BETA M193 s5 (12-11, magi-M193s5): Alex's 12-11 screenshot (docs/looks/m193-alex-2026-12-11/alex-plot-dawn-1920.png): his plot,
// 06:22 dawn, Windows Chrome 1920x1032 (canvas 1920x912), compass 201 toward the gate arch, the Keepstone 4 m ahead: ONE row of pale
// dashes (170,189,208) = the HorizonRing's colour, 1-4 px thick, 660 px wide, just below the horizon. That is the ring seen THROUGH the
// ground. This check stands a keeper in a CLUSTER (--pair: dummy host ne + one mate nw, Alex's shape; test keepers only, torn down),
// with Alex's garden keys (read-only copy), at his pose, and reads the game's own frame (gl.readPixels right after the frame's draws).
// Detector: a 'ring' pixel (pale blue-grey, or magenta under ?seamdebug=1) with GROUND (green) both above and below it within a few
// rows = a line of sky/ring showing through the ground. CANARY: a dashed pale ribbon drawn into the scene (depthTest off) 40 m out;
// the run fails if the detector misses it (so a clean verdict means something).
//   (s6: on a hit, re-reads the pose with mist / ring / transparent / ground hidden in turn; --no-bisect skips)
//   npx tsx scripts/m193-s5-check.mts [url] [--connect=http://127.0.0.1:9241] [--pair] [--keys=<json>] [--q=&seamdebug=1]
//     [--out=<dir>] [--hour=6] [--inner=1920x912] [--poses=x,z,compass,pitch;...] [--hide=ring,sea,underlay]
// Exit 0 = ran, no line; 2 = line rows found; 1 = could not run / canary missed.
import puppeteer, { type Page } from 'puppeteer-core'
import { mkdirSync, writeFileSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import sharp from 'sharp'
import { dismissStartCard } from './lib/start-card.mts'
import { wipeKeeperSaves } from './lib/keeper-save.mts'

const arg = (k: string) => process.argv.find(a => a.startsWith(`--${k}=`))?.slice(k.length + 3)
const CONNECT = arg('connect'), PAIR = process.argv.includes('--pair')
const OUT = arg('out') ?? 'docs/looks/m193-s5-2026-12-11/run'
const Q = arg('q') ?? '', HOUR = arg('hour') ?? '6', INNER = arg('inner') ?? '1920x912'
const HIDE = (arg('hide') ?? '').split(',').filter(Boolean)
const BISECT = !process.argv.includes('--no-bisect')   // s6: hide-one-layer re-reads on a hit
const KEYS = arg('keys') ? JSON.parse(readFileSync(arg('keys')!, 'utf8')) as Record<string, string> : {}
const url = process.argv.slice(2).find(a => !a.startsWith('--')) ?? 'https://ather.games'
const sleep = (ms: number) => new Promise(r => setTimeout(r, ms))
// Alex's pose (from the shot): the Keepstone chest at (-142.75, 99.25) 4 m ahead, compass 201, the horizon ~28 px over centre
const POSES = (arg('poses') ?? '-141.3,95.5,201,-0.045;-139,93,201,-0.045;-143,97,201,-0.045;-141.3,95.5,201,-0.02;-141.3,95.5,196,-0.045;-141.3,95.5,206,-0.045')
  .split(';').map(s => { const [x, z, c, p] = s.split(',').map(Number); return { x, z, c, p } })
mkdirSync(OUT, { recursive: true })

// ── the cluster (box only: the accounts db) ──
let K: { id: string; name: string }[] = [], reset = () => {}, wipe = () => {}, cookie: string | null = null
if (PAIR) {
  if (!process.env.ATHER_SESSION_SECRET) { const m = readFileSync('.env', 'utf8').match(/^ATHER_SESSION_SECRET=(.*)$/m); if (m) process.env.ATHER_SESSION_SECRET = m[1].trim() }
  const { mintSession } = await import('../src/lib/accounts/session')
  const ADB = await import('../src/lib/accounts/db'), C = await import('../src/lib/accounts/clusters')
  K = (arg('names') ?? 'dummy_m193a,dummy_m193b').split(',').map(n => { const a = ADB.upsertGoogleAccount(`dummy-m193-${n}`, null, null); if (!a.username) { const c = ADB.claimUsername(a.user_id, n); if (!c.ok) throw new Error(`claim ${n}`) } return { id: a.user_id, name: n } })
  { const [a, b] = K; const r = ADB.addFriend(a.id, b.name); if (r.ok || /already/i.test((r as { error?: string }).error ?? '')) ADB.acceptFriend(b.id, a.id) }
  wipe = () => wipeKeeperSaves(ADB.accountsDb(), ...K.map(k => k.id))
  reset = () => { for (const k of K) { if (C.getCluster(k.id)) C.takeBackCorner(k.id) } for (const k of K) for (const o of C.offersFor(k.id)) C.answerOffer(k.id, o.cluster_id, o.quarter, false, 0, 0) }
  wipe(); reset()
  const [KH, KM] = K, f = C.foldCluster(KH.id, 'ne', true, Number(arg('seed') ?? 1337), Number(arg('tier') ?? 1)); if (!f.ok) throw new Error(`fold: ${f.error}`)   // Alex's real cluster: host ne seed 1337 tier 1, Jin nw seed 0
  const o = C.offerQuarter(KH.id, KM.name, 'nw'); if (!o.ok) throw new Error(`offer ${o.error}`)
  for (const m of C.getCluster(KH.id)!.members) C.consentOffer(m.user_id, 'nw')
  const y = C.answerOffer(KM.id, f.value.cluster_id, 'nw', true, 0, 0); if (!y.ok) throw new Error(`answer ${y.error}`)
  // s7: a READ-ONLY copy of the real members' cluster_gardens pictures onto the dummies (--host-garden / --mate-garden = a file
  // holding the row's data string); the dummies' rows go with takeBackCorner at teardown, the real rows are never touched.
  for (const [k, who] of [['host-garden', KH], ['mate-garden', KM]] as const) {
    const fp = arg(k); if (!fp) continue
    const g = C.putGarden(who.id, readFileSync(fp, 'utf8').trim()); if (!g.ok) throw new Error(`${k}: ${(g as { error?: string }).error}`)
  }
  cookie = mintSession(KH.id, KH.name)
}

async function readFrame(p: Page): Promise<{ rgba: Buffer; w: number; h: number }> {
  const r = await p.evaluate(() => new Promise<{ b64: string; w: number; h: number }>((res, rej) => {
    const cs = [...document.querySelectorAll('canvas')].sort((a, b) => b.width * b.height - a.width * a.height)
    const gl = cs[0].getContext('webgl2') as WebGL2RenderingContext
    if (!gl) return rej(new Error('no webgl2'))
    const names = ['drawElements', 'drawArrays', 'drawElementsInstanced', 'drawArraysInstanced', 'drawRangeElements'] as const
    const orig: Record<string, any> = {}; let armed = true
    const restore = () => { for (const n of names) (gl as any)[n] = orig[n] }
    for (const n of names) {
      orig[n] = (gl as any)[n]
      ;(gl as any)[n] = function (...a: unknown[]) {
        if (armed) { armed = false; queueMicrotask(() => {
          restore()
          const fb = gl.getParameter(gl.FRAMEBUFFER_BINDING), rfb = gl.getParameter(gl.READ_FRAMEBUFFER_BINDING)
          gl.bindFramebuffer(gl.FRAMEBUFFER, null)
          const w = gl.drawingBufferWidth, h = gl.drawingBufferHeight, px = new Uint8Array(w * h * 4)
          gl.readPixels(0, 0, w, h, gl.RGBA, gl.UNSIGNED_BYTE, px)
          gl.bindFramebuffer(gl.FRAMEBUFFER, fb); gl.bindFramebuffer(gl.READ_FRAMEBUFFER, rfb)
          const out = new Uint8Array(w * h * 4)
          for (let y = 0; y < h; y++) out.set(px.subarray((h - 1 - y) * w * 4, (h - y) * w * 4), y * w * 4)
          let s = ''; for (let i = 0; i < out.length; i += 0x8000) s += String.fromCharCode(...out.subarray(i, i + 0x8000))
          res({ b64: btoa(s), w, h })
        }) }
        return orig[n].apply(gl, a)
      }
    }
    setTimeout(() => { restore(); rej(new Error('no draw in 20 s')) }, 20000)
  }))
  return { rgba: Buffer.from(r.b64, 'base64'), w: r.w, h: r.h }
}

/** rows holding a thin line of ring/sky colour with ground above AND below it (within a few rows) */
export function ringLineRows(px: Uint8Array | Buffer, w: number, h: number) {
  const at = (x: number, y: number) => { const i = (y * w + x) * 4; return [px[i], px[i + 1], px[i + 2]] }
  const ring = (c: number[]) => (c[2] > c[1] + 4 && c[2] > c[0] + 18 && (c[0] + c[1] + c[2]) / 3 > 125) || (c[0] > 190 && c[2] > 190 && c[1] < 90)
  const ground = (c: number[]) => c[1] > c[2] + 12
  const rows: { y: number; n: number; x0: number; x1: number }[] = []
  for (let y = Math.round(h * 0.3); y < Math.round(h * 0.75); y++) {
    let n = 0, x0 = -1, x1 = -1
    for (let x = Math.round(w * 0.03); x < Math.round(w * 0.97); x++) {
      if (!ring(at(x, y))) continue
      let up = false, dn = false
      for (let k = 1; k <= 6 && !up; k++) if (y - k >= 0 && ground(at(x, y - k))) up = true
      for (let k = 1; k <= 6 && !dn; k++) if (y + k < h && ground(at(x, y + k))) dn = true
      if (up && dn) { n++; if (x0 < 0) x0 = x; x1 = x }
    }
    if (n >= 6 && x1 - x0 >= 60) rows.push({ y, n, x0, x1 })   // a LINE: the arch's pale glow (18 px) is not one
  }
  return rows
}

const br = CONNECT
  ? await puppeteer.connect({ browserURL: CONNECT, protocolTimeout: 300000, defaultViewport: null })
  : await puppeteer.launch({ protocolTimeout: 600000, executablePath: process.env.CHROME ?? '/usr/bin/chromium-browser',
      args: ['--no-sandbox', '--disable-dev-shm-usage', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] })
let rc = 1
const errs: string[] = []
try {
  const p = CONNECT ? ((await br.pages())[0] ?? await br.newPage()) : await br.newPage()
  p.on('pageerror', e => errs.push(String(e).slice(0, 160)))
  const [iw, ih] = INNER.split('x').map(Number)
  const fit = async () => {
    if (!CONNECT) return
    const cdp = await p.createCDPSession(); const { windowId } = await cdp.send('Browser.getWindowForTarget') as { windowId: number }
    await cdp.send('Browser.setWindowBounds', { windowId, bounds: { windowState: 'normal' } }); await sleep(300)
    let W = iw + 16, H = ih + 100
    for (let k = 0; k < 4; k++) {
      await cdp.send('Browser.setWindowBounds', { windowId, bounds: { left: -Math.round((W - iw) / 2), top: 0, width: W, height: H } }); await sleep(700)
      const s = await p.evaluate(() => [innerWidth, innerHeight]); if (s[0] === iw && s[1] === ih) break
      W += iw - s[0]; H += ih - s[1]
    }
  }
  if (!CONNECT) await p.setViewport({ width: iw, height: ih })
  await p.evaluateOnNewDocument('window.__name = (f) => f')
  if (cookie) await p.setCookie({ name: 'ather_session', value: cookie, domain: new URL(url).hostname, path: '/', httpOnly: true })
  else if (CONNECT) await p.deleteCookie({ name: 'ather_session', domain: new URL(url).hostname })
  await p.evaluateOnNewDocument((keys: Record<string, string>, id: string | null) => {
    const w = window as any, hub = new EventTarget(), seen: any = { scenes: [] }
    hub.addEventListener('observe', (e: Event) => { const d = (e as CustomEvent).detail; if (d?.isScene) seen.scenes.push(d) })
    w.__THREE_DEVTOOLS__ = hub; w.__probe = seen
    if (sessionStorage.getItem('m193s5')) return; sessionStorage.setItem('m193s5', '1')
    localStorage.clear(); localStorage.setItem('ather:epoch', '2')
    const tut = { v: 1, live: false, greg: { welcome: true, moglins: true, spirits: true, wilds: true }, heard: ['otto', 'tess', 'bonn', 'fennel'], gifts: ['grimoire', 'spike', 'pruner', 'seeds', 'bait', 'rinquest'], b2: 'accepted', baitDay: null, m70: 'none', m70node: null, m70side: 'none', folded: true }
    for (const pre of ['', id ? `u:${id}:` : '']) {
      localStorage.setItem(`${pre}ather:shimmer:birthRune`, 'star'); localStorage.setItem(`${pre}open.tutorial.v1`, JSON.stringify(tut))
      for (const [k, v] of Object.entries(keys)) localStorage.setItem(`${pre}${k}`, v)
    }
  }, KEYS, PAIR ? K[0].id : null)
  await fit()
  await p.goto(`${url}/shimmer/open/ather?spine=0&hour=${HOUR}${Q}`, { waitUntil: 'domcontentloaded', timeout: 300000 })
  const t0 = Date.now(); let up = false
  while (Date.now() - t0 < 300000) { up = await p.evaluate(() => { const w = window as any; return !!w.__ather?.state && !!w.__green }).catch(() => false); if (up) break; await sleep(1000) }
  if (!up) throw new Error('game never came up')
  await sleep(6000)
  try { await dismissStartCard(p, 15000) } catch { /* not shown */ }
  await fit(); await sleep(1500)
  const env = await p.evaluate(() => { const cs = [...document.querySelectorAll('canvas')].sort((a, b) => b.width * b.height - a.width * a.height); const c = cs[0]
    const g = c.getContext('webgl2') as WebGL2RenderingContext | null, e = g?.getExtension('WEBGL_debug_renderer_info')
    const w = window as any; let ground = 0; const s = w.__probe.scenes.reduce((a: any, b: any) => { let n = 0; b.traverse(() => n++); return !a || n > a.n ? { s: b, n } : a }, null)?.s
    s?.traverse((o: any) => { if (o.isMesh && o.userData?.gladeGround) ground++ })
    return { renderer: g && e ? g.getParameter(e.UNMASKED_RENDERER_WEBGL) : null, samples: g?.getParameter(g.SAMPLES), cw: c.width, ch: c.height, groundMeshes: ground, linked: !!w.__garden?.linked } })
  console.log(`ENV ${JSON.stringify(env)}`)
  if (HIDE.length) console.log(`HIDE ${JSON.stringify(await p.evaluate((hide: string[]) => {
    const w = window as any, s = w.__probe.scenes.reduce((a: any, b: any) => { let n = 0; b.traverse(() => n++); return !a || n > a.n ? { s: b, n } : a }, null).s, hid: Record<string, number> = {}
    s.traverse((o: any) => { if (!o.isMesh) return
      const kind = o.userData?.groundUnderlay ? 'underlay' : o.userData?.gladeGround ? 'ground' : o.material?.type === 'ShaderMaterial' && o.material.side === 1 && o.geometry?.type === 'CylinderGeometry' ? 'ring' : o.geometry?.type === 'CircleGeometry' || o.geometry?.type === 'PlaneGeometry' ? 'sea?' : ''
      if (kind && hide.some(h => kind.startsWith(h))) { o.visible = false; hid[kind] = (hid[kind] ?? 0) + 1 } })
    return hid }, HIDE))}`)
  let lines = 0, canarySeen = false
  const results: unknown[] = []
  for (const [k, s] of [...POSES.map((s, i) => [i, s] as const), [-1, POSES[0]] as const]) {
    const canary = k === -1
    if (canary) await p.evaluate((q: typeof s) => {
      // a dashed ribbon in the ring's colour, 40 m ahead, depthTest off: what a seam line would look like in the frame
      const w = window as any, sc = w.__probe.scenes.reduce((a: any, b: any) => { let n = 0; b.traverse(() => n++); return !a || n > a.n ? { s: b, n } : a }, null).s
      let gm: any = null, bm: any = null; sc.traverse((o: any) => { if (o.isMesh && o.userData?.gladeGround && !gm) gm = o; if (o.isMesh && o.material?.type === 'MeshBasicMaterial' && !bm) bm = o })
      const fx = Math.sin(q.c * Math.PI / 180), fz = -Math.cos(q.c * Math.PI / 180), rx = -fz, rz = fx
      const cx = q.x + fx * 40, cz = q.z + fz * 40
      const P = gm.geometry.attributes.position; let gy = 0, best = Infinity
      for (let i = 0; i < P.count; i++) { const d = (P.getX(i) - cx) ** 2 + (P.getZ(i) - cz) ** 2; if (d < best) { best = d; gy = P.getY(i) } }
      const pos: number[] = []
      for (let d = -16; d < 16; d += 2.2) { const a = d, b = d + 1.4, y0 = gy + 0.2, y1 = gy + 0.32
        const v = (t: number, y: number) => [cx + rx * t, y, cz + rz * t]
        pos.push(...v(a, y0), ...v(b, y0), ...v(b, y1), ...v(a, y0), ...v(b, y1), ...v(a, y1)) }
      const G = new gm.geometry.constructor(); G.setAttribute('position', new P.constructor(new Float32Array(pos), 3))
      const M = new bm.material.constructor({ fog: false, toneMapped: false, depthTest: false, depthWrite: false, side: 2 }); M.color.setRGB(170 / 255, 189 / 255, 208 / 255, 'srgb')
      G.computeBoundingSphere()
      const mesh = new bm.constructor(G, M); mesh.renderOrder = 9999; mesh.frustumCulled = false; mesh.name = 'm193-canary'; sc.add(mesh)
    }, s)
    // tp AFTER the canary: a paused game renders on demand, and the pose change is what asks for the next frame
    await p.evaluate((q: typeof s) => { const A = (window as any).__ather, yaw = -q.c * Math.PI / 180; A.tp(q.x, q.z, yaw); A.look(yaw, q.p) }, s)
    await sleep(CONNECT ? 2500 : 6000)
    const fr = await readFrame(p)
    const rows = ringLineRows(fr.rgba, fr.w, fr.h)
    const tag = canary ? 'canary' : `p${k}`
    await sharp(fr.rgba, { raw: { width: fr.w, height: fr.h, channels: 4 } }).removeAlpha().jpeg({ quality: 88 }).toFile(join(OUT, `${tag}.jpg`))
    if (rows.length) {   // a 4x crop of the line band for the eye
      const y0 = Math.max(0, rows[0].y - 20), x0 = Math.max(0, rows[0].x0 - 20), cw = Math.min(fr.w - x0, Math.max(200, rows[0].x1 - rows[0].x0 + 40))
      await sharp(fr.rgba, { raw: { width: fr.w, height: fr.h, channels: 4 } }).removeAlpha().extract({ left: x0, top: y0, width: Math.min(cw, 480), height: 50 }).resize({ width: Math.min(cw, 480) * 4, kernel: 'nearest' }).png().toFile(join(OUT, `${tag}-zoom.png`))
    }
    const npx = rows.reduce((a, r) => a + r.n, 0)
    console.log(`${canary ? 'CANARY' : 'POSE'} ${tag} (${s.x},${s.z}) c${s.c} p${s.p}: line rows ${rows.length} px ${npx} ${JSON.stringify(rows.slice(0, 6))}`)
    results.push({ tag, pose: s, rows })
    if (canary) canarySeen = rows.length > 0; else lines += rows.length
    // s6: on a hit, re-read the same pose with one layer hidden at a time: the layer whose hiding clears the rows drew them
    if (!canary && rows.length && BISECT) for (const kind of ['mist', 'ring', 'clear', 'ground']) {
      const hid = await p.evaluate((kind: string) => {
        const w = window as any, sc = w.__probe.scenes.reduce((a: any, b: any) => { let n = 0; b.traverse(() => n++); return !a || n > a.n ? { s: b, n } : a }, null).s
        w.__m193hid = []; sc.traverse((o: any) => { if (!o.isMesh || !o.visible) return
          const m = o.material, k = o.isInstancedMesh && o.geometry?.type === 'BoxGeometry' && m?.transparent && m.depthWrite === false ? 'mist'
            : m?.type === 'ShaderMaterial' && m.side === 1 && o.geometry?.type === 'CylinderGeometry' ? 'ring'
            : o.userData?.gladeGround || o.userData?.groundUnderlay ? 'ground' : m?.transparent ? 'clear' : ''
          if (k === kind) { o.visible = false; w.__m193hid.push(o) } })
        return w.__m193hid.length }, kind)
      await p.evaluate((q: typeof s) => { const A = (window as any).__ather, yaw = -q.c * Math.PI / 180 + 1e-4; A.tp(q.x, q.z, yaw); A.look(yaw, q.p) }, s)
      await sleep(CONNECT ? 2500 : 6000)
      const f2 = await readFrame(p), r2 = ringLineRows(f2.rgba, f2.w, f2.h)
      await sharp(f2.rgba, { raw: { width: f2.w, height: f2.h, channels: 4 } }).removeAlpha().jpeg({ quality: 88 }).toFile(join(OUT, `${tag}-no-${kind}.jpg`))
      console.log(`BISECT ${tag} hide ${kind} (${hid} meshes): line rows ${r2.length} px ${r2.reduce((a, r) => a + r.n, 0)}`)
      results.push({ tag: `${tag}-no-${kind}`, pose: s, hid, rows: r2 })
      await p.evaluate(() => { const w = window as any; for (const o of w.__m193hid ?? []) o.visible = true; w.__m193hid = [] })
    }
  }
  // s6 --lead: at pose 0, which meshes (mist instances counted one by one) project into the dash band (Alex's row = ~35-60 m out,
  // canvas rows LEAD_Y +-20, x 700-1400)? Then the same frame with the ground hidden: what would stand in that row behind the ground.
  let lead: unknown = null
  if (process.argv.includes('--lead')) {
    const q = POSES[0], LY = Number(arg('leady') ?? 450)
    await p.evaluate(() => { const w = window as any, sc = w.__probe.scenes.reduce((a: any, b: any) => { let n = 0; b.traverse(() => n++); return !a || n > a.n ? { s: b, n } : a }, null).s
      w.__m193sc = sc; sc.onBeforeRender = (_r: unknown, _s: unknown, cam: any) => { w.__m193cam = cam } })
    await p.evaluate((q: typeof s) => { const A = (window as any).__ather, yaw = -q.c * Math.PI / 180; A.tp(q.x, q.z, yaw + 1e-4); A.look(yaw, q.p) }, q)
    await sleep(1500)
    await p.evaluate((q: typeof s) => { const A = (window as any).__ather, yaw = -q.c * Math.PI / 180; A.tp(q.x, q.z, yaw); A.look(yaw, q.p) }, q)
    await sleep(CONNECT ? 2500 : 6000)
    lead = await p.evaluate((LY: number) => {
      const w = window as any, sc = w.__m193sc, cam = w.__m193cam, W = innerWidth, H = innerHeight
      if (!cam) return { error: 'no camera' }
      const V = cam.position.constructor, M4 = cam.matrixWorld.constructor
      const corners = (b: any) => { const o: any[] = []; for (const x of [b.min.x, b.max.x]) for (const y of [b.min.y, b.max.y]) for (const z of [b.min.z, b.max.z]) o.push(new V(x, y, z)); return o }
      const hits: Record<string, { n: number; dmin: number; color: string; transparent: boolean; mat: string; geo: string; topY: number }> = {}
      const m4 = new M4()
      const test = (o: any, bmin: any, bmax: any, key: string) => {
        let x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9, front = false, d = Infinity
        for (const c of corners({ min: bmin, max: bmax })) { d = Math.min(d, c.distanceTo(cam.position)); const v = c.clone().project(cam); if (v.z < 1 && v.z > -1) front = true
          const sx = (v.x + 1) / 2 * W, sy = (1 - v.y) / 2 * H; x0 = Math.min(x0, sx); x1 = Math.max(x1, sx); y0 = Math.min(y0, sy); y1 = Math.max(y1, sy) }
        if (!front || d < 25 || x1 < 700 || x0 > 1400 || y1 < LY - 20 || y0 > LY + 20) return
        const m = o.material, h = hits[key] ??= { n: 0, dmin: d, color: m?.color?.getHexString?.() ?? '', transparent: !!m?.transparent, mat: m?.type, geo: o.geometry?.type, topY: bmax.y }
        h.n++; h.dmin = Math.min(h.dmin, d); h.topY = Math.max(h.topY, bmax.y)
      }
      sc.updateMatrixWorld(true)
      sc.traverse((o: any) => { if (!o.isMesh || !o.visible) return; let vis = true; for (let a = o.parent; a; a = a.parent) if (!a.visible) vis = false; if (!vis) return
        const g = o.geometry; if (!g.boundingBox) g.computeBoundingBox()
        const kind = o.userData?.gladeGround || o.userData?.groundUnderlay ? 'GROUND' : o.isInstancedMesh && g.type === 'BoxGeometry' && o.material?.transparent && o.material.depthWrite === false ? 'MIST' : o.material?.type === 'ShaderMaterial' && o.material.side === 1 ? 'RING/SKY' : 'prop'
        const key = `${kind}:${o.name || g.type}:${o.material?.type}`
        if (o.isInstancedMesh) { for (let i = 0; i < o.count; i++) { o.getMatrixAt(i, m4); const b = g.boundingBox.clone().applyMatrix4(m4.premultiply(o.matrixWorld)); test(o, b.min, b.max, key) } }
        else { const b = g.boundingBox.clone().applyMatrix4(o.matrixWorld); test(o, b.min, b.max, key) } })
      return { cam: [cam.position.x, cam.position.y, cam.position.z].map((v: number) => +v.toFixed(2)), fov: cam.fov, hits }
    }, LY)
    console.log(`LEAD band y${LY}+-20 x700-1400 (>25 m): ${JSON.stringify(lead)}`)
    // the same pose, ground hidden: what stands behind the ground in that row
    const nG = await p.evaluate(() => { const w = window as any; w.__m193hid = []; w.__m193sc.traverse((o: any) => { if (o.isMesh && o.visible && (o.userData?.gladeGround || o.userData?.groundUnderlay)) { o.visible = false; w.__m193hid.push(o) } }); return w.__m193hid.length })
    await p.evaluate((q: typeof s) => { const A = (window as any).__ather, yaw = -q.c * Math.PI / 180 + 1e-4; A.tp(q.x, q.z, yaw); A.look(yaw, q.p) }, q)
    await sleep(CONNECT ? 2500 : 6000)
    const f3 = await readFrame(p)
    await sharp(f3.rgba, { raw: { width: f3.w, height: f3.h, channels: 4 } }).removeAlpha().jpeg({ quality: 90 }).toFile(join(OUT, 'lead-no-ground.jpg'))
    await p.evaluate(() => { const w = window as any; for (const o of w.__m193hid ?? []) o.visible = true; w.__m193hid = [] })
    console.log(`LEAD no-ground frame saved (${nG} ground meshes hidden): lead-no-ground.jpg`)
    // lift every mist box by L metres (a stand-in for a squares' height / ownership difference): does the band turn into dashes?
    await p.evaluate(() => { (window as any).__m193sc.traverse((o: any) => { if (o.name === 'm193-canary') o.visible = false }) })   // the canary would read as a line here
    let nudge = 0
    for (const L of (arg('mistlift') ?? '').split(',').filter(Boolean).map(Number)) {
      nudge++
      const info = await p.evaluate((L: number) => { const w = window as any, m4 = new (w.__m193cam.matrixWorld.constructor)(), out: number[][] = []
        w.__m193sc.traverse((o: any) => { if (!(o.isInstancedMesh && o.geometry?.type === 'BoxGeometry' && o.material?.transparent && o.material.depthWrite === false)) return
          for (let i = 0; i < o.count; i++) { o.getMatrixAt(i, m4); m4.elements[13] += L; o.setMatrixAt(i, m4); if (out.length < 400) out.push([m4.elements[12], m4.elements[14], m4.elements[13]]) } o.instanceMatrix.needsUpdate = true })
        return out }, L)
      await p.evaluate((q: { x: number; z: number; c: number; p: number; k: number }) => { const A = (window as any).__ather, yaw = -q.c * Math.PI / 180 + 0.001 * q.k; A.tp(q.x, q.z, yaw); A.look(yaw, q.p) }, { ...q, k: nudge + 1 })
      await sleep(CONNECT ? 2500 : 6000)
      const f4 = await readFrame(p), r4 = ringLineRows(f4.rgba, f4.w, f4.h)
      await sharp(f4.rgba, { raw: { width: f4.w, height: f4.h, channels: 4 } }).removeAlpha().jpeg({ quality: 90 }).toFile(join(OUT, `lead-mist-up${L}.jpg`))
      // the mist boxes in front of the camera, 100-250 m out, within 25 deg of the view: where they stand (x, z, top)
      const cx = q.x, cz = q.z, fx = Math.sin(q.c * Math.PI / 180), fz = -Math.cos(q.c * Math.PI / 180)
      const ahead = info.filter(([x, z]) => { const dx = x - cx, dz = z - cz, d = Math.hypot(dx, dz); return d > 60 && d < 260 && (dx * fx + dz * fz) / d > Math.cos(25 * Math.PI / 180) })
      console.log(`LEAD mist +${L} m: line rows ${r4.length} px ${r4.reduce((a, r) => a + r.n, 0)} ${JSON.stringify(r4.slice(0, 4))} · mist ahead ${ahead.length}: ${JSON.stringify(ahead.slice(0, 8).map(v => v.map(n => +n.toFixed(1))))}`)
      await p.evaluate((L: number) => { const w = window as any, m4 = new (w.__m193cam.matrixWorld.constructor)()
        w.__m193sc.traverse((o: any) => { if (!(o.isInstancedMesh && o.geometry?.type === 'BoxGeometry' && o.material?.transparent && o.material.depthWrite === false)) return
          for (let i = 0; i < o.count; i++) { o.getMatrixAt(i, m4); m4.elements[13] -= L; o.setMatrixAt(i, m4) } o.instanceMatrix.needsUpdate = true }) }, L)
    }
  }
  writeFileSync(join(OUT, 'summary.json'), JSON.stringify({ env, q: Q, hour: HOUR, hide: HIDE, pair: PAIR, results, lead, errs }, null, 1))
  if (errs.length) console.log(`PAGE ERRORS ${errs.length}: ${errs.slice(0, 3).join(' | ')}`)
  console.log(`CANARY ${canarySeen ? 'SEEN' : 'MISSED'}`)
  console.log(`RESULT ${lines ? 'LINE ROWS ' + lines : 'NO LINE'} · ${POSES.length} poses · ${env.renderer}`)
  rc = !canarySeen ? 1 : lines ? 2 : 0
} catch (e) { console.log(`ERROR ${String(e).slice(0, 300)} · page errors ${errs.slice(0, 3).join(' | ')}`) }
finally {
  if (CONNECT) await br.disconnect(); else await br.close()
  if (PAIR) { reset(); wipe() }
}
process.exit(rc)
