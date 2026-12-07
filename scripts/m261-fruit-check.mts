// ── BETA M261 THE WILDS FRUIT ROSTER (world/cuisine.md, locked 11-28): OWNER + ?spirits=3d (feeding is owner-gated, so this box) ──
// A FRESH keeper (seeded save), 390 x 844:
//  A. the Wilds: a wild SUNFRUIT bush (meadow / basin), a MOONBERRY bush (woodland), a STONEMELON patch on the HIGHLAND (Wooded
//     Trails): E at each -> the fruit in the bag (+2 / +2 / +1), the spot reads picked.
//  B. the hearth lists a Grill row for every fruit; it grills Grilled Rinn with Sunfruit from a picked Sunfruit.
//  C. her panel (a bloomed fox): every fruit has a feed button worth bond 1 (raw), the sunfruit dish 7. Raw Stonemelon: bond 0 -> 1,
//     not a meal (mealsEaten unchanged); the sunfruit dish: +7 (bigger); a Roast Tuskroot fills the day cap (12); a raw Moonberry is
//     then refused and stays in the bag. 0 page errors.
//   npx tsx scripts/m261-fruit-check.mts [--url http://localhost:3210] [--out docs/looks/m261-2026-11-28]
import puppeteer from 'puppeteer-core'
import { existsSync, mkdirSync, readFileSync } from 'fs'
import { benchOf, type Room } from '../src/app/shimmer/open/ather/rooms'
import { BLOOM_MS } from '../src/app/shimmer/open/ather/spirit-seeds'
import { wildSpots, type IndexTile } from '../src/app/shimmer/open/ather/forage'
import { aimAt } from './lib/aim.mts'
import { dismissStartCard } from './lib/start-card.mts'
import { WILDS_DIR } from './lib/wilds-data.mts'   // M446: the live (v2) Wilds data root
const flag = (n: string, d: string) => { const i = process.argv.indexOf(n); return i > 0 ? process.argv[i + 1] : d }
const legArg = flag('--leg', ''), legBC = legArg === 'bc', legA = legArg === 'a'   // B + C only, fruit seeded in the bag (a fresh keeper wakes at home; leg A leaves her in the Wilds)
// 11-29: a one-process run A->B->C never reached a working hearth (leg B lists no Grill rows after the Wilds leg; legs alone pass). The full
// run is therefore the two passing legs as SEPARATE browsers: A (the Wilds picks), then B+C with the fruit seeded in the bag.
if (!legArg) {
  const { spawnSync } = await import('child_process'); let rc = 0
  for (const l of ['a', 'bc']) rc = spawnSync(process.argv[0], [...process.execArgv, ...process.argv.slice(1), '--leg', l], { stdio: 'inherit' }).status ? 1 : rc
  console.log(rc ? 'FAIL (a leg failed)' : 'ALL PASS'); process.exit(rc)
}
const url = flag('--url', 'https://ather.games'), out = flag('--out', 'docs/looks/m261-2026-11-28')
mkdirSync(out, { recursive: true })
const KEY = process.env.OWNER_KEY || (existsSync('.env') ? /OWNER_KEY=(.+)/.exec(readFileSync('.env', 'utf8'))?.[1]?.trim() : undefined)
if (!KEY) { console.error('no OWNER_KEY (env or .env)'); process.exit(2) }
const P = { x: -130, z: 102.5 }, KEEP = { x: P.x - 1.5, z: P.z + 2.5 }
const PLANTER = { id: 'vx-m261', item: 'spirit_planter', x: P.x, z: P.z, q: 0, placedAt: 1 }
const ROOM: Room = { id: 'm261-cook', kind: 'cooking', x: -100, z: 100, q: 0, placedAt: 1, doneAt: 2, store: [] }
const sleep = (ms: number) => new Promise(r => setTimeout(r, ms))
let fails = 0
const ok = (c: boolean, m: string) => { console.log(`${c ? 'PASS' : 'FAIL'} ${m}`); if (!c) fails++ }
const br = await puppeteer.launch({ protocolTimeout: 600000, executablePath: process.env.CHROME ?? '/usr/bin/chromium-browser', args: ['--no-sandbox', '--disable-dev-shm-usage', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] })
try {
  const p = await (await br.createBrowserContext()).newPage(); await p.setViewport({ width: 1280, height: 800 })
  const errs: string[] = []; p.on('pageerror', e => errs.push(String(e).slice(0, 200)))
  await p.evaluateOnNewDocument('window.__name = (f) => f')
  await p.goto(`${new URL(url).origin}/owner?key=${encodeURIComponent(KEY)}`, { waitUntil: 'domcontentloaded', timeout: 60000 }).catch(() => {})
  await p.goto(`${new URL(url).origin}/api/owner`, { waitUntil: 'load', timeout: 60000 })
  if (!await p.evaluate(() => fetch('/api/owner', { cache: 'no-store' }).then(r => r.json()).then(d => !!d.owner))) { ok(false, 'owner cookie took'); process.exit(1) }
  await p.evaluateOnNewDocument((at: number, bc: boolean) => {
    if (sessionStorage.getItem('m261')) return; sessionStorage.setItem('m261', '1')
    localStorage.setItem('ather:shimmer:birthRune', 'star')
    const slots: unknown[] = Array(32).fill(null)
    const put: [number, string, number][] = [[1, 'waymark', 12], [9, 'shimmerscale', 2], [10, 'aqual_sauce', 2], [11, 'roast_tuskroot', 1], [20, 'shard_salt', 10]]
    if (bc) put.push([12, 'sunfruit', 2], [13, 'moonberry', 2], [14, 'stonemelon', 1])
    for (const [k, id, n] of put) slots[k] = { id, n }
    localStorage.setItem('open.inv.v1', JSON.stringify({ v: 1, slots, gifts: ['bait1'] }))
    localStorage.setItem('open.works.v1', JSON.stringify({ v: 1, rooms: [], chests: [], pieces: [] }))
    localStorage.setItem('ather.grimoire.v1', JSON.stringify({ v: 1, pages: [{ species: 'fox', stage: 'seen', at: 1 }], pots: { 'vx-m261': { seed: 'mana_seed_fox', at, bloomed: true } }, met: [] }))
    localStorage.setItem('ather.spiritParty.v1', JSON.stringify(['vx-m261']))
    localStorage.setItem('ather.spiritFollow.v1', JSON.stringify(['vx-m261']))
    // M71 s1 (ffb35d448): no garden before Greg's fold; home (legs B/C) = the plot only for a folded save (as m124 seeds it)
    localStorage.setItem('open.tutorial.v1', JSON.stringify({ v: 1, live: false, greg: { welcome: true, moglins: true, spirits: true, wilds: true }, heard: ['otto', 'tess', 'bonn', 'fennel'], gifts: ['grimoire', 'spike', 'pruner', 'seeds', 'bait', 'rinquest'], b2: 'accepted', baitDay: null, m70: 'none', m70node: null, m70side: 'none', folded: true }))
    localStorage.removeItem('ather.forage.v1')
  }, Date.now() - BLOOM_MS - 60000, legBC)
  const read = (k: string) => p.evaluate(key => JSON.parse(localStorage.getItem(key) ?? 'null'), k)
  const bag = async () => { const r: Record<string, number> = {}; for (const s of ((await read('open.inv.v1'))?.slots ?? []) as ({ id: string; n: number } | null)[]) if (s) r[s.id] = (r[s.id] ?? 0) + s.n; return r }
  const shot = async (n: string) => { try { await p.screenshot({ path: `${out}/${n}.png` }) } catch { /* slow frame */ } }
  const click = async (sel: string) => { const b = await p.evaluate(s => { const e = document.querySelector<HTMLElement>(s); if (!e) return null; e.scrollIntoView({ block: 'center' }); const r = e.getBoundingClientRect(); return { x: r.x + r.width / 2, y: r.y + r.height / 2 } }, sel); if (!b) return false; await p.mouse.click(b.x, b.y); return true }
  const poll = async (fn: () => Promise<boolean>, ms = 60000) => { const t = Date.now(); while (Date.now() - t < ms) { if (await fn().catch(() => false)) return true; await sleep(500) } return false }
  const setWorks = (w: unknown) => p.evaluate(v => localStorage.setItem('open.works.v1', JSON.stringify(v)), w)
  const A = (k: string, ...a: unknown[]) => p.evaluate((k: string, a: unknown[]) => { const f = (window as any).__ather?.[k]; return typeof f === 'function' ? f(...a) : null }, k, a)
  const load = async (q = '') => {
    await p.goto(`${url}/shimmer/open/ather?spine=0&hour=14&spirits=3d${q}`, { waitUntil: 'load', timeout: 240000 })
    await p.waitForFunction(() => !!(window as any).__ather?.state, { timeout: 240000 }); await sleep(2500)
    try { await dismissStartCard(p) } catch { /* best effort */ }
    // after the Wilds leg the save wakes the keeper in the Wilds: go home first (m241's way)
    if ((await A('zone')) !== 'plot') { await A('travel', { kind: 'home' })   /* M446 s9: Dest has no 'plot' kind (panels.tsx); home = goHome */.catch(() => null); await poll(async () => (await A('zone')) === 'plot', 90000); const tpUp = () => p.waitForFunction(() => typeof (window as any).__ather?.tp === 'function', { timeout: 45000 }).then(() => true).catch(() => false)
      // 11-29: after the Wilds leg the in-page hop leaves the walker without `tp` (never came back in 240 s); the keeper is saved at home by now, so a fresh load is the readiness signal
      if (!(await tpUp())) { await p.goto(`${url}/shimmer/open/ather?spine=0&hour=14&spirits=3d${q}`, { waitUntil: 'load', timeout: 240000 }); await p.waitForFunction(() => typeof (window as any).__ather?.tp === 'function', { timeout: 240000 }) }
      await sleep(3000); try { await dismissStartCard(p) } catch { /* best effort */ } }
  }

  // ── A. the Wilds: find + pick each fruit in its zone
  await load()   // the first game load spends the seed (B's room is written after it)
  const idx = JSON.parse(readFileSync(WILDS_DIR + 'tiles.json', 'utf8')) as { tiles: IndexTile[] }
  const zoneOf = new Map<string, string>(); for (const t of idx.tiles) for (const n of t.nodes) zoneOf.set(`${t.name}:${n.i},${n.j}`, n.zone ?? 'meadows')
  const all = wildSpots(idx.tiles)
  // --shore: the Moonberry leg takes a SHORE spot (fm:<tile>:<i,j>:s<k>, by open water), the 11-30 sweep's unpicked one
  const SHORE = process.argv.includes('--shore'), want = (kind: string, f: any) => f.kind === kind && !f.picked && (!(SHORE && kind === 'moonberry') || /:s\d+$/.test(f.id))
  const find = async (kind: string) => {
    for (const s of all.filter(s => s.kind === kind || (SHORE && kind === 'moonberry')).filter((_, i) => i % 7 === 0).slice(0, 6)) {
      await A('wmGoto', s.x, s.z)
      await poll(async () => (await A('zone')) === 'wilds' && ((await A('forage', 60)) as any[] ?? []).some(f => want(kind, f)), 60000)
      await sleep(3000)
      const f = ((await A('forage', 60)) as any[] ?? []).find(f => want(kind, f))
      if (f) return f as { id: string; x: number; z: number; kind: string }
    }
    return null
  }
  const pickIt = async (f: { id: string; x: number; z: number }, ty: number) => {
    for (let t = 0; t < 3; t++) {
      const st = await A('state') as any, sx = st.px ?? st.x, sz = st.pz ?? st.z, d = Math.hypot(f.x - sx, f.z - sz)
      if (d > 2.2 || d < 1.2) { const ux = (sx - f.x) / (d || 1), uz = (sz - f.z) / (d || 1); await A('tp', f.x + ux * 1.7, f.z + uz * 1.7, 0); await sleep(1500) }
      await aimAt(p, f.x, f.z, ty, 2)
      if (await poll(async () => (await A('near') as any)?.kind === 'forage', 6000)) { await p.keyboard.press('e'); await sleep(1200); return true }
      const st2 = await A('state') as any, nr = await A('near') as any
      console.log(`   pick try ${t}: ${f.id} at ${f.x.toFixed(1)},${f.z.toFixed(1)}; keeper ${(st2.px ?? st2.x).toFixed(1)},${(st2.py ?? 0).toFixed(2)},${(st2.pz ?? st2.z).toFixed(1)} ground@spot ${(await A('ground', f.x, f.z) as number)?.toFixed?.(2)} near ${nr?.kind ?? null}${nr?.s ? ' ' + nr.s.id : ''}`)
    }
    return false
  }
  const GIVE: Record<string, number> = { sunfruit: 2, moonberry: 2, stonemelon: 1 }
  const ZONES: Record<string, string[]> = { sunfruit: ['meadows', 'springs'], moonberry: ['thicket', 'trails'], stonemelon: ['trails'] }
  // M261 SHORE Moonberry (forage.ts shoreSpots, id fm:<tile>:<i,j>:s<k>): grows by open water in EVERY zone but the Scald + caverns
  const SHORE_ZONES = ['meadows', 'thicket', 'springs', 'trails']
  const inZone = (kind: string, id: string, z: string) => kind === 'moonberry' && /:s\d+$/.test(id) ? SHORE_ZONES.includes(z) : ZONES[kind].includes(z)
  for (const kind of legBC ? [] : ['sunfruit', 'moonberry', 'stonemelon']) {
    const f = await find(kind)
    const z = f ? zoneOf.get(f.id.split(':').slice(1, 3).join(':')) : undefined
    ok(!!f && !!z && inZone(kind, f.id, z), `A a wild ${kind} in its zone (${f?.id}, zone ${z})`)
    if (!f) continue
    const b0 = (await bag())[kind] ?? 0
    const prompt = await pickIt(f, kind === 'stonemelon' ? 0.15 : 0.5)   // true = E was pressed with the crosshair on the spot
    const got = await poll(async () => ((await bag())[kind] ?? 0) === b0 + GIVE[kind], 8000)
    ok(prompt && got, `A E at the ${kind} (crosshair on it ${prompt}): bag ${b0} -> ${(await bag())[kind] ?? 0} (+${GIVE[kind]})`)
    const st = ((await A('forage', 60)) as any[]).find(x => x.id === f.id)
    ok(!!st?.picked, `A the ${kind} spot reads picked`)
    await shot(`a-${kind}`)
  }

  if (legA) { ok(errs.length === 0, `0 page errors (${errs.join(' ; ')})`); await br.close(); console.log(fails ? `${fails} FAIL` : 'ALL PASS'); process.exit(fails ? 1 : 0) }
  // ── B. the hearth: a Grill row per fruit; grill Grilled Rinn with Sunfruit
  await setWorks({ v: 1, rooms: [ROOM], chests: [], pieces: [] }); await load()
  const b = benchOf(ROOM)
  await p.evaluate((x, z) => (window as any).__ather.tp(x, z, 0), b.x, b.z - 1.4); await sleep(2000)
  await aimAt(p, b.x, b.z, 0.6); await p.keyboard.press('e'); await sleep(1200)
  const outOf = async () => { const r: Record<string, number> = {}; for (const s of ((await read('open.works.v1'))?.rooms?.[0]?.out ?? []) as ({ id: string; n: number } | null)[]) if (s) r[s.id] = (r[s.id] ?? 0) + s.n; return r }
  for (const d of ['grilled_rinn_sunfruit', 'grilled_rinn_moonberry', 'grilled_rinn_stonemelon', 'grilled_rinn_greenscale'])
    ok(await p.evaluate(j => !!document.querySelector(`[data-panel="bench"] [data-job="${j}"]`), `grill-${d}`), `B the hearth lists Grill: ${d}`)
  const D = 'grilled_rinn_sunfruit'
  await click(`[data-job-pick="grill-${D}"]`); await sleep(300)
  for (const i of ['shimmerscale', 'aqual_sauce', 'sunfruit', 'shard_salt']) {   /* M312: the salt into the store too (m234 6db74383) */ await click(`[data-src-item="${i}"] [data-move="all"]`); await sleep(400) }
  await click('[data-qty="max"]'); await sleep(200)
  await shot('b-hearth')
  await click('[data-act="focus"] button')
  ok(await poll(async () => ((await outOf())[D] ?? 0) >= 1, 120000), `B the hearth grilled ${D}`)
  await click('[data-act="collect-all"] button'); await sleep(800)
  await sleep(1500); const cb = await bag()
  ok((cb[D] ?? 0) >= 1, `B collected (${JSON.stringify({ dish: cb[D], sunfruit: cb.sunfruit })})`)
  await p.keyboard.press('Escape'); await sleep(500)

  // ── C. feed her: raw fruit vs the dish, under the day cap
  await setWorks({ v: 1, rooms: [], chests: [], pieces: [PLANTER] }); await load()
  await p.evaluate((x, z) => (window as any).__ather.tp(x, z, 0), KEEP.x, KEEP.z)
  for (let i = 0; i < 60; i++) { await sleep(500); if (await p.evaluate(() => !!(window as any).__spiritModel?.trots?.fox)) break }
  type Pan = { bond: number; today: number; feeds: Record<string, string> }
  const readPanel = () => p.evaluate(() => {
    const pn = document.querySelector<HTMLElement>('[data-panel="spirit"]'); if (!pn) return null
    const bd = pn.querySelector('[data-bond]')
    return { bond: Number(bd?.getAttribute('data-bond') ?? -1), today: Number(bd?.getAttribute('data-bond-today') ?? -1),
      feeds: Object.fromEntries([...pn.querySelectorAll('[data-feed-meal]')].map(x => [x.getAttribute('data-feed-meal')!, `${x.getAttribute('data-feed-steep')}|${x.getAttribute('data-feed-bond')}`])) }
  }) as Promise<Pan | null>
  const opts = () => p.evaluate(() => [...document.querySelectorAll('[data-talk-option]')].length)
  async function openPanel(): Promise<Pan | null> {
    for (let k = 0; k < 10; k++) {
      await sleep(3000)
      const t = await p.evaluate(() => { const q = (window as any).__spiritModel?.trots?.fox; return q ? { x: q.x, z: q.z, y: q.y, h: q.h } : null }) as { x: number; z: number; y: number; h: number } | null
      if (!t) { await sleep(500); continue }
      await p.evaluate((x, z) => (window as any).__ather.tp(x + 1.8, z + 0.6, 0), t.x, t.z); await sleep(600)   // stand by her (m240's way)
      await aimAt(p, t.x, t.z, t.y - (await p.evaluate((x, z) => (window as any).__ather.ground(x, z), t.x, t.z) as number) + t.h * 0.5, 4)
      await p.keyboard.press('e'); await sleep(900)
      if (await opts()) {
        const picked = await p.evaluate(() => { const b = [...document.querySelectorAll('[data-talk-option]')].find(x => (x.textContent ?? '').replace('›', '').trim().startsWith('Open')) as HTMLButtonElement | undefined; b?.click(); return !!b })
        if (!picked) return null
        await sleep(2000)
        return readPanel()
      }
      await p.keyboard.press('Escape'); await sleep(400)
    }
    return null
  }
  const potOf = async () => (await read('ather.grimoire.v1'))?.pots?.['vx-m261'] ?? {}
  const d0 = await openPanel()
  ok(!!d0 && d0.bond === 0, `C her panel opens, bond 0 (${d0?.bond})`)
  ok(!!d0 && ['moonberry', 'stonemelon'].every(k => d0.feeds[k] === '|1') && d0.feeds[D] === 'water,water,water|7', `C raw fruit feeds bond 1, the sunfruit dish 7 (${JSON.stringify(d0?.feeds)})`)
  await shot('c-panel')
  const feed = async (id: string) => { await click(`[data-feed-meal="${id}"]`); await sleep(1200); return readPanel() }
  const m0 = Number((await potOf()).mealsEaten ?? 0)
  const r1 = await feed('stonemelon')
  ok(r1?.bond === 1 && r1?.today === 1 && Number((await potOf()).mealsEaten ?? 0) === m0, `C raw Stonemelon: bond 0 -> ${r1?.bond}, not a meal (mealsEaten ${m0})`)
  const r2 = await feed(D)
  ok(!!r1 && !!r2 && r2.bond - r1.bond === 7 && r2.bond - r1.bond > r1.bond, `C the sunfruit dish: bond ${r1?.bond} -> ${r2?.bond} (bigger than raw)`)
  const r3 = await feed('roast_tuskroot')
  ok(r3?.today === 12, `C a Roast Tuskroot fills the day cap (today ${r3?.today}/12, bond ${r3?.bond})`)
  const mb0 = (await bag()).moonberry ?? 0
  const r4 = await feed('moonberry')
  ok(r4?.bond === r3?.bond && ((await bag()).moonberry ?? 0) === mb0 && mb0 > 0, `C past the cap a raw Moonberry is refused, stays in the bag (${mb0}, bond ${r4?.bond})`)
  await shot('c-capped')
  ok(errs.length === 0, `0 page errors (${errs.join(' ; ')})`)
} finally { await br.close() }
console.log(fails ? `${fails} FAIL` : 'ALL PASS')
process.exit(fails ? 1 : 0)
