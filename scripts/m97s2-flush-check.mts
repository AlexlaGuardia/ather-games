// ── BETA M97 s2, PLAYED: rooms may stand FLUSH, an overlap is still refused (world-M97, 2026-11-30) ─────────────────────────
// Alex 11-23: "the player could place multiple next to each other". rooms.ts canPlace (ebfbc1fd): only a real overlap refuses
// (5 mm float slack); it was a 1 m gap ("Too close to your ..."). SETUP (stated): a non-owner browser at 1280x800, the works seeded
// with ONE raised shell Rinnshop at S, a bag of goldwood logs. Through the planning table (real E + clicks, the m276 path):
// 1. a second Rinnshop set edge to edge against it (x = S.x - 8, the Rinnshop is 8 wide): accepted, NO gap (shared edge x0 == x1)
// 2. a third set half over the first (x = S.x + 4): refused, the HUD says "That overlaps your Rinnshop.", the works unchanged
// Hooks: __ather.tp / __build.to move the view, __build.point reads the pointer's ground point; placing takes a real click.
//   npx tsx scripts/m97s2-flush-check.mts [--url https://ather.games] [--out dir]
import puppeteer from 'puppeteer-core'
import { mkdirSync } from 'fs'
import { TABLE, canPlace, footprint, ROOMS, type Works } from '../src/app/shimmer/open/ather/rooms'
import { STARTING_SQUARES } from '../src/app/shimmer/open/ather/plot'
import { dismissStartCard } from './lib/start-card.mts'
const flag = (n: string, d: string) => { const i = process.argv.indexOf(n); return i > 0 ? process.argv[i + 1] : d }
const url = flag('--url', 'https://ather.games'), out = flag('--out', '/tmp/m97s2')
mkdirSync(out, { recursive: true })
const sleep = (ms: number) => new Promise(r => setTimeout(r, ms))
let fails = 0
const ok = (c: boolean, m: string) => { console.log(`${c ? '✓' : '✗'} ${m}`); if (!c) fails++ }
const W = ROOMS.rinnshop.w
const shellAt = (x: number, z: number, id: string) => ({ id, kind: 'rinnshop' as const, x, z, q: 0, placedAt: 1, doneAt: 2, shell: true })
// a spot S on the start ground where S, its flush neighbour (S.x - W) and the overlap spot (S.x + W/2) all stand on held ground
// (checked with the game's own canPlace on an empty plot, so the only thing that can refuse in the browser is the room beside it)
const owned = new Set<string>(STARTING_SQUARES), empty = { v: 1, rooms: [], chests: [], pieces: [] } as unknown as Works
let S: { x: number; z: number } | null = null
for (let x = -150; x <= -70 && !S; x += 2) for (let z = 70; z <= 160 && !S; z += 2)
  if ([x, x - W, x + W / 2].every(px => canPlace(empty, owned, 'rinnshop', px, z, 0).ok)) S = { x, z }
if (!S) { console.log('✗ setup: no clear spot for three Rinnshops on the start ground'); process.exit(1) }
const FLUSH = { x: S.x - W, z: S.z }, OVER = { x: S.x + W / 2, z: S.z }
const seeded = { ...empty, rooms: [shellAt(S.x, S.z, 'rinnshop-m97s2')] } as unknown as Works
ok(canPlace(seeded, owned, 'rinnshop', FLUSH.x, FLUSH.z, 0).ok && !canPlace(seeded, owned, 'rinnshop', OVER.x, OVER.z, 0).ok,
  `setup: S (${S.x}, ${S.z}); flush spot (${FLUSH.x}, ${FLUSH.z}), overlap spot (${OVER.x}, ${OVER.z}) by the source rule`)

const br = await puppeteer.launch({ protocolTimeout: 300000, executablePath: process.env.CHROME ?? '/usr/bin/chromium-browser', args: ['--no-sandbox', '--disable-dev-shm-usage', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] })
const p = await (await br.createBrowserContext()).newPage(); await p.setViewport({ width: 1280, height: 800 })
const errs: string[] = []; p.on('pageerror', e => errs.push(String(e).slice(0, 200)))
await p.evaluateOnNewDocument('window.__name = (f) => f')
await p.evaluateOnNewDocument((w: string) => {
  if (sessionStorage.getItem('m97s2')) return; sessionStorage.setItem('m97s2', '1')
  localStorage.setItem('ather:shimmer:birthRune', 'star')
  const slots: unknown[] = Array(32).fill(null); for (let i = 8; i < 14; i++) slots[i] = { id: 'goldwood_log', n: 40 }
  localStorage.setItem('open.inv.v1', JSON.stringify({ v: 1, slots, gifts: ['bait1'] }))
  localStorage.setItem('open.works.v1', w)
}, JSON.stringify(seeded))
const read = (k: string) => p.evaluate(key => JSON.parse(localStorage.getItem(key) ?? 'null'), k)
const rooms = async () => (((await read('open.works.v1'))?.rooms ?? []) as { id: string; kind: string; x: number; z: number; q: number }[])
const shot = async (n: string) => { try { await p.screenshot({ path: `${out}/${n}.png` }) } catch { /* slow frame */ } }
const tp = async (x: number, z: number, yaw: number) => { await p.evaluate((a, b, c) => (window as any).__ather.tp(a, b, c), x, z, yaw); await sleep(1500) }
const click = async (sel: string) => { const b = await p.evaluate(s => { const e = document.querySelector<HTMLElement>(s); if (!e) return null; e.scrollIntoView({ block: 'center' }); const r = e.getBoundingClientRect(); return { x: r.x + r.width / 2, y: r.y + r.height / 2 } }, sel); if (b) await p.mouse.click(b.x, b.y); await sleep(350); return !!b }
const openTable = async () => { await tp(TABLE.x + 1.6, TABLE.z + 1.6, Math.PI / 4); await p.keyboard.press('e'); await sleep(1500); return p.evaluate(() => !!document.querySelector('[data-act="wall-catalog"]')) }
const openCard = async (k: string) => { await click('[data-act="wall-catalog"]'); await sleep(600); const on = await click(`[data-pick="${k}"]`); await sleep(500); return on }
// rooms snap to the metre: aim the pointer until its ground point rounds to the target (a coarse grid, then a fine pass round the best)
const aim = async (t: { x: number; z: number }) => {
  const vw = await p.evaluate(() => [innerWidth, innerHeight]) as number[]
  let best = { x: vw[0] / 2, y: vw[1] / 2, d: Infinity }
  const probe = async (gx: number, gy: number) => {
    await p.mouse.move(gx, gy); await sleep(120)
    const q = await p.evaluate(() => (window as any).__build.point()) as { x: number; z: number } | null
    if (q) { const d = Math.hypot(q.x - t.x, q.z - t.z); if (d < best.d) best = { x: gx, y: gy, d } }
  }
  for (let gy = 200; gy <= vw[1] - 60; gy += 50) for (let gx = 40; gx <= vw[0] - 40; gx += 60) await probe(gx, gy)
  const c = { ...best }; for (let dy = -30; dy <= 30; dy += 6) for (let dx = -36; dx <= 36; dx += 6) await probe(c.x + dx, c.y + dy)
  await p.mouse.move(best.x - 3, best.y); await sleep(300); await p.mouse.move(best.x, best.y); await sleep(800)
  return best
}
const hudHas = (re: string) => p.evaluate(r => new RegExp(r).test(document.body.innerText), re)

await p.goto(`${url}/shimmer/open/ather?spine=0&hour=14&home=1`, { waitUntil: 'load', timeout: 180000 })
await p.waitForFunction(() => !!(window as any).__ather?.state, { timeout: 180000 }); await sleep(2500)
await dismissStartCard(p)
ok((await rooms()).length === 1, 'setup: the one shell Rinnshop loaded')

// 1. flush, edge to edge
const up = await openTable()
let built = up && (await openCard('rinnshop')) && (await click('[data-build-card="rinnshop"] [data-act="build"] button')); await sleep(1200)
await p.evaluate((x, z) => (window as any).__build.to(x, z), S.x - W / 2, S.z); await sleep(2500)
let a = await aim(FLUSH); await shot('m97s2-0-aim-flush')
await p.mouse.click(a.x, a.y); await sleep(1500); await shot('m97s2-1-flush-placed')
const r1 = await rooms(), placed = r1.find(r => r.id !== 'rinnshop-m97s2')
ok(!!built && a.d < 0.5 && r1.length === 2 && !!placed && placed.x === FLUSH.x && placed.z === FLUSH.z,
  `a second Rinnshop sets FLUSH at (${placed?.x}, ${placed?.z}) through the table (aim off ${a.d.toFixed(2)} m; rooms ${r1.length})`)
if (placed) {
  const f0 = footprint('rinnshop', S.x, S.z, 0), f1 = footprint('rinnshop', placed.x, placed.z, placed.q)
  ok(Math.abs(f1.x1 - f0.x0) < 1e-6, `no gap: the new room's edge x ${f1.x1} meets the first's x ${f0.x0} (was refused within 1 m before s2)`)
}

// 2. overlap, half over the first room: refused with the overlap line, works unchanged
built = (await openCard('rinnshop')) && (await click('[data-build-card="rinnshop"] [data-act="build"] button')); await sleep(1200)
await p.evaluate((x, z) => (window as any).__build.to(x, z), OVER.x, OVER.z); await sleep(2500)   // centre on it: the first run's view stopped short (aim 0.98 m off)
a = await aim(OVER); await shot('m97s2-2-aim-overlap')
await p.mouse.click(a.x, a.y); await sleep(700)
const said = await hudHas('That overlaps your Rinn Pad')   // M378
await shot('m97s2-3-overlap-refused')
const r2 = await rooms()
ok(!!built && a.d < 0.5 && r2.length === 2, `the overlapping Rinnshop at (${OVER.x}, ${OVER.z}) is refused (aim off ${a.d.toFixed(2)} m; rooms still ${r2.length})`)
ok(said, `the refusal reads "That overlaps your Rinn Pad."${said ? '' : ' (not seen in the HUD)'}`)
await p.keyboard.press('Escape'); await sleep(600)
ok(errs.length === 0, `0 page errors${errs.length ? ': ' + errs.join(' | ') : ''}`)
await br.close()
console.log(fails ? `m97s2-flush-check: ${fails} FAIL` : 'PASS: two Rinnshops stand flush edge to edge; an overlap is refused with "That overlaps your Rinnshop."')
process.exit(fails ? 1 : 0)
