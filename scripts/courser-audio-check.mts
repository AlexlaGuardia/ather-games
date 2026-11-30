// -- M321 THE COURSER'S VOICE, MEASURED (sprites lane, sprites-M321, 11-30) --
// A FRESH keeper (no owner key) at 1280x800 on the continent with ?carsound=1 (the courser rows are `proposed`, so the M36 gate keeps
// them silent without the flag). Reads window.__courserAudio (open/courser-audio.ts): the graph's LIVE AudioParam values.
//   npx tsx scripts/courser-audio-check.mts [--url https://ather.games] [--out dir]
// Asserts: the graph exists while driving and the context runs · at speed the engine's pitch AND level are above idle, the gearbox
// shifted, wind rose · in the Passage bore the echo send is up, in the open it is down · on foot the car's voice is silent ·
// WITHOUT the flag (rows still proposed) no graph is built at all · 0 page errors. Read-only: writes nothing.
import puppeteer from 'puppeteer-core'
import { readFileSync, mkdirSync, writeFileSync } from 'node:fs'
const flag = (n: string, d: string) => { const i = process.argv.indexOf(n); return i > 0 ? process.argv[i + 1] : d }
const url = flag('--url', 'https://ather.games'), out = flag('--out', '/tmp/courser-audio-check')
mkdirSync(out, { recursive: true })
let fails = 0
const ok = (c: boolean, m: string) => { console.log(`${c ? '✓' : '✗'} ${m}`); if (!c) fails++ }
const sleep = (ms: number) => new Promise(r => setTimeout(r, ms))
const br = await puppeteer.launch({ protocolTimeout: 600000, executablePath: process.env.CHROME ?? '/usr/bin/chromium-browser',
  args: ['--no-sandbox', '--disable-dev-shm-usage', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--mute-audio', '--autoplay-policy=no-user-gesture-required'] })
const errs: string[] = []
const nums: Record<string, unknown> = {}
type A = { gate: Record<string, boolean>; built: boolean; state: string | null; shifts: number; impacts: number; target: Record<string, number> | null; live: Record<string, number> | null }
const open = async (q: string) => {
  const ctx = await br.createBrowserContext(), kp = await ctx.newPage(); await kp.setViewport({ width: 1280, height: 800 })
  kp.on('pageerror', e => errs.push(String(e).slice(0, 200)))
  await kp.evaluateOnNewDocument('window.__name = (f) => f')
  await kp.evaluateOnNewDocument(() => localStorage.setItem('ather:shimmer:birthRune', 'star'))
  await kp.goto(`${url}/shimmer/open/continent?hour=13${q}`, { waitUntil: 'load', timeout: 240000 })
  await kp.waitForFunction(() => !!(window as any).__drive?.ground, { timeout: 240000 }); await sleep(3000)
  return { ctx, kp }
}
try {
  const { ctx, kp } = await open('&carsound=1')
  const read = () => kp.evaluate(() => (window as any).__courserAudio?.read() ?? null) as Promise<A | null>
  const input = (i: object | null) => kp.evaluate((j: object | null) => (window as any).__drive.input(j), i)
  const state = () => kp.evaluate(() => { const s = (window as any).__drive.state(); return { fwd: s.fwd, x: s.x, z: s.z } }) as Promise<{ fwd: number; x: number; z: number }>
  ok(!!(await read()), 'window.__courserAudio probe present (the M321 build is live)')
  // flat dry land (drive-check's search, smaller)
  const meta = JSON.parse(readFileSync('public/open/continent.json', 'utf8')) as { places: { x: number; z: number }[]; network: { tunnels: { name: string; pts: number[][] }[] } }
  const flat = await kp.evaluate((places: { x: number; z: number }[]) => {
    const G = (window as any).__drive.ground
    for (const p of places) for (let r = 150; r <= 1200; r += 150) for (let a = 0; a < 12; a++) {
      const x = Math.round(p.x + r * Math.cos(a * Math.PI / 6)), z = Math.round(p.z + r * Math.sin(a * Math.PI / 6))
      const hs: number[] = []; for (let dx = -20; dx <= 20; dx += 10) for (let dz = -170; dz <= 10; dz += 15) hs.push(G(x + dx, z + dz))
      if (hs.every(h => Number.isFinite(h) && h > 1.5) && Math.max(...hs) - Math.min(...hs) < 3) return { x, z }
    }
    return null
  }, meta.places.slice(0, 40).map(q => ({ x: q.x, z: q.z }))) as { x: number; z: number } | null
  ok(!!flat, `flat dry land at (${flat?.x}, ${flat?.z})`)
  if (!flat) throw new Error('no flat land')
  // idle in the seat
  await kp.evaluate((p: { x: number; z: number }) => (window as any).__drive.tp(p.x, p.z, 0, 0), flat)
  await input({ throttle: 0, steer: 0, handbrake: false }); await sleep(1500)
  const idle = await read()
  ok(!!idle?.built && idle.state === 'running', `graph built while driving, context ${idle?.state}`)
  ok((idle?.live?.out ?? 0) > 0.5, `the car's voice is UP while driving: out ${idle?.live?.out.toFixed(3)}`)
  ok(!!idle?.gate.engine && !!idle?.gate.squeal && !!idle?.gate.wind && !!idle?.gate.impact, '?carsound=1 opens all four layers')
  // full throttle down the patch
  await input({ throttle: 1, steer: 0, handbrake: false })
  let fast = idle, sp = 0
  for (let i = 0; i < 40; i++) { await sleep(500); sp = (await state()).fwd; if (sp > 24) break }
  fast = await read()
  await input({ throttle: 0, steer: 0, handbrake: false })
  nums.idle = idle?.live; nums.fast = fast?.live; nums.fastTarget = fast?.target; nums.speed = sp
  console.log(`  speed ${sp.toFixed(1)} m/s · idle ${JSON.stringify(idle?.live)} · fast ${JSON.stringify(fast?.live)} · gear ${fast?.target?.gear} shifts ${fast?.shifts} · ms since last tick ${(fast as any)?.sinceTick?.toFixed(0)}`)
  ok(sp > 10, `the courser got going: ${sp.toFixed(1)} m/s`)
  const li = idle?.live, lf = fast?.live
  ok(!!li && !!lf && lf.engineHz > li.engineHz * 1.8, `engine PITCH rises with speed: ${li?.engineHz.toFixed(0)} -> ${lf?.engineHz.toFixed(0)} Hz`)
  ok(!!li && !!lf && lf.engineGain > li.engineGain * 1.3, `engine LEVEL rises with speed: ${li?.engineGain.toFixed(3)} -> ${lf?.engineGain.toFixed(3)}`)
  ok((lf?.out ?? 0) > 0.5, `still up at speed: out ${lf?.out.toFixed(3)}`)
  ok((fast?.shifts ?? 0) >= 1, `the fake gearbox shifted (${fast?.shifts} upshifts, gear ${fast?.target?.gear})`)
  ok(!!li && !!lf && lf.wind > li.wind + 0.005, `wind rises with speed: ${li?.wind.toFixed(4)} -> ${lf?.wind.toFixed(4)}`)
  ok(!!lf && lf.echo < 0.05, `no tunnel echo in the open (${lf?.echo.toFixed(3)})`)
  // the Passage bore
  const t = meta.network.tunnels[0], mid = t.pts[Math.floor(t.pts.length / 2)], nx = t.pts[Math.floor(t.pts.length / 2) + 2]
  await kp.evaluate((a: number[]) => (window as any).__drive.tp(a[0], a[1], Math.atan2(-(a[2] - a[0]), -(a[3] - a[1])), 8), [mid[0], mid[1], nx[0], nx[1]])
  await input({ throttle: 0.3, steer: 0, handbrake: false }); await sleep(2000)
  const bore = await read()
  await input({ throttle: 0, steer: 0, handbrake: true })
  nums.bore = bore?.live
  ok(bore?.target?.echo === 1 && (bore?.live?.echo ?? 0) > 0.2, `in ${t.name}: echo send ${bore?.live?.echo.toFixed(3)} (target ${bore?.target?.echo})`)
  // on foot: silent
  await kp.evaluate((p: { x: number; z: number }) => (window as any).__drive.tp(p.x, p.z, 0, 0), flat); await sleep(800)
  await kp.evaluate((p: { x: number; z: number }) => (window as any).__drive.footTp(p.x + 6, p.z), flat); await sleep(1500)
  const foot = await read()
  nums.foot = foot?.live
  ok((await kp.evaluate(() => (window as any).__drive.foot().mode)) === 'foot', 'stepped out: on foot')
  ok(foot?.target?.on === 0 && (foot?.live?.out ?? 1) < 0.02, `on foot the car is silent: out ${foot?.live?.out.toFixed(4)}`)
  await kp.screenshot({ path: `${out}/drive.jpg`, type: 'jpeg', quality: 70 })
  await ctx.close()
  // the M36 gate: without the flag the rows are proposed, so no graph exists at all
  const g = await open('')
  await g.kp.evaluate(() => (window as any).__drive.input({ throttle: 1, steer: 0, handbrake: false })); await sleep(2500)
  const gated = await g.kp.evaluate(() => (window as any).__courserAudio?.read() ?? null) as A | null
  ok(!!gated && !gated.built && !gated.gate.engine, `no flag, rows proposed: no graph built (built ${gated?.built})`)
  await g.ctx.close()
} catch (e) { ok(false, 'run: ' + String(e).slice(0, 300)) } finally { await br.close() }
ok(errs.length === 0, `0 page errors${errs.length ? ': ' + errs.slice(0, 3).join(' | ') : ''}`)
writeFileSync(`${out}/nums.json`, JSON.stringify(nums, null, 1))
console.log(fails ? `\n${fails} FAIL` : '\nALL PASS')
process.exit(fails ? 1 : 0)
