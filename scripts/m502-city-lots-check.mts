// ── BETA M502 s1 (world-M502s1 12-08): THE CITY ON PAINTED LOTS, on prod ───────────────────────────────────────────────────────
// ?city=1 stands graybox buildings on Brightstead's lots = the unpainted blocks between Alex's PUBLISHED painted streets (city.ts
// paintedLots / buildLotCity). This check stands at Brightstead's painted plaza (-510, 125) and ASSERTS:
//   A  ?city=1: N > 0 buildings stand (__city.buildings, drawn), the lot city (no maze: __city.lots)
//   B  0 buildings overlap a painted path cell: every building footprint (__city.footprints) is sampled cell by cell (2 m) against the
//      published paint layer the page itself reads (/shimmer/open/wilds-edits?map=ather2, gpaint path cells), and the page's comic
//      ground draws that layer (__groundPaint.cells > 0)
//   C  (M502 s6, Alex 12-08: on for everyone) the bare url (default) stands the lot city (__city.lots, buildings drawn, the
//      'm502-city' group visible = __city.drawn() > 0); ?city=0 stands none: no __city (the __ather.scene probe is blind: read only)
//   D  perf, same page: the city drawn vs hidden (__city.hide), PAIRED rounds (camera re-aimed, idle camera held off), GL draw
//      calls + triangles per frame and frame ms READ (calls/tris quoted; the frame median of pair deltas is read, not asserted)
//   E  0 page / shader errors on both legs
//   s2 (world-M502s2 12-08, the TIDY + PERF slice):
//   F  0 footprints AND wings on paint, 0 door steps on paint (scripts/lib/m502-strips.mts over the published layer)
//   G  the strip: every face onto a street cell measured to the paint (the widest + p95 quoted); ASSERT p95 of the non-door faces
//      <= 1 m (s1 left up to 8 m: the 8 m snap) and their widest READ; door fronts quoted apart (a stoop by the steps)
//   H  0 overlaps with what already stands: no footprint / wing on a reserved circle or rect (settlements, champions, zone builds)
//      AND, stood at each settlement in the ring (its houses loaded), 0 footprints / wings meet a live solid (__city.overlapsLive)
//   D' the perf delta is READ against the +2 ms target (reported, never a pass by itself); LOD tally (__city.lod) read
// LOOKS: above view (the keeper lifted 70 m over the plaza, looking down) + street level, into --out.
// Before M502 s1 is live: no __city on ?city=1 -> A FAILS. Wilds = EliteDesk only (tools/edesk-check.sh).
//   npx tsx scripts/m502-city-lots-check.mts [--url https://ather.games] [--out docs/looks/m502-s1-2026-12-08] [--pairs 4] [--gl d3d12|swiftshader]
import puppeteer, { type Page } from 'puppeteer-core'
import { mkdirSync } from 'fs'
import { dismissStartCard } from './lib/start-card.mts'
import { wildsAt } from './lib/wilds-tp.mts'
import { installGameClock, waitFor } from './lib/game-time.mts'
import { measureStrips, type Fp } from './lib/m502-strips.mts'
const flag = (n: string, d: string) => { const i = process.argv.indexOf(n); return i > 0 ? process.argv[i + 1] : d }
const url = flag('--url', 'https://ather.games').replace(/\/$/, ''), gl = flag('--gl', 'd3d12'), PAIRS = +flag('--pairs', '4'), MS = 3000
const out = flag('--out', 'docs/looks/m502-s3-2026-12-08'); mkdirSync(out, { recursive: true })
const sleep = (ms: number) => new Promise(r => setTimeout(r, ms))
const fails: string[] = []; const ok = (c: boolean, m: string) => { console.log(c ? '  ok  ' : '  FAIL', m); if (!c) fails.push(m) }
const errs: string[] = [], shaderErrs: string[] = []
const TUT = { v: 1, live: false, greg: { welcome: true, moglins: true, spirits: true, wilds: true }, heard: ['otto', 'tess', 'bonn', 'fennel'], gifts: ['grimoire', 'spike', 'pruner', 'seeds', 'bait', 'rinquest'], b2: 'accepted', baitDay: null, m70: 'none', m70m: 'none' }
const PLAZA = { x: -510, z: 125 }, YAW = 0.6
const glArgs = gl === 'd3d12' ? ['--use-gl=angle', '--use-angle=gl-egl', '--ignore-gpu-blocklist', '--enable-gpu-rasterization'] : ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader']
const glEnv = gl === 'd3d12' ? { ...process.env, GALLIUM_DRIVER: 'd3d12', LD_LIBRARY_PATH: ['/usr/lib/wsl/lib', process.env.LD_LIBRARY_PATH].filter(Boolean).join(':') } : process.env
const br = await puppeteer.launch({ env: glEnv as Record<string, string>, protocolTimeout: 600000, executablePath: process.env.CHROME ?? '/usr/bin/chromium-browser', args: ['--no-sandbox', '--disable-dev-shm-usage', '--mute-audio', ...glArgs] })

/** GL hook before any page script: draw calls + triangles (TRIANGLES mode, instanced x count) */
const HOOK = () => {
  const w = window as any; w.__m502 = { calls: 0, tris: 0 }
  for (const C of [w.WebGL2RenderingContext, w.WebGLRenderingContext].filter(Boolean)) {
    const P = C.prototype
    const wrap = (k: string, n: (a: any[]) => number) => { const o = P[k]; if (o) P[k] = function (...a: any[]) { w.__m502.calls++; if (a[0] === 4) w.__m502.tris += n(a); return o.apply(this, a) } }
    wrap('drawElements', a => a[1] / 3); wrap('drawArrays', a => a[2] / 3)
    wrap('drawElementsInstanced', a => a[1] / 3 * a[4]); wrap('drawArraysInstanced', a => a[2] / 3 * a[3])
  }
}
async function open(q: string) {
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
  await wildsAt(p, PLAZA.x, PLAZA.z, { yaw: YAW, pin: true, log: true, settle: 15000 })
  await p.evaluate(() => { setInterval(() => window.dispatchEvent(new MouseEvent('mousemove', { movementX: 1 } as MouseEventInit)), 2000) })   // hold the idle camera off
  return { p, clk }
}
const look = (p: Page, y: number, pt: number) => p.evaluate((y: number, pt: number) => (window as any).__ather.look?.(y, pt), y, pt)
/** frame ms, calls/frame, tris/frame over ms of rAF */
const frames = (p: Page, ms: number) => p.evaluate((ms: number) => new Promise<[number, number, number]>(res => { const w = window as any, c0 = w.__m502.calls, t0r = w.__m502.tris; let n = 0; const t0 = performance.now(); const f = () => { n++; if (performance.now() - t0 < ms) requestAnimationFrame(f); else res([(performance.now() - t0) / n, (w.__m502.calls - c0) / n, (w.__m502.tris - t0r) / n]) }; requestAnimationFrame(f) }), ms)
const med = (a: number[]) => { const b = a.slice().sort((x, y) => x - y), m = b.length >> 1; return b.length % 2 ? b[m] : (b[m - 1] + b[m]) / 2 }

try {
  // ── A/B/D: ?city=1 ──
  {
    const { p, clk } = await open('&city=1')
    const w = await waitFor(clk, () => p.evaluate(() => ((window as any).__city?.buildings ?? 0) > 0), { gameS: 30, capRealS: 240 })
    // the city rebuilds as its tiles stream in: let it settle, then read
    await sleep(5000)
    const c = await p.evaluate(() => { const c = (window as any).__city; return c ? { lots: c.lots, buildings: c.buildings, enterable: c.enterable, storeys: c.storeys, parts: c.parts, chunks: c.chunks, streets: c.streets, lotCells: c.lotCells, yards: c.yards, drawn: c.drawn() } : null }) as any
    console.log('  READING ?city=1 city:', JSON.stringify(c), `(waited ${w.gameS.toFixed(1)} game s)`)
    ok(!!c && c.lots === true && c.buildings > 0 && c.drawn > 0, `?city=1 at the plaza: ${c?.buildings} buildings stand on the painted lots (${c?.enterable} enterable, ${c?.parts} parts in ${c?.chunks} chunks drawn)`)
    const gp = await p.evaluate(() => (window as any).__groundPaint?.cells ?? 0)
    const hit = await p.evaluate(async () => {
      const r = await fetch('/shimmer/open/wilds-edits?map=ather2', { cache: 'no-store' }); const j = await r.json(); const g = j.gpaint ?? {}
      const fp: number[][] = (window as any).__city?.footprints?.() ?? []
      let cells = 0, hits = 0; const bad: number[][] = []
      for (const [x0, z0, x1, z1] of fp) {
        let h = 0
        for (let i = Math.floor((x0 + 1e-6) / 2); i <= Math.floor((x1 - 1e-6) / 2); i++) for (let k = Math.floor((z0 + 1e-6) / 2); k <= Math.floor((z1 - 1e-6) / 2); k++) { cells++; const v = g[`${i}_${k}`]; if (v && ((v >> 4) & 15)) h++ }
        if (h) { hits++; if (bad.length < 3) bad.push([x0, z0, x1, z1]) }
      }
      return { n: fp.length, cells, hits, bad, layer: Object.keys(g).length }
    }) as any
    console.log('  READING footprint sample:', JSON.stringify(hit))
    ok(gp > 0 && hit.layer > 0, `the page draws the published paint (${gp} cells; layer ${hit.layer})`)
    ok(hit.n === c?.buildings && hit.n > 0 && hit.hits === 0, `0 of ${hit.n} building footprints overlap a painted path cell (${hit.cells} 2 m cells sampled) ${JSON.stringify(hit.bad)}`)
    // F/G/H (s2): the fit, from the outside: the page's footprints + wings over the published layer
    const fx = await p.evaluate(async () => {
      const r = await fetch('/shimmer/open/wilds-edits?map=ather2', { cache: 'no-store' }); const j = await r.json()
      const keys = Object.entries(j.gpaint ?? {}).filter(([, v]) => ((v as number) >> 4) & 15).map(([k]) => k)
      const c = (window as any).__city
      return { keys, fp: c?.footprints?.() ?? [], reserved: c?.reserved ?? null, wings: c?.wings ?? 0 }
    }) as { keys: string[]; fp: Fp[]; reserved: { circles: { x: number; z: number; r: number }[]; rects: { x0: number; z0: number; x1: number; z1: number }[] } | null; wings: number }
    const pset = new Set(fx.keys), paintAt = (i: number, j: number) => pset.has(`${i}_${j}`)
    const all = measureStrips(fx.fp, paintAt)
    const noDoor = measureStrips(fx.fp.map(f => { const g = f.slice(); g[8] = String(f[8] ?? '').replace(String(f[6] ?? '#'), ''); return g }), paintAt)
    console.log('  READING strips all street faces:', JSON.stringify(all))
    console.log('  READING strips non-door faces:', JSON.stringify(noDoor))
    ok(fx.fp.length > 0 && all.fpOnPaint === 0, `F: 0 of ${fx.fp.length} buildings (main footprint + ${fx.wings} wings) on a painted path cell (${all.fpOnPaint})`)
    ok(all.stepsOnPaint === 0, `F: 0 door steps on a painted path cell (${all.stepsOnPaint})`)
    ok(noDoor.withPaint > 100 && noDoor.p95 <= 1, `G: the strip, non-door street faces: p95 ${noDoor.p95.toFixed(2)} m <= 1 (widest ${noDoor.max.toFixed(1)} m, ${noDoor.over2}/${noDoor.withPaint} over 2 m); door fronts too: p95 ${all.p95.toFixed(2)} widest ${all.max.toFixed(1)} (${all.over2}/${all.withPaint} over 2 m)`)
    const R = fx.reserved, hitR = (q: number[]) => !!R && (R.circles.some(c => { const dx = Math.max(q[0] - c.x, 0, c.x - q[2]), dz = Math.max(q[1] - c.z, 0, c.z - q[3]); return dx * dx + dz * dz < c.r * c.r }) || R.rects.some(r => r.x0 < q[2] && r.x1 > q[0] && r.z0 < q[3] && r.z1 > q[1]))
    const onRes = fx.fp.filter(f => [f.slice(0, 4) as number[], ...((f[9] as unknown as number[][]) ?? [])].some(hitR)).length
    ok(!!R && R.circles.length >= 3 && onRes === 0, `H: 0 buildings on reserved land (${R?.circles.length} circles, ${R?.rects.length} zone rects; ${onRes} on them)`)
    const settlements = (R?.circles ?? []).filter(c => c.r === 44)   // city.ts LOT_CITY_SETTLEMENT_R
    console.log('  READING settlement circles:', JSON.stringify(settlements.map(c => [Math.round(c.x), Math.round(c.z)])))
    // LOOKS: street level, then above
    await look(p, YAW, -0.12); await sleep(2500)
    await p.screenshot({ path: `${out}/b-street-level-city1.png` })
    // D: perf same page, drawn vs hidden, paired (order flipped every pair), street level
    const on: number[][] = [], off: number[][] = [], dms: number[] = []
    for (let r = 0; r < PAIRS; r++) {
      const pr: Record<string, number[]> = {}
      for (const hide of r % 2 ? [true, false] : [false, true]) {
        await p.evaluate((v: boolean) => (window as any).__city.hide(v), hide); await look(p, YAW, -0.12); await sleep(900)
        pr[String(hide)] = await frames(p, MS)
      }
      off.push(pr.true); on.push(pr.false); dms.push(pr.false[0] - pr.true[0])
    }
    await p.evaluate(() => (window as any).__city.hide(false))
    const col = (a: number[][], i: number) => med(a.map(x => x[i]))
    console.log(`  READING perf same page (${PAIRS} pairs, street level): DRAWN ${col(on, 0).toFixed(1)} ms, ${col(on, 1).toFixed(0)} calls, ${(col(on, 2) / 1000).toFixed(0)}k tris / HIDDEN ${col(off, 0).toFixed(1)} ms, ${col(off, 1).toFixed(0)} calls, ${(col(off, 2) / 1000).toFixed(0)}k tris; frame delta median ${med(dms) >= 0 ? '+' : ''}${med(dms).toFixed(1)} ms (${dms.map(x => x.toFixed(1)).join(' ')})`)
    ok(col(on, 1) > col(off, 1) && col(on, 2) > col(off, 2), `drawn adds calls + tris over hidden (+${(col(on, 1) - col(off, 1)).toFixed(0)} calls, +${((col(on, 2) - col(off, 2)) / 1000).toFixed(0)}k tris)`)
    console.log(`  READING D' perf vs the +2 ms target: paired delta median ${med(dms) >= 0 ? '+' : ''}${med(dms).toFixed(2)} ms (${med(dms) <= 2 ? 'WITHIN' : 'OVER'} +2; s1 read +4.5..+4.9, 110/67 calls, 259k/147k tris); lod ${JSON.stringify(await p.evaluate(() => (window as any).__city.lod?.()))}`)
    // s3: A/B READS of the LOD levers on the same page (__city.tune, runtime only), 2 pairs each. s4: the default receives the sun
    // shadow within 32 m + casts within 40; read against s3's (every shell receives, casts 60), the unlit 'basic' shell (look
    // change: a read only; s5: the default IS unlit, so the lit s4 shell { mat: 'lambert' } is the A/B), the city drawn in the ground's order (order 0: does drawing it first buy early-z?), no city shadows at all
    if (await p.evaluate(() => !!(window as any).__city?.tune)) for (const v of [{ mat: 'lambert' }, { mat: 'lambert', recvR: 1e9, shadowR: 60 }, { order: 0 }, { shadowR: 0, recvR: 0 }]) {
      await p.evaluate((o: unknown) => (window as any).__city.tune(o), v as unknown)
      const vd: number[] = [], vc: number[] = []
      for (let r = 0; r < 2; r++) {
        const pr: Record<string, number[]> = {}
        for (const hide of r % 2 ? [true, false] : [false, true]) { await p.evaluate((h: boolean) => (window as any).__city.hide(h), hide); await look(p, YAW, -0.12); await sleep(900); pr[String(hide)] = await frames(p, MS) }
        vd.push(pr.false[0] - pr.true[0]); vc.push(pr.false[1] - pr.true[1])
      }
      console.log(`  READING tune ${JSON.stringify(v)}: delta ${vd.map(x => (x >= 0 ? '+' : '') + x.toFixed(2)).join(' ')} ms, +${vc.map(x => x.toFixed(0)).join('/')} calls`)
    }
    await p.evaluate(() => { const c = (window as any).__city; c.tune?.(null); c.hide(false) })
    // above: lift the keeper 70 m over the plaza, look down
    const y0 = await p.evaluate(() => { const s = (window as any).__ather.state(); return s.py ?? s.y }) as number
    await p.evaluate((x: number, z: number, yw: number, y: number) => { const g = (window as any).__ather; g.pin?.(false); g.tp(x, z, yw, y); g.pin?.(true) }, PLAZA.x - 60, PLAZA.z - 60, YAW, y0 + 70)
    await look(p, YAW, -0.75); await sleep(4000)
    await p.screenshot({ path: `${out}/a-above-city1.png` })
    const [fa, ca, ta] = await frames(p, MS)
    console.log(`  READING above view drawn: ${fa.toFixed(1)} ms, ${ca.toFixed(0)} calls, ${(ta / 1000).toFixed(0)}k tris`)
    await p.evaluate(() => (window as any).__city.hide(true)); await sleep(900)
    const [fh, ch, th] = await frames(p, MS)
    console.log(`  READING above view hidden: ${fh.toFixed(1)} ms, ${ch.toFixed(0)} calls, ${(th / 1000).toFixed(0)}k tris`)
    await p.screenshot({ path: `${out}/c-above-hidden.png` })
    await p.evaluate(() => (window as any).__city.hide(false))
    // H live: stand at each settlement in the ring (its houses stand within 110 m of the keeper), read what meets the city
    for (const st of settlements.filter(c => Math.hypot(c.x - (-655), c.z - (-150)) < 1100)) {
      await wildsAt(p, st.x + 30, st.z + 30, { yaw: YAW, pin: true, log: false, settle: 12000 })
      const ov = await p.evaluate(() => (window as any).__city?.overlapsLive?.() ?? null) as (number | string)[][] | null
      // s3: every hit NAMED (what it meets: tree / house / zone build / prop / box WxHxD), tallied by kind
      const kinds: Record<string, number> = {}
      for (const r of ov ?? []) for (const w of String(r[5] ?? '?').split(' | ')) { const k = w.replace(/@.*/, '').replace(/^box .*/, 'box'); kinds[k] = (kinds[k] ?? 0) + 1 }
      console.log(`  READING H live at (${Math.round(st.x)}, ${Math.round(st.z)}): ${ov?.length ?? 'no probe'} hits by kind ${JSON.stringify(kinds)}; first ${JSON.stringify((ov ?? []).slice(0, 4))}`)
      ok(ov !== null && ov.length === 0, `H: at the settlement (${Math.round(st.x)}, ${Math.round(st.z)}) 0 buildings meet a live solid (${ov?.length ?? 'no probe'}) ${JSON.stringify(kinds)} ${JSON.stringify((ov ?? []).slice(0, 2))}`)
      await p.screenshot({ path: `${out}/e-settlement-${Math.round(st.x)}_${Math.round(st.z)}.png` })
    }
    await p.close()
  }
  // ── C: the bare url (default, M502 s6: the city is ON for everyone) ──
  {
    const { p, clk } = await open('')
    await waitFor(clk, () => p.evaluate(() => ((window as any).__city?.buildings ?? 0) > 0), { gameS: 30, capRealS: 240 })
    await sleep(3000)
    const d = await p.evaluate(() => { const c = (window as any).__city; return { city: !!c, lots: c?.lots, buildings: c?.buildings ?? 0, drawn: c?.drawn?.() ?? 0, obj: !!(window as any).__ather?.scene?.()?.getObjectByName?.('m502-city') } })
    // s6: drawn() = the parts while the 'm502-city' group is visible (city-view.tsx); the __ather.scene probe is blind (no such hook), read only
    ok(d.city && d.lots === true && d.buildings > 0 && d.drawn > 0, `default url: the painted city stands (${d.buildings} buildings, ${d.drawn} drawn; scene probe ${d.obj}, blind)`)
    await look(p, YAW, -0.12); await sleep(2500)
    await p.screenshot({ path: `${out}/d-street-level-default.png` })
    await p.close()
  }
  // ── C': ?city=0 hides it ──
  {
    const { p, clk } = await open('&city=0')
    await waitFor(clk, () => false, { gameS: 8, capRealS: 60 })
    const d = await p.evaluate(() => ({ city: !!(window as any).__city, obj: !!(window as any).__ather?.scene?.()?.getObjectByName?.('m502-city') }))
    ok(!d.city && !d.obj, `?city=0: no painted city (__city ${d.city}, scene object ${d.obj})`)
    await look(p, YAW, -0.12); await sleep(2500)
    await p.screenshot({ path: `${out}/d-street-level-city0.png` })
    await p.close()
  }
} catch (e) { ok(false, `crashed ${String(e).slice(0, 300)}`) }
ok(errs.length + shaderErrs.length === 0, `0 page / shader errors (${errs.length} / ${shaderErrs.length}) ${[...errs, ...shaderErrs].slice(0, 2).join(' | ')}`)
await br.close()
console.log(`m502-city-lots-check: ${fails.length ? 'FAIL ' + fails.length : 'ALL PASS'}`)
process.exit(fails.length ? 1 : 0)
