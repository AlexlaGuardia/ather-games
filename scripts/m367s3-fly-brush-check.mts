// ── BETA M367 s3: the PAINT BRUSH THAT PAINTS, in the World Builder's Fly view (sprites lane on loan, 12-04) ───────────────────
// Alex 12-04: "spraying squares with gaps in them on uneven terrain ... even the paths". s3 = a soft round spray stroke (solid core,
// feathered rim, swept between ticks) and the Fly view drapes the paint on the terrain with the game's own soft read (GP_GLSL).
// PASS = on the owner's Wilds draft (map 'ather2' since M446 s48 = the live v2 Wilds; was v1 'wilds'; editor writes ABORTED), in Fly: the steepest spot near the tile centre; a CURVED Sand stroke (14 dabs, each swept
//   from the last) and a Path stroke straight ACROSS the slope; every cell under each stroke's centreline painted (no holes);
//   __flyPaint says draped (no flat quads); before / after shots (overhead + oblique). NEVER saves: the draft on disk and the
//   LIVE layer are byte-identical at the end (and the draft is put back if anything changed). 0 page / shader errors.
// SETUP: OWNER_KEY (BOX; take the browser lock). npx tsx scripts/m367s3-fly-brush-check.mts [--url https://ather.games] [--out dir]
import puppeteer, { type Page } from 'puppeteer-core'
import { readFileSync, mkdirSync, existsSync } from 'node:fs'
import { dismissStartCard } from './lib/start-card.mts'
import { paintStroke } from '../src/app/shimmer/open/ather/ground-paint'
import { WILDS_EDITS_URL } from './lib/wilds-data.mts'   // M446 s48: the live Wilds = v2, builder map 'ather2' (M396 s2)
const flag = (n: string, d: string) => { const i = process.argv.indexOf(n); return i > 0 ? process.argv[i + 1] : d }
const url = flag('--url', 'https://ather.games').replace(/\/$/, ''), out = flag('--out', 'docs/looks/m367-s3-2026-12-04')
mkdirSync(out, { recursive: true })
const KEY = process.env.OWNER_KEY || (existsSync('.env') ? /OWNER_KEY=(.+)/.exec(readFileSync('.env', 'utf8'))?.[1]?.trim() : undefined)
if (!KEY) { console.log('no OWNER_KEY'); process.exit(2) }
let fails = 0
const ok = (c: unknown, m: string) => { console.log(`${c ? '✓' : '✗'} ${m}`); if (!c) fails++ }
const sleep = (ms: number) => new Promise(r => setTimeout(r, ms))
const errs: string[] = []
let blocked = 0
const br = await puppeteer.launch({ protocolTimeout: 300000, executablePath: process.env.CHROME ?? '/usr/bin/chromium-browser', args: ['--no-sandbox', '--disable-dev-shm-usage', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--window-size=1280,800'] })
const owner = await br.createBrowserContext(), op = await owner.newPage()
await op.evaluateOnNewDocument('window.__name = (f) => f')
await op.goto(`${url}/owner?key=${encodeURIComponent(KEY)}`, { waitUntil: 'domcontentloaded', timeout: 120000 })
await op.goto(`${url}/shimmer/open/wilds-edits`, { waitUntil: 'domcontentloaded', timeout: 120000 })
const draftRaw = () => op.evaluate(async () => { for (let i = 0; i < 6; i++) { const r = await fetch('/shimmer/save-builder?map=ather2', { cache: 'no-store' }); if (r.ok) return r.text(); await new Promise(z => setTimeout(z, 1500)) } return null }) as Promise<string | null>
const liveRaw = async () => { const r = await fetch(url + WILDS_EDITS_URL, { cache: 'no-store' }); return r.text() }
const d0 = await draftRaw(), l0 = await liveRaw()
ok(!!d0, `owner: the Wilds draft read (${d0?.length ?? 0} bytes), live ${l0.length} bytes`)
if (!d0) { await br.close(); process.exit(1) }
const T = (p: Page, f: string, ...a: unknown[]) => p.evaluate((f, a) => { const t = (window as any).__terrain; const v = t[f]; return typeof v === 'function' ? v(...a) : v }, f, a) as Promise<any>
try {
  const ed = await owner.newPage(); await ed.setViewport({ width: 1280, height: 800 })
  ed.on('pageerror', e => errs.push(String(e).slice(0, 200)))
  // M446 s48: READ ONLY on the live v2 map: every non-GET to save-builder from the editor is ABORTED (autosave / save), as m408 does
  await ed.setRequestInterception(true); ed.on('request', rq => { if (rq.method() !== 'GET' && rq.url().includes('/shimmer/save-builder')) { blocked++; rq.abort().catch(() => {}); return } rq.continue().catch(() => {}) })
  ed.on('console', m => { if (m.type() === 'error' && /shader|WebGLProgram|program not valid|THREE\.WebGL/i.test(m.text())) errs.push('shader: ' + m.text().slice(0, 300)) })
  await ed.evaluateOnNewDocument('window.__name = (f) => f')
  await ed.goto(`${url}/shimmer/dev?mode=builder&map=ather2`, { waitUntil: 'load', timeout: 240000 })
  await ed.waitForFunction('window.__terrain?.ready === true', { timeout: 240000, polling: 500 })
  await sleep(1500)
  await ed.evaluate(() => { const b = [...document.querySelectorAll('button')].find(b => /^Fly \(3D\)/.test(b.textContent ?? '')); b?.click() }); await sleep(6000)
  ok(await ed.evaluate(() => !!(window as any).__builderFly?.cam()), 'the Fly view is up')
  const o = await T(ed, 'origin') as { x: number; z: number }
  // the steepest WALKABLE spot (<= 90%, ~42 deg) within 120 m of the tile centre (tile-local), above the sea
  const spot = await ed.evaluate(() => { const t = (window as any).__terrain; let best = { x: 0, z: 0, g: -1, ax: 1, az: 0 }
    for (let z = -120; z <= 120; z += 6) for (let x = -120; x <= 120; x += 6) { const h = t.heightAt(x, z), hx = t.heightAt(x + 2, z) - t.heightAt(x - 2, z), hz = t.heightAt(x, z + 2) - t.heightAt(x, z - 2), g = Math.hypot(hx, hz) / 4
      if (Number.isFinite(g) && h > 1 && g <= 0.9 && g > best.g) best = { x, z, g, ax: hx / (Math.hypot(hx, hz) || 1), az: hz / (Math.hypot(hx, hz) || 1) } } return best })
  ok(spot.g >= 0, `the steepest spot near the tile centre: local (${spot.x}, ${spot.z}), slope ${(spot.g * 100).toFixed(0)}% (${(Math.atan(spot.g) * 57.3).toFixed(0)} deg)`)
  const before = await T(ed, 'paintCells') as Record<string, number>
  const shoot = async (tag: string) => {
    const h = await T(ed, 'heightAt', spot.x, spot.z) as number
    for (const [n, dy, back, pitch] of [['top', 45, 0.01, -1.5], ['oblique', 16, 22, -0.6]] as const) {
      await ed.evaluate((x: number, y: number, z: number, p: number) => { const c = (window as any).__builderFly.cam(); c.top = false; c.x = x; c.y = y; c.z = z; c.yaw = 0; c.pitch = p }, o.x + spot.x, h + dy, o.z + spot.z + back, pitch)
      await sleep(3500); await ed.screenshot({ path: `${out}/fly-${tag}-${n}.png` })
    }
  }
  await ed.evaluate(() => { const b = document.querySelector('[data-testid="brush-paint"]') as HTMLButtonElement | null; b?.click() }); await sleep(500)
  await shoot('a-before')
  // a CURVED Sand stroke round the spot (a dab every tick, swept from the last), then a Path straight across the slope
  const arc: [number, number][] = []; for (let k = 0; k <= 14; k++) { const a = -0.3 + k / 14 * 2.6; arc.push([spot.x + 14 * Math.cos(a), spot.z + 14 * Math.sin(a)]) }
  for (let k = 0; k < arc.length; k++) { const a = arc[Math.max(0, k - 1)], b = arc[k]; await T(ed, 'paintStroke', a[0], a[1], 3.5, 'terrain', 6, 0.6, b[0], b[1]) }
  const pa: [number, number] = [spot.x - spot.ax * 22, spot.z - spot.az * 22], pb: [number, number] = [spot.x + spot.ax * 22, spot.z + spot.az * 22]
  await T(ed, 'paintStroke', pa[0], pa[1], 1.6, 'path', 1, 1, pb[0], pb[1])
  const c1 = await T(ed, 'paintCells') as Record<string, number>
  const o2 = (v: number) => Math.floor(v / 2)
  const holesAlong = (pts: [number, number][], test: (v: number) => boolean) => { let n = 0, miss = 0
    for (let k = 1; k < pts.length; k++) for (let s = 0; s <= 20; s++) { const x = o.x + pts[k - 1][0] + (pts[k][0] - pts[k - 1][0]) * s / 20, z = o.z + pts[k - 1][1] + (pts[k][1] - pts[k - 1][1]) * s / 20; n++; if (!test(c1[`${o2(x)}_${o2(z)}`] ?? 0)) miss++ }
    return { n, miss } }
  const ht = holesAlong(arc, v => (v & 15) === 6), hp = holesAlong([pa, pb], v => (v >> 4) === 1)
  ok(ht.miss === 0, `the curved Sand stroke: ${ht.n} samples down its centreline, ${ht.miss} holes (${Object.keys(c1).filter(k => !(k in before) && (c1[k] & 15) === 6).length} new sand cells)`)
  ok(hp.miss === 0, `the Path across the slope: ${hp.n} samples, ${hp.miss} holes`)
  await sleep(1200)
  const fp = await ed.evaluate(() => (window as any).__flyPaint ?? null)
  ok(fp?.draped === true && fp.cells === Object.keys(c1).length, `Fly drapes the paint on the terrain (no flat quads): ${JSON.stringify(fp)}`)
  await shoot('b-painted')
  const sc = await ed.evaluate(() => (window as any).__builderFly.scene())
  ok(sc.other.length === 0, `no extra meshes in the Fly scene (${JSON.stringify(sc)})`)
  await ed.close()
  // ── G. the GAME's comic ground reads the same strokes (a fresh keeper's garden, ?ground2=comic: box-safe, never the Wilds) ──
  const kc = await br.createBrowserContext(), kp = await kc.newPage(); await kp.setViewport({ width: 1280, height: 800 })
  kp.on('pageerror', e => errs.push('garden: ' + String(e).slice(0, 200)))
  kp.on('console', m => { if (m.type() === 'error' && /shader|WebGLProgram|program not valid|THREE\.WebGL/i.test(m.text())) errs.push('garden shader: ' + m.text().slice(0, 300)) })
  await kp.evaluateOnNewDocument('window.__name = (f) => f')
  await kp.evaluateOnNewDocument(() => { localStorage.setItem('ather:shimmer:birthRune', 'star') })
  await kp.goto(`${url}/shimmer/open/ather?spine=0&hour=11&home=1&ground2=comic`, { waitUntil: 'load', timeout: 240000 })
  await kp.waitForFunction(() => !!(window as any).__ather?.state, { timeout: 240000 }); await sleep(3000)
  await dismissStartCard(kp, 30000).catch(() => false)
  if ((await kp.evaluate(() => (window as any).__ather.zone())) !== 'plot') await kp.evaluate(() => (window as any).__ather.travel({ kind: 'plot' }))
  await sleep(8000)
  const yaw = await kp.evaluate(() => (window as any).__ather.state().yaw) as number
  await kp.evaluate((y: number) => (window as any).__ather.look?.(y, -0.75), yaw); await sleep(2500)
  await dismissStartCard(kp, 10000).catch(() => false)
  const st = await kp.evaluate(() => (window as any).__ather.state()) as { px: number; pz: number; yaw: number }
  // the strokes laid ahead of the keeper (what the camera looks at), built by the editor's own paintStroke
  const fx = -Math.sin(st.yaw), fz = -Math.cos(st.yaw), sx = fz, sz = -fx, cx = st.px + fx * 4, cz = st.pz + fz * 4
  let G: Record<string, number> = {}
  const arc2: [number, number][] = []; for (let k = 0; k <= 12; k++) { const a = -1.2 + k / 12 * 2.4; arc2.push([cx + sx * 7 * Math.sin(a), cz + sz * 7 * Math.sin(a) + 0]) ; arc2[k] = [cx + sx * 9 * Math.sin(a) + fx * 4 * Math.cos(a), cz + sz * 9 * Math.sin(a) + fz * 4 * Math.cos(a)] }
  for (let k = 0; k < arc2.length; k++) { const a = arc2[Math.max(0, k - 1)], b = arc2[k]; G = { ...G, ...paintStroke(G, a[0], a[1], b[0], b[1], 3, 'terrain', 6, 0.6) } }
  for (const k of Object.keys(G)) if (!G[k]) delete G[k]
  G = { ...G, ...paintStroke(G, cx - sx * 8 - fx * 4, cz - sz * 8 - fz * 4, cx + sx * 8 + fx * 4, cz + sz * 8 + fz * 4, 1.6, 'path', 1, 1) }
  await sleep(500); await kp.screenshot({ path: `${out}/game-a-before.png` })
  const n = await kp.evaluate((m: Record<string, number>) => (window as any).__groundComic?.paint(m), G)
  await sleep(2500); await kp.screenshot({ path: `${out}/game-b-painted.png` })
  ok(n === Object.keys(G).length && n > 30, `G. the game's comic ground takes the strokes (${n} cells: a sand arc + a path across it)`)
  await kp.evaluate(() => (window as any).__groundComic?.paint(null))
  await kc.close()
} catch (e) { ok(false, `threw: ${String(e).slice(0, 300)}`) } finally {
  const d1 = await draftRaw()
  if (d1 !== d0) console.log(`  draft moved during the run (${d0.length} -> ${d1?.length} B): every editor write was aborted (${blocked}), so not ours; NOT put back (M446 s48: on the live v2 map a put-back would clobber Alex's own edits)`)
  ok((await draftRaw()) === d0, 'the owner\'s Wilds draft byte-identical (the check never saves)')
  ok((await liveRaw()) === l0, 'the LIVE Wilds layer byte-identical')
  ok(errs.length === 0, `0 page / shader errors${errs.length ? ': ' + errs.join(' | ') : ''}`)
  await br.close()
  console.log(fails ? `FAIL ${fails}` : 'ALL PASS'); process.exit(fails ? 1 : 0)
}
