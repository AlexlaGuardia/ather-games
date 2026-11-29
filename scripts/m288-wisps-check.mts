// ── BETA M288: the low horizon wisps (shared/sky-wisps.ts + the dome's wisps() in day-night.tsx) on prod ─────────────────────
// Canon (ather.md Boundary, 33ea370): thin low cloud wisps near the horizon walls, never overhead; the open sky stays empty.
// For the garden (plot) and the Wilds (Greg's waymark), at hour 12 / 18 / 0: shoot the horizon and straight up. Then at
// hour 12 the same spot with ?wisps=off, and prove:
//   · +0 draw calls (gauge calls on vs off, same view; the wisps live inside the one dome draw)
//   · overhead is EMPTY: the straight-up shot on vs off differs by ~nothing (only the slow breath/turn of the Core)
//   · the horizon is NOT: the horizon shot on vs off differs (the wisps are there)
//   · 0 page errors (a dome GLSL compile error = a black sky + a console error)
// Wilds render on the EliteDesk only:  tools/edesk-check.sh scripts/m288-wisps-check.mts --gl d3d12 [--vw 390] [--out dir]
import puppeteer from 'puppeteer-core'
import sharp from 'sharp'
import { mkdirSync } from 'fs'
import { dismissStartCard } from './lib/start-card.mts'
const flag = (n: string, d: string) => { const i = process.argv.indexOf(n); return i > 0 ? process.argv[i + 1] : d }
const url = flag('--url', 'https://ather.games').replace(/\/$/, ''), gl = flag('--gl', 'swiftshader')
const VW = Number(flag('--vw', '390')), out = flag('--out', 'docs/looks/m288-2026-11-29'); mkdirSync(out, { recursive: true })
const zones = flag('--zones', 'plot,wilds').split(',')
const KEY = process.env.OWNER_KEY ?? ''
const sleep = (ms: number) => new Promise(r => setTimeout(r, ms))
let pass = 0; const fails: string[] = []; const errs: string[] = []
const ok = (c: boolean, m: string) => { if (c) { pass++; console.log('  ok  ', m) } else { fails.push(m); console.log('  FAIL', m) } }
const until = async (f: () => Promise<boolean>, ms: number) => { const t = Date.now() + ms; while (Date.now() < t) { if (await f().catch(() => false)) return true; await sleep(1000) } return false }
const glArgs = gl === 'd3d12' ? ['--use-gl=angle', '--use-angle=gl-egl', '--ignore-gpu-blocklist', '--enable-gpu-rasterization'] : ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader']
const glEnv = gl === 'd3d12' ? { ...process.env, GALLIUM_DRIVER: 'd3d12', LD_LIBRARY_PATH: ['/usr/lib/wsl/lib', process.env.LD_LIBRARY_PATH].filter(Boolean).join(':') } : process.env
const br = await puppeteer.launch({ env: glEnv as Record<string, string>, protocolTimeout: 600000, executablePath: process.env.CHROME ?? '/usr/bin/chromium-browser', args: ['--no-sandbox', '--disable-dev-shm-usage', '--mute-audio', ...glArgs] })
const med = (v: number[]) => { const s = [...v].sort((a, b) => a - b); return s[Math.floor(s.length / 2)] ?? 0 }
/** mean |a-b| per channel 0..255 over the top `frac` of two same-size screenshots */
const diff = async (a: Buffer, b: Buffer, frac = 1) => {
  const A = await sharp(a).removeAlpha().raw().toBuffer({ resolveWithObject: true }), B = await sharp(b).removeAlpha().raw().toBuffer()
  const n = Math.floor(A.info.height * frac) * A.info.width * 3
  let s = 0; for (let i = 0; i < n; i++) s += Math.abs(A.data[i] - B[i]); return s / n
}
const HORIZON = 0.25, UP = 1.5   // pitch: just over the horizon (the band) / straight up
type Shot = { horizon: Buffer; up: Buffer; calls: number }
const visit = async (zone: string, hour: number, wisps: string): Promise<Shot | null> => {
  const ctx = await br.createBrowserContext()
  const p = await ctx.newPage()
  p.on('pageerror', e => errs.push(String(e).slice(0, 200)))
  p.on('console', m => { if (m.type() === 'error' && /shader|program|webgl|glsl/i.test(m.text())) errs.push('console: ' + m.text().slice(0, 200)) })
  await p.setViewport(VW === 390 ? { width: 390, height: 844, isMobile: true, hasTouch: true } : { width: VW, height: Math.round(VW * 9 / 16) })
  await p.evaluateOnNewDocument('window.__name = (f) => f')
  await p.evaluateOnNewDocument(() => localStorage.setItem('ather:shimmer:birthRune', 'star'))
  await p.goto(`${url}/owner?key=${encodeURIComponent(KEY)}`, { waitUntil: 'domcontentloaded', timeout: 120000 })
  const q = `hour=${hour}${zone === 'wilds' ? '&waymark=greg' : ''}${wisps ? '&wisps=' + wisps : ''}`
  await p.goto(`${url}/shimmer/open/ather?${q}`, { waitUntil: 'load', timeout: 240000 })
  let there = await until(() => p.evaluate((z) => (window as any).__ather?.zone?.() === z, zone), 240000)
  if (!there) {   // the EliteDesk sometimes stalls one Wilds load: one reload, then judge
    await p.reload({ waitUntil: 'load', timeout: 240000 }).catch(() => null)
    there = await until(() => p.evaluate((z) => (window as any).__ather?.zone?.() === z, zone), 240000)
  }
  ok(there, `${zone} h${hour}${wisps ? ' wisps=' + wisps : ''}: loaded`)
  if (!there) { await ctx.close(); return null }
  await sleep(8000); await dismissStartCard(p, 30000).catch(() => false)
  await p.keyboard.press('Backquote')
  const gauge = () => p.evaluate(() => { const g = document.querySelector('[data-perf-gauge]') as HTMLElement | null; return g ? +(g.dataset.calls || 0) : 0 })
  await until(async () => (await gauge()) > 0, 30000)
  // the idle camera drifts after ~25 s and a key hands back the stored view: wake it, THEN look (M285 lesson)
  const view = async (pitch: number) => { await p.keyboard.press('ShiftLeft'); await sleep(150); await p.evaluate((P) => (window as any).__ather.look(0.6, P), pitch); await sleep(1500) }
  await p.mouse.move(5, 5)
  await view(HORIZON)
  const cs: number[] = []; for (let t = 0; t < 6; t++) { await sleep(1000); const c = await gauge(); if (c) cs.push(c) }
  const tag = `${zone}-h${String(hour).padStart(2, '0')}${wisps ? '-wisps' + wisps : ''}-${VW}`
  const horizon = Buffer.from(await p.screenshot({ type: 'png' }))
  await view(UP)
  const up = Buffer.from(await p.screenshot({ type: 'png' }))
  if (!wisps) {
    await sharp(horizon).jpeg({ quality: 80 }).toFile(`${out}/${tag}-horizon.jpg`)
    await sharp(up).jpeg({ quality: 80 }).toFile(`${out}/${tag}-up.jpg`)
  }
  const calls = med(cs)
  console.log(`  READING ${tag}: calls ${calls} [${gl}]`)
  await ctx.close()
  return { horizon, up, calls }
}
try {
  if (!KEY) throw new Error('needs OWNER_KEY')
  for (const zone of zones) {
    const noon = await visit(zone, 12, '')
    await visit(zone, 18, '')
    await visit(zone, 0, '')
    const off = await visit(zone, 12, 'off')
    if (noon && off) {
      ok(noon.calls === off.calls, `${zone}: +0 draw calls (wisps on ${noon.calls} vs off ${off.calls})`)
      const dUp = await diff(noon.up, off.up, 0.5), dH = await diff(noon.horizon, off.horizon, 0.5)
      console.log(`  DIFF ${zone} noon on-vs-off: straight-up top half ${dUp.toFixed(2)} · horizon top half ${dH.toFixed(2)} (per channel, 0..255)`)
      ok(dUp < 1.0, `${zone}: overhead empty (up shot on vs off differs ${dUp.toFixed(2)}/255)`)
      ok(dH > dUp, `${zone}: the wisps show at the horizon (horizon diff ${dH.toFixed(2)} > overhead ${dUp.toFixed(2)})`)
    }
  }
} catch (e) { ok(false, `crashed: ${String(e).slice(0, 300)}`) }
ok(errs.length === 0, `0 page errors (${errs.length}) ${errs.slice(0, 3).join(' | ')}`)
await br.close()
console.log(`m288-wisps-check: ${pass} pass, ${fails.length} fail`)
process.exit(fails.length ? 1 : 0)
