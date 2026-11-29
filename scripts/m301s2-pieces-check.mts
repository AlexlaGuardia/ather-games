// M301 s4: scarf / belt are BLOBS now (4514 verts, placed by a transform): the click spots are read from the PLACED blob
// (__sculpt.placedOf); the meanings are unchanged (lock, pass-through, per-piece undo / save / reload, the owner wears the torso).
// BETA M301 s2 (2026-11-29): the SCULPT BENCH's SCARF + BELT pieces and the OWNER's dev skin (his keeper wears the sculpt).
// OWNER, phone 390x844, box browser (garden + bench only, never the Wilds). Every save goes to the zz-check-* keys (?sculptcheck=1);
// Alex's own torso / scarf / belt are snapshotted first and asserted byte-identical at the end. Every other non-GET is stubbed.
//   A. bench: Torso / Scarf / Belt pieces exist; brushing the SCARF leaves every torso + belt vertex bit-identical; a click with the
//      torso active passes through the (locked) scarf onto the torso; undo is per piece; scarf + belt each save + reload on their
//      own base; Wear on my keeper toggles (default on).
//   B. garden (?tune=1, V): the owner's keeper wears his sculpted torso (__keeperSculpt.torso = 6626); the toggle off = the shape's
//      own torso; a non-owner keeper is unchanged (null). Shots of each.
//   C. 0 page errors.
//   OWNER_KEY=... npx tsx scripts/m301s2-pieces-check.mts [--url https://ather.games] [--shots docs/looks/m301s2-2026-11-29]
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
type W = { __sculpt: { piece: () => string; pos: () => number[]; posOf: (p: string) => number[]; baseOf: (p: string) => number[]; state: () => { piece: string; depths: Record<string, number>; loaded: boolean; wear: boolean; check: boolean } }
  __sculptHit: (x: number, y: number) => { p: V3; n: V3 } | null; __sculptScreen: (p: V3) => [number, number]; __keeperSculpt?: { torso: number; scarf: number; belt: number } | null; __ather?: { zone: () => string; travel: (z: object) => void; state?: unknown } }
const until = async (f: () => Promise<boolean>, ms: number) => { const t = Date.now() + ms; while (Date.now() < t) { if (await f().catch(() => false)) return true; await sleep(800) } return false }
const maxDiff = (a: number[], b: number[]) => { let m = 0; for (let i = 0; i < a.length; i++) m = Math.max(m, Math.abs(a[i] - b[i])); return m }
const same = (a: number[], b: number[]) => a.length === b.length && a.every((v, i) => Object.is(v, b[i]))
const TUT = { v: 1, live: false, greg: { welcome: true, moglins: true, spirits: true, wilds: true }, heard: ['otto', 'tess', 'bonn', 'fennel'], gifts: ['grimoire', 'spike', 'pruner', 'seeds', 'bait', 'rinquest'], b2: 'accepted', baitDay: null, m70: 'none', m70node: null, m70side: 'none', folded: true }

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
    if (sessionStorage.getItem('m301s2')) return; sessionStorage.setItem('m301s2', '1')
    localStorage.setItem('ather:shimmer:birthRune', 'star'); localStorage.setItem('open.tutorial.v1', JSON.stringify(tut))
  }, TUT)
  return p
}
const KEYS = ['torso', 'scarf', 'belt'] as const
let P: Page | null = null
let alex = ''
const getFile = (p: Page) => p.evaluate(async () => (await (await fetch('/shimmer/save-sculpt', { cache: 'no-store' })).json()))
const post = (p: Page, body: object) => p.evaluate(async (b: object) => (await fetch('/shimmer/save-sculpt', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(b) })).status, body)
try {
  // ── A · the bench ──
  P = await page('bench', true)
  const p = P
  const f0 = await getFile(p)
  alex = JSON.stringify(KEYS.map(k => f0.sculpts?.[k] ?? null))
  console.log(`Alex's saved pieces before the run: ${KEYS.map(k => `${k} ${f0.sculpts?.[k]?.offsets?.length ?? 'none'}`).join(', ')}`)
  for (const k of KEYS) await post(p, { piece: `zz-check-${k}`, remove: true })   // a clean slate on the check keys only
  const posOf = (pc: string) => p.evaluate((pc: string) => (window as unknown as W).__sculpt.posOf(pc), pc)
  const st = () => p.evaluate(() => (window as unknown as W).__sculpt.state())
  const screenOf = (v: V3) => p.evaluate((v: V3) => (window as unknown as W).__sculptScreen(v), v)
  const hitAt = (x: number, y: number) => p.evaluate((x: number, y: number) => (window as unknown as W).__sculptHit(x, y), x, y)
  const tap = async (sel: string) => { await p.click(sel).catch(e => ok(false, `tap ${sel}: ${e}`)); await sleep(300) }
  const click = async (x: number, y: number) => { await p.mouse.move(x, y); await p.mouse.down(); await sleep(60); await p.mouse.up(); await sleep(300) }
  const shot = async (n: string, q: Page = p) => { if (shots) { await sleep(600); await q.screenshot({ path: `${shots}/${n}.png` }) } }
  async function openBench() {
    await p.goto(`${url}/shimmer/dev/keeper-body?sculptcheck=1&sculpt=1`, { waitUntil: 'domcontentloaded', timeout: 90000 })
    await dismissStartCard(p).catch(() => {})
    await p.waitForFunction(() => (window as unknown as W).__sculpt?.state().loaded && (window as unknown as W).__sculptHit, { timeout: 90000 })
    await sleep(1200)
  }
  await openBench()
  const s0 = await st()
  ok(s0.check && s0.piece === 'torso', `the bench opens in check mode on the torso (${s0.piece}, check ${s0.check})`)
  ok(!!(await p.$('[data-sculpt-piece="scarf"]')) && !!(await p.$('[data-sculpt-piece="belt"]')) && !!(await p.$('[data-sculpt-piece="torso"]')), 'PIECE: Torso / Scarf / Belt buttons')
  const t0 = await posOf('torso'), sc0 = await posOf('scarf'), b0 = await posOf('belt')
  ok(sc0.length === 4514 * 3 && b0.length === 4514 * 3, `scarf + belt are blobs of 4514 vertices (s4; ${sc0.length / 3}, ${b0.length / 3})`)
  const placed = (pc: string) => p.evaluate((pc: string) => (window as unknown as { __sculpt: { placedOf: (p: string) => number[] } }).__sculpt.placedOf(pc), pc)
  // the blob's front surface point nearest (x, y) (z > 0, the outermost there)
  const front = (a: number[], x: number, y: number): V3 => { let b = 0, bd = Infinity; for (let i = 0; i < a.length; i += 3) { if (a[i + 2] <= 0) continue; const d = Math.hypot(a[i] - x, a[i + 1] - y) - a[i + 2] * 0.01; if (d < bd) { bd = d; b = i } } return [a[b], a[b + 1], a[b + 2]] }
  const scP = await placed('scarf'), bP = await placed('belt')
  await shot('a-three-pieces')

  // the scarf's front-centre outermost vertex (k = 0, j = 0) and the belt's
  const vtx = (a: number[], i: number): V3 => [a[i * 3], a[i * 3 + 1], a[i * 3 + 2]]
  await tap('[data-sculpt-piece="scarf"]')
  ok((await st()).piece === 'scarf', 'Scarf is the active piece')
  const SF = front(scP, 0.15, 0.55)   // off the midline so the mirror twin is a different place (s4: the placed blob)
  void vtx
  const [sx, sy] = await screenOf(SF)
  const hs = await hitAt(sx, sy)
  ok(!!hs && Math.hypot(hs.p[0] - SF[0], hs.p[1] - SF[1], hs.p[2] - SF[2]) < 0.03, `the click lands on the scarf (${hs?.p.map(v => v.toFixed(3))})`)
  await p.evaluate(() => { const el = document.querySelector('[data-sculpt-strength]') as HTMLInputElement; Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!.call(el, '1'); el.dispatchEvent(new Event('input', { bubbles: true })) })
  await p.evaluate(() => { const el = document.querySelector('[data-sculpt-radius]') as HTMLInputElement; Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!.call(el, '0.4'); el.dispatchEvent(new Event('input', { bubbles: true })) })
  await sleep(200)
  for (let k = 0; k < 3; k++) await click(sx, sy)
  const t1 = await posOf('torso'), sc1 = await posOf('scarf'), b1 = await posOf('belt')
  ok(maxDiff(sc1, sc0) > 0.005, `brushing the scarf moved the scarf (max ${maxDiff(sc1, sc0).toFixed(4)})`)
  ok(same(t1, t0), 'brushing the scarf (a 0.4 m brush that reaches the torso) leaves every TORSO vertex bit-identical')
  ok(same(b1, b0), 'and every BELT vertex bit-identical')
  await shot('b-scarf-brushed')

  // pass-through: the torso active, a click on the scarf's screen spot lands on the TORSO under it
  await tap('[data-sculpt-piece="torso"]')
  const [tx, ty] = await screenOf(SF)   // re-read: a tap can scroll the phone layout
  const ht = await hitAt(tx, ty)
  const rScarfIn = Math.hypot(SF[0], SF[2]) - 0.05
  ok(!!ht && Math.hypot(ht.p[0], ht.p[2]) < rScarfIn, `torso active: the click passes through the locked scarf onto the torso (r ${ht ? Math.hypot(ht.p[0], ht.p[2]).toFixed(3) : '-'} < scarf inner ${rScarfIn.toFixed(3)})`)
  await click(tx, ty)
  const t2 = await posOf('torso'), sc2 = await posOf('scarf')
  ok(maxDiff(t2, t1) > 0.001 && same(sc2, sc1), `brushing the torso moves the torso (max ${maxDiff(t2, t1).toFixed(4)}), the scarf stays bit-identical`)
  const d = (await st()).depths
  ok(d.scarf === 3 && d.torso === 1 && d.belt === 0, `undo history per piece (${JSON.stringify(d)})`)
  // undo on the scarf: only the scarf steps back
  await tap('[data-sculpt-piece="scarf"]'); await tap('[data-sculpt="undo"]')
  const sc3 = await posOf('scarf'), t3 = await posOf('torso')
  ok(maxDiff(sc3, sc1) > 0 && same(t3, t2), 'Undo with the scarf active steps the scarf back, the torso keeps its stroke')
  await tap('[data-sculpt="redo"]')
  ok(maxDiff(await posOf('scarf'), sc1) === 0, 'Redo brings the scarf stroke back')

  // save the scarf, then a belt stroke + save the belt
  await tap('[data-sculpt="save"]'); await sleep(1500)
  ok(/saved the scarf/.test(await p.$eval('[data-sculpt-status]', e => e.textContent ?? '')), 'Save: the scarf saved')
  await tap('[data-sculpt-piece="belt"]')
  await p.evaluate(() => { const w = document.querySelector('.sc-wrap'); if (w) w.scrollTop = 0 }); await sleep(300)   // s4: the Save tap scrolled the phone canvas away
  const BF = front(bP, -0.12, -0.3)
  const [bx, by] = await screenOf(BF)
  await click(bx, by); await click(bx, by)
  const b2 = await posOf('belt')
  ok(maxDiff(b2, b0) > 0.003 && same(await posOf('scarf'), sc1), `brushing the belt moves the belt (max ${maxDiff(b2, b0).toFixed(4)}), the scarf stays put`)
  await tap('[data-sculpt="save"]'); await sleep(1500)
  ok(/saved the belt/.test(await p.$eval('[data-sculpt-status]', e => e.textContent ?? '')), 'Save: the belt saved')
  const f1 = await getFile(p)
  ok(f1.sculpts?.['zz-check-scarf']?.base === f1.bases?.scarf && f1.sculpts?.['zz-check-belt']?.base === f1.bases?.belt,   // s4: scarf + belt share the same blob base (each its own key)
    `GET: scarf + belt saved on their own bases (${f1.sculpts?.['zz-check-scarf']?.offsets?.length} / ${f1.sculpts?.['zz-check-belt']?.offsets?.length} offsets)`)
  ok(!f1.sculpts?.['zz-check-torso'], 'the unsaved torso stroke was not saved with them')
  await shot('c-belt-saved')
  // reload: each piece back from its own save (the torso's unsaved stroke is gone)
  await openBench()
  const sc4 = await posOf('scarf'), b4 = await posOf('belt'), t4 = await posOf('torso')
  ok(maxDiff(sc4, sc1) < 1.2e-4 && maxDiff(b4, b2) < 1.2e-4, `reload restores the scarf (${maxDiff(sc4, sc1).toExponential(1)}) and the belt (${maxDiff(b4, b2).toExponential(1)})`)
  ok(maxDiff(t4, await p.evaluate(() => (window as unknown as W).__sculpt.baseOf('torso'))) === 0, 'reload: the check torso is its plain pill (never saved)')
  // Wear on my keeper: default on, toggles + persists on this machine
  ok((await p.$eval('[data-sculpt="wear"]', e => e.getAttribute('data-on'))) === '1', 'Wear on my keeper: on by default')
  await tap('[data-sculpt="wear"]')
  ok((await p.evaluate(() => localStorage.getItem('open:sculpt-wear.v1'))) === '0' && (await p.$eval('[data-sculpt="wear"]', e => e.getAttribute('data-on'))) === '0', 'Wear on my keeper: off (remembered on this machine)')
  await tap('[data-sculpt="wear"]')
  ok((await p.evaluate(() => localStorage.getItem('open:sculpt-wear.v1'))) === '1', 'Wear on my keeper: back on')
  for (const k of KEYS) await post(p, { piece: `zz-check-${k}`, remove: true })
  const f2 = await getFile(p)
  ok(KEYS.every(k => !f2.sculpts?.[`zz-check-${k}`]), 'check keys removed')

  // ── B · the garden: the owner's keeper wears it; a non-owner's does not ──
  async function garden(q: Page, label: string) {
    await q.goto(`${url}/shimmer/open/ather?hour=13&home=1&tune=1`, { waitUntil: 'load', timeout: 240000 })
    await q.waitForFunction(() => !!(window as unknown as W).__ather?.state, { timeout: 240000 }); await sleep(3000)
    if ((await q.evaluate(() => (window as unknown as W).__ather!.zone())) !== 'plot') await q.evaluate(() => (window as unknown as W).__ather!.travel({ kind: 'plot' }))
    ok(await until(() => q.evaluate(() => (window as unknown as W).__ather!.zone() === 'plot'), 60000), `${label}: on the keeper's own plot (the garden)`)
    await dismissStartCard(q, 30000).catch(() => false)
    await q.evaluate(() => { const b = [...document.querySelectorAll('button')].find(e => e.textContent?.trim() === 'Not now') as HTMLElement | undefined; b?.click() })
    await sleep(3000)
    await q.keyboard.press('KeyV'); await sleep(2500)
  }
  const ks = (q: Page) => q.evaluate(() => (window as unknown as W).__keeperSculpt)
  await garden(p, 'owner')
  const hasTorso = !!f0.sculpts?.torso
  if (hasTorso) {
    ok(await until(async () => ((await ks(p))?.torso ?? 0) === 6626, 30000), `owner: his keeper wears the sculpted torso (${JSON.stringify(await ks(p))})`)
  } else ok(false, 'owner: no saved torso in sculpts.json to wear')
  await shot('d-owner-wears-torso')
  await p.evaluate(() => { localStorage.setItem('open:sculpt-wear.v1', '0'); window.dispatchEvent(new CustomEvent('ather:sculpt-wear', { detail: false })) })
  ok(await until(async () => (await ks(p)) === null, 15000), 'owner, Wear off: the shape\'s own torso again')
  await shot('e-owner-wear-off')
  await p.evaluate(() => { localStorage.setItem('open:sculpt-wear.v1', '1'); window.dispatchEvent(new CustomEvent('ather:sculpt-wear', { detail: true })) })
  ok(await until(async () => ((await ks(p))?.torso ?? 0) === 6626, 15000), 'owner, Wear back on: the sculpted torso again')
  await p.close()
  const n = await page('player', false)
  await garden(n, 'non-owner')
  await sleep(4000)
  ok((await ks(n)) === null, `non-owner: the keeper is unchanged (no sculpt worn: ${JSON.stringify(await ks(n))})`)
  await shot('f-non-owner-unchanged', n)
  await n.close()
} finally {
  try {
    const q = await page('restore', true)
    await q.goto(`${url}/shimmer/dev`, { waitUntil: 'domcontentloaded', timeout: 60000 }).catch(() => {})
    for (const k of KEYS) await post(q, { piece: `zz-check-${k}`, remove: true })
    const f = await getFile(q)
    ok(JSON.stringify(KEYS.map(k => f.sculpts?.[k] ?? null)) === alex, "Alex's own torso / scarf / belt byte-identical after the run")
  } catch (e) { console.log(`RESTORE CHECK FAILED ${e}`); fails++ }
  ok(errs.length === 0, `0 page errors${errs.length ? ': ' + errs.slice(0, 3).join(' | ') : ''}`)
  await br.close()
}
console.log(fails ? `${fails} FAIL` : 'ALL PASS')
process.exit(fails ? 1 : 0)
