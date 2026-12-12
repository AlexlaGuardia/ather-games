// ── BETA M408: CREATIVE FLY WATER (world lane, 12-03; Alex: "an elevated pond ... brushed the water in and nothing ... in the topdown
// view it fills ... back to fly nothing") ──────────────────────────────────────────────────────────────────────────────────────────
// Owner, World Builder map 'wilds' (M396 12-04: was the removed 'wilds2' / Ather v2), Fly view (the default), 1280x800:
//   A. a dry flat spot near Greg's waymark; the Lower brush carves a hollow there (well above the sea).
//   B. the REAL Water tool in Fly: the Water hint shows; Pick, lock the view, click the RIM at the crosshair (= the level), then hold
//      left at the hollow's centre (the brush). The level is above the sea and the draft has water at the centre at that level.
//   C. Fly DRAWS it: the tile's water group holds ponds at that level (__builderFly.wildsWater) and the game's own Ponds piece built a
//      sheet (__wildsPonds). Shot fly-pond.jpg. Then the 2D map view (shot 2d-pond.jpg) reads the same water.
//   D. "after Publish": the game route (a fresh keeper at Greg's waymark in the Wilds) is served the LIVE Wilds layer + exactly this
//      scratch (sculpt + water), by request interception, as a Publish would serve it. The game draws a pond on that tile at the same
//      level (__wildsPonds). Shot game-pond.jpg.
//   ALWAYS: NOTHING IS WRITTEN. Every POST to /shimmer/save-builder is ABORTED in the browser (save, autosave, publish), so the
//   owner's draft and the live layer cannot move; both are read at the start and at the end and must be byte-identical. 0 page errors.
// SETUP: OWNER_KEY in env (the edesk's owner.env) or .env. Runs the Wilds: EDESK ONLY (tools/edesk-check.sh scripts/m408-fly-water-check.mts).
//   npx tsx scripts/m408-fly-water-check.mts [--url https://ather.games] [--out docs/looks/m408-2026-12-03]
import puppeteer, { type Page, type HTTPRequest } from 'puppeteer-core'
import { readFileSync, mkdirSync, existsSync, writeFileSync } from 'node:fs'
import { dismissStartCard } from './lib/start-card.mts'
import { WILDS_URL, WILDS_EDITS_URL } from './lib/wilds-data.mts'   // M446: the live (v2) Wilds data root
const flag = (n: string, d: string) => { const i = process.argv.indexOf(n); return i > 0 ? process.argv[i + 1] : d }
const url = flag('--url', 'https://ather.games').replace(/\/$/, ''), out = flag('--out', 'docs/looks/m408-2026-12-03')
mkdirSync(out, { recursive: true })
const KEY = process.env.OWNER_KEY || (existsSync('.env') ? /OWNER_KEY=(.+)/.exec(readFileSync('.env', 'utf8'))?.[1]?.trim() : undefined)
if (!KEY) { console.log('no OWNER_KEY (env or .env)'); process.exit(2) }
let fails = 0
const ok = (c: boolean, m: string) => { console.log(`${c ? '✓' : '✗'} ${m}`); if (!c) fails++ }
const sleep = (ms: number) => new Promise(r => setTimeout(r, ms))
const until = async (f: () => Promise<boolean>, ms: number) => { const t = Date.now() + ms; while (Date.now() < t) { if (await f().catch(() => false)) return true; await sleep(1000) } return false }
type Maps = Record<string, Record<string, number>>
type LayerJ = { tiles?: Maps; water?: Maps; falls?: Maps; [k: string]: unknown }
const GREG = { x: -300, z: 300 }   // waymarks.ts GREG_WAYMARK (tile first-wilds = (0,0), so local = world)
const face = (fx: number, fz: number, tx: number, tz: number) => Math.atan2(-(tx - fx), -(tz - fz))

const br = await puppeteer.launch({ protocolTimeout: 600000, executablePath: process.env.CHROME ?? '/usr/bin/chromium-browser', args: ['--no-sandbox', '--disable-dev-shm-usage', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--window-size=1280,800'] })
const errs: string[] = []
const owner = await br.createBrowserContext()
const op = await owner.newPage()
await op.evaluateOnNewDocument('window.__name = (f) => f')
await op.goto(`${url}/owner?key=${encodeURIComponent(KEY)}`, { waitUntil: 'domcontentloaded', timeout: 120000 })
await op.goto(`${url}/shimmer/open/wilds-edits`, { waitUntil: 'domcontentloaded', timeout: 120000 })
const draftRaw = () => op.evaluate(async () => { for (let i = 0; i < 6; i++) { const r = await fetch('/shimmer/save-builder?map=ather2', { cache: 'no-store' }); if (r.ok) return r.text(); await new Promise(z => setTimeout(z, 1500)) } return null }) as Promise<string | null>
const liveRaw = async () => { const r = await fetch(url + WILDS_EDITS_URL, { cache: 'no-store' }); if (!r.ok) throw new Error(`wilds live ${r.status}`); return r.text() }
const d0 = await draftRaw(), live0 = await liveRaw()
ok(!!d0, `owner: the Wilds draft answers (${d0?.length} B); live layer ${live0.length} B`)
if (!d0) { await br.close(); process.exit(1) }
const start = JSON.parse(d0) as { draft: LayerJ }

// every write is refused in the browser: the scratch never leaves this page (the save body is kept: it is the layer a Publish would send)
let saveBody: { layer?: LayerJ } | null = null, blocked = 0
const guard = (rq: HTTPRequest) => {
  if (rq.method() !== 'GET' && rq.url().includes('/shimmer/save-builder')) { blocked++; try { saveBody = JSON.parse(rq.postData() ?? 'null') } catch { /* */ } rq.abort().catch(() => {}); return }
  rq.continue().catch(() => {})
}
const p = await owner.newPage(); await p.setViewport({ width: 1280, height: 800 })
await p.setRequestInterception(true); p.on('request', guard)
p.on('pageerror', e => errs.push('editor: ' + String(e).slice(0, 200)))
await p.evaluateOnNewDocument('window.__name = (f) => f')
const T = (f: string, ...a: unknown[]) => p.evaluate((f, a) => { const t = (window as any).__terrain; const v = t[f]; return typeof v === 'function' ? v(...a) : v }, f, a) as Promise<any>
const F = (f: string, ...a: unknown[]) => p.evaluate((f, a) => { const t = (window as any).__builderFly; const v = t[f]; return typeof v === 'function' ? v(...a) : v }, f, a) as Promise<any>
let tile = '', P = { x: 0, z: 0 }, level = NaN, waterY = 0, flyCells = 0
try {
  const r = await p.goto(`${url}/shimmer/dev?mode=builder&map=ather2`   /* M446 s48: the live Wilds = v2 'ather2' (M396 s2) */, { waitUntil: 'load', timeout: 240000 })
  await p.waitForFunction('window.__terrain?.ready === true && window.__terrain?.map === "ather2"', { timeout: 300000, polling: 500 })
  await p.waitForFunction('!!window.__builderFly?.cam() && !!window.__builderFly?.centre', { timeout: 180000, polling: 500 })
  tile = await T('tile') as string
  const o = await T('origin') as { x: number; z: number }
  const meta = await (await fetch(`${url}${WILDS_URL}/${tile}.json`)).json() as { waterY: number }
  waterY = meta.waterY
  ok(r?.status() === 200 && !!o, `the builder opens the Wilds in Fly (${r?.status()}), tile ${tile} at (${o?.x}, ${o?.z}), sea ${waterY} m`)

  // ── A. a dry flat spot 60-180 m from Greg's waymark, then carve a hollow ──
  const hAt = (x: number, z: number) => T('heightAt', x - o.x, z - o.z) as Promise<number>
  let best: { x: number; z: number; h: number; spread: number } | null = null
  // M396 12-04: the candidates ring Greg at 60..180 m in 12 directions (the old 10 fixed offsets were picked on the removed wilds2 plane;
  // the Wilds round Greg is rougher, so the search is wider). The flatness bound below is unchanged.
  const cands: [number, number][] = []; for (const rr of [60, 90, 120, 150, 180]) for (let k = 0; k < 12; k++) cands.push([Math.round(Math.cos(k * Math.PI / 6) * rr), Math.round(Math.sin(k * Math.PI / 6) * rr)])
  for (const [dx, dz] of cands) {
    const x = GREG.x + dx, z = GREG.z + dz, hs: number[] = []
    for (let a = 0; a < 8; a++) for (const rr of [0, 15, 30]) hs.push(await hAt(x + Math.cos(a * Math.PI / 4) * rr, z + Math.sin(a * Math.PI / 4) * rr))
    if (!hs.every(Number.isFinite)) continue
    const h = hs[0], spread = Math.max(...hs) - Math.min(...hs)
    if (h > waterY + 3 && (!best || spread < best.spread)) best = { x, z, h, spread }
  }
  ok(!!best && best.spread < 3, `a dry, flat spot at (${best?.x}, ${best?.z}) ground ${best?.h.toFixed(1)} m (spread ${best?.spread.toFixed(2)} m), ${(best ? best.h - waterY : 0).toFixed(1)} m above the sea`)
  if (!best) throw new Error('no spot')
  P = { x: best.x, z: best.z }
  for (let i = 0; i < 3; i++) await T('stroke', 'lower', P.x - o.x, P.z - o.z, 14, 1, 1)
  await sleep(800)
  const hC = await hAt(P.x, P.z), hRim = await hAt(P.x + 24, P.z)
  ok(hRim - hC > 1.5, `the hollow is carved: centre ${hC.toFixed(1)} m, rim ${hRim.toFixed(1)} m (${(hRim - hC).toFixed(1)} m deep)`)

  // ── B. the REAL Water tool in Fly: hint, Pick at the rim, brush at the centre ──
  await T('setBrush', 'water'); await sleep(600)
  const hint = await p.$eval('[data-testid="water-hint"]', e => e.textContent ?? '').catch(() => '')
  ok(/Pick/.test(hint) && /Fly/.test(hint), `the Water hint shows on the Wilds: "${hint.slice(0, 90)}..."`)
  const pick = (await p.$$('[data-testid="water-level"] button')).at(0)
  ok(!!pick && (await pick!.evaluate(e => e.textContent)) === 'Pick', 'the Pick button is there')
  // M446 s50 (edesk 1212-185214: level 19.5 = rim ground 18.5 + 1, the UNARMED first-click path): a mouse click on the panel button can
  // land on a sticky sibling (s49, m223: 'Draft saved'), so Pick never armed. DOM-click it and wait until it reads armed.
  await pick!.evaluate(e => (e as HTMLButtonElement).click())
  await p.waitForFunction(() => /click the map/.test(document.querySelector('[data-testid="water-level"] button')?.textContent ?? ''), { timeout: 10000, polling: 100 }).catch(() => {})
  console.log(`  Pick armed: ${await pick!.evaluate(e => e.textContent)}`)
  const box = (await (await p.$('[data-testid="fly-frame"] canvas'))!.boundingBox())!
  const cx = box.x + box.width / 2, cy = box.y + box.height / 2
  const aim = async (x: number, z: number) => {   // the crosshair onto a ground point: a steep camera, nudged by the miss
    let cam = { x, z: z + 25, y: (await hAt(x, z)) + 60 }
    for (let k = 0; k < 4; k++) {
      await F('setCam', { x: cam.x, z: cam.z, y: cam.y, pitch: -1.15, yaw: 0, top: false }); await sleep(700)
      const c = await F('centre') as { x: number; z: number } | null; if (!c) break
      cam = { ...cam, x: cam.x + (x - c.x), z: cam.z + (z - c.z) }
    }
    await F('setCam', { x: cam.x, z: cam.z, y: cam.y, pitch: -1.15, yaw: 0, top: false }); await sleep(700)
    return await F('centre') as { x: number; z: number } | null
  }
  const RIM = { x: P.x + 24, z: P.z }
  const atRim = await aim(RIM.x, RIM.z)
  await p.mouse.move(cx, cy); await p.mouse.click(cx, cy)   // locks the pointer (sculpts nothing)
  await p.waitForFunction('window.__builderFly.locked() === true', { timeout: 10000, polling: 100 }).catch(() => {})
  ok(await F('locked') as boolean, `the view locks; the crosshair is on the rim (${atRim?.x.toFixed(1)}, ${atRim?.z.toFixed(1)})`)
  await p.mouse.click(cx, cy); await sleep(600)   // Pick: the level = the ground at the crosshair
  level = +(await p.$eval('[data-testid="water-level"] input', e => (e as HTMLInputElement).value).catch(() => 'NaN'))
  const rimH = atRim ? await hAt(atRim.x, atRim.z) : NaN
  ok(Number.isFinite(level) && Math.abs(level - rimH) < 0.15 && level > waterY + 1, `Pick in Fly set the level to the rim: ${level} m (ground there ${rimH.toFixed(2)} m; sea ${waterY} m)`)
  await aim(P.x, P.z)
  await p.mouse.down(); await sleep(1500); await p.mouse.up(); await sleep(1200)
  const lvC = await T('levelAt', P.x - o.x, P.z - o.z) as number | null
  const dirty = await T('dirty') as string[]
  ok(lvC !== null && Math.abs(lvC - level) < 1e-6 && dirty.includes(`water/${tile}`), `the brush in Fly painted water: level ${lvC} m at the centre; dirty ${JSON.stringify(dirty)}`)
  await p.keyboard.press('Escape'); await sleep(600)

  // ── C. Fly draws it, the game's own Ponds piece ──
  await until(async () => ((await F('wildsWater') as Record<string, { ponds: number }>)[tile]?.ponds ?? 0) > 0, 15000)
  const ww = (await F('wildsWater') as Record<string, { ponds: number; levels: Record<string, number>; meshes: number }>)[tile]
  const gp = await p.evaluate((t: string) => (window as any).__wildsPonds?.[t] ?? null, tile) as { cells: number; levels: Record<string, number> } | null
  flyCells = ww?.levels?.[level.toFixed(1)] ?? 0
  ok(flyCells > 0, `Fly draws the pond: ${flyCells} wet cells at ${level} m (the tile's water by level: ${JSON.stringify(ww?.levels)}; ${ww?.meshes} water meshes)`)
  ok((gp?.levels?.[level.toFixed(1)] ?? 0) === flyCells, `... with the game's own Ponds sheet: ${JSON.stringify(gp)}`)
  await F('setCam', { x: P.x, z: P.z + 70, y: level + 30, pitch: -0.42, yaw: 0, top: false }); await sleep(2500)
  await p.screenshot({ path: `${out}/fly-pond.jpg`, type: 'jpeg', quality: 88 })
  await p.click('[data-testid="view-2d"]'); await sleep(2500)
  ok(Math.abs(((await T('levelAt', P.x - o.x, P.z - o.z)) as number) - level) < 1e-6, 'the 2D map reads the same water (the one draft)')
  await p.screenshot({ path: `${out}/2d-pond.jpg`, type: 'jpeg', quality: 88 })

  // the layer a Publish would send (the save is aborted: nothing written)
  await T('save'); await sleep(1500)
  ok(!!saveBody?.layer && blocked > 0, `the save body was caught and refused (${blocked} write${blocked === 1 ? '' : 's'} blocked)`)
} catch (e) { ok(false, `editor leg crashed: ${String(e).slice(0, 300)}`) }
try { await p.close({ runBeforeUnload: false }) } catch { /* */ }

// ── D. "after Publish": the game, served live + exactly this scratch ──
const sb = saveBody as { layer?: LayerJ } | null
if (sb?.layer && tile && Number.isFinite(level)) {
  const live = JSON.parse(live0) as LayerJ, after = sb.layer, before = start.draft ?? {}
  const scratch = (part: 'tiles' | 'water') => { const a = after[part]?.[tile] ?? {}, b = before[part]?.[tile] ?? {}, d: Record<string, number> = {}; for (const k of Object.keys(a)) if (a[k] !== b[k]) d[k] = a[k] - (b[k] ?? 0); return d }
  const dT = scratch('tiles'), dW = after.water?.[tile] ?? {}, bW = before.water?.[tile] ?? {}
  const served: LayerJ = { ...live, tiles: { ...(live.tiles ?? {}) }, water: { ...(live.water ?? {}) } }
  const lt = { ...(served.tiles![tile] ?? {}) }; for (const [k, v] of Object.entries(dT)) lt[k] = (lt[k] ?? 0) + v; served.tiles![tile] = lt
  const lw = { ...(served.water![tile] ?? {}) }; let nW = 0; for (const [k, v] of Object.entries(dW)) if (bW[k] !== v) { lw[k] = v; nW++ } served.water![tile] = lw
  ok(Object.keys(dT).length > 0 && nW > 0, `the scratch: ${Object.keys(dT).length} sculpted vertices + ${nW} water cells on ${tile}`)
  writeFileSync(`${out}/scratch.json`, JSON.stringify({ tile, level, at: P, sculpt: Object.keys(dT).length, water: nW }, null, 1))
  const g = await (await br.createBrowserContext()).newPage(); await g.setViewport({ width: 1280, height: 800 })
  g.on('pageerror', e => errs.push('game: ' + String(e).slice(0, 200)))
  await g.setRequestInterception(true)
  let served1 = 0
  g.on('request', rq => {
    if (rq.method() === 'GET' && /\/shimmer\/open\/wilds-edits(\?|$)/.test(rq.url())) { served1++; rq.respond({ status: 200, contentType: 'application/json', body: JSON.stringify(served) }).catch(() => {}); return }
    rq.continue().catch(() => {})
  })
  await g.evaluateOnNewDocument('window.__name = (f) => f')
  await g.evaluateOnNewDocument(() => { localStorage.setItem('ather:shimmer:birthRune', 'star'); localStorage.setItem('open.tutorial.v1', JSON.stringify({ v: 1, live: false, greg: { welcome: true, moglins: true, spirits: true, wilds: true }, heard: ['otto', 'tess', 'bonn', 'fennel'], gifts: ['grimoire', 'spike', 'pruner', 'seeds', 'bait', 'rinquest'], b2: 'accepted', baitDay: null, m70: 'none', m70m: 'none', owned: true })); localStorage.setItem('open.rinquest.v1', JSON.stringify({ v: 1, state: 'done', step: 0 })) })
  try {
    await g.goto(`${url}/shimmer/open/ather?spine=0&hour=11&waymark=greg`, { waitUntil: 'load', timeout: 240000 })
    ok(await until(() => g.evaluate(() => (window as any).__ather?.zone?.() === 'wilds'), 240000), 'the game: in the Wilds at Greg\'s waymark')
    await sleep(6000); await dismissStartCard(g).catch(() => false)
    for (let i = 0; i < 4 && await g.evaluate(() => /Resume[\s\S]{0,40}Tooltips/.test(document.body.innerText)); i++) { await g.keyboard.press('Escape'); await sleep(600) }
    const got = await until(async () => ((await g.evaluate((t: string) => (window as any).__wildsPonds?.[t]?.cells ?? 0, tile)) as number) > 0, 120000)
    const gp = await g.evaluate((t: string) => (window as any).__wildsPonds?.[t] ?? null, tile) as { cells: number; levels: Record<string, number> } | null
    const gc = gp?.levels?.[level.toFixed(1)] ?? 0
    ok(served1 > 0 && got && gc > 0, `the game draws the pond on ${tile} at the same level ${level} m: ${gc} wet cells (${JSON.stringify(gp)}; layer served ${served1}x)`)
    ok(gc === flyCells, `the game's pond == Fly's pond, cell for cell count (${gc} vs ${flyCells})`)
    const s = await g.evaluate(() => (window as any).__ather.state()) as { x?: number; z?: number; px?: number; pz?: number }
    const kx = s.px ?? s.x ?? GREG.x, kz = s.pz ?? s.z ?? GREG.z
    await g.evaluate((y: number) => { const a = (window as any).__ather; a.look?.(y, -0.32) }, face(kx, kz, P.x, P.z)); await sleep(4000)
    await g.screenshot({ path: `${out}/game-pond.jpg`, type: 'jpeg', quality: 88 })
  } catch (e) { ok(false, `game leg crashed: ${String(e).slice(0, 300)}`) }
  await g.close()
} else ok(false, 'no scratch layer: the game leg did not run')

// ── ALWAYS: nothing moved ──
const d1 = await draftRaw(), live1 = await liveRaw()
if (d1 === d0) ok(true, `the owner's Wilds draft is byte-identical (${d0.length} B)`)
else {   // Alex may be building at the same time: his own save moves the draft. Ours cannot (every write from this check was aborted)
  const w = (JSON.parse(d1 ?? '{}') as { draft?: LayerJ }).draft?.water?.[tile] ?? {}, lv = Math.round(level * 10)
  const ours = P.x !== 0 && Object.values(w).some(v => v === lv) && JSON.stringify(start.draft?.water?.[tile] ?? {}) !== JSON.stringify(w)
  ok(!ours, `the owner's Wilds draft MOVED during the run (${d0.length} -> ${d1?.length} B) by another session; this check wrote nothing (${blocked} writes aborted) and the scratch level is not in it`)
}
ok(live1 === live0, `the live Wilds layer is byte-identical (${live0.length} -> ${live1.length} B)`)
ok(errs.length === 0, `0 page errors${errs.length ? ': ' + errs.slice(0, 3).join(' | ') : ''}`)
await br.close()
console.log(fails ? `\n${fails} FAILED` : '\nALL PASS'); process.exit(fails ? 1 : 0)
