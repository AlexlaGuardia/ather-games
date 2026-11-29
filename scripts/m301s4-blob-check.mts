// BETA M301 s4 (2026-11-29, Alex: "a pill way bigger than the scarf ... position with sliders and then sculpt down"): scarf / belt /
// shoes start as BIG BLOBS placed by TRANSFORM sliders; the carve lives in local space, so moving / sizing / turning keeps it.
// OWNER, phone 390x844, box browser (bench + garden, never the Wilds). Every save goes to zz-check-* keys; Alex's own keys are
// snapshotted first and asserted byte-identical at the end; every other non-GET is stubbed.
//   OWNER_KEY=... npx tsx scripts/m301s4-blob-check.mts [--url https://ather.games] [--shots docs/looks/m301s4-2026-11-29]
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
const SHOE_N = 39 * 64 + 2, BLOB_N = 4514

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
    if (sessionStorage.getItem('m301s4')) return; sessionStorage.setItem('m301s4', '1')
    localStorage.setItem('ather:shimmer:birthRune', 'star'); localStorage.setItem('open.tutorial.v1', JSON.stringify(tut)); localStorage.setItem('open:sculpt-wear.v1', '1')
  }, TUT)
  return p
}
const KEYS = ['torso', 'scarf', 'belt', 'shoes'] as const
let alex = ''
type Xf = { p: V3; s: V3; r: V3 }
const getFile = (p: Page) => p.evaluate(async () => (await (await fetch('/shimmer/save-sculpt', { cache: 'no-store' })).json()))
const post = (p: Page, body: object) => p.evaluate(async (b: object) => (await fetch('/shimmer/save-sculpt', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(b) })).status, body)
try {
  const p = await page('bench', true)
  const f0 = await getFile(p)
  alex = JSON.stringify(KEYS.map(k => f0.sculpts?.[k] ?? null))
  console.log(`Alex's saved pieces before the run: ${KEYS.map(k => `${k} ${f0.sculpts?.[k]?.offsets?.length ?? 'none'}`).join(', ')}`)
  ok(KEYS.every(k => k === 'torso' || String(f0.bases?.[k]).startsWith('blob-')), `GET: scarf / belt / shoes are on blob bases (${JSON.stringify(f0.bases)})`)
  for (const k of KEYS) await post(p, { piece: `zz-check-${k}`, remove: true })
  type S = { __sculpt: { posOf: (p: string) => number[]; placedOf: (p: string) => number[]; xfOf: (p: string) => Xf; state: () => { piece: string; loaded: boolean; check: boolean; dirty: boolean } }; __sculptScreen: (p: V3) => [number, number]; __sculptHit: (x: number, y: number) => { p: V3 } | null }
  const posOf = (pc: string) => p.evaluate((pc: string) => (window as unknown as S).__sculpt.posOf(pc), pc)
  const placed = (pc: string) => p.evaluate((pc: string) => (window as unknown as S).__sculpt.placedOf(pc), pc)
  const xfOf = (pc: string) => p.evaluate((pc: string) => (window as unknown as S).__sculpt.xfOf(pc), pc)
  const st = () => p.evaluate(() => (window as unknown as S).__sculpt.state())
  const screenOf = (v: V3) => p.evaluate((v: V3) => (window as unknown as S).__sculptScreen(v), v)
  const tap = async (sel: string) => { await p.click(sel).catch(e => ok(false, `tap ${sel}: ${e}`)); await sleep(300) }
  const click = async (x: number, y: number) => { await p.mouse.move(x, y); await p.mouse.down(); await sleep(60); await p.mouse.up(); await sleep(300) }
  const shot = async (n: string, q: Page = p) => { if (shots) { await sleep(600); await q.screenshot({ path: `${shots}/${n}.png` }) } }
  const status = () => p.$eval('[data-sculpt-status]', e => e.textContent ?? '')
  const setRange = async (sel: string, v: string) => { await p.evaluate((sel: string, v: string) => { const el = document.querySelector(sel) as HTMLInputElement; Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!.call(el, v); el.dispatchEvent(new Event('input', { bubbles: true })) }, sel, v); await sleep(350) }
  const front = (a: number[], x: number, y: number): V3 => { let b = 0, bd = Infinity; for (let i = 0; i < a.length; i += 3) { if (a[i + 2] <= 0) continue; const d = Math.hypot(a[i] - x, a[i + 1] - y) - a[i + 2] * 0.01; if (d < bd) { bd = d; b = i } } return [a[b], a[b + 1], a[b + 2]] }
  async function openBench() {
    await p.goto(`${url}/shimmer/dev/keeper-body?sculptcheck=1&sculpt=1`, { waitUntil: 'domcontentloaded', timeout: 90000 })
    await dismissStartCard(p).catch(() => {})
    await p.waitForFunction(() => (window as unknown as S).__sculpt?.state().loaded && (window as unknown as S).__sculptHit, { timeout: 90000 })
    await sleep(1200)
  }
  await openBench()
  ok((await st()).check, 'the bench opens in check mode (zz-check-* keys only)')
  const t0 = await posOf('torso'), b0 = await posOf('belt')
  // ── 1. the scarf + belt start as BIG blobs round the torso ──
  const tb = bounds(t0)
  for (const pc of ['scarf', 'belt'] as const) {
    const pl = await placed(pc), bb = bounds(pl), n = pl.length / 3
    ok(n === BLOB_N && bb[3] - bb[0] > tb[3] - tb[0] + 0.15 && bb[5] - bb[2] > tb[5] - tb[2] + 0.1, `${pc}: a ${n}-vertex blob, wider + deeper than the torso (${(bb[3] - bb[0]).toFixed(2)} x ${(bb[5] - bb[2]).toFixed(2)} vs ${(tb[3] - tb[0]).toFixed(2)} x ${(tb[5] - tb[2]).toFixed(2)})`)
  }
  ok((await posOf('shoes')).length === SHOE_N * 3, `shoes: a ${SHOE_N}-vertex blob`)
  await tap('[data-sculpt-piece="scarf"]'); await shot('a-scarf-blob')
  ok(!!(await p.$('[data-sculpt-xf="p1"]')) && !!(await p.$('[data-sculpt-xf="s2"]')) && !!(await p.$('[data-sculpt-xf="r2"]')) && !!(await p.$('[data-sculpt="reset-xf"]')), 'TRANSFORM sliders (position / size / yaw-pitch-roll) + Reset transform shown for the scarf')
  // ── 2. carve the scarf (push, X mirror) ──
  await setRange('[data-sculpt-strength]', '1'); await setRange('[data-sculpt-radius]', '0.25'); await tap('[data-sculpt-brush="push"]')
  const sc0 = await posOf('scarf')
  const SF = front(await placed('scarf'), 0.2, 0.55)
  const [sx, sy] = await screenOf(SF)
  for (let k = 0; k < 4; k++) await click(sx, sy)
  const sc1 = await posOf('scarf')
  ok(maxDiff(sc1, sc0) > 0.01, `push carves the scarf blob (max ${maxDiff(sc1, sc0).toFixed(4)} m local)`)
  ok(same(await posOf('torso'), t0) && same(await posOf('belt'), b0), 'carving the scarf leaves every torso + belt vertex bit-identical')
  await shot('b-scarf-carved')
  // ── 3. move / size / turn: live, and the LOCAL offsets (the carve) do not change ──
  const pl1 = await placed('scarf')
  await setRange('[data-sculpt-xf="p1"]', '0.4')
  const pl2 = await placed('scarf'), d = bounds(pl2)[4] - bounds(pl1)[4]
  ok(Math.abs(d + 0.15) < 1e-3 && same(await posOf('scarf'), sc1), `Position Y slider moves the scarf live (top ${d.toFixed(3)} m), local carve bit-identical`)
  await setRange('[data-sculpt-xf="s0"]', '0.8'); await setRange('[data-sculpt-xf="r0"]', '25'); await setRange('[data-sculpt-xf="r2"]', '-10')
  const xf = await xfOf('scarf')
  ok(xf.p[1] === 0.4 && xf.s[0] === 0.8 && xf.r[0] === 25 && xf.r[2] === -10, `size + yaw + roll sliders set the transform (${JSON.stringify(xf)})`)
  ok(same(await posOf('scarf'), sc1), 'after move + size + turn the local offsets are unchanged (the carve rides the transform)')
  ok(same(await posOf('torso'), t0), 'the torso stays bit-identical through the transform')
  await shot('c-scarf-moved-sized-turned')
  // ── 4. hug torso: pulls the blob in toward the torso ──
  await tap('[data-sculpt-brush="hug"]')
  const hs = front(await placed('scarf'), -0.1, 0.4)
  const [hx, hy] = await screenOf(hs)
  const before = await placed('scarf')
  for (let k = 0; k < 3; k++) await click(hx, hy)
  const after = await placed('scarf')
  let pulled = 0; for (let i = 0; i < after.length; i += 3) pulled = Math.max(pulled, Math.hypot(before[i], before[i + 2]) - Math.hypot(after[i], after[i + 2]))
  ok(pulled > 0.02 && same(await posOf('torso'), t0), `Hug torso pulls the scarf in toward the torso (max ${pulled.toFixed(3)} m), the torso untouched`)
  const sc2 = await posOf('scarf')
  // ── 5. save, reload: transform + carve come back ──
  ok((await st()).dirty, 'unsaved changes shown')
  await tap('[data-sculpt="save"]'); await sleep(1500)
  ok(/saved the scarf/.test(await status()), `Save: ${await status()}`)
  const f1 = await getFile(p), sv = f1.sculpts?.['zz-check-scarf']
  ok(!!sv && JSON.stringify(sv.xf) === JSON.stringify(xf) && sv.offsets.length > 50, `GET: the scarf saved with its transform (${JSON.stringify(sv?.xf)}, ${sv?.offsets?.length} offsets)`)
  // belt: transform only (no carve) also saves; shoes: a size change + a carve
  await tap('[data-sculpt-piece="belt"]'); await setRange('[data-sculpt-xf="s1"]', '0.3'); await setRange('[data-sculpt-xf="p1"]', '-0.35')
  await tap('[data-sculpt="save"]'); await sleep(1500)
  await p.keyboard.press('KeyF'); await sleep(900)
  await setRange('[data-sculpt-xf="s2"]', '1.2')
  await tap('[data-sculpt-brush="pull"]'); await setRange('[data-sculpt-radius]', '0.1')
  await p.evaluate(() => { const w = document.querySelector('.sc-wrap'); if (w) w.scrollTop = 0 }); await sleep(300)   // the phone panel scrolled the canvas away
  const shp = await placed('shoes'), sat = [0.3, -1.36, 0.04]
  // the shoe's top surface near x 0.1: a vertex nudged 1 cm into the shoe (the ray from above still hits the surface over it)
  let top = -1; for (let i = 0; i < shp.length; i += 3) if (Math.abs(shp[i] - 0.1) < 0.03 && Math.abs(shp[i + 2]) < 0.1 && (top < 0 || shp[i + 1] > shp[top + 1])) top = i
  const [fx, fy] = await screenOf([shp[top] + sat[0], shp[top + 1] + sat[1] - 0.01, shp[top + 2] + sat[2]])
  const fh = await p.evaluate((x: number, y: number) => (window as unknown as S).__sculptHit(x, y), fx, fy)
  console.log(`shoe aim: vertex ${top / 3} -> hit ${JSON.stringify(fh?.p)}`)
  await click(fx, fy); await click(fx, fy)
  const sh1 = await posOf('shoes'), shx = await xfOf('shoes')
  await tap('[data-sculpt="save"]'); await sleep(1500)
  await shot('d-shoes-sized')
  const f2 = await getFile(p)
  ok(JSON.stringify(f2.sculpts?.['zz-check-belt']?.xf?.s) === JSON.stringify([1.1, 0.3, 1.05]) && f2.sculpts?.['zz-check-belt']?.offsets?.length === 0, `belt: a transform-only save keeps (${JSON.stringify(f2.sculpts?.['zz-check-belt']?.xf)})`)
  ok(f2.sculpts?.['zz-check-shoes']?.xf?.s?.[2] === 1.2 && (f2.sculpts?.['zz-check-shoes']?.offsets?.length ?? 0) > 0, `shoes: size + carve saved (${f2.sculpts?.['zz-check-shoes']?.offsets?.length} offsets)`)
  await openBench()
  ok(maxDiff(await posOf('scarf'), sc2) < 1.2e-4 && JSON.stringify(await xfOf('scarf')) === JSON.stringify(xf), `reload: the scarf's carve (${maxDiff(await posOf('scarf'), sc2).toExponential(1)}) + transform come back`)
  ok(maxDiff(await posOf('shoes'), sh1) < 1.2e-4 && JSON.stringify(await xfOf('shoes')) === JSON.stringify(shx), 'reload: the shoes\' carve + transform come back')
  await tap('[data-sculpt-piece="scarf"]'); await shot('e-scarf-reloaded')
  // reset transform / reset to blob
  await tap('[data-sculpt="reset-xf"]')
  ok(JSON.stringify((await xfOf('scarf')).s) === JSON.stringify([1, 0.45, 1]) && maxDiff(await posOf('scarf'), sc2) < 1.2e-4, 'Reset transform: the default placement, the carve kept')
  await tap('[data-sculpt="reset-pill"]')
  ok(maxDiff(await posOf('scarf'), (await p.evaluate(() => (window as unknown as { __sculpt: { baseOf: (p: string) => number[] } }).__sculpt.baseOf('scarf')))) === 0, 'Reset to blob: the plain blob again')
  // ── 6. the owner's keeper wears the transformed pieces (?sculptcheck=1 = the check saves) ──
  await p.goto(`${url}/shimmer/dev`, { waitUntil: 'domcontentloaded', timeout: 60000 }).catch(() => {})
  await post(p, { piece: 'zz-check-torso', base: f1.bases.torso, offsets: [[100, 0, 0, 0.03]] })
  await p.goto(`${url}/shimmer/open/ather?hour=13&home=1&tune=1&sculptcheck=1`, { waitUntil: 'load', timeout: 240000 })
  await p.waitForFunction(() => !!(window as unknown as W).__ather?.state, { timeout: 240000 }); await sleep(3000)
  if ((await p.evaluate(() => (window as unknown as W).__ather!.zone())) !== 'plot') await p.evaluate(() => (window as unknown as W).__ather!.travel({ kind: 'plot' }))
  ok(await until(() => p.evaluate(() => (window as unknown as W).__ather!.zone() === 'plot'), 60000), 'owner: on the keeper\'s own plot (the garden)')
  await dismissStartCard(p, 30000).catch(() => false)
  await p.evaluate(() => { const b = [...document.querySelectorAll('button')].find(e => e.textContent?.trim() === 'Not now') as HTMLElement | undefined; b?.click() })
  await sleep(3000); await p.keyboard.press('KeyV'); await sleep(2500)
  const ks = () => p.evaluate(() => (window as unknown as W).__keeperSculpt)
  ok(await until(async () => { const s = await ks(); return !!s && s.torso === 6626 && s.scarf === BLOB_N && s.belt === BLOB_N && s.shoes === SHOE_N }, 30000), `owner: his keeper wears the saved (transformed) scarf + belt + shoes (${JSON.stringify(await ks())})`)
  await shot('f-owner-wears-blobs')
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
