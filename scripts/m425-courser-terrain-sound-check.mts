// -- M425 COURSER: WIND GONE + TERRAIN-SWITCH SOUND (play lane, play-M425wind, 12-04) --
// A FRESH keeper (no owner key, no ?carsound) at 1280x800 on the continent. Reads window.__courserAudio (open/courser-audio.ts)
// and window.__sfx.asked() (every sfx request, yay or not: the courser-surface-* rows are `proposed`, silent until Alex's vote).
//   npx tsx scripts/m425-courser-terrain-sound-check.mts [--url https://ather.games] [--out dir]
// Asserts: the courser's voice has NO wind (gate, model target, live graph) · seated on a road at speed, aimed square off it, the car
// crosses onto grass: exactly ONE switch to 'grass' and ONE courser-surface-grass request (debounced, not per frame), and still one
// after 3 s more on the grass · 0 page errors. Read-only: writes nothing.
import puppeteer from 'puppeteer-core'
import { readFileSync, mkdirSync, writeFileSync } from 'node:fs'
const flag = (n: string, d: string) => { const i = process.argv.indexOf(n); return i > 0 ? process.argv[i + 1] : d }
const url = flag('--url', 'https://ather.games'), out = flag('--out', '/tmp/m425-terrain-sound')
mkdirSync(out, { recursive: true })
let fails = 0
const ok = (c: boolean, m: string) => { console.log(`${c ? '✓' : '✗'} ${m}`); if (!c) fails++ }
const sleep = (ms: number) => new Promise(r => setTimeout(r, ms))
const br = await puppeteer.launch({ protocolTimeout: 600000, executablePath: process.env.CHROME ?? '/usr/bin/chromium-browser',
  args: ['--no-sandbox', '--disable-dev-shm-usage', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--mute-audio', '--autoplay-policy=no-user-gesture-required'] })
const errs: string[] = []
type A = { gate: Record<string, boolean>; built: boolean; target: Record<string, number> | null; live: Record<string, number> | null; surface?: string | null; switches?: { to: string; at: number }[] }
try {
  const ctx = await br.createBrowserContext(), kp = await ctx.newPage(); await kp.setViewport({ width: 1280, height: 800 })
  kp.on('pageerror', e => errs.push(String(e).slice(0, 200)))
  await kp.evaluateOnNewDocument('window.__name = (f) => f')
  await kp.evaluateOnNewDocument(() => localStorage.setItem('ather:shimmer:birthRune', 'star'))
  await kp.goto(`${url}/shimmer/open/continent?hour=13`, { waitUntil: 'load', timeout: 240000 })
  await kp.waitForFunction(() => !!(window as any).__drive?.ground && !!(window as any).__courserAudio, { timeout: 240000 }); await sleep(3000)
  const read = () => kp.evaluate(() => (window as any).__courserAudio?.read() ?? null) as Promise<A | null>
  const asked = () => kp.evaluate(() => (window as any).__sfx?.asked?.() ?? {}) as Promise<Record<string, number>>
  const input = (i: object | null) => kp.evaluate((j: object | null) => (window as any).__drive.input(j), i)
  // a fresh keeper lands on foot in the square: walk up beside the parked courser and get in (E)
  for (let i = 0; i < 3; i++) {
    const m = await kp.evaluate(() => (window as any).__drive.foot().mode) as string
    if (m === 'drive') break
    await kp.evaluate(() => { const d = (window as any).__drive, s = d.state(); d.footTp(s.x + 2.2, s.z, 0) }); await sleep(800)
    await kp.evaluate(() => (window as any).__drive.seat()); await sleep(1500)
  }
  const mode = await kp.evaluate(() => (window as any).__drive.foot().mode) as string
  ok(mode === 'drive', `in the courser's seat (mode ${mode})`)
  // a road point with flat dry grass (> 1.6 m up, gentle) 12..45 m to one side, square to the road
  const roads = (JSON.parse(readFileSync('public/open/continent.json', 'utf8')) as { roads: { kind: string; width: number; pts: number[][] }[] }).roads
  const spot = await kp.evaluate((rs: { kind: string; width: number; pts: number[][] }[]) => {
    const G = (window as any).__drive.ground
    for (const r of rs) for (let i = 2; i < r.pts.length - 2; i += 3) {
      const [ax, az] = r.pts[i - 1], [bx, bz] = r.pts[i + 1], [x, z] = r.pts[i]
      const L = Math.hypot(bx - ax, bz - az); if (L < 1) continue
      const tx = (bx - ax) / L, tz = (bz - az) / L
      for (const sgn of [1, -1]) {
        const nx = -tz * sgn, nz = tx * sgn, hs: number[] = []
        for (let d = 0; d <= 50; d += 5) hs.push(G(x + nx * d, z + nz * d))
        const side = hs.slice(3)
        if (side.every(h => Number.isFinite(h) && h > 3) && Math.max(...hs) - Math.min(...hs) < 2.5) return { x, z, yaw: Math.atan2(-nx, -nz), kind: r.kind, w: r.width }
      }
    }
    return null
  }, roads) as { x: number; z: number; yaw: number; kind: string; w: number } | null
  ok(!!spot, `a road with flat grass beside it: ${spot?.kind} w ${spot?.w} at (${spot?.x.toFixed(0)}, ${spot?.z.toFixed(0)})`)
  if (!spot) throw new Error('no spot')
  // 1. on the road, still: the voice has no wind anywhere
  await kp.evaluate((p: { x: number; z: number; yaw: number }) => (window as any).__drive.tp(p.x, p.z, p.yaw, 0), spot)
  await input({ throttle: 0, steer: 0, handbrake: true }); await sleep(1500)
  const a0 = await read(), q0 = await asked()
  ok(!!a0 && !('wind' in (a0.gate ?? {})), `no wind layer in the gate (${Object.keys(a0?.gate ?? {}).join(',')})`)
  ok(!!a0 && !('wind' in (a0.target ?? {})) && !('windHz' in (a0.target ?? {})), 'no wind in the model target')
  ok(!!a0 && !('wind' in (a0.live ?? {})), `no wind in the live graph (built ${a0?.built})`)
  ok(!q0['courser-wind'], 'nothing asks for courser-wind')
  const want0 = spot.kind === 'paved' ? 'paved' : 'dirt'
  ok(a0?.surface === want0, `seated on the ${spot.kind}: the wheels read '${a0?.surface}' (want ${want0})`)
  const sw0 = a0?.switches?.length ?? -1
  ok(sw0 >= 0, `switch log present (${sw0} before the crossing)`)
  // 2. roll straight off the road onto the grass
  await kp.evaluate((p: { x: number; z: number; yaw: number }) => (window as any).__drive.tp(p.x, p.z, p.yaw, 12), spot)
  await input({ throttle: 0.6, steer: 0, handbrake: false })
  let a1 = await read()
  for (let i = 0; i < 20; i++) { await sleep(400); a1 = await read(); if (a1?.surface === 'grass') break }
  await sleep(1200); a1 = await read()
  const q1 = await asked(), sw1 = (a1?.switches ?? []).slice(Math.max(0, sw0))
  await kp.screenshot({ path: `${out}/crossed.png` })
  ok(a1?.surface === 'grass', `off the road: the wheels read '${a1?.surface}'`)
  ok(sw1.length === 1 && sw1[0].to === 'grass', `exactly ONE switch on the crossing: ${JSON.stringify(sw1)}`)
  const g1 = (q1['courser-surface-grass'] ?? 0) - (q0['courser-surface-grass'] ?? 0)
  ok(g1 === 1, `ONE courser-surface-grass request (${g1})`)
  // 3. keep going on the grass: no more requests (not every frame)
  await sleep(3000)
  const a2 = await read(), q2 = await asked()
  const g2 = (q2['courser-surface-grass'] ?? 0) - (q0['courser-surface-grass'] ?? 0)
  ok(g2 === 1 && (a2?.switches?.length ?? 0) - Math.max(0, sw0) === 1, `3 s more on the grass: still one (${g2} requests, ${(a2?.switches?.length ?? 0) - Math.max(0, sw0)} switches, surface ${a2?.surface})`)
  await input({ throttle: 0, steer: 0, handbrake: true })
  writeFileSync(`${out}/m425.json`, JSON.stringify({ spot, a0, a1, a2, q1: Object.fromEntries(Object.entries(q2).filter(([k]) => k.startsWith('courser'))) }, null, 1))
  await ctx.close()
} catch (e) { ok(false, 'run: ' + String(e).slice(0, 200)) }
ok(errs.length === 0, `0 page errors${errs.length ? ': ' + errs.slice(0, 3).join(' | ') : ''}`)
await br.close()
console.log(fails ? `\n${fails} FAILED` : '\nall pass')
process.exit(fails ? 1 : 0)
