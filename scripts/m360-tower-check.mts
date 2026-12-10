// ── THE GRAYBOX TOWER (BETA M360 s1, world / Jin, 12-01) ──────────────────────────────────────────────────────────────────
// PROD. One throwaway keeper, no account, nothing of Alex's (saves are stubbed like m156).
// PASS = t1 ?tower=1 in the Wilds: __tower is up, every part drawn as one instanced mesh, the tower stands within 150 m of Greg's
//   waymark; t2 the keeper walks it on the REAL walker (W held, the yaw steered at the route's waypoints): door -> six storeys of
//   ramp stairs -> the roof, and stands on the roof's surface; t3 the same page with no flag: no tower; t4 no page errors.
// ★ M360 s3 (Alex 12-02 stair notes): t2 also asserts the climb CROSSES every floor (the stairs are offset: metres walked on each
//   floor's surface >= 60% of the footprint width, and no two consecutive flights within half the width of each other); t5 the
//   flicker shot UNDER a flight (floor 0, looking up at floor 1's stair: two frames 1 s apart + an 8-step 2 cm creep, pixel flip
//   <= 0.004, the ground-check method); t6 a shot fired on floor 2 flies across the floor and stops on a floor-2 part (it used to
//   stop at once: the roof plane read as the ground). `--only stair` = t1 + t5 + t6 (no climb), for a before/after reading.
// SETUP (stated): the keeper's health is set high (Hollows may wander by); the steering only turns the view, the body is the
//   game's own (keys + tickLocomotion + the page's world). Shots: docs/looks/m360-2026-12-01/.
// ★ M360 s5: t8 the ROOFTOP BOSS graybox (two throwaway keepers in one throwaway party, bubbles = the shipped default): A on the
//   roof first holds it and raises the wave; B on the roof draws it; the wave cleared (A's hook: each through the net-hit kill path)
//   -> ONE boss rises on the roof, run by A, B draws the SAME one; it takes damage (A's hook, the one hurt path) and B's drawn bar
//   moves; it falls: gone on both, no drop, roof DONE (no respawn, no second wave, 12 s on); both off the roof = the zone resets,
//   A back up raises a fresh wave; fps with the boss up vs down, same view (swiftshader: relative only). `--only boss` = t1 + t8.
// ★ M360 s6: t9 the graybox CITY round the tower (see the block). `--only city` = t1 + t9.
// ★ M360 s13: t10 the city's three towers (see the block). `--only towers` = t1 + t10; `--hash0 <h>` = the first tower's plan before.
//   npx tsx scripts/m360-tower-check.mts [--url https://ather.games] [--only stair|boss|city|towers] [--hash0 <hash>]
import puppeteer, { type Page } from 'puppeteer-core'
import { mkdirSync } from 'node:fs'
const flag = (n: string, d: string) => { const i = process.argv.indexOf(n); return i > 0 ? process.argv[i + 1] : d }
const url = flag('--url', 'https://ather.games'), out = flag('--out', 'docs/looks/m360-2026-12-01'), only = flag('--only', '')
import sharp from 'sharp'
mkdirSync(out, { recursive: true })
const sleep = (ms: number) => new Promise(r => setTimeout(r, ms))
let fails = 0
const ok = (c: unknown, m: string) => { console.log(`${c ? '✓' : '✗'} ${m}`); if (!c) fails++ }
const errs: string[] = []
const br = await puppeteer.launch({ protocolTimeout: 300000, executablePath: process.env.CHROME ?? '/usr/bin/chromium-browser', args: ['--no-sandbox', '--disable-dev-shm-usage', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--disable-background-timer-throttling', '--disable-backgrounding-occluded-windows', '--disable-renderer-backgrounding'] })
const poll = async (fn: () => Promise<unknown>, ms: number) => { const t = Date.now(); while (Date.now() - t < ms) { if (await fn().catch(() => false)) return (Date.now() - t) / 1000 + 0.01; await sleep(300) } return 0 }
const ev = (p: Page, obj: string, f: string) => p.evaluate((o: string, k: string) => (window as any)[o]?.[k]?.(), obj, f) as Promise<any>
const base = { 'open.tutorial.v1': { v: 1, live: false, greg: { welcome: true, moglins: true, spirits: true, wilds: true }, heard: ['otto', 'tess', 'bonn', 'fennel'], gifts: ['grimoire', 'spike', 'pruner', 'seeds', 'bait', 'rinquest'], owned: true } }
async function open(tag: string, party?: { code: string; id: string }): Promise<Page> {
  const p = await (await br.createBrowserContext()).newPage()
  await p.setViewport({ width: 1280, height: 800, deviceScaleFactor: party ? 0.4 : 0.5 })
  p.on('pageerror', e => errs.push(`${tag}: ${String(e).slice(0, 180)}`))
  await p.evaluateOnNewDocument('window.__name = (f) => f')
  await p.evaluateOnNewDocument((s: string) => {
    if (location.protocol !== 'https:') return
    { const f = window.fetch.bind(window); window.fetch = (u, i) => ((i?.method ?? 'GET').toUpperCase() !== 'GET' && /save|garden|owner/.test(String(u))) ? Promise.resolve(new Response('{}', { status: 200 })) : f(u, i) }
    if (sessionStorage.getItem('m360')) return; sessionStorage.setItem('m360', '1')
    localStorage.setItem('ather:shimmer:birthRune', 'star')
    for (const [k, v] of Object.entries(JSON.parse(s))) localStorage.setItem(k, typeof v === 'string' ? v : JSON.stringify(v))
  }, JSON.stringify(party ? { ...base, 'ather:mp:party': party.code, 'ather:mp:id': party.id } : base))
  return p
}
const load = async (p: Page, q: string) => {
  await p.goto(`${url}/shimmer/open/ather?spine=0&hour=13${q}`, { waitUntil: 'load', timeout: 240000 })
  await p.waitForFunction(() => !!(window as any).__ather?.zone && !!(window as any).__ather?.wmNodes, { timeout: 240000, polling: 1000 })
  await sleep(2500)
}
const wilds = async (p: Page) => { for (let i = 0; i < 30 && (await ev(p, '__ather', 'zone')) !== 'wilds'; i++) {
  await p.evaluate(() => (window as any).__ather.travel({ kind: 'waymark', w: { id: 'greg', tile: 'first-wilds', x: -300, y: 0, z: 300, biome: 2, made: 0 } }))
  await p.waitForFunction(() => (window as any).__ather.zone() === 'wilds', { timeout: 15000, polling: 1000 }).catch(() => {}) } }
const hideCard = (p: Page) => p.evaluate(() => { const hits = [...document.querySelectorAll('div')].filter(d => (d.textContent ?? '').includes('Click to play')); for (const d of hits.filter(d => !hits.some(o => o !== d && d.contains(o)))) (d as HTMLElement).style.visibility = 'hidden' }).catch(() => {})
const tough = (p: Page) => p.evaluate(() => { const k = (window as any).__ather.combat?.()?.keeper; if (k) { k.maxHp = 1e6; k.hp = 1e6 } })
/** frame time: rAF intervals over `ms`, median and p90, plus draw calls */
const frames = (p: Page, ms: number) => p.evaluate((ms: number) => new Promise<{ med: number; p90: number; calls: number }>(res => {
  const t: number[] = []; let last = performance.now(); const t0 = last
  const f = () => { const n = performance.now(); t.push(n - last); last = n; if (n - t0 < ms) requestAnimationFrame(f); else { t.sort((a, b) => a - b); res({ med: Math.round(t[t.length >> 1]), p90: Math.round(t[Math.floor(t.length * 0.9)]), calls: (window as any).__ather?.calls?.() ?? -1 }) } }
  requestAnimationFrame(f)
}), ms)

const p = await open('T')
await load(p, '&tower=1'); await wilds(p); await sleep(3000)
const T = await poll(() => p.evaluate(() => !!(window as any).__tower), 60000) ? await p.evaluate(() => { const t = (window as any).__tower; return { ...t, drawn: t.drawn() } }) : null
ok(T, 't1. ?tower=1 in the Wilds: the tower is up')
if (!T) { console.log('errors:', errs); await br.close(); process.exit(1) }

// ── t8 (M360 s5): the ROOFTOP BOSS graybox, two keepers in one party ──
async function bossCheck(T: { route: { x: number; y: number; z: number }[]; roofY: number }) {
  const CODE = 'RB' + Math.random().toString(36).slice(2, 7).toUpperCase().replace(/[^A-Z2-9]/g, 'X')
  const rid = (q: string) => q + Math.random().toString(36).slice(2, 8), IDA = rid('p_aa'), IDB = rid('p_bb')
  const a = await open('A', { code: CODE, id: IDA }), b = await open('B', { code: CODE, id: IDB })
  await load(a, '&tower=1'); await wilds(a); await load(b, '&tower=1'); await wilds(b)
  ok(await poll(async () => (await ev(a, '__mp', 'peers'))?.some((q: any) => q.id === IDB) && (await ev(b, '__mp', 'peers'))?.some((q: any) => q.id === IDA), 90000), 't8. A and B together in the Wilds')
  ok(await poll(() => a.evaluate(() => !!(window as any).__tower && !!(window as any).__zones), 60000) && await poll(() => b.evaluate(() => !!(window as any).__tower && !!(window as any).__zones), 60000), 't8. both pages stand the tower, bubbles on')
  for (const q of [a, b]) { const cdp = await q.createCDPSession(); await cdp.send('Emulation.setFocusEmulationEnabled', { enabled: true }).catch(() => {}); await cdp.send('Page.setWebLifecycleState', { state: 'active' }).catch(() => {}) }
  type RB = { by: string | null; bar: number; hp: number; state: string; x: number; y: number; z: number }
  type RZ = { id: string; owner: string | null; mine: number; hollows: { id: number; by: string | null }[]; phase: string | null; boss: RB | null; fell: boolean }
  const roof = async (q: Page) => ((await ev(q, '__zones', 'roofs')) as RZ[] | undefined)?.[0]
  const sum = async (q: Page) => { const r = await roof(q); return r ? `${r.phase} owner ${r.owner?.slice(0, 7)} mine ${r.mine} n ${r.hollows.length} boss ${r.boss ? `${r.boss.by?.slice(0, 7) ?? 'me'} b${r.boss.bar} hp${r.boss.hp} ${r.boss.state}` : '-'}` : 'no roof' }
  const top = T.route[T.route.length - 1], door = T.route[0]
  const up = (q: Page, dx: number) => q.evaluate((x: number, z: number, y: number) => (window as any).__ather.tp(x, z, 0, y), top.x + dx, top.z, T.roofY + 0.3)
  const down = (q: Page) => q.evaluate((x: number, z: number, y: number) => (window as any).__ather.tp(x, z, 0, y), door.x, door.z, door.y + 0.5)
  await tough(a); await tough(b)
  await up(a, 0); await tough(a)
  ok(await poll(async () => { const r = await roof(a); return r?.owner === IDA && r.mine === 8 && r.phase === 'wave' && !r.boss }, 45000), `t8. A on the roof first: holds it, raises the wave, no boss yet (A ${await sum(a)})`)
  await up(b, 3); await tough(b)
  ok(await poll(async () => { const r = await roof(b); return r?.owner === IDA && r.mine === 0 && r.hollows.length === 8 && !r.boss }, 40000), `t8. B on the roof draws A's wave, no boss (B ${await sum(b)})`)
  await sleep(10000)
  { const r = await roof(a); ok(!r?.boss && r?.mine === 8, `t8. no boss while the wave stands, 10 s on (A ${await sum(a)})`) }
  const cleared = await a.evaluate(() => (window as any).__zones.roofClear())
  const tw = await poll(async () => { const ra = await roof(a), rb = await roof(b); return ra?.boss && ra.boss.by === null && rb?.boss && rb.boss.by === IDA }, 30000)
  ok(cleared === 8 && tw > 0, `t8. the wave cleared (${cleared} killed): ONE boss rises, A runs it, B draws it, in ${tw.toFixed(1)} s (A ${await sum(a)} / B ${await sum(b)})`)
  { const ra = await roof(a), rb = await roof(b), all = await a.evaluate(() => (window as any).__zones.fight().all.filter((h: any) => String(h.node).startsWith('roofboss:')).length)
    ok(all === 1 && !!ra?.boss && !!rb?.boss && Math.hypot(ra.boss.x - rb.boss.x, ra.boss.z - rb.boss.z) < 3 && Math.abs(ra.boss.y - T.roofY) < 1, `t8. the same boss on both pages, on the roof (A ${ra?.boss?.x},${ra?.boss?.y},${ra?.boss?.z} / B ${rb?.boss?.x},${rb?.boss?.y},${rb?.boss?.z}; roof y ${T.roofY.toFixed(1)}; ${all} on A's page)`) }
  ok(await poll(async () => { const r = await roof(a); return r?.boss && !['rise', 'submerge', 'home'].includes(r.boss.state) }, 20000), `t8. it has risen (A ${await sum(a)})`)
  await a.evaluate(() => (window as any).__ather.look((window as any).__ather.yaw() + Math.PI, -0.2)); await sleep(1500)
  await hideCard(a); await a.screenshot({ path: `${out}/f-boss-A.png` }); await hideCard(b); await b.screenshot({ path: `${out}/g-boss-B.png` })
  const fUp = await frames(a, 5000)
  const h0 = (await roof(a))?.boss, hb0 = (await roof(b))?.boss
  if (!h0 || !hb0) { ok(false, 't8. no boss to fight: stop here'); await a.close(); await b.close(); return }
  const hit = await a.evaluate(() => (window as any).__zones.roofHurt(120))
  ok(!!hit && (hit.hp < h0.hp || hit.bar > h0.bar), `t8. it takes damage: hp ${h0.hp} -> ${hit?.hp} (bar ${h0.bar} -> ${hit?.bar})`)
  ok(await poll(async () => { const r = await roof(b); return r?.boss && (r.boss.hp < hb0.hp || r.boss.bar > hb0.bar) }, 10000), `t8. B's drawn bar moves with it (B ${hb0.hp} -> ${(await roof(b))?.boss?.hp})`)
  ok(await poll(async () => { const r = await roof(a); return r?.boss && !['rise', 'submerge', 'home'].includes(r.boss.state) }, 20000), 't8. open to rounds again')
  const drops0 = await a.evaluate(() => (window as any).__ather.combat().drops.length)
  ok(await a.evaluate(() => (window as any).__zones.roofFell()), 't8. it falls (its last bar, the one hurt path)')
  const tf = await poll(async () => { const ra = await roof(a), rb = await roof(b); return !ra?.boss && !rb?.boss && ra?.phase === 'done' && rb?.phase === 'done' }, 20000)
  ok(tf > 0, `t8. gone on both pages, the roof DONE on both, in ${tf.toFixed(1)} s (A ${await sum(a)} / B ${await sum(b)})`)
  ok((await a.evaluate(() => (window as any).__ather.combat().drops.length)) <= drops0, `t8. it drops nothing (drops ${drops0} -> ${await a.evaluate(() => (window as any).__ather.combat().drops.length)})`)
  await sleep(1500); const fDown = await frames(a, 5000)
  const fps = (m: number) => (m > 0 ? 1000 / m : 0)
  console.log(`   roof frame time, same view (swiftshader): boss up ${fUp.med} ms med / ${fUp.p90} p90, ${fUp.calls} calls; down ${fDown.med} / ${fDown.p90}, ${fDown.calls} calls`)
  ok(fUp.med > 0 && Math.abs(fps(fUp.med) - fps(fDown.med)) <= 2, `t8. fps with the boss within 2 of without (${fps(fUp.med).toFixed(1)} vs ${fps(fDown.med).toFixed(1)})`)
  await sleep(12000)
  { const ra = await roof(a), rb = await roof(b); ok(!ra?.boss && !rb?.boss && ra?.phase === 'done' && ra?.mine === 0 && ra.hollows.length === 0, `t8. 12 s on: no respawn, no second wave (A ${await sum(a)} / B ${await sum(b)})`) }
  await down(a); await down(b); await tough(a); await tough(b)
  ok(await poll(async () => { const ra = await roof(a); return ra?.owner === null && ra.phase === 'wave' && !ra.fell }, 30000), `t8. both off the roof: nobody holds it, the zone resets (A ${await sum(a)})`)
  await up(a, 0); await tough(a)
  ok(await poll(async () => { const r = await roof(a); return r?.owner === IDA && r.mine === 8 && !r.boss }, 45000), `t8. A back up: a fresh wave (A ${await sum(a)})`)
  await a.close(); await b.close()
}
if (only === 'boss') { await p.close(); await bossCheck(T); ok(!errs.length, `t4. no page errors ${errs.length ? JSON.stringify(errs.slice(0, 4)) : ''}`); await br.close(); console.log(fails ? `${fails} FAIL` : 'ALL PASS'); process.exit(fails ? 1 : 0) }
const arrival = await p.evaluate(() => { const s = (window as any).__ather.state(); return { x: s.px, z: s.pz } })
const cx = T.x0 + T.w / 2, cz = T.z0 + T.d / 2, dGreg = Math.round(Math.hypot(cx - arrival.x, cz - arrival.z))
console.log(`   seed ${T.seed} ${T.w}x${T.d} m, storey ${T.floorH} m, layouts ${T.layouts.join('/')}, ${T.parts} parts, roof y ${T.roofY.toFixed(1)}`)
ok(T.drawn === T.parts && T.parts > 100, `t1. every part drawn, one instanced mesh (${T.drawn}/${T.parts})`)
ok(dGreg < 150, `t1. it stands ${dGreg} m from Greg's waymark arrival`)
const fGround = await frames(p, 4000)
// ── t10 (M360 s13): the city's TOWERS (canon: three atherscrapers per zone). __towers lists them; N = want, no two meet, none on
//   the maze's footprint (both by CITY_TOWER_GAP 8 m), every extra one drawn whole with its survivors and no Wilds tree on its ground;
//   the FIRST tower's plan hash = `--hash0` (read on the build before s13, so the first tower did not move). Shot from above (all
//   towers), and a same-session frame/calls A/B with the extra towers hidden. `--only towers` = t1 + t10 ──
{ const { createHash } = await import('node:crypto')
  const H = createHash('sha1').update(JSON.stringify([T.seed, T.x0, T.z0, T.y, T.w, T.d, T.floors, T.layouts, T.parts, T.shape, T.roof, T.stairs, T.route, T.floorYs])).digest('hex').slice(0, 12)
  const h0 = flag('--hash0', '')
  console.log(`   first tower plan hash ${H}${h0 ? ` (before: ${h0})` : ''}`)
  if (h0) ok(H === h0, `t10. the first tower's plan is unchanged (${H} vs ${h0})`)
  if (only === '' || only === 'towers') {
    const TS = await poll(() => p.evaluate(() => { const t = (window as any).__towers; return !!t && t.list.length === t.want }), 30000) || true
    const TW = await p.evaluate(() => (window as any).__towers ?? null) as { want: number; city: { x0: number; z0: number; x1: number; z1: number } | null; list: { seed: string; x0: number; z0: number; w: number; d: number; floors: number }[] } | null
    const CYF = TW?.city ?? await p.evaluate(() => { const c = (window as any).__city; return c ? { x0: c.x0 - 5, z0: c.z0 - 5, x1: c.x0 + c.nx * 8 + 5, z1: c.z0 + c.nz * 8 + 5 } : null })
    const list = TW?.list ?? [{ seed: T.seed, x0: T.x0, z0: T.z0, w: T.w, d: T.d, floors: T.floors }]
    console.log(`   towers: ${list.map(t => `${t.seed} ${t.w}x${t.d} @${Math.round(t.x0)},${Math.round(t.z0)} ${t.floors}F`).join(' | ')}${TS ? '' : ''}`)
    ok(list.length === 3 && (TW?.want ?? 1) === 3, `t10. the city stands 3 towers (canon: three per zone): ${list.length}`)
    const R = (t: { x0: number; z0: number; w: number; d: number }) => ({ x0: t.x0, z0: t.z0, x1: t.x0 + t.w, z1: t.z0 + t.d })
    const gap = (a: { x0: number; z0: number; x1: number; z1: number }, b: typeof a) => Math.max(b.x0 - a.x1, a.x0 - b.x1, b.z0 - a.z1, a.z0 - b.z1)
    let pairs = 0, met = 0; for (let a = 0; a < list.length; a++) for (let b = a + 1; b < list.length; b++) { pairs++; if (gap(R(list[a]), R(list[b])) < 8 - 1e-6) met++ }
    const onMaze = CYF ? list.slice(1).filter(t => gap(R(t), CYF) < 8 - 1e-6).length : -1
    ok(list.length > 1 && !met && onMaze === 0, `t10. no two towers meet (${met} of ${pairs} pairs), none on the maze's footprint (${onMaze})`)
    let whole = 0
    for (let k = 2; k <= list.length; k++) {
      const X = await p.evaluate((k: number) => { const t = (window as any)[`__tower${k}`]; if (!t) return null; const n = (window as any).__wildsNodes?.(t.x0 + t.w / 2, t.z0 + t.d / 2, Math.max(t.w, t.d) / 2 + 2); const inn = (q: { x: number; z: number }) => q.x > t.x0 && q.x < t.x0 + t.w && q.z > t.z0 && q.z < t.z0 + t.d
        return { parts: t.parts, drawn: t.drawn(), surv: t.survivors.length, survDrawn: t.survivorsDrawn(), trees: n ? n.trees.filter(inn).length : -1 } }, k)
      ok(X && X.drawn === X.parts && X.parts > 100 && X.surv > 0 && X.survDrawn === X.surv && X.trees === 0, `t10. tower ${k}: whole (${X ? `${X.drawn}/${X.parts} parts, ${X.survDrawn}/${X.surv} survivors, ${X.trees} trees on it` : 'no probe'})`)
      if (X) whole++
    }
    // from above: over the middle of every tower, high enough to frame them all
    const xs = list.flatMap(t => [t.x0, t.x0 + t.w]), zs = list.flatMap(t => [t.z0, t.z0 + t.d])
    const mx = (Math.min(...xs) + Math.max(...xs)) / 2, mz = (Math.min(...zs) + Math.max(...zs)) / 2, span = Math.max(Math.max(...xs) - Math.min(...xs), Math.max(...zs) - Math.min(...zs))
    // (first prod shot at span*0.75+40 m up was all fog: the overview holds the live fog out to 1.4 km while it is taken, a LOOK
    //  aid only, stated; the frame reads below run on the game's own fog)
    const sy = T.y + span * 0.45 + 30, back = span * 0.6
    await p.evaluate((x: number, z: number, y: number) => { const a = (window as any).__ather; a.tp(x, z, 0, y); a.pin(true) }, mx, mz + back, sy)
    await p.evaluate((pitch: number) => (window as any).__ather.look(0, pitch), -Math.atan2(sy - T.y, back)); await sleep(5000)
    await hideCard(p); await p.screenshot({ path: `${out}/k-towers-above-fog.png` })
    await p.evaluate(() => { const w = window as any; w.__s13fog = true; const f = () => { const g = w.__fog; if (g) { g.near = 700; g.far = 1400 } if (w.__s13fog) requestAnimationFrame(f) }; f() }); await sleep(4000)
    await hideCard(p); await p.screenshot({ path: `${out}/k-towers-above.png` })
    await p.evaluate(() => { (window as any).__s13fog = false }); await sleep(1500)
    const fAll = await frames(p, 4000)
    if (whole) { for (let k = 2; k <= list.length; k++) await p.evaluate((k: number) => (window as any)[`__tower${k}`]?.show(false), k); await sleep(1500) }
    const fOne = await frames(p, 4000)
    for (let k = 2; k <= list.length; k++) await p.evaluate((k: number) => (window as any)[`__tower${k}`]?.show(true), k)
    console.log(`   PERF from above (swiftshader, same session): all towers ${fAll.med} ms med / ${fAll.p90} p90, ${fAll.calls} calls; extra towers hidden ${fOne.med} / ${fOne.p90}, ${fOne.calls} calls`)
    // and from the ground by the first tower's door (the s12 spot class): the extras' cost where a keeper stands
    const D = T.route[0]
    await p.evaluate((x: number, z: number, y: number) => { const a = (window as any).__ather; a.tp(x, z, Math.PI, y); a.pin(true) }, D.x, D.z - 30, D.y + 2)
    await p.evaluate(() => (window as any).__ather.look(Math.PI, -0.05)); await sleep(4000)
    const gAll = await frames(p, 4000)
    console.log(`   PERF at the first tower's door: ${gAll.med} ms med / ${gAll.p90} p90, ${gAll.calls} calls`)
    // each extra tower from the ground, 70 m off its door side (game fog)
    for (let k = 1; k < list.length; k++) { const t = list[k], tx = t.x0 + t.w / 2, tz = t.z0 - 70
      await p.evaluate((x: number, z: number, y: number) => { const a = (window as any).__ather; a.tp(x, z, Math.PI, y); a.pin(true) }, tx, tz, T.y + 6)
      await p.evaluate(() => (window as any).__ather.look(Math.PI, 0.12)); await sleep(4000)
      await hideCard(p); await p.screenshot({ path: `${out}/l-tower${k + 1}.png` }) }
    await p.evaluate(() => (window as any).__ather.pin(false))
  }
  if (only === 'towers') { await p.close(); ok(!errs.length, `t4. no page errors ${errs.length ? JSON.stringify(errs.slice(0, 4)) : ''}`); await br.close(); console.log(fails ? `${fails} FAIL` : 'ALL PASS'); process.exit(fails ? 1 : 0) }
}
// ── t9 (M360 s6): the graybox CITY round the tower. A street maze of 1-3 storey blocks (enterable shells + filler), one instanced
//   mesh; the keeper walks on the REAL walker from the gate nearest the arrival along the streets to the tower's door, then into one
//   enterable building's ground storey; shots from above and from the street. `--only city` = t1 + t9 ──
async function walkPath(R: { x: number; y: number; z: number }[], tag: string, capMs = 900000) {
  await p.evaluate((x: number, z: number, y: number) => (window as any).__ather.tp(x, z, 0, y), R[0].x, R[0].z, R[0].y + 0.3)
  await tough(p); await sleep(2000)
  await p.evaluate((R: { x: number; y: number; z: number }[]) => {
    const w = window as any, c = w.__m360walk = { k: 1, log: [] as string[] }
    w.__m360walkTimer = setInterval(() => {
      const s = w.__ather.state(), q = R[c.k]; if (!q) return
      if (Math.hypot(q.x - s.px, q.z - s.pz) < 0.9 && Math.abs(s.py - q.y) < 1.5) { c.k++; c.log.push(`${c.k - 1}@${s.py.toFixed(1)}`) }
      const n = R[c.k] ?? q
      w.__ather.look(Math.atan2(-(n.x - s.px), -(n.z - s.pz)), -0.15)
    }, 33)
  }, R)
  await p.keyboard.down('KeyW')
  const t0 = Date.now(); let lastK = 0, lastAt = Date.now()
  while (Date.now() - lastAt < 150000 && Date.now() - t0 < capMs) {
    const c = await p.evaluate(() => (window as any).__m360walk)
    if (c.k >= R.length) break
    if (c.k !== lastK) { lastK = c.k; lastAt = Date.now() }
    if ((Date.now() - t0) % 20000 < 1000) await tough(p)
    await sleep(1000)
  }
  await p.keyboard.up('KeyW')
  const C = await p.evaluate(() => { const w = window as any; clearInterval(w.__m360walkTimer); const s = w.__ather.state(); return { ...w.__m360walk, px: s.px, py: s.py, pz: s.pz } })
  console.log(`   ${tag} walk log: ${C.log.join(' ')}`)
  return { ...C, secs: Math.round((Date.now() - t0) / 1000) }
}
if (only === '' || only === 'city') {
  const CY = await poll(() => p.evaluate(() => !!(window as any).__city), 30000) ? await p.evaluate(() => { const c = (window as any).__city; return { ...c, drawn: c.drawn() } }) : null
  ok(CY, 't9. ?tower=1 stands the city round the tower')
  if (CY) {
    console.log(`   city ${CY.nx}x${CY.nz} cells, ${CY.streets} street cells, ${CY.buildings} buildings (${CY.enterable} enterable; storeys 1/2/3 = ${CY.storeys.join('/')}), ${CY.parts} parts, ${CY.gates} gates`)
    ok(CY.drawn === CY.parts && CY.parts > 100, `t9. every city part drawn, one instanced mesh (${CY.drawn}/${CY.parts})`)
    ok(CY.buildings > 60 && CY.enterable > 0 && CY.enterable < CY.buildings && CY.storeys.every((n: number) => n > 0), `t9. 1-3 storey blocks, enterable and filler (${CY.enterable}/${CY.buildings})`)
    // ★ s7 (Alex 12-03 'clear the trees, fill every lot'): no Wilds tree / node stands on the city's ground; every lot built but
    //   the ones in Greg's arrival circle (r 24)
    const fpOf = (c: { x0: number; z0: number; nx: number; nz: number }) => ({ x: c.x0 + c.nx * 4, z: c.z0 + c.nz * 4, hx: c.nx * 4, hz: c.nz * 4 })
    const F = fpOf(CY), nodesIn = (q: Page) => q.evaluate((F: { x: number; z: number; hx: number; hz: number }) => { const n = (window as any).__wildsNodes?.(F.x, F.z, Math.max(F.hx, F.hz) + 2); if (!n) return null; const inn = (p: { x: number; z: number }) => Math.abs(p.x - F.x) <= F.hx && Math.abs(p.z - F.z) <= F.hz; return { trees: n.trees.filter(inn).length, nodes: n.crystals.filter(inn).length } }, F)
    const NI = await nodesIn(p)
    ok(NI && NI.trees === 0 && NI.nodes === 0, `t9. s7: no Wilds tree / node on the city's ground (${NI ? `${NI.trees} trees, ${NI.nodes} nodes` : 'no probe'})`)
    // (12-03 first prod run: 17 yards; a bare 'at most 12' guessed the circle's size, so each yard is now checked against it)
    const far = (CY.yardAt as { x: number; z: number }[]).filter(y => Math.hypot(y.x - arrival.x, y.z - arrival.z) > 24 + 5.7 + 3)
    ok(CY.lots > 0 && CY.buildings + CY.yards === CY.lots && !far.length, `t9. s7: every lot built but the arrival circle (${CY.buildings} buildings of ${CY.lots} lots, ${CY.yards} yards, ${far.length} of them outside the circle; s6 built 149)`)
    // the look: from above the first gate, looking at the tower
    { const g = CY.route[0], sy = T.y + 38
      await p.evaluate((x: number, z: number, yaw: number, y: number) => { const a = (window as any).__ather; a.tp(x, z, yaw, y); a.pin(true) }, g.x, g.z, Math.atan2(-(cx - g.x), -(cz - g.z)), sy)
      // s7: look() takes the walker's yaw convention (walkPath steers by it); reading __ather.yaw() back gave the camera's, which
      // faced AWAY from the tower (the s6 look showed the meadow outside the gate)
      await p.evaluate((yaw: number, pitch: number) => (window as any).__ather.look(yaw, pitch), Math.atan2(-(cx - g.x), -(cz - g.z)), -Math.atan2(sy - T.y, Math.hypot(cx - g.x, cz - g.z))); await sleep(4000)
      await hideCard(p); await p.screenshot({ path: `${out}/f-city-above.png` })
      await p.evaluate(() => (window as any).__ather.pin(false)) }
    const fCity = await frames(p, 4000)
    console.log(`   frame time over the city (swiftshader): ${fCity.med} ms med / ${fCity.p90} p90, ${fCity.calls} calls (arrival had the tower only)`)
    const R = CY.route as { x: number; y: number; z: number }[]
    const W = await walkPath(R, 'gate -> tower')
    const end = R[R.length - 1]
    ok(W.k >= R.length && Math.hypot(W.px - end.x, W.pz - end.z) < 1.5, `t9. the keeper walked the streets from the gate to the tower's door (${W.k}/${R.length} waypoints, ${W.secs} s)`)
    await hideCard(p); await p.screenshot({ path: `${out}/g-city-door.png` })
    if (CY.visit) {
      const B = CY.visit.building, V = await walkPath(CY.visit.route, `into building ${B.id}`, 400000)
      const inside = V.px > B.x0 && V.px < B.x1 && V.pz > B.z0 && V.pz < B.z1
      ok(V.k >= CY.visit.route.length && inside && Math.abs(V.py - B.y) < 0.3, `t9. and into building ${B.id}'s ground storey (at ${V.px.toFixed(1)}, ${V.py.toFixed(2)}, ${V.pz.toFixed(1)}; floor ${B.y}, ${B.storeys} storeys)`)
      await p.evaluate(() => (window as any).__ather.look((window as any).__ather.yaw() + Math.PI, -0.05)); await sleep(2500)
      await hideCard(p); await p.screenshot({ path: `${out}/h-city-inside.png` })
    } else ok(false, 't9. no enterable building on the route')
  }
  // s7 flag off: the same ground grows its trees again (no tower, no city, no keep-out)
  if (CY) {
    const q = await open('N7'); await load(q, ''); await wilds(q); await sleep(6000)
    const F = { x: CY.x0 + CY.nx * 4, z: CY.z0 + CY.nz * 4, hx: CY.nx * 4, hz: CY.nz * 4 }
    const NO = await poll(() => q.evaluate(() => !!(window as any).__wildsNodes), 30000) ? await q.evaluate((F: { x: number; z: number; hx: number; hz: number }) => { const n = (window as any).__wildsNodes(F.x, F.z, Math.max(F.hx, F.hz) + 2); return n.trees.filter((p: { x: number; z: number }) => Math.abs(p.x - F.x) <= F.hx && Math.abs(p.z - F.z) <= F.hz).length }, F) : -1
    ok(NO > 0 && !(await q.evaluate(() => { const c = (window as any).__city; return !!c && !c.lots })), `t9. s7: flag off, the city's ground has its trees back (${NO} trees vs 0 with the city, no maze city)`)   // 12-10 M360 s12: the painted-lots city (M502, default-on since 12-08) is not this one: only the maze city must be gone   // 12-03: the ground near Greg is sparse (17), so > 0, not a guessed 20
    await q.close()
  }
  if (only === 'city') { await p.close(); ok(!errs.length, `t4. no page errors ${errs.length ? JSON.stringify(errs.slice(0, 4)) : ''}`); await br.close(); console.log(fails ? `${fails} FAIL` : 'ALL PASS'); process.exit(fails ? 1 : 0) }
}
// the outside look: a camera held 75 m off on the arrival side, a little above the roof, looking at the tower's middle
{ const ax = arrival.x - cx, az = arrival.z - cz, L = Math.hypot(ax, az) || 1, sx = cx + ax / L * 48 + 12, sz = cz + az / L * 48 - 12, sy = T.y + 14
  await p.evaluate((x: number, z: number, yaw: number, y: number) => { const a = (window as any).__ather; a.tp(x, z, yaw, y); a.pin(true) }, sx, sz, Math.atan2(-(cx - sx), -(cz - sz)), sy)
  await p.evaluate((pitch: number) => (window as any).__ather.look((window as any).__ather.yaw(), pitch), -Math.atan2(sy - (T.y + T.roofY) / 2 - 1.6, Math.hypot(cx - sx, cz - sz))); await sleep(4000)
  await hideCard(p); await p.screenshot({ path: `${out}/a-outside.png` })
  await p.evaluate(() => (window as any).__ather.pin(false)) }
// ── t5: the flicker shot UNDER a flight (Alex 12-02: the stair underside z-fought). Floor 0, under floor 1's stair, looking up ──
// (a build before s3 drew no `stairs` / `floorYs`: its floor 1 flight was lane B, x 6..9, z 7..25; read it so a before-run measures)
const S = (T.stairs ?? []) as { floor: number; core: string; x0: number; x1: number; z0: number; z1: number }[]
const NF: number = T.floors ?? 6   // M360 s8: 5-7 floors by seed
const FY = (T.floorYs ?? Array.from({ length: NF + 1 }, (_, n) => T.y + n * T.floorH)) as number[]
const S1 = S[1] ?? { floor: 1, core: 'B', x0: T.x0 + 6, x1: T.x0 + 9, z0: T.z0 + 7, z1: T.z0 + 25 }
console.log(`   stairs: ${S.map(s => `${s.floor}${s.core}@${Math.round(s.x0 - T.x0)}`).join(' ')}  tags: ${T.tags?.join('/')}`)
ok(S?.length === 6 && S.every((s, n) => n === 0 || Math.abs((s.x0 + s.x1) / 2 - (S[n - 1].x0 + S[n - 1].x1) / 2) >= T.w / 2), 't5. the drawn stairs are offset: each flight at least half the width from the one below')
{
  const W = 1280 * 0.5, H = 800 * 0.5
  const grab = async () => { await hideCard(p); return sharp(await p.screenshot({ type: 'png' })).removeAlpha().raw().toBuffer({ resolveWithObject: true }) }
  const diff = (a: Buffer, b: Buffer, w: number, h: number) => { let n = 0, hit = 0
    for (let y = Math.floor(h * 0.1); y < Math.floor(h * 0.9); y++) for (let x = Math.floor(w * 0.2); x < Math.floor(w * 0.8); x++) { const i = (y * w + x) * 3; n++
      if (Math.max(Math.abs(a[i] - b[i]), Math.abs(a[i + 1] - b[i + 1]), Math.abs(a[i + 2] - b[i + 2])) > 20) hit++ }
    return hit / n }
  const s1 = S1, ux = (s1.x0 + s1.x1) / 2, uz = (s1.z0 + s1.z1) / 2
  const at = async (x: number, z: number) => { await p.evaluate((x: number, z: number, y: number) => { const a = (window as any).__ather; a.tp(x, z, Math.PI / 2, y); a.pin(true); a.look(Math.PI / 2, 1.25) }, x, z, FY[0]) }
  await at(ux, uz); await sleep(4000)
  const a = await grab(); await sleep(1000); const b = await grab()
  const still = diff(a.data, b.data, a.info.width, a.info.height)
  await p.screenshot({ path: `${out}/d-under-stair.png` })
  let prev = b, flips = 0
  for (let k = 1; k <= 8; k++) { await at(ux, uz + 0.02 * k); await sleep(350); const f = await grab(); flips += diff(prev.data, f.data, f.info.width, f.info.height); prev = f }
  const flip = flips / 8
  console.log(`   under floor 1's stair (${ux.toFixed(1)}, ${FY[0].toFixed(1)}, ${uz.toFixed(1)}) looking up: still ${still.toFixed(5)}, creep flip ${flip.toFixed(5)} (${W}x${H} shot)`)
  ok(still <= 0.004 && flip <= 0.004, `t5. no flicker under the flight: 1 s apart ${still.toFixed(5)}, 2 cm creep ${flip.toFixed(5)} (<= 0.004)`)
  await p.evaluate(() => (window as any).__ather.pin(false))
}
// ── t6: a shot on floor 2 flies across the floor and stops on a floor-2 part, not at once on the roof plane ──
{
  const R0 = (T.route as { x: number; y: number; z: number }[]).filter(q => Math.abs(q.y - FY[2]) < 0.01)
  const st = R0[Math.floor(R0.length / 2)] ?? R0[0]
  // aim toward the far side of the footprint along x (the longer run from here)
  const yaw = st.x - T.x0 < T.x0 + T.w - st.x ? -Math.PI / 2 : Math.PI / 2
  await p.evaluate((x: number, z: number, y: number, yw: number) => { const a = (window as any).__ather; a.tp(x, z, yw, y + 0.05); a.look(yw, -0.05) }, st.x, st.z, st.y, yaw)
  await tough(p); await sleep(2500)
  await p.mouse.click(640, 300); await sleep(800)   // take the pointer lock (m151's way): a click fires only when locked
  await p.evaluate((yw: number) => (window as any).__ather.look(yw, -0.05), yaw)
  for (let t = 0; t < 4 && (await ev(p, '__ather', 'stance'))?.kind === 'stowed'; t++) { await p.keyboard.down('KeyR'); await sleep(120); await p.keyboard.up('KeyR'); await sleep(900) }
  await sleep(800)
  await p.evaluate(() => { const w = window as any, seen = w.__m360r = new Map<object, { fx: number; fy: number; fz: number; x: number; y: number; z: number }>()
    const f = () => { for (const r of w.__ather.combat().rounds) { const o = seen.get(r) ?? { fx: r.from?.x ?? r.x, fy: r.from?.y ?? r.y, fz: r.from?.z ?? r.z, x: r.x, y: r.y, z: r.z }; o.x = r.x; o.y = r.y; o.z = r.z; seen.set(r, o) } if (w.__m360rOn) requestAnimationFrame(f) }
    w.__m360rOn = true; requestAnimationFrame(f) })
  const who = await p.evaluate(() => { const s = (window as any).__ather.state(); return { x: s.px, y: s.py, z: s.pz, stance: (window as any).__ather.stance?.()?.kind } })
  await p.mouse.down(); await sleep(250); await p.mouse.up(); await sleep(2000)
  const rs = await p.evaluate(() => { const w = window as any; w.__m360rOn = false; return [...w.__m360r.values()].map((o: any) => {
    // its last seen spot is a frame before it stopped (a round moves metres a frame): march on along its line to the part it met
    const L = Math.hypot(o.x - o.fx, o.y - o.fy, o.z - o.fz) || 1, ux = (o.x - o.fx) / L, uy = (o.y - o.fy) / L, uz = (o.z - o.fz) / L
    let at: string[] = [], ahead = 0
    for (let s = 0; s <= 8 && !at.length; s += 0.05) { at = w.__tower.at?.(o.x + ux * s, o.y + uy * s, o.z + uz * s, 0.02) ?? []; ahead = s }
    return { ...o, d: Math.hypot(o.x - o.fx, o.z - o.fz), at, ahead } }) }) as { x: number; y: number; z: number; fy: number; d: number; at: string[]; ahead: number }[]
  const best = rs.sort((a, b) => b.d - a.d)[0]
  console.log(`   floor 2 shot from (${who.x.toFixed(1)}, ${who.y.toFixed(1)}, ${who.z.toFixed(1)}) stance ${who.stance}: ${rs.length} rounds; furthest ${best ? `${best.d.toFixed(1)} m to (${best.x.toFixed(1)}, ${best.y.toFixed(1)}, ${best.z.toFixed(1)}) ; the next part on its line ${best.ahead.toFixed(2)} m on: [${best.at.join(',')}]` : 'none'}`)
  ok(Math.abs(who.y - FY[2]) < 0.3, `t6. the keeper stands on floor 2 (y ${who.y.toFixed(2)}, floor ${FY[2].toFixed(2)})`)
  ok(!!best && best.d > 3 && best.y < FY[3] - 0.5 && best.at.some(k => k.endsWith('@2') || k.endsWith('@3')), `t6. the round flew ${best?.d.toFixed(1)} m across floor 2 and stopped on a floor-2 part [${best?.at.join(',')}]`)
  await p.evaluate(() => (window as any).__ather.tp((window as any).__ather.state().px, (window as any).__ather.state().pz))
}
// ── t7 (M360 s4): the SURVIVORS graybox. Moglin markers on the top 3 floors below the roof only, every one drawn, each >= 4 m off
//   the walked route on its floor; a shot from each survivor floor's landing toward its survivors; frame time on floor 4 with the
//   survivors drawn vs hidden (same session, same view: the hidden read IS the s3 scene) within 2 fps. t2's climb then runs with
//   them standing (the walk is unchanged: they are not solids) ──
if (only !== 'stair') {
  const SV = (T.survivors ?? []) as { id: string; floor: number; x: number; y: number; z: number }[]
  const per = Array.from({ length: NF + 1 }, (_, n) => SV.filter(s => s.floor === n).length)
  const tags = (T.tags ?? []) as string[]
  console.log(`   survivors per floor 0..${NF}: ${per.join(' / ')}  (tags ${tags.join('/')})`)
  ok(SV.length > 0 && per.every((c, n) => (tags[n] === 'survivors' ? c >= 2 : c === 0)) && tags.filter(x => x === 'survivors').length === 3 && tags.slice(NF - 3, NF).every(x => x === 'survivors'), `t7. survivors stand on the top 3 floors below the roof only (${per.join('/')})`)
  const drawn = await p.evaluate(() => (window as any).__tower.survivorsDrawn())
  ok(drawn === SV.length, `t7. every survivor drawn (${drawn}/${SV.length})`)
  const R = T.route as { x: number; y: number; z: number }[]
  const off = SV.map(s => { let b = Infinity; const fy = FY[s.floor]
    for (let q = 1; q < R.length; q++) { const a = R[q - 1], c = R[q]; if (Math.abs(a.y - fy) > 0.01 && Math.abs(c.y - fy) > 0.01) continue
      const dx = c.x - a.x, dz = c.z - a.z, L2 = dx * dx + dz * dz, u = L2 ? Math.max(0, Math.min(1, ((s.x - a.x) * dx + (s.z - a.z) * dz) / L2)) : 0
      b = Math.min(b, Math.hypot(s.x - (a.x + dx * u), s.z - (a.z + dz * u))) }
    return b })
  console.log(`   off the route (m): ${off.map(o => o.toFixed(1)).join(' ')}`)
  ok(off.every(o => o >= 4 && o <= 20), `t7. every survivor stands off the walked route, 4..20 m (min ${Math.min(...off).toFixed(1)})`)
  let fOn = { med: 0, p90: 0, calls: 0 }, fOff = { med: 0, p90: 0, calls: 0 }
  for (const n of [3, 4, 5]) {
    const land = R.find(q => Math.abs(q.y - FY[n]) < 0.01), mine = SV.filter(s => s.floor === n)
    if (!land || !mine.length) continue
    const mx = mine.reduce((a, s) => a + s.x, 0) / mine.length, mz = mine.reduce((a, s) => a + s.z, 0) / mine.length
    const yaw = Math.atan2(-(mx - land.x), -(mz - land.z))
    await p.evaluate((x: number, z: number, y: number, yw: number) => { const a = (window as any).__ather; a.tp(x, z, yw, y + 0.05); a.pin(true); a.look(yw, -0.12) }, land.x, land.z, land.y, yaw)
    await tough(p); await sleep(3500)
    await hideCard(p); await p.screenshot({ path: `${out}/e-survivors-f${n}.png` })
    if (n === 4) {
      fOn = await frames(p, 5000)
      await p.evaluate(() => (window as any).__tower.survivorsShow(false)); await sleep(1500)
      fOff = await frames(p, 5000)
      await p.evaluate(() => (window as any).__tower.survivorsShow(true)); await sleep(500)
    }
  }
  await p.evaluate(() => (window as any).__ather.pin(false))
  const fps = (m: number) => (m > 0 ? 1000 / m : 0)
  console.log(`   floor 4 frame time (same session, same view): survivors drawn ${fOn.med} ms med / ${fOn.p90} p90, ${fOn.calls} calls; hidden ${fOff.med} / ${fOff.p90}, ${fOff.calls} calls`)
  ok(fOn.med > 0 && Math.abs(fps(fOn.med) - fps(fOff.med)) <= 2, `t7. fps with the survivors within 2 of without (${fps(fOn.med).toFixed(1)} vs ${fps(fOff.med).toFixed(1)})`)
}
if (only === 'stair') { await p.close(); ok(!errs.length, `t4. no page errors ${errs.length ? JSON.stringify(errs.slice(0, 4)) : ''}`); await br.close(); console.log(fails ? `${fails} FAIL` : 'ALL PASS'); process.exit(fails ? 1 : 0) }
// t2: the climb on the real walker
const R = T.route as { x: number; y: number; z: number }[]
await p.evaluate((x: number, z: number, y: number) => (window as any).__ather.tp(x, z, 0, y), R[0].x, R[0].z, R[0].y + 0.2)
await tough(p); await sleep(1500)
await p.evaluate((R: { x: number; y: number; z: number }[]) => {
  const w = window as any, c = w.__climb = { k: 1, y: 0, best: 0, log: [] as string[], walked: [0, 0, 0, 0, 0, 0, 0], last: null as null | { x: number; z: number } }
  const T = w.__tower, FY = T.floorYs as number[]
  w.__climbTimer = setInterval(() => {
    const s = w.__ather.state(); c.y = s.py; c.best = Math.max(c.best, s.py)
    // M360 s3: metres walked on each floor's SURFACE (not on a flight): the offset stairs make you cross it
    const fl = FY.findIndex((fy: number) => Math.abs(s.py - fy) < 0.25)
    if (fl >= 0 && c.last && s.px > T.x0 && s.px < T.x0 + T.w && s.pz > T.z0 && s.pz < T.z0 + T.d) c.walked[fl] += Math.hypot(s.px - c.last.x, s.pz - c.last.z)
    c.last = { x: s.px, z: s.pz }
    const q = R[c.k]; if (!q) return
    if (Math.hypot(q.x - s.px, q.z - s.pz) < 0.9 && Math.abs(s.py - q.y) < 1.5) { c.k++; c.log.push(`${c.k - 1}@${s.py.toFixed(1)}`) }
    const n = R[c.k] ?? q
    w.__ather.look(Math.atan2(-(n.x - s.px), -(n.z - s.pz)), -0.15)
  }, 33)
}, R)
await p.keyboard.down('KeyW')
let shotMid = false
const t0 = Date.now()
let lastK = 0, lastAt = Date.now()   // the cap is on PROGRESS (a waypoint per 150 s), not on the whole climb: a loaded edesk runs slow game time
while (Date.now() - lastAt < 150000 && Date.now() - t0 < 1500000) {
  const c = await p.evaluate(() => (window as any).__climb)
  if (c.k >= R.length) break
  if (c.k !== lastK) { lastK = c.k; lastAt = Date.now() }
  if (!shotMid && c.y > T.y + T.floorH * 2.5) { shotMid = true; await hideCard(p); await p.screenshot({ path: `${out}/b-stair.png` }) }
  if ((Date.now() - t0) % 20000 < 1000) await tough(p)
  await sleep(1000)
}
await p.keyboard.up('KeyW')
const C = await p.evaluate(() => { const w = window as any; clearInterval(w.__climbTimer); const s = w.__ather.state(); return { ...w.__climb, py: s.py, px: s.px, pz: s.pz, grounded: s.grounded } })
console.log(`   climb log: ${C.log.join(' ')}`)
console.log(`   walked per floor (m): ${C.walked.map((m: number) => m.toFixed(1)).join(' / ')}  (footprint ${T.w} m)`)
for (let n = 0; n < (T.floors ?? 6); n++) ok(C.walked[n] >= 0.6 * T.w, `t2. floor ${n} crossed on the way up: ${C.walked[n].toFixed(1)} m on its surface (>= ${0.6 * T.w})`)
ok(C.k >= R.length, `t2. the keeper walked the route to its end (${C.k}/${R.length}) in ${Math.round((Date.now() - t0) / 1000)} s`)
ok(Math.abs(C.py - T.roofY) < 0.3, `t2. and stands on the roof (y ${C.py.toFixed(2)}, roof ${T.roofY.toFixed(2)}, ${Math.round(C.py - T.y)} m above the ground floor)`)
await sleep(1500)
const fRoof = await frames(p, 4000)
await p.evaluate(() => (window as any).__ather.look((window as any).__ather.yaw() + Math.PI * 0.75, -0.35)); await sleep(2500)
await hideCard(p); await p.screenshot({ path: `${out}/c-roof.png` })
console.log(`   frame time (swiftshader, same session): arrival ${fGround.med} ms med / ${fGround.p90} p90, ${fGround.calls} calls; roof ${fRoof.med} / ${fRoof.p90}, ${fRoof.calls} calls`)
await p.close()
// t3: no flag, no tower
const q = await open('N')
await load(q, ''); await wilds(q); await sleep(6000)
ok((await q.evaluate(() => (window as any).__ather.zone())) === 'wilds' && !(await q.evaluate(() => !!(window as any).__tower || !!(window as any).__city)), 't3. no flag: in the Wilds, no tower, no city')
await q.close()
await bossCheck(T)
ok(!errs.length, `t4. no page errors ${errs.length ? JSON.stringify(errs.slice(0, 4)) : ''}`)
await br.close()
console.log(fails ? `${fails} FAIL` : 'ALL PASS')
process.exit(fails ? 1 : 0)
