// ── BETA M445 s2 (world-M445shadercost 12-08): WHERE the comic ground's frame cost lives, one page, one pose ───────────────────
// m286s5-comic-check reads comic 34.1 vs off 28.3 ms at Brightstead's painted plaza (EliteDesk 1280). The paint window fixed the
// upload, not the frame, so the cost is in the shader. This check stands at the plaza (bare url = comic default), pinned, the camera
// re-aimed before every sample, and reads rAF frame time for each STATE, alternated round-robin (3 rounds, medians):
//   off      __groundComic.on(false)           the old tile ground (the reference)
//   comic    comic on, the live paint layer      (today's default)
//   nopaint  comic on, uGPOn 0                   (the comic mix alone, no paint read)
//   + any variant the page offers in __groundComic.variants (a same-page A/B of a cheaper paint read, M445 s2)
// Pose: the idle camera (shared/idle-mode.ts, M91) drifts the view after 25 s with no input, so the page gets a synthetic
// mousemove (movement 1 px, ignored by the unlocked walker) every 2 s: the camera holds still for the shots.
// LOOK (when the page offers variant 'old', M445 s2): shots A1 (shipped read) / B (old read) / A2 (shipped), same pose, ~1 s apart.
// ASSERTS: the triple is still (same pose), and B differs from the A shots no more than A1 from A2 (+0.5% of the ground band):
// the cheaper read draws the same ground. Frame times are READ; 0 page / shader errors asserted. Wilds = EliteDesk only (tools/edesk-check.sh).
//   npx tsx scripts/m445-shader-split.mts [--url https://ather.games] [--rounds 3] [--ms 3500] [--gl d3d12|swiftshader]
import puppeteer from 'puppeteer-core'
import sharp from 'sharp'
import { mkdirSync } from 'fs'
import { dismissStartCard } from './lib/start-card.mts'
import { wildsAt } from './lib/wilds-tp.mts'
const flag = (n: string, d: string) => { const i = process.argv.indexOf(n); return i > 0 ? process.argv[i + 1] : d }
const url = flag('--url', 'https://ather.games').replace(/\/$/, ''), gl = flag('--gl', 'd3d12'), ROUNDS = +flag('--rounds', '3'), MS = +flag('--ms', '3500')
const sleep = (ms: number) => new Promise(r => setTimeout(r, ms))
const out = flag('--out', 'docs/looks/m445-shadercost-2026-12-08'); mkdirSync(out, { recursive: true })
const fails: string[] = []; const ok = (c: boolean, m: string) => { console.log(c ? '  ok  ' : '  FAIL', m); if (!c) fails.push(m) }
/** share of the ground band (lower 55% of the frame) whose pixels moved by > 40 in any channel (m445-paintwin-seam's measure) */
async function diff(a: string, b: string) {
  const rd = async (f: string) => { const im = sharp(f); const { width, height } = await im.metadata(); const top = Math.round(height! * 0.45); return { d: await im.extract({ left: 0, top, width: width!, height: height! - top }).removeAlpha().raw().toBuffer(), n: width! * (height! - top) } }
  const A = await rd(a), B = await rd(b); let moved = 0
  for (let i = 0; i < A.n; i++) { const o = i * 3; if (Math.max(Math.abs(A.d[o] - B.d[o]), Math.abs(A.d[o + 1] - B.d[o + 1]), Math.abs(A.d[o + 2] - B.d[o + 2])) > 40) moved++ }
  return moved / A.n
}
const errs: string[] = [], shaderErrs: string[] = []
const TUT = { v: 1, live: false, greg: { welcome: true, moglins: true, spirits: true, wilds: true }, heard: ['otto', 'tess', 'bonn', 'fennel'], gifts: ['grimoire', 'spike', 'pruner', 'seeds', 'bait', 'rinquest'], b2: 'accepted', baitDay: null, m70: 'none', m70m: 'none' }
const PLAZA = { x: -510, z: 125 }, YAW = 0.6, PITCH = -0.28
const glArgs = gl === 'd3d12' ? ['--use-gl=angle', '--use-angle=gl-egl', '--ignore-gpu-blocklist', '--enable-gpu-rasterization'] : ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader']
const glEnv = gl === 'd3d12' ? { ...process.env, GALLIUM_DRIVER: 'd3d12', LD_LIBRARY_PATH: ['/usr/lib/wsl/lib', process.env.LD_LIBRARY_PATH].filter(Boolean).join(':') } : process.env
const br = await puppeteer.launch({ env: glEnv as Record<string, string>, protocolTimeout: 600000, executablePath: process.env.CHROME ?? '/usr/bin/chromium-browser', args: ['--no-sandbox', '--disable-dev-shm-usage', '--mute-audio', ...glArgs] })
let rc = 0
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
  await wildsAt(p, PLAZA.x, PLAZA.z, { yaw: YAW, pin: true, log: true, settle: 20000 })
  await p.evaluate(() => { setInterval(() => window.dispatchEvent(new MouseEvent('mousemove', { movementX: 1 } as MouseEventInit)), 2000) })   // hold the idle camera off
  const g0 = await p.evaluate(() => (window as any).__groundPaint ?? null) as any
  console.log('  READING paint at the plaza:', JSON.stringify({ on: g0?.on, cells: g0?.cells, texBytes: g0?.texBytes, rect: g0?.rect }))
  const variants: string[] = await p.evaluate(() => (window as any).__groundComic?.variants ?? [])
  // a state = (comic on?, paint on?, variant)
  const set = (s: string) => p.evaluate((s: string) => {
    const g = (window as any).__groundComic
    g.on(s !== 'off'); g.gpOn?.(s !== 'nopaint'); if (g.variant) g.variant(s.startsWith('v:') ? s.slice(2) : '')
  }, s)
  const canNoPaint = await p.evaluate(() => typeof (window as any).__groundComic?.gpOn === 'function')
  const STATES = ['off', 'comic', ...(canNoPaint ? ['nopaint'] : []), ...variants.map(v => 'v:' + v)]
  const frames = (ms: number) => p.evaluate((ms: number) => new Promise<number>(res => { let n = 0; const t0 = performance.now(); const f = () => { n++; if (performance.now() - t0 < ms) requestAnimationFrame(f); else res((performance.now() - t0) / n) }; requestAnimationFrame(f) }), ms)
  const R: Record<string, number[]> = Object.fromEntries(STATES.map(s => [s, []]))
  for (let r = 0; r < ROUNDS; r++) for (const s of STATES) {
    await set(s); await p.evaluate((y: number, pt: number) => (window as any).__ather.look?.(y, pt), YAW, PITCH); await sleep(900)
    R[s].push(await frames(MS))
  }
  // no-paint without a gpOn hook (prod before s2): drop the layer last (paint(null) cannot be undone on this page)
  if (!canNoPaint) {
    await p.evaluate(() => (window as any).__groundComic.paint(null)); R.nopaint = []; R['off(after)'] = []
    for (let r = 0; r < ROUNDS; r++) for (const s of ['off(after)', 'nopaint']) {
      await p.evaluate((v: boolean) => (window as any).__groundComic.on(v), s === 'nopaint'); await p.evaluate((y: number, pt: number) => (window as any).__ather.look?.(y, pt), YAW, PITCH); await sleep(900)
      R[s].push(await frames(MS))
    }
  }
  const med = (a: number[]) => { const b = a.slice().sort((x, y) => x - y); return b[Math.floor(b.length / 2)] }
  for (const [s, a] of Object.entries(R)) console.log(`  READING ${s.padEnd(12)} median ${med(a).toFixed(1)} ms  (${a.map(x => x.toFixed(1)).join(' ')})`)
  const st = await p.evaluate(() => { const s = (window as any).__ather.state(); return { yaw: s.yaw, x: s.px ?? s.x, z: s.pz ?? s.z } })
  console.log('  READING pose at the end:', JSON.stringify(st))
  if (variants.includes('old') && canNoPaint) {
    const pose = () => p.evaluate(() => { const s = (window as any).__ather.state(); return JSON.stringify({ yaw: +s.yaw.toFixed(3), x: +(s.px ?? s.x).toFixed(2), z: +(s.pz ?? s.z).toFixed(2) }) }) as Promise<string>
    const shot = async (f: string) => { const a = await pose(); await p.screenshot({ path: `${out}/${f}.png` }); const z = await pose(); return Math.abs(JSON.parse(a).yaw - JSON.parse(z).yaw) < 0.01 ? a : 'moving' }
    let still = false
    for (let t = 0; t < 4 && !still; t++) {
      await set('comic'); await p.evaluate((y: number, pt: number) => (window as any).__ather.look?.(y, pt), YAW, PITCH); await sleep(2500)
      const a1 = await shot('a1-shipped-read'); await set('v:old'); await sleep(900)
      const b = await shot('b-old-read'); await set('comic'); await sleep(900)
      const a2 = await shot('a2-shipped-read')
      console.log(`  READING try ${t + 1}: pose A1 ${a1} B ${b} A2 ${a2}`)
      // a pose matches within 0.01 rad / 5 cm: the pinned camera's yaw wobbles ~0.003 rad between reads (1208-003352: 0.593..0.598),
      // far below a pixel of ground at the plaza; a real turn (the idle camera) is tenths of a radian
      const P = [a1, b, a2].map(x => x === 'moving' ? null : JSON.parse(x)), near = (u: any, v: any) => !!u && !!v && Math.abs(u.yaw - v.yaw) < 0.01 && Math.hypot(u.x - v.x, u.z - v.z) < 0.05
      still = near(P[0], P[1]) && near(P[1], P[2])
    }
    ok(still, 'a still triple (same pose for A1, B, A2: the idle camera held off)')
    if (still) {
      const aa = await diff(`${out}/a1-shipped-read.png`, `${out}/a2-shipped-read.png`), ab = await diff(`${out}/a1-shipped-read.png`, `${out}/b-old-read.png`), ba = await diff(`${out}/b-old-read.png`, `${out}/a2-shipped-read.png`)
      console.log(`  READING ground band px moved: A1-A2 ${(aa * 100).toFixed(2)}%, A1-B ${(ab * 100).toFixed(2)}%, B-A2 ${(ba * 100).toFixed(2)}%`)
      ok(Math.min(ab, ba) <= aa + 0.005, `same pose, old read vs shipped read: ${(Math.min(ab, ba) * 100).toFixed(2)}% of ground px moved <= ${(aa * 100).toFixed(2)}% (A1-A2) + 0.5%: the same ground`)
    }
    const med2 = (a: number[]) => { const b = a.slice().sort((x, y) => x - y); return b[Math.floor(b.length / 2)] }
    ok(med2(R.comic) <= med2(R.off) + 3, `same page: comic (shipped read) ${med2(R.comic).toFixed(1)} ms <= off ${med2(R.off).toFixed(1)} + 3 ms (old read ${med2(R['v:old']).toFixed(1)} ms)`)
  }
} catch (e) { console.log('  FAIL crashed', String(e).slice(0, 300)); rc = 1 }
console.log(`  ${errs.length + shaderErrs.length === 0 ? 'ok  ' : 'FAIL'} 0 page / shader errors (${errs.length} / ${shaderErrs.length}) ${[...errs, ...shaderErrs].slice(0, 2).join(' | ')}`)
if (errs.length + shaderErrs.length || fails.length) rc = 1
await br.close()
console.log(`m445-shader-split: ${rc ? 'FAIL' : 'DONE'}`)
process.exit(rc)
