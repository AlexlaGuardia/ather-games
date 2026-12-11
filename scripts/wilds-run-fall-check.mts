// ── P1 11-30 (Alex live): "running over to a hill, grass appears, it sends me back to the garden; a placed waymark spawned me under
// the map". Fresh GUEST keeper at 1280: in through Greg's waymark, then HOLD W toward the steepest rise near by for --secs, sampling the
// keeper's y against the ground under them (+ zone, blades, page errors). Then a waymark travel to a far tile: the keeper must land ON
// the ground (y within 1.5 m of heightAt), never under it, and stay in the Wilds. --q '&grass=off' runs the same with grass hidden.
//   tools/edesk-check.sh scripts/wilds-run-fall-check.mts --gl d3d12 [--secs 40] [--q '&grass=off']
import puppeteer from 'puppeteer-core'
import { dismissStartCard } from './lib/start-card.mts'
import { installGameClock, gameStopwatch } from './lib/game-time.mts'   // M446 s38: the run + the travel count GAME time (edesk 1-3 fps)
const flag = (n: string, d: string) => { const i = process.argv.indexOf(n); return i > 0 ? process.argv[i + 1] : d }
const url = flag('--url', 'https://ather.games').replace(/\/$/, ''), gl = flag('--gl', 'swiftshader'), secs = Number(flag('--secs', '40')), q = flag('--q', '')
const sleep = (ms: number) => new Promise(r => setTimeout(r, ms))
let pass = 0; const fails: string[] = []; const errs: string[] = []
const ok = (c: boolean, m: string) => { if (c) { pass++; console.log('  ok  ', m) } else { fails.push(m); console.log('  FAIL', m) } }
const until = async (f: () => Promise<boolean>, ms: number) => { const t = Date.now() + ms; while (Date.now() < t) { if (await f().catch(() => false)) return true; await sleep(1000) } return false }
const glArgs = gl === 'd3d12' ? ['--use-gl=angle', '--use-angle=gl-egl', '--ignore-gpu-blocklist', '--enable-gpu-rasterization'] : ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader']
const glEnv = gl === 'd3d12' ? { ...process.env, GALLIUM_DRIVER: 'd3d12', LD_LIBRARY_PATH: ['/usr/lib/wsl/lib', process.env.LD_LIBRARY_PATH].filter(Boolean).join(':') } : process.env
const br = await puppeteer.launch({ env: glEnv as Record<string, string>, protocolTimeout: 600000, executablePath: process.env.CHROME ?? '/usr/bin/chromium-browser', args: ['--no-sandbox', '--disable-dev-shm-usage', '--mute-audio', ...glArgs] })
try {
  const p = await (await br.createBrowserContext()).newPage()
  p.on('pageerror', e => errs.push('pageerror: ' + String(e).slice(0, 300)))
  p.on('console', m => { if (m.type() === 'error') errs.push('console: ' + m.text().slice(0, 300)) })
  await p.setViewport({ width: 1280, height: 800 })
  await p.evaluateOnNewDocument('window.__name = (f) => f')
  const clk = await installGameClock(p)
  await p.evaluateOnNewDocument(() => localStorage.setItem('ather:shimmer:birthRune', 'star'))
  await p.goto(`${url}/shimmer/open/ather?spine=0&hour=13&waymark=greg${q}`, { waitUntil: 'load', timeout: 240000 })
  ok(await until(() => p.evaluate(() => (window as any).__ather?.zone?.() === 'wilds'), 240000), `[${q || 'default'}] in the Wilds (guest)`)
  await sleep(6000); await dismissStartCard(p, 30000).catch(() => false)
  await until(() => p.evaluate(() => ((window as any).__groundPending?.() ?? 0) === 0), 60000)
  // the steepest rise within 80 m: 16 headings
  const plan = await p.evaluate(() => {
    const g = (window as any).__ather, s = g.state(), y0 = g.ground(s.px, s.pz); let best = { yaw: 0, rise: -1e9 }
    for (let k = 0; k < 16; k++) { const yaw = k / 16 * Math.PI * 2, x = s.px - Math.sin(yaw) * 80, z = s.pz - Math.cos(yaw) * 80, r = g.ground(x, z) - y0; if (r > best.rise) best = { yaw, rise: r } }
    return { x: s.px, y: s.py, z: s.pz, y0, ...best }
  })
  console.log('  start', JSON.stringify(plan))
  await p.evaluate((yaw: number) => (window as any).__ather.look(yaw, -0.1), plan.yaw)
  await p.mouse.click(640, 400).catch(() => {})
  await p.keyboard.down('KeyW')
  let worstBelow = 0, leftWilds = '', samples = 0, maxBlades = 0
  const sw = gameStopwatch(clk); await sw.start(); let gt = 0
  while ((gt = (await sw.read()).gameS) < secs) {
    await sleep(300)
    const r = await p.evaluate(() => { const g = (window as any).__ather, s = g.state(); return { zone: g.zone?.(), x: s.px, y: s.py, z: s.pz, gy: g.ground(s.px, s.pz), air: !!s.airborne, blades: (window as any).__grass?.blades?.() ?? -1 } }).catch(e => ({ err: String(e) } as any))
    if (r.err) { console.log('  sample err', r.err); continue }
    samples++; maxBlades = Math.max(maxBlades, r.blades)
    const below = r.gy - r.y
    if (Number.isFinite(below) && below > worstBelow) worstBelow = below
    if (samples % 10 === 0 || below > 0.5 || r.zone !== 'wilds') console.log(`  t=${gt.toFixed(1)} zone=${r.zone} keeper(${r.x.toFixed(1)},${r.y.toFixed(2)},${r.z.toFixed(1)}) ground=${Number(r.gy).toFixed(2)} below=${below.toFixed(2)} air=${r.air} blades=${r.blades}`)
    if (r.zone !== 'wilds') { leftWilds = `left the Wilds for ${r.zone} at t=${gt.toFixed(1)} s, keeper (${r.x.toFixed(1)},${r.y.toFixed(1)},${r.z.toFixed(1)})`; break }
  }
  await p.keyboard.up('KeyW')
  console.log(`  run: ${samples} samples, worst below ground ${worstBelow.toFixed(2)} m, max blades ${maxBlades}`)
  ok(!leftWilds, `running toward the hill stays in the Wilds (${leftWilds || 'stayed'})`)
  ok(worstBelow < 1, `the keeper never sinks under the ground while running (worst ${worstBelow.toFixed(2)} m)`)
  // ── waymark travel to a far tile (two tiles east of Greg) ──
  if (!leftWilds) {
    const far = await p.evaluate(async () => {
      const d = await (await fetch('/open/ather2/tiles.json')).json(), g = (window as any).__ather, s = g.state()
      const tx = Math.floor((s.px + 500) / 1000), ty = Math.floor((s.pz + 500) / 1000)
      const t = d.tiles.filter((t: any) => t.nodes.length && Math.max(Math.abs(t.tx - tx), Math.abs(t.ty - ty)) >= 2).sort((a: any, b: any) => Math.hypot(a.tx - tx, a.ty - ty) - Math.hypot(b.tx - tx, b.ty - ty))[0]
      const n = t.nodes[Math.floor(t.nodes.length / 2)]
      return { tile: t.name, x: n.x, z: n.z, ox: t.tx * 1000, oz: t.ty * 1000 }
    })
    console.log('  travel to', JSON.stringify(far))
    await p.evaluate((f: any) => (window as any).__ather.travel({ kind: 'waymark', w: { id: 'check', tile: f.tile, x: f.x, y: 0, z: f.z, biome: 2, made: 0 } }), far)
    const samplesT: string[] = []; let worstT = 0, zoneT = ''
    const swT = gameStopwatch(clk); await swT.start()
    for (let e = await swT.read(); e.gameS < 20 && e.realS < 900; e = await swT.read()) {
      await sleep(500)
      const r = await p.evaluate(() => { const g = (window as any).__ather, s = g.state(); return { zone: g.zone?.(), x: s.px, y: s.py, z: s.pz, gy: g.ground(s.px, s.pz) } }).catch(() => null)
      if (!r) continue
      zoneT = r.zone
      if (Math.hypot(r.x - (far.ox + far.x), r.z - (far.oz + far.z)) < 40) { const b = r.gy - r.y; if (Number.isFinite(b)) worstT = Math.max(worstT, b); samplesT.push(`(${r.y.toFixed(2)} vs ${Number(r.gy).toFixed(2)})`) }
    }
    console.log(`  travel samples (keeper y vs ground): ${samplesT.slice(0, 8).join(' ')} ... last ${samplesT.slice(-3).join(' ')}`)
    ok(samplesT.length > 0, `the waymark travel landed at the far waymark (${samplesT.length} samples near it, zone ${zoneT})`)
    ok(worstT < 1, `after the travel the keeper is never under the ground (worst ${worstT.toFixed(2)} m)`)
  }
  console.log(`  errors (${errs.length}):`); for (const e of [...new Set(errs)].slice(0, 15)) console.log('   ', e)
} catch (e) { fails.push('crash: ' + String(e).slice(0, 300)); console.log('  CRASH', e) }
await br.close()
console.log(`\n${pass} ok · ${fails.length} fail`); for (const f of fails) console.log('  ✗', f)
process.exit(fails.length ? 1 : 0)
