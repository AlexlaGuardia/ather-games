// ── BETA M509 (Alex 12-08 15:4x): AIMING DOWN SIGHTS AT A FAR HOLLOW IN THE WILDS = A LAG SPIKE. Non-owner, a fresh test keeper.
// Per case (a gun + its sight): the Wilds at Greg's waymark with ?hollowtest=1, the one Hollow shifted --far m ahead and held there,
// the keeper looking at it, the gun drawn (real R), then N ADS cycles (real right mouse down / up, pointer locked by a canvas click).
// Read in the page: every rAF interval (the frame, ms), the main renderer's shader programs (renderer.info.programs) and the prism's
// lens cost (__fpGun.lens). Per ADS: the WORST frame from right-down until 1 game s after the sights are back down, and how many
// programs compiled in it. A baseline window (no ADS, same length) first.
// PASS (per case): A the first ADS compiles 0 new programs (a first-use compile is THE hitch shape); B the first ADS's worst frame is
// within max(1.5 x the later ADS's worst, later worst + 40 ms) (no first-use spike); C 0 page errors.
// s3 (the warm moved under the arrival veil): D the worst frame in the SETTLE after the draw (0.5 game s after the gun shows,
// through the baseline) < --settle-max (250) ms, where s2's grow-to-6 put a 1083 ms frame; E the draw's own worst frame (from R
// to 0.5 game s after the gun shows) <= --draw-max (433, live e37255ee1 on the edesk). The veil each case arrived under is printed
// (__fpGun.lensWarm().veil.last: ms up, holdMs the lens held it past the stage, warmed = pipelines drawn under it).
// Waits count GAME time (lib/game-time.mts). Real GPU = the EliteDesk --gl d3d12 (mesa d3d12 / UHD 630), so the ms are that box's.
//   tools/edesk-check.sh scripts/m509-ads-spike-check.mts [--gl d3d12] [--n 4] [--far 70] [--cases lance:prism,backbone:irons,lance:prism:off]
// A case `gun:sight:off` loads with ?lenswarm=0 (the M509 pre-warm off = the old behaviour, the A/B on one build; expected to FAIL A/B).
import puppeteer, { type Page } from 'puppeteer-core'
import { dismissStartCard } from './lib/start-card.mts'
import { installGameClock, waitFor, waitGameSeconds } from './lib/game-time.mts'
const flag = (k: string, d: string) => { const i = process.argv.indexOf(k); return i > 0 ? process.argv[i + 1] : d }
const url = flag('--url', 'https://ather.games').replace(/\/$/, ''), gl = flag('--gl', 'd3d12'), N = Number(flag('--n', '4')), FAR = Number(flag('--far', '70'))
const SETTLE_MAX = Number(flag('--settle-max', '250')), DRAW_MAX = Number(flag('--draw-max', '433'))
const CASES = flag('--cases', 'lance:prism,backbone:irons').split(',').map(s => { const [gun, sight, off] = s.split(':'); return { gun, sight, off: off === 'off' } })
const sleep = (ms: number) => new Promise(r => setTimeout(r, ms))
const glArgs = gl === 'd3d12' ? ['--use-gl=angle', '--use-angle=gl-egl', '--ignore-gpu-blocklist', '--enable-gpu-rasterization'] : ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader']
const glEnv = gl === 'd3d12' ? { ...process.env, GALLIUM_DRIVER: 'd3d12', LD_LIBRARY_PATH: ['/usr/lib/wsl/lib', process.env.LD_LIBRARY_PATH].filter(Boolean).join(':') } : process.env
const fails: string[] = []; const ok = (c: boolean, m: string) => { console.log(c ? 'PASS' : 'FAIL', m); if (!c) fails.push(m) }
const errs: string[] = []
const V = [{ id: 'starter-bracelet', kind: 'bracelet', label: 'Bracelet', word: null }, { id: 'starter-glove', kind: 'glove', label: 'Glove', word: null }]
const lo = (gun: string, sight: string) => ({ v: 1, guns: [gun, 'repeater'], primary: gun, secondary: 'repeater', kael: true, vessels: V, tactical: 'starter-bracelet', signature: 'starter-glove',
  ...(sight === 'irons' ? {} : { fit: { [gun]: { sight, owned: [sight] } } }) })

// page side: a renderer catcher + a frame recorder (rAF intervals, read only)
const PAGE = `(function () {
  var w = window; if (w.__m509) return
  var hub = new EventTarget(), R = []; hub.addEventListener('observe', function (e) { var d = e.detail; if (d && d.render && d.domElement) R.push(d) })
  w.__THREE_DEVTOOLS__ = hub
  var F = [], prev = 0
  function tick(now) { if (prev) { F.push(now - prev); if (F.length > 20000) F.splice(0, 10000) } prev = now; requestAnimationFrame(tick) }
  requestAnimationFrame(tick)
  w.__m509 = {
    n: function () { return F.length },
    worst: function (from) { var m = 0; for (var i = from; i < F.length; i++) if (F[i] > m) m = F[i]; return m },
    since: function (from) { return F.slice(from) },
    programs: function () { var big = null, a = -1; for (var i = 0; i < R.length; i++) { var r = R[i], s = r.domElement && r.domElement.isConnected ? r.domElement.width * r.domElement.height : -1; if (s > a) { a = s; big = r } }
      return big && big.info && big.info.programs ? big.info.programs.length : -1 },
  }
})()`

async function runCase(c: { gun: string; sight: string; off: boolean }) {
  const ctx = await br.createBrowserContext(), p: Page = await ctx.newPage()
  await p.setViewport({ width: 1280, height: 800 })
  p.on('pageerror', e => errs.push(`${c.gun}: ${String(e).slice(0, 200)}`))
  await p.evaluateOnNewDocument('window.__name = (f) => f')
  await p.evaluateOnNewDocument(PAGE)
  await p.evaluateOnNewDocument((l: string) => { localStorage.setItem('ather:shimmer:birthRune', 'star'); localStorage.setItem('open.loadout.v1', l) }, JSON.stringify(lo(c.gun, c.sight)))
  const clk = await installGameClock(p)
  await p.goto(`${url}/shimmer/open/ather?spine=0&hour=13&waymark=greg&hollowtest=1${c.off ? '&lenswarm=0' : ''}`, { waitUntil: 'load', timeout: 400000 })
  await dismissStartCard(p, 30000).catch(() => false)
  await p.waitForFunction(() => (window as any).__ather?.zone?.() === 'wilds' && !!(window as any).__fpGun && !!(window as any).__fight?.ids, { timeout: 400000, polling: 1000 })
  await waitGameSeconds(clk, 8, { capRealS: 240 })
  const cv = await p.$('canvas'), bx = await cv?.boundingBox(); if (bx) await p.mouse.click(bx.x + bx.width / 2, bx.y + bx.height / 2)
  await sleep(600)
  const G = () => p.evaluate(() => { const g = (window as any).__fpGun; return { shown: g.shown(), key: g.key() as string, ads: g.ads() as number, lens: g.lens?.() ?? null } })
  const fD = await p.evaluate(() => (window as any).__m509.n()) as number
  for (let t = 0; t < 4; t++) { await p.keyboard.down('KeyR'); await sleep(120); await p.keyboard.up('KeyR'); if ((await waitFor(clk, async () => { const g = await G(); return g.shown && g.key.startsWith(`${c.gun}:`) }, { gameS: 4, capRealS: 60 })).ok) break }
  await waitGameSeconds(clk, 0.5, { capRealS: 60 })
  const fS = await p.evaluate(() => (window as any).__m509.n()) as number
  const veil = await p.evaluate(() => (window as any).__fpGun.lensWarm?.()?.veil ?? null)
  console.log(`  veil (arrival): ${JSON.stringify(veil)}`)
  const g0 = await G(); console.log(`  [${c.gun}:${c.sight}${c.off ? ' lenswarm=0' : ''}] drawn key=${g0.key} warm=${JSON.stringify(await p.evaluate(() => (window as any).__fpGun.lensWarm?.() ?? null))} locked=${await p.evaluate(() => !!document.pointerLockElement)}`)
  // the Hollow, FAR m ahead along the keeper's view, held there; the keeper looks at it
  const hol = await p.evaluate((far: number) => {
    const w = window as any, F = w.__fight, e = F.eye(), ids = F.ids(); if (!ids.length) return null
    const cam = { x: e.x, z: e.z }, h = ids[0], yaw = Math.atan2(h.x - cam.x, h.z - cam.z), hx = cam.x + Math.sin(yaw) * far, hz = cam.z + Math.cos(yaw) * far
    F.shift(h.id, hx, hz); F.hold(h.id, true); return { id: h.id, x: hx, z: hz }
  }, FAR)
  const aimAt = () => p.evaluate((id: number) => { const w = window as any, F = w.__fight, e = F.eye(), h = F.ids().find((o: any) => o.id === id); if (!h) return null
    const dx = h.x - e.x, dz = h.z - e.z, dy = h.y + 1.2 - e.y; w.__ather.look(Math.atan2(-dx, -dz), Math.atan2(dy, Math.hypot(dx, dz))); return Math.round(Math.hypot(dx, dz)) }, hol?.id ?? -1)
  const dist = await aimAt(); console.log(`  hollow ${JSON.stringify(hol)} at ${dist} m`)
  await waitGameSeconds(clk, 3, { capRealS: 120 })
  const W = () => p.evaluate(() => (window as any).__m509.n()) as Promise<number>
  const drawWorst = await p.evaluate((a: number[]) => { const s = (window as any).__m509.since(a[0]).slice(0, a[1] - a[0]) as number[]; return s.length ? Math.max(...s) : 0 }, [fD, fS]) as number
  console.log(`  draw (R to 0.5 game s after the gun shows): worst frame ${drawWorst.toFixed(0)} ms, warm ${JSON.stringify(await p.evaluate(() => (window as any).__fpGun.lensWarm?.() ?? null))}`)
  // baseline: the same span with no ADS
  let f0 = await W(); await waitGameSeconds(clk, 3, { capRealS: 120 })
  const base = await p.evaluate((f: number) => { const a = (window as any).__m509.since(f) as number[]; return { worst: Math.max(...a), p50: a.slice().sort((x, y) => x - y)[a.length >> 1], n: a.length } }, f0)
  console.log(`  baseline worst ${base.worst.toFixed(0)} ms p50 ${base.p50.toFixed(0)} ms (${base.n} frames)`)
  const settleWorst = await p.evaluate((f: number) => (window as any).__m509.worst(f), fS) as number
  console.log(`  settle (0.5 game s after the gun shows, through the baseline): worst frame ${settleWorst.toFixed(0)} ms`)
  const rows: { worst: number; prog: number; reached: boolean; lens: any }[] = []
  for (let i = 0; i < N; i++) {
    await aimAt()
    f0 = await W(); const pr0 = await p.evaluate(() => (window as any).__m509.programs()) as number
    await p.mouse.down({ button: 'right' })
    const reached = (await waitFor(clk, async () => (await G()).ads >= 0.99, { gameS: 3, capRealS: 120 })).ok
    await waitGameSeconds(clk, 1.5, { capRealS: 120 })
    const lens = (await G()).lens
    await p.mouse.up({ button: 'right' })
    await waitFor(clk, async () => (await G()).ads <= 0.01, { gameS: 3, capRealS: 120 })
    await waitGameSeconds(clk, 1, { capRealS: 120 })
    const r = await p.evaluate((f: number) => { const m = (window as any).__m509; return { worst: m.worst(f), prog: m.programs() } }, f0)
    rows.push({ worst: r.worst, prog: r.prog - pr0, reached, lens })
    console.log(`  ADS ${i + 1}: reached=${reached} worst frame ${r.worst.toFixed(0)} ms, programs +${r.prog - pr0} (now ${r.prog}), lens ${JSON.stringify(lens)}`)
    await waitGameSeconds(clk, 1, { capRealS: 120 })
  }
  await ctx.close()
  const later = rows.slice(1), lw = Math.max(...later.map(r => r.worst))
  const tag = `${c.gun}:${c.sight}${c.off ? ' (lenswarm=0)' : ''}`
  ok(rows.every(r => r.reached), `${tag}: every ADS reached full sights (${rows.map(r => r.reached).join(',')})`)
  ok(rows[0].prog === 0, `${tag} A: first ADS compiles 0 programs (got +${rows[0].prog}; later ${later.map(r => '+' + r.prog).join(' ')})`)
  ok(rows[0].worst <= Math.max(1.5 * lw, lw + 40), `${tag} B: first ADS worst ${rows[0].worst.toFixed(0)} ms vs later worst ${lw.toFixed(0)} ms (baseline ${base.worst.toFixed(0)} ms)`)
  ok(settleWorst < SETTLE_MAX, `${tag} D: worst frame in the settle after the draw ${settleWorst.toFixed(0)} ms < ${SETTLE_MAX} ms`)
  ok(drawWorst <= DRAW_MAX, `${tag} E: the draw's worst frame ${drawWorst.toFixed(0)} ms <= ${DRAW_MAX} ms`)
  return { tag, base, rows, drawWorst, settleWorst, veil }
}

const br = await puppeteer.launch({ env: glEnv as Record<string, string>, protocolTimeout: 900000, executablePath: process.env.CHROME ?? '/usr/bin/chromium-browser',
  args: ['--no-sandbox', '--disable-dev-shm-usage', '--mute-audio', '--window-size=1280,800', ...glArgs] })
const out: unknown[] = []
try { for (const c of CASES) out.push(await runCase(c)) } finally { await br.close() }
ok(errs.length === 0, `C: 0 page errors (${errs.length}${errs.length ? ': ' + errs.slice(0, 3).join(' | ') : ''})`)
console.log('SUMMARY', JSON.stringify(out.map((o: any) => ({ tag: o.tag, draw: Math.round(o.drawWorst), settle: Math.round(o.settleWorst), veil: o.veil?.last ?? null, base: Math.round(o.base.worst), ads: o.rows.map((r: any) => `${Math.round(r.worst)}ms/+${r.prog}`) }))))
console.log(fails.length ? `FAIL ${fails.length}` : 'ALL PASS')
process.exit(fails.length ? 1 : 0)
