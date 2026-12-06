// M483 look-identity: Atherdash's cached glow sprites vs the old per-op shadowBlur glows, on the SAME seeded world
// and fx, rendered in-page by window.__adGlowProbe (?glowprobe=1) into two fresh canvases. Asserts the frames match
// (mean abs RGB diff + share of pixels off by > 24/255) and writes legacy / sprites / side-by-side PNGs.
//   npx tsx scripts/m483-glow-look.mts [--url https://ather.games] [--out docs/looks/m483-2026-12-06] [--gpu2d]
import puppeteer from 'puppeteer-core'
import { mkdirSync, writeFileSync } from 'node:fs'
import { execFileSync } from 'node:child_process'

const flag = (k: string, d: string) => { const i = process.argv.indexOf(k); return i > 0 ? process.argv[i + 1] : d }
const url = flag('--url', 'https://ather.games').replace(/\/$/, ''), out = flag('--out', 'docs/looks/m483-2026-12-06')
const GPU2D = process.argv.includes('--gpu2d')
const MAD_MAX = 1.5, BIG_MAX = 0.5 // mean abs diff (0-255) / % of pixels off by > 24
mkdirSync(out, { recursive: true })
const br = await puppeteer.launch({ executablePath: process.env.CHROME ?? '/usr/bin/chromium-browser', args: ['--no-sandbox', '--disable-dev-shm-usage', '--mute-audio'] })
let fails = 0
try {
  const p = await br.newPage()
  await p.setViewport({ width: 1280, height: 800 })
  await p.setRequestInterception(true)
  p.on('request', (r: any) => { if (r.method() === 'POST' && r.url().includes('/api/arcade')) r.abort(); else r.continue() })
  await p.goto(`${url}/atherdash?glowprobe=1${GPU2D ? '&gpu2d=1' : ''}`, { waitUntil: 'networkidle2', timeout: 120000 })
  await p.waitForFunction(() => typeof (window as any).__adGlowProbe === 'function', { timeout: 30000 })
  const cases = [
    { name: 'title', ready: true, steps: 90 },
    { name: 'run-a', steps: 400 },
    { name: 'run-b', steps: 900 },
    { name: 'run-c', steps: 1500 },
    { name: 'crash', steps: 700, crash: true },
  ]
  for (const dpr of [1, 2]) for (const c of cases) {
    const r: any = await p.evaluate((o: any) => (window as any).__adGlowProbe(o), { ...c, dpr, png: true })
    const tag = `${c.name}-dpr${dpr}`
    // control: legacy vs NO glow must differ more than legacy vs sprites, or the check compares two glowless frames.
    // (the residual is ~1 LSB spread over the soft halos: a sprite stores the halo in 8 bits, then globalAlpha scales it)
    const ok = r.mad <= MAD_MAX && r.bigPct <= BIG_MAX && r.madNoGlow >= 2 * Math.max(r.mad, 0.1)
    if (!ok) fails++
    console.log(`${ok ? 'PASS' : 'FAIL'} ${tag.padEnd(12)} ${r.w}x${r.h} gates ${r.gates} pits ${r.pits} ${r.state}  mean abs diff ${r.mad.toFixed(3)}  max ${r.maxD.toFixed(1)}  px>24: ${r.bigPct.toFixed(3)}%  (no-glow control ${r.madNoGlow.toFixed(3)})`)
    if (dpr === 2 && c.name === 'title') continue
    const a = `${out}/${tag}-legacy.png`, b = `${out}/${tag}-sprites.png`
    writeFileSync(a, Buffer.from(r.legacy.split(',')[1], 'base64'))
    writeFileSync(b, Buffer.from(r.sprites.split(',')[1], 'base64'))
    try { execFileSync('convert', [a, b, '+append', `${out}/${tag}-side-by-side.jpg`]) } catch { /* side-by-side optional */ }
  }
  // cache soak: a 60 s run per dpr; the bakes must level off (the first cut rebaked every frame: the door blur pulses)
  for (const dpr of [1, 2]) {
    const r: any = await p.evaluate((o: any) => (window as any).__adGlowProbe(o), { steps: 3600, dpr, soak: true })
    const ok = r.bakes <= 1500 && r.cache <= 1500
    if (!ok) fails++
    console.log(`${ok ? 'PASS' : 'FAIL'} soak-dpr${dpr}   60 s run: ${r.bakes} bakes, ${r.cache} sprites cached (${r.state})`)
  }
} finally { await br.close() }
console.log(fails ? `${fails} FAILED` : 'ALL PASS')
process.exit(fails ? 1 : 0)
