// ── BETA M285: the blade-grass test patch (blade-grass.ts / blade-grass-view.tsx) on prod ─────────────────────────────────────
// Owner (the patch is an owner preview), fresh scratch keeper, hour 13, Wilds at Greg's waymark. Gauge on, then:
//   1. ELSEWHERE reading at Greg's waymark (50 m from the patch centre: no blades should stand)
//   2. PATCH reading at the patch centre: blades stand (__grass.blades), gauge calls/tris + the blade row of __ather.breakdown
//   3. shots: sway frames standing still, then walking (bend away + trail), then looking back at the trail
// 0 page errors. Run on the EliteDesk (the Wilds will not render on the box):
//   tools/edesk-check.sh scripts/m285-blade-grass.mts --gl d3d12 --vw 1280 [--q grassd=0.5] [--out dir] [--secs 10]
import puppeteer from 'puppeteer-core'
import { mkdirSync } from 'fs'
import { dismissStartCard } from './lib/start-card.mts'
import { wildsAt } from './lib/wilds-tp.mts'
// ★ RETIRED (M305 11-30, world-wilds-checks-run): M285 s2 (b85d3eba) put the blades Wilds-wide on grassy ground, public, with an AUTO
// STEP-DOWN (sustained < 30 fps halves, then OFF). This s1 check's premises are gone: 'no blades 50 m from the patch' is false by design
// now, and on swiftshader (~3 fps) the step-down turns the grass off, so 'blades stand in the patch' read 0 (edesk 11-30: 6 pass / 2 FAIL,
// blades 0 at fps 3.1). The s2 check owns grass now: scripts/m285s2-grass-wilds.mts (guest leg, on/off gauge at 4 Wilds views, mask audit).
// --s1 still runs the old body (only meaningful on a build with the s1 patch).
if (!process.argv.includes('--s1')) { console.log('m285-blade-grass: RETIRED by M285 s2 -> run scripts/m285s2-grass-wilds.mts (pass --s1 for the old patch body)'); process.exit(0) }
const flag = (n: string, d: string) => { const i = process.argv.indexOf(n); return i > 0 ? process.argv[i + 1] : d }
const url = flag('--url', 'https://ather.games').replace(/\/$/, ''), gl = flag('--gl', 'swiftshader'), secs = Number(flag('--secs', '10'))
const VW = Number(flag('--vw', '1280')), extra = flag('--q', ''), out = flag('--out', '/tmp/m285-grass'); mkdirSync(out, { recursive: true })
const PATCH = { x: -300, z: 250 }   // = blade-grass.ts PATCH (copied: the check must run against a build that may not have the file)
const KEY = process.env.OWNER_KEY ?? ''
const sleep = (ms: number) => new Promise(r => setTimeout(r, ms))
let pass = 0; const fails: string[] = []; const errs: string[] = []
const ok = (c: boolean, m: string) => { if (c) { pass++; console.log('  ok  ', m) } else { fails.push(m); console.log('  FAIL', m) } }
const until = async (f: () => Promise<boolean>, ms: number) => { const t = Date.now() + ms; while (Date.now() < t) { if (await f().catch(() => false)) return true; await sleep(1000) } return false }
const glArgs = gl === 'd3d12' ? ['--use-gl=angle', '--use-angle=gl-egl', '--ignore-gpu-blocklist', '--enable-gpu-rasterization'] : ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader']
const glEnv = gl === 'd3d12' ? { ...process.env, GALLIUM_DRIVER: 'd3d12', LD_LIBRARY_PATH: ['/usr/lib/wsl/lib', process.env.LD_LIBRARY_PATH].filter(Boolean).join(':') } : process.env
const br = await puppeteer.launch({ env: glEnv as Record<string, string>, protocolTimeout: 600000, executablePath: process.env.CHROME ?? '/usr/bin/chromium-browser', args: ['--no-sandbox', '--disable-dev-shm-usage', '--mute-audio', ...glArgs] })
const med = (v: number[]) => { const s = [...v].sort((a, b) => a - b); return s[Math.floor(s.length / 2)] ?? 0 }
const control = /grass=off/.test(extra)   // the same-spot control: no blades, so the patch reading minus this = the blades' cost
const tag = `${VW}${extra ? '-' + extra.replace(/[^a-z0-9.]/gi, '') : ''}`
try {
  if (!KEY) throw new Error('needs OWNER_KEY')
  const p = await (await br.createBrowserContext()).newPage()
  p.on('pageerror', e => errs.push(String(e).slice(0, 200)))
  p.on('console', m => { if (m.type() === 'error' && /shader|program|webgl/i.test(m.text())) errs.push('console: ' + m.text().slice(0, 200)) })
  await p.setViewport(VW === 390 ? { width: 390, height: 844, isMobile: true, hasTouch: true } : { width: VW, height: Math.round(VW * 9 / 16) })
  await p.evaluateOnNewDocument('window.__name = (f) => f')
  await p.evaluateOnNewDocument(() => localStorage.setItem('ather:shimmer:birthRune', 'star'))
  await p.goto(`${url}/owner?key=${encodeURIComponent(KEY)}`, { waitUntil: 'domcontentloaded', timeout: 120000 })
  await p.goto(`${url}/shimmer/open/ather?spine=0&hour=13&waymark=greg&tune=1${extra ? '&' + extra : ''}`, { waitUntil: 'load', timeout: 240000 })
  ok(await until(() => p.evaluate(() => (window as any).__ather?.zone?.() === 'wilds'), 240000), 'in the Wilds')
  await sleep(6000); await dismissStartCard(p, 30000).catch(() => false)
  await p.keyboard.press('Backquote')
  const gauge = () => p.evaluate(() => { const g = document.querySelector('[data-perf-gauge]') as HTMLElement | null; if (!g) return null; const d = g.dataset; return { fps: +(d.fps || 0), calls: +(d.calls || 0), tris: +(d.tris || 0) } })
  ok(await until(async () => ((await gauge())?.calls ?? 0) > 0, 30000), 'gauge on')
  const read = async (name: string) => {
    const s: { fps: number; calls: number; tris: number }[] = []
    for (let t = 0; t < secs; t++) { await sleep(1000); const g = await gauge(); if (g?.calls) s.push(g) }
    const r = { fps: med(s.map(x => x.fps)), calls: med(s.map(x => x.calls)), tris: med(s.map(x => x.tris)) }
    const blades = await p.evaluate(() => (window as any).__grass?.blades?.() ?? -1)
    const b = await p.evaluate(() => (window as any).__ather?.breakdown?.(2))
    const row = b?.byGeometry?.find((x: any) => /InstancedBufferGeometry/.test(x.key) && /5v|5 v|\b5\b/.test(x.key)) ?? b?.byGeometry?.find((x: any) => /InstancedBufferGeometry/.test(x.key))
    console.log(`  READING ${name} ${tag}: fps ${r.fps.toFixed(1)} · calls ${r.calls} · tris ${r.tris} · blades ${blades}${row ? ` · blade row: ${row.calls} calls ${row.tris} tris (${row.key})` : ''}  [${gl}]`)
    return { ...r, blades, row }
  }
  await sleep(8000)   // stream-in
  const away = await read('elsewhere(greg waymark)')
  ok(away.blades <= 0, `no blades stand 50 m from the patch (${away.blades})`)
  // to the patch centre (twice: once the ground has streamed)
  const go = async (x: number, z: number, yaw: number, pitch: number) => {
    await wildsAt(p, x, z, { yaw, tol: 6, settle: 3000 })   // the game's travel streams the tile first (shared helper; a bare far tp fell home)
    await p.evaluate((Y, P) => (window as any).__ather.look(Y, P), yaw, pitch)
    await sleep(2500)
  }
  await go(PATCH.x, PATCH.z, Math.PI, -0.22)
  const here = await read('patch')
  if (control) ok(here.blades <= 0, `?grass=off: no blades (${here.blades})`)
  else {
    ok(here.blades > 2000, `blades stand in the patch (${here.blades})`)
    ok(!!here.row && here.row.calls <= 2, `the blades cost ${here.row?.calls ?? '?'} draw call(s) (${here.row?.tris ?? '?'} tris; scene ${away.calls} calls at Greg's waymark -> ${here.calls} at the patch, a different view)`)
  }
  ok(here.tris < 400000, `Wilds tris under 400k in the patch (${here.tris})`)
  // the idle camera drifts after ~25 s still (shared/idle-mode.ts) and a key hands back the view it stored: wake it, THEN look
  const view = async (yaw: number, pitch: number) => { await p.keyboard.press('ShiftLeft'); await sleep(150); await p.evaluate((Y, P) => (window as any).__ather.look(Y, P), yaw, pitch); await sleep(400) }
  await p.mouse.move(5, 5)
  // sway, first person: standing still, 8 frames
  await view(Math.PI, -0.3)
  for (let i = 0; i < 8; i++) { await p.screenshot({ path: `${out}/sway-fp-${tag}-${i}.png` }); await sleep(250) }
  // third person (?tune=1, V = the test view): sway round the keeper, then walk (bend away + the trail), then look back at it
  await p.keyboard.press('KeyV'); await sleep(2500)
  await view(Math.PI, -0.35)
  for (let i = 0; i < 8; i++) { await p.screenshot({ path: `${out}/sway-${tag}-${i}.png` }); await sleep(250) }
  // the walk starts on the patch's north side so the trail stays inside it (the keeper covers ~5 m/s)
  await p.evaluate((X, Z) => { const g = (window as any).__ather; g.pin?.(false); g.tp(X, Z, Math.PI) }, PATCH.x, PATCH.z - 14); await view(Math.PI, -0.35); await sleep(1200)
  await p.keyboard.down('KeyW')
  for (let i = 0; i < 4; i++) { await sleep(200); await p.screenshot({ path: `${out}/walk-${tag}-${i}.png` }) }
  await p.keyboard.up('KeyW')
  await sleep(300)
  const st = await p.evaluate(() => { const s = (window as any).__ather.state(); return { x: s.px as number, z: s.pz as number } })
  ok(Math.hypot(st.x - PATCH.x, st.z - PATCH.z) > 1.5, `the keeper walked (${st.x.toFixed(1)}, ${st.z.toFixed(1)})`)
  // look back at the trail
  await view(0, -0.45)
  await sleep(500); await p.screenshot({ path: `${out}/trail-${tag}.png` })
  await sleep(3500); await p.screenshot({ path: `${out}/trail-recovered-${tag}.png` })
} catch (e) { ok(false, `crashed: ${String(e).slice(0, 300)}`) }
ok(errs.length === 0, `0 page errors (${errs.length}) ${errs.slice(0, 3).join(' | ')}`)
await br.close()
console.log(`m285-blade-grass: ${pass} pass, ${fails.length} fail`)
process.exit(fails.length ? 1 : 0)
