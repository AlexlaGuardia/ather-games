// ── M58 (1) GROUND FLICKER, MEASURED (2026-11-21, play / Jin play b7763e94) ─────────────────────────────────────────
// Alex 11-21: overlapping ground shapes flicker, Ather + Nyx. Z-fighting is invisible to a still camera (the coin-flip is
// stable) and loud the moment the camera MOVES: so at each hot spot the camera stands off, aims at the overlap, and creeps
// sideways 2 cm a frame. A 2 cm step at 10+ m moves clean pixels by well under one pixel; a fighting pixel flips colour.
// flip = share of the ground window (centre 50% x rows 40-90%) whose colour jumps > 20 between consecutive creep frames,
// counting only pixels that are NOT grass in either frame (grass texture shimmers under any camera move and is not an
// overlay; the first run measured exactly that and read as a result: 11-21 lesson). 20, not 48: a path's edge strip and its
// centre differ by ~31 a channel, so a fight between them hid under 48. `still` = the same diff, 1 s apart, not moving.
// Hot spots: Ather = two points on the long stretch where paths 8 + 12 run on top of each other (edge strip over centre
// strip; picked clear of settlements, whose knolls fill the frame) + the
// Glade path where it meets the green; Nyx = roundabout j22 (kerb + island over the ring), town squares j16 + j4 (pad over
// road), each seen from out along one of its own arms.
// M67 s1b-3 (12-01): the Glade's path + green left the Wilds in s1b-2 (glade-lots-view.tsx, zone 'glade', GLADE_GREEN in the
//   Glade's own coords): ather-glade-path is now measured IN the closed Glade (travel { kind: 'glade' }), same spot geometry;
//   the two shared-path spots are still the Wilds' (travel by waymark, each leg must land in the Wilds).
// 12-02 (world-M58nyx): Nyx roads are ribbons by DEFAULT (Alex 12-02); the Nyx leg asserts the page drew what --roads asks
//   (window.__nyxRoads, continent/page.tsx): no flag = 'ribbon', --roads legacy = 'legacy'. --dump <spot> writes that spot's
//   creep frames + a mask of the flipped pixels (red) so a flip can be SEEN: z-fight (on an overlay edge) vs a moving thing.
//   npx tsx scripts/ground-check.mts [--url https://ather.games] [--ground legacy|layers] [--roads ribbon|legacy] [--max 0.004] [--out dir] [--dump name]
import puppeteer from 'puppeteer-core'
import sharp from 'sharp'
import { mkdirSync, readFileSync } from 'fs'
import { GLADE_GREEN } from '../src/app/shimmer/open/ather/moonwell'
import { WILDS_DIR } from './lib/wilds-data.mts'   // M446: the live (v2) Wilds data root
const flag = (n: string, d: string) => { const i = process.argv.indexOf(n); return i > 0 ? process.argv[i + 1] : d }
const url = flag('--url', 'https://ather.games'), ground = flag('--ground', 'layers'), MAX = Number(flag('--max', '0.004'))
const out = flag('--out', `/tmp/ground-${ground}`), roads = flag('--roads', ''), DUMP = flag('--dump', '')
mkdirSync(out, { recursive: true })
const tiles = JSON.parse(readFileSync(WILDS_DIR + 'tiles.json', 'utf8')).tiles as { name: string; tx: number; ty: number }[]
const W = 1100, H = 680, STEPS = 8, STEP = 0.02
const sleep = (ms: number) => new Promise(r => setTimeout(r, ms))
const br = await puppeteer.launch({ protocolTimeout: 300000, executablePath: process.env.CHROME ?? '/usr/bin/chromium-browser', args: ['--no-sandbox', '--disable-dev-shm-usage', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] })
const errs: string[] = []
const hideCard = (p: any) => p.evaluate(() => { const hits = [...document.querySelectorAll('div')].filter(d => { const t = d.textContent ?? ''; return t.includes('Click to play') || (t.includes('THE DARTER') && t.includes('Press any key')) }); for (const d of hits.filter(d => !hits.some(o => o !== d && d.contains(o)))) (d as HTMLElement).style.visibility = 'hidden' }).catch(() => {})
const grab = async (p: any) => { await hideCard(p); const png = await p.screenshot({ type: 'png' }); return sharp(png).removeAlpha().raw().toBuffer() }
const grass = (r: number, g: number, b: number) => g > r + 12 && g > b + 12
const diff = (a: Buffer, b: Buffer, mask?: Buffer) => {
  let n = 0, hit = 0
  for (let y = Math.floor(H * 0.4); y < Math.floor(H * 0.9); y++) for (let x = Math.floor(W * 0.25); x < Math.floor(W * 0.75); x++) {
    const i = (y * W + x) * 3; n++
    if (grass(a[i], a[i + 1], a[i + 2]) || grass(b[i], b[i + 1], b[i + 2])) continue
    if (Math.max(Math.abs(a[i] - b[i]), Math.abs(a[i + 1] - b[i + 1]), Math.abs(a[i + 2] - b[i + 2])) > 20) { hit++; if (mask) { mask[i] = 255; mask[i + 1] = 0; mask[i + 2] = 0 } }
  }
  return hit / n
}
type Spot = { name: string; x: number; z: number; tx: number; tz: number; d: number }
/** stand `d` m back from the target along the line from (x,z), aim at it, creep sideways */
async function measure(p: any, s: Spot, place: (x: number, z: number, yaw: number, pitch: number) => Promise<void>) {
  const l = Math.hypot(s.tx - s.x, s.tz - s.z) || 1, ux = (s.tx - s.x) / l, uz = (s.tz - s.z) / l
  const sx = s.tx - ux * s.d, sz = s.tz - uz * s.d, yaw = Math.atan2(-ux, -uz), px = -uz, pz = ux
  const pitch = -Math.atan2(1.7, s.d)   // eye ~1.7 m: the target lands mid-window
  const at = (x: number, z: number) => place(x, z, yaw, pitch)
  await at(sx, sz); await sleep(4000)
  const a = await grab(p); await sleep(1000); const b = await grab(p)
  const still = diff(a, b)
  await p.screenshot({ path: `${out}/${s.name}.png` })
  let prev = b, flips = 0
  for (let k = 1; k <= STEPS; k++) {
    await at(sx + px * STEP * k, sz + pz * STEP * k); await sleep(350); const f = await grab(p); flips += diff(prev, f)
    if (DUMP === s.name) { const m = Buffer.from(f); diff(prev, f, m); await sharp(m, { raw: { width: W, height: H, channels: 3 } }).png().toFile(`${out}/${s.name}-k${k}.png`) }
    prev = f
  }
  return { name: s.name, still: +still.toFixed(5), flip: +(flips / STEPS).toFixed(5) }
}
const res: { name: string; still: number; flip: number }[] = []
// ── Ather ──
{
  const p = await (await br.createBrowserContext()).newPage(); await p.setViewport({ width: W, height: H })
  p.on('pageerror', e => errs.push(`ather: ${String(e).slice(0, 200)}`))
  await p.evaluateOnNewDocument(() => localStorage.setItem('ather:shimmer:birthRune', 'star'))
  await p.goto(`${url}/shimmer/open/ather?spine=0&hour=13&ground=${ground}`, { waitUntil: 'load', timeout: 240000 })
  await p.waitForFunction(() => typeof (window as any).__ather?.travel === 'function', { timeout: 240000 })
  for (let i = 0; i < 40 && (await p.evaluate(() => (window as any).__ather?.zone?.())) !== 'glade'; i++) { await p.evaluate(() => (window as any).__ather.travel({ kind: 'glade' })); await sleep(4000) }
  await p.waitForFunction(() => (window as any).__ather?.zone?.() === 'glade' && !!(window as any).__ather?.state, { timeout: 120000 }); await sleep(5000)
  const place = async (x: number, z: number, yaw: number, pitch: number) => { await p.evaluate((a: number, b: number, c: number, d: number) => { const g = (window as any).__ather; g.combat?.().hollows && (g.combat().hollows.length = 0); g.tp(a, b, c); g.look(c, d) }, x, z, yaw, pitch) }
  // the closed Glade first, then travel to each path merge in the Wilds by waymark (network-shot's way)
  res.push(await measure(p, { name: 'ather-glade-path', x: GLADE_GREEN.x + 5, z: GLADE_GREEN.z + GLADE_GREEN.r + 8, tx: GLADE_GREEN.x, tz: GLADE_GREEN.z + GLADE_GREEN.r, d: 8 }, place))
  // ather-shared-b RE-AIMED 12-02 (world-champflip): it stood on a hillside at (-5370,-2325) looking along the flat 10 m view, so the
  // horizon sat on the window's top row (a 1 px sky line) and the 2 cm creep across the slope moved the eye: ~0.0096 of clean edge
  // motion, not z-fight (masks docs/looks/m58-nyx-2026-12-02/shared-b-*). Now: flat ground on the same shared stretch (ground within
  // 14 m spans 0.7 m, no side slope at the eye), seen from 6 m (pitch -15.8 deg: the far horizon is ~7 deg above the window's top row).
  // Picked offline from the tiles + network-s1 (raw ground; terrain angle along the view vs the window's top row). The limit is unchanged.
  for (const [name, x, z, d] of [['ather-shared-a', -5400, -1840, 10], ['ather-shared-b', -5149, -2690, 6]] as const) {
    const t = tiles.find(t => t.tx === Math.floor((x + 500) / 1000) && t.ty === Math.floor((z + 500) / 1000))
    if (!t) { errs.push(`no tile for ${name}`); continue }
    await p.evaluate((w: any) => (window as any).__ather.travel({ kind: 'waymark', w }), { id: 'gc', tile: t.name, x: x + 10 - t.tx * 1000, y: 0, z: z + 10 - t.ty * 1000, biome: 2, made: 0 })
    await sleep(9000)
    if (!(await p.waitForFunction(() => (window as any).__ather?.zone?.() === 'wilds', { timeout: 180000 }).then(() => true, () => false))) { errs.push(`${name}: never reached the Wilds`); continue }
    await sleep(3000)
    res.push(await measure(p, { name, x: x + 10, z: z + 10, tx: x, tz: z, d }, place))
  }
  await p.close()
}
// ── Nyx ──
{
  const p = await (await br.createBrowserContext()).newPage(); await p.setViewport({ width: W, height: H })
  p.on('pageerror', e => errs.push(`nyx: ${String(e).slice(0, 200)}`))
  await p.evaluateOnNewDocument(() => localStorage.setItem('ather:shimmer:birthRune', 'star'))
  await p.goto(`${url}/shimmer/open/continent?hour=14&ground=${ground}${roads ? `&roads=${roads}` : ''}`, { waitUntil: 'load', timeout: 240000 })
  await p.waitForFunction(() => !!(window as any).__drive?.footTp, { timeout: 240000 }); await sleep(4000)
  const drew = await p.evaluate(() => (window as any).__nyxRoads), want = roads === 'legacy' ? 'legacy' : 'ribbon'
  if (drew !== want) errs.push(`nyx roads drew ${drew}, want ${want}`)
  console.log(`nyx roads: ${drew}`)
  const js = await p.evaluate(async () => (await (await fetch('/open/continent.json')).json()).network.junctions as { id: string; x: number; z: number; r: number; arms: { ang: number }[] }[])
  const place = async (x: number, z: number, yaw: number, pitch: number) => { await p.evaluate((a: number, b: number, c: number, d: number) => (window as any).__drive.footTp(a, b, c, d), x, z, yaw, pitch) }
  for (const id of ['j22', 'j16', 'j4']) {
    const j = js.find(q => q.id === id); if (!j) { errs.push(`no junction ${id}`); continue }
    const a = j.arms[0]?.ang ?? 0, out = j.r + 6   // out along its first arm, on the road, looking at the pad's edge
    res.push(await measure(p, { name: `nyx-${id}`, x: j.x + Math.cos(a) * out, z: j.z + Math.sin(a) * out, tx: j.x + Math.cos(a) * j.r * 0.5, tz: j.z + Math.sin(a) * j.r * 0.5, d: 12 }, place))
  }
  await p.close()
}
console.log(JSON.stringify({ url, ground, res, errs }))
const bad = res.filter(r => r.flip > MAX)
const pass = res.length === 6 && !bad.length && !errs.length
console.log(pass ? `PASS: ground=${ground}, every hot spot flips <= ${MAX} while the camera creeps` : `FAIL (ground=${ground}): ${bad.map(r => `${r.name} ${r.flip}`).join(', ') || errs.join('; ') || `only ${res.length}/6 spots`}`)
await br.close(); process.exit(pass ? 0 : 1)
