// ── BETA M445 s2: comic ground SHADER SMOKE on the keeper's plot (box-safe: no Wilds) ─────────────────────────────────────────
// The comic ground's program must compile with the s2 paint read (gpPickW + the same-here mask + gpPickRef for the A/B). A GLSL
// error ships a ground that draws NOTHING, and no unit test compiles GLSL, so this loads the plot (Green paint on) and asserts:
// 0 shader / page errors, __groundComic has gpOn + variant('old'), the paint window carries its mask (texBytes = 40 KB), and the
// shipped read vs the old read on the same pose move no more ground px than a still pair (+0.5%).
//   npx tsx scripts/m445-shader-smoke.mts [--url http://localhost:PORT] [--gl swiftshader|d3d12]
import puppeteer from 'puppeteer-core'
import sharp from 'sharp'
import { mkdirSync } from 'fs'
import { dismissStartCard } from './lib/start-card.mts'
const flag = (n: string, d: string) => { const i = process.argv.indexOf(n); return i > 0 ? process.argv[i + 1] : d }
const url = flag('--url', 'https://ather.games').replace(/\/$/, ''), gl = flag('--gl', 'swiftshader'), out = flag('--out', '/tmp/m445-shader-smoke')
mkdirSync(out, { recursive: true })
const sleep = (ms: number) => new Promise(r => setTimeout(r, ms))
const fails: string[] = [], errs: string[] = [], shaderErrs: string[] = []
const ok = (c: boolean, m: string) => { console.log(c ? '  ok  ' : '  FAIL', m); if (!c) fails.push(m) }
const TUT = { v: 1, live: false, greg: { welcome: true, moglins: true, spirits: true, wilds: true }, heard: ['otto', 'tess', 'bonn', 'fennel'], gifts: ['grimoire', 'spike', 'pruner', 'seeds', 'bait', 'rinquest'], b2: 'accepted', baitDay: null, m70: 'none', m70m: 'none' }
const glArgs = gl === 'd3d12' ? ['--use-gl=angle', '--use-angle=gl-egl', '--ignore-gpu-blocklist', '--enable-gpu-rasterization'] : ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader']
const br = await puppeteer.launch({ protocolTimeout: 600000, executablePath: process.env.CHROME ?? '/usr/bin/chromium-browser', args: ['--no-sandbox', '--disable-dev-shm-usage', '--mute-audio', ...glArgs] })
async function diff(a: string, b: string) {
  const rd = async (f: string) => { const im = sharp(f); const { width, height } = await im.metadata(); const top = Math.round(height! * 0.45); return { d: await im.extract({ left: 0, top, width: width!, height: height! - top }).removeAlpha().raw().toBuffer(), n: width! * (height! - top) } }
  const A = await rd(a), B = await rd(b); let moved = 0
  for (let i = 0; i < A.n; i++) { const o = i * 3; if (Math.max(Math.abs(A.d[o] - B.d[o]), Math.abs(A.d[o + 1] - B.d[o + 1]), Math.abs(A.d[o + 2] - B.d[o + 2])) > 40) moved++ }
  return moved / A.n
}
try {
  const p = await (await br.createBrowserContext()).newPage()
  p.on('pageerror', e => errs.push(String(e).slice(0, 200)))
  p.on('console', m => { if (/shader|WebGLProgram|program not valid|THREE\.WebGL/i.test(m.text()) && m.type() === 'error') shaderErrs.push(m.text().slice(0, 600)) })
  await p.setViewport({ width: 1280, height: 800 })
  await p.evaluateOnNewDocument('window.__name = (f) => f')
  await p.evaluateOnNewDocument((tut: unknown) => { localStorage.setItem('ather:shimmer:birthRune', 'star'); localStorage.setItem('open.tutorial.v1', JSON.stringify(tut)) }, TUT)
  await p.goto(`${url}/shimmer/open/ather?spine=0&hour=11&home=1`, { waitUntil: 'load', timeout: 400000 })
  await p.waitForFunction(() => !!(window as any).__ather?.state, { timeout: 400000 }); await sleep(3000)
  await dismissStartCard(p, 30000).catch(() => false)
  await sleep(8000)
  await p.evaluate(() => { setInterval(() => window.dispatchEvent(new MouseEvent('mousemove', { movementX: 1 } as MouseEventInit)), 2000) })
  const gc = await p.evaluate(() => { const g = (window as any).__groundComic; return g ? { gpOn: typeof g.gpOn, variant: typeof g.variant, variants: g.variants } : null })
  // the plot's own paint may be empty for a fresh keeper: hand the ground a test layer round the keeper (a terrain disc + a street
  // across it, 2 m cells, keys 'i_j' as gpKey), so the paint read really runs, rims and interiors both
  await p.evaluate(() => { const s = (window as any).__ather.state(), x = s.px ?? s.x, z = s.pz ?? s.z, L: Record<string, number> = {}
    const ci = Math.floor(x / 2), cj = Math.floor(z / 2)
    for (let j = -14; j <= 14; j++) for (let i = -14; i <= 14; i++) { if (i * i + j * j > 196) continue; L[`${ci + i}_${cj + j}`] = Math.abs(j - 3) <= 2 ? 0x13 : 3 }
    ;(window as any).__groundComic.paint(L) })
  await sleep(2000)
  const gp = await p.evaluate(() => (window as any).__groundPaint ?? null) as any
  console.log('  READING', JSON.stringify(gc), JSON.stringify({ on: gp?.on, cells: gp?.cells, texBytes: gp?.texBytes }))
  ok(!!gc && gc.gpOn === 'function' && gc.variant === 'function' && gc.variants?.includes('old'), '__groundComic offers gpOn + variant(old)')
  ok(gp?.on === 1 && gp?.texBytes === 40960, `the plot's paint window carries its mask (texBytes ${gp?.texBytes} = 32 KB + 8 KB)`)
  const y = await p.evaluate(() => (window as any).__ather.state().yaw) as number
  await p.evaluate((y: number) => (window as any).__ather.look?.(y + Math.PI, -0.5), y); await sleep(3000)
  const set = (v: string) => p.evaluate((v: string) => (window as any).__groundComic.variant(v), v)
  await p.evaluate(() => (window as any).__groundComic.gpOn(false)); await sleep(1500); await p.screenshot({ path: `${out}/n-nopaint.png` })
  await p.evaluate(() => (window as any).__groundComic.gpOn(true)); await sleep(1500)
  await p.screenshot({ path: `${out}/a1.png` }); await set('old'); await sleep(1500)
  await p.screenshot({ path: `${out}/b-old.png` }); await set(''); await sleep(1500)
  await p.screenshot({ path: `${out}/a2.png` })
  const aa = await diff(`${out}/a1.png`, `${out}/a2.png`), ab = await diff(`${out}/a1.png`, `${out}/b-old.png`)
  const pn = await diff(`${out}/a1.png`, `${out}/n-nopaint.png`)
  ok(pn > 0.05, `the paint read draws: paint vs gpOn(false) moved ${(pn * 100).toFixed(1)}% of ground px`)
  ok(ab <= aa + 0.005, `plot: old read vs shipped read ${(ab * 100).toFixed(2)}% ground px moved <= still pair ${(aa * 100).toFixed(2)}% + 0.5%`)
} catch (e) { ok(false, `crashed ${String(e).slice(0, 300)}`) }
ok(errs.length === 0 && shaderErrs.length === 0, `0 page / shader errors (${errs.length} / ${shaderErrs.length}) ${[...errs, ...shaderErrs].slice(0, 2).join(' | ')}`)
await br.close()
console.log(`m445-shader-smoke: ${fails.length ? 'FAIL ' + fails.length : 'ALL PASS'}`)
process.exit(fails.length ? 1 : 0)
