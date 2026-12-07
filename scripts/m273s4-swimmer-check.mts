// ── BETA M273 s4: THE SWIMMER, PLAYED (390x844 touch; --desk = 1280x800). A seeded SCRATCH keeper (fresh browser context, never a
//  real save); non-owner unless --owner (then the models draw and the swim clip must play). Water = the first Wilds' sea off a
//  meadow shore (the Glade's Moonwell and the plot have no swim water: plot.ts plotShape water = []).
//  A. Rinning 10, no Mana'mal: in deep water she BOBS (swimming, no swimmer held, nothing shown, pace <= the swim pace 3.4).
//  B. Rinning 15, owns Wakepup + Drifthorn: the Character tab's Swimmer list shows ONLY Wakepup; tap it = the pick. In water the
//     Wakepup appears AHEAD on a rope (~1.9 m), she is held low in the water and moves faster than the bob; the swim clip plays
//     (--owner) / the glow draws (non-owner: no model clip); back on land it is gone.
//  C. Rinning 100, Deepsail picked: in water she sits up on its back (feet at the water's top), it is under her.  0 page errors.
//   npx tsx scripts/m273s4-swimmer-check.mts [--url https://ather.games] [--out dir] [--desk] [--owner]
import puppeteer, { type Page } from 'puppeteer-core'
import { mkdirSync, readFileSync, existsSync } from 'fs'
import { dismissStartCard } from './lib/start-card.mts'
import { readFileSync as rf } from 'node:fs'
import { parseWilds, BIOME, type WildsMeta } from '../src/app/shimmer/open/ather/wilds'
import { WILDS_DIR } from './lib/wilds-data.mts'   // M446: the live (v2) Wilds data root
const flag = (n: string, d: string) => { const i = process.argv.indexOf(n); return i > 0 ? process.argv[i + 1] : d }
const desk = true /* M305 desktop only (was process.argv.includes('--desk')) */, owner = process.argv.includes('--owner')
const url = flag('--url', 'https://ather.games'), out = flag('--out', `/tmp/m273s4${desk ? '-desk' : ''}${owner ? '-owner' : ''}`); mkdirSync(out, { recursive: true })
const KEY = owner ? (process.env.OWNER_KEY || (existsSync('.env') ? /OWNER_KEY=(.+)/.exec(readFileSync('.env', 'utf8'))?.[1]?.trim() : undefined)) : undefined
if (owner && !KEY) { console.log('no OWNER_KEY'); process.exit(2) }
let fails = 0
const ok = (c: boolean, m: string) => { console.log(c ? '  ok  ' : '  FAIL', m); if (!c) fails++ }
const sleep = (ms: number) => new Promise(r => setTimeout(r, ms))
const poll = async (fn: () => Promise<boolean>, ms = 90000) => { const t = Date.now(); while (Date.now() - t < ms) { if (await fn().catch(() => false)) return true; await sleep(700) } return false }
const SWIM_PACE = 3.4   // locomotion SWIM_SPEED: the bob
// a meadow shore with the sea's full depth 10-22 m off it (the Wilds' sea floor sits at -1.2 under a 0 top: standing there her chest
// is under, so she swims; first-wilds has nothing deeper)
// M446 s7 (12-07): the v2 first-wilds has NO sea (all land), so the shore is searched over the v2 tiles nearest Greg first, parsed the
// way the v2 game parses them (relief OFF: wilds-base.ts wildsRelief; parseWilds defaults relief ON, which is the v1 plane). Spots
// below are WORLD coords (tile offset added); the swim itself is the in-game proof the water is deep there.
const D = WILDS_DIR, TILES = (JSON.parse(rf(D + 'tiles.json', 'utf8')) as { tiles: { name: string; tx: number; ty: number }[] }).tiles.sort((a, b) => Math.hypot(a.tx, a.ty) - Math.hypot(b.tx, b.ty))
let LAND: { x: number; z: number } | null = null, SEA: { x: number; z: number; yaw: number }[] = [], TILE = 'first-wilds', LOCAL = { x: 0, z: 0 }
for (const t of TILES) {
  if (LAND || !existsSync(D + t.name + '.bin')) continue
  const bin = rf(D + t.name + '.bin'), bio = rf(D + t.name + '.biome'), ox = t.tx * 1000, oz = t.ty * 1000
  const W = parseWilds(JSON.parse(rf(D + t.name + '.json', 'utf8')) as WildsMeta, new Int16Array(bin.buffer.slice(bin.byteOffset, bin.byteOffset + bin.byteLength)), new Uint8Array(bio), undefined, undefined, false)
  for (let z = -400; z < 400 && !LAND; z += 6) for (let x = -400; x < 400 && !LAND; x += 6) {
    if (!(W.heightAt(x, z) > 0.6) || W.biomeAt(x, z) === BIOME.water || W.trees.some(tr => Math.hypot(tr.x - x, tr.z - z) < 2)) continue
    for (let a = 0; a < 8 && !LAND; a++) {
      const dx = Math.cos(a * Math.PI / 4), dz = Math.sin(a * Math.PI / 4)
      const pts = [10, 14, 18, 22].map(r => ({ x: x + dx * r, z: z + dz * r, yaw: Math.atan2(dx, dz) }))   // facing back to the shore
      if (pts.every(q => W.biomeAt(q.x, q.z) === BIOME.water && W.heightAt(q.x, q.z) < -1.1)) { LAND = { x: x + ox, z: z + oz }; SEA = pts.map(q => ({ ...q, x: q.x + ox, z: q.z + oz })); TILE = t.name; LOCAL = { x, z } }
    }
  }
}
if (!LAND) { console.log('no deep shore found'); process.exit(1) }
console.log(`shore ${TILE} (${LOCAL.x},${LOCAL.z}) = world ${LAND.x},${LAND.z}; sea ${SEA.map(q => `${q.x.toFixed(0)},${q.z.toFixed(0)}`).join(' ')}`)

const br = await puppeteer.launch({ protocolTimeout: 300000, executablePath: process.env.CHROME ?? '/usr/bin/chromium-browser', args: ['--no-sandbox', '--disable-dev-shm-usage', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] })
const errs: string[] = []
type St = { px: number; py: number; pz: number; swimming: boolean; swimHeld?: boolean; swimTop?: number; yaw: number }
type Sw = { pick: string | null; active: string | null; how: string | null; held: boolean; shown: boolean; frames: number; heldMax: number; bobMax: number; clip: string | null; rope: boolean; dist: number; feetOverTop: number }
const st = (p: Page) => p.evaluate(() => { const s = (window as any).__ather.state(); return { px: s.px, py: s.py, pz: s.pz, swimming: s.swimming, swimHeld: s.swimHeld, swimTop: s.swimTop, yaw: s.yaw } }) as Promise<St>
const sw = (p: Page) => p.evaluate(() => JSON.parse(JSON.stringify((window as any).__swimmer ?? null))) as Promise<Sw | null>
const tp = (p: Page, x: number, z: number, yaw: number) => p.evaluate((a: number, b: number, c: number) => (window as any).__ather.tp(a, b, c), x, z, yaw)

const page = async (tag: string, met: string[], swimmer: string | null, rin: number) => {
  const ctx = await br.createBrowserContext(), p = await ctx.newPage()
  await p.setViewport(desk ? { width: 1280, height: 800 } : { width: 1280, height: 800 })
  p.on('pageerror', e => errs.push(`${tag}: ${String(e).slice(0, 200)}`))
  await p.evaluateOnNewDocument('window.__name = (f) => f')
  if (KEY) await p.goto(`${url}/owner?key=${encodeURIComponent(KEY)}`, { waitUntil: 'domcontentloaded', timeout: 120000 })
  await p.evaluateOnNewDocument((co: string, sk: string) => {
    if (sessionStorage.getItem('m273s4')) return
    sessionStorage.setItem('m273s4', '1')
    localStorage.setItem('ather:shimmer:birthRune', 'star')
    localStorage.setItem('open.tutorial.v1', JSON.stringify({ v: 1, live: false, greg: { welcome: true, moglins: true, spirits: true, wilds: true }, heard: ['otto', 'tess', 'bonn', 'fennel'], gifts: ['grimoire', 'spike', 'pruner', 'seeds', 'bait', 'rinquest'], b2: 'accepted', baitDay: null }))
    localStorage.setItem('open.companion.v1', co); localStorage.setItem('open.skills.v1', sk)
  }, JSON.stringify({ active: null, met, sentHome: true, v: 2, swimmer }), JSON.stringify([{ id: 'rinning', level: rin, xp: 0 }]))
  await p.goto(`${url}/shimmer/open/ather?spine=0&hour=14`, { waitUntil: 'load', timeout: 180000 })
  await dismissStartCard(p, 90000)
  if (!desk) { await p.mouse.click(195, 844 - 200); await sleep(600) }
  await p.waitForFunction(() => typeof (window as any).__ather?.travel === 'function' && !!(window as any).__manamal, { timeout: 180000, polling: 1000 })
  for (let i = 0; i < 30 && !(await p.evaluate(() => (window as any).__ather?.zone?.() === 'wilds')); i++) {
    await p.evaluate((x: number, z: number, t: string, lx: number, lz: number) => { const A = (window as any).__ather; if (!A.wmGoto?.(x, z)) A.travel({ kind: 'waymark', w: { id: 'probe', tile: t, x: lx, y: 0, z: lz, biome: 0, made: 0 } }) }, LAND!.x, LAND!.z, TILE, LOCAL.x, LOCAL.z); await sleep(5000)
  }
  ok(await p.evaluate(() => (window as any).__ather.zone() === 'wilds'), `${tag}. in the Wilds by the shore`)
  await tp(p, LAND!.x, LAND!.z, 0)
  await sleep(3000)
  return p
}
/** set her down in the deep sea off the shore, facing away from it (W swims out) */
const intoWater = async (p: Page, want: 'swimming' | 'held') => {
  for (const q of [...SEA].reverse()) {
    await tp(p, q.x, q.z, q.yaw + Math.PI)
    if (await poll(async () => { const s = await st(p); return want === 'held' ? !!s.swimHeld : s.swimming }, 8000)) return true
  }
  return false
}
/** hold W for ms, return the ground covered (M446 s8 diag: --trace logs her body each ~0.7 s while W is held) */
const TRACE = process.argv.includes('--trace'), LEGS = flag('--legs', 'ABC')
const body = (p: Page) => p.evaluate(() => { const s = (window as any).__ather.state(); const r = (v: unknown) => typeof v === 'number' ? +v.toFixed(2) : v
  return { px: r(s.px), py: r(s.py), pz: r(s.pz), hvx: r(s.hvx), hvz: r(s.hvz), vy: r(s.vy), swimming: s.swimming, held: s.swimHeld, top: r(s.swimTop), air: s.airborne, yaw: r(s.yaw), focus: document.hasFocus(), active: document.activeElement?.tagName } })
const swimFor = async (p: Page, ms: number) => {
  const a = await st(p)
  await p.keyboard.down('KeyW')
  if (TRACE) { const t0 = Date.now(); while (Date.now() - t0 < ms) { console.log('   trace', JSON.stringify(await body(p).catch(e => String(e)))); await sleep(700) } } else await sleep(ms)
  await p.keyboard.up('KeyW')
  const b = await st(p); return Math.hypot(b.px - a.px, b.pz - a.pz)
}

// ── A: no swimmer: she bobs
if (LEGS.includes('A')) {
  const p = await page('A', [], null, 10)
  ok(await intoWater(p, 'swimming'), 'A. in the sea off the shore: she is swimming')
  const dA = await swimFor(p, 6000)
  const s = await st(p), w = await sw(p)
  console.log(`   A diag: ${dA.toFixed(2)} m covered in 6 s; body ${JSON.stringify(await body(p))}`)
  await p.screenshot({ path: `${out}/a-bob.png` }).catch(() => {})
  ok(!s.swimHeld && !w?.shown && !w?.active, `A. no swimmer: she bobs, nothing appears (held ${s.swimHeld}, ${JSON.stringify(w)})`)
  ok((w?.bobMax ?? 0) > 1 && (w?.bobMax ?? 9) <= SWIM_PACE + 0.05, `A. the bob's pace ${w?.bobMax?.toFixed(2)} m/s (<= ${SWIM_PACE})`)
  await p.close()
}
// ── B: Wakepup picked on the Character tab, tows
if (LEGS.includes('B')) {
  const p = await page('B', ['wakepup', 'drifthorn'], null, 15)
  await p.keyboard.press('KeyP'); await sleep(1500)
  await p.evaluate(() => document.querySelector('[data-swimmer]')?.scrollIntoView({ block: 'center' })); await sleep(1000)
  const list = await p.evaluate(() => [...document.querySelectorAll('[data-swimmer-list] [data-swim-cell]')].map(e => e.getAttribute('data-swim-cell')))
  await p.screenshot({ path: `${out}/b-list.png` }).catch(() => {})
  ok(list.join() === (owner ? 'wakepup,stillwyrm' : 'wakepup'), `B. the Swimmer list shows only the owned water-able ones${owner ? ' (+ the owner\'s Stillwyrm)' : ''} (${JSON.stringify(list)})`)
  const cell = await p.$('[data-swim-cell="wakepup"]'); if (cell) await cell.click(); await sleep(800)
  const picked = await p.evaluate(() => ({ attr: document.querySelector('[data-swimmer]')?.getAttribute('data-swimmer'), saved: JSON.parse(localStorage.getItem('open.companion.v1') ?? 'null')?.swimmer }))
  ok(picked.attr === 'wakepup' && picked.saved === 'wakepup', `B. tap = the pick (${JSON.stringify(picked)})`)
  await p.keyboard.press('KeyP'); await sleep(1000)
  ok(!(await sw(p))?.shown, 'B. on land: no swimmer shows')
  ok(await intoWater(p, 'held'), 'B. in deep water the Wakepup has her (held)')
  const d = await swimFor(p, 10000)   // a loaded box draws few frames: swim long enough for the pace to settle
  const w = await sw(p), s = await st(p)
  await p.screenshot({ path: `${out}/b-tow.png` }).catch(() => {})
  ok(!!w && w.active === 'wakepup' && w.how === 'tow' && w.shown && w.frames > 10 && w.rope, `B. the Wakepup appears and tows on a rope (${JSON.stringify(w)})`)
  ok(!!w && w.dist > 1.2 && w.dist < 2.6, `B. it swims ahead of her (${w?.dist.toFixed(2)} m)`)
  ok(!!w && w.heldMax > SWIM_PACE * 1.3, `B. towed she moves faster than the bob (${w?.heldMax.toFixed(2)} m/s vs ${SWIM_PACE}; ${d.toFixed(1)} m in 7 s)`)
  ok(!!w && w.feetOverTop < -0.6 && w.feetOverTop > -1.4, `B. she lies low in the water behind it (feet ${w?.feetOverTop.toFixed(2)} m from the top)`)
  ok(owner ? w?.clip === 'swim' : w?.clip === null, `B. ${owner ? 'the swim clip plays (owner model)' : 'the glow draws (non-owner: no model clip)'} (clip ${w?.clip})`)
  await tp(p, LAND!.x, LAND!.z, 0); await sleep(2500)
  const land = await sw(p), sl = await st(p)
  ok(!!land && !land.shown && !sl.swimHeld && !sl.swimming, `B. back on land it is gone (${JSON.stringify(land)})`)
  void s
  await p.close()
}
// ── C: Deepsail: she rides on its back
if (LEGS.includes('C')) {
  const p = await page('C', ['deepsail'], 'deepsail', 100)
  ok(await intoWater(p, 'held'), 'C. in deep water the Deepsail has her')
  await swimFor(p, 10000); await sleep(1500)
  const w = await sw(p)
  await p.screenshot({ path: `${out}/c-ride.png` }).catch(() => {})
  ok(!!w && w.active === 'deepsail' && w.how === 'ride' && w.shown && !w.rope, `C. the Deepsail appears under her (${JSON.stringify(w)})`)
  ok(!!w && w.feetOverTop > -0.25 && w.feetOverTop < 0.4 && w.dist < 0.6, `C. she sits up on its back (feet ${w?.feetOverTop.toFixed(2)} m from the top, ${w?.dist.toFixed(2)} m off its middle)`)
  ok(!!w && w.heldMax > SWIM_PACE * 1.5, `C. riding is faster than the bob (${w?.heldMax.toFixed(2)} m/s)`)
  ok(owner ? w?.clip === 'swim' : w?.clip === null, `C. ${owner ? 'the swim clip plays' : 'the glow draws'} (clip ${w?.clip})`)
  await p.close()
}
ok(errs.length === 0, `0 page errors (${errs.slice(0, 3).join(' | ')})`)
await br.close()
console.log(fails ? `M273 s4 check: ${fails} FAIL` : 'M273 s4 check: ALL PASS')
process.exit(fails ? 1 : 0)
