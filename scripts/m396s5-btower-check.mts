// ── BETA M396 s5 (world-M396s5 12-08): BRIGHTSTEAD'S PLAZA TOWER, on prod ─────────────────────────────────────────────────────
// Alex 12-08 "tower in Brightstead?" YES: ONE graybox M360 tower (settlement-gates BRIGHTSTEAD_PLAZA_TOWER, seed bs-plaza) on the
// gate side, every keeper, v2, behind ?btower=1 (s5b: read over the +0.5 ms default-on bar). Owner-free. ASSERTS:
//   A  ?btower=1: __btower stands at (-366, -174), 52 x 44 m, every part drawn, the 'm396-btower' mesh in the scene
//   B  its footprint (+3 m) is off Alex's published painted paths (the layer the page itself reads, 2 m cells)
//   C  the keeper WALKS all round it (4 legs, 4 m out from its walls, held W, steered by look only, GAME-time stall rule)
//   D  ?city=1: no lot building meets its footprint (__city.footprints + wings), and its clear ring is among __city.reserved
//   E  the bare url (default): no __btower
//   F  0 page / shader errors
//   P  perf READ at the gate landing looking at it: drawn vs hidden (__btower.show), paired; calls / tris / frame ms quoted
//   (+ the door step READ: floor y minus the ground outside the door; under 0.5 m = walk-in)
// LOOKS into --out: a-plaza-view (from the gate landing), b-above (80 m up), c-door.
// Before M396 s5 is live: no __btower -> A FAILS. Wilds = EliteDesk only (tools/edesk-check.sh).
//   npx tsx scripts/m396s5-btower-check.mts [--url https://ather.games] [--out docs/looks/m396-s5-2026-12-08] [--pairs 4]
import puppeteer, { type Page } from 'puppeteer-core'
import { mkdirSync } from 'fs'
import { dismissStartCard } from './lib/start-card.mts'
import { wildsAt } from './lib/wilds-tp.mts'
import { installGameClock, waitFor, walkUntilNoProgress, type Clock } from './lib/game-time.mts'
const flag = (n: string, d: string) => { const i = process.argv.indexOf(n); return i > 0 ? process.argv[i + 1] : d }
const url = flag('--url', 'https://ather.games').replace(/\/$/, ''), gl = flag('--gl', 'd3d12'), PAIRS = +flag('--pairs', '4'), MS = 3000
const out = flag('--out', 'docs/looks/m396-s5-2026-12-08'); mkdirSync(out, { recursive: true })
const sleep = (ms: number) => new Promise(r => setTimeout(r, ms))
const fails: string[] = []; const ok = (c: boolean, m: string) => { console.log(c ? '  ok  ' : '  FAIL', m); if (!c) fails.push(m) }
const errs: string[] = [], shaderErrs: string[] = []
const TUT = { v: 1, live: false, greg: { welcome: true, moglins: true, spirits: true, wilds: true }, heard: ['otto', 'tess', 'bonn', 'fennel'], gifts: ['grimoire', 'spike', 'pruner', 'seeds', 'bait', 'rinquest'], b2: 'accepted', baitDay: null, m70: 'none', m70m: 'none' }
const T = { x0: -366, z0: -174, w: 52, d: 44 }, TC = { x: T.x0 + T.w / 2, z: T.z0 + T.d / 2 }
// the gate's landing (settlement-gates BRIGHTSTEAD_GATE_AT (-434,-54), GATE_OUT 6 m toward the plaza middle (-425,-7))
const GATE = { x: -434, z: -54 }, LAND = (() => { const dx = -425 - GATE.x, dz = -7 - GATE.z, l = Math.hypot(dx, dz); return { x: GATE.x + dx / l * 6, z: GATE.z + dz / l * 6 } })()
const yawTo = (a: { x: number; z: number }, b: { x: number; z: number }) => Math.atan2(a.x - b.x, a.z - b.z)   // walker fwd = (-sin, -cos)
const glArgs = gl === 'd3d12' ? ['--use-gl=angle', '--use-angle=gl-egl', '--ignore-gpu-blocklist', '--enable-gpu-rasterization'] : ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader']
const glEnv = gl === 'd3d12' ? { ...process.env, GALLIUM_DRIVER: 'd3d12', LD_LIBRARY_PATH: ['/usr/lib/wsl/lib', process.env.LD_LIBRARY_PATH].filter(Boolean).join(':') } : process.env
const br = await puppeteer.launch({ env: glEnv as Record<string, string>, protocolTimeout: 600000, executablePath: process.env.CHROME ?? '/usr/bin/chromium-browser', args: ['--no-sandbox', '--disable-dev-shm-usage', '--mute-audio', ...glArgs] })

const HOOK = () => {
  const w = window as any; w.__m396 = { calls: 0, tris: 0 }
  for (const C of [w.WebGL2RenderingContext, w.WebGLRenderingContext].filter(Boolean)) {
    const P = C.prototype
    const wrap = (k: string, n: (a: any[]) => number) => { const o = P[k]; if (o) P[k] = function (...a: any[]) { w.__m396.calls++; if (a[0] === 4) w.__m396.tris += n(a); return o.apply(this, a) } }
    wrap('drawElements', a => a[1] / 3); wrap('drawArrays', a => a[2] / 3)
    wrap('drawElementsInstanced', a => a[1] / 3 * a[4]); wrap('drawArraysInstanced', a => a[2] / 3 * a[3])
  }
}
async function open(q: string, at = LAND, yaw = yawTo(LAND, TC)) {
  const p = await (await br.createBrowserContext()).newPage()
  p.on('pageerror', e => errs.push(`${q}: ${String(e).slice(0, 200)}`))
  p.on('console', m => { if (m.type() === 'error' && /shader|WebGLProgram|program not valid|THREE\.WebGL/i.test(m.text())) shaderErrs.push(`${q}: ${m.text().slice(0, 240)}`) })
  await p.setViewport({ width: 1280, height: 800 })
  await p.evaluateOnNewDocument('window.__name = (f) => f')
  await p.evaluateOnNewDocument(HOOK)
  await p.evaluateOnNewDocument((tut: unknown) => { localStorage.setItem('ather:shimmer:birthRune', 'star'); localStorage.setItem('open.tutorial.v1', JSON.stringify(tut)) }, TUT)
  const clk = await installGameClock(p)
  await p.goto(`${url}/shimmer/open/ather?spine=0&hour=11&home=1${q}`, { waitUntil: 'load', timeout: 240000 })
  await p.waitForFunction(() => !!(window as any).__ather?.state, { timeout: 240000 }); await sleep(3000)
  await dismissStartCard(p, 30000).catch(() => false)
  await wildsAt(p, at.x, at.z, { yaw, pin: true, log: true, settle: 15000 })
  await p.evaluate(() => { setInterval(() => window.dispatchEvent(new MouseEvent('mousemove', { movementX: 1 } as MouseEventInit)), 2000) })   // hold the idle camera off
  return { p, clk }
}
const look = (p: Page, y: number, pt: number) => p.evaluate((y: number, pt: number) => (window as any).__ather.look?.(y, pt), y, pt)
const frames = (p: Page, ms: number) => p.evaluate((ms: number) => new Promise<[number, number, number]>(res => { const w = window as any, c0 = w.__m396.calls, t0r = w.__m396.tris; let n = 0; const t0 = performance.now(); const f = () => { n++; if (performance.now() - t0 < ms) requestAnimationFrame(f); else res([(performance.now() - t0) / n, (w.__m396.calls - c0) / n, (w.__m396.tris - t0r) / n]) }; requestAnimationFrame(f) }), ms)
const med = (a: number[]) => { const b = a.slice().sort((x, y) => x - y), m = b.length >> 1; return b.length % 2 ? b[m] : (b[m - 1] + b[m]) / 2 }
const pos = (p: Page) => p.evaluate(() => { const s = (window as any).__ather.state(); return { x: s.px ?? s.x, z: s.pz ?? s.z, y: s.py ?? s.y } }) as Promise<{ x: number; z: number; y: number }>
/** walk (held W, look steered at the target each poll) from where the keeper stands to `to`; GAME-time stall rule */
async function walkTo(p: Page, clk: Clock, to: { x: number; z: number }) {
  await p.keyboard.down('KeyW')
  const steer = setInterval(() => { pos(p).then(s => look(p, yawTo(s, to), -0.1)).catch(() => {}) }, 400)
  try {
    return await walkUntilNoProgress(clk, { dist: async () => { const s = await pos(p); return Math.hypot(s.x - to.x, s.z - to.z) }, done: async () => { const s = await pos(p); return Math.hypot(s.x - to.x, s.z - to.z) < 2.5 }, stallGameS: 12, capRealS: 420 })
  } finally { clearInterval(steer); await p.keyboard.up('KeyW') }
}

try {
  // ── A/B/C/P: ?btower=1 ──
  {
    const { p, clk } = await open('&btower=1')
    const w = await waitFor(clk, () => p.evaluate(() => !!(window as any).__btower), { gameS: 30, capRealS: 240 })
    const t = await p.evaluate(() => { const t = (window as any).__btower, sc = (window as any).__ather?.scene?.(); return t ? { seed: t.seed, x0: t.x0, z0: t.z0, w: t.w, d: t.d, y: t.y, floors: t.floors, layouts: t.layouts, roofY: t.roofY, parts: t.parts, drawn: t.drawn(), mesh: !!sc?.getObjectByName?.('m396-btower'), sceneProbe: !!sc, route0: t.route[0], door: t.route[1] } : null }) as any
    console.log('  READING __btower:', JSON.stringify(t), `(waited ${w.gameS.toFixed(1)} game s)`)
    ok(!!t && t.seed === 'bs-plaza' && t.x0 === T.x0 && t.z0 === T.z0 && t.w === T.w && t.d === T.d, `A: the plaza tower stands at (${t?.x0}, ${t?.z0}), ${t?.w} x ${t?.d} m, ${t?.floors} floors (${(t?.layouts ?? []).join('/')})`)
    ok(!!t && t.parts > 500 && t.drawn === t.parts && (!t.sceneProbe || t.mesh), `A: all ${t?.parts} parts drawn (${t?.drawn}), mesh in scene ${t?.mesh} (scene probe ${t?.sceneProbe})`)
    const pb = await p.evaluate(async (T: { x0: number; z0: number; w: number; d: number }) => {
      const r = await fetch('/shimmer/open/wilds-edits?map=ather2', { cache: 'no-store' }); const g = (await r.json()).gpaint ?? {}
      let cells = 0, hits = 0
      for (let i = Math.floor((T.x0 - 3) / 2); i <= Math.floor((T.x0 + T.w + 3) / 2); i++) for (let k = Math.floor((T.z0 - 3) / 2); k <= Math.floor((T.z0 + T.d + 3) / 2); k++) { cells++; const v = g[`${i}_${k}`]; if (v && ((v >> 4) & 15)) hits++ }
      return { cells, hits, layer: Object.keys(g).length }
    }, T) as { cells: number; hits: number; layer: number }
    ok(pb.layer > 0 && pb.hits === 0, `B: 0 painted path cells under the tower + 3 m (${pb.hits} of ${pb.cells} 2 m cells; layer ${pb.layer})`)
    // LOOK a: the plaza view from the gate landing
    await look(p, yawTo(LAND, TC), 0.05); await sleep(3000)
    await p.screenshot({ path: `${out}/a-plaza-view.png` })
    // P: perf at the gate landing, drawn vs hidden, paired (order flipped every pair)
    const on: number[][] = [], off: number[][] = [], dms: number[] = []
    for (let r = 0; r < PAIRS; r++) {
      const pr: Record<string, number[]> = {}
      for (const show of r % 2 ? [false, true] : [true, false]) {
        await p.evaluate((v: boolean) => (window as any).__btower.show(v), show); await look(p, yawTo(LAND, TC), 0.05); await sleep(900)
        pr[String(show)] = await frames(p, MS)
      }
      on.push(pr.true); off.push(pr.false); dms.push(pr.true[0] - pr.false[0])
    }
    await p.evaluate(() => (window as any).__btower.show(true))
    const col = (a: number[][], i: number) => med(a.map(x => x[i]))
    console.log(`  READING P perf at the gate landing (${PAIRS} pairs): DRAWN ${col(on, 0).toFixed(1)} ms, ${col(on, 1).toFixed(0)} calls, ${(col(on, 2) / 1000).toFixed(0)}k tris / HIDDEN ${col(off, 0).toFixed(1)} ms, ${col(off, 1).toFixed(0)} calls, ${(col(off, 2) / 1000).toFixed(0)}k tris; frame delta median ${med(dms) >= 0 ? '+' : ''}${med(dms).toFixed(2)} ms (pairs ${dms.map(x => (x >= 0 ? '+' : '') + x.toFixed(2)).join(' ')}) vs the +0.5 ms bar`)
    console.log(`  READING P shadow reach now: ${await p.evaluate(() => (window as any).__btower.shadowR?.())} m, receiving ${await p.evaluate(() => (window as any).__btower.shadowOn?.())}`)
    // P': the same pairs with the shadow reach off (Infinity = cast + receive always, the 1st deploy's default): READ only
    if (await p.evaluate(() => !!(window as any).__btower.shadowR)) {
      const r0 = await p.evaluate(() => (window as any).__btower.shadowR()) as number
      await p.evaluate(() => (window as any).__btower.shadowR(Infinity))
      const vd: number[] = []
      for (let r = 0; r < 2; r++) {
        const pr: Record<string, number[]> = {}
        for (const show of r % 2 ? [false, true] : [true, false]) { await p.evaluate((v: boolean) => (window as any).__btower.show(v), show); await look(p, yawTo(LAND, TC), 0.05); await sleep(900); pr[String(show)] = await frames(p, MS) }
        vd.push(pr.true[0] - pr.false[0])
      }
      await p.evaluate((r: number) => { const t = (window as any).__btower; t.shadowR(r); t.show(true) }, r0)
      console.log(`  READING P' shadow always (Infinity): delta ${vd.map(x => (x >= 0 ? '+' : '') + x.toFixed(2)).join(' ')} ms`)
    }
    ok(col(on, 1) > col(off, 1), `P: drawn adds calls over hidden (+${(col(on, 1) - col(off, 1)).toFixed(0)} calls, +${((col(on, 2) - col(off, 2)) / 1000).toFixed(0)}k tris)`)
    // LOOK b: above, 80 m up south-west of it, looking down at it and the plaza
    await p.evaluate((x: number, z: number, yw: number, y: number) => { const g = (window as any).__ather; g.pin?.(false); g.tp(x, z, yw, y); g.pin?.(true) }, TC.x - 70, TC.z + 70, yawTo({ x: TC.x - 70, z: TC.z + 70 }, TC), (t?.y ?? 0) + 80)
    await look(p, yawTo({ x: TC.x - 70, z: TC.z + 70 }, TC), -0.7); await sleep(4000)
    await p.screenshot({ path: `${out}/b-above.png` })
    // door: the ground outside the door vs the ground floor (READ: under 0.5 m = a walk-in step)
    if (t?.route0) {
      const gd = await p.evaluate((x: number, z: number) => (window as any).__ather.ground?.(x, z), t.route0.x, t.route0.z) as number
      console.log(`  READING door: floor y ${t.y} vs ground outside ${Number(gd).toFixed(2)} = step ${(t.y - gd).toFixed(2)} m (${t.y - gd < 0.5 ? 'walk-in' : 'a step up: outside only'})`)
      await p.evaluate((x: number, z: number, yw: number) => { const g = (window as any).__ather; g.pin?.(false); g.tp(x, z, yw) }, t.route0.x, t.route0.z - 10, yawTo({ x: t.route0.x, z: t.route0.z - 10 }, t.route0))
      await sleep(3000); await look(p, yawTo({ x: t.route0.x, z: t.route0.z - 10 }, t.route0), 0.1); await sleep(1500)
      await p.screenshot({ path: `${out}/c-door.png` })
    }
    // C: walk all round it, 4 m out from its walls, corner to corner (the keeper set down at the first corner, then only W)
    const O = 4, C4 = [{ x: T.x0 - O, z: T.z0 - O }, { x: T.x0 + T.w + O, z: T.z0 - O }, { x: T.x0 + T.w + O, z: T.z0 + T.d + O }, { x: T.x0 - O, z: T.z0 + T.d + O }]
    await p.evaluate((x: number, z: number, yw: number) => { const g = (window as any).__ather; g.pin?.(false); g.tp(x, z, yw) }, C4[0].x, C4[0].z, yawTo(C4[0], C4[1]))
    await sleep(3000)
    const legs: string[] = []; let legsOk = 0
    for (let k = 0; k < 4; k++) {
      const r = await walkTo(p, clk, C4[(k + 1) % 4])
      legs.push(`${k}:${r.ok ? 'ok' : r.why} best ${r.best.toFixed(1)} m in ${r.gameS.toFixed(1)} game s`)
      if (r.ok) legsOk++
      else { const n = C4[(k + 1) % 4]; await p.evaluate((x: number, z: number) => (window as any).__ather.tp(x, z), n.x, n.z); await sleep(2000) }
    }
    console.log(`  READING walk round: ${legs.join(' | ')}`)
    ok(legsOk === 4, `C: the keeper walks all round the tower, 4 m out (${legsOk}/4 legs)`)
    await p.close()
  }
  // ── D: ?city=1 lots skip it ──
  {
    const { p, clk } = await open('&city=1&btower=1')
    await waitFor(clk, () => p.evaluate(() => ((window as any).__city?.buildings ?? 0) > 0 && !!(window as any).__btower), { gameS: 30, capRealS: 240 })
    await sleep(5000)
    const d = await p.evaluate((T: { x0: number; z0: number; w: number; d: number }) => {
      const c = (window as any).__city; if (!c) return null
      const meets = (q: number[]) => q[0] < T.x0 + T.w && q[2] > T.x0 && q[1] < T.z0 + T.d && q[3] > T.z0
      const fp: any[] = c.footprints?.() ?? []
      const hit = fp.filter(f => [f.slice(0, 4), ...((f[9] as number[][]) ?? [])].some(meets)).length
      const ring = (c.reserved?.circles ?? []).some((q: any) => Math.abs(q.x - (T.x0 + T.w / 2)) < 0.5 && Math.abs(q.z - (T.z0 + T.d / 2)) < 0.5 && q.r >= Math.hypot(T.w, T.d) / 2)
      return { n: fp.length, hit, ring }
    }, T) as { n: number; hit: number; ring: boolean } | null
    console.log('  READING ?city=1:', JSON.stringify(d))
    ok(!!d && d.n > 0 && d.hit === 0 && d.ring, `D: ?city=1 ${d?.n} lot buildings, ${d?.hit} meet the tower; its clear ring reserved ${d?.ring}`)
    await p.close()
  }
  // ── E: the bare url ──
  {
    const { p, clk } = await open('')
    await waitFor(clk, () => false, { gameS: 8, capRealS: 60 })
    const e = await p.evaluate(() => !!(window as any).__btower)
    ok(!e, `E: the bare url stands no plaza tower (__btower ${e})`)
    await p.close()
  }
} catch (e) { ok(false, `crashed ${String(e).slice(0, 300)}`) }
ok(errs.length + shaderErrs.length === 0, `F: 0 page / shader errors (${errs.length} / ${shaderErrs.length}) ${[...errs, ...shaderErrs].slice(0, 2).join(' | ')}`)
await br.close()
console.log(`m396s5-btower-check: ${fails.length ? 'FAIL ' + fails.length : 'ALL PASS'}`)
process.exit(fails.length ? 1 : 0)
