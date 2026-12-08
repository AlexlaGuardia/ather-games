// ── BETA M445 paint window (world-M445paintwin 12-07): a walk across a WINDOW RE-CENTRE shows no seam ─────────────────────────
// The comic ground holds only a packed window of the paint layer round the camera (ground-paint.ts gpPaintWindow), re-packed once
// the camera walks GPW_STEP_M (40 m) from its centre. This check stands at Brightstead's painted plaza (bare url = comic default),
// reads the window (__groundPaint.rect / recentres), then:
//   C  shot, window on the camera                 control: C2, same pose 2.5 s later (the scene's own motion)
//   D  same pose, the window re-centred 38 m off on both axes (__groundComic.winAt: as far off as a walk ever leaves it)
//   E/F a walk from P to Q past the step: the window re-centres (the shot pair is for the eye)
// and ASSERTS: the GPU paint texture is the window (<= 48 KB, not the 12 MB layer), C vs D differ no more than C vs C2 (+0.5% of
// the ground band: the re-centre changed no pixel a keeper sees), the camera did not pull a 38 m-off window back, the walk re-centred.
// Before the window shipped there is no __groundPaint.recentres: FAIL. Wilds = EliteDesk only (tools/edesk-check.sh).
//   npx tsx scripts/m445-paintwin-seam.mts [--url https://ather.games] [--out docs/looks/m445-paintwin-2026-12-07] [--gl d3d12|swiftshader]
import puppeteer from 'puppeteer-core'
import sharp from 'sharp'
import { mkdirSync } from 'fs'
import { dismissStartCard } from './lib/start-card.mts'
import { wildsAt } from './lib/wilds-tp.mts'
const flag = (n: string, d: string) => { const i = process.argv.indexOf(n); return i > 0 ? process.argv[i + 1] : d }
const url = flag('--url', 'https://ather.games').replace(/\/$/, ''), out = flag('--out', 'docs/looks/m445-paintwin-2026-12-07'), gl = flag('--gl', 'd3d12')
mkdirSync(out, { recursive: true })
const sleep = (ms: number) => new Promise(r => setTimeout(r, ms))
const fails: string[] = []; const errs: string[] = []; const shaderErrs: string[] = []
const ok = (c: boolean, m: string) => { console.log(c ? '  ok  ' : '  FAIL', m); if (!c) fails.push(m) }
const TUT = { v: 1, live: false, greg: { welcome: true, moglins: true, spirits: true, wilds: true }, heard: ['otto', 'tess', 'bonn', 'fennel'], gifts: ['grimoire', 'spike', 'pruner', 'seeds', 'bait', 'rinquest'], b2: 'accepted', baitDay: null, m70: 'none', m70m: 'none' }
const PLAZA = { x: -510, z: 125 }, YAW = 0, PITCH = -0.22
const glArgs = gl === 'd3d12' ? ['--use-gl=angle', '--use-angle=gl-egl', '--ignore-gpu-blocklist', '--enable-gpu-rasterization'] : ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader']
const glEnv = gl === 'd3d12' ? { ...process.env, GALLIUM_DRIVER: 'd3d12', LD_LIBRARY_PATH: ['/usr/lib/wsl/lib', process.env.LD_LIBRARY_PATH].filter(Boolean).join(':') } : process.env
const br = await puppeteer.launch({ env: glEnv as Record<string, string>, protocolTimeout: 600000, executablePath: process.env.CHROME ?? '/usr/bin/chromium-browser', args: ['--no-sandbox', '--disable-dev-shm-usage', '--mute-audio', ...glArgs] })

/** share of the ground band (lower 55% of the frame) whose pixels moved by > 40 in any channel */
async function diff(a: string, b: string) {
  const rd = async (f: string) => { const im = sharp(f); const { width, height } = await im.metadata(); const top = Math.round(height! * 0.45); return { d: await im.extract({ left: 0, top, width: width!, height: height! - top }).removeAlpha().raw().toBuffer(), n: width! * (height! - top) } }
  const A = await rd(a), B = await rd(b); let moved = 0
  for (let i = 0; i < A.n; i++) { const o = i * 3; if (Math.max(Math.abs(A.d[o] - B.d[o]), Math.abs(A.d[o + 1] - B.d[o + 1]), Math.abs(A.d[o + 2] - B.d[o + 2])) > 40) moved++ }
  return moved / A.n
}
try {
  const p = await (await br.createBrowserContext()).newPage()
  p.on('pageerror', e => errs.push(String(e).slice(0, 200)))
  p.on('console', m => { if (m.type() === 'error' && /shader|WebGLProgram|program not valid|THREE\.WebGL/i.test(m.text())) shaderErrs.push(m.text().slice(0, 240)) })
  await p.setViewport({ width: 1280, height: 800 })
  await p.evaluateOnNewDocument('window.__name = (f) => f')
  await p.evaluateOnNewDocument((tut: unknown) => { localStorage.setItem('ather:shimmer:birthRune', 'star'); localStorage.setItem('open.tutorial.v1', JSON.stringify(tut)) }, TUT)
  await p.goto(`${url}/shimmer/open/ather?spine=0&hour=11&home=1`, { waitUntil: 'load', timeout: 240000 })
  await p.waitForFunction(() => !!(window as any).__ather?.state, { timeout: 240000 }); await sleep(3000)
  await dismissStartCard(p, 30000).catch(() => false)
  const gp = () => p.evaluate(() => (window as any).__groundPaint ?? null) as Promise<any>
  const at = async (x: number, z: number, settle: number) => { await wildsAt(p, x, z, { yaw: YAW, pin: true, log: false, settle }); await p.evaluate((y: number, pt: number) => (window as any).__ather.look?.(y, pt), YAW, PITCH); await sleep(3000) }
  await at(PLAZA.x, PLAZA.z, 20000)
  // hold the idle camera off (shared/idle-mode.ts, M91: it drifts the view after 25 s with no input) the way m445-shader-split does:
  // a synthetic 1 px mousemove every 2 s (ignored by the unlocked walker). Without it every triple read 'moving' (1208-125103/-125526).
  await p.evaluate(() => { setInterval(() => window.dispatchEvent(new MouseEvent('mousemove', { movementX: 1 } as MouseEventInit)), 2000) })
  const g0 = await gp()
  console.log('  READING window at the plaza:', JSON.stringify(g0))
  ok(g0?.on === 1 && g0?.cells > 0, `bare url plaza: the comic ground draws the paint (${g0?.cells} cells)`)
  ok(typeof g0?.recentres === 'number' && Array.isArray(g0?.win), `the paint is a WINDOW (__groundPaint.win ${JSON.stringify(g0?.win)}, recentres ${g0?.recentres})`)
  ok(g0?.texBytes > 0 && g0?.texBytes <= 48 * 1024, `GPU paint texture ${g0?.texBytes} B <= 48 KB (the full layer: ${g0?.full ? Math.round(g0.full[2] * g0.full[3] / 4 * 4 / 1048576 * 10) / 10 + ' MB' : '?'})`)
  if (Array.isArray(g0?.rect)) {
    // 1) SAME POSE, two windows: the window re-centred (winAt) as far off the camera as a walk ever leaves it (+38 m on both axes)
    // A1 (window on the camera) -> winAt +38 m -> B1 -> winAt back on the camera -> A2, shots ~1 s apart, NO re-look between them.
    // The game turns the keeper now and then (runs 1207-2359 / 235927: yaw drifted 0 -> -0.2 over a few s, a stray about), so a triple
    // counts only when all three poses match (camera xz + yaw); up to 6 tries. A seam/pop = B1 differs from BOTH A shots more than
    // they differ from each other.
    const pose = () => p.evaluate(() => { const s = (window as any).__ather.state(), c = (window as any).__groundPaint?.fade; return JSON.stringify({ yaw: +s.yaw.toFixed(3), x: +(c?.[0] ?? 0).toFixed(2), z: +(c?.[1] ?? 0).toFixed(2) }) }) as Promise<string>
    // a pose matches within 0.01 rad / 5 cm (m445-shader-split's rule): the pinned camera's yaw wobbles ~0.003 rad between reads,
    // far below a pixel of ground at the plaza; a real turn (idle camera, a stray about) is tenths of a radian
    const near = (u: any, v: any) => !!u && !!v && Math.abs(u.yaw - v.yaw) < 0.01 && Math.hypot(u.x - v.x, u.z - v.z) < 0.05
    const shot = async (f: string) => { const ps = await pose(); await p.screenshot({ path: `${out}/${f}.png` }); return near(JSON.parse(ps), JSON.parse(await pose())) ? ps : 'moving' }
    const n0 = (await gp()).recentres
    let done = false, g1: any = null
    for (let t = 0; t < 6 && !done; t++) {
      await p.evaluate((y: number, pt: number) => (window as any).__ather.look?.(y, pt), YAW, PITCH); await sleep(2500)
      const cam = (await gp()).fade as number[]
      const pa = await shot('c-window-on-camera')
      await p.evaluate((x: number, z: number) => (window as any).__groundComic.winAt(x, z), cam[0] + 38, cam[1] + 38); await sleep(900)
      g1 = await gp()
      const pb = await shot('d-window-off-38m')
      await p.evaluate((x: number, z: number) => (window as any).__groundComic.winAt(x, z), cam[0], cam[1]); await sleep(900)
      const pa2 = await shot('c2-window-back-on-camera')
      console.log(`  READING try ${t + 1}: pose A1 ${pa} B1 ${pb} A2 ${pa2}; window B1 ${JSON.stringify(g1.rect)} (on camera ${JSON.stringify(g0.rect)})`)
      const P3 = [pa, pb, pa2].map(x => x === 'moving' ? null : JSON.parse(x))
      if (near(P3[0], P3[1]) && near(P3[1], P3[2])) done = true
    }
    ok(done, 'a still triple (same pose for A1, B1, A2)')
    ok(!!g1 && g1.rect[0] !== g0.rect[0] && g1.rect[1] !== g0.rect[1] && g1.recentres > n0, `the window really moved off the camera for B1 (${JSON.stringify(g0.rect)} -> ${JSON.stringify(g1?.rect)})`)
    if (done) {
      const aa = await diff(`${out}/c-window-on-camera.png`, `${out}/c2-window-back-on-camera.png`), ab = await diff(`${out}/c-window-on-camera.png`, `${out}/d-window-off-38m.png`), ba = await diff(`${out}/d-window-off-38m.png`, `${out}/c2-window-back-on-camera.png`)
      console.log(`  READING ground band px moved: A1-A2 (same window) ${(aa * 100).toFixed(2)}%, A1-B1 ${(ab * 100).toFixed(2)}%, B1-A2 ${(ba * 100).toFixed(2)}%`)
      ok(Math.min(ab, ba) <= aa + 0.005, `same pose, window 38 m off: ${(Math.min(ab, ba) * 100).toFixed(2)}% of ground px moved <= ${(aa * 100).toFixed(2)}% (A1-A2) + 0.5%: no seam, no pop`)
    }
    // 2) THE WALK: from P (inside the window's step) to Q (past it): the window re-centres once; the shot pair is for the eye
    const g2 = await gp(), cx = g2.rect[0] + g2.rect[2] / 2
    const P = { x: cx + 20, z: PLAZA.z }, Q = { x: cx + 62, z: PLAZA.z }
    await at(P.x, P.z, 8000)
    const nP = (await gp()).recentres
    await p.screenshot({ path: `${out}/e-walk-before-recentre.png` })
    await at(Q.x, Q.z, 8000)
    const g3 = await gp()
    await p.screenshot({ path: `${out}/f-walk-after-recentre.png` })
    console.log(`  READING walk: recentres at P ${nP}, at Q ${g3.recentres}; rect ${JSON.stringify(g2.rect)} -> ${JSON.stringify(g3.rect)}`)
    ok(g3.recentres > nP && g3.rect[0] > g2.rect[0], `walking ${Math.round(Q.x - P.x)} m east re-centred the window east (${nP} -> ${g3.recentres})`)
  }
} catch (e) { ok(false, `crashed ${String(e).slice(0, 300)}`) }
ok(errs.length === 0 && shaderErrs.length === 0, `0 page / shader errors (${errs.length} / ${shaderErrs.length}) ${[...errs, ...shaderErrs].slice(0, 2).join(' | ')}`)
await br.close()
console.log(`m445-paintwin-seam: ${fails.length ? 'FAIL ' + fails.length : 'ALL PASS'}`)
process.exit(fails.length ? 1 : 0)
