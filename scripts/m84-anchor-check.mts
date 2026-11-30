// -- M84 s4: ANCHOR MODE + ROOF OVER WALLS in the World Builder's zone build, live on the Nyx continent (world lane, 11-30) --
// Alex 11-30: "anchors + roofs". Owner, 1280x900, GLADE DRAFT (the editor leg; the Glade is put back exactly, never published):
//   make a zone (real drag), Build: Anchor is on (A toggles it). Set a wide wall, then a 2nd one with a real click 0.2 m off its end:
//   it lands FLUSH (6, 4), where the grid alone would leave a 0.25 m gap (6.25). A 2nd flush pair 4 m north. A toggles Anchor off
//   and the ghost reads the grid again. "Roof over walls": two gable sections on the walls.
// That zone (its build, as the editor made it) is then PUBLISHED on the Nyx layer (save-builder: draft = live + the zone, publish,
//   the same route the editor's Publish uses). A FRESH keeper (no owner key, 1280x800): the game stands the 4 walls + 2 roof
//   sections; on foot the walk at a wall STOPS at it; the walk in at the open end passes UNDER the roof; at the wheel the courser
//   STOPS at the wall. ALWAYS: roll back to the start live version (live JSON identical), both drafts back exactly. 0 page errors.
// M84 11-30: no Nyx tree stands on the published zone's ground + 3 m (window.__nyxTrees), the under-roof walk starts OUTSIDE the
//   open end again, and after the rollback a fresh keeper finds the trees back there.
// Before M84 s4 there is no Anchor button and the 2nd wall lands at 6.25 (no roof button either): FAIL.
// ★ Publish + rollback write version files under world/builder/nyx/ (tracked): commit them after a run.
//   OWNER_KEY=... npx tsx scripts/m84-anchor-check.mts [--url https://ather.games] [--out dir] [--skip-game]
import puppeteer, { type Page } from 'puppeteer-core'
import { readFileSync, existsSync, mkdirSync } from 'node:fs'
import { GLADE_SIZE } from '../src/app/shimmer/world/glade-builder'
const flag = (n: string, d: string) => { const i = process.argv.indexOf(n); return i > 0 ? process.argv[i + 1] : d }
const url = flag('--url', 'https://ather.games'), out = flag('--out', '/tmp/m84-anchor-check'), skipGame = process.argv.includes('--skip-game')
mkdirSync(out, { recursive: true })
const KEY = process.env.OWNER_KEY || (existsSync('.env') ? /OWNER_KEY=(.+)/.exec(readFileSync('.env', 'utf8'))?.[1]?.trim() : undefined)
if (!KEY) { console.log('no OWNER_KEY (env or .env)'); process.exit(2) }
let fails = 0
const ok = (c: boolean, m: string) => { console.log(`${c ? '✓' : '✗'} ${m}`); if (!c) fails++ }
const sleep = (ms: number) => new Promise(r => setTimeout(r, ms))
const br = await puppeteer.launch({ protocolTimeout: 300000, executablePath: process.env.CHROME ?? '/usr/bin/chromium-browser', args: ['--no-sandbox', '--disable-dev-shm-usage', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] })
const errs: string[] = []
const owner = await br.createBrowserContext()
const op = await owner.newPage()
await op.evaluateOnNewDocument('window.__name = (f) => f')
await op.goto(`${url}/owner?key=${encodeURIComponent(KEY)}`, { waitUntil: 'domcontentloaded', timeout: 120000 })
await op.goto(`${url}/shimmer/open/glade-edits`, { waitUntil: 'domcontentloaded', timeout: 120000 })
type Snap = { draft: Record<string, unknown>; live: Record<string, unknown>; index: { live: number | null; versions: { v: number }[] } }
const bget = (map: string) => op.evaluate(async (m: string) => { for (let i = 0; i < 6; i++) { const r = await fetch(`/shimmer/save-builder?map=${m}`, { cache: 'no-store' }); if (r.ok) return r.json(); await new Promise(z => setTimeout(z, 1500)) } return null }, map) as Promise<Snap | null>
const bpost = (map: string, body: Record<string, unknown>) => op.evaluate(async (m: string, b: Record<string, unknown>) => { const r = await fetch('/shimmer/save-builder', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ map: m, ...b }) }); return r.ok ? r.json() : { status: r.status, text: await r.text() } }, map, body) as Promise<(Snap & { status?: number }) | null>
const pubText = async (map: string) => { const r = await fetch(`${url}/shimmer/open/${map}-edits`, { cache: 'no-store' }); if (!r.ok) throw new Error(`${map}-edits ${r.status}`); return JSON.stringify(await r.json()) }
type ZP = { id: string; item: string; x: number; z: number; q: number }
type ZB = { id: string; x0: number; z0: number; x1: number; z1: number; build?: ZP[] }

// ── leg 1: the editor (Glade draft) ──
const gStart = await bget('glade')
ok(!!gStart, 'owner: the Glade builder draft answers')
if (!gStart) { await br.close(); process.exit(1) }
const gDraft0 = JSON.stringify(gStart.draft), gLive0 = JSON.stringify({ live: gStart.live, v: gStart.index.live, n: gStart.index.versions.length })
let built: ZP[] | null = null
const W = 24, PAD = 1
try {
  const p = await owner.newPage(); await p.setViewport({ width: 1280, height: 900 })
  p.on('pageerror', e => errs.push('editor: ' + String(e).slice(0, 200)))
  p.on('dialog', d => d.accept())
  await p.evaluateOnNewDocument('window.__name = (f) => f')
  const r = await p.goto(`${url}/shimmer/dev?view=2d&mode=creative&map=glade`, { waitUntil: 'load', timeout: 240000 })
  ok(r?.status() === 200, `?mode=creative answers ${r?.status()}`)
  await p.waitForFunction('window.__terrain?.ready === true && window.__terrain?.map === "glade"', { timeout: 240000, polling: 500 })
  const zb = () => p.evaluate('window.__terrain.zones()') as Promise<ZB[]>
  const toPx = async (q: { x: number; z: number }) => {
    const rc = await p.$eval('[data-testid="terrain-canvas"]', el => { const b = el.getBoundingClientRect(); return { l: b.left, t: b.top, w: b.width, h: b.height } })
    return { x: rc.l + (q.x + GLADE_SIZE / 2) / GLADE_SIZE * rc.w, y: rc.t + (q.z + GLADE_SIZE / 2) / GLADE_SIZE * rc.h }
  }
  const planPx = async (lx: number, lz: number) => {
    const b = await p.$eval('[data-testid="zb-plan"]', el => { const r = el.getBoundingClientRect(); return { l: r.left, t: r.top, w: r.width, h: r.height } })
    return { x: b.l + (lx + PAD) / (W + 2 * PAD) * b.w, y: b.t + (lz + PAD) / (W + 2 * PAD) * b.h }
  }
  const hover = async (lx: number, lz: number) => { const q = await planPx(lx, lz); await p.mouse.move(q.x - 3, q.y - 3); await p.mouse.move(q.x, q.y); await sleep(120) }
  const clickPlan = async (lx: number, lz: number) => { await hover(lx, lz); const q = await planPx(lx, lz); await p.mouse.click(q.x, q.y); await sleep(250) }
  const ghost = () => p.$eval('[data-testid="zb-ghost"]', e => ({ x: Number(e.getAttribute('data-x')), z: Number(e.getAttribute('data-z')), a: e.getAttribute('data-anchor') ?? '' })).catch(() => null)
  const parts = async () => (await zb())[0]?.build ?? []
  ok((await zb()).length === 0, 'the Glade draft has no zone yet')
  await p.keyboard.press('9')
  const pa = await toPx({ x: 100, z: -114 }), pb = await toPx({ x: 124, z: -90 })
  await p.mouse.move(pa.x, pa.y); await p.mouse.down()
  for (let i = 1; i <= 8; i++) { await p.mouse.move(pa.x + (pb.x - pa.x) * i / 8, pa.y + (pb.y - pa.y) * i / 8); await sleep(40) }
  await p.mouse.up(); await sleep(400)
  const z1 = (await zb())[0]
  ok(!!z1 && z1.x1 - z1.x0 === W && z1.z1 - z1.z0 === W, `a real drag made a ${W} m zone (${z1 ? `${z1.x1 - z1.x0} x ${z1.z1 - z1.z0}` : 'none'})`)
  await p.click('[data-testid="zone-kind-other"]'); await sleep(150)
  await p.click('[data-testid="zone-build-open"]'); await sleep(300)
  const anc = await p.$eval('[data-testid="zb-anchor"]', e => e.getAttribute('data-on')).catch(() => null)
  ok(anc === '1', `the zone build has an Anchor toggle, on (${anc})`)
  if (await p.$eval('[data-testid="zb-snap"]', e => e.textContent).catch(() => '') !== 'Snap 0.25 m') {   // the check's grid: a quarter metre
    for (let i = 0; i < 4 && await p.$eval('[data-testid="zb-snap"]', e => e.textContent) !== 'Snap 0.25 m'; i++) { await p.click('[data-testid="zb-snap"]'); await sleep(100) }
  }
  await p.click('[data-testid="zb-part-goldwood_panel_wide"]'); await clickPlan(4, 4)
  const a = (await parts())[0]
  ok(!!a && a.x === 4 && a.z === 4, `wall 1 set at (4, 4) (${a?.x}, ${a?.z})`)
  await hover(6.2, 4.1)
  const g1 = await ghost()
  ok(!!g1 && g1.x === 6 && g1.z === 4 && g1.a === a?.id, `the 2nd wall's ghost 0.2 m off wall 1's end lands FLUSH at (6, 4), anchored on wall 1 (${g1?.x}, ${g1?.z}, ${g1?.a || 'no anchor'})`)
  await p.keyboard.press('a'); await sleep(150)
  await hover(6.2, 4.12)
  const g0 = await ghost(), off = await p.$eval('[data-testid="zb-anchor"]', e => e.getAttribute('data-on')).catch(() => null)
  ok(off === '0' && !!g0 && g0.x === 6.25 && g0.z === 4 && !g0.a, `A turns Anchor off: the ghost reads the grid again, a 0.25 m gap (${g0?.x}, ${g0?.z})`)
  await p.keyboard.press('a'); await sleep(150)
  await clickPlan(6.2, 4.1)
  const b2 = (await parts())[1]
  ok(!!b2 && b2.x === 6 && b2.z === 4 && b2.q === 0, `wall 2 SET flush end to end (${b2?.x}, ${b2?.z})`)
  await clickPlan(4, 8); await clickPlan(6.2, 8.1)
  const ps = await parts()
  ok(JSON.stringify(ps.map(q => [q.x, q.z])) === '[[4,4],[6,4],[4,8],[6,8]]', `a 2nd flush pair 4 m north (${JSON.stringify(ps.map(q => [q.x, q.z]))})`)
  await p.keyboard.press('Escape'); await sleep(150)
  await p.click('[data-testid="zb-roof"]'); await sleep(300)
  const ps2 = await parts(), roofs = ps2.filter(q => q.item.startsWith('roof_'))
  ok(roofs.length === 2 && roofs.every(q => q.item === 'roof_gable_tile' && q.z === 6 && q.q === 0) && roofs.map(q => q.x).sort().join() === '4,6',
    `Roof over walls: two clay-tile gable sections resting on the walls (${roofs.map(q => `${q.item}@${q.x},${q.z}q${q.q}`).join(' ')})`)
  await p.screenshot({ path: `${out}/editor-plan.png` })
  built = ps2
  await p.click('[data-testid="zb-done"]'); await sleep(200)
  await p.close()
} catch (e) { ok(false, `editor threw: ${String(e).slice(0, 300)}`) }
finally {
  await bpost('glade', { action: 'draft', layer: gStart.draft })
  const end = await bget('glade')
  ok(!!end && JSON.stringify(end.draft) === gDraft0, 'the Glade draft is back exactly as it was')
  ok(!!end && JSON.stringify({ live: end.live, v: end.index.live, n: end.index.versions.length }) === gLive0, 'the live Glade layer + versions never moved')
}

// ── leg 2: publish on Nyx, a fresh keeper walks + drives at it ──
async function freshKeeper(path: string) {
  const ctx = await br.createBrowserContext(), kp = await ctx.newPage(); await kp.setViewport({ width: 1280, height: 800 })
  kp.on('pageerror', e => errs.push(`${path}: ` + String(e).slice(0, 200)))
  await kp.evaluateOnNewDocument('window.__name = (f) => f')
  await kp.evaluateOnNewDocument(() => localStorage.setItem('ather:shimmer:birthRune', 'star'))
  await kp.goto(`${url}${path}`, { waitUntil: 'load', timeout: 240000 })
  return { ctx, kp }
}
// the live scene's Nyx trees round the 12 m zone at s: on its ground + ZONE_CLEAR_M (3 m), and in the ring 3..25 m past it
async function treesAt(kp: Page, s: { x: number; z: number }) {
  for (let i = 0; i < 40; i++) {
    const r = await kp.evaluate((x: number, z: number) => (window as any).__nyxTrees?.(x, z, 31) ?? null, s.x + 6, s.z + 6) as { trees: { x: number; z: number }[]; full: boolean } | null
    if (r?.full) {
      const inZ = (t: { x: number; z: number }, m: number) => t.x >= s.x - m && t.x <= s.x + 12 + m && t.z >= s.z - m && t.z <= s.z + 12 + m
      return { full: true, trees: r.trees.filter(t => inZ(t, 3)), ring: r.trees.filter(t => !inZ(t, 3)).length }
    }
    await sleep(500)
  }
  return { full: false, trees: [] as { x: number; z: number }[], ring: 0 }
}
if (built && !skipGame) {
  const start = await bget('nyx')
  ok(!!start, 'owner: the nyx builder draft answers')
  if (start) {
    const startDraft = JSON.stringify(start.draft), liveText0 = await pubText('nyx'), liveV0 = start.index.live
    let published = false, treesSpot: { x: number; z: number } | null = null
    try {
      const probe = await freshKeeper('/shimmer/open/continent?hour=13')
      await probe.kp.waitForFunction(() => !!(window as any).__drive?.ground, { timeout: 240000 }); await sleep(1500)
      const meta = JSON.parse(readFileSync('public/open/continent.json', 'utf8')) as { places: { id: string; x: number; z: number }[] }
      const p0 = meta.places[0]
      const s = await probe.kp.evaluate((px: number, pz: number) => {
        const G = (window as any).__drive.ground
        for (let r = 250; r <= 900; r += 25) for (let a = 0; a < 24; a++) {
          const x = Math.round(px + r * Math.cos(a * Math.PI / 12)), z = Math.round(pz + r * Math.sin(a * Math.PI / 12))
          const hs: number[] = []; for (let dx = -4; dx <= 12; dx += 4) for (let dz = -4; dz <= 24; dz += 4) hs.push(G(x + dx, z + dz))
          if (hs.every(h => Number.isFinite(h) && h > 1.5) && Math.max(...hs) - Math.min(...hs) < 1.2) return { x, z }
        }
        return null
      }, p0.x, p0.z) as { x: number; z: number } | null
      await probe.ctx.close()
      ok(!!s, `nyx: flat dry land found near ${p0.id} (${s?.x}, ${s?.z})`)
      if (!s) throw new Error('no flat land')
      treesSpot = s
      const Z = { id: 'zc-m84anchor', x0: s.x, z0: s.z, x1: s.x + 12, z1: s.z + 12, h: 0, prev: {}, tag: null, build: built }
      const liveL = JSON.parse(liveText0) as { zones?: unknown[] }
      const d = await bpost('nyx', { action: 'draft', layer: { ...liveL, zones: [...(liveL.zones ?? []), Z] } })
      ok(!!d && !d.status, `owner: the nyx draft = live + the editor's zone (4 walls + roof) (${d?.status ?? 'ok'})`)
      const pub = await bpost('nyx', { action: 'publish', note: 'check: m84-anchor-check' }); published = !!pub && !pub.status
      ok(published, `nyx: PUBLISH ok (${pub?.status ?? 'ok'})`)

      const { ctx, kp } = await freshKeeper('/shimmer/open/continent?hour=13')
      const Dv = (fn: string, ...a: unknown[]) => kp.evaluate((f: string, x: unknown[]) => (window as any).__drive?.[f]?.(...x), fn, a)
      await kp.waitForFunction(() => !!(window as any).__drive?.ground, { timeout: 240000 }); await sleep(3000)
      let parts: { key: string; item: string; x: number; z: number; y: number }[] | null = null
      for (let i = 0; i < 30; i++) { parts = await kp.evaluate(() => ((window as any).__zoneParts?.() ?? null)?.filter((q: { key: string }) => q.key.startsWith('zc-')) ?? null); if (parts?.length) break; await sleep(1000) }
      const walls = (parts ?? []).filter(q => q.item === 'goldwood_panel_wide'), rf = (parts ?? []).filter(q => q.item === 'roof_gable_tile')
      ok(walls.length === 4 && rf.length === 2 && rf.every(q => Number.isFinite(q.y) && Math.abs(q.y - walls[0].y) < 0.6),
        `nyx: the game stands the 4 walls + the 2 roof sections (${(parts ?? []).map(q => `${q.item}@${q.x - s.x},${q.z - s.z} y${q.y.toFixed(1)}`).join(' ')})`)
      // the courser first (a fresh keeper starts at the wheel): 14 m south of the north wall, nose at it, throttle held
      const WZ = s.z + 8   // the north pair's line (walls x 3..7 local)
      await Dv('tp', s.x + 5, WZ + 14, 0, 0); await sleep(1500)
      // M84 11-30: no Nyx tree stands on the zone's ground + its 3 m margin (the live scene's scattered trees: window.__nyxTrees)
      const tIn = await treesAt(kp, s)
      ok(tIn.full && tIn.trees.length === 0, `nyx: no tree on the zone's ground + 3 m (${tIn.full ? tIn.trees.length : 'blocks not scattered'} in it${tIn.trees.length ? ': ' + tIn.trees.slice(0, 4).map(t => `${(t.x - s.x).toFixed(1)},${(t.z - s.z).toFixed(1)}`).join(' ') : ''}; ${tIn.ring} in the ring 3-25 m past it)`)
      let f = await Dv('foot') as { mode: string }
      if (f.mode === 'foot') { await Dv('seat'); await sleep(1500); await Dv('tp', s.x + 5, WZ + 14, 0, 0); await sleep(1500); f = await Dv('foot') as { mode: string } }
      ok(f.mode !== 'foot', `the keeper is at the wheel (mode ${f.mode})`)
      type St = { x: number; z: number; vx: number; vz: number }
      await Dv('input', { throttle: 1, steer: 0, handbrake: false }); await Dv('tp', s.x + 5, WZ + 14, 0, 10)
      const s0 = await Dv('state') as St
      let minZ = s0.z, crossed = false, last = s0
      for (let t = 0; t < 200 && !crossed && minZ > WZ - 6; t++) { await sleep(200); last = await Dv('state') as St; minZ = Math.min(minZ, last.z); if (last.z < WZ - 0.5 && Math.abs(last.x - (s.x + 5)) < 2.5) crossed = true; if (t > 40 && Math.hypot(last.vx, last.vz) < 0.3) break }
      await Dv('input', null)
      await kp.screenshot({ path: `${out}/nyx-courser-wall.png` })
      ok(s0.z - minZ >= 8, `the courser drove at the wall (z ${(s0.z - s.z).toFixed(1)} -> min ${(minZ - s.z).toFixed(1)} local)`)
      ok(!crossed && minZ > WZ - 0.5, `the courser STOPS at the zone wall (line z 8 local; min ${(minZ - s.z).toFixed(2)})`)
      // on foot: E steps out; pos = feet
      await kp.keyboard.press('KeyE'); await sleep(1500)
      const pos = async () => { const f = await Dv('foot') as { px: number; pz: number }; return { x: f.px, z: f.pz } }
      const at = async (x: number, z: number, yaw: number) => { await kp.keyboard.press('ShiftLeft'); await sleep(300); await Dv('footTp', x, z, yaw, -0.1); await sleep(2500) }
      const walk = async (axis: 'x' | 'z', dir: 1 | -1, stopPast: number) => {
        const v0 = (await pos())[axis]
        await kp.keyboard.down('KeyW')
        for (let t = 0, last = v0, still = 0; t < 120; t++) {
          await sleep(500); const v = (await pos())[axis]
          if ((v - stopPast) * dir > 0) break
          still = Math.abs(v - last) < 0.02 ? still + 1 : 0; last = v
          if (still >= 8 && Math.abs(v - v0) >= 1) break
        }
        await kp.keyboard.up('KeyW'); await sleep(500)
        return { v0, v1: (await pos())[axis] }
      }
      // the SOUTH pair (line z 4; the courser is parked north of the north pair), from 3 m south, facing +z (yaw pi)
      await at(s.x + 5, s.z + 1, Math.PI)
      ok((await Dv('foot') as { mode: string }).mode === 'foot', 'a fresh keeper (1280x800, no owner key) is on foot on the continent')
      const w1 = await walk('z', 1, s.z + 5.5)
      await kp.screenshot({ path: `${out}/nyx-walk-wall.png` })
      ok(w1.v1 - w1.v0 >= 1 && w1.v1 < s.z + 4, `on foot: the walk moved (${(w1.v0 - s.z).toFixed(2)} -> ${(w1.v1 - s.z).toFixed(2)} local) and STOPPED at the wall (line z 4)`)
      // UNDER the roof: between the walls (local z 6), from OUTSIDE the open west end (x 1), facing +x (yaw -pi/2), in and the
      // shed's length. (11-30 s4 had to start inside at x 3.5: a walk from outside stalled at x 1.93 beside a Nyx tree. M84 11-30:
      // a published zone clears the scenery off its ground + 3 m, so the walk starts outside again.)
      await at(s.x + 1, s.z + 6, -Math.PI / 2)
      const w2 = await walk('x', 1, s.x + 6.5)
      const fz = (await pos()).z
      await kp.screenshot({ path: `${out}/nyx-under-roof.png` })
      const py = (await Dv('foot') as { py?: number }).py
      ok(Number.isFinite(py) && Math.abs((py as number) - walls[0].y) < 1.5, `on foot: the keeper is on the ground in the shed, not up on the roof (feet y ${py?.toFixed(2)}, walls stand at ${walls[0].y.toFixed(2)})`)
      ok(w2.v0 - s.x < 2 && w2.v1 - s.x >= 6, `on foot: from OUTSIDE the open end the walk goes in under the roof and runs the shed's length (x ${(w2.v0 - s.x).toFixed(2)} -> ${(w2.v1 - s.x).toFixed(2)} local, z ${(fz - s.z).toFixed(2)}; roof over 3..7)`)
      await ctx.close()
    } catch (e) { ok(false, `nyx threw: ${String(e).slice(0, 300)}`) }
    finally {
      try {
        if (published) { const target = liveV0 ?? 1; const r = await bpost('nyx', { action: 'rollback', v: target }); ok(!!r && !r.status, `cleanup: rolled the check's publish back to v${target}`) }
        await bpost('nyx', { action: 'draft', layer: start.draft })
        const end = await bget('nyx')
        ok(!!end && JSON.stringify(end.draft) === startDraft, 'nyx: the draft is back exactly as it was')
        ok(await pubText('nyx') === liveText0, 'nyx: the live layer is back exactly (JSON identical)')
        if (published && treesSpot) {   // rolled back: a fresh keeper finds the trees back on the zone's ground
          const { ctx, kp } = await freshKeeper('/shimmer/open/continent?hour=13')
          await kp.waitForFunction(() => !!(window as any).__drive?.ground, { timeout: 240000 }); await sleep(2000)
          await kp.evaluate((x: number, z: number) => (window as any).__drive.tp(x, z, 0, 0), treesSpot.x + 5, treesSpot.z + 22); await sleep(1500)
          const back = await treesAt(kp, treesSpot)
          ok(back.full && back.trees.length > 0 && (await kp.evaluate(() => ((window as any).__zoneParts?.() ?? []).filter((q: { key: string }) => q.key.startsWith('zc-')).length)) === 0, `rolled back: no zone part stands and the trees are back on its ground + 3 m (${back.trees.length})`)
          await ctx.close()
        }
      } catch (e) { ok(false, `RESTORE FAILED: ${String(e)} - roll back from the editor's history by hand`) }
    }
  }
}
ok(errs.length === 0, `0 page errors${errs.length ? ': ' + errs.slice(0, 4).join(' | ') : ''}`)
await br.close()
console.log(`shots: ${out}`)
console.log(fails ? `\n${fails} FAILED` : '\nPASS')
process.exit(fails ? 1 : 0)
