// ── BETA M524 (play-M524 12-10): BRIGHTSTEAD'S BUILDING SHADOWS BLINK, on prod ──────────────────────────────────────────────────
// Alex 12-10: "the buildings have shadows but they are blinking on and off". CAUSE: the M502 city sets its shells' castShadow by
// distance (chunkLod) once a second, and the sun shadow's scan (shared/sun-shadow-view.ts) drops castShadow on every plain mesh
// every 60 frames; the map (re-rendered every 2nd-4th frame) caught the buildings casting on some renders and not on others.
// INSTRUMENT (the same on the old and the new build, no game probe needed): a WebGL hook before any page script counts, PER SHADOW
// MAP RENDER (a clear while the viewport is a square shadow-map size), the instanced draws of the city's box (30 indices: the
// bottomless box) and their instances. A blink = a render whose city-caster instances drop below the render before and come back.
// ASSERTS (desktop 1280, Brightstead's plaza -510,125, noon):
//   S  standing still, >= 40 shadow renders: city casters present in every render, the instance count never changes, 0 blinks
//   W  walking (W held, the keeper unpinned): 0 blinks (a monotone change as a chunk crosses its 40 m cast reach is allowed)
//   E  0 page errors
// READ: frame ms + calls/frame standing (quote beside the same session's other leg only); a frame strip (8 shots standing, each
// labelled with the casters of the latest shadow render) -> --out/strip.jpg.
// Wilds = EliteDesk only:  tools/edesk-check.sh scripts/m524-shadow-blink-check.mts [--out docs/looks/m524-2026-12-10] [--tag after]
import puppeteer, { type Page } from 'puppeteer-core'
import { mkdirSync, writeFileSync } from 'fs'
import { dismissStartCard } from './lib/start-card.mts'
import { wildsAt } from './lib/wilds-tp.mts'
import { installGameClock, waitFor, waitGameSeconds } from './lib/game-time.mts'
const flag = (n: string, d: string) => { const i = process.argv.indexOf(n); return i > 0 ? process.argv[i + 1] : d }
const url = flag('--url', 'https://ather.games').replace(/\/$/, ''), tag = flag('--tag', 'run')
const out = flag('--out', 'docs/looks/m524-2026-12-10'); mkdirSync(out, { recursive: true })
const sleep = (ms: number) => new Promise(r => setTimeout(r, ms))
const fails: string[] = []; const ok = (c: boolean, m: string) => { console.log(c ? '  ok  ' : '  FAIL', m); if (!c) fails.push(m) }
const errs: string[] = []
const TUT = { v: 1, live: false, greg: { welcome: true, moglins: true, spirits: true, wilds: true }, heard: ['otto', 'tess', 'bonn', 'fennel'], gifts: ['grimoire', 'spike', 'pruner', 'seeds', 'bait', 'rinquest'], b2: 'accepted', baitDay: null, m70: 'none', m70m: 'none' }
const PLAZA = { x: -510, z: 125 }, YAW = 0.6
const glArgs = ['--use-gl=angle', '--use-angle=gl-egl', '--ignore-gpu-blocklist', '--enable-gpu-rasterization']
const glEnv = { ...process.env, GALLIUM_DRIVER: 'd3d12', LD_LIBRARY_PATH: ['/usr/lib/wsl/lib', process.env.LD_LIBRARY_PATH].filter(Boolean).join(':') }
const br = await puppeteer.launch({ env: glEnv as Record<string, string>, protocolTimeout: 600000, executablePath: process.env.CHROME ?? '/usr/bin/chromium-browser', args: ['--no-sandbox', '--disable-dev-shm-usage', '--mute-audio', ...glArgs] })

/** before any page script: total calls, and per shadow-map render the city-box (30-index instanced) draws + instances */
const HOOK = () => {
  const w = window as any; w.__m524 = { calls: 0, renders: [] as [number, number][], vw: 0, vh: 0, cur: null as null | [number, number], on: true }
  for (const C of [w.WebGL2RenderingContext].filter(Boolean)) {
    const P = C.prototype, M = w.__m524, SH = (a: number, b: number) => a === b && (a === 512 || a === 1024 || a === 2048 || a === 4096)
    const vp = P.viewport; P.viewport = function (x: number, y: number, a: number, b: number) { M.vw = a; M.vh = b; return vp.call(this, x, y, a, b) }
    const cl = P.clear; P.clear = function (bits: number) { if (SH(M.vw, M.vh) && (bits & 0x100)) { M.cur = [0, 0]; if (M.on) M.renders.push(M.cur) } else if (!SH(M.vw, M.vh)) M.cur = null; return cl.call(this, bits) }
    const bf = P.bindFramebuffer; P.bindFramebuffer = function (t: number, f: unknown) { if (!f) M.cur = null; return bf.call(this, t, f) }
    const de = P.drawElements; P.drawElements = function (...a: any[]) { M.calls++; return de.apply(this, a) }
    const da = P.drawArrays; P.drawArrays = function (...a: any[]) { M.calls++; return da.apply(this, a) }
    const di = P.drawElementsInstanced; P.drawElementsInstanced = function (...a: any[]) { M.calls++; if (M.cur && a[1] === 30) { M.cur[0]++; M.cur[1] += a[4] } return di.apply(this, a) }
    const dai = P.drawArraysInstanced; P.drawArraysInstanced = function (...a: any[]) { M.calls++; return dai.apply(this, a) }
  }
}
/** blinks: a render whose instances drop below the one before and climb back to it within the next 12 renders */
export function blinks(seq: number[]): number {
  let n = 0
  for (let i = 1; i < seq.length; i++) if (seq[i] < seq[i - 1] && seq.slice(i + 1, i + 13).some(v => v >= seq[i - 1])) n++
  return n
}
const take = (p: Page) => p.evaluate(() => { const M = (window as any).__m524, r = M.renders.splice(0); return r.map((x: [number, number]) => x[1]) }) as Promise<number[]>
const frames = (p: Page, ms: number) => p.evaluate((ms: number) => new Promise<[number, number]>(res => { const M = (window as any).__m524, c0 = M.calls; let n = 0; const t0 = performance.now(); const f = () => { n++; if (performance.now() - t0 < ms) requestAnimationFrame(f); else res([(performance.now() - t0) / n, (M.calls - c0) / n]) }; requestAnimationFrame(f) }), ms)
const sumUp = (s: number[]) => `renders ${s.length}, instances min ${Math.min(...s)} max ${Math.max(...s)}, zero-renders ${s.filter(v => v === 0).length}, changes ${s.filter((v, i) => i && v !== s[i - 1]).length}, blinks ${blinks(s)}; seq ${s.slice(0, 60).join(',')}`

try {
  const p = await (await br.createBrowserContext()).newPage()
  p.on('pageerror', e => errs.push(String(e).slice(0, 200)))
  await p.setViewport({ width: 1280, height: 800 })
  await p.evaluateOnNewDocument('window.__name = (f) => f')
  await p.evaluateOnNewDocument(HOOK)
  await p.evaluateOnNewDocument((tut: unknown) => { localStorage.setItem('ather:shimmer:birthRune', 'star'); localStorage.setItem('open.tutorial.v1', JSON.stringify(tut)) }, TUT)
  const clk = await installGameClock(p)
  await p.goto(`${url}/shimmer/open/ather?spine=0&hour=11&home=1`, { waitUntil: 'load', timeout: 240000 })
  await p.waitForFunction(() => !!(window as any).__ather?.state, { timeout: 240000 }); await sleep(3000)
  await dismissStartCard(p, 30000).catch(() => false)
  await wildsAt(p, PLAZA.x, PLAZA.z, { yaw: YAW, pin: true, log: true, settle: 15000 })
  await p.evaluate(() => { setInterval(() => window.dispatchEvent(new MouseEvent('mousemove', { movementX: 1 } as MouseEventInit)), 2000) })   // hold the idle camera off
  await waitFor(clk, () => p.evaluate(() => ((window as any).__city?.buildings ?? 0) > 0), { gameS: 30, capRealS: 240 })
  await waitGameSeconds(clk, 5, { capRealS: 120 })
  const city = await p.evaluate(() => { const c = (window as any).__city; return c ? { buildings: c.buildings, lod: c.lod?.() } : null })
  console.log(`  READING [${tag}] city: ${JSON.stringify(city)}`)
  // ── S: standing still ──
  await take(p)
  const shots: { b64: string; label: string }[] = []
  for (let k = 0; k < 8; k++) {
    await waitGameSeconds(clk, 1.5, { minRealS: 1, capRealS: 60 })
    const last = await p.evaluate(() => { const r = (window as any).__m524.renders; return r.length ? r[r.length - 1][1] : -1 })
    shots.push({ b64: (await p.screenshot({ type: 'jpeg', quality: 80, encoding: 'base64' })) as string, label: `${tag} #${k + 1}: city casters ${last}` })
  }
  await waitFor(clk, () => p.evaluate(() => (window as any).__m524.renders.length >= 40), { gameS: 60, capRealS: 400 })
  const S = await take(p)
  console.log(`  READING [${tag}] S standing: ${sumUp(S)}`)
  ok(S.length >= 40, `S: >= 40 shadow renders read standing (${S.length})`)
  ok(S.length > 0 && Math.min(...S) > 0, `S: the city casts in EVERY shadow render standing (zero-renders ${S.filter(v => v === 0).length})`)
  ok(S.every(v => v === S[0]), `S: the city's shadow casters never change standing still (changes ${S.filter((v, i) => i && v !== S[i - 1]).length})`)
  ok(blinks(S) === 0, `S: 0 blinks standing (${blinks(S)})`)
  const [ms, calls] = await frames(p, 5000)
  console.log(`  READING [${tag}] frame standing: ${ms.toFixed(1)} ms, ${calls.toFixed(0)} calls/frame`)
  // READ: the whole sun-shadow pass's cost on this page, PAIRED (off / on, 3 rounds; frame ms swings between edesk sessions)
  for (let r = 0; r < 3; r++) {
    const pair: number[] = []
    for (const off of [true, false]) { await p.evaluate((o: boolean) => { const s = (window as any).__sunShadow; if (s) s.off = o }, off); await sleep(1500); pair.push((await frames(p, 4000))[0]) }
    console.log(`  READING [${tag}] pair ${r + 1}: shadow off ${pair[0].toFixed(1)} ms, on ${pair[1].toFixed(1)} ms (on - off ${(pair[1] - pair[0]).toFixed(1)})`)
  }
  // ── W: walking ──
  await p.evaluate(() => (window as any).__ather.pin?.(false))
  await take(p)
  await p.keyboard.down('w')
  await waitGameSeconds(clk, 6, { capRealS: 200 })
  await p.keyboard.up('w')
  const W = await take(p)
  console.log(`  READING [${tag}] W walking: ${sumUp(W)}`)
  ok(W.length >= 10, `W: >= 10 shadow renders read walking (${W.length})`)
  ok(blinks(W) === 0, `W: 0 blinks walking (${blinks(W)})`)
  ok(errs.length === 0, `E: 0 page errors (${errs.slice(0, 2).join(' | ')})`)
  // the strip: 8 shots, 4 x 2, each 480 x 300, labelled
  const strip = await p.evaluate(async (shots: { b64: string; label: string }[]) => {
    const c = document.createElement('canvas'); c.width = 1920; c.height = 600; const g = c.getContext('2d')!
    for (let k = 0; k < shots.length; k++) {
      const im = new Image(); im.src = `data:image/jpeg;base64,${shots[k].b64}`; await im.decode()
      const x = (k % 4) * 480, y = Math.floor(k / 4) * 300
      g.drawImage(im, 160, 100, 960, 600, x, y, 480, 300)
      g.fillStyle = 'rgba(0,0,0,0.6)'; g.fillRect(x, y, 480, 22); g.fillStyle = '#fff'; g.font = '14px sans-serif'; g.fillText(shots[k].label, x + 6, y + 16)
    }
    return c.toDataURL('image/jpeg', 0.8).split(',')[1]
  }, shots)
  writeFileSync(`${out}/strip-${tag}.jpg`, Buffer.from(strip, 'base64'))
  console.log(`  shot ${out}/strip-${tag}.jpg`)
} catch (e) {
  fails.push(`threw: ${String(e).slice(0, 300)}`); console.log('  FAIL threw', e)
} finally {
  await br.close()
}
console.log(fails.length ? `M524 shadow-blink: FAIL ${fails.length}` : 'M524 shadow-blink: ALL PASS')
process.exit(fails.length ? 1 : 0)
