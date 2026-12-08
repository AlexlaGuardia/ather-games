// ── HOST BUBBLES s4: ONE CHAMPION PER ZONE (BETA M348 s4, world / Jin, 12-01) ─────────────────────────────────────────────────
// PROD ONLY, EliteDesk (it renders the Wilds). THREE throwaway browsers in one throwaway party (A started it = the world host, then B, C),
// all ?bubbles=1; nothing of Alex's. The m348-zones-check family (s2/s3 legs there; these are s4's, in their own file: three pages).
// PASS = 1 A at grey node K1, B at grey node K2 (another zone, 300+ m off), C beside A in K1's zone: A runs K1's champion and B runs
//   K2's AT ONCE, each hears the other's running; C draws A's as A's. 2 B fells K2 (its own sim): B tells the world host A ('zone.outcome'),
//   A clears K2 in its ONE ledger exactly once (once 8 s on, with the word's repeats), and B reads K2 clear in A's re-sent ledger: K2
//   cleared on BOTH pages via the world host. 3 A's champion hurt (bar 1, hp 300) and C shown it at that; A's tab closes: C (3 members
//   left 2, so the party still shares and the BOOK takes over, not the solo path) runs it, logged as a take-over (ctook), hp + bar unchanged.
//   4 no page errors.
// 5 (s5) C's champion sinks home; A's hand word heard late (inside 12 s): C does not take it over again (the 'gone home' tombstone).
// 6 (s6, a FRESH party A2/B2/C2) a member owning TWO zones runs two champions at once: A2 stands on the seam of two neighbouring zones
//   (within ZONE_MARGIN of both: first in, so A2 owns both), C2 at the grey node of one, B2 at the other's (mates at nodes of A2's
//   zones raise them in A2's sim). PASS = A2's page has both champions up, both run by A2; B2 draws both as A2's; a hit B2 lands on one
//   is applied by A2 to THAT one (the other's hp unchanged). `--only6` runs leg 6 alone.
// SETUP (stated): positions by wmGoto + tp, keepers' health set high; leg 2's last blow is a round put in B's sim (bar 2, hp 1, as
//   m156's blow); leg 3's hurt is set on A's sim. Flag-off control: m156-champ-check --alone.
//   npx tsx scripts/m348-champs-check.mts [--url https://ather.games]
import puppeteer, { type Page } from 'puppeteer-core'
import { CHAMP2 } from '../src/app/shimmer/open/ather/champ2'   // M357 flip: the re-gather rate leg 3 allows for
import { kindOf } from '../src/app/shimmer/open/ather/districts'
import { zoneAt } from '../src/app/shimmer/open/shared/zone-owner'
import { WK, presentMsg } from './lib/wilds-state.mts'   // M446 s11: v2 node-state keys (open.*.v1.ather2 / ather.nodes.v2.ather2)
const flag = (n: string, d: string) => { const i = process.argv.indexOf(n); return i > 0 ? process.argv[i + 1] : d }
const url = flag('--url', 'https://ather.games')
const sleep = (ms: number) => new Promise(r => setTimeout(r, ms))
let fails = 0
const ok = (c: unknown, m: string) => { console.log(`${c ? '✓' : '✗'} ${m}`); if (!c) fails++ }
const errs: string[] = []
const ONLY6 = process.argv.includes('--only6')
const MUT_HIT = process.argv.includes('--mut-hit')   // M446 s24 mutation: B2's round goes into K1's champion, so 'A2 applied it to K3 only' must go red
const CODE2 = 'HS' + Math.random().toString(36).slice(2, 7).toUpperCase().replace(/[^A-Z2-9]/g, 'X')
const CODE = 'HZ' + Math.random().toString(36).slice(2, 7).toUpperCase().replace(/[^A-Z2-9]/g, 'X')
const rid = (p: string) => p + Math.random().toString(36).slice(2, 8), IDA = rid('p_aa'), IDB = rid('p_bb'), IDC = rid('p_cc')
const br = await puppeteer.launch({ protocolTimeout: 300000, executablePath: process.env.CHROME ?? '/usr/bin/chromium-browser', args: ['--no-sandbox', '--disable-dev-shm-usage', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--disable-background-timer-throttling', '--disable-backgrounding-occluded-windows', '--disable-renderer-backgrounding'] })
const poll = async (fn: () => Promise<unknown>, ms: number) => { const t = Date.now(); while (Date.now() - t < ms) { if (await fn().catch(() => false)) return (Date.now() - t) / 1000 + 0.01; await sleep(300) } return 0 }
const ev = (p: Page, obj: string, f: string) => p.evaluate((o: string, k: string) => (window as any)[o]?.[k]?.(), obj, f) as Promise<any>
async function open(tag: string, id: string, party = CODE): Promise<Page> {
  const p = await (await br.createBrowserContext()).newPage()
  await p.setViewport({ width: 1280, height: 800, deviceScaleFactor: 0.4 })   // M305 desktop layout; DPR 0.4: two swiftshader pages stay cheap
  p.on('pageerror', e => errs.push(`${tag}: ${String(e).slice(0, 180)}`))
  await p.evaluateOnNewDocument('window.__name = (f) => f')
  await p.evaluateOnNewDocument((c: string, id: string) => {
    if (location.protocol !== 'https:') return
    { const f = window.fetch.bind(window); window.fetch = (u, i) => ((i?.method ?? 'GET').toUpperCase() !== 'GET' && /save|garden|owner/.test(String(u))) ? Promise.resolve(new Response('{}', { status: 200 })) : f(u, i) }
    if (sessionStorage.getItem('m348c')) return; sessionStorage.setItem('m348c', '1')
    localStorage.setItem('ather:shimmer:birthRune', 'star'); localStorage.setItem('ather:mp:party', c); localStorage.setItem('ather:mp:id', id)
    localStorage.setItem('open.works.v1', JSON.stringify({ v: 1, rooms: [], chests: [], pieces: [] }))
    localStorage.setItem('open.tutorial.v1', JSON.stringify({ v: 1, live: false, greg: { welcome: true, moglins: true, spirits: true, wilds: true }, heard: ['otto', 'tess', 'bonn', 'fennel'], gifts: ['grimoire', 'spike', 'pruner', 'seeds', 'bait', 'rinquest'], owned: true }))
  }, party, id)
  return p
}
const load = async (p: Page, bubbles: boolean) => {
  // M348 flip 12-02: bubbles is the shipped default, so ON = a BARE url and OFF = ?bubbles=0
  await p.goto(`${url}/shimmer/open/ather?spine=0&hour=13${bubbles ? '' : '&bubbles=0'}`, { waitUntil: 'load', timeout: 240000 })
  await p.waitForFunction(() => !!(window as any).__ather?.zone && !!(window as any).__ather?.wmNodes && !!(window as any).__mp && !!(window as any).__lobby, { timeout: 240000, polling: 1000 })
  const lf = await p.waitForFunction(() => (window as any).__flags?.()?.local, { timeout: 180000, polling: 500 }).then(h => h.jsonValue()).catch(() => null) as { bubbles?: boolean; champ2?: boolean; hollows2?: boolean } | null
  ok(lf?.bubbles === bubbles, `flags: ${bubbles ? 'bare url' : '?bubbles=0'} -> this page's own bubbles flag ${lf?.bubbles} (want ${bubbles})`)
  ok(lf?.champ2 === true && lf?.hollows2 === true, `flags: M357/M358 flip 12-02: the new champion + Hollows ride along by default (champ2 ${lf?.champ2} hollows2 ${lf?.hollows2})`)
  await sleep(2500)
  // two pages, both must keep their frame loop going (a page the browser takes for hidden throttles rAF to ~0: PATTERNS 'automation-layer-stops-the-subject')
  const cdp = await p.createCDPSession(); await cdp.send('Emulation.setFocusEmulationEnabled', { enabled: true }).catch(() => {}); await cdp.send('Page.setWebLifecycleState', { state: 'active' }).catch(() => {})
}
const raf = (p: Page) => p.evaluate(() => new Promise<string>(res => { let n = 0; const f = () => { n++; requestAnimationFrame(f) }; requestAnimationFrame(f); setTimeout(() => res(`${document.visibilityState} focus ${document.hasFocus()} raf ${n}/3s`), 3000) }))
const wilds = async (p: Page) => { for (let i = 0; i < 30 && (await ev(p, '__ather', 'zone')) !== 'wilds'; i++) {
  await p.evaluate(() => (window as any).__ather.travel({ kind: 'waymark', w: { id: 'greg', tile: 'first-wilds', x: -300, y: 0, z: 300, biome: 2, made: 0 } }))
  await p.waitForFunction(() => (window as any).__ather.zone() === 'wilds', { timeout: 15000, polling: 1000 }).catch(() => {}) } }
const tough = (p: Page) => p.evaluate(() => { const c = (window as any).__ather.combat?.(); if (c) { c.keeper.maxHp = 1e6; c.keeper.hp = 1e6 } })
const near = async (p: Page, x: number, z: number) => { await p.evaluate((x: number, z: number) => (window as any).__ather.wmGoto(x, z), x, z)
  await poll(() => p.evaluate((x: number, z: number) => { const s = (window as any).__ather.state?.(); return s && Math.hypot(s.px - x, s.pz - z) < 60 }, x, z), 30000); await sleep(1500)
  await p.evaluate((x: number, z: number) => (window as any).__ather.tp(x, z), x, z); await tough(p) }
const met = async (a: Page, b: Page, ia: string, ib: string) => poll(async () => (await ev(a, '__mp', 'peers'))?.some((q: any) => q.id === ib) && (await ev(b, '__mp', 'peers'))?.some((q: any) => q.id === ia), 90000)
const owners = (p: Page) => ev(p, '__zones', 'owners') as Promise<Record<string, string> | undefined>
const mine = (p: Page) => ev(p, '__zones', 'mine') as Promise<string[] | undefined>
const show = async (p: Page) => JSON.stringify({ owners: await owners(p), mine: await mine(p), heard: await ev(p, '__zones', 'heard'), why: await ev(p, '__zones', 'why'), me: await p.evaluate(() => { const s = (window as any).__ather?.state?.(); return s ? [Math.round(s.px), Math.round(s.pz)] : null }) })
// zone centres (200 m cells, tile 0 spans -500..500, so cell g spans g*200-500..+200): A in 1,3 (-200, 200); B in 3,3 (200, 200), 400 m off
const same = (x?: Record<string, string>, y?: Record<string, string>) => !!x && !!y && JSON.stringify(Object.entries(x).sort()) === JSON.stringify(Object.entries(y).sort())
type FC = { node: string; by: string | null; bar: number; hp: number; state: string } | null
type FZ = { on: boolean; champ: FC; champs: Record<string, { node: string; bar: number; hp: number; hand: boolean }>; chanded: number; ctook: number; outTaken: string[]; outSent: number }
const fz = (p: Page) => ev(p, '__zones', 'fight') as Promise<FZ | undefined>
const cs = async (p: Page) => { const f = await fz(p); return f ? JSON.stringify({ on: f.on, champ: f.champ, champs: f.champs, chanded: f.chanded, ctook: f.ctook, out: f.outTaken, sent: f.outSent }) : 'no fight' }
const zoneAtP = (p: Page, x: number, z: number) => p.evaluate((x: number, z: number) => (window as any).__zones.at(x, z), x, z) as Promise<string>
// M446 s11: the v2 ledger is ather.nodes.v2.ather2 (wildsStateKey); the bare key read '{"clean":[]}' forever
const cleanOf = (p: Page) => p.evaluate((k: string) => JSON.parse(localStorage.getItem(k) ?? '{"clean":[]}').clean ?? [], WK('ather.nodes.v2')) as Promise<string[]>
if (!ONLY6) try {
  const a = await open('A', IDA), b = await open('B', IDB), c = await open('C', IDC)
  await load(a, true); await wilds(a); await sleep(3000)
  const wm = ((await ev(a, '__ather', 'wmNodes')) as any[]).filter(k => k.infected)
  console.log('   infected:', wm.map(k => `${k.id}@${Math.round(k.x)},${Math.round(k.z)}`).join(' '))
  let K1: any, K2: any
  for (const p of wm) { for (const q of wm) { const d = Math.hypot(p.x - q.x, p.z - q.z); if (p !== q && d > 300 && d < 750 && (await zoneAtP(a, p.x, p.z)) !== (await zoneAtP(a, q.x, q.z))) { K1 = p; K2 = q; break } } if (K1) break }
  ok(K1 && K2, `0. two grey nodes 300-750 m apart in two zones (${K1?.id} ${K2?.id})`); if (!K1 || !K2) throw new Error('no nodes')
  const Z1 = await zoneAtP(a, K1.x, K1.z), Z2 = await zoneAtP(a, K2.x, K2.z)
  // C stands in K1's zone, 25-40 m off the node, toward the zone's middle
  const cx = (Number(Z1.split(',')[0]) * 200 - 500) + 100, cz = (Number(Z1.split(',')[1]) * 200 - 500) + 100
  const dl = Math.hypot(cx - K1.x, cz - K1.z) || 1, f = Math.min(35, dl) / dl, PC = { x: K1.x + (cx - K1.x) * f, z: K1.z + (cz - K1.z) * f }
  ok((await zoneAtP(a, PC.x, PC.z)) === Z1, `0. C's spot is in K1's zone ${Z1} (K2's ${Z2})`)
  await near(a, K1.x + 4, K1.z + 4)
  await load(b, true); await wilds(b); await near(b, K2.x + 4, K2.z + 4)
  await load(c, true); await wilds(c); await near(c, PC.x, PC.z)
  ok(await met(a, b, IDA, IDB) && await met(a, c, IDA, IDC) && await met(b, c, IDB, IDC), '0. A, B, C together in the Wilds')
  console.log(`   frames: A ${await raf(a)} | B ${await raf(b)} | C ${await raf(c)}`)
  ok(await poll(async () => (await owners(a))?.[Z1] === IDA && (await owners(a))?.[Z2] === IDB && (await owners(c))?.[Z1] === IDA, 45000), `0. A owns ${Z1}, B owns ${Z2} (A ${await show(a)} / C ${await show(c)})`)

  // 1: two champions up at once, one per zone
  const both = async () => { const fa = await fz(a), fb = await fz(b); return fa?.champ?.node === K1.id && fa.champ.by === null && fb?.champ?.node === K2.id && fb.champ.by === null }
  ok(await poll(both, 120000), `1. A runs ${K1.id}'s champion and B runs ${K2.id}'s, at once (A ${await cs(a)} / B ${await cs(b)})`)
  ok(await poll(async () => (await fz(a))?.champs?.[IDB]?.node === K2.id && (await fz(b))?.champs?.[IDA]?.node === K1.id && await both(), 15000), '1. each hears the other\'s running, both still up (two champions in one party)')
  ok(await poll(async () => { const fc = await fz(c); return fc?.champ?.node === K1.id && fc.champ.by === IDA }, 90000), `1. C (in ${Z1}) draws A's champion as A's (C ${await cs(c)})`)

  // 2: B fells K2's: the world host A clears it in the ONE ledger, once; B reads it clear in A's ledger
  const a0 = (await cleanOf(a)).filter(k => k === K2.id).length
  ok(a0 === 0, `2. before: K2 is grey in A's save (${a0})`)
  // the last blow as a round in B's sim (the page's fell() hook hurts it outside the frame, and the frame's event reset eats its fall)
  const blown = await poll(async () => b.evaluate((id: string) => { const c = (window as any).__ather.combat(), h = c.champ; if (!h || h.nodeId !== id) return true; if (h.by !== undefined) return false
    h.bar = 2; h.hp = 1; if (h.state === 'rise' || h.state === 'submerge' || h.state === 'home') return false; c.rounds.push({ x: h.x + 1.8, y: h.y + 1.7, z: h.z, vx: -50, vy: 0, vz: 0, life: 1, dmg: 5, crit: 5 }); return false }, K2.id), 90000)
  ok(blown > 0, `2. B fells K2's champion with a round in its own sim (${blown.toFixed(1)} s; B ${await cs(b)})`)
  ok(await poll(async () => (await cleanOf(a)).includes(K2.id), 30000), `2. A (world host, ${Math.round(Math.hypot(K1.x - K2.x, K1.z - K2.z))} m off) cleared K2 in its ledger (A ${await cs(a)} / B sent ${(await fz(b))?.outSent})`)
  await sleep(8000)
  { const n = (await cleanOf(a)).filter(k => k === K2.id).length, t = (await fz(a))?.outTaken.filter(k => k === K2.id).length
    ok(n === 1 && t === 1 && ((await fz(b))?.outSent ?? 0) >= 1, `2. once: K2 ${n}x in A's save, taken ${t}x, 8 s on (the word was repeated)`) }
  ok(await poll(async () => b.evaluate((id: string) => { const l = (window as any).__guest?.ledger?.(); return !!l && JSON.stringify(l).includes(id) && !(window as any).__ather.wmNodes().find((k: any) => k.id === id)?.infected }, K2.id), 30000), '2. B reads K2 clear (A\'s re-sent ledger): cleared on both pages')
  ok((await fz(a))?.champ?.node === K1.id, '2. A\'s own champion (K1) still up through it')

  // 3: A's champion hurt; A closes; C takes it over through the book (three members: not the solo path)
  // M357 flip 12-02: the new champion (champ2, default) RE-GATHERS hp within its bar once unhit (CHAMP2.regatherWait, then
  // CHAMP2.regather hp/s), so 'unchanged' became 'carried': A holds it quiet (quietT), C must draw bar 1 at 300..300+regrowth, and
  // after the take-over C's run must keep that bar and hp (+ regrowth), never a fresh bar (the old assert pinned exactly 300).
  const grow = (s: number) => CHAMP2.regather * s + 1
  await a.evaluate(() => { const h = (window as any).__ather.combat().champ; h.bar = 1; h.hp = 300; h.quietT = -1e6 })
  ok(await poll(async () => { const fc = await fz(c); return fc?.champ?.by === IDA && fc.champ.bar === 1 && fc.champ.hp >= 300 && fc.champ.hp <= 300 + grow(1) }, 15000), `3. C draws A's at bar 1, hp 300 (+ <= ${grow(1)} re-gathered) (C ${await cs(c)})`)
  await a.evaluate(() => { const h = (window as any).__ather.combat().champ; h.bar = 1; h.hp = 300; h.quietT = -1e6 })
  const hp0 = (await fz(c))?.champ?.hp ?? 300, t0 = Date.now()
  await a.close()
  const took = await poll(async () => { const fc = await fz(c); return fc?.on && fc.champ?.node === K1.id && fc.champ.by === null && fc.ctook > 0 }, 40000)
  const fc3 = await fz(c)
  ok(took > 0, `3. A gone: C runs ${K1.id}'s champion in ${took.toFixed(1)} s, a book take-over (ctook ${fc3?.ctook}, bubbles still on: ${fc3?.on}) (C ${await cs(c)})`)
  { const lim = Math.max(hp0, 300) + grow((Date.now() - t0) / 1000)
    ok(fc3?.champ?.bar === 1 && fc3.champ.hp >= 300 && fc3.champ.hp <= lim, `3. its hp and bar carried: hp ${fc3?.champ?.hp} bar ${fc3?.champ?.bar} (was 300 / drawn ${hp0}, 1; <= ${Math.round(lim)} with re-gather)`) }
  ok(((await ev(c, '__zones', 'log')) as any[]).some(h => h.zone === Z1 && h.from === IDA && h.to === IDC), `3. C's book logs ${Z1} handed A -> C`)

  // 5 (M348 s5): the echo never re-raises: C's champion (taken from A) sinks home on C; then A's hand word (as relayed late, inside 12 s)
  // reaches C: C must NOT take it over again (ctook stays, no bar-1/hp-300 champion comes back). A fresh rise of K1 by C standing at it is
  // the game's own (bar 0, full health) and is allowed.
  const row = await c.evaluate(() => (window as any).__zones.sink())
  ok(Array.isArray(row) && row[0] === K1.id, `5. C's champion of ${K1.id} sinks home on C (row ${JSON.stringify(row)?.slice(0, 60)})`)
  ok(await poll(async () => ((await fz(c)) as any)?.tomb?.includes(K1.id), 5000) > 0, `5. C marks ${K1.id} done here (tomb ${JSON.stringify(((await fz(c)) as any)?.tomb)})`)
  await c.evaluate((from: string, r: unknown) => (window as any).__zones.hear(from, r), IDA, row)
  await sleep(4000)
  { const f5 = await fz(c)
    ok(f5?.ctook === fc3?.ctook && !(f5?.champ?.bar === 1 && f5?.champ?.hp === 300), `5. A's late hand is not taken over: ctook ${f5?.ctook} (was ${fc3?.ctook}), champ ${JSON.stringify(f5?.champ)}`) }
} catch (e) { ok(false, `threw: ${String(e).slice(0, 300)}`) }
for (const ctx of br.browserContexts()) if (ctx !== br.defaultBrowserContext()) await ctx.close().catch(() => {})   // legs 1-5's pages gone before leg 6

// 6 (M348 s6): two champions at once on ONE owner (`--no6` skips it: it needs two grey nodes in neighbouring zones within 180 m)
if (!process.argv.includes('--no6')) try {
  const ID2 = { a: rid('p_a2'), b: rid('p_b2'), c: rid('p_c2') }
  const a = await open('A2', ID2.a, CODE2), b = await open('B2', ID2.b, CODE2), c = await open('C2', ID2.c, CODE2)
  await load(a, true); await wilds(a); await sleep(3000)
  // M446 s24: since M445 s2 the Wilds start CLEAR (grey only creeps out of a city's uncleared districts) and Greg's tile is ring/camp
  // ground, so a fresh party's ledger held 4 grey nodes and no neighbouring-zone pair (1207-155933). SETUP (as m156-host-wilds s4,
  // solo-fight): the pair is the nearest two WILDS nodes on any tile (wmNodes('*')) in zones that share an edge within 180 m that the
  // GAME greys on A2 = the world host (wmGrey = greyAt; ring ground refuses). Zones by the game's own rule (zone-owner zoneAt), read
  // back from the page for the pair. Same asserts.
  const wm400 = (p: Page) => p.evaluate(() => (window as any).__ather.wmNodes('*', 400)) as Promise<any[]>
  const cand = (await wm400(a)).filter(k => kindOf(k.id) === 'wilds')
  const pairs: { p: any; q: any; d: number }[] = []
  for (let i = 0; i < cand.length; i++) for (let j = i + 1; j < cand.length; j++) {
    const p = cand[i], q = cand[j], zp = zoneAt(p.x, p.z), zq = zoneAt(q.x, q.z), d = Math.hypot(p.x - q.x, p.z - q.z)
    if (d <= 180 && Math.abs(zp.gi - zq.gi) + Math.abs(zp.gj - zq.gj) === 1) pairs.push({ p, q, d })
  }
  pairs.sort((x, y) => x.d - y.d)
  const greyOn = async (k: any) => k.infected || !!(await a.evaluate((i: string) => (window as any).__ather.wmGrey(i), k.id))
  let best: { K1: any; K3: any; S: { x: number; z: number }; d: number } | null = null
  for (const { p, q, d } of pairs.slice(0, 12)) {
    if (!(await greyOn(p)) || !(await greyOn(q))) continue
    await sleep(800)
    const now = (await wm400(a)), gp = now.find(k => k.id === p.id), gq = now.find(k => k.id === q.id)
    if (!gp?.infected || !gq?.infected) continue
    const zp = (await zoneAtP(a, p.x, p.z)).split(',').map(Number), zq = (await zoneAtP(a, q.x, q.z)).split(',').map(Number)
    if (Math.abs(zp[0] - zq[0]) + Math.abs(zp[1] - zq[1]) !== 1) continue
    // the seam spot: on the shared edge, between the two nodes (A2 is within ZONE_MARGIN of both zones there)
    const S = zp[0] !== zq[0] ? { x: Math.max(zp[0], zq[0]) * 200 - 500, z: (p.z + q.z) / 2 } : { x: (p.x + q.x) / 2, z: Math.max(zp[1], zq[1]) * 200 - 500 }
    best = { K1: p, K3: q, S, d }; break
  }
  if (!best) console.log(`   ${cand.length} wilds candidates, ${pairs.length} neighbouring-zone pairs within 180 m, none greyed by the game`)
  ok(!!best, `6. two grey nodes in neighbouring zones within 180 m (${best ? `${best.K1.id} ${best.K3.id} ${Math.round(best.d)} m, seam ${Math.round(best.S.x)},${Math.round(best.S.z)}` : 'none'})`)
  if (!best) throw new Error('no pair for leg 6')
  const { K1, K3, S } = best, Z1 = await zoneAtP(a, K1.x, K1.z), Z3 = await zoneAtP(a, K3.x, K3.z)
  // M446 s24 (edesk 1208-201718: A2 tp'd onto the seam line itself stood strictly in ONE zone and owned only it; stepOwners claims a
  // zone only for a member standing IN it, then keeps it while they stay within ZONE_MARGIN): 'first in' = A2 stands 10 m inside
  // K3's zone until it owns it, then steps 20 m across the seam into K1's (10 m past the edge, inside the 30 m margin)
  { const ax = zoneAt(K1.x, K1.z).gi !== zoneAt(K3.x, K3.z).gi, side = (k: { x: number; z: number }) => Math.sign(ax ? k.x - S.x : k.z - S.z) || 1
    const at = (k: { x: number; z: number }) => ax ? { x: S.x + side(k) * 10, z: S.z } : { x: S.x, z: S.z + side(k) * 10 }
    const p3 = at(K3), p1 = at(K1)
    await near(a, p3.x, p3.z)
    await poll(async () => (await owners(a))?.[Z3] === ID2.a, 30000)
    await a.evaluate((x: number, z: number) => (window as any).__ather.tp(x, z), p1.x, p1.z); await tough(a); await sleep(1500) }
  ok(await poll(async () => { const o = await owners(a); return o?.[Z1] === ID2.a && o?.[Z3] === ID2.a }, 30000), `6. A2 on the seam owns both ${Z1} and ${Z3} (${await show(a)})`)
  await load(c, true); await wilds(c); await near(c, K1.x + 4, K1.z + 4)
  await load(b, true); await wilds(b); await near(b, K3.x + 4, K3.z + 4)
  ok(await met(a, b, ID2.a, ID2.b) && await met(a, c, ID2.a, ID2.c), '6. A2, B2, C2 together in the Wilds')
  console.log(`   frames: A2 ${await raf(a)} | B2 ${await raf(b)} | C2 ${await raf(c)}`)
  ok(await poll(async () => { const o = await owners(b); return o?.[Z1] === ID2.a && o?.[Z3] === ID2.a }, 30000), `6. B2's book: A2 owns both (${await show(b)})`)
  type All = { node: string; by: string | null; bar: number; hp: number; state: string }[]
  const all = async (p: Page) => (((await fz(p)) as any)?.all ?? []) as All
  const two = async () => { const l = await all(a); return l.length === 2 && l.every(x => x.by === null) && l.some(x => x.node === K1.id) && l.some(x => x.node === K3.id) }
  const up = await poll(two, 120000)
  ok(up > 0, `6. A2 runs BOTH champions at once (${K1.id}, ${K3.id}) in ${up.toFixed(1)} s (A2 all ${JSON.stringify(await all(a))})`)
  { const dd = Math.hypot(K1.x - K3.x, K1.z - K3.z), f = Math.min(45, dd / 2) / dd   // B2 steps toward K1, still inside K3's 55 m leash
    await b.evaluate((x: number, z: number) => (window as any).__ather.tp(x, z), K3.x + (K1.x - K3.x) * f, K3.z + (K1.z - K3.z) * f); await tough(b) }
  ok(await poll(async () => { const l = await all(b); return l.some(x => x.node === K1.id && x.by === ID2.a) && l.some(x => x.node === K3.id && x.by === ID2.a) }, 30000), `6. B2 draws both as A2's (B2 all ${JSON.stringify(await all(b))})`)
  ok(await poll(async () => (await all(c)).some(x => x.node === K1.id && x.by === ID2.a), 30000), `6. C2 draws A2's ${K1.id} (C2 all ${JSON.stringify(await all(c))})`)
  // a hit from B2 on K3's champion (a round in B2's sim at the one it draws) lands on K3 in A2's sim; K1's hp unchanged
  // M446 s24: 'the other's hp unchanged' was k1.hp === 400 (and K3 < 400), written 12-01 before the M357 champ2 flip; a champ2
  // champion FEEDS while quiet (champion.ts: rooted +CHAMP2.feed hp/s after 1 s quiet, else +regather) up to a bar that grows with
  // the mates near it, so an unhit K1 climbed (edesk 1208-201718: K1 445) and K3 fed past 400 before the round (1208-202351: 403).
  // Same meaning, read for champ2: A2's hp of both is SAMPLED from the set on (feed only adds): K1 never goes down and never below
  // 400 = never hurt; K3 goes down = hurt. B2 first waits until it draws K3 up (not rising), THEN A2 sets both to 400 and the round
  // goes in. --mut-hit (the round into K1) must go red here.
  const fireAt = MUT_HIT ? K1.id : K3.id
  const upOnB = await poll(async () => b.evaluate((id: string) => { const C = (window as any).__ather.combat(), h = [C.champ, ...(C.champs ?? [])].find((x: any) => x?.nodeId === id)
    return !!h && h.state !== 'rise' && h.state !== 'submerge' && h.state !== 'home' }, fireAt), 60000)
  await a.evaluate(() => { for (const h of [(window as any).__ather.combat().champ, ...((window as any).__ather.combat().champs ?? [])]) if (h) h.hp = 400 })
  const k1s: number[] = [], k3s: number[] = []
  const sample = async () => { const l = await all(a), k3 = l.find(x => x.node === K3.id), k1 = l.find(x => x.node === K1.id); if (k1 && k3) { k1s.push(k1.hp); k3s.push(k3.hp) } }
  for (let i = 0; i < 3; i++) { await sample(); await sleep(300) }
  const fired = upOnB > 0 && await b.evaluate((id: string) => { const C = (window as any).__ather.combat(), h = [C.champ, ...(C.champs ?? [])].find((x: any) => x?.nodeId === id)
    if (!h) return false
    C.rounds.push({ x: h.x + 1.8, y: h.y + 1.7, z: h.z, vx: -50, vy: 0, vz: 0, life: 1, dmg: 37, crit: 37 }); return true }, fireAt)
  if (MUT_HIT) console.log(`   MUTATION --mut-hit applied: B2's round went into ${K1.id}, not ${K3.id} (leg 6's last assert must go red)`)
  ok(fired, `6. B2 puts a round into the ${fireAt} it draws (up on B2 in ${upOnB.toFixed(1)} s)`)
  const down = (l: number[]) => l.some((h, i) => i > 0 && h < l[i - 1])
  const hit = await poll(async () => { await sample(); return down(k3s) && k1s.length >= 9 }, 20000)
  const k1Hurt = down(k1s) || k1s.some(h => h < 400)
  ok(hit > 0 && !k1Hurt, `6. A2 applied it to ${K3.id} only (K3 hp ${k3s.map(Math.round).join(',')} · K1 hp ${k1s.map(Math.round).join(',')}; A2 all ${JSON.stringify(await all(a))})`)
} catch (e) { ok(false, `6. threw: ${String(e).slice(0, 300)}`) }
ok(errs.length === 0, `4. no page errors (${errs.slice(0, 3).join(' | ')})`)
await br.close()
console.log(fails ? `\n${fails} FAILED` : '\nALL PASS')
process.exit(fails ? 1 : 0)
