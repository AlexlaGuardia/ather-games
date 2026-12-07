// ── BETA M286 s5: the GROUND PROGRAM DIGEST, garden only (safe for the box browser: never the Wilds) ──────────────────────────
// Loads the keeper's plot, hooks gl.shaderSource, and prints a sha256 of every compiled FRAGMENT source that carries the ground
// shader (uUseTiles), plus a 1280x800 garden shot. Run it on the bare url BEFORE and AFTER a deploy: equal digests = the default
// ground program is byte-identical (the flag-off path did not move). With --q '&ground2=comic' it is also a quick local preview.
// M445 (12-07): the comic ground is the DEFAULT, so the check is re-pinned: the bare url must compile the COMIC program (uComic +
// the packed paint-window read gpwQ, __groundComic mode 0); --q '&ground2=0' (or off / tiles) must compile the old tile program
// (no uComic, no __groundComic). Either wrong program = FAIL (rc 1). --expect <sha> still pins one exact digest on top.
//   npx tsx scripts/m286s5-ground-digest.mts [--url https://ather.games] [--q '&ground2=0'] [--out dir] [--gl swiftshader|d3d12] [--expect <sha>]
import puppeteer from 'puppeteer-core'
import { createHash } from 'crypto'
import { mkdirSync, writeFileSync } from 'fs'
import { dismissStartCard } from './lib/start-card.mts'
const flag = (n: string, d: string) => { const i = process.argv.indexOf(n); return i > 0 ? process.argv[i + 1] : d }
const url = flag('--url', 'https://ather.games').replace(/\/$/, ''), q = flag('--q', ''), out = flag('--out', '/tmp/m286s5-digest'), gl = flag('--gl', 'swiftshader'), expect = flag('--expect', '')
mkdirSync(out, { recursive: true })
const sleep = (ms: number) => new Promise(r => setTimeout(r, ms))
const TUT = { v: 1, live: false, greg: { welcome: true, moglins: true, spirits: true, wilds: true }, heard: ['otto', 'tess', 'bonn', 'fennel'], gifts: ['grimoire', 'spike', 'pruner', 'seeds', 'bait', 'rinquest'], b2: 'accepted', baitDay: null, m70: 'none', m70m: 'none' }
const glArgs = gl === 'd3d12' ? ['--use-gl=angle', '--use-angle=gl-egl', '--ignore-gpu-blocklist', '--enable-gpu-rasterization'] : ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader']
const glEnv = gl === 'd3d12' ? { ...process.env, GALLIUM_DRIVER: 'd3d12', LD_LIBRARY_PATH: ['/usr/lib/wsl/lib', process.env.LD_LIBRARY_PATH].filter(Boolean).join(':') } : process.env
const br = await puppeteer.launch({ env: glEnv as Record<string, string>, protocolTimeout: 300000, executablePath: process.env.CHROME ?? '/usr/bin/chromium-browser', args: ['--no-sandbox', '--disable-dev-shm-usage', '--mute-audio', ...glArgs] })
const errs: string[] = [], shaderErrs: string[] = []
let rc = 0
try {
  const p = await br.newPage()
  p.on('pageerror', e => errs.push(String(e).slice(0, 200)))
  p.on('console', m => { if (m.type() === 'error' && /shader|WebGLProgram|program not valid|THREE\.WebGL/i.test(m.text())) shaderErrs.push(m.text().slice(0, 600)) })
  await p.setViewport({ width: 1280, height: 800 })
  await p.evaluateOnNewDocument('window.__name = (f) => f')
  await p.evaluateOnNewDocument(() => {
    const w = window as any; w.__groundSrc = []
    for (const C of [w.WebGL2RenderingContext].filter(Boolean)) {
      const o = C.prototype.shaderSource
      C.prototype.shaderSource = function (sh: unknown, src: string) { if (/uUseTiles/.test(src) && /gl_FragColor|pc_fragColor|out highp vec4/.test(src)) w.__groundSrc.push(src); return o.call(this, sh, src) }
    }
  })
  await p.evaluateOnNewDocument((tut: unknown) => { localStorage.setItem('ather:shimmer:birthRune', 'star'); localStorage.setItem('open.tutorial.v1', JSON.stringify(tut)) }, TUT)
  await p.goto(`${url}/shimmer/open/ather?spine=0&hour=11&home=1${q}`, { waitUntil: 'load', timeout: 240000 })
  await p.waitForFunction(() => !!(window as any).__ather?.state, { timeout: 240000 }); await sleep(3000)
  await dismissStartCard(p, 30000).catch(() => false)
  if ((await p.evaluate(() => (window as any).__ather.zone())) !== 'plot') await p.evaluate(() => (window as any).__ather.travel({ kind: 'plot' }))
  await sleep(8000)
  const yaw = await p.evaluate(() => (window as any).__ather.state().yaw + Math.PI) as number
  for (const [n, pt] of [['close', -0.6], ['mid', -0.28]] as const) {
    await p.evaluate((y: number, pt: number) => (window as any).__ather.look?.(y, pt), yaw, pt); await sleep(3000)
    await p.screenshot({ path: `${out}/garden-${n}.jpg`, type: 'jpeg', quality: 90 })
  }
  const srcs = [...new Set(await p.evaluate(() => (window as any).__groundSrc as string[]))]
  const shas = srcs.map(s => createHash('sha256').update(s).digest('hex'))
  srcs.forEach((s, i) => writeFileSync(`${out}/ground-frag-${i}.glsl`, s))
  const st = await p.evaluate(() => ({ comic: (window as any).__groundComic ? { mode: (window as any).__groundComic.mode, dens: (window as any).__groundComic.dens } : null, calm: !!(window as any).__groundCalm }))
  console.log(`  READING ground fragment programs: ${srcs.length}; sha256 ${shas.map(s => s.slice(0, 16)).join(' ')}; state ${JSON.stringify(st)}`)
  console.log(`  READING errors: page ${errs.length} ${errs.slice(0, 2).join(' | ')}; shader ${shaderErrs.length} ${shaderErrs.slice(0, 2).join(' | ')}`)
  // M445: which program the url must compile (the default = comic, the opt-out = tiles); anything else (calm, strips) = not pinned
  const g2 = new URLSearchParams(q.replace(/^&/, '')).get('ground2')
  const want = g2 == null || g2 === '' || /^comic$/i.test(g2) ? 'comic' : /^(0|off|tiles)$/i.test(g2) ? 'tiles' : ''
  const isComic = srcs.some(s => /uniform float uComic;/.test(s) && /gpwQ\(/.test(s) && /uniform vec4 uGPFade;/.test(s))
  if (want === 'comic') { const hit = isComic && st.comic?.mode === 0; console.log(`  ${hit ? 'ok  ' : 'FAIL'} default url compiles the COMIC ground (uComic + paint window gpwQ/uGPFade: ${isComic}; __groundComic ${JSON.stringify(st.comic)})`); if (!hit) rc = 1 }
  if (want === 'tiles') { const hit = srcs.length > 0 && !srcs.some(s => /uniform float uComic;/.test(s)) && !st.comic; console.log(`  ${hit ? 'ok  ' : 'FAIL'} ?ground2=${g2} compiles the old TILE ground (no uComic; __groundComic ${JSON.stringify(st.comic)})`); if (!hit) rc = 1 }
  if (expect) { const hit = shas.some(s => s.startsWith(expect)); console.log(`  ${hit ? 'ok  ' : 'FAIL'} default ground program digest ${hit ? '==' : '!='} ${expect}`); if (!hit) rc = 1 }
  if (errs.length || shaderErrs.length || !srcs.length) rc = 1
} catch (e) { console.log('  FAIL crashed', String(e).slice(0, 300)); rc = 1 }
await br.close()
console.log(`m286s5-ground-digest: rc ${rc}`)
process.exit(rc)
