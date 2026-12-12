// BETA M314 s2: a PROD capture of Voltowrak's idle_bolts playing in the owner gallery (/shimmer/dev?mode=spirits&spirit=127), the game's own
// spirit-model + rig body. Waits for the body's idle to swap to the variant (every 3rd idle loop), screenshots the stage through it, and
// checks the swap really happened (state().idle) + the bolt bone struck out + 0 page errors.
//   OWNER_KEY=... npx tsx scripts/m314-idle-capture.mts [--url https://ather.games] [--out docs/looks/idle-props-2026-11-30/prod] [--row 127]
//   M314 s3 (Arcet's trail, side-on + from behind): --row 73 --clip idle_copies --bone b_e0_root --secs 6 --freeze 2.0 --trail [--yaw 1.5708 | --yaw 3.1416]
//   roll-out #2 (Luminthar): --row 71 --clip idle_forks --bone b_fork0 --secs 5.5 (the prop bone's biggest world scale axis / her root's)
import puppeteer from 'puppeteer-core'
import { mkdirSync } from 'fs'
const flag = (n: string, d: string) => { const i = process.argv.indexOf(n); return i > 0 ? process.argv[i + 1] : d }
const url = flag('--url', 'https://ather.games'), out = flag('--out', 'docs/looks/idle-props-2026-11-30/prod'), row = flag('--row', '127'), CLIP = flag('--clip', 'idle_bolts'), BONE = flag('--bone', 'b_bolt0'), SECS = Number(flag('--secs', '8.5')), KEY = process.env.OWNER_KEY
if (!KEY) { console.error('no OWNER_KEY'); process.exit(2) }
mkdirSync(out, { recursive: true })
const sleep = (ms: number) => new Promise(r => setTimeout(r, ms)); let fails = 0
const ok = (c: boolean, m: string) => { console.log(`${c ? 'PASS' : 'FAIL'} ${m}`); if (!c) fails++ }
const br = await puppeteer.launch({ protocolTimeout: 900000, executablePath: process.env.CHROME ?? '/usr/bin/chromium-browser', args: ['--no-sandbox', '--disable-dev-shm-usage', '--mute-audio', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] })
try {
  const errs: string[] = [], p = await (await br.createBrowserContext()).newPage(); await p.setViewport({ width: 1280, height: 800 })
  p.on('pageerror', e => errs.push(String(e).slice(0, 300))); p.on('console', m => { if (m.type() === 'error') errs.push('console: ' + m.text().slice(0, 300)) })
  await p.evaluateOnNewDocument('window.__name = (f) => f')
  await p.goto(`${url}/owner?key=${encodeURIComponent(KEY)}`, { waitUntil: 'domcontentloaded', timeout: 60000 }).catch(() => {})
  await sleep(1500); errs.length = 0
  await p.evaluateOnNewDocument(() => { const f = window.fetch.bind(window); window.fetch = (u, i) => ((i?.method ?? 'GET').toUpperCase() !== 'GET') ? Promise.resolve(new Response('{}', { status: 200 })) : f(u, i); navigator.sendBeacon = () => true })
  await p.goto(`${url}/shimmer/dev?mode=spirits&spirit=${row}`, { waitUntil: 'load', timeout: 240000 })
  await p.waitForSelector('[data-spirit-gallery]', { timeout: 120000 })
  const st = () => p.evaluate((BONE: string) => { const r = (window as any).__spiritModel?.rigs?.get('gallery')?.body; if (!r) return null
    const b = r.bones.find((x: any) => x.name === BONE); const s = b ? b.getWorldScale(new (b.scale.constructor)()) : null
    return { idle: r.state().idle as string, bolt: s ? Math.max(s.x, s.y) / (r.root.getWorldScale(new (b.scale.constructor)()).y || 1) : -1, title: document.querySelector('[data-gallery-title]')?.textContent ?? '' } }, BONE)
  let s = await st(); const t0 = Date.now()
  while (Date.now() - t0 < 60000 && !s) { await sleep(500); s = await st() }
  await p.click('[data-gallery-clip="idle"]').catch(() => {})
  const YAW = Number(flag('--yaw', '0'))   // M314 s2 12-12: turn her (her rig root) on the stage, e.g. --yaw 3.1416 = seen from BEHIND
  if (YAW) await p.evaluate((y: number) => { const r = (window as any).__spiritModel?.rigs?.get('gallery')?.body; if (r) r.root.rotation.y += y }, YAW)
  ok(!!s && s.idle === 'idle', `${s?.title}: rig body up, plays the plain idle first (${s?.idle})`)
  while (Date.now() - t0 < 150000 && (s = await st()) && s.idle !== CLIP) await sleep(250)
  ok(s?.idle === CLIP, `the idle swapped to ${CLIP} after ${((Date.now() - t0) / 1000).toFixed(0)} s`)
  const shotFrozen = async () => { const bx = await p.evaluate(() => { const cs = [...document.querySelectorAll('[data-spirit-gallery] canvas')] as HTMLCanvasElement[]; const c = cs.sort((a, b) => b.clientWidth * b.clientHeight - a.clientWidth * a.clientHeight)[0]
    if (!c) return null; c.scrollIntoView({ block: 'center' }); const r = c.getBoundingClientRect(); return { x: r.x, y: Math.max(0, r.y), width: Math.min(r.width, 1280 - r.x), height: Math.min(r.height, 800 - Math.max(0, r.y)) } })
    await p.screenshot({ path: `${out}/frozen.jpg`, type: 'jpeg', quality: 88, ...(bx ? { clip: bx } : {}) }) }
  // M314 s3 12-12 (Arcet's trail): --freeze <clip t> holds her at that moment (the trail's PEAK: both copies strung out) for a 'frozen' shot, and
  // --trail asserts the canon shape there: every copy BEHIND her along her heading (negative on her forward axis, in order) and HER size (5%)
  const FZ = Number(flag('--freeze', '-1')), TRAIL = process.argv.includes('--trail')
  if (FZ >= 0) {
    await sleep(1500)   // past the cross-fade into the variant (a part-weighted copy track mixes toward its 1e-3 rest scale)
    const fr = await p.evaluate(async (CLIP: string, FZ: number) => { const r = (window as any).__spiritModel?.rigs?.get('gallery')?.body; const a = (r?.mixer as any)?._actions?.find((x: any) => x.getClip().name === CLIP); if (!a) return null
      r.mixer.timeScale = 0; a.time = FZ; r.mixer.update(0); await new Promise(res => requestAnimationFrame(() => requestAnimationFrame(res))); await new Promise(res => setTimeout(res, 500))
      r.root.updateMatrixWorld(true); const V = r.root.position.constructor, inv = r.root.matrixWorld.clone().invert(), rs = r.root.getWorldScale(new V()).x || 1
      const by = (n: string) => r.bones.find((b: any) => b.name === n), her = by('b_hips').getWorldPosition(new V()).applyMatrix4(inv), out: { k: number; dz: number; dx: number; sc: number }[] = []
      for (let k = 0; by(`b_e${k}_root`); k++) { const c = by(`b_e${k}_hips`).getWorldPosition(new V()).applyMatrix4(inv); out.push({ k, dz: +(c.z - her.z).toFixed(3), dx: +(c.x - her.x).toFixed(3), sc: +(by(`b_e${k}_root`).getWorldScale(new V()).x / rs).toFixed(4) }) }
      return { t: +a.time.toFixed(2), out } }, CLIP, FZ)
    console.log('frozen at clip t', fr?.t, JSON.stringify(fr?.out))
    // where her LAMP is in the frozen shot (canvas px), for the contact sheet's marker: her solid lamp, projected through the stage camera
    const lampBox = await p.evaluate(async () => { const w = window as any, r = w.__spiritModel?.rigs?.get('gallery')?.body, m = r?.meshes?.lamp; if (!m) return null
      let cam: any = null; m.onBeforeRender = (_r: unknown, _s: unknown, c: any) => { if (c.isPerspectiveCamera) cam = c }
      await new Promise(res => requestAnimationFrame(() => requestAnimationFrame(res))); m.onBeforeRender = () => {}; if (!cam) return null
      const cv = ([...document.querySelectorAll('[data-spirit-gallery] canvas')] as HTMLCanvasElement[]).sort((a, b) => b.clientWidth * b.clientHeight - a.clientWidth * a.clientHeight)[0]
      const V = r.root.position.constructor, v = new V(), n = m.geometry.getAttribute('position').count, W = cv.clientWidth, H = cv.clientHeight; let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9
      const ix = m.geometry.getIndex()?.array ?? Array.from({ length: n }, (_, i) => i), seen = new Set<number>()   // her lamp shares the aura's vertices: only its own index
      for (const i of ix as ArrayLike<number> & Iterable<number>) { if (seen.has(i)) continue; seen.add(i); r.at('lamp', i, v); v.project(cam); const x = (v.x + 1) / 2 * W, y = (1 - v.y) / 2 * H; x0 = Math.min(x0, x); y0 = Math.min(y0, y); x1 = Math.max(x1, x); y1 = Math.max(y1, y) }
      return { x0: Math.round(x0), y0: Math.round(y0), x1: Math.round(x1), y1: Math.round(y1), W, H } })
    console.log('lamp box (canvas px)', JSON.stringify(lampBox))
    if (process.argv.includes('--lamp-id')) { // a debug twin of the frozen shot: her lamp's material tinted magenta (then restored), so a look can point at it
      const was = await p.evaluate(() => { const m = (window as any).__spiritModel?.rigs?.get('gallery')?.body?.meshes?.lamp?.material; if (!m) return null; const w = { c: m.color.getHex(), e: m.emissive.getHex() }; m.color.set('#ff00ff'); m.emissive.set('#ff00ff'); return w })
      await sleep(400); await p.screenshot({ path: `${out}/lamp-id.jpg`, type: 'jpeg', quality: 88 })
      await p.evaluate((w: any) => { const m = (window as any).__spiritModel?.rigs?.get('gallery')?.body?.meshes?.lamp?.material; if (m && w) { m.color.setHex(w.c); m.emissive.setHex(w.e) } }, was)
    }
    await shotFrozen()
    if (TRAIL) {
      const cs = fr?.out ?? []
      ok(cs.length >= 2 && cs.every(c => c.dz < -0.3 && Math.abs(c.dx) < 0.05) && cs.every((c, i) => i === 0 || c.dz < cs[i - 1].dz - 0.3), `TRAIL: every copy BEHIND her along her heading, in order (copy centre vs hers on her forward axis: ${cs.map(c => c.dz).join(', ')} glb; off her line ${cs.map(c => c.dx).join(', ')})`)
      ok(cs.length >= 2 && cs.every(c => Math.abs(c.sc - 1) < 0.05), `TRAIL: every copy HER size within 5% (scale vs hers ${cs.map(c => c.sc).join(', ')})`)
    }
    await p.evaluate(() => { const r = (window as any).__spiritModel?.rigs?.get('gallery')?.body; if (r) r.mixer.timeScale = 1 })
  }
  // the stage = the biggest canvas in the gallery, scrolled into view (the first canvas found was a small one: the 1st capture was cut off)
  const box = await p.evaluate(() => { const cs = [...document.querySelectorAll('[data-spirit-gallery] canvas')] as HTMLCanvasElement[]; const c = cs.sort((a, b) => b.clientWidth * b.clientHeight - a.clientWidth * a.clientHeight)[0]
    if (!c) return null; c.scrollIntoView({ block: 'center' }); const r = c.getBoundingClientRect(); return { x: r.x, y: Math.max(0, r.y), width: Math.min(r.width, 1280 - r.x), height: Math.min(r.height, 800 - Math.max(0, r.y)) } })
  console.log('stage', JSON.stringify(box))
  // an in-page recorder (rAF): the biggest prop-bone scale while the variant plays, every bone named BONE's prefix (screenshots are ~1 s apart)
  await p.evaluate((BONE: string) => { const w = window as any; w.__propMax = 0; const pre = BONE.replace(/\d+$/, ''); const tick = () => { const r = w.__spiritModel?.rigs?.get('gallery')?.body
    if (r) { const v = new (r.root.position.constructor)(), rs = r.root.getWorldScale(new (r.root.position.constructor)()).y || 1
      for (const b of r.bones) if (b.name.startsWith(pre)) { b.getWorldScale(v); w.__propMax = Math.max(w.__propMax, Math.max(v.x, v.y) / rs) } }
    w.__propRaf = requestAnimationFrame(tick) }; tick() }, BONE)
  let maxBolt = 0, n = 0; const t1 = Date.now()
  const shot = async (name: string) => p.screenshot({ path: `${out}/${name}.jpg`, type: 'jpeg', quality: 80, optimizeForSpeed: true, ...(box ? { clip: { x: box.x, y: box.y, width: box.width, height: box.height } } : {}) })
  const clipT = () => p.evaluate((CLIP: string) => { const r = (window as any).__spiritModel?.rigs?.get('gallery')?.body; const a = (r?.mixer as any)?._actions?.find((x: any) => x.getClip().name === CLIP); return a ? +a.time.toFixed(2) : -1 }, CLIP)
  while (Date.now() - t1 < SECS * 1000) { const q = await st(); maxBolt = Math.max(maxBolt, q?.bolt ?? 0); await shot(`f-${n++}`) }
  maxBolt = Math.max(maxBolt, await p.evaluate(() => (window as any).__propMax as number))
  // --phases N: N more plays of the variant, one shot each at a later point in it (slow software GL: one pass gives ~5 frames)
  const PH = Number(flag('--phases', '0')), times: number[] = []
  for (let i = 0; i < PH; i++) {
    for (const t2 = Date.now(); Date.now() - t2 < 30000 && (await st())?.idle === CLIP;) await sleep(100)
    for (const t2 = Date.now(); Date.now() - t2 < 30000 && (await st())?.idle !== CLIP;) await sleep(80)
    await sleep(i * SECS * 1000 / PH); times.push(await clipT()); await shot(`p-${i}`)
  }
  if (PH) console.log('phase shots at clip t', JSON.stringify(times))
  ok(maxBolt > 0.5, `the prop struck out while it played (${BONE} scale ${maxBolt.toFixed(2)}, ${n} frames)`)
  for (let k = 0; k < 40 && (s = await st()) && s.idle !== 'idle'; k++) await sleep(250)
  ok(s?.idle === 'idle', 'and back to the plain idle after it')
  ok(errs.length === 0, `0 page errors (${errs.slice(0, 3).join(' | ')})`)
} finally { await br.close() }
console.log(fails ? `FAILED ${fails}` : 'ALL PASS'); process.exit(fails ? 1 : 0)
