// M260 s4 prod check (Alex 11-29: "i marked for swimming but its not making the pool on its own ... when it gets to that spot the
// spirit swims through the ground"): a SWIM section makes its own pool on the Dash editor floor, and the Play run swims her IN it.
//   owner: the World Builder on map 'dash' with a SCRATCH store (every save-builder call answered in the page; the real store is
//   only read, hash before/after) seeded with a copy of the real draft (Alex's course with its swim mark), or --fixture <json>.
//   1. Play: she runs the course; every sample in a swim section stands >= 0.2 m over the floor she runs on (__dashPlay.floorAt:
//      the trough carved in; before s4 there was no trough and she sat 0.45 m under the sand), and the swim pool is drawn (swimWater).
//   2. Fly draws the swim pool (__builderFly.dashSwim(): wet cells of the swim stretch's own pool).
//   3. nothing was written to the real store.
//   OWNER_KEY=... npx tsx scripts/m260-swim-pool-check.mts [--url https://ather.games] [--fixture file] [--out dir]
import puppeteer, { type Page, type HTTPRequest } from 'puppeteer-core'
import { createHash } from 'crypto'
import { readFileSync, existsSync, mkdirSync } from 'node:fs'
const flag = (n: string, d: string) => { const i = process.argv.indexOf(n); return i > 0 ? process.argv[i + 1] : d }
const url = flag('--url', 'https://ather.games'), out = flag('--out', '/tmp/m260s4')
mkdirSync(out, { recursive: true })
const KEY = process.env.OWNER_KEY || (existsSync('.env') ? /OWNER_KEY=(.+)/.exec(readFileSync('.env', 'utf8'))?.[1]?.trim() : undefined)
if (!KEY) { console.log('no OWNER_KEY'); process.exit(2) }
let fails = 0
const ok = (c: boolean, m: string) => { console.log(`${c ? '✓' : '✗'} ${m}`); if (!c) fails++ }
const sleep = (ms: number) => new Promise(r => setTimeout(r, ms))
const hash = (v: unknown) => createHash('sha256').update(JSON.stringify(v)).digest('hex').slice(0, 16)
type W = any
const FIX = flag('--fixture', 'data/builder/dash/draft.json')
const seed = JSON.parse(readFileSync(FIX, 'utf8'))
const layer = { v: 1, tiles: seed.tiles ?? {}, water: seed.water ?? {}, falls: seed.falls ?? {}, props: seed.props ?? [], course: seed.course }
if (!layer.course?.marks?.some((m: any) => m.kind === 'swim')) { console.log(`fixture ${FIX} has no swim mark`); process.exit(2) }
const S = { draft: layer, draftAt: Date.now(), live: layer, index: { map: 'dash', live: 1, versions: [{ v: 1, at: new Date().toISOString(), note: 'scratch', size: {} }] } }
const snapOf = () => ({ map: 'dash', draft: S.draft, draftAt: S.draftAt, live: S.live, index: S.index, state: 'matches live' })
const errs: string[] = []
const br = await puppeteer.launch({ protocolTimeout: 300000, executablePath: process.env.CHROME ?? '/usr/bin/chromium-browser', args: ['--no-sandbox', '--disable-dev-shm-usage', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] })
try {
  const ctx = await br.createBrowserContext(), o: Page = await ctx.newPage()
  o.on('pageerror', e => errs.push(String(e).slice(0, 200)))
  await o.setViewport({ width: 1280, height: 900 }); await o.evaluateOnNewDocument('window.__name = (f) => f')
  await o.goto(`${url}/owner?key=${encodeURIComponent(KEY)}`, { waitUntil: 'domcontentloaded', timeout: 120000 })
  await o.goto(`${url}/shimmer/open/wilds-edits`, { waitUntil: 'domcontentloaded', timeout: 120000 })
  const real = () => o.evaluate(async () => { const r = await fetch('/shimmer/save-builder?map=dash', { cache: 'no-store', headers: { 'x-m247-real': '1' } }); const j = r.ok ? await r.json() : null; return j ? { d: JSON.stringify(j.draft), l: JSON.stringify(j.live), v: j.index?.live } : null })
  const h0 = hash(await real())
  await o.setRequestInterception(true)
  o.on('request', (r: HTTPRequest) => {
    if (r.url().includes('/shimmer/save-builder') && !r.headers()['x-m247-real']) { r.respond({ status: 200, contentType: 'application/json', body: JSON.stringify({ ...snapOf(), ok: true }) }); return }
    r.continue()
  })
  await o.goto(`${url}/shimmer/dev?view=2d&mode=terrain&map=dash`, { waitUntil: 'load', timeout: 240000 })
  await o.waitForFunction('window.__terrain?.ready === true && window.__terrain.map === "dash"', { timeout: 120000, polling: 300 })
  await sleep(1500)
  ok(!!(await o.$('[data-testid="dash-play"]')), `0. the builder opens map 'dash' on the scratch copy of ${FIX} (swim marks: ${layer.course.marks.filter((m: any) => m.kind === 'swim').length})`)
  // 1. Play: sample every 50 ms in the page
  await o.click('[data-testid="dash-play"]'); await sleep(500)
  await o.evaluate(() => { const w = window as W; w.__s4 = []; w.__s4i = setInterval(() => { const P = w.__dashPlay, p = P?.pose?.(); if (!p) return; const f = (P.floorAt ?? P.groundAt)(p.x, p.z); w.__s4.push([p.d, p.kind, +(p.y - f).toFixed(3)]) }, 50) })
  const T = await o.evaluate(() => (window as W).__dashPlay?.T ?? 0) as number
  let shot = false
  for (let k = 0; k < Math.ceil(T) + 30; k++) {
    await sleep(1000)
    const st = await o.evaluate(() => { const P = (window as W).__dashPlay; return { on: P?.playing?.(), kind: P?.pose?.()?.kind } }) as any
    if (st.kind === 'swim' && !shot) { shot = true; await sleep(600); await o.screenshot({ path: `${out}/1-play-swim.png` }) }
    if (!st.on && k > 2) break
  }
  const r = await o.evaluate(() => { const w = window as W; clearInterval(w.__s4i); return { s: w.__s4 as [number, string, number][], swimWater: w.__dashPlay?.swimWater, painted: w.__dashPlay?.water } }) as any
  const sw = r.s.filter((q: any) => q[1] === 'swim'), worst = sw.reduce((m: number, q: any) => Math.min(m, q[2]), Infinity)
  console.log(`   Play: ${r.s.length} samples over ${T.toFixed(1)} s, ${sw.length} in the swim section`)
  ok(sw.length >= 5 && worst >= 0.2, `1. Play: she swims IN the swim section's pool, never in the ground (${sw.length} swim samples; lowest ${worst.toFixed(2)} m over the floor she runs on)`)
  ok((r.swimWater ?? 0) > 20, `1b. Play draws the swim section's own pool (${r.swimWater} wet cells; painted pools ${r.painted})`)
  // 1c. the Water brush's level box takes what you type (Alex 11-29: "check the water level on the dash maps"): type a level, the
  //     cursor tag says it, one click paints the cells AT it (the layer's water.dash dm), for a level over the sand and one under it
  await o.click('[data-testid="brush-water"]'); await sleep(300)
  const cv = (await (await o.$('[data-testid="terrain-canvas"]'))!.boundingBox())!
  const lv: string[] = []
  for (const want of ['2.5', '-1.5']) {
    const inp = await o.$('[data-testid="water-level"] input')
    await inp!.click(); await inp!.evaluate((e: any) => e.select()); await o.keyboard.press('Backspace'); await o.keyboard.type(want)   // select(): a triple-click left '2.' behind; await sleep(300)
    const shown = await o.$eval('[data-testid="water-level"] input', (e: any) => e.value)
    await o.mouse.move(cv.x + cv.width / 2, cv.y + cv.height / 2); await o.mouse.move(cv.x + cv.width / 2 + 2, cv.y + cv.height / 2 + 2); await sleep(300)
    const tag = await o.$eval('[data-testid="water-level-tag"]', e => e.textContent ?? '').catch(() => '')
    await o.mouse.down(); await sleep(150); await o.mouse.up(); await sleep(500)
    const vals = Object.values(((await o.evaluate(() => (window as W).__terrain?.layer?.())) as any)?.water?.dash ?? {}) as number[]
    const dm = Math.round(Number(want) * 10)
    lv.push(`${want}: box '${shown}', tag '${tag}', cells at it ${vals.filter(v => v === dm).length}`)
    ok(shown === want && tag.includes(`water ${Number(want).toFixed(1)} m`) && vals.some(v => v === dm), `1c. the Water level box takes ${want} m (box '${shown}'; tag '${tag}'; ${vals.filter(v => v === dm).length} painted cells at ${dm} dm)`)
  }
  // 2. Fly
  await o.click('[data-testid="view-fly"]'); await sleep(4000)
  const fly = await o.evaluate(() => ({ swim: (window as W).__builderFly?.dashSwim?.() ?? 0, painted: (window as W).__builderFly?.dashWater?.() ?? 0 })) as any
  await o.screenshot({ path: `${out}/2-fly.png` })
  ok(fly.swim > 20, `2. Fly draws the swim section's own pool (${fly.swim} wet cells; painted pools ${fly.painted})`)
  // 3. the real store untouched
  const h1 = hash(await real())
  ok(h0 === h1, `3. the real 'dash' store is untouched (${h0} -> ${h1})`)
  ok(errs.length === 0, `4. no page errors (${errs.slice(0, 2).join(' | ')})`)
} finally { await br.close() }
console.log(fails ? `FAIL ${fails} · shots ${out}` : `ALL PASS · shots ${out}`)
process.exit(fails ? 1 : 0)
