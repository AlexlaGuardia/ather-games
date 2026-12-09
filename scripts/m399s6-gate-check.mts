// BETA M399 s6 (Alex 12-08: the plaza arch at Brightstead reads as a placeholder): Brightstead's gate on the plaza is Greg's grown gate
// (glade-gate.tsx, the Glade's locked look) with its turning spiral, not the graybox posts + lintel. NON-owner, fresh profile, v2 Wilds.
//  a  travel to Brightstead's gate (the one stop) lands on the plaza at gateArrival
//  b  the scene object tagged settlementGate 'brightstead' holds the shared 'glade-gate' group + its 'glade-gate-spiral' mesh, stands at the
//     gate spot, and holds NO box mesh (the graybox posts/lintel are gone); the spiral turns
//  c  frame cost at the plaza facing the gate: median frame ms (rAF), draw calls + triangles (renderer.info)  [stated, not asserted]
//  d  0 page errors. Shots: close (the landing) + plaza view (walked back).
//   npx tsx scripts/m399s6-gate-check.mts [--url https://ather.games] [--out dir]   (EliteDesk: tools/edesk-check.sh)
import puppeteer, { type Page } from 'puppeteer-core'
import { readFileSync, mkdirSync } from 'node:fs'
import { STARTING_SQUARES } from '../src/app/shimmer/open/ather/plot'
import { LAYOUT } from '../src/app/shimmer/open/ather/garden-snapshot'
import { allGates, gateArrival, BRIGHTSTEAD_GATE_AT } from '../src/app/shimmer/open/ather/settlement-gates'
import type { Network } from '../src/app/shimmer/open/ather/network'
import { installGameClock, waitFor, waitGameSeconds } from './lib/game-time.mts'
const flag = (n: string, d: string) => { const i = process.argv.indexOf(n); return i > 0 ? process.argv[i + 1] : d }
const url = flag('--url', 'https://ather.games').replace(/\/$/, ''), out = flag('--out', '/tmp/m399s6'); mkdirSync(out, { recursive: true })
const net = JSON.parse(readFileSync('public/open/ather2/network-s1.json', 'utf8')) as Network
const wb = gateArrival(allGates(net, []).find(g => g.id === 'brightstead')!)!
const sleep = (ms: number) => new Promise(r => setTimeout(r, ms)); let fails = 0
const ok = (c: boolean, m: string) => { console.log(`${c ? 'PASS' : 'FAIL'} ${m}`); if (!c) fails++ }
const br = await puppeteer.launch({ protocolTimeout: 600000, executablePath: process.env.CHROME ?? '/usr/bin/chromium-browser', args: ['--no-sandbox', '--disable-dev-shm-usage', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--mute-audio'] })
const errs: string[] = []
try {
  const p: Page = await (await br.createBrowserContext()).newPage(); await p.setViewport({ width: 1280, height: 800 })
  const clk = await installGameClock(p)
  p.on('pageerror', e => errs.push(String(e).slice(0, 200)))
  await p.evaluateOnNewDocument('window.__name = (f) => f')
  await p.evaluateOnNewDocument((s: any) => {
    const t = new EventTarget() as any, w = window as any; w.__THREE_DEVTOOLS__ = t; w.__scenes = []; w.__gls = []
    t.addEventListener('observe', (e: any) => { const d = e.detail; if (d?.isScene) w.__scenes.push(d); else if (d?.info) w.__gls.push(d) })
    const f = window.fetch.bind(window); window.fetch = (u, i) => ((i?.method ?? 'GET').toUpperCase() !== 'GET') ? Promise.resolve(new Response('{}', { status: 200 })) : f(u, i); navigator.sendBeacon = () => true
    const raf = window.requestAnimationFrame.bind(window); w.__fms = [] as number[]; let last = 0
    window.requestAnimationFrame = (cb: FrameRequestCallback) => raf(tm => { if (tm !== last) { if (last) { w.__fms.push(tm - last); if (w.__fms.length > 400) w.__fms.shift() } last = tm } cb(tm) })   // one entry per FRAME (several callbacks share a frame's stamp)
    if (sessionStorage.getItem('m399s6')) return; sessionStorage.setItem('m399s6', '1')
    localStorage.setItem('ather:shimmer:birthRune', 'star')
    localStorage.setItem('ather.garden.v1', JSON.stringify({ owned: s.owned, grey: 50, pages: 10, layout: s.layout }))
    localStorage.setItem('open.tutorial.v1', JSON.stringify({ v: 1, live: false, greg: { welcome: true, moglins: true, spirits: true, wilds: true }, heard: ['otto', 'tess', 'bonn', 'fennel'], gifts: ['grimoire', 'spike', 'pruner', 'seeds', 'bait'] }))
  }, { owned: [...STARTING_SQUARES], layout: LAYOUT })
  const G = (f: string, ...a: unknown[]) => p.evaluate((f: string, a: unknown[]) => (window as any).__ather?.[f]?.(...a), f, a) as Promise<any>
  const at = async () => { const s = await G('state'); return { zone: await G('zone'), x: s?.x ?? s?.px, z: s?.z ?? s?.pz } }
  await p.goto(`${url}/shimmer/open/ather?spine=0&hour=13`, { waitUntil: 'load', timeout: 240000 })
  await p.waitForFunction(() => ((window as any).__ather?.gates?.()?.length ?? 0) > 0, { timeout: 240000 }); await sleep(4000)
  await G('travel', { kind: 'gate', id: 'brightstead' })
  const landed = (await waitFor(clk, async () => { const h = await at(); return h.zone === 'wilds' && Math.hypot(h.x - wb.x, h.z - wb.z) < 8 }, { gameS: 120 })).ok
  ok(landed, `a. travel to Brightstead's gate landed on the plaza (${JSON.stringify(await at())} want ${wb.x.toFixed(1)},${wb.z.toFixed(1)})`)
  await waitGameSeconds(clk, 6)
  const look = () => p.evaluate((gx: number, gz: number) => {
    const w = window as any, got: any[] = []
    for (const s of [...(w.__scenes ?? [])]) s.traverse((o: any) => { if (o.userData?.settlementGate === 'brightstead') got.push(o) })
    const g = got[0]; if (!g) return { found: 0 }
    let grown = 0, spiral: any = null, boxes = 0, meshes = 0
    g.traverse((o: any) => { if (o.name === 'glade-gate') grown++; if (o.name === 'glade-gate-spiral') spiral = o; if (o.isMesh) { meshes++; if (o.geometry?.type === 'BoxGeometry') boxes++ } })
    const v = new (g.position.constructor)(); const gg = g.getObjectByName?.('glade-gate'); (gg ?? g).getWorldPosition(v)
    return { found: got.length, grown, spiral: !!spiral, spin: spiral ? +spiral.rotation.z.toFixed(3) : null, boxes, meshes, d: +Math.hypot(v.x - gx, v.z - gz).toFixed(2), scale: gg ? +gg.scale.x.toFixed(2) : null }
  }, BRIGHTSTEAD_GATE_AT.x, BRIGHTSTEAD_GATE_AT.z) as Promise<any>
  const l0 = await look(); await waitGameSeconds(clk, 2); const l1 = await look()
  ok(l0.found === 1 && l0.grown === 1 && l0.spiral, `b. Brightstead's gate = the shared grown gate ('glade-gate' + 'glade-gate-spiral') (${JSON.stringify(l0)})`)
  ok(l0.found === 1 && l0.boxes === 0, `b. no graybox post/lintel (box) mesh in it (${l0.boxes} boxes of ${l0.meshes} meshes)`)
  ok(l0.found === 1 && l0.d < 0.5, `b. it stands at the gate spot ${BRIGHTSTEAD_GATE_AT.x},${BRIGHTSTEAD_GATE_AT.z} (off ${l0.d} m)`)
  ok(l0.spiral && l1.spin !== l0.spin, `b. the spiral turns (${l0.spin} -> ${l1.spin})`)
  await p.screenshot({ path: `${out}/m399s6-b-close.png` })
  const perf = () => p.evaluate(() => {
    const w = window as any, f = [...w.__fms].slice(-200).sort((a: number, b: number) => a - b), gl = w.__gls?.[w.__gls.length - 1]
    return { ms: +(f[Math.floor(f.length / 2)] ?? 0).toFixed(1), p90: +(f[Math.floor(f.length * 0.9)] ?? 0).toFixed(1), n: f.length, calls: gl?.info?.render?.calls, tris: gl?.info?.render?.triangles }
  }) as Promise<any>
  const showGate = (v: boolean) => p.evaluate((v: boolean) => { for (const s of (window as any).__scenes ?? []) s.traverse((o: any) => { if (o.userData?.settlementGate === 'brightstead') o.visible = v }) }, v)
  // the gate's own cost, same session, same spot: frames with it hidden, then shown (prod no longer has the graybox to A/B against)
  await showGate(false); await p.evaluate(() => { (window as any).__fms.length = 0 }); await waitGameSeconds(clk, 8)
  const ph = await perf(); console.log(`INFO c. frame at the gate (close) gate HIDDEN: median ${ph.ms} ms · p90 ${ph.p90} ms (${ph.n} frames) · calls ${ph.calls} · tris ${ph.tris}`)
  await showGate(true); await p.evaluate(() => { (window as any).__fms.length = 0 }); await waitGameSeconds(clk, 8)
  const pc = await perf(); console.log(`INFO c. frame at the gate (close) gate SHOWN:  median ${pc.ms} ms · p90 ${pc.p90} ms (${pc.n} frames) · calls ${pc.calls} · tris ${pc.tris} (gate = +${(pc.calls ?? 0) - (ph.calls ?? 0)} calls, +${(pc.tris ?? 0) - (ph.tris ?? 0)} tris)`)
  // plaza view: walk back from the gate (the landing faces it)
  await p.keyboard.down('KeyS'); await waitGameSeconds(clk, 3); await p.keyboard.up('KeyS'); await waitGameSeconds(clk, 3)
  await p.evaluate(() => { (window as any).__fms.length = 0 }); await waitGameSeconds(clk, 8)
  const pv = await perf(); console.log(`INFO c. frame on the plaza facing the gate: median ${pv.ms} ms · p90 ${pv.p90} ms (${pv.n} frames) · calls ${pv.calls} · tris ${pv.tris} at ${JSON.stringify(await at())}`)
  await p.screenshot({ path: `${out}/m399s6-a-plaza-view.png` })
} catch (e) { ok(false, `threw: ${String(e).slice(0, 300)}`) } finally { await br.close() }
ok(errs.length === 0, `d. 0 page errors${errs.length ? ': ' + errs.join(' | ') : ''}`)
console.log(fails ? `FAIL (${fails})` : 'ALL PASS'); process.exit(fails ? 1 : 0)
