// ── BETA M273 s3: WORKROOM IDLERS, PLAYED (390x844 touch; --desk = 1280x800). Non-owner, a seeded scratch keeper.
//  A. a keeper owning Sporeling + Dustwhisker, an Alchemy Desk and a raised Farm room on the plot, a finished Health Salve run
//     waiting at the Desk: Sporeling idles within 2.5 m of the Desk (moves, every frame on clear ground), Dustwhisker idles
//     in/by the Farm (inside its footprint + 0.5 m); E at the Desk still opens it, the waiting bottle lands = a craft, and
//     Sporeling DANCES on it (its dance counter ticks, the bottles reach the bag).
//  B. same Mana'mals, no Desk and no Farm: nothing shows.  C. Desk + Farm, no Mana'mal: nothing shows.  0 page errors.
//   npx tsx scripts/m273s3-idlers-check.mts [--url https://ather.games] [--out dir] [--desk]
import puppeteer, { type Page } from 'puppeteer-core'
import { mkdirSync } from 'fs'
import { dismissStartCard } from './lib/start-card.mts'
import { aimAt } from './lib/aim.mts'
import { KEEP_CLEAR, footprint } from '../src/app/shimmer/open/ather/rooms'
import { STARTING_SQUARES, squareAt, sqId } from '../src/app/shimmer/open/ather/plot'
const flag = (n: string, d: string) => { const i = process.argv.indexOf(n); return i > 0 ? process.argv[i + 1] : d }
const desk = true /* M305 desktop only (was process.argv.includes('--desk')) */
// --owner (assets-owed-proofs 11-30, s3 follow-up 35efd295): log in as the owner first (the Sporeling glb is owner-only), and assert the
//  dance plays the glb's 'dance' CLIP by name (row.clip === 'dance' while she dances), not the glow's code hop
const OWNER = process.argv.includes('--owner') ? (process.env.OWNER_KEY || '') : ''
if (process.argv.includes('--owner') && !OWNER) { console.log('--owner needs OWNER_KEY'); process.exit(2) }
const url = flag('--url', 'https://ather.games'), out = flag('--out', `/tmp/m273s3${desk ? '-desk' : ''}`); mkdirSync(out, { recursive: true })
let fails = 0
const ok = (c: boolean, m: string) => { console.log(c ? '  ok  ' : '  FAIL', m); if (!c) fails++ }
const sleep = (ms: number) => new Promise(r => setTimeout(r, ms))
const poll = async (fn: () => Promise<boolean>, ms = 90000) => { const t = Date.now(); while (Date.now() - t < ms) { if (await fn().catch(() => false)) return true; await sleep(700) } return false }

// a clear held spot (plot-brew-check's search): room for a Farm room and the Desk side by side
const held = new Set(STARTING_SQUARES)
const isHeld = (x: number, z: number) => { const s = squareAt(x, z); return !!s && held.has(sqId(s.i, s.j)) }
let spot: { x: number; z: number } | null = null
for (const R of [14, 12]) {
  for (let z = -150; z <= 150 && !spot; z++) for (let x = -150; x <= 150 && !spot; x++) {
    let good = KEEP_CLEAR.every(c => Math.hypot(c.x - x, c.z - z) > c.r + R)
    for (let a = 0; a < 16 && good; a++) for (const d of [0, R / 2, R]) { if (!isHeld(x + Math.cos(a * Math.PI / 8) * d, z + Math.sin(a * Math.PI / 8) * d)) good = false }
    if (good) spot = { x, z }
  }
  if (spot) break
}
if (!spot) { console.log('no clear held spot'); process.exit(1) }
const DESK = { id: 'm273s3-desk', item: 'alc_desk', x: spot.x + 5, z: spot.z, q: 0, placedAt: 1 }
const FARM = { id: 'farm-m273s3', kind: 'farm', x: spot.x - 6, z: spot.z, q: 0, placedAt: 1, doneAt: 2 }
const FP = footprint('farm', FARM.x, FARM.z, FARM.q)
const WORKS = JSON.stringify({ v: 1, rooms: [FARM], chests: [], pieces: [DESK] }), EMPTY = JSON.stringify({ v: 1, rooms: [], chests: [], pieces: [] })
const RUNS = JSON.stringify({ [DESK.id]: { potion: 'health', k: 3, spent: [{ id: 'alc:rinnscale_dust:D', n: 1 }, { id: 'alc:golden_dew_extract:D', n: 1 }], start: 1000, ms: 8000 } })
console.log(`desk at ${DESK.x},${DESK.z}; farm at ${FARM.x},${FARM.z}`)

const br = await puppeteer.launch({ protocolTimeout: 300000, executablePath: process.env.CHROME ?? '/usr/bin/chromium-browser', args: ['--no-sandbox', '--disable-dev-shm-usage', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] })
const errs: string[] = []
const page = async (tag: string, met: string[], works: string) => {
  const ctx = await br.createBrowserContext(), p = await ctx.newPage()
  await p.setViewport(desk ? { width: 1280, height: 800 } : { width: 1280, height: 800 })
  p.on('pageerror', e => errs.push(`${tag}: ${String(e).slice(0, 200)}`))
  if (OWNER) { await p.goto(`${new URL(url).origin}/owner?key=${encodeURIComponent(OWNER)}`, { waitUntil: 'domcontentloaded', timeout: 60000 }).catch(() => {}); await p.goto(`${new URL(url).origin}/api/owner`, { waitUntil: 'load', timeout: 60000 }); if (!await p.evaluate(() => fetch('/api/owner', { cache: 'no-store' }).then(r => r.json()).then(d => !!d.owner))) { ok(false, `${tag}. owner cookie took`); process.exit(1) } }
  await p.evaluateOnNewDocument('window.__name = (f) => f')
  await p.evaluateOnNewDocument((co: string, w: string, runs: string) => {
    if (sessionStorage.getItem('m273s3')) return
    sessionStorage.setItem('m273s3', '1')
    localStorage.setItem('ather:shimmer:birthRune', 'star')
    localStorage.setItem('open.tutorial.v1', JSON.stringify({ v: 1, live: false, greg: { welcome: true, moglins: true, spirits: true, wilds: true }, heard: ['otto', 'tess', 'bonn', 'fennel'], gifts: ['grimoire', 'spike', 'pruner', 'seeds', 'bait', 'rinquest'], b2: 'accepted', baitDay: null }))
    localStorage.setItem('open.companion.v1', co); localStorage.setItem('open.works.v1', w); localStorage.setItem('open.alchemy.v1', runs)
  }, JSON.stringify({ active: null, met, sentHome: true }), works, RUNS)
  await p.goto(`${url}/shimmer/open/ather?spine=0&hour=14`, { waitUntil: 'load', timeout: 180000 })
  await dismissStartCard(p, 90000)
  if (!desk) { await p.mouse.click(195, 844 - 200); await sleep(600) }   // past the touch intro (plot-brew-check / lift-phone-check)
  await p.waitForFunction(() => !!(window as any).__ather?.state && !!(window as any).__manamal, { timeout: 180000, polling: 1000 }); await sleep(4000)
  return p
}
type Row = { id: string; at: string; ax: number; az: number; x: number; z: number; frames: number; bad: number; dances: number; dancing: boolean; clip?: string | null }
const rows = (p: Page) => p.evaluate(() => JSON.parse(JSON.stringify((window as any).__workroomIdlers?.list ?? []))) as Promise<Row[]>
const row = async (p: Page, id: string) => (await rows(p)).find(r => r.id === id)
const isPhone = (p: Page) => p.evaluate(() => window.innerWidth < 500)
const tap = async (p: Page, sel: string) => { const b = await p.evaluate((s: string) => { const e = document.querySelector<HTMLElement>(s); if (!e) return null; const r = e.getBoundingClientRect(); return { x: r.x + r.width / 2, y: r.y + r.height / 2 } }, sel); if (!b) return false; if (await isPhone(p)) await p.mouse.click(b.x, b.y); else await p.mouse.click(b.x, b.y); return true }

// ── A
{
  const p = await page('A', ['sporeling', 'dustwhisker'], WORKS)
  ok(await p.evaluate(() => (window as any).__ather.zone()) === 'plot', 'A. at home')
  const w = await p.evaluate(() => (window as any).__ather.works())
  ok(w.pieces.includes('alc_desk') && w.rooms.includes('farm'), `A. the plot draws the Desk + Farm (${JSON.stringify(w)})`)
  ok(await poll(async () => ((await row(p, 'sporeling'))?.frames ?? 0) > 40 && ((await row(p, 'dustwhisker'))?.frames ?? 0) > 40, 120000), `A. both idlers live (${JSON.stringify(await rows(p))})`)
  // sample ~60 s of their own frames, capped at 5 min wall
  const pts: Record<string, { x: number; z: number }[]> = { sporeling: [], dustwhisker: [] }
  let maxDesk = 0, outFarm = 0
  const f0 = (await row(p, 'sporeling'))?.frames ?? 0, t0 = Date.now()
  while (Date.now() - t0 < 300000 && ((await row(p, 'sporeling'))?.frames ?? 0) - f0 < 1200) {
    for (const r of await rows(p)) {
      pts[r.id]?.push({ x: r.x, z: r.z })
      if (r.id === 'sporeling') maxDesk = Math.max(maxDesk, Math.hypot(r.x - DESK.x, r.z - DESK.z))
      if (r.id === 'dustwhisker' && !(r.x > FP.x0 - 0.5 && r.x < FP.x1 + 0.5 && r.z > FP.z0 - 0.5 && r.z < FP.z1 + 0.5)) outFarm++
    }
    await sleep(1000)
  }
  const span = (a: { x: number; z: number }[]) => { let s = 0; for (const u of a) for (const v of a) s = Math.max(s, Math.hypot(u.x - v.x, u.z - v.z)); return s }
  const s = await row(p, 'sporeling'), d = await row(p, 'dustwhisker')
  ok(s?.at === 'alc' && pts.sporeling.length >= 10 && maxDesk <= 2.5 && span(pts.sporeling) > 0.2, `A. Sporeling idles by the Desk: ${pts.sporeling.length} samples, max ${maxDesk.toFixed(2)} m from it, moved ${span(pts.sporeling).toFixed(2)} m`)
  ok(d?.at === 'farm' && pts.dustwhisker.length >= 10 && outFarm === 0, `A. Dustwhisker idles in the Farm: ${pts.dustwhisker.length} samples, ${outFarm} outside its footprint, at (${d?.x.toFixed(1)}, ${d?.z.toFixed(1)})`)
  ok(s?.bad === 0 && d?.bad === 0, `A. every frame on clear ground (bad ${s?.bad} / ${d?.bad})`)
  await p.evaluate((x: number, z: number) => (window as any).__ather.tp(x, z, 0), DESK.x, DESK.z + 3.2); await sleep(1500)
  await aimAt(p, DESK.x, DESK.z, 0.4); await sleep(800)
  await p.screenshot({ path: `${out}/a-desk.png` }).catch(() => {})
  // E at the Desk: it opens, and the waiting bottle lands = a craft
  const d0 = (await row(p, 'sporeling'))?.dances ?? 0
  let opened = false
  for (let i = 0; i < 3 && !opened; i++) {
    await p.evaluate((x: number, z: number) => (window as any).__ather.tp(x, z, 0), DESK.x, DESK.z + 1.5); await sleep(1500)
    await aimAt(p, DESK.x, DESK.z, 0.6)
    // E straight after the aim (a 390 viewport turns the view off the aim within seconds: logged yaw 1.3-2.7 after aiming at 0);
    // the touch 'use' chip as well when it shows
    await p.keyboard.press('e')
    if (await isPhone(p) && !(await p.$('[data-panel="alchemy"]')) && await p.$('[data-touch="use"][data-touch-near]')) await tap(p, '[data-touch="use"][data-touch-near]')
    opened = await poll(async () => !!(await p.$('[data-panel="alchemy"]')), 8000)
    if (!opened) console.log('   (try', i, JSON.stringify(await p.evaluate(() => { const g = (window as any).__ather, s = g.state(); return { px: s.px ?? s.x, pz: s.pz ?? s.z, yaw: s.yaw, near: g.near?.() ?? null, panel: g.panel?.() ?? null, chips: [...document.querySelectorAll('[data-touch]')].map(e => e.getAttribute('data-touch') + (e.hasAttribute('data-touch-near') ? '*' : '')) } })), ')')
  }
  ok(opened, 'A. E at the Desk still opens it')
  const bottles = async () => p.evaluate(() => { let n = 0; for (const s of JSON.parse(localStorage.getItem('open.inv.v1') ?? 'null')?.slots ?? []) if (s?.id?.startsWith('potion:health:')) n += s.n; return n })
  ok(await poll(async () => (await bottles()) >= 2, 20000), `A. the waiting Health Salve landed (${await bottles()} in the bag)`)
  const danced = await poll(async () => ((await row(p, 'sporeling'))?.dances ?? 0) > d0, 20000)
  let clip: string | null | undefined
  if (OWNER) { const t = Date.now(); while (Date.now() - t < 2400 && clip !== 'dance') { clip = (await row(p, 'sporeling'))?.clip as string | null | undefined; if (clip !== 'dance') await sleep(100) } }
  await sleep(300); await p.screenshot({ path: `${out}/a-dance.png` }).catch(() => {})
  ok(danced, `A. Sporeling danced on the craft (dances ${d0} -> ${(await row(p, 'sporeling'))?.dances})`)
  if (OWNER) ok(clip === 'dance', `A. (owner) the dance plays the Sporeling glb's 'dance' clip by name (row.clip ${clip})`)
  ok(((await row(p, 'dustwhisker'))?.dances ?? 0) === 0, 'A. Dustwhisker does not dance (Farm)')
  await p.close()
}
// ── B: the Mana'mals, no rooms
{
  const p = await page('B', ['sporeling', 'dustwhisker'], EMPTY); await sleep(8000)
  ok((await rows(p)).length === 0, `B. no Desk, no Farm: nothing shows (${JSON.stringify(await rows(p))})`)
  await p.close()
}
// ── C: the rooms, no Mana'mal
{
  const p = await page('C', [], WORKS); await sleep(8000)
  ok((await rows(p)).length === 0, `C. no Mana'mal: nothing shows (${JSON.stringify(await rows(p))})`)
  await p.close()
}
ok(errs.length === 0, `0 page errors (${errs.slice(0, 3).join(' | ')})`)
await br.close()
console.log(fails ? `M273 s3 check: ${fails} FAIL` : 'M273 s3 check: ALL PASS')
process.exit(fails ? 1 : 0)
