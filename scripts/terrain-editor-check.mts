// ── TERRAIN EDITOR, PLAYED (BETA M62 slice 1, world lane, 11-21) ───────────────────────────────────────────────────────────
// The owner sculpts the REAL Wilds at /shimmer/dev?mode=terrain and the game walks on it:
//   A. a non-owner gets 403 on the page AND on POST /shimmer/save-wilds-edit
//   B. owner: open a tile, raise a RIDGE (three overlapping raises, 10 m), FLATTEN a pad, prove one undo/redo round trip, SAVE
//   C. the game (fresh page, ?waymark=greg, tp onto that tile): its ground under the ridge and pad = the editor's heights
//      (5 cm), the pad is flat, the ridge's flank is steeper than the walker may climb (terrain-world MAX_WALK_GRADIENT)
//   D. ALWAYS (finally, M446 mock): GUARD clean, the REAL ather2 store + public live layer exactly as before (nothing to put back)
// M83 s1a (11-22): Save now writes the World Builder DRAFT; the check PUBLISHES ('check: terrain-editor-check') and its restore
//   ROLLS BACK to the version live before it + puts the owner's draft back (scripts/builder-check.mts proves the store itself).
//   0 page errors on both pages.
// ★ M446 mock (world-M446mock 12-12): the editor runs on the v2 map 'ather2' against a MOCK store (scripts/lib/mock-builder-store.mts,
//   seeded from one READ-ONLY real GET; Save/Publish land in memory; the game page is served the mock live layer). Any other real-store
//   write (/shimmer/save-*) is ABORTED and fails the check. --mut-stale-live: the game gets the live layer WITHOUT the tile (C red).
// SETUP (stated): OWNER_KEY from .env or env (or the EliteDesk's owner.env). Leg C renders the Wilds: run on the EDESK, never the box
//   browser. Tile default w-4_-2.
//   npx tsx scripts/terrain-editor-check.mts [--url https://ather.games] [--tile w-4_-2] [--out dir] [--mut-stale-live]
import puppeteer from 'puppeteer-core'
import { readFileSync, mkdirSync, existsSync } from 'node:fs'
import { MAX_WALK_GRADIENT } from '../src/app/shimmer/open/terrain-world'
import { WILDS_DIR } from './lib/wilds-data.mts'   // M446: the live (v2) Wilds data root
import { MockBuilderStore, closeSafely, realGet, storeHash } from './lib/mock-builder-store.mts'
const flag = (n: string, d: string) => { const i = process.argv.indexOf(n); return i > 0 ? process.argv[i + 1] : d }
const url = flag('--url', 'https://ather.games'), TILE = flag('--tile', 'w-4_-2'), out = flag('--out', '/tmp/terrain-editor-check')
mkdirSync(out, { recursive: true })
const KEY = process.env.OWNER_KEY || (existsSync('.env') ? /OWNER_KEY=(.+)/.exec(readFileSync('.env', 'utf8'))?.[1]?.trim() : undefined)
if (!KEY) { console.log('no OWNER_KEY (env or .env)'); process.exit(2) }
const sleep = (ms: number) => new Promise(r => setTimeout(r, ms))
const tiles = JSON.parse(readFileSync(WILDS_DIR + 'tiles.json', 'utf8')).tiles as { name: string; tx: number; ty: number }[]
const T = tiles.find(t => t.name === TILE)!; if (!T) { console.log(`no tile ${TILE}`); process.exit(2) }
const ring = tiles.filter(t => Math.abs(t.tx - T.tx) <= 1 && Math.abs(t.ty - T.ty) <= 1).map(t => t.name)
let fails = 0
const ok = (c: boolean, m: string) => { console.log(`${c ? '✓' : '✗'} ${m}`); if (!c) fails++ }

const br = await puppeteer.launch({ protocolTimeout: 300000, executablePath: process.env.CHROME ?? '/usr/bin/chromium-browser', args: ['--no-sandbox', '--disable-dev-shm-usage', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] })
const errs: string[] = []
const MUT = process.argv.includes('--mut-stale-live')
const realLiveRaw = async (): Promise<string> => {   // the REAL public v2 live layer (read only); retried: a dev server answers 404 mid-recompile
  for (let i = 0; ; i++) { const r = await fetch(`${url}/shimmer/open/wilds-edits?map=ather2`, { cache: 'no-store' }); if (r.ok) return r.text(); if (i >= 5) throw new Error(`wilds-edits GET ${r.status}`); await sleep(3000) }
}
const realLive0 = await realLiveRaw()
// the owner, a READ-ONLY page (no interception, GETs only): seeds the mock store
const owner = await br.createBrowserContext()
const op = await owner.newPage()
await op.goto(`${url}/owner?key=${encodeURIComponent(KEY)}`, { waitUntil: 'domcontentloaded', timeout: 120000 })
await op.goto(`${url}/shimmer/open/wilds-edits`, { waitUntil: 'domcontentloaded', timeout: 120000 })   // /owner 307s to the absolute prod origin
const real0 = await realGet(op, 'ather2')
if (!real0) { console.log('FAIL: owner GET save-builder?map=ather2'); await br.close(); process.exit(1) }
const h0 = storeHash(real0); console.log(`  real store before ${h0}`)
const store = new MockBuilderStore([real0], MUT ? { liveFor: l => ({ ...l, tiles: Object.fromEntries(Object.entries(l.tiles ?? {}).filter(([k]) => k !== TILE)) }) } : {})
if (MUT) console.log('  MUTATION --mut-stale-live: the game page gets the mock live layer WITHOUT ' + TILE)
const fetchEditsFile = async (): Promise<{ tiles: Record<string, Record<string, number>> }> => store.snapshot('ather2').live as never   // the MOCK live layer
const before = (await fetchEditsFile()).tiles ?? {}
const orig: Record<string, Record<string, number>> = Object.fromEntries(ring.map(n => [n, before[n] ?? {}]))
const beforeW = ((await fetchEditsFile()) as { water?: Record<string, Record<string, number>> }).water ?? {}
const origW: Record<string, Record<string, number>> = Object.fromEntries(ring.map(n => [n, beforeW[n] ?? {}]))
const beforeF = ((await fetchEditsFile()) as { falls?: Record<string, Record<string, number>> }).falls ?? {}
const origF: Record<string, Record<string, number>> = Object.fromEntries(ring.map(n => [n, beforeF[n] ?? {}]))
console.log(`tile ${TILE} (${T.tx},${T.ty}); ring ${ring.length} tiles; edits there before: ${ring.filter(n => before[n]).join(', ') || 'none'}`)

let published = false
try {
  // ── A. the gate ──
  const anon = await br.createBrowserContext(), ap = await anon.newPage()
  const r1 = await ap.goto(`${url}/shimmer/dev?mode=terrain`, { waitUntil: 'domcontentloaded', timeout: 120000 })
  ok(r1?.status() === 403, `non-owner: the editor page answers ${r1?.status()} (want 403)`)
  // M446 mock: the probe is save-builder action 'check' (the route writes nothing for it): a broken gate cannot write a real store
  const r2 = await ap.evaluate(async () => (await fetch('/shimmer/save-builder', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ map: 'ather2', action: 'check', layer: { v: 1, tiles: {} } }) })).status)
  ok(r2 === 403, `non-owner: POST save-builder answers ${r2} (want 403)`)
  await anon.close()
  ok((await realLiveRaw()) === realLive0, '...and the real live layer did not change')

  // ── B. the editor ──
  const p = await owner.newPage(); await p.setViewport({ width: 1280, height: 900 })
  p.on('pageerror', e => errs.push('editor: ' + String(e).slice(0, 200)))
  await p.evaluateOnNewDocument('window.__name = (f) => f')
  await store.attach(p)   // ★ before the first goto: Save / Publish land in the mock
  ok(true, `the builder store answers (READ ONLY seed; real live v${real0.index.live ?? '-'})`)
  const r3 = await p.goto(`${url}/shimmer/dev?mode=terrain&map=ather2`, { waitUntil: 'load', timeout: 240000 })
  ok(r3?.status() === 200, `owner: the editor page answers ${r3?.status()}`)
  await p.waitForSelector('select', { timeout: 120000 })
  await p.waitForFunction('window.__terrain?.ready === true && window.__terrain?.map === "ather2"', { timeout: 240000, polling: 500 })
  await p.select('select', TILE)
  await p.waitForFunction(`window.__terrain?.ready === true && window.__terrain?.tile === ${JSON.stringify(TILE)}`, { timeout: 240000, polling: 500 })
  // a dry, gentle spot for the ridge and one for the pad, read on the editor's own ground
  const spots = await p.evaluate(`(() => { const t = window.__terrain, out = []
    for (let r = 0; r < 420 && out.length < 3; r += 20) for (let a = 0; a < 12 && out.length < 3; a++) {
      const x = 4 * Math.round(Math.cos(a / 12 * Math.PI * 2) * r / 4), z = 4 * Math.round(Math.sin(a / 12 * Math.PI * 2) * r / 4)   // on a grid vertex (cell 4 m)
      const h = t.heightAt(x, z); if (!(h > 3)) continue
      if (out.some(o => Math.hypot(o.x - x, o.z - z) < 140)) continue
      const g = Math.abs(t.heightAt(x + 8, z) - t.heightAt(x - 8, z)) / 16 + Math.abs(t.heightAt(x, z + 8) - t.heightAt(x, z - 8)) / 16
      if (g < 0.25) out.push({ x, z, h })
    }
    return out })()`) as { x: number; z: number; h: number }[]
  ok(spots.length === 3, `found a ridge, a pad and a pond spot on dry land (${JSON.stringify(spots)})`)
  const [R, P, Q] = spots
  const h0 = await p.evaluate(`window.__terrain.heightAt(${R.x}, ${R.z})`) as number
  // RIDGE: three raises along x, 10 ticks of 1 m each
  for (const dx of [-12, 0, 12]) await p.evaluate(`window.__terrain.stroke('raise', ${R.x + dx}, ${R.z}, 10, 1, 10)`)
  const hR = await p.evaluate(`window.__terrain.heightAt(${R.x}, ${R.z})`) as number
  ok(hR - h0 > 9, `the ridge stands up (${(hR - h0).toFixed(1)} m above the old ground)`)
  // undo / redo round trip on one more stroke
  await p.evaluate(`window.__terrain.stroke('raise', ${R.x}, ${R.z}, 10, 1, 3)`)
  const hUp = await p.evaluate(`window.__terrain.heightAt(${R.x}, ${R.z})`) as number
  await p.evaluate('window.__terrain.undo()'); await sleep(200)
  const hUndo = await p.evaluate(`window.__terrain.heightAt(${R.x}, ${R.z})`) as number
  await p.evaluate('window.__terrain.redo()'); await p.evaluate('window.__terrain.undo()'); await sleep(200)
  ok(hUp - hR > 2 && Math.abs(hUndo - hR) < 1e-4, `undo takes back a stroke (${hR.toFixed(2)} -> ${hUp.toFixed(2)} -> ${hUndo.toFixed(2)})`)
  // PAD: lift a bump first so flatten has work, then flatten 14 ticks from the spot's old height
  await p.evaluate(`window.__terrain.stroke('raise', ${P.x + 6}, ${P.z + 6}, 8, 1, 4)`)
  const padY = await p.evaluate(`window.__terrain.heightAt(${P.x}, ${P.z})`) as number
  await p.evaluate(`window.__terrain.stroke('flatten', ${P.x}, ${P.z}, 20, 1, 14)`)
  const padPts: [number, number][] = [[0, 0], [5, 0], [-5, 0], [0, 5], [0, -5], [6, 6]].map(([a, b]) => [P.x + a, P.z + b])
  const padE = await p.evaluate(`${JSON.stringify(padPts)}.map(([x, z]) => window.__terrain.heightAt(x, z))`) as number[]
  const spread = Math.max(...padE) - Math.min(...padE)
  ok(spread < 0.3, `the pad is flat in the editor (spread ${spread.toFixed(2)} m around ${padY.toFixed(1)})`)
  const ridgePts: [number, number][] = [[R.x, R.z], [R.x + 12, R.z], [R.x - 12, R.z], [R.x, R.z + 4], [R.x, R.z + 5], [R.x, R.z + 6]]
  const ridgeE = await p.evaluate(`${JSON.stringify(ridgePts)}.map(([x, z]) => window.__terrain.heightAt(x, z))`) as number[]
  // POND (slice 2): carve a bowl 6 m deep, paint water at the old ground's height over r=18: a lake at that level, dry outside
  const rimY = await p.evaluate(`window.__terrain.heightAt(${Q.x}, ${Q.z})`) as number
  await p.evaluate(`window.__terrain.stroke('lower', ${Q.x}, ${Q.z}, 14, 1, 6)`)
  await p.evaluate(`window.__terrain.water(${Q.x}, ${Q.z}, 18, ${rimY.toFixed(1)})`)
  const lv = await p.evaluate(`window.__terrain.levelAt(${Q.x}, ${Q.z})`) as number | null
  const floorY = await p.evaluate(`window.__terrain.heightAt(${Q.x}, ${Q.z})`) as number
  ok(lv !== null && Math.abs(lv - +rimY.toFixed(1)) < 0.01 && lv - floorY > 4, `the pond: level ${lv} m over a bowl floor ${floorY.toFixed(1)} m`)
  // FALLS (slice 3): an UPPER pond 2 m higher right beside the lake = an automatic fall; a waterfall LINE along the ridge crest
  await p.evaluate(`window.__terrain.water(${Q.x + 24}, ${Q.z}, 10, ${(+rimY.toFixed(1) + 2).toFixed(1)})`)
  await p.evaluate(`window.__terrain.fall([[${R.x - 10}, ${R.z}], [${R.x}, ${R.z}], [${R.x + 10}, ${R.z}]], 2)`)
  const sh = await p.evaluate('window.__terrain.sheets()') as { auto: boolean; top: number; bottom: number }[]
  const au = sh.filter(q => q.auto), li = sh.filter(q => !q.auto)
  ok(au.length >= 1 && au.every(q => Math.abs(q.top - q.bottom - 2) < 0.05), `the upper pond spills into the lake: ${au.length} automatic sheet(s), each 2 m (${au.map(q => (q.top - q.bottom).toFixed(2)).join(',')})`)
  ok(li.length >= 1 && li.every(q => q.top - q.bottom > 5), `the line on the crest falls to the foot: ${li.length} sheet(s), drops ${li.map(q => (q.top - q.bottom).toFixed(1)).join(',')} m`)
  await sleep(500); await p.screenshot({ path: `${out}/editor.png` })
  const saved = await p.evaluate('window.__terrain.save()')
  const dirtyLeft = await p.evaluate('window.__terrain.dirty()') as string[]
  ok(saved === true && dirtyLeft.length === 0, `save (the draft): ${saved}, nothing left unsaved`)
  const pub = await p.evaluate(`window.__terrain.publish('check: terrain-editor-check')`); published = pub === true
  ok(published, `publish: ${pub}`)
  const after = (await fetchEditsFile()).tiles ?? {}
  ok(Object.keys(after[TILE] ?? {}).length > 50, `the world file holds the tile's edits (${Object.keys(after[TILE] ?? {}).length} vertices)`)
  const afterW = ((await fetchEditsFile()) as { water?: Record<string, Record<string, number>> }).water ?? {}
  ok(Object.keys(afterW[TILE] ?? {}).length > 40, `...and its water (${Object.keys(afterW[TILE] ?? {}).length} cells)`)
  const afterF = ((await fetchEditsFile()) as { falls?: Record<string, Record<string, number>> }).falls ?? {}
  ok(Object.keys(afterF[TILE] ?? {}).length === 4, `...and its waterfall line (${Object.keys(afterF[TILE] ?? {}).length} entries: 3 points + width)`)

  // ── C. the game walks on it ──
  const g = await owner.newPage(); await g.setViewport({ width: 800, height: 500 })
  g.on('pageerror', e => errs.push('game: ' + String(e).slice(0, 200)))
  await g.evaluateOnNewDocument('window.__name = (f) => f')
  await g.evaluateOnNewDocument(() => { localStorage.setItem('ather:shimmer:birthRune', 'star') })
  await store.attach(g)   // the game reads the MOCK live layer
  await g.goto(`${url}/shimmer/open/ather?spine=0&hour=13&waymark=greg`, { waitUntil: 'load', timeout: 240000 })
  await g.waitForFunction(() => (window as any).__ather?.zone?.() === 'wilds', { timeout: 240000 }); await sleep(3000)
  await g.waitForFunction(() => typeof (window as any).__ather?.ground === 'function' && typeof (window as any).__ather?.tp === 'function', { timeout: 60000, polling: 250 })
  const wx = T.tx * 1000, wz = T.ty * 1000
  await g.evaluate(`window.__ather.tp(${wx + P.x}, ${wz + P.z}, 0, 400)`)
  await g.waitForFunction(`Number.isFinite(window.__ather.ground(${wx + R.x}, ${wz + R.z})) && window.__ather.ground(${wx + R.x}, ${wz + R.z}) > -1e3`, { timeout: 180000, polling: 500 })
  await sleep(1500)
  const ridgeG = await g.evaluate(`${JSON.stringify(ridgePts)}.map(([x, z]) => window.__ather.ground(${wx} + x, ${wz} + z))`) as number[]
  const padG = await g.evaluate(`${JSON.stringify(padPts)}.map(([x, z]) => window.__ather.ground(${wx} + x, ${wz} + z))`) as number[]
  const dR = Math.max(...ridgeG.map((v, i) => Math.abs(v - ridgeE[i]))), dP = Math.max(...padG.map((v, i) => Math.abs(v - padE[i])))
  ok(dR < 0.05, `the game's ground on the ridge = the editor's (worst ${dR.toFixed(3)} m over ${ridgePts.length} points)`)
  ok(dP < 0.05, `the game's ground on the pad = the editor's (worst ${dP.toFixed(3)} m)`)
  ok(Math.max(...padG) - Math.min(...padG) < 0.3, `the pad is flat in the game (spread ${(Math.max(...padG) - Math.min(...padG)).toFixed(2)} m)`)
  // the ridge's flank: steepest 1 m rise on the south side, read on the game's ground
  const flank = await g.evaluate(`(() => { let m = 0; for (let s = 2; s < 12; s += 0.5) { const a = window.__ather.ground(${wx + R.x}, ${wz + R.z} + s), b = window.__ather.ground(${wx + R.x}, ${wz + R.z} + s + 1); m = Math.max(m, Math.abs(a - b)) } return m })()`) as number
  ok(flank > MAX_WALK_GRADIENT, `the ridge's flank is steeper than the walker climbs (${flank.toFixed(2)} > ${MAX_WALK_GRADIENT}): it blocks`)
  // the pond in the game: drop the keeper into its middle; it SWIMS (the walker's water boxes), at the painted level
  await g.mouse.click(400, 250); await sleep(800)   // past the click-to-play card: the walker only ticks in play
  await g.evaluate(`window.__ather.tp(${wx + Q.x}, ${wz + Q.z}, 0, ${(lv ?? 0) - 2})`)   // 2 m under the surface: chest + feet in = swimming (a drop from above can settle treading)
  let sw = { swimming: false, py: NaN }
  for (let t = 0; t < 20 && !sw.swimming; t++) { await sleep(500); sw = await g.evaluate('window.__ather.state()') as typeof sw }
  ok(!!sw.swimming, `the keeper swims in the pond (swimming ${sw.swimming}, feet ${sw.py?.toFixed?.(2)} m vs level ${lv} over floor ${floorY.toFixed(1)})`)
  const fx = await g.evaluate(`window.__wildsFx?.[${JSON.stringify(TILE)}] ?? null`) as { sheets: number; auto: number; lines: number } | null
  ok(!!fx && fx.auto === au.length && fx.lines === li.length, `the game draws the same falls: ${JSON.stringify(fx)} (editor auto ${au.length}, lines ${li.length})`)
  await g.evaluate(`window.__ather.tp(${wx + Q.x + 16}, ${wz + Q.z + 20}, 0, undefined)`); await sleep(1500)
  await g.evaluate('window.__ather.look(0, -0.3)'); await sleep(2500)
  await g.screenshot({ path: `${out}/game-fall.png` })
  await g.evaluate(`window.__ather.tp(${wx + R.x}, ${wz + R.z + 30}, 0, undefined)`); await sleep(1500)
  await g.evaluate('window.__ather.look(0, -0.05)'); await sleep(2500)
  await g.screenshot({ path: `${out}/game-line.png` })
  await g.evaluate(`window.__ather.tp(${wx + Q.x}, ${wz + Q.z + 26}, 0, undefined)`); await sleep(1500)
  await g.evaluate('window.__ather.look(0, -0.45)'); await sleep(2500)
  await g.screenshot({ path: `${out}/game-pond.png` })
  await g.evaluate(`window.__ather.tp(${wx + R.x}, ${wz + R.z + 14}, Math.PI, undefined)`); await sleep(2500)
  await g.screenshot({ path: `${out}/game-ridge.png` })
} finally {
  // ── D. (M446 mock) nothing to put back: the REAL store and the real live layer must be exactly as before ──
  try {
    // M446 last (12-12): the GAME page closes directly; closeSafely's about:blank would run its birthRune localStorage init script and
    //   throw SecurityError (a page error). closeSafely is for the editor page (its unload flush must meet the mock).
    for (const pg of await owner.pages()) if (pg !== op) { if (pg.url().includes('/shimmer/open/')) await pg.close().catch(() => {}); else await closeSafely(pg) }
    ok(store.violations.length === 0, `GUARD: no request tried to write a real store (${store.violations.length}${store.violations.length ? ': ' + store.violations.slice(0, 3).join(' | ') : ''})`)
    ok(store.posts.includes('ather2:draft') && store.posts.includes('ather2:publish'), `the editor's writes went to the mock store (${store.posts.length}: ${[...new Set(store.posts)].join(', ')})`)
    const h1 = storeHash(await realGet(op, 'ather2'))
    ok(h1 === h0, `the REAL ather2 store is untouched (draft, live, versions: ${h1})`)
    ok((await realLiveRaw()) === realLive0, `the REAL public live layer byte-identical (${realLive0.length} B)`)
  } catch (e) { ok(false, `REAL-STORE READ FAILED: ${String(e)}`) }
  await br.close()
}
ok(errs.length === 0, `0 page errors${errs.length ? ': ' + errs.slice(0, 3).join(' | ') : ''}`)
console.log(`shots: ${out}`)
console.log(fails ? `FAIL (${fails})` : 'PASS'); process.exit(fails ? 1 : 0)
