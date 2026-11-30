// ── M319 (audit C1): THE GROUND READS in the World Builder's Fly view (world lane, 11-30) ─────────────────────────────────────
// Alex 11-30: "the lighting in the map so I can tell where the ground [is]". READ-ONLY on the owner's Nyx builder (view keys + a
// mouse move only: no canvas click, no Save / Publish / Delete / Roll back). At 1280x800, Fly, fullscreen (F), at the audit's spots:
//   A. SLOPE SHADING: from the fixed c6 camera (the audit's low shot, pose recorded on the baseline run) the luminance spread
//      p90 - p10 of the ground region is >= SPREAD_MIN and <= SPREAD_MAX (both sides: readable, and not crushed / blown out).
//      Same from the fixed "above" camera (c4's start pose raised 120 m, pitched down).
//   B. G toggles the grid + contours: on = grid, contour and major segments drawn; the scene() mesh counts stay 9 / 1 / 1 / [];
//      G again = off, no segments.
//   C. the brush ring hugs the slope (vertical span > 0 on a slope), is depth tested (a hill hides it), and has its contact dot.
//   D. 0 page errors. Shots: docs/looks/m319-2026-11-30/<tag>-c4|c5|c6|above|grid.jpg (--tag before|after).
//   --baseline: only A's measurement + the shots + the poses (for the run BEFORE the change ships: the hooks do not exist yet).
// SETUP: OWNER_KEY in env or .env; runs on the BOX (owner-only), through tools/coord.sh browser run.
//   npx tsx scripts/builder-ground-check.mts [--url https://ather.games] [--tag after] [--baseline]
import puppeteer from 'puppeteer-core'
import sharp from 'sharp'
import { readFileSync, mkdirSync, existsSync } from 'node:fs'
const flag = (n: string, d: string) => { const i = process.argv.indexOf(n); return i > 0 ? process.argv[i + 1] : d }
const url = flag('--url', 'https://ather.games'), tag = flag('--tag', 'after'), baseline = process.argv.includes('--baseline')
const OUT = 'docs/looks/m319-2026-11-30'; mkdirSync(OUT, { recursive: true })
const KEY = process.env.OWNER_KEY || (existsSync('.env') ? /OWNER_KEY=(.+)/.exec(readFileSync('.env', 'utf8'))?.[1]?.trim() : undefined)
if (!KEY) { console.log('no OWNER_KEY (env or .env)'); process.exit(2) }
const sleep = (ms: number) => new Promise(r => setTimeout(r, ms))
let fails = 0
const ok = (c: boolean, m: string) => { console.log(`${c ? '✓' : '✗'} ${m}`); if (!c) fails++ }
interface Cam { x: number; y: number; z: number; yaw: number; pitch: number; top?: boolean }

// ── the bound, derived ──
// BASELINE (prod before M319, this script --baseline at the fixed poses below): spread p90 - p10 of the ground region's luminance
//   c6 = BASE_C6, above = BASE_ABOVE (0..255 sRGB luma). The audit's complaint is that number: one pale band.
// Measured on prod 11-30 (before-*.jpg): c6 27.2 (p10 97 / p90 125), above 53.4 (p10 90 / p90 144).
// The change bakes a hillshade whose sun face / shade face ratio is 2.38 (fly-ground.test) under a low key light. On a slope of
// one albedo that ratio alone moves luma from ~0.5x to ~1.25x of flat (a band ~0.7 x p50 wide, ~80 at p50 112) where the old
// noon light gave the 27 above; across mixed albedo (the above pose, grass / rock / sand already spread it) shading adds less.
// The bar is set BEFORE the after-run: SPREAD_MIN = 1.5 x baseline on both poses. SPREAD_MAX = 200: past it p10 is near black
// and p90 near white, i.e. crushed shadows / blown highlights (the other way to lose the ground).
const BASE_C6 = 27.2, BASE_ABOVE = 53.4, GAIN = 1.5
const SPREAD_MAX = 200
// The OTHER side (added after the first after-run read p10 7-10 = shade faces near BLACK, p50 47-61 vs 112: a spread can be
// won by crushing the shadows, which loses the ground just as surely). A shade face must still read as ground:
//   p10 >= SHADE_FLOOR = 0.4 x the baseline p50 (112): a shade face must keep at least 0.4 of flat ground's brightness (slopeShade's own floor, fly-ground.test 'never black', is ~0.6);
//   p50 within [0.75, 1.2] x the baseline p50 (exposure kept: the ground is not darkened wholesale to make the slopes read);
//   p90 <= 245 (no blown highlights).
const BASE_P50 = 112, SHADE_FLOOR = 0.4 * BASE_P50, P50_BAND: [number, number] = [0.75 * BASE_P50, 1.2 * BASE_P50], P90_MAX = 245
// the fixed poses (recorded by the --baseline run on prod 11-30: c4 = Fly's start pose over Nyx's focus, c6 = after F + C held 2.5 s)
const POSE_C4: Cam | null = { x: 0, y: 185.9, z: 140, yaw: 0, pitch: -0.55, top: false }, POSE_C6: Cam | null = { x: 0, y: 132.53, z: 140, yaw: 0, pitch: -0.55, top: false }

async function spread(file: string) {
  // the ground region: below the HUD rows (y >= 110), above the Grid button (y < 760), left of the cost meter column on its rows
  const { data, info } = await sharp(file).removeAlpha().raw().toBuffer({ resolveWithObject: true })
  const L: number[] = []
  for (let y = 110; y < Math.min(760, info.height); y += 2) for (let x = 0; x < info.width; x += 2) {
    const i = (y * info.width + x) * 3; L.push(0.2126 * data[i] + 0.7152 * data[i + 1] + 0.0722 * data[i + 2])
  }
  L.sort((a, b) => a - b)
  const q = (f: number) => L[Math.floor(f * (L.length - 1))]
  return { p10: q(0.1), p50: q(0.5), p90: q(0.9), spread: q(0.9) - q(0.1) }
}

const br = await puppeteer.launch({ protocolTimeout: 300000, executablePath: process.env.CHROME ?? '/usr/bin/chromium-browser', args: ['--no-sandbox', '--disable-dev-shm-usage', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] })
const errs: string[] = []
try {
  const ctx = await br.createBrowserContext(), p = await ctx.newPage(); await p.setViewport({ width: 1280, height: 800 })
  p.on('pageerror', e => errs.push(String(e).slice(0, 200)))
  await p.evaluateOnNewDocument('window.__name = (f) => f')
  await p.goto(`${url}/owner?key=${encodeURIComponent(KEY)}`, { waitUntil: 'domcontentloaded', timeout: 120000 })
  await p.goto(`${url}/shimmer/dev?mode=builder&map=nyx`, { waitUntil: 'load', timeout: 240000 })
  await p.waitForFunction('window.__terrain?.ready === true && window.__terrain?.map === "nyx"', { timeout: 240000, polling: 500 })
  await sleep(3000)
  ok(await p.evaluate(() => document.visibilityState) === 'visible', 'the tab is visible: the frame loop runs')
  await p.click('[data-testid="view-fly"]')
  await p.waitForFunction('typeof window.__builderFly?.scene === "function" && window.__builderFly.scene().tiles > 0', { timeout: 120000, polling: 500 })
  await sleep(6000)
  const cam = () => p.evaluate('window.__builderFly.cam()') as Promise<Cam>
  const setCam = async (c: Partial<Cam>) => { await p.evaluate((c: Partial<Cam>) => (window as any).__builderFly.setCam(c), c); await sleep(2500) }
  const shot = async (n: string) => { const f = `${OUT}/${tag}-${n}.jpg`; await p.screenshot({ path: f, type: 'jpeg', quality: 80 }); return f }
  if (POSE_C4) await setCam(POSE_C4)
  const c4 = await cam()
  await p.mouse.move(640, 560); await sleep(1500)
  await shot('c4')
  await p.keyboard.press('KeyF'); await sleep(4000)
  await shot('c5')
  const above = { ...c4, y: c4.y + 120, pitch: -0.9 }
  await setCam(above); await p.mouse.move(640, 500); await sleep(1500)
  const sAbove = await spread(await shot('above'))
  if (POSE_C6) await setCam(POSE_C6)
  else { await setCam(c4); await p.keyboard.down('KeyC'); await sleep(2500); await p.keyboard.up('KeyC'); await sleep(2500) }
  const c6 = await cam()
  const s6 = await spread(await shot('c6'))
  console.log(`poses: c4 ${JSON.stringify(c4)} c6 ${JSON.stringify(c6)}`)
  console.log(`spread: c6 ${JSON.stringify(s6)} above ${JSON.stringify(sAbove)}`)
  if (!baseline) {
    // ── A ──
    const lo6 = GAIN * BASE_C6, loA = GAIN * BASE_ABOVE
    ok(s6.spread >= lo6 && s6.spread <= SPREAD_MAX, `A. c6 slope reads: spread ${s6.spread.toFixed(1)} in [${lo6.toFixed(1)} = ${GAIN} x baseline ${BASE_C6}, ${SPREAD_MAX}] (p10 ${s6.p10.toFixed(0)} p90 ${s6.p90.toFixed(0)})`)
    ok(sAbove.spread >= loA && sAbove.spread <= SPREAD_MAX, `A. above: spread ${sAbove.spread.toFixed(1)} in [${loA.toFixed(1)} = ${GAIN} x baseline ${BASE_ABOVE}, ${SPREAD_MAX}] (p10 ${sAbove.p10.toFixed(0)} p90 ${sAbove.p90.toFixed(0)})`)
    for (const [n, m] of [['c6', s6], ['above', sAbove]] as const) {
      ok(m.p10 >= SHADE_FLOOR, `A. ${n}: shade faces still read as ground: p10 ${m.p10.toFixed(0)} >= ${SHADE_FLOOR.toFixed(0)}`)
      ok(m.p50 >= P50_BAND[0] && m.p50 <= P50_BAND[1], `A. ${n}: exposure kept: p50 ${m.p50.toFixed(0)} in [${P50_BAND[0].toFixed(0)}, ${P50_BAND[1].toFixed(0)}]`)
      ok(m.p90 <= P90_MAX, `A. ${n}: no blown highlights: p90 ${m.p90.toFixed(0)} <= ${P90_MAX}`)
    }
    // ── B ──
    type G = { grid: boolean; gridSegs: number; contourSegs: number; majorSegs: number; ringDepthTest: boolean | null; ringSpanY: number; dot: boolean; fog: number[] | null }
    const ground = () => p.evaluate('window.__builderFly.ground()') as Promise<G>
    const g0 = await ground()
    ok(!g0.grid && g0.gridSegs + g0.contourSegs + g0.majorSegs === 0, `B. grid starts off (${JSON.stringify(g0)})`)
    await setCam(above)
    await p.keyboard.press('KeyG'); await sleep(2500)
    const g1 = await ground()
    ok(g1.grid && g1.gridSegs > 100 && g1.contourSegs > 100 && g1.majorSegs > 0, `B. G: grid ${g1.gridSegs} / contour ${g1.contourSegs} / major ${g1.majorSegs} segments drawn`)
    const sc = await p.evaluate('window.__builderFly.scene()') as { tiles: number; sea: number; ring: number; other: string[] }
    ok(sc.tiles === 9 && sc.sea === 1 && sc.ring === 1 && sc.other.length === 0, `B. with the grid on the scene is still only terrain: ${JSON.stringify(sc)}`)
    await shot('grid')
    await p.keyboard.press('KeyG'); await sleep(1500)
    const g2 = await ground()
    ok(!g2.grid && g2.gridSegs + g2.contourSegs + g2.majorSegs === 0, 'B. G again: grid off, no segments')
    // ── C ── (the mouse is on the ground from the above pose)
    await p.mouse.move(700, 520); await sleep(1200)
    const g3 = await ground()
    ok(g3.ringDepthTest === true, `C. the brush ring is depth tested (a hill in front hides it): ${g3.ringDepthTest}`)
    ok(g3.ringSpanY > 0.5, `C. the ring hugs the slope: its vertical span is ${g3.ringSpanY.toFixed(2)} m (a flat ring = 0)`)
    ok(g3.dot, 'C. the contact dot marks the brush centre')
    ok(!!g3.fog && g3.fog[0] < 1000 && g3.fog[1] < 3000, `fog is nearer (${JSON.stringify(g3.fog)}, was 1500-5000)`)
  }
  await p.keyboard.press('Escape'); await sleep(500)
} catch (e) { ok(false, `threw: ${String(e).slice(0, 300)}`) }
finally { await br.close() }
ok(errs.length === 0, `0 page errors${errs.length ? ': ' + errs.slice(0, 3).join(' | ') : ''}`)
console.log(fails ? `FAIL ${fails}` : 'PASS'); process.exit(fails ? 1 : 0)
