// BETA M301 s3 (2026-11-29): the SCULPT BENCH's SHOES (a mirrored pair of ONE shape) + the owner's keeper wearing saved scarf,
// belt AND shoes, proven with REAL saves on the check keys (?sculptcheck=1 on the game page = the wear code reads zz-check-*).
// OWNER, phone 390x844, box browser (garden + bench only, never the Wilds). Alex's own torso / scarf / belt / shoes are snapshotted
// first and asserted byte-identical at the end; every save goes to zz-check-* keys; every other non-GET is stubbed.
//   A. bench: Shoes piece (key F) frames the feet; brushing the LEFT shoe moves the one shape (the right is the same geometry
//      mirrored) and leaves torso / scarf / belt bit-identical; a stroke on the RIGHT shoe lands in the shoe's own space (mirror) and
//      moves the same shape; per-piece undo; Fit to feet = the base box; save + reload; View Torso / Feet.
//   B. garden ?sculptcheck=1: the owner's keeper wears the check torso + scarf + belt + shoes; both feet wear the shoe and move with
//      the walk / run clips; a non-owner keeper is unchanged.
//   C. 0 page errors.
//   OWNER_KEY=... npx tsx scripts/m301s3-shoes-check.mts [--url https://ather.games] [--shots docs/looks/m301s3-2026-11-29]
import puppeteer, { type Page, type Browser } from 'puppeteer-core'
import { mkdirSync } from 'fs'
import { dismissStartCard } from './lib/start-card.mts'
const flag = (n: string, d: string) => { const i = process.argv.indexOf(n); return i > 0 ? process.argv[i + 1] : d }
const url = flag('--url', 'https://ather.games'), shots = flag('--shots', ''), KEY = process.env.OWNER_KEY
if (shots) mkdirSync(shots, { recursive: true })
if (!KEY) { console.error('no OWNER_KEY'); process.exit(2) }
const sleep = (ms: number) => new Promise(r => setTimeout(r, ms)); let fails = 0
const ok = (c: boolean, m: string) => { console.log(`${c ? 'PASS' : 'FAIL'} ${m}`); if (!c) fails++ }
const errs: string[] = []
type V3 = [number, number, number]
type Feet = { name: string; shoe: boolean; verts: number[]; world: V3; local: V3 }[]
type W = { __sculpt: { piece: () => string; pos: () => number[]; posOf: (p: string) => number[]; baseOf: (p: string) => number[]; shoeAt: V3; view: () => string; state: () => { piece: string; view: string; depths: Record<string, number>; loaded: boolean; check: boolean } }
  __sculptHit: (x: number, y: number) => { p: V3; n: V3; pw: V3 } | null; __sculptScreen: (p: V3) => [number, number]; __sculptShoes: () => { both: boolean; shared: boolean; detL: number; detR: number }
  __keeperSculpt?: { torso: number; scarf: number; belt: number; shoes: number } | null; __keeperFeet?: () => Feet; __keeperClips?: { play: (id: string, ms: number) => void }
  __ather?: { zone: () => string; travel: (z: object) => void; state?: unknown } }
const until = async (f: () => Promise<boolean>, ms: number) => { const t = Date.now() + ms; while (Date.now() < t) { if (await f().catch(() => false)) return true; await sleep(800) } return false }
const maxDiff = (a: number[], b: number[]) => { let m = 0; for (let i = 0; i < a.length; i++) m = Math.max(m, Math.abs(a[i] - b[i])); return m }
const same = (a: number[], b: number[]) => a.length === b.length && a.every((v, i) => Object.is(v, b[i]))
const bounds = (a: number[]) => { const b = [Infinity, Infinity, Infinity, -Infinity, -Infinity, -Infinity]; for (let i = 0; i < a.length; i += 3) for (let c = 0; c < 3; c++) { b[c] = Math.min(b[c], a[i + c]); b[c + 3] = Math.max(b[c + 3], a[i + c]) } return b }
const TUT = { v: 1, live: false, greg: { welcome: true, moglins: true, spirits: true, wilds: true }, heard: ['otto', 'tess', 'bonn', 'fennel'], gifts: ['grimoire', 'spike', 'pruner', 'seeds', 'bait', 'rinquest'], b2: 'accepted', baitDay: null, m70: 'none', m70node: null, m70side: 'none', folded: true }
const SHOE_N = 31 * 48 + 2, SHOE_TRI_VERTS = 2 * 48 * 31 * 3, HX = 0.22, HY = 0.105, HZ = 0.3

const br: Browser = await puppeteer.launch({ protocolTimeout: 600000, executablePath: process.env.CHROME ?? '/usr/bin/chromium-browser', args: ['--no-sandbox', '--disable-dev-shm-usage', '--mute-audio', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] })
async function page(tag: string, owner: boolean): Promise<Page> {
  const p = await (await br.createBrowserContext()).newPage()
  await p.setViewport({ width: 390, height: 844, isMobile: true, hasTouch: true })
  p.on('pageerror', e => errs.push(`${tag}: ${String(e).slice(0, 240)}`))
  await p.evaluateOnNewDocument('window.__name = (f) => f')
  if (owner) { await p.goto(`${url}/owner?key=${encodeURIComponent(KEY!)}`, { waitUntil: 'domcontentloaded', timeout: 60000 }).catch(() => {}); await sleep(1200) }
  await p.evaluateOnNewDocument((tut: unknown) => {
    const f = window.fetch.bind(window)
    window.fetch = (u, i) => ((i?.method ?? 'GET').toUpperCase() !== 'GET' && !String(u).includes('/shimmer/save-sculpt')) ? Promise.resolve(new Response('{}', { status: 200 })) : f(u, i)
    navigator.sendBeacon = () => true
    if (sessionStorage.getItem('m301s3')) return; sessionStorage.setItem('m301s3', '1')
    localStorage.setItem('ather:shimmer:birthRune', 'star'); localStorage.setItem('open.tutorial.v1', JSON.stringify(tut)); localStorage.setItem('open:sculpt-wear.v1', '1')
  }, TUT)
  return p
}
const KEYS = ['torso', 'scarf', 'belt', 'shoes'] as const
let alex = ''
const getFile = (p: Page) => p.evaluate(async () => (await (await fetch('/shimmer/save-sculpt', { cache: 'no-store' })).json()))
const post = (p: Page, body: object) => p.evaluate(async (b: object) => (await fetch('/shimmer/save-sculpt', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(b) })).status, body)
try {
  // ── A · the bench ──
  const p = await page('bench', true)
  const f0 = await getFile(p)
  alex = JSON.stringify(KEYS.map(k => f0.sculpts?.[k] ?? null))
  console.log(`Alex's saved pieces before the run: ${KEYS.map(k => `${k} ${f0.sculpts?.[k]?.offsets?.length ?? 'none'}`).join(', ')}`)
  for (const k of KEYS) await post(p, { piece: `zz-check-${k}`, remove: true })
  const posOf = (pc: string) => p.evaluate((pc: string) => (window as unknown as W).__sculpt.posOf(pc), pc)
  const st = () => p.evaluate(() => (window as unknown as W).__sculpt.state())
  const screenOf = (v: V3) => p.evaluate((v: V3) => (window as unknown as W).__sculptScreen(v), v)
  const hitAt = (x: number, y: number) => p.evaluate((x: number, y: number) => (window as unknown as W).__sculptHit(x, y), x, y)
  const tap = async (sel: string) => { await p.click(sel).catch(e => ok(false, `tap ${sel}: ${e}`)); await sleep(300) }
  const click = async (x: number, y: number) => { await p.mouse.move(x, y); await p.mouse.down(); await sleep(60); await p.mouse.up(); await sleep(300) }
  const shot = async (n: string, q: Page = p) => { if (shots) { await sleep(600); await q.screenshot({ path: `${shots}/${n}.png` }) } }
  const status = () => p.$eval('[data-sculpt-status]', e => e.textContent ?? '')
  const setRange = (sel: string, v: string) => p.evaluate((sel: string, v: string) => { const el = document.querySelector(sel) as HTMLInputElement; Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!.call(el, v); el.dispatchEvent(new Event('input', { bubbles: true })) }, sel, v)
  async function openBench() {
    await p.goto(`${url}/shimmer/dev/keeper-body?sculptcheck=1&sculpt=1`, { waitUntil: 'domcontentloaded', timeout: 90000 })
    await dismissStartCard(p).catch(() => {})
    await p.waitForFunction(() => (window as unknown as W).__sculpt?.state().loaded && (window as unknown as W).__sculptHit, { timeout: 90000 })
    await sleep(1200)
  }
  await openBench()
  ok((await st()).check, 'the bench opens in check mode (zz-check-* keys only)')
  ok(!!(await p.$('[data-sculpt-piece="shoes"]')) && !!(await p.$('[data-sculpt-view="feet"]')) && !!(await p.$('[data-sculpt-view="torso"]')), 'PIECE: Shoes button + VIEW: Torso / Feet')
  const t0 = await posOf('torso'), sc0 = await posOf('scarf'), b0 = await posOf('belt'), sh0 = await posOf('shoes')
  ok(sh0.length === SHOE_N * 3, `the shoe is ${SHOE_N} vertices (${sh0.length / 3})`)
  await p.keyboard.press('KeyF'); await sleep(700)
  const s1 = await st()
  ok(s1.piece === 'shoes' && s1.view === 'feet', `key F: Shoes is the active piece and the camera frames the feet (${s1.piece}, ${s1.view})`)
  const pair = await p.evaluate(() => (window as unknown as W).__sculptShoes())
  ok(pair.both && pair.shared && pair.detL > 0 && pair.detR < 0, `the pair: one geometry under both shoes, the right one mirrored (${JSON.stringify(pair)})`)
  await shot('a-shoes-feet-view')

  const AT = await p.evaluate(() => (window as unknown as W).__sculpt.shoeAt)
  const vi = (r: number, k: number) => 1 + (r - 1) * 48 + k
  const loc = (a: number[], i: number): V3 => [a[i * 3], a[i * 3 + 1], a[i * 3 + 2]]
  // aim INSIDE a triangle next to the vertex (ring r, seg k), never exactly at a vertex: a ray through a shared vertex can slip
  // between its triangles (Moller-Trumbore edge precision) and report the far side
  const aim = (a: number[], r: number, k: number): V3 => { const q = [loc(a, vi(r, k)), loc(a, vi(r + 1, k)), loc(a, vi(r + 1, k + 1))]; return [0, 1, 2].map(c => (q[0][c] + q[1][c] + q[2][c]) / 3) as V3 }
  const leftW = (v: V3): V3 => [v[0] + AT[0], v[1] + AT[1], v[2] + AT[2]], rightW = (v: V3): V3 => [-v[0] - AT[0], v[1] + AT[1], v[2] + AT[2]]
  await setRange('[data-sculpt-strength]', '1'); await setRange('[data-sculpt-radius]', '0.1'); await sleep(200)
  // LEFT shoe, upper front-outer side
  const jL = vi(10, 4), vL = loc(sh0, jL)
  const [lx, ly] = await screenOf(leftW(aim(sh0, 10, 4)))
  const hl = await hitAt(lx, ly)
  ok(!!hl && Math.hypot(hl.p[0] - vL[0], hl.p[1] - vL[1], hl.p[2] - vL[2]) < 0.03, `a click on the left shoe lands in the shoe's space at the vertex (${hl?.p.map(v => v.toFixed(3))})`)
  for (let k = 0; k < 3; k++) await click(lx, ly)
  const sh1 = await posOf('shoes')
  const r0 = Math.hypot(...vL), r1 = Math.hypot(...loc(sh1, jL))
  ok(r1 > r0 + 0.01, `brushing (pull) the left shoe pushes the one shape out (${r0.toFixed(3)} -> ${r1.toFixed(3)})`)
  ok(same(await posOf('torso'), t0) && same(await posOf('scarf'), sc0) && same(await posOf('belt'), b0), 'brushing the shoes leaves every torso + scarf + belt vertex bit-identical')
  // the right shoe draws the same vertices mirrored: a click on the right shoe at the stroke's mirror lands on the SCULPTED surface
  const [mx, my] = await screenOf(rightW(aim(sh1, 10, 4)))
  const hm = await hitAt(mx, my)
  ok(!!hm && Math.hypot(hm.p[0] - sh1[jL * 3], hm.p[1] - sh1[jL * 3 + 1], hm.p[2] - sh1[jL * 3 + 2]) < 0.03 && hm.pw[0] < 0,
    `the RIGHT shoe shows the stroke mirrored: its surface at the mirror spot is the sculpted one (world x ${hm?.pw[0].toFixed(3)}, local ${hm?.p.map(v => v.toFixed(3))})`)
  await shot('b-left-shoe-brushed')
  // a stroke on the RIGHT shoe edits the same one shape (in its own space)
  const jR = vi(12, 44), vR = loc(sh1, jR)   // segment 44 = the -x side of the shape = the right shoe's outer side
  const [rx, ry] = await screenOf(rightW(aim(sh1, 12, 44)))
  const hr = await hitAt(rx, ry)
  ok(!!hr && hr.pw[0] < 0 && Math.hypot(hr.p[0] - vR[0], hr.p[1] - vR[1], hr.p[2] - vR[2]) < 0.03, `a click on the RIGHT shoe is taken into the shoe's space through the mirror (${hr?.p.map(v => v.toFixed(3))})`)
  for (let k = 0; k < 3; k++) await click(rx, ry)
  const sh2 = await posOf('shoes')
  ok(Math.hypot(...loc(sh2, jR)) > Math.hypot(...vR) + 0.01, 'brushing the right shoe moves the one shape (both shoes follow)')
  ok(same(await posOf('torso'), t0), 'and the torso stays bit-identical')
  const d = (await st()).depths
  ok(d.shoes === 6 && d.torso === 0 && d.scarf === 0 && d.belt === 0, `undo history per piece (${JSON.stringify(d)})`)
  await tap('[data-sculpt="undo"]')
  ok(maxDiff(await posOf('shoes'), sh2) > 0 && same(await posOf('torso'), t0), 'Undo with the shoes active steps the shoes back')
  await tap('[data-sculpt="redo"]')
  ok(maxDiff(await posOf('shoes'), sh2) === 0, 'Redo brings it back')
  // Fit to feet: the sculpted box back to the base box, then undo
  await tap('[data-sculpt="fit"]')
  const fb = bounds(await posOf('shoes')), want = [-HX, -HY, -HZ, HX, HY, HZ]
  ok(fb.every((v, i) => Math.abs(v - want[i]) < 2e-4) && /fitted to the feet/.test(await status()), `Fit to feet: the shoe's box = the base box (${fb.map(v => v.toFixed(3)).join(',')})`)
  await shot('c-fit-to-feet')
  await tap('[data-sculpt="undo"]')
  ok(maxDiff(await posOf('shoes'), sh2) === 0, 'Undo after Fit to feet: the sculpted size back')
  await tap('[data-sculpt="save"]'); await sleep(1500)
  ok(/saved the shoes/.test(await status()), `Save: the shoes saved (${await status()})`)
  // the views
  await tap('[data-sculpt-view="torso"]')
  ok((await st()).view === 'torso', 'View: Torso')
  await tap('[data-sculpt-view="feet"]')
  ok((await st()).view === 'feet', 'View: Feet')
  // the real-save path for the game: a torso stroke + the conformed scarf + belt saved on their check keys
  await tap('[data-sculpt-piece="torso"]')
  ok((await st()).view === 'torso', 'leaving Shoes frames the torso again')
  const tv = loc(t0, 1 + 40 * 96 + 8)
  const [tx, ty] = await screenOf(tv); await click(tx, ty)
  await tap('[data-sculpt="save"]'); await sleep(1500)
  await tap('[data-sculpt-piece="scarf"]'); await tap('[data-sculpt="save"]'); await sleep(1500)
  // the belt conformed to a near-plain check torso IS its base (nothing to save): give it a stroke first, like a real sculpt
  await tap('[data-sculpt-piece="belt"]')
  const bp = await posOf('belt'), bv: V3 = [(bp[(88 * 16) * 3] + bp[(89 * 16 + 1) * 3]) / 2, (bp[(88 * 16) * 3 + 1] + bp[(89 * 16 + 1) * 3 + 1]) / 2, (bp[(88 * 16) * 3 + 2] + bp[(89 * 16 + 1) * 3 + 2]) / 2]
  const [bx, by] = await screenOf(bv); await click(bx, by); await click(bx, by)
  await tap('[data-sculpt="save"]'); await sleep(1500)
  const f1 = await getFile(p)
  ok(KEYS.every(k => (f1.sculpts?.[`zz-check-${k}`]?.offsets?.length ?? 0) > 0) && f1.sculpts?.['zz-check-shoes']?.base === f1.bases?.shoes,
    `GET: check torso / scarf / belt / shoes saved, the shoes on their own base (${KEYS.map(k => f1.sculpts?.[`zz-check-${k}`]?.offsets?.length).join(' / ')})`)
  await openBench()
  ok(maxDiff(await posOf('shoes'), sh2) < 1.2e-4, `reload restores the shoes (${maxDiff(await posOf('shoes'), sh2).toExponential(1)})`)
  await p.keyboard.press('KeyF'); await sleep(700); await shot('d-shoes-reloaded')

  // ── B · the garden on the check path: the owner's keeper wears all four; both feet wear the shoe and walk / run with it ──
  async function garden(q: Page, label: string) {
    await q.goto(`${url}/shimmer/open/ather?hour=13&home=1&tune=1&sculptcheck=1`, { waitUntil: 'load', timeout: 240000 })
    await q.waitForFunction(() => !!(window as unknown as W).__ather?.state, { timeout: 240000 }); await sleep(3000)
    if ((await q.evaluate(() => (window as unknown as W).__ather!.zone())) !== 'plot') await q.evaluate(() => (window as unknown as W).__ather!.travel({ kind: 'plot' }))
    ok(await until(() => q.evaluate(() => (window as unknown as W).__ather!.zone() === 'plot'), 60000), `${label}: on the keeper's own plot (the garden)`)
    await dismissStartCard(q, 30000).catch(() => false)
    await q.evaluate(() => { const b = [...document.querySelectorAll('button')].find(e => e.textContent?.trim() === 'Not now') as HTMLElement | undefined; b?.click() })
    await sleep(3000)
    await q.keyboard.press('KeyV'); await sleep(2500)
  }
  const ks = (q: Page) => q.evaluate(() => (window as unknown as W).__keeperSculpt)
  const feet = (q: Page) => q.evaluate(() => (window as unknown as W).__keeperFeet?.() ?? null)
  await garden(p, 'owner')
  ok(await until(async () => { const s = await ks(p); return !!s && s.torso === 6626 && s.scarf === 1536 && s.belt === 1536 && s.shoes === SHOE_N }, 30000),
    `owner (?sculptcheck=1): his keeper wears the saved torso + scarf + belt + shoes (${JSON.stringify(await ks(p))})`)
  const ft = await feet(p)
  ok(!!ft && ft.length === 2 && ft.every(f => f && f.shoe && f.verts.includes(SHOE_TRI_VERTS)), `both feet wear the shoe in place of the foot (${JSON.stringify(ft?.map(f => [f.name, f.shoe, f.verts]))})`)
  await shot('e-owner-wears-all-four')
  for (const clip of ['walk', 'run'] as const) {
    await p.evaluate((c: string) => (window as unknown as W).__keeperClips!.play(c, 4000), clip)
    const samples: Feet[] = []
    for (let i = 0; i < 8; i++) { await sleep(180); const f = await feet(p); if (f) samples.push(f) }
    const span = (n: number) => { const zs = samples.map(s => s[n].local[2]), ys = samples.map(s => s[n].local[1]); return Math.max(Math.max(...zs) - Math.min(...zs), Math.max(...ys) - Math.min(...ys)) }
    ok(samples.length >= 6 && span(0) > 0.01 && span(1) > 0.01 && samples.every(s => s[0].shoe && s[1].shoe), `${clip}: both shoes move with the clip (foot-l ${span(0).toFixed(3)}, foot-r ${span(1).toFixed(3)} m)`)
    if (clip === 'walk') await shot('f-owner-walk-shoes')
  }
  await p.close()
  const n = await page('player', false)
  await garden(n, 'non-owner')
  await sleep(4000)
  const nf = await feet(n)
  ok((await ks(n)) === null && !!nf && nf.every(f => f && !f.shoe), `non-owner (?sculptcheck=1 too): the keeper is unchanged (sculpt ${JSON.stringify(await ks(n))}, shoes ${JSON.stringify(nf?.map(f => f?.shoe))})`)
  await shot('g-non-owner-unchanged', n)
  await n.close()
} finally {
  try {
    const q = await page('restore', true)
    await q.goto(`${url}/shimmer/dev`, { waitUntil: 'domcontentloaded', timeout: 60000 }).catch(() => {})
    for (const k of KEYS) await post(q, { piece: `zz-check-${k}`, remove: true })
    const f = await getFile(q)
    ok(KEYS.every(k => !f.sculpts?.[`zz-check-${k}`]), 'check keys removed')
    ok(JSON.stringify(KEYS.map(k => f.sculpts?.[k] ?? null)) === alex, "Alex's own torso / scarf / belt / shoes byte-identical after the run")
  } catch (e) { console.log(`RESTORE CHECK FAILED ${e}`); fails++ }
  ok(errs.length === 0, `0 page errors${errs.length ? ': ' + errs.slice(0, 3).join(' | ') : ''}`)
  await br.close()
}
console.log(fails ? `${fails} FAIL` : 'ALL PASS')
process.exit(fails ? 1 : 0)
