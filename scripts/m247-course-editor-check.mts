// ── BETA M247 s1 -> M260 s1: THE DASH COURSE EDITOR, now the World Builder on the 'dash' map (owner desktop 1280x900) ──
// M260 s1 REWROTE the steps for the editor's new home (Alex 11-28: the Glade editor's tools + a spray can + a Play panel): the asserts
// on M247's own page (its data-testid="dash-course-editor" root, its Save button, window.__dashCourse) moved to the World Builder's
// (terrain canvas, brush-* tools, ctrl+s, window.__terrain.dash, window.__dashPlay). Same scratch store, same real-store hash.
// SCRATCH ONLY against prod (ather.games is Alex's live save): every request to save-builder (GET + POST) is answered IN THE PAGE
// from a scratch store this check keeps in memory (draft / publish / index), so nothing reaches the real store; the REAL 'dash'
// store is read before + after (a marked GET that passes through) and must hash the same.
//   owner: map 'Dash course' = the World Builder with the Glade editor's brushes + the Spray can + the Play panel; sculpt a HILL with
//   the Raise brush (a real mouse hold); spray a loop over it (a real drag), 3 sections + start + finish clicked on the line; no tight
//   turn; the big Play button: the test Vulnyx advances every second, ON the hill (her height = the sculpt), the race's dash cam above
//   the ground; ctrl+s + reload keeps sculpt + course; a hairpin is flagged, the can's Undo takes it back; Publish lands terrain +
//   course on the scratch store (written to <out>/scratch-dash-edits.json for m247-race-check --served); 0 page errors.
// M260 s2: PLACED SCENERY: in Fly's Place mode (P, E inventory, the hotbar) a Large rock ON the sprayed path + a tree and a rock
//   beside it; Play draws them (window.__dashPlay.scenery, scenery-view's own __scenery) and she runs ROUND the solid rock (never inside
//   a blocking box, sampled every 50 ms); the scratch publish carries `props` (for m247-race-check --served).
//   OWNER_KEY=... npx tsx scripts/m247-course-editor-check.mts [--url https://ather.games] [--out dir]
import puppeteer, { type Page, type HTTPRequest } from 'puppeteer-core'
import { createHash } from 'crypto'
import { readFileSync, existsSync, mkdirSync, writeFileSync } from 'node:fs'
const flag = (n: string, d: string) => { const i = process.argv.indexOf(n); return i > 0 ? process.argv[i + 1] : d }
const url = flag('--url', 'https://ather.games'), out = flag('--out', 'docs/looks/m260-s2-2026-11-28')
mkdirSync(out, { recursive: true })
const KEY = process.env.OWNER_KEY || (existsSync('.env') ? /OWNER_KEY=(.+)/.exec(readFileSync('.env', 'utf8'))?.[1]?.trim() : undefined)
if (!KEY) { console.log('no OWNER_KEY'); process.exit(2) }
let fails = 0
const ok = (c: boolean, m: string) => { console.log(`${c ? '✓' : '✗'} ${m}`); if (!c) fails++ }
const sleep = (ms: number) => new Promise(r => setTimeout(r, ms))
const hash = (v: unknown) => createHash('sha256').update(JSON.stringify(v)).digest('hex').slice(0, 16)
type W = any
const errs: string[] = [], posts: string[] = []
// the scratch store (the route's plan, enough of it: draft replace, publish = v1 'as shipped' + vN, live = draft)
const EMPTY = { v: 1, tiles: {}, water: {}, falls: {} }
const S: { draft: any; draftAt: number | null; live: any; index: { map: string; live: number | null; versions: any[] } } = { draft: EMPTY, draftAt: null, live: EMPTY, index: { map: 'dash', live: null, versions: [] } }
const snapOf = () => ({ map: 'dash', draft: S.draft, draftAt: S.draftAt, live: S.live, index: S.index, state: JSON.stringify(S.draft.course ?? null) === JSON.stringify(S.live.course ?? null) ? 'matches live' : 'unpublished changes' })
const br = await puppeteer.launch({ protocolTimeout: 300000, executablePath: process.env.CHROME ?? '/usr/bin/chromium-browser', args: ['--no-sandbox', '--disable-dev-shm-usage', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] })
try {
  const ctx = await br.createBrowserContext(), o: Page = await ctx.newPage()
  o.on('pageerror', e => errs.push(String(e).slice(0, 200)))
  await o.setViewport({ width: 1280, height: 900 }); await o.evaluateOnNewDocument('window.__name = (f) => f')
  await o.goto(`${url}/owner?key=${encodeURIComponent(KEY)}`, { waitUntil: 'domcontentloaded', timeout: 120000 })
  await o.goto(`${url}/shimmer/open/wilds-edits`, { waitUntil: 'domcontentloaded', timeout: 120000 })
  const store = () => o.evaluate(async () => { const r = await fetch('/shimmer/save-builder?map=dash', { cache: 'no-store', headers: { 'x-m247-real': '1' } }); return { status: r.status, j: r.ok ? await r.json() : null } }) as Promise<{ status: number; j: any }>
  const hashes = (s: any) => s ? ({ draft: hash(s.draft), live: hash(s.live), v: s.index?.live, n: s.index?.versions?.length }) : null
  const real0 = await store(); const h0 = hashes(real0.j)
  console.log(`  real 'dash' store before: HTTP ${real0.status} ${JSON.stringify(h0)}`)
  await o.setRequestInterception(true)
  o.on('request', (r: HTTPRequest) => {
    if (r.url().includes('/shimmer/save-builder') && !r.headers()['x-m247-real']) {   // the scratch store answers; never the real one
      if (r.method() === 'POST') {
        const b = JSON.parse(r.postData() ?? '{}'); posts.push(`${b.map}:${b.action}`)
        if (b.map === 'dash' && b.action === 'draft') { S.draft = b.layer; S.draftAt = Date.now() }
        else if (b.map === 'dash' && b.action === 'publish') {
          const at = new Date().toISOString()
          if (!S.index.versions.length) S.index.versions.push({ v: 1, at, note: 'as shipped before the builder', size: {} })
          const v = S.index.versions.length + 1; S.index.versions.push({ v, at, note: b.note ?? 'publish', size: {} }); S.index.live = v; S.live = S.draft
        }
      }
      r.respond({ status: 200, contentType: 'application/json', body: JSON.stringify({ ...snapOf(), ok: true }) }); return
    }
    r.continue()
  })
  const T = (f: string, ...a: unknown[]) => o.evaluate((fn: string, x: unknown[]) => { const t = (window as W).__terrain; const v = fn.split('.').reduce((q: any, k) => q?.[k], t); return typeof v === 'function' ? v(...x) : v }, f, a)
  const open = async () => {
    await o.goto(`${url}/shimmer/dev?view=2d&mode=terrain&map=dash`, { waitUntil: 'load', timeout: 240000 })
    await o.waitForFunction('window.__terrain?.ready === true && window.__terrain.map === "dash"', { timeout: 120000, polling: 300 })
    await sleep(800)
  }
  await open()
  const tools = await o.$$eval('[data-testid^="brush-"]', e => e.map(x => x.getAttribute('data-testid')!.slice(6)))
  const glade = ['raise', 'lower', 'flatten', 'smooth', 'water', 'dry', 'falls', 'zone']
  ok(!!(await o.$('[data-testid="terrain-canvas"]')) && glade.every(t => tools.includes(t)) && tools.includes('spray') && !(await o.$('[data-testid="dash-course-editor"]')),
    `0. map 'Dash course' opens the World Builder: the Glade editor's brushes + the Spray can (${tools.join(', ')}); the old course page is gone`)
  ok(!!(await o.$('[data-testid="dash-play-panel"] [data-testid="dash-play"]')) && !!(await o.$('[data-testid="view-fly"]')), '0. the Play panel (a big Play button) + the Fly view are there')
  const box = async () => (await (await o.$('[data-testid="terrain-canvas"]'))!.boundingBox())!
  let bb = await box()
  const px = (x: number, z: number) => ({ x: bb.x + ((x + 45) / 90) * bb.width, y: bb.y + ((z + 45) / 90) * bb.height })
  const drag = async (pts: [number, number][]) => {
    const a = px(...pts[0]); await o.mouse.move(a.x, a.y); await o.mouse.down()
    for (const p of pts.slice(1)) { const q = px(...p); await o.mouse.move(q.x, q.y, { steps: 2 }) }
    await o.mouse.up(); await sleep(300)
  }
  // 1. sculpt a hill with the Raise brush (hold the mouse at (25, 0): the loop's start)
  const hBare = await T('heightAt', 25, 0) as number
  await o.click('[data-testid="brush-raise"]'); await sleep(200)
  for (let k = 0; k < 3; k++) { await o.keyboard.press(']'); await sleep(80) }   // M260 s3: the dash brush starts at 5 m now; the hill this check runs over is the old 16 m one (5 + 3 x 4 = 17)
  { const a = px(25, 0); await o.mouse.move(a.x, a.y); await o.mouse.down(); await sleep(1500); await o.mouse.up(); await sleep(400) }
  const hill = await T('heightAt', 25, 0) as number, far = await T('heightAt', -30, -30) as number
  ok(hBare === 0 && hill > 1.5 && far === 0, `1. the Raise brush sculpts a hill on the tent floor (${hBare} -> ${hill.toFixed(2)} m at its top; far corner ${far})`)
  await o.screenshot({ path: `${out}/a-hill-sculpted.png` })
  // 2. the spray can: a loop (oval 25 x 18 m) over the hill, sections + start + finish
  await o.click('[data-testid="brush-spray"]'); await sleep(200)
  ok(!!(await o.$('[data-testid="spray-panel"]')), "2. the Spray can's panel opens (Spray / Erase / Section / Start / Finish, width, undo)")
  await o.click('[data-testid="dash-tool-spray"]')
  await drag(Array.from({ length: 49 }, (_, i) => [25 * Math.cos(i / 48 * 2 * Math.PI), 18 * Math.sin(i / 48 * 2 * Math.PI)] as [number, number]))
  const line = await T('dash.line') as [number, number][]
  const L = line.length
  ok(L > 100, `2. the spray drag painted a course line (${L} points, 1 m apart)`)
  const clickAt = async (i: number) => { bb = await box(); const q = px(line[i][0], line[i][1]); await o.mouse.click(q.x, q.y); await sleep(250) }
  for (const [k, f] of [['swim', 0.25], ['climb', 0.5], ['blocks', 0.72]] as const) { await o.select('[data-testid="dash-kind"]', k); await clickAt(Math.round(L * f)) }
  await o.click('[data-testid="dash-tool-start"]'); await clickAt(3)
  await o.click('[data-testid="dash-tool-finish"]'); await clickAt(L - 4)
  const c1 = await T('dash.course') as any
  const secs = await T('dash.sections') as { kind: string; len: number }[]
  ok(c1.marks.length === 3 && c1.marks.map((m: any) => m.kind).join() === 'swim,climb,blocks', `2. three section markers placed (${c1.marks.map((m: any) => m.kind).join()})`)
  ok(!!c1.start && !!c1.finish && !!(await o.$('[data-testid="dash-start"]')) && !!(await o.$('[data-testid="dash-finish"]')), '2. start + finish placed and drawn over the map')
  ok(secs.map(s => s.kind).join() === 'run,swim,climb,blocks', `2. the course runs ${secs.map(s => `${s.kind} ${Math.round(s.len)} m`).join(', ')}`)
  const ck0 = await T('dash.checks') as any
  ok(ck0.tight.length === 0, `2. the loop has no tight turn (${ck0.tight.length}); cam spots ${ck0.cam.length}`)
  ok(hill === await T('heightAt', 25, 0), '2. spraying never touched the sculpt')
  await o.screenshot({ path: `${out}/b-course-sprayed.png` })
  // 2c. M260 s3 (Alex 11-29: "i cant work out the water terrain tool"): the Water brush, as a newcomer would: pick it, see the plain
  //   hint + a blue preview ring with the level tag, drag once in the loop's middle; the 2D map turns blue there, Undo takes it back,
  //   paint again; Fly and the Play panel draw the pool (wet cells), the publish carries water.dash (the race draws it: m247-race-check).
  await o.click('[data-testid="brush-water"]'); await sleep(250)
  for (let k = 0; k < 3; k++) { await o.keyboard.press('['); await sleep(80) }   // back to the dash map's 5 m brush
  { const a = px(0, 0); await o.mouse.move(a.x, a.y); await o.mouse.move(a.x + 2, a.y + 2); await sleep(300) }
  const wHint = await o.$eval('[data-testid="water-hint"]', e => e.textContent ?? '').catch(() => '')
  const wPrev = !!(await o.$('[data-testid="water-preview"]')), wTag = await o.$eval('[data-testid="water-level-tag"]', e => e.textContent ?? '').catch(() => '')
  ok(/pool/i.test(wHint) && /race/i.test(wHint) && wPrev && /deep/.test(wTag), `2c. M260 s3: the Water brush says what it does, previews where it goes, tags the level ('${wTag}'; hint '${wHint.slice(0, 60)}...')`)
  const blueAt = (x: number, z: number) => o.evaluate((i: number, j: number) => { const c = document.querySelector('[data-testid="terrain-canvas"]') as HTMLCanvasElement; const d = c.getContext('2d')!.getImageData(i, j, 1, 1).data; return d[2] > d[0] + 40 }, Math.round(x + 45), Math.round(z + 45)) as Promise<boolean>
  const dry0 = !(await blueAt(0, 0))
  await drag([[-5, -1], [0, 0], [5, 1]]); await sleep(400)
  const wet1 = await blueAt(0, 0), cells1 = Object.keys((await T('layer') as any)?.water?.dash ?? {}).length
  await o.keyboard.down('Control'); await o.keyboard.press('KeyZ'); await o.keyboard.up('Control'); await sleep(400)
  const undone = !(await blueAt(0, 0))
  await drag([[-5, -1], [0, 0], [5, 1]]); await sleep(400)
  const wet2 = await blueAt(0, 0)
  ok(dry0 && wet1 && undone && wet2, `2c. one drag paints a pool you can see on the 2D map (before dry ${dry0}, after blue ${wet1}; ctrl+z dry again ${undone}; painted again ${wet2})`)
  ok(hill === await T('heightAt', 25, 0) && (await T('dash.line') as any[]).length === L, '2c. the water never touched the sculpt or the course')
  await o.screenshot({ path: `${out}/b3-water-painted.png` })
  await o.click('[data-testid="view-fly"]'); await sleep(3500)
  const flyWet = await o.evaluate(() => (window as W).__builderFly?.dashWater?.() ?? 0) as number
  ok(flyWet > 20, `2c. Fly draws the pool (${flyWet} wet cells)`)
  await o.screenshot({ path: `${out}/b4-water-fly.png` })
  await o.click('[data-testid="view-2d"]'); await sleep(600)
  const playWet = await o.evaluate(() => (window as W).__dashPlay?.water ?? 0) as number
  ok(playWet > 20, `2c. the Play panel's test run draws the pool (${playWet} wet cells)`)
  await o.click('[data-testid="brush-spray"]'); await sleep(200)
  // 2b. M260 s2: place scenery in Fly (Place mode, the Glade's own): a Large rock ON the path, a tree + a rock beside it
  const onPath = line[18], beside = (i: number, m: number) => { const a = line[i - 1], b = line[i + 1], dx = b[0] - a[0], dz = b[1] - a[1], l = Math.hypot(dx, dz) || 1; return [line[i][0] - dz / l * m, line[i][1] + dx / l * m] as [number, number] }
  const PIECES: [string, [number, number]][] = [['filler:rock-large', onPath], ['tree:grove', beside(30, 6)], ['filler:rock-medium', beside(10, -5)]]
  await o.click('[data-testid="view-fly"]'); await sleep(3500)
  await o.keyboard.press('KeyP'); await sleep(700)
  for (const [k, at] of PIECES) {
    await o.keyboard.press('KeyE'); await sleep(600); await o.click(`[data-testid="place-item-${k}"]`); await sleep(400); await o.keyboard.press('KeyE'); await sleep(600)
    await o.evaluate((x: number, z: number) => (window as W).__terrain.place.put(x, z), at[0], at[1]); await sleep(500)
  }
  const placed = await T('props') as any[]
  ok(PIECES.every(([k]) => placed.some(p => p.k === k)), `2b. M260 s2: Place mode puts 3 pieces on the Dash floor (${placed.map(p => `${p.k}@${p.x},${p.z}`).join(' ')})`)
  await o.screenshot({ path: `${out}/b2-scenery-placed-fly.png` })
  await o.keyboard.press('KeyP'); await sleep(400)
  await o.click('[data-testid="view-2d"]'); await sleep(600)
  // 3. the big Play button: she runs it at race speed, on the hill, the race's dash cam above the ground
  await o.click('[data-testid="dash-play"]')
  await o.evaluate(() => { const w = window as W; w.__m260 = []; w.__m260i = setInterval(() => { const p = w.__dashPlay?.pose(); if (p) w.__m260.push([p.x, p.z, p.d]) }, 50) })
  const ps: any[] = []
  for (let k = 0; k < 5; k++) { await sleep(1000); ps.push(await o.evaluate(() => (window as W).__dashPlay?.pose())) }
  const T0 = await o.evaluate(() => (window as W).__dashPlay?.T) as number
  ok(ps.every((p, i) => p && (i === 0 ? p.d > 0 : p.d > ps[i - 1].d + 1)), `3. Play: the test Vulnyx advances every second (${ps.map(p => p?.d?.toFixed(1)).join(' -> ')} m; the run takes ${T0?.toFixed(1)} s)`)
  const ys = ps.map(p => p.y as number), maxY = Math.max(...ys)
  ok(maxY > 1, `3. she runs ON the sculpted hill (her height ${ys.map(y => y.toFixed(2)).join(', ')} m; the hill top ${hill.toFixed(2)} m)`)
  const camOk = await o.evaluate(() => { const P = (window as W).__dashPlay, p = P.pose(); return { cy: p.cam[1], g: P.groundAt(p.cam[0], p.cam[2]), y: p.y } }) as any
  ok(camOk.cy > camOk.g + 2 && camOk.cy > camOk.y + 2, `3. the race's dash cam rides above her and the ground (cam y ${camOk.cy.toFixed(2)}, ground under it ${camOk.g.toFixed(2)}, her ${camOk.y.toFixed(2)})`)
  const cv = await o.$eval('[data-testid="dash-preview"] canvas', (c: any) => ({ w: c.width, h: c.height })).catch(() => null)
  ok(!!cv && cv.w > 200 && cv.h > 100, `3. the dash-cam canvas renders (${cv?.w}x${cv?.h})`)
  const model = await o.evaluate(() => (window as W).__spiritModel?.species?.fox ?? (window as W).__spiritModel?.mounted ?? 0)
  ok(Number(model) > 0, `3. her real model is mounted (${model})`)
  await o.screenshot({ path: `${out}/c-play-from-race-cam.png` })
  { // M260 s2: Play draws the placed scenery and she goes ROUND the solid rock on the path
    for (let k = 0; k < 6 && ((await o.evaluate(() => (window as W).__dashPlay?.pose()?.d)) as number) < 30; k++) await sleep(1000)
    const r = await o.evaluate(() => { const w = window as W; clearInterval(w.__m260i); const P = w.__dashPlay; return { sc: P.scenery, drawn: w.__scenery?.(), samples: w.__m260 as number[][] } }) as any
    const inside = r.samples.filter((s: number[]) => r.sc.boxes.some((b: number[]) => s[0] > b[0] && s[0] < b[1] && s[1] > b[2] && s[1] < b[3]))
    const rk = r.sc.boxes.find((b: number[]) => onPath[0] > b[0] - 1 && onPath[0] < b[1] + 1 && onPath[1] > b[2] - 1 && onPath[1] < b[3] + 1)
    const past = r.samples.filter((s: number[]) => Math.hypot(s[0] - onPath[0], s[1] - onPath[1]) < 3)
    ok(r.sc.drawn >= 3 && r.sc.boxes.length >= 3 && (r.drawn?.drawn ?? 0) >= 3, `3b. M260 s2: Play draws the placed scenery (${r.sc.drawn} pieces, ${r.sc.boxes.length} blocking boxes; scenery-view drew ${r.drawn?.drawn} instances in ${r.drawn?.meshes} meshes)`)
    ok(!!rk && past.length > 3 && inside.length === 0, `3b. M260 s2: she runs ROUND the rock on the path (${past.length} samples within 3 m of it, ${inside.length} of ${r.samples.length} inside any blocking box)`)
  }
  await (await o.$('[data-testid="dash-preview"]'))!.screenshot({ path: `${out}/c-play-panel-closeup.png` })
  await o.evaluate(() => (window as W).__dashPlay?.stop()); await sleep(300)
  // 3b. the Fly view shows the sculpt with the course draped on it
  await o.click('[data-testid="view-fly"]'); await sleep(3500)
  await o.screenshot({ path: `${out}/d-fly-view.png` })
  await o.click('[data-testid="view-2d"]'); await sleep(600)
  // 4. ctrl+s + reload keeps sculpt + course
  await o.click('[data-testid="brush-raise"]'); await o.keyboard.down('Control'); await o.keyboard.press('KeyS'); await o.keyboard.up('Control'); await sleep(1200)
  ok(posts.includes('dash:draft') && !!S.draft.tiles?.dash && JSON.stringify(S.draft.course?.marks) === JSON.stringify(c1.marks), `4. Save sends ONE layer with the sculpt (${Object.keys(S.draft.tiles?.dash ?? {}).length} vertices) AND the course (${posts.join(', ')})`)
  await open()
  const c2 = await T('dash.course') as any, hill2 = await T('heightAt', 25, 0) as number
  ok(c2.strokes.length === c1.strokes.length && JSON.stringify(c2.marks) === JSON.stringify(c1.marks) && Math.abs(hill2 - hill) < 1e-6, `4. reload keeps both (${c2.strokes.length} stroke, ${c2.marks.length} markers; hill ${hill2.toFixed(2)} m)`)
  // 5. a hairpin is flagged; the can's Undo takes it back
  await o.click('[data-testid="brush-spray"]'); await sleep(200); await o.click('[data-testid="dash-tool-spray"]'); bb = await box()
  await drag([[30, -6], [30, -2], [30, 2], [30, 6], [30, 10], [30.8, 11], [31.6, 10], [31.6, 6], [31.6, 2], [31.6, -2], [31.6, -6]])
  await o.click('[data-testid="dash-tool-finish"]'); { const l2 = await T('dash.line') as [number, number][]; bb = await box(); const q = px(...l2[l2.length - 2]); await o.mouse.click(q.x, q.y); await sleep(400) }
  const ck1 = await T('dash.checks') as any
  const ring = await o.$$eval('[data-testid="dash-map"] [data-spot="tight"]', e => e.length), listed = await o.$$eval('[data-check="tight"]', e => e.map(x => x.textContent))
  const hp = ck1.tight.find((s: any) => Math.abs(s.x - 30.8) < 4 && s.z > 6)
  ok(!!hp && ring > 0 && listed.length > 0, `5. the hairpin is flagged (radius ${hp?.r} m at ${hp?.x?.toFixed(1)},${hp?.z?.toFixed(1)}; ${ring} ring, '${listed[0]}')`)
  await o.screenshot({ path: `${out}/e-hairpin-flagged.png` })
  await o.click('[data-testid="dash-undo"]'); await sleep(300); await o.click('[data-testid="dash-undo"]'); await sleep(400)
  ok((await T('dash.checks') as any).tight.length === 0, '5. Undo (x2) takes the finish move + the hairpin stroke back (no tight turn)')
  // 6. Publish (scratch store only): terrain + course together
  const pubOk = await T('publish', 'm260 check')
  await sleep(800)
  ok(!!pubOk && posts.includes('dash:publish') && S.index.live === 2 && !!S.live.tiles?.dash && JSON.stringify(S.live.course?.marks) === JSON.stringify(c1.marks), `6. Publish lands terrain + course on the SCRATCH store (live v${S.index.live}, ${Object.keys(S.live.tiles?.dash ?? {}).length} sculpted vertices + the course)`)
  ok(PIECES.every(([k]) => (S.live.props ?? []).some((p: any) => p.k === k)), `6. M260 s2: the publish carries the placed scenery (${(S.live.props ?? []).length} pieces)`)
  ok(Object.keys(S.live.water?.dash ?? {}).length > 20, `6. M260 s3: the publish carries the pool (${Object.keys(S.live.water?.dash ?? {}).length} water cells)`)
  writeFileSync(`${out}/scratch-dash-edits.json`, JSON.stringify({ v: 1, course: S.live.course, ground: S.live.tiles.dash, props: S.live.props, water: S.live.water?.dash }))
  console.log(`  wrote ${out}/scratch-dash-edits.json (what GET /shimmer/open/dash-edits would serve): m247-race-check --served it`)
  const real1 = await store(); const h1 = hashes(real1.j)
  ok(JSON.stringify(h0) === JSON.stringify(h1), `7. the REAL store is untouched (${JSON.stringify(h1)}; ${posts.length} POSTs answered by the scratch store)`)
} catch (e) { ok(false, `crashed: ${String(e).slice(0, 300)}`) }
ok(errs.length === 0, `8. 0 page errors${errs.length ? ': ' + errs.slice(0, 3).join(' | ') : ''}`)
await br.close()
console.log(fails ? `FAIL ${fails}` : 'ALL PASS')
process.exit(fails ? 1 : 0)
