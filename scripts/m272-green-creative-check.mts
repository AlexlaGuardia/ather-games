// ── BETA M272 s1b: CREATIVE ON THE HOME GREEN (World Builder map 'green': Scenery only, Pearlwood is the Green's own) ──
//   owner (on the box, 1280x900): Creative on the Green (map=green, Fly, P, E): the kit lists Pearlwood and NOT Mirebough; a Pearlwood
//     on the gate is REFUSED; a Pearlwood + a rock are put down clear of the gate, Save, RELOAD: the draft brings both back. The Glade's
//     kit still lists Mirebough not Pearlwood; the Wilds' kit no decor tree.
//     READ ONLY: every save-builder POST is answered in the page and the reload is served that mock draft (ather.games is Alex's live
//     save); the real green / glade / wilds stores are hashed before and after.
//   keeper (fresh, 390x844): home, with the owner's two pieces as the PUBLISHED Green (green-edits answered in the page = the scratch
//     layer): both are drawn (window.__scenery), and walking at the Pearlwood's trunk stops at it.
//   OWNER_KEY=... npx tsx scripts/m272-green-creative-check.mts [--url https://ather.games] [--out docs/looks/m272-green-2026-11-29]
import puppeteer from 'puppeteer-core'
import { createHash } from 'crypto'
import { mkdirSync } from 'fs'
import { dismissStartCard } from './lib/start-card.mts'
import { installGameClock, gameStopwatch } from './lib/game-time.mts'
import { DECOR_TREES } from '../src/app/shimmer/open/ather/scenery'
import { GATE, onGreen } from '../src/app/shimmer/open/ather/plot'
const flag = (n: string, d: string) => { const i = process.argv.indexOf(n); return i > 0 ? process.argv[i + 1] : d }
const url = flag('--url', 'https://ather.games'), out = flag('--out', 'docs/looks/m272-green-2026-11-29')
mkdirSync(out, { recursive: true })
const KEY = process.env.OWNER_KEY ?? ''
const sleep = (ms: number) => new Promise(r => setTimeout(r, ms))
let fails = 0
const ok = (c: unknown, m: string) => { console.log(`${c ? '✓' : '✗'} ${m}`); if (!c) fails++ }
const hash = (v: unknown) => createHash('sha256').update(JSON.stringify(v)).digest('hex').slice(0, 16)
type W = any
const errs: string[] = []
const br = await puppeteer.launch({ protocolTimeout: 300000, executablePath: process.env.CHROME ?? '/usr/bin/chromium-browser', args: ['--no-sandbox', '--disable-dev-shm-usage', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] })
const until = async (f: () => Promise<unknown>, ms = 60000) => { for (let t = 0; t < ms; t += 1000) { if (await f().catch(() => false)) return true; await sleep(1000) } return false }
// in the gate's frame (plot.ts onGreen: side, face): the tree 9 m out of the ring's face, behind the landing spot; the rock off to one side
const TREE = onGreen(0, 9), ROCK = onGreen(-6, 13)
let placed: any[] = []

if (!KEY) { console.log('  (no OWNER_KEY: owner leg skipped)'); ok(false, 'owner leg needs OWNER_KEY') }
else try {
  const o = await (await br.createBrowserContext()).newPage(); o.on('pageerror', e => errs.push('editor: ' + String(e).slice(0, 200)))
  await o.setViewport({ width: 1280, height: 900 }); await o.evaluateOnNewDocument('window.__name = (f) => f')
  let mockDraft: any = null, mockMap = '', realBody: Record<string, any> = {}; const posts: string[] = []
  await o.setRequestInterception(true)
  o.on('request', r => {
    const u = r.url()
    if (!u.includes('/shimmer/save-builder')) { r.continue(); return }
    if (r.method() === 'POST') { const b = JSON.parse(r.postData() ?? '{}'); posts.push(`${b.map}:${b.action}`); if (b.action === 'draft') { mockDraft = b.layer; mockMap = b.map }
      const rb = realBody[b.map]; r.respond({ status: 200, contentType: 'application/json', body: JSON.stringify({ ok: true, map: b.map, draft: b.layer, draftAt: Date.now(), live: rb?.live ?? b.layer, index: rb?.index ?? { map: b.map, live: 0, versions: [] }, state: 'unpublished changes' }) }); return }
    if (mockDraft && u.includes(`map=${mockMap}`) && realBody[mockMap] && !r.headers()['x-m272-real']) { r.respond({ status: 200, contentType: 'application/json', body: JSON.stringify({ ...realBody[mockMap], draft: mockDraft, draftAt: Date.now() }) }); return }
    r.continue()
  })
  await o.goto(`${url}/owner?key=${encodeURIComponent(KEY)}`, { waitUntil: 'domcontentloaded', timeout: 120000 })
  const store = (map: string) => o.evaluate(async (m: string) => (await fetch(`/shimmer/save-builder?map=${m}`, { cache: 'no-store', headers: { 'x-m272-real': '1' } })).json(), map) as Promise<any>
  for (const m of ['green', 'glade', 'wilds']) realBody[m] = await store(m)
  ok(realBody.green && realBody.green.map === 'green' && realBody.green.draft, `owner: the store answers map=green (${JSON.stringify(realBody.green?.state ?? realBody.green?.error ?? null)})`)
  const before = JSON.parse(JSON.stringify(realBody))
  const frame = async () => (await (await o.$('[data-testid="fly-frame"]'))!.boundingBox())!
  const lock = async () => { const fr = await frame(); for (let i = 0; i < 4 && !(await o.evaluate(() => (window as W).__builderFly.locked())); i++) { await o.mouse.click(fr.x + fr.width / 2, fr.y + fr.height / 2 - 60); await sleep(1500) } }
  const openFly = async (map: string, at: { x: number; z: number }) => {
    await o.goto(`${url}/shimmer/dev?mode=terrain&map=${map}`, { waitUntil: 'load', timeout: 240000 })
    await o.waitForFunction(`window.__terrain?.ready === true && window.__terrain?.map === "${map}"`, { timeout: 240000, polling: 500 })
    await o.click('[data-testid="view-fly"]')
    await o.waitForFunction('typeof window.__builderFly?.drawnAt === "function" && window.__builderFly.scene().tiles > 0', { timeout: 180000, polling: 500 })
    await o.evaluate((a: { x: number; z: number }) => { const T = (window as W).__terrain, c = T.origin(), h = T.heightAt(a.x - c.x, a.z - c.z); (window as W).__builderFly.setCam({ x: a.x, z: a.z + 16, y: (Number.isFinite(h) ? h : 5) + 7, yaw: 0, pitch: -0.3, top: false }) }, at); await sleep(3000)
    await o.keyboard.press('KeyP'); await sleep(1200); await lock()
  }
  const kit = async () => { await o.keyboard.press('KeyE'); await sleep(800); await o.waitForSelector('[data-testid^="place-item-"]', { timeout: 15000 })
    return o.$$eval('[data-testid^="place-item-"]', a => a.map(e => (e as HTMLElement).dataset.testid!.slice(11))) }
  const pickKind = async (k: string) => { await o.click(`[data-testid="place-item-${k}"]`); await sleep(400); await o.keyboard.press('KeyE'); await sleep(1600); await lock() }
  const props = () => o.evaluate(() => (window as W).__terrain.props()) as Promise<any[]>
  const put = async (x: number, z: number) => { const n0 = (await props()).length; await o.evaluate((a: number, b: number) => (window as W).__terrain.place.put(a, b), x, z); await sleep(1000); const a = await props(); return a.length > n0 ? a[a.length - 1] : null }

  await openFly('green', { x: GATE.x, z: GATE.z + 6 })
  ok(await o.$('[data-testid="map-green"]') && await o.$('[data-testid="green-map-note"]'), 'owner: Creative has the Home Green map (map button + its note)')
  const items = await kit()
  ok(items.includes('decor:pearlwood'), `owner: the Green's Scenery kit lists Pearlwood (${items.length} kinds)`)
  ok(!items.includes('decor:mirebough'), "owner: the Green's kit does NOT offer Mirebough (the Glade's own)")
  ok(!items.some(k => k.startsWith('node:') || k.startsWith('room:')), 'owner: no nodes or rooms on the Green')
  const rock = items.find(k => /^filler:rock/.test(k)) ?? items.find(k => /rock|stone|boulder/i.test(k))
  await o.screenshot({ path: `${out}/a-green-kit.png` as `${string}.png` })
  await pickKind('decor:pearlwood')
  const onGate = await put(GATE.x, GATE.z)
  const hud = await o.evaluate(() => document.body.innerText.match(/Pearlwood: too close to [a-zA-Z ]+/)?.[0] ?? '')
  ok(!onGate, `owner: a Pearlwood on the gate is refused (${hud || 'no line'})`)
  const t = await put(TREE.x, TREE.z)
  ok(t && t.k === 'decor:pearlwood', `owner: a Pearlwood put down on the Green, 9 m out from the gate (${t ? t.id : 'refused: ' + await o.evaluate(() => document.body.innerText.match(/Pearlwood: [^\n]+/)?.[0] ?? '')})`)
  let r: any = null
  if (rock) { await kit(); await pickKind(rock); r = await put(ROCK.x, ROCK.z) }
  ok(r && r.k === rock, `owner: a rock (${rock}) put down beside it`)
  await sleep(2500); await o.screenshot({ path: `${out}/b-green-placed.png` as `${string}.png` })
  await o.evaluate(() => (window as W).__terrain.save()); await sleep(3000)
  ok(posts.includes('green:draft') && mockDraft, `owner: Save sends the Green's draft (${posts.join(',')}) (answered in the page)`)
  await openFly('green', { x: GATE.x, z: GATE.z + 6 }); await sleep(2000)
  const back = await props()
  ok(!!t && !!r && back.some(p => p.id === t.id && p.k === 'decor:pearlwood') && back.some(p => p.id === r.id && p.k === rock), `owner: after a RELOAD both are back (${back.length} pieces)`)
  placed = back.filter(p => (t && p.id === t.id) || (r && p.id === r.id))
  await o.keyboard.press('KeyP').catch(() => {}); await sleep(600)
  await o.screenshot({ path: `${out}/c-green-reloaded.png` as `${string}.png` })
  mockDraft = null
  await openFly('glade', { x: -100, z: 130 }); const gItems = await kit()
  ok(gItems.includes('decor:mirebough') && !gItems.includes('decor:pearlwood'), `owner: the Glade kit unchanged: Mirebough, no Pearlwood (${gItems.length} kinds)`)
  await openFly('wilds', { x: -100, z: 130 }); const wItems = await kit()
  ok(wItems.length > 40 && !wItems.some(k => k.startsWith('decor:')), `owner: the Wilds kit unchanged: no decor tree (${wItems.length} kinds)`)
  const after: Record<string, any> = {}; for (const m of ['green', 'glade', 'wilds']) after[m] = await store(m)
  ok(['green', 'glade', 'wilds'].every(m => hash(after[m].draft) === hash(before[m].draft) && hash(after[m].live) === hash(before[m].live)), 'owner: the real green / glade / wilds stores are untouched')
  await o.close()
} catch (e) { ok(false, `owner crashed: ${String(e).slice(0, 300)}`) }

// ── the keeper: the owner's pieces as the published Green (scratch layer), drawn at home; the trunk blocks ──
try {
  if (!placed.length) placed = [{ id: 'pm272a', k: 'decor:pearlwood', x: TREE.x, z: TREE.z, q: 0, s: 1 }, { id: 'pm272b', k: 'filler:rock-medium', x: ROCK.x, z: ROCK.z, q: 0, s: 1 }]
  const layer = { v: 1, props: placed }
  const g = await (await br.createBrowserContext()).newPage(); g.on('pageerror', e => errs.push('game: ' + String(e).slice(0, 200)))
  await g.setViewport({ width: 1280, height: 800 }); await g.evaluateOnNewDocument('window.__name = (f) => f')
  const clk = await installGameClock(g)
  // M71 s1 (ffb35d448): no garden before Greg's fold, so a fresh keeper wakes at the Glade; the home Green needs a folded save (as m124 seeds it)
  await g.evaluateOnNewDocument(() => { localStorage.setItem('ather:shimmer:birthRune', 'star'); if (!sessionStorage.getItem('m272tut')) { sessionStorage.setItem('m272tut', '1'); localStorage.setItem('open.tutorial.v1', JSON.stringify({ v: 1, live: false, greg: { welcome: true, moglins: true, spirits: true, wilds: true }, heard: ['otto', 'tess', 'bonn', 'fennel'], gifts: ['grimoire', 'spike', 'pruner', 'seeds', 'bait', 'rinquest'], b2: 'accepted', baitDay: null, m70: 'none', m70node: null, m70side: 'none', folded: true })) } })
  await g.setRequestInterception(true)
  let served = 0
  g.on('request', q => { if (q.url().includes('/shimmer/open/green-edits')) { served++; q.respond({ status: 200, contentType: 'application/json', body: JSON.stringify(layer) }) } else q.continue() })
  await g.goto(`${url}/shimmer/open/ather?spine=0&hour=13`, { waitUntil: 'load', timeout: 240000 }); await g.waitForFunction(() => typeof (window as W).__ather?.travel === 'function', { timeout: 240000 })
  await until(() => g.evaluate(() => (window as W).__ather?.zone?.() === 'plot'), 120000); await sleep(4000)
  await dismissStartCard(g, 30000).catch(e => console.log('  ' + String(e)))
  await until(() => g.evaluate(() => { const f = (window as W).__scenery?.(); return f && f.items.length >= 2 }), 60000)
  const sc = await g.evaluate(() => { const f = (window as W).__scenery?.(); return f ? { items: f.items.map((i: any) => ({ id: i.id, k: i.k, y: +i.y.toFixed(2) })), meshes: f.meshes, drawn: f.drawn } : null })
  console.log('  keeper scenery', JSON.stringify(sc), 'green-edits served', served)
  const ids = placed.map(p => p.id)
  ok(sc && ids.every(id => sc.items.some((i: any) => i.id === id && Number.isFinite(i.y))) && sc.drawn > 0, `keeper (390): home draws both published Green pieces (${sc?.items.map((i: any) => i.k + '@y' + i.y).join(', ')})`)
  // stand 4 m beyond the tree (face 13), facing the gate, and walk at it until the keeper stops; then the SAME walk 4 m to the side
  // (nothing solid on that line) as the control: it must get past face 9, the walk at the tree must not (swiftshader frames are slow,
  // so the walk is held in 1 s steps until it stalls or crosses, up to 30 s)
  const faceOf = (p: { x: number; z: number }) => Math.hypot(p.x - GATE.x, p.z - GATE.z) * Math.sign((p.x - GATE.x) * (TREE.x - GATE.x) + (p.z - GATE.z) * (TREE.z - GATE.z))
  // M446 (12-07): each sample also reads the walker's verbs. A keeper that meets the trunk at the wall-catch speed (locomotion
  // WALL_CATCH_SPEED, 0.8 x RUN_SPEED: the sprint ramp gets there on this 4 m run-up) and holds forward CLIMBS it (Alex's catch: forward
  // = climb), mantles onto its top (feet = the trunk box's top, 1.6 m) and walks off the far side over it. That is the trunk being solid,
  // not walked through, so 'the trunk blocks' is judged on the WALKING samples only (feet below the top, no climb / mantle / hang under
  // way), and a climb must actually stand on the top. Sampling is paced in GAME time (scripts/lib/game-time.mts), not wall time.
  // ★ M446 (Alex RULED 12-07): NO climb on a tree trunk. Trunk boxes carry terrain-world `noClimb` now, so the climb is no longer allowed:
  // the trunk blocks on EVERY sample (minAll), no climb verb fires near it, and the keeper is never on top of it.
  const pos = () => g.evaluate(() => { const s = (window as W).__ather.state(); return { x: s.px as number, z: s.pz as number, y: s.py as number,
    verb: !!(s.climbing || s.catchClimb || s.hanging || s.vaulting || s.mantleT > 0 || s.wallCatchT > 0) } })
  // measure to the tree the owner actually put down (the builder snaps to 0.5 m), else the fallback at TREE
  const TR = placed.find(p => p.k === 'decor:pearlwood') ?? TREE
  const top = (sc?.items.find((i: any) => i.k === 'decor:pearlwood')?.y ?? 2) + DECOR_TREES.pearlwood.box.h
  // hold W, sampling every 150 ms: the closest the keeper's middle came to the trunk's middle WHILE WALKING, how far it was pushed off
  // its line, and whether it went over the top
  const walkFrom = async (side: number) => {
    const st = onGreen(side, 13), tgt = onGreen(side, 0), yaw = Math.atan2(-(tgt.x - st.x), -(tgt.z - st.z))
    const ux = (tgt.x - st.x) / 13, uz = (tgt.z - st.z) / 13
    await g.evaluate((x: number, z: number, y: number) => (window as W).__ather.tp(x, z, y), st.x, st.z, yaw); await sleep(2500)
    let minD = Infinity, minAll = Infinity, maxOff = 0, topY = -Infinity, verbNear = false, last = await pos()
    const sw = gameStopwatch(clk); await sw.start()
    await g.keyboard.down('KeyW')
    for (;;) {
      await sleep(150); const p = await pos(); last = p
      const d = Math.hypot(p.x - TR.x, p.z - TR.z); minAll = Math.min(minAll, d)
      if (p.y < top - 1e-3 && !p.verb) minD = Math.min(minD, d)
      if (d < 0.4) topY = Math.max(topY, p.y)
      if (d < 1.5 && p.verb) verbNear = true
      const rx = p.x - st.x, rz = p.z - st.z; maxOff = Math.max(maxOff, Math.abs(rx * uz - rz * ux))
      if (Math.abs(faceOf(p)) < 6) break
      const e = await sw.read(); if (e.gameS >= 20 || e.realS >= 300) break   // 13 m at a walk is ~3 game s; 20 = it stalled
    }
    await g.keyboard.up('KeyW'); await sleep(300)
    return { face: faceOf(last), minD, minAll, maxOff, climbed: minAll < 0.4, topY, verbNear }
  }
  const ctl = await walkFrom(-4)
  console.log(`  control (side -4, nothing solid): face ${ctl.face.toFixed(2)}, pushed ${ctl.maxOff.toFixed(2)} m off its line`)
  ok(ctl.face < 9 && ctl.maxOff < 0.15, `keeper (390): control walk on an open line goes straight past face 9 (off line ${ctl.maxOff.toFixed(2)} m)`)
  const hit = await walkFrom(0)
  console.log(`  at the tree (side 0): face ${hit.face.toFixed(2)}, closest ${hit.minD.toFixed(2)} m to the trunk's middle walking (${hit.minAll.toFixed(2)} m at all), pushed ${hit.maxOff.toFixed(2)} m off its line${hit.climbed ? `, over its middle (feet up to ${hit.topY.toFixed(2)} there, trunk top ${top.toFixed(2)})` : ''}`)
  ok(hit.minAll > 0.4 && hit.maxOff > 0.3, `keeper (390): the Pearlwood's trunk blocks: the keeper never comes within ${hit.minAll.toFixed(2)} m of its middle (box half 0.28) and is pushed ${hit.maxOff.toFixed(2)} m round it`)
  ok(!hit.climbed && !hit.verbNear, `keeper (390): never on top of the trunk, no catch / climb / mantle at it (M446 ruling: ${hit.climbed ? `feet ${hit.topY.toFixed(2)} over its middle, top ${top.toFixed(2)}` : hit.verbNear ? 'a climb verb fired at it' : 'never there, no climb verb'})`)
  await g.screenshot({ path: `${out}/e-keeper-at-trunk-390.png` as `${string}.png` })
  await g.close()
} catch (e) { ok(false, `keeper crashed: ${String(e).slice(0, 300)}`) }
ok(errs.length === 0, `0 page errors ${errs.slice(0, 3).join(' | ')}`)
await br.close(); console.log(fails ? `FAIL (${fails})` : 'PASS'); process.exit(fails ? 1 : 0)
