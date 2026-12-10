// ── BETA M525 s2 (world-M525look 12-10): THE LOOK, one painted Brightstead street, BEFORE vs AFTER, on prod ─────────────────────
// s1's looks stood 150 m off the plaza on a square, so nothing read as a street. This stands ON a painted street of Alex's city near
// the real plaza (settlement-gates.ts BRIGHTSTEAD_AT -425,-7) and takes the same two frames in two legs of ONE run:
//   BEFORE = prod with the M525 keep-out cut out of the page's own bundle (request interception: pathKeepOut's first read of the paint
//            layer becomes null, so it hands the old keep-out back, = the pre-929cb247b Wilds). The leg DIES if the patch never applied.
//   AFTER  = prod as shipped.
// The spot: in BEFORE, the on-paint tree (within 1.5 m of a painted path cell) with the most on-paint neighbours inside 25 m, within
// 160 m of the plaza; the camera stands 18 m off it on painted ground (the direction whose whole sight line is paint), facing it.
// ASSERTS:  M  the bundle patch applied (>= 1 chunk) in BEFORE and not in AFTER
//           A  BEFORE has >= 1 tree on paint near the spot (non-vacuous) and AFTER has 0 trees on paint within 60 m of it
//           F  (the spill question) AFTER: 0 lot-city buildings (footprint + wings, __city.footprints) on a painted path cell, city-wide
// READ: per leg the trees on / off paint within 60 m, the city's building count, F in BEFORE too.
// LOOKS (into --out): {before,after}-street.jpg (eye height) + {before,after}-above.jpg (lifted 40 m, looking down the same way).
// Wilds = EliteDesk only:  tools/edesk-check.sh scripts/m525-street-look.mts [--url https://ather.games] [--out docs/looks/m525-s2-2026-12-10]
import puppeteer, { type Page } from 'puppeteer-core'
import { mkdirSync } from 'fs'
import { dismissStartCard } from './lib/start-card.mts'
import { wildsAt } from './lib/wilds-tp.mts'
import { installGameClock, waitFor } from './lib/game-time.mts'
import { measureStrips, type Fp } from './lib/m502-strips.mts'
const flag = (n: string, d: string) => { const i = process.argv.indexOf(n); return i > 0 ? process.argv[i + 1] : d }
const url = flag('--url', 'https://ather.games').replace(/\/$/, '')
const out = flag('--out', 'docs/looks/m525-s2-2026-12-10'); mkdirSync(out, { recursive: true })
const MARGIN = 1.5, CELL = 2, PLAZA = { x: -425, z: -7 }, PICK_R = 160, NEAR_R = 60, BACK = 18
const sleep = (ms: number) => new Promise(r => setTimeout(r, ms))
const fails: string[] = []; const ok = (c: boolean, m: string) => { console.log(c ? '  ok  ' : '  FAIL', m); if (!c) fails.push(m) }
const errs: string[] = []
const TUT = { v: 1, live: false, greg: { welcome: true, moglins: true, spirits: true, wilds: true }, heard: ['otto', 'tess', 'bonn', 'fennel'], gifts: ['grimoire', 'spike', 'pruner', 'seeds', 'bait', 'rinquest'], b2: 'accepted', baitDay: null }
// pathKeepOut minified: function E(e,t,n=1.5){let r=e();return r&&Object.keys(r).some(...)?(...):t}  -> let r=null (hands `t` back)
const KEEP_RE = /(function [\w$]+\([\w$]+,[\w$]+,[\w$]+=1\.5\)\{let ([\w$]+)=)[\w$]+\(\);return \2&&Object\.keys\(\2\)\.some\(/g

const ed = await (await fetch(`${url}/shimmer/open/wilds-edits?map=ather2`, { cache: 'no-store' } as RequestInit)).json() as { gpaint?: Record<string, number> }
const path = new Set<string>(); for (const [k, v] of Object.entries(ed.gpaint ?? {})) if ((v >> 4) & 15) path.add(k)
console.log(`  READING published paint: ${path.size} path cells`)
const cellOf = (v: number) => Math.floor(v / CELL)
const onPaint = (x: number, z: number) => path.has(`${cellOf(x)}_${cellOf(z)}`)
function pathDist(x: number, z: number, r: number): number {
  let best = Infinity
  for (let j = cellOf(z - r); j <= cellOf(z + r); j++) for (let i = cellOf(x - r); i <= cellOf(x + r); i++) {
    if (!path.has(`${i}_${j}`)) continue
    best = Math.min(best, Math.hypot(Math.max(i * CELL - x, 0, x - (i + 1) * CELL), Math.max(j * CELL - z, 0, z - (j + 1) * CELL)))
  }
  return best
}
const near = (t: { x: number; z: number }) => pathDist(t.x, t.z, MARGIN) <= MARGIN
type T = { id: string; x: number; z: number }

const glArgs = ['--use-gl=angle', '--use-angle=gl-egl', '--ignore-gpu-blocklist', '--enable-gpu-rasterization']
const glEnv = { ...process.env, GALLIUM_DRIVER: 'd3d12', LD_LIBRARY_PATH: ['/usr/lib/wsl/lib', process.env.LD_LIBRARY_PATH].filter(Boolean).join(':') }
const br = await puppeteer.launch({ env: glEnv as Record<string, string>, protocolTimeout: 600000, executablePath: process.env.CHROME ?? '/usr/bin/chromium-browser', args: ['--no-sandbox', '--disable-dev-shm-usage', '--mute-audio', ...glArgs] })
let spot: { x: number; z: number; cx: number; cz: number; yaw: number } | null = null

async function leg(tag: 'before' | 'after') {
  const ctx = await br.createBrowserContext(), p = await ctx.newPage()
  let patched = 0
  p.on('pageerror', e => errs.push(`${tag}: ${String(e).slice(0, 200)}`))
  await p.setViewport({ width: 1280, height: 800 })
  if (tag === 'before') {
    await p.setRequestInterception(true)
    p.on('request', async (rq: any) => {
      const u = rq.url() as string
      if (!/\/_next\/static\/chunks\/.*\.js(\?|$)/.test(u)) { void rq.continue(); return }
      try {
        const r = await fetch(u), body = await r.text()
        const nb = body.replace(KEEP_RE, (_m: string, head: string, v: string) => { patched++; return `${head}null;return ${v}&&Object.keys(${v}).some(` })
        void rq.respond({ status: r.status, contentType: r.headers.get('content-type') ?? 'application/javascript', body: nb })
      } catch { void rq.continue() }
    })
  }
  await p.evaluateOnNewDocument('window.__name = (f) => f')
  await p.evaluateOnNewDocument((tut: unknown) => { localStorage.setItem('ather:shimmer:birthRune', 'star'); localStorage.setItem('open.tutorial.v1', JSON.stringify(tut)) }, TUT)
  const clk = await installGameClock(p)
  await p.goto(`${url}/shimmer/open/ather?spine=0&hour=11&home=1`, { waitUntil: 'load', timeout: 240000 })
  await p.waitForFunction(() => !!(window as any).__ather?.state, { timeout: 240000 }); await sleep(3000)
  await dismissStartCard(p, 30000).catch(() => false)
  ok(tag === 'before' ? patched >= 1 : patched === 0, `M (${tag}): the keep-out patch applied in ${patched} chunk(s) (${tag === 'before' ? '>= 1' : '0'})`)
  if (tag === 'before' && !patched) { await ctx.close(); return }
  const treesAt = async (x: number, z: number, r: number) => ((await p.evaluate((x: number, z: number, r: number) => ((window as any).__wildsNodes?.(x, z, r)?.trees ?? []) as T[], x, z, r)) as T[]).filter(t => Math.hypot(t.x - x, t.z - z) <= r)
  if (!spot) {
    await wildsAt(p, PLAZA.x, PLAZA.z, { pin: true, settle: 8000 })
    await waitFor(clk, async () => (await treesAt(PLAZA.x, PLAZA.z, PICK_R)).length > 0, { gameS: 20, capRealS: 180 }).catch(() => null)
    await sleep(3000)
    const on = (await treesAt(PLAZA.x, PLAZA.z, PICK_R)).filter(near)
    console.log(`  READING ${tag} pick: ${on.length} trees on/within ${MARGIN} m of paint within ${PICK_R} m of the plaza`)
    let best: { t: T; n: number; yaw: number } | null = null
    for (const t of on) {
      const n = on.filter(q => Math.hypot(q.x - t.x, q.z - t.z) <= 25).length
      // a camera spot BACK m off on paint, the whole sight line painted
      for (let k = 0; k < 16; k++) {
        const yaw = k * Math.PI / 8, cx = t.x + Math.sin(yaw) * BACK, cz = t.z + Math.cos(yaw) * BACK
        let line = true; for (let s = 2; s <= BACK; s += 1) if (!onPaint(t.x + Math.sin(yaw) * s, t.z + Math.cos(yaw) * s)) { line = false; break }
        if (line && onPaint(cx, cz) && (!best || n > best.n)) best = { t, n, yaw }
      }
    }
    if (!best) { ok(false, `A (${tag}): no on-paint tree near the plaza with a painted sight line (vacuous)`); await ctx.close(); return }
    spot = { x: best.t.x, z: best.t.z, yaw: best.yaw, cx: best.t.x + Math.sin(best.yaw) * BACK, cz: best.t.z + Math.cos(best.yaw) * BACK }
    console.log(`  SPOT tree ${best.t.id} (${spot.x.toFixed(1)}, ${spot.z.toFixed(1)}), ${best.n} on-paint trees within 25 m; camera (${spot.cx.toFixed(1)}, ${spot.cz.toFixed(1)}) yaw ${spot.yaw.toFixed(3)}`)
  }
  const s = spot!
  await wildsAt(p, s.cx, s.cz, { pin: true, yaw: s.yaw, settle: 8000 })
  await waitFor(clk, async () => (await treesAt(s.x, s.z, NEAR_R)).length > 0, { gameS: 20, capRealS: 180 }).catch(() => null)
  await waitFor(clk, () => p.evaluate(() => ((window as any).__city?.buildings ?? 0) > 0), { gameS: 30, capRealS: 240 }).catch(() => null)
  await sleep(3000)
  const ts = await treesAt(s.x, s.z, NEAR_R), onN = ts.filter(near).length
  const st = await p.evaluate(() => { const g = (window as any).__ather.state(); return { x: g.px ?? g.x, z: g.pz ?? g.z } }) as { x: number; z: number }
  console.log(`  READING ${tag} within ${NEAR_R} m of the spot: ${ts.length} trees, ${onN} on/within ${MARGIN} m of paint, ${ts.length - onN} off it; keeper at (${st.x?.toFixed?.(1)}, ${st.z?.toFixed?.(1)}) on paint ${onPaint(st.x, st.z)}`)
  if (tag === 'before') ok(onN >= 1, `A (before): ${onN} trees on paint near the spot (>= 1, the cut is real)`)
  else ok(onN === 0, `A (after): 0 trees on paint within ${NEAR_R} m of the spot (got ${onN})`)
  // F: the spill question, the whole lot city over the published paint
  const fp = await p.evaluate(() => ((window as any).__city?.footprints?.() ?? []) as unknown[]) as Fp[]
  const wings = await p.evaluate(() => (window as any).__city?.wings ?? 0) as number
  const rep = measureStrips(fp, (i, j) => path.has(`${i}_${j}`))
  console.log(`  READING ${tag} city: ${fp.length} buildings, ${wings} wings; on paint ${rep.fpOnPaint}, door steps on paint ${rep.stepsOnPaint}; strip p95 ${rep.p95.toFixed(2)} widest ${rep.max.toFixed(1)} (${rep.over2}/${rep.withPaint} over 2 m)`)
  if (tag === 'after') ok(fp.length > 0 && rep.fpOnPaint === 0 && rep.stepsOnPaint === 0, `F (after): 0 of ${fp.length} buildings (+${wings} wings) or door steps on a painted path cell (${rep.fpOnPaint}/${rep.stepsOnPaint})`)
  // LOOKS
  await p.evaluate((yaw: number) => (window as any).__ather.look?.(yaw, -0.12), s.yaw); await sleep(4000)
  await p.screenshot({ path: `${out}/${tag}-street.jpg`, type: 'jpeg', quality: 82 }); console.log(`  LOOK ${out}/${tag}-street.jpg`)
  const y0 = await p.evaluate(() => { const g = (window as any).__ather.state(); return g.py ?? g.y }) as number
  await p.evaluate((x: number, z: number, yw: number, y: number) => { const g = (window as any).__ather; g.pin?.(false); g.tp(x, z, yw, y); g.pin?.(true) }, s.cx + Math.sin(s.yaw) * 20, s.cz + Math.cos(s.yaw) * 20, s.yaw, y0 + 40)
  await p.evaluate((yaw: number) => (window as any).__ather.look?.(yaw, -0.8), s.yaw); await sleep(5000)
  await p.screenshot({ path: `${out}/${tag}-above.jpg`, type: 'jpeg', quality: 82 }); console.log(`  LOOK ${out}/${tag}-above.jpg`)
  await ctx.close()
}
try {
  await leg('before')
  if (spot) await leg('after')
  ok(errs.length === 0, `C: 0 page errors (${errs.length}${errs.length ? ': ' + errs.slice(0, 2).join(' | ') : ''})`)
} finally { await br.close() }
console.log(fails.length ? `FAIL ${fails.length}` : 'ALL PASS'); process.exit(fails.length ? 1 : 0)
