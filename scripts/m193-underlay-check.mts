// BETA M193 BACKSTOP (12-06): the garden ground is backed by an underlay (ather/ground-underlay.tsx) so a GPU pinhole along a
// seam shows grass, never the fogged sky; ?seamdebug=1 paints the clear colour, the sky dome and the underlay magenta.
// Renders Alex's lone garden with ?seamdebug=1 on the box (garden only, never the Wilds) and asserts:
//   A. the clear colour is magenta (not sky) and the sky dome's uSeam is on
//   B. EVERY walkable top triangle of every drawn ground mesh (userData.gladeGround) has an underlay triangle straight under it
//      (same x/z, UNDERLAY_DROP lower), read in world space from the live scene
//   C. with the ground meshes hidden, the frame below the horizon from garden eye height is underlay (magenta), i.e. it draws
//   E. (s3) game look: the frame with the ground hidden (underlay only) matches the frame with it on (the underlay wears the ground's
//      own material, so a seam shows the grass texel under it, not s2's flat green dash)
//   D. 0 page errors; prints the draw-call delta (one frame with the underlays vs without) and any magenta pixels with the ground on
// Shots (plain + seamdebug) from Alex's photo angle: garden eye height, looking across the plot, to SHOTS_DIR.
//   npx tsx scripts/m193-underlay-check.mts [url=https://ather.games]
import puppeteer from 'puppeteer-core'
import { mkdirSync, writeFileSync } from 'node:fs'
import { dismissStartCard } from './lib/start-card.mts'
const url = process.argv.slice(2).find(a => !a.startsWith('--')) ?? 'https://ather.games'
const DIR = process.env.SHOTS_DIR ?? 'docs/looks/m193-2026-12-06'; mkdirSync(DIR, { recursive: true })
const TAG = process.env.TAG ?? 'run'
const DROP = 0.12
const sleep = (ms: number) => new Promise(r => setTimeout(r, ms))
const TUT = { v: 1, live: false, greg: { welcome: true, moglins: true, spirits: true, wilds: true }, heard: ['otto', 'tess', 'bonn', 'fennel'], gifts: ['grimoire', 'spike', 'pruner', 'seeds', 'bait', 'rinquest'], b2: 'accepted', baitDay: null, m70: 'none', m70node: null, m70side: 'none', folded: true }
// Alex's photo: standing in his garden, eye height, looking across the plot at his props (threshold -> centre; centre -> north)
const EYES: [string, number, number, number, number][] = [['threshold-to-centre', -128, 128, -0.785, -0.04], ['centre-north', 0, 0, 0, -0.04], ['west-edge-east', -120, 0, -1.571, -0.035]]
const br = await puppeteer.launch({ protocolTimeout: 600000, executablePath: process.env.CHROME ?? '/usr/bin/chromium-browser', args: ['--no-sandbox', '--disable-dev-shm-usage', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] })
const results: { name: string; ok: boolean; note: string }[] = []
const check = (name: string, ok: boolean, note: string) => { results.push({ name, ok, note }); console.log(`${ok ? 'PASS' : 'FAIL'} ${name}: ${note}`) }
const errs: string[] = []
async function open(debug: boolean) {
  const p = await br.newPage()
  p.on('pageerror', e => errs.push(String(e).slice(0, 160)))
  await p.setViewport({ width: 1280, height: 800 })
  await p.evaluateOnNewDocument('window.__name = (f) => f')
  await p.evaluateOnNewDocument((tut: unknown) => {
    const w = window as any, hub = new EventTarget(), seen: any = { scenes: [], renderers: [] }
    hub.addEventListener('observe', (e: Event) => { const d = (e as CustomEvent).detail; if (d?.isScene) seen.scenes.push(d); if (d?.render && d?.domElement) seen.renderers.push(d) })
    w.__THREE_DEVTOOLS__ = hub; w.__probe = seen
    localStorage.setItem('ather:epoch', '2'); localStorage.setItem('ather:shimmer:birthRune', 'star'); localStorage.setItem('open.tutorial.v1', JSON.stringify(tut))
    const owned: string[] = []; for (let i = 0; i < 15; i++) for (let j = 0; j < 15; j++) owned.push(`${i},${j}`)
    localStorage.setItem('ather.garden.v1', JSON.stringify({ owned, grey: 0, pages: 9, layout: 3 }))
  }, TUT)
  await p.goto(`${url}/shimmer/open/ather?spine=0&hour=14&ground=layers${debug ? '&seamdebug=1' : ''}`, { waitUntil: 'load', timeout: 300000 })
  await p.waitForFunction(() => !!(window as any).__ather?.state && !!(window as any).__green, { timeout: 300000, polling: 1000 })
  await sleep(4000)
  try { await dismissStartCard(p) } catch (e) { console.log('start card stays (headless pointer lock):', String(e).slice(0, 80)) }
  return p
}
async function shoot(p: any, kind: string) {
  for (const [name, x, z, yaw, pitch] of EYES) {
    await p.evaluate((x: number, z: number, yaw: number, pitch: number) => { const A = (window as any).__ather, g = A.ground(x, z); A.pin(false); A.tp(x, z, yaw, g); A.pin(true); A.look(yaw, pitch) }, x, z, yaw, pitch)
    await sleep(2500)
    const f = `${DIR}/${TAG}-${kind}-${name}.png`; await p.screenshot({ path: f }); console.log('shot', f)
  }
}
const plain = await open(false)
await shoot(plain, 'plain')
// E (M193 s3, Alex 12-06 eve: 'still there, GREEN now'): what shows through a seam must look like the grass round it. Same eye,
// game look (no seamdebug): the frame with the ground on vs the frame with the ground meshes HIDDEN (only the underlay left),
// compared pixel by pixel below the horizon. s2's flat-toned underlay = a different colour under every seam (the green dashes);
// s3's underlay wears the ground's own material, so the two frames match.
const e = await plain.evaluate(async (eye: number[]) => {
  const pr = (window as any).__probe, R = pr.renderers[pr.renderers.length - 1]; let s: any = null, best = -1
  for (const sc of pr.scenes) { let n = 0; sc.traverse(() => n++); if (n > best) { best = n; s = sc } }
  const ground: any[] = [], under: any[] = []
  s.traverse((o: any) => { if (o.isMesh && o.visible && o.userData?.gladeGround) ground.push(o); if (o.isMesh && o.visible && o.userData?.groundUnderlay) under.push(o) })
  const A = (window as any).__ather, [x, z, yaw, pitch] = eye, g = A.ground(x, z); A.pin(false); A.tp(x, z, yaw, g); A.pin(true); A.look(yaw, pitch)
  let cam: any = null; const orig = R.render; R.render = function (sc: any, c: any) { cam = c; return orig.call(this, sc, c) }
  for (let i = 0; i < 60 && !cam; i++) await new Promise(f => setTimeout(f, 50)); R.render = orig
  await new Promise(f => setTimeout(f, 1500))
  const c = cam.clone(); c.position.set(x, g + 1.6, z); c.rotation.set(pitch, yaw, 0, 'YXZ'); c.updateMatrixWorld(true)
  const gl = R.getContext(), w = gl.drawingBufferWidth, h = gl.drawingBufferHeight, grab = () => { const b = new Uint8Array(w * h * 4); R.render(s, c); gl.readPixels(0, 0, w, h, gl.RGBA, gl.UNSIGNED_BYTE, b); return b }
  // compared in 16 px blocks (the block's mean colour): the tile texture is high-frequency and the underlay sits 12 cm lower, so
  // single pixels sample neighbouring texels; what the eye reads along a seam is the colour of the patch, i.e. the block mean
  const B = 16, cmp = (x0: Uint8Array, x1: Uint8Array) => { let n = 0, sum = 0, far = 0
    for (let by = 0; by + B <= Math.floor(h * 0.4); by += B) for (let bx = 0; bx + B <= w; bx += B) { const m0 = [0, 0, 0], m1 = [0, 0, 0]
      for (let yy = by; yy < by + B; yy++) for (let xx = bx; xx < bx + B; xx++) { const i = (yy * w + xx) * 4; for (let k = 0; k < 3; k++) { m0[k] += x0[i + k]; m1[k] += x1[i + k] } }
      const d = (Math.abs(m0[0] - m1[0]) + Math.abs(m0[1] - m1[1]) + Math.abs(m0[2] - m1[2])) / 3 / (B * B); n++; sum += d; if (d > 12) far++ }
    return { mean: sum / Math.max(1, n), far: far / Math.max(1, n) } }
  const on = grab(); for (const o of ground) o.visible = false; const bare = grab()
  // same session, same eye: s2's underlay (one flat grass tone, Lambert) put back for one frame, as the before
  const T = under[0]?.material
  let flat: any = null; s.traverse((o: any) => { if (!flat && o.isMesh && o.material?.type === 'MeshLambertMaterial') flat = new o.material.constructor({ color: 0x9cc46a, side: 2 }) })
  if (flat) { flat.color.multiplyScalar(0.92); for (const u of under) u.material = flat }
  const s2 = flat ? grab() : null
  for (const u of under) u.material = T; for (const o of ground) o.visible = true
  const now = cmp(on, bare), was = s2 ? cmp(on, s2) : null
  return { ...now, was, sameMat: under.length > 0 && under.every(u => ground.some(gm => gm.material === u.material)), under: under.length }
}, EYES[0].slice(1) as number[])
check('E seam shows grass', e.under > 0 && e.sameMat && e.mean < 4 && e.far < 0.02, `underlay wears the ground's material: ${e.sameMat} · ground on vs ground hidden (underlay only), lower frame in 16 px blocks: mean |diff| ${e.mean.toFixed(2)}/255, ${(100 * e.far).toFixed(1)}% of blocks off by > 12${e.was ? ` · s2 flat underlay, same eye: mean ${e.was.mean.toFixed(2)}, ${(100 * e.was.far).toFixed(1)}% of blocks off` : ''}`)
await plain.close()
const p = await open(true)
const r = await p.evaluate(async (DROP: number, eye: number[]) => {
  const pr = (window as any).__probe, R = pr.renderers[pr.renderers.length - 1]; let s: any = null, best = -1
  for (const sc of pr.scenes) { let n = 0; sc.traverse(() => n++); if (n > best) { best = n; s = sc } }
  s.updateMatrixWorld(true)
  const bg = s.background?.isColor ? s.background.getHex() : null
  let dome: number | null = null; s.traverse((o: any) => { if (o.material?.uniforms?.uSeam) dome = o.material.uniforms.uSeam.value })
  const W = (o: any, k: number) => { const pos = o.geometry.attributes.position, idx = o.geometry.index, i = idx ? idx.getX(k) : k, e = o.matrixWorld.elements, x = pos.getX(i), y = pos.getY(i), z = pos.getZ(i)
    return [e[0] * x + e[4] * y + e[8] * z + e[12], e[1] * x + e[5] * y + e[9] * z + e[13], e[2] * x + e[6] * y + e[10] * z + e[14]] }
  const tops = (o: any) => { const out: number[][] = [], idx = o.geometry.index, n = idx ? idx.count : o.geometry.attributes.position.count
    for (let k = 0; k + 2 < n; k += 3) { const a = W(o, k), b = W(o, k + 1), c = W(o, k + 2)
      const ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2], vx = c[0] - a[0], vy = c[1] - a[1], vz = c[2] - a[2]
      const nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx, L = Math.hypot(nx, ny, nz) || 1
      if (Math.abs(ny) / L < 0.3) continue
      out.push([(a[0] + b[0] + c[0]) / 3, (a[1] + b[1] + c[1]) / 3, (a[2] + b[2] + c[2]) / 3]) }
    return out }
  const ground: any[] = [], under: any[] = []
  s.traverse((o: any) => { if (o.isMesh && o.visible && o.userData?.gladeGround) ground.push(o); if (o.isMesh && o.visible && o.userData?.groundUnderlay) under.push(o) })
  const U = new Map<string, number>(); for (const o of under) for (const c of tops(o)) U.set(`${Math.round(c[0] * 100)},${Math.round(c[2] * 100)}`, c[1])
  let topN = 0, miss = 0; const missAt: number[][] = []
  for (const o of ground) for (const c of tops(o)) { topN++; const y = U.get(`${Math.round(c[0] * 100)},${Math.round(c[2] * 100)}`)
    if (y === undefined || Math.abs(c[1] - DROP - y) > 2e-3) { miss++; if (missAt.length < 5) missAt.push(c.map(v => +v.toFixed(2))) } }
  // one frame from garden eye height off the renderer: draws with/without underlays, and the frame with the ground hidden
  const A = (window as any).__ather, [x, z, yaw, pitch] = eye, g = A.ground(x, z); A.pin(false); A.tp(x, z, yaw, g); A.pin(true); A.look(yaw, pitch)
  let cam: any = null; const orig = R.render; R.render = function (sc: any, c: any) { cam = c; return orig.call(this, sc, c) }
  for (let i = 0; i < 60 && !cam; i++) await new Promise(f => setTimeout(f, 50)); R.render = orig
  await new Promise(f => setTimeout(f, 1500))
  const c = cam.clone(); c.position.set(x, g + 1.6, z); c.rotation.set(pitch, yaw, 0, 'YXZ'); c.updateMatrixWorld(true)
  const gl = R.getContext(), w = gl.drawingBufferWidth, h = gl.drawingBufferHeight, px = new Uint8Array(w * h * 4)
  const magenta = () => { R.render(s, c); gl.readPixels(0, 0, w, h, gl.RGBA, gl.UNSIGNED_BYTE, px); let m = 0, below = 0
    for (let yy = 0; yy < Math.floor(h * 0.45); yy++) for (let xx = 0; xx < w; xx += 2) { const i = (yy * w + xx) * 4; below++; if (px[i] > 200 && px[i + 1] < 60 && px[i + 2] > 200) m++ }
    return { m, below, calls: R.info.render.calls } }
  const on = magenta()
  for (const o of under) o.visible = false; const off = magenta(); for (const o of under) o.visible = true
  for (const o of ground) o.visible = false; const bare = magenta(); for (const o of ground) o.visible = true
  return { bg, dome, groundMeshes: ground.length, underMeshes: under.length, topN, miss, missAt, on, off, bare }
}, DROP, EYES[0].slice(1) as number[])
console.log(JSON.stringify(r))
check('A clear colour', r.bg === 0xff00ff && r.dome === 1, `background ${r.bg === null ? 'none' : '#' + r.bg.toString(16).padStart(6, '0')} (want ff00ff, never sky) · dome uSeam ${r.dome}`)
check('B underlay under every top tri', r.underMeshes > 0 && r.topN > 0 && r.miss === 0, `${r.groundMeshes} ground meshes, ${r.topN} top tris, ${r.underMeshes} underlay meshes, ${r.miss} without an underlay ${r.missAt.length ? JSON.stringify(r.missAt) : ''}`)
check('C underlay draws', r.bare.below > 0 && r.bare.m / r.bare.below > 0.5, `ground hidden: ${(100 * r.bare.m / Math.max(1, r.bare.below)).toFixed(1)}% of the lower frame is underlay (magenta)`)
await shoot(p, 'seamdebug')
check('D page errors', errs.length === 0, `${errs.length} ${errs.slice(0, 3).join(' | ')}`)
console.log(`draw calls (one frame, garden eye): with underlay ${r.on.calls} · without ${r.off.calls} · delta ${r.on.calls - r.off.calls}`)
console.log(`magenta pixels with the ground on (seams seen through, swiftshader): ${r.on.m} of ${r.on.below} sampled`)
writeFileSync(`${DIR}/${TAG}-result.json`, JSON.stringify({ ...r, results }, null, 1))
await br.close()
const fail = results.filter(x => !x.ok).length
console.log(fail ? `${fail} FAIL` : 'ALL PASS')
process.exit(fail ? 1 : 0)
