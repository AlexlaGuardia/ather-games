// ── BETA M524 s2 (sprites-M524look 12-10): THE LOOK, Brightstead's building shadows ON THE GROUND, fix cut vs shipped, on prod ────
// s1's check (m524-shadow-blink-check) proved the counters but stood level on the plaza: no building shadow fell inside its frames.
// The light is the CORE (core-sky.ts CORE_POSITION 0,270,90; canon: it never moves), so every hour casts the SAME way: toward -z,
// h/3 long (a 3-storey house, ~12 m, lays a ~4 m band on its north side). The hour only changes the strength (--hour, default 11).
// FRAMING (from __city.footprints): the tallest house within 150 m of the plaza with a street on its north side AND on its west
// (or east) end; the keeper stands at that street corner 6 m north of the house's north wall, faces ALONG the north street (+x from
// the west corner, -x from the east), pitched down (--pitch, default -0.2), so the house rises on one side and its shadow band runs
// down the street ground. Alt framing (one still per leg): 14 m north of the house, facing it.
// TWO LEGS, one run:
//   CUT  = prod with the M524 fix cut out of the page's own bundle (request interception: scanSkips `sunCopy || userData.ownShadow`
//          becomes `sunCopy` alone, = the pre-8e00649ea scan). The leg DIES if the patch never applied.
//   SHIP = prod as shipped.
// ASSERTS:  M  the cut applied (>= 1 chunk) in CUT and not in SHIP
//           V  (shadows in view) SHIP: the framed shot vs the same shot with the whole sun-shadow pass off (__sunShadow.off):
//              >= 2% of the frame's pixels darker by >= 20 luma with the pass on (the shadow is IN the picture, not off-frame)
//           S  SHIP: city casters present and constant in every shadow render, 0 blinks
//           B  CUT: >= 1 blink (the cut reproduces the bug; else the look shows nothing)
// LOOKS (into --out): strip-{cut,ship}.jpg (8 frames ~1 s apart, each labelled with the casters of the latest shadow render; the
// cut strip is the 8-frame window around the first frame caught on a dropped render), alt-{cut,ship}.jpg, onoff-ship.jpg.
// Wilds = EliteDesk only:  tools/edesk-check.sh scripts/m524-shadow-look.mts [--out docs/looks/m524-s2-2026-12-10] [--pitch -0.2]
import puppeteer, { type Page } from 'puppeteer-core'
import { mkdirSync, writeFileSync } from 'fs'
import { dismissStartCard } from './lib/start-card.mts'
import { wildsAt } from './lib/wilds-tp.mts'
import { installGameClock, waitFor, waitGameSeconds } from './lib/game-time.mts'
const flag = (n: string, d: string) => { const i = process.argv.indexOf(n); return i > 0 ? process.argv[i + 1] : d }
const url = flag('--url', 'https://ather.games').replace(/\/$/, '')
const out = flag('--out', 'docs/looks/m524-s2-2026-12-10'); mkdirSync(out, { recursive: true })
const HOUR = Number(flag('--hour', '11')), PITCH = Number(flag('--pitch', '-0.2'))
const sleep = (ms: number) => new Promise(r => setTimeout(r, ms))
const fails: string[] = []; const ok = (c: boolean, m: string) => { console.log(c ? '  ok  ' : '  FAIL', m); if (!c) fails.push(m) }
const errs: string[] = []
const TUT = { v: 1, live: false, greg: { welcome: true, moglins: true, spirits: true, wilds: true }, heard: ['otto', 'tess', 'bonn', 'fennel'], gifts: ['grimoire', 'spike', 'pruner', 'seeds', 'bait', 'rinquest'], b2: 'accepted', baitDay: null, m70: 'none', m70m: 'none' }
const PLAZA = { x: -510, z: 125 }
// scanSkips minified: function v(e){return!!(e.userData.sunCopy||e.userData[f])}  ->  return!!e.userData.sunCopy
const SKIP_RE = /return!!\(([\w$]+)\.userData\.sunCopy\|\|\1\.userData\[[\w$]+\]\)/g
const glArgs = ['--use-gl=angle', '--use-angle=gl-egl', '--ignore-gpu-blocklist', '--enable-gpu-rasterization']
const glEnv = { ...process.env, GALLIUM_DRIVER: 'd3d12', LD_LIBRARY_PATH: ['/usr/lib/wsl/lib', process.env.LD_LIBRARY_PATH].filter(Boolean).join(':') }
const br = await puppeteer.launch({ env: glEnv as Record<string, string>, protocolTimeout: 600000, executablePath: process.env.CHROME ?? '/usr/bin/chromium-browser', args: ['--no-sandbox', '--disable-dev-shm-usage', '--mute-audio', ...glArgs] })

/** before any page script: per shadow-map render the city-box (30-index instanced) instances (= m524-shadow-blink-check's hook) */
const HOOK = () => {
  const w = window as any; w.__m524 = { renders: [] as [number, number][], vw: 0, vh: 0, cur: null as null | [number, number] }
  for (const C of [w.WebGL2RenderingContext].filter(Boolean)) {
    const P = C.prototype, M = w.__m524, SH = (a: number, b: number) => a === b && (a === 512 || a === 1024 || a === 2048 || a === 4096)
    const vp = P.viewport; P.viewport = function (x: number, y: number, a: number, b: number) { M.vw = a; M.vh = b; return vp.call(this, x, y, a, b) }
    const cl = P.clear; P.clear = function (bits: number) { if (SH(M.vw, M.vh) && (bits & 0x100)) { M.cur = [0, 0]; M.renders.push(M.cur) } else if (!SH(M.vw, M.vh)) M.cur = null; return cl.call(this, bits) }
    const bf = P.bindFramebuffer; P.bindFramebuffer = function (t: number, f: unknown) { if (!f) M.cur = null; return bf.call(this, t, f) }
    const di = P.drawElementsInstanced; P.drawElementsInstanced = function (...a: any[]) { if (M.cur && a[1] === 30) { M.cur[0]++; M.cur[1] += a[4] } return di.apply(this, a) }
  }
}
export function blinks(seq: number[]): number {
  let n = 0
  for (let i = 1; i < seq.length; i++) if (seq[i] < seq[i - 1] && seq.slice(i + 1, i + 13).some(v => v >= seq[i - 1])) n++
  return n
}
const take = (p: Page) => p.evaluate(() => (window as any).__m524.renders.splice(0).map((x: [number, number]) => x[1])) as Promise<number[]>
const last = (p: Page) => p.evaluate(() => { const r = (window as any).__m524.renders; return r.length ? r[r.length - 1][1] : -1 }) as Promise<number>
const shot = async (p: Page) => (await p.screenshot({ type: 'jpeg', quality: 82, encoding: 'base64' })) as string
type Fp = (number | string | null)[]
type Spot = { x: number; z: number; yaw: number; alt: { x: number; z: number; yaw: number }; fp: Fp }
let spot: Spot | null = null

function pickSpot(fps: Fp[]): Spot | null {
  const rects = fps.flatMap(f => [f.slice(0, 4) as number[], ...((f[9] as unknown as number[][]) ?? [])])
  const free = (x: number, z: number) => rects.every(([x0, z0, x1, z1]) => x < x0 - 1 || x > x1 + 1 || z < z0 - 1 || z > z1 + 1)
  const c = fps.filter(f => String(f[8] ?? '').includes('n') && Math.hypot(((f[0] as number) + (f[2] as number)) / 2 - PLAZA.x, ((f[1] as number) + (f[3] as number)) / 2 - PLAZA.z) < 150)
    .sort((a, b) => (b[5] as number) - (a[5] as number) || ((b[2] as number) - (b[0] as number)) - ((a[2] as number) - (a[0] as number)))
  for (const f of c) {
    const [x0, z0, x1, z1] = f as number[], sides = String(f[8]), cx = (x0 + x1) / 2
    const alt = { x: cx, z: z0 - 14, yaw: Math.PI }   // facing +z, at the house
    for (const end of ['w', 'e'] as const) {
      if (!sides.includes(end)) continue
      const s = end === 'w' ? { x: x0 - 4, z: z0 - 6, yaw: -Math.PI / 2 } : { x: x1 + 4, z: z0 - 6, yaw: Math.PI / 2 }
      if (free(s.x, s.z) && free(alt.x, alt.z)) return { ...s, alt, fp: f }
    }
  }
  return null
}
/** % of pixels darker by >= 20 luma in `on` than `off` (both jpeg base64, same framing) */
const darker = (p: Page, on: string, off: string) => p.evaluate(async (a: string, b: string) => {
  const load = async (s: string) => { const im = new Image(); im.src = `data:image/jpeg;base64,${s}`; await im.decode(); const c = document.createElement('canvas'); c.width = im.width; c.height = im.height; const g = c.getContext('2d')!; g.drawImage(im, 0, 0); return g.getImageData(0, 0, c.width, c.height).data }
  const A = await load(a), B = await load(b); let n = 0
  const L = (d: Uint8ClampedArray, i: number) => 0.2126 * d[i] + 0.7152 * d[i + 1] + 0.0722 * d[i + 2]
  for (let i = 0; i < A.length; i += 4) if (L(B, i) - L(A, i) >= 20) n++
  return (100 * n) / (A.length / 4)
}, on, off) as Promise<number>
const strip = (p: Page, shots: { b64: string; label: string }[]) => p.evaluate(async (shots: { b64: string; label: string }[]) => {
  const c = document.createElement('canvas'); c.width = 1920; c.height = 600; const g = c.getContext('2d')!
  for (let k = 0; k < shots.length; k++) {
    const im = new Image(); im.src = `data:image/jpeg;base64,${shots[k].b64}`; await im.decode()
    const x = (k % 4) * 480, y = Math.floor(k / 4) * 300
    g.drawImage(im, 0, 0, 1280, 800, x, y, 480, 300)
    g.fillStyle = 'rgba(0,0,0,0.65)'; g.fillRect(x, y, 480, 22); g.fillStyle = '#fff'; g.font = '14px sans-serif'; g.fillText(shots[k].label, x + 6, y + 16)
  }
  return c.toDataURL('image/jpeg', 0.85).split(',')[1]
}, shots) as Promise<string>
const label1 = (p: Page, b64: string, label: string) => (p.evaluate(async (b64: string, label: string) => {
  const im = new Image(); im.src = `data:image/jpeg;base64,${b64}`; await im.decode()
  const c = document.createElement('canvas'); c.width = 1280; c.height = 800; const g = c.getContext('2d')!; g.drawImage(im, 0, 0)
  g.fillStyle = 'rgba(0,0,0,0.65)'; g.fillRect(0, 0, 1280, 28); g.fillStyle = '#fff'; g.font = '18px sans-serif'; g.fillText(label, 8, 20)
  return c.toDataURL('image/jpeg', 0.85).split(',')[1]
}, b64, label) as Promise<string>)

async function leg(tag: 'cut' | 'ship') {
  const ctx = await br.createBrowserContext(), p = await ctx.newPage()
  let patched = 0
  p.on('pageerror', e => errs.push(`${tag}: ${String(e).slice(0, 200)}`))
  await p.setViewport({ width: 1280, height: 800 })
  if (tag === 'cut') {
    await p.setRequestInterception(true)
    p.on('request', async (rq: any) => {
      const u = rq.url() as string
      if (!/\/_next\/static\/chunks\/.*\.js(\?|$)/.test(u)) { void rq.continue(); return }
      try {
        const r = await fetch(u), body = await r.text()
        const nb = body.replace(SKIP_RE, (_m: string, v: string) => { patched++; return `return!!${v}.userData.sunCopy` })
        void rq.respond({ status: r.status, contentType: r.headers.get('content-type') ?? 'application/javascript', body: nb })
      } catch { void rq.continue() }
    })
  }
  await p.evaluateOnNewDocument('window.__name = (f) => f')
  await p.evaluateOnNewDocument(HOOK)
  await p.evaluateOnNewDocument((tut: unknown) => { localStorage.setItem('ather:shimmer:birthRune', 'star'); localStorage.setItem('open.tutorial.v1', JSON.stringify(tut)) }, TUT)
  const clk = await installGameClock(p)
  await p.goto(`${url}/shimmer/open/ather?spine=0&hour=${HOUR}&home=1`, { waitUntil: 'load', timeout: 240000 })
  await p.waitForFunction(() => !!(window as any).__ather?.state, { timeout: 240000 }); await sleep(3000)
  await dismissStartCard(p, 30000).catch(() => false)
  ok(tag === 'cut' ? patched >= 1 : patched === 0, `M (${tag}): the fix cut applied in ${patched} chunk(s) (${tag === 'cut' ? '>= 1' : '0'})`)
  if (tag === 'cut' && !patched) { await ctx.close(); return }
  if (!spot) {
    await wildsAt(p, PLAZA.x, PLAZA.z, { pin: true, settle: 8000 })
    await waitFor(clk, () => p.evaluate(() => ((window as any).__city?.buildings ?? 0) > 0), { gameS: 30, capRealS: 240 })
    spot = pickSpot(await p.evaluate(() => (window as any).__city.footprints()) as Fp[])
    if (!spot) throw new Error('no house with a north street + street end within 150 m of the plaza')
    console.log(`  READING spot: stand ${spot.x.toFixed(1)},${spot.z.toFixed(1)} yaw ${spot.yaw.toFixed(2)} pitch ${PITCH}; house ${JSON.stringify(spot.fp.slice(0, 9))}`)
  }
  const s = spot!
  await wildsAt(p, s.x, s.z, { yaw: s.yaw, pin: true, settle: 8000 })
  await p.evaluate((y: number, pt: number) => (window as any).__ather.look(y, pt), s.yaw, PITCH)
  await p.evaluate(() => { setInterval(() => window.dispatchEvent(new MouseEvent('mousemove', { movementX: 1 } as MouseEventInit)), 2000) })   // hold the idle camera off
  await waitFor(clk, () => p.evaluate(() => ((window as any).__city?.buildings ?? 0) > 0), { gameS: 30, capRealS: 240 })
  await waitGameSeconds(clk, 5, { capRealS: 120 })
  await take(p)
  // frames ~1 s apart, each labelled with the latest shadow render's casters (read before AND after the shot: 'a>b' if one landed between)
  const shots: { b64: string; label: string; drop: boolean }[] = []
  const cap = tag === 'cut' ? 90 : 8
  let ref = -1, dropAt = -1
  for (let k = 0; k < cap; k++) {
    await waitGameSeconds(clk, 1, { minRealS: 1, capRealS: 60 })
    const a = await last(p), b64 = await shot(p), b = await last(p)
    if (ref < 0) ref = Math.max(a, b)
    ref = Math.max(ref, a, b)
    const drop = a >= 0 && b >= 0 && Math.min(a, b) < ref
    shots.push({ b64, label: `${tag.toUpperCase()} #${k + 1}: city casters ${a === b ? a : `${a}>${b}`}${drop ? '  << DROPPED' : ''}`, drop })
    if (drop && dropAt < 0) dropAt = k
    if (tag === 'cut' && dropAt >= 0 && k >= dropAt + 4 && k >= 7) break
  }
  const S = await take(p)
  console.log(`  READING [${tag}] renders ${S.length}, instances min ${Math.min(...S)} max ${Math.max(...S)}, zero ${S.filter(v => v === 0).length}, blinks ${blinks(S)}; frames ${shots.length}, first dropped frame ${dropAt < 0 ? 'none' : dropAt + 1}; seq ${S.slice(0, 80).join(',')}`)
  let w0 = 0; if (dropAt >= 0) w0 = Math.max(0, Math.min(shots.length - 8, dropAt - 3))
  const win = shots.slice(w0, w0 + 8)
  writeFileSync(`${out}/strip-${tag}.jpg`, Buffer.from(await strip(p, win), 'base64')); console.log(`  shot ${out}/strip-${tag}.jpg (frames ${w0 + 1}-${w0 + win.length})`)
  if (tag === 'ship') {
    ok(S.length >= 5 && Math.min(...S) > 0, `S: the city casts in EVERY shadow render (${S.length} renders, zero ${S.filter(v => v === 0).length})`)
    ok(S.every(v => v === S[0]), `S: the casters never change standing (changes ${S.filter((v, i) => i && v !== S[i - 1]).length})`)
    ok(blinks(S) === 0 && !shots.some(x => x.drop), `S: 0 blinks, 0 dropped frames (${blinks(S)}, ${shots.filter(x => x.drop).length})`)
    // V: the shadow is IN the picture
    const on = await shot(p)
    await p.evaluate(() => { const s = (window as any).__sunShadow; if (s) s.off = true }); await waitGameSeconds(clk, 2, { minRealS: 2, capRealS: 60 })
    const off = await shot(p)
    await p.evaluate(() => { const s = (window as any).__sunShadow; if (s) s.off = false })
    const pct = await darker(p, on, off)
    console.log(`  READING [ship] V: ${pct.toFixed(1)}% of the frame darker by >= 20 luma with the shadow pass on`)
    ok(pct >= 2, `V: the building shadow is in the frame (${pct.toFixed(1)}% pixels darker with the pass on, >= 2%)`)
    writeFileSync(`${out}/onoff-ship.jpg`, Buffer.from(await strip(p, [{ b64: on, label: `SHIP: sun shadow ON (${pct.toFixed(1)}% of the frame darker)` }, { b64: off, label: 'SHIP: the same frame, sun shadow pass OFF' }]), 'base64'))
    console.log(`  shot ${out}/onoff-ship.jpg`)
  } else {
    ok(blinks(S) >= 1 || shots.some(x => x.drop), `B: the fix cut reproduces the blink (${blinks(S)} blinks, ${shots.filter(x => x.drop).length} dropped frames)`)
  }
  // alt: facing the house from the north street
  await p.evaluate((x: number, z: number, y: number) => { const g = (window as any).__ather; g.tp(x, z, y); g.pin?.(true) }, s.alt.x, s.alt.z, s.alt.yaw)
  await p.evaluate((y: number, pt: number) => (window as any).__ather.look(y, pt), s.alt.yaw, PITCH)
  await waitGameSeconds(clk, 4, { minRealS: 3, capRealS: 90 })
  const a2 = await last(p)
  writeFileSync(`${out}/alt-${tag}.jpg`, Buffer.from(await label1(p, await shot(p), `${tag.toUpperCase()} alt: 14 m north of the house, facing it; city casters ${a2}`), 'base64'))
  console.log(`  shot ${out}/alt-${tag}.jpg`)
  await ctx.close()
}

try {
  await leg('cut')
  await leg('ship')
  ok(errs.length === 0, `E: 0 page errors (${errs.slice(0, 2).join(' | ')})`)
} catch (e) {
  fails.push(`threw: ${String(e).slice(0, 300)}`); console.log('  FAIL threw', e)
} finally {
  await br.close()
}
console.log(fails.length ? `M524 shadow-look: FAIL ${fails.length}` : 'M524 shadow-look: ALL PASS')
process.exit(fails.length ? 1 : 0)
