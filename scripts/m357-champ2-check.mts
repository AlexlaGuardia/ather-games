// BETA M357 s1: the reworked champion behind ?champ2=1 on prod, one page, solo: at a grey node its champion rises ROOTED in its
// column and stays there; hurt, it ROUSES (the tear), TEARS FREE and comes; it SHEDS crawlers (cap 5). --off: the flag off, no column.
//   npx tsx scripts/m357-champ2-check.mts [--url https://ather.games] [--off] [--bubbles]
// world-flagsync 12-01 --guest --bare-guest: H loads ?champ2=1&hollows2=1 (+ --bubbles), G loads the BARE url: G must run the party's
//   (H's) flags (window.__flags), see the champion rooted > tear > free with its crawlers small, and see a Hollow sink and rise (g5).
import puppeteer, { type Page } from 'puppeteer-core'
import { readFileSync } from 'node:fs'
import type { Network } from '../src/app/shimmer/open/ather/network'
import { GAME_DAY_MS } from '../src/app/shimmer/open/ather/nodes'
const flag = (n: string, d: string) => { const i = process.argv.indexOf(n); return i > 0 ? process.argv[i + 1] : d }
const url = flag('--url', 'https://ather.games'), Q = (process.argv.includes('--off') ? '' : '&champ2=1') + (process.argv.includes('--bubbles') ? '&bubbles=1' : '')   // --bubbles: under M348's zone owners
const sleep = (ms: number) => new Promise(r => setTimeout(r, ms))
let fails = 0
const ok = (c: unknown, m: string) => { console.log(`${c ? '✓' : '✗'} ${m}`); if (!c) fails++ }
const errs: string[] = []
const BARE = process.argv.includes('--bare-guest'), QH = Q + (BARE ? '&hollows2=1' : '')   // world-flagsync: the host's url
const GUEST = process.argv.includes('--guest') || BARE   // M357 s2: a 2-page party: the runner's champion as the GUEST draws it
const CODE = GUEST ? 'HC' + Math.random().toString(36).slice(2, 7).toUpperCase().replace(/[^A-Z2-9]/g, 'X') : ''
const rid = (p: string) => p + Math.random().toString(36).slice(2, 8), IDH = rid('p_zz'), IDN = rid('p_mm'), IDX = rid('p_aa')
const br = await puppeteer.launch({ protocolTimeout: 300000, executablePath: process.env.CHROME ?? '/usr/bin/chromium-browser', args: ['--no-sandbox', '--disable-dev-shm-usage', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--disable-background-timer-throttling', '--disable-backgrounding-occluded-windows', '--disable-renderer-backgrounding'] })
const poll = async (fn: () => Promise<unknown>, ms: number) => { const t = Date.now(); while (Date.now() - t < ms) { if (await fn().catch(() => false)) return (Date.now() - t) / 1000 + 0.01; await sleep(300) } return 0 }
const ev = (p: Page, obj: string, f: string) => p.evaluate((o: string, k: string) => (window as any)[o]?.[k]?.(), obj, f) as Promise<any>
async function open(tag: string, id: string, seed: Record<string, unknown>, party = CODE): Promise<Page> {
  const p = await (await br.createBrowserContext()).newPage()
  await p.setViewport({ width: 1280, height: 800, deviceScaleFactor: 0.4 })   // M305 desktop layout; DPR 0.4 kept: two swiftshader pages must stay cheap
  p.on('pageerror', e => errs.push(`${tag}: ${String(e).slice(0, 180)}`))
  await p.evaluateOnNewDocument('window.__name = (f) => f')
  await p.evaluateOnNewDocument((c: string, id: string, s: string) => {
    if (location.protocol !== 'https:') return   // about:blank
    { const f = window.fetch.bind(window); window.fetch = (u, i) => ((i?.method ?? 'GET').toUpperCase() !== 'GET' && /save|garden|owner/.test(String(u))) ? Promise.resolve(new Response('{}', { status: 200 })) : f(u, i) }
    if (sessionStorage.getItem('m357h')) return; sessionStorage.setItem('m357h', '1')
    localStorage.setItem('ather:shimmer:birthRune', 'star'); if (c) localStorage.setItem('ather:mp:party', c); localStorage.setItem('ather:mp:id', id)
    for (const [k, v] of Object.entries(JSON.parse(s))) localStorage.setItem(k, JSON.stringify(v))
  }, party, id, JSON.stringify(seed))
  return p
}
const load = async (p: Page, q = Q) => {
  await p.goto(`${url}/shimmer/open/ather?hour=13${q}`, { waitUntil: 'load', timeout: 240000 })
  await p.waitForFunction(() => !!(window as any).__ather?.zone && !!(window as any).__ather?.wmNodes && !!(window as any).__mp && !!(window as any).__lobby, { timeout: 240000, polling: 1000 })
  await sleep(2500)
}
const wilds = async (p: Page) => { for (let i = 0; i < 30 && (await ev(p, '__ather', 'zone')) !== 'wilds'; i++) {
  await p.evaluate(() => (window as any).__ather.travel({ kind: 'waymark', w: { id: 'greg', tile: 'first-wilds', x: -300, y: 0, z: 300, biome: 2, made: 0 } }))
  await p.waitForFunction(() => (window as any).__ather.zone() === 'wilds', { timeout: 15000, polling: 1000 }).catch(() => {}) } }
/** the clear nodes of the tile both stand in, as the PAGE reads them */
type Ch = { node: string; bar: number; hp: number; state: string; x: number; y: number; z: number; remote: boolean } | null

const tough = (p: Page) => p.evaluate(() => { const k = (window as any).__ather.combat().keeper; k.maxHp = 1e6; k.hp = 1e6 })
const near = async (p: Page, x: number, z: number) => { await p.evaluate((x: number, z: number) => (window as any).__ather.wmGoto(x, z), x, z)
  await poll(() => p.evaluate((x: number, z: number) => { const s = (window as any).__ather.state?.(); return s && Math.hypot(s.px - x, s.pz - z) < 60 }, x, z), 30000); await sleep(1500)
  await p.evaluate((x: number, z: number) => (window as any).__ather.tp(x, z), x, z); await tough(p) }
type C2 = { node: string; bar: number; hp: number; state: string; x: number; z: number; nx: number; nz: number; root?: number; tearing?: boolean; flag: boolean } | null
const champ = (p: Page) => p.evaluate(() => { const c = (window as any).__ather?.combat?.(), h = c?.champ; return h ? { node: h.nodeId, bar: h.bar, hp: Math.round(h.hp), state: h.state, x: h.x, z: h.z, nx: h.nx, nz: h.nz, root: h.root, tearing: !!h.tearing, flag: !!c.champ2 } : null }) as Promise<C2>

/** M357 s2 --guest: H and G in one party at a grey node. Whoever runs the champion (not remote), the other is shown it: G (the guest)
 *  must see it ROOTED (root 1 on its page, so the column is drawn), the PARTY bar (2 engaged: bigger than the solo 2000), the TEAR,
 *  then FREE, and its CRAWLERS marked (drawn small) by the ids on the champion row. */
const who = (p: Page) => p.evaluate(() => { const c = (window as any).__ather?.combat?.(), h = c?.champ; return h ? { node: h.nodeId, remote: c.bubbles ? h.by !== undefined : !!c.remote, root: h.root, tearing: !!h.tearing, party: h.party, hp: Math.round(h.hp), kids: (h.kids ?? []).length, shed: c.hollows.filter((x: any) => x.shed === h.nodeId && x.hp > 0).length, flag: !!c.champ2 } : null })
const logger = (p: Page) => p.evaluate(() => { const w = window as any; w.__c2 = { log: [] as string[], crawl: new Set<number>(), maxParty: 0 }; let was = ''; setInterval(() => { const c = w.__ather?.combat?.(), q = c?.champ; if (!q) return
  const k = (q.root === 1 ? 'rooted' : q.root === 0 ? 'free' : 'noroot') + (q.tearing ? '+tear' : ''); if (k !== was) { was = k; w.__c2.log.push(k) }
  w.__c2.maxParty = Math.max(w.__c2.maxParty, q.party ?? 0); for (const x of c.hollows) if (x.shed === q.nodeId && x.hp > 0) w.__c2.crawl.add(x.id) }, 40) })
async function guestLeg(base: Record<string, unknown>, rule: Record<string, unknown>) {
  const map = { 'ather.spreadmap.v1': { v: 1, seen: {}, first: true, grey: {}, rule } }
  const h = await open('H', IDH, { ...base, ...map }), g = await open('G', IDN, { ...base, ...map })
  await load(h, QH); await wilds(h); await load(g, BARE ? '' : Q); await wilds(g); await sleep(3000)
  const met = await poll(async () => (await ev(h, '__mp', 'peers'))?.some((q: any) => q.id === IDN) && (await ev(g, '__mp', 'peers'))?.some((q: any) => q.id === IDH), 90000)
  ok(met, 'g0. H and G in the Wilds, one party')
  if (BARE) {   // world-flagsync: the bare page runs the party starter's flags; the host runs its own url
    const fl = (p: Page) => p.evaluate(() => (window as any).__flags?.()) as Promise<any>
    const want = { champ2: true, hollows2: true, bubbles: Q.includes('bubbles=1') }
    const on = (f: any) => f && f.champ2 === want.champ2 && f.hollows2 === want.hollows2 && f.bubbles === want.bubbles
    ok(await poll(async () => on(await fl(g)) && (await fl(g)).from === 'host', 30000), `gF. the BARE guest runs the host's flags (${JSON.stringify(await fl(g))})`)
    { const f = await fl(g); ok(f && !f.local.champ2 && !f.local.hollows2 && !f.local.bubbles, 'gF. ...while its own url has none') }
    { const f = await fl(h); ok(on(f) && f.from === 'url' && f.said > 0, `gF. the host runs its own url and said it (${JSON.stringify(f)})`) }
    ok(await g.evaluate(() => { const c = (window as any).__ather.combat(); return !!c.champ2 && !!c.hollows2 }), 'gF. the guest\'s fight has champ2 + hollows2 set')
  }
  const wm = (await ev(h, '__ather', 'wmNodes')) as any[], me = await h.evaluate(() => { const s = (window as any).__ather.state(); return { x: s.px, z: s.pz } })
  const K = wm.filter(k => k.infected && k.d > 60 && Math.abs(k.x - me.x) < 400 && Math.abs(k.z - me.z) < 400).sort((a, b) => a.d - b.d)[0]
  ok(K, `g0. a grey node (${K?.id} @ ${Math.round(K?.d)} m)`); if (!K) throw new Error('no node')
  await logger(h); await logger(g)
  await near(h, K.x, K.z + 13); await near(g, K.x + 5, K.z + 13)
  ok(await poll(async () => (await who(h))?.node === K.id && (await who(g))?.node === K.id, 90000), `g1. both see K's champion (H ${JSON.stringify(await who(h))} G ${JSON.stringify(await who(g))})`)
  await poll(async () => (await who(h))?.remote !== (await who(g))?.remote, 30000)
  const hr = (await who(h))!.remote, R = hr ? g : h, G = hr ? h : g
  ok((await who(R))?.remote === false && (await who(G))?.remote === true, `g1. one runner (${hr ? 'G' : 'H'}), the other shown it`)
  ok(await poll(async () => { await tough(G); await tough(R); const q = await who(G); return q?.root === 1 && q.party === 2 }, 45000), `g2. the GUEST sees it ROOTED, party 2 (${JSON.stringify(await who(G))})`)
  { const q = await who(R); ok(q && q.party === 2 && q.hp > 2000, `g2. the runner's bar grew for the duo (party ${q?.party}, hp ${q?.hp} > the solo 2000)`) }
  const shoot = () => R.evaluate(() => { const c = (window as any).__ather.combat(), q = c.champ; if (!q) return; for (let i = 0; i < 3; i++) c.rounds.push({ x: q.x + 2.2, y: q.y + 2.3, z: q.z, vx: -60, vy: 0, vz: 0, life: 0.5, dmg: 90, crit: 90 }) })
  // hurt it until it rouses (the tear's tell), then STOP and let the tear land (a duo's burst through the tell is the unit test's)
  ok(await poll(async () => { await tough(R); await tough(G); await shoot(); const q = await who(R); return q?.tearing || q?.root === 0 }, 90000), `g3. hurt on the runner: it ROUSES (${JSON.stringify(await who(R))})`)
  ok(await poll(async () => { await tough(R); await tough(G); return (await who(G))?.root === 0 }, 30000), `g3. the guest sees it TORN FREE (${JSON.stringify(await who(G))})`)
  for (let i = 0; i < 8; i++) { await tough(R); await tough(G); await shoot(); await sleep(600) }
  const rl = await R.evaluate(() => { const w = (window as any).__c2; return { log: w.log, crawl: w.crawl.size } }), gl = await G.evaluate(() => { const w = (window as any).__c2; return { log: w.log, crawl: w.crawl.size, maxParty: w.maxParty } })
  console.log('   runner:', rl.log.join(' > '), '| guest:', gl.log.join(' > '))
  ok(gl.log.some((s: string) => s === 'rooted+tear'), `g3. the guest saw the TEAR (its ring) on the wire (${gl.log.join(' > ')})`)
  ok(gl.log.indexOf('rooted') >= 0 && gl.log.indexOf('free') > gl.log.indexOf('rooted'), 'g3. guest: rooted > free, in that order')
  ok(rl.crawl > 0 && gl.crawl > 0, `g4. crawlers: runner shed ${rl.crawl}, the guest marked ${gl.crawl} small`)
  await G.screenshot({ path: '/tmp/m357-champ2-guest.png' }).catch(() => {})
  if (BARE) {   // g5 (M358 on the bare page): a walker 30 m off the runner's keeper sinks and rises; the BARE page sees it go under
    let rec: any = null
    for (let tryN = 1; tryN <= 3 && !rec?.under; tryN++) {
      const id = await R.evaluate(() => { const A = (window as any).__ather, C = A.combat(); A.spawn(0, -30, 'shambler'); const h = C.hollows[C.hollows.length - 1]; h.state = 'chase'; h.pack = undefined; return h.id })
      rec = await g.evaluate((id: number) => new Promise(res => { const C = (window as any).__ather.combat(), t0 = performance.now(), r: any = { seen: false, deep: 0, under: false }
        const iv = setInterval(() => { const h = C.hollows.find((q: any) => q.id === id); if (h) { r.seen = true; r.deep = Math.max(r.deep, h.sink ?? 0); if ((h.sink ?? 0) > 0.8) r.under = true }
          if (r.under || performance.now() - t0 > 15000) { clearInterval(iv); res(r) } }, 30) }), id)
      console.log(`   bare-page rise try ${tryN}: ${JSON.stringify(rec)}`)
    }
    ok(rec?.under, `g5. the BARE page sees a Hollow sink to rise (deepest ${rec?.deep} m; want > 0.8)`)
    await g.screenshot({ path: '/tmp/m357-bare-guest.png' }).catch(() => {})
  }
}

try {
  const now = Date.now()
  const rule = { seed: 7, day: Math.floor(now / GAME_DAY_MS) + 1, since: now }
  const base = { 'open.works.v1': { v: 1, rooms: [], chests: [], pieces: [] }, 'open.tutorial.v1': { v: 1, live: false, greg: { welcome: true, moglins: true, spirits: true, wilds: true }, heard: ['otto', 'tess', 'bonn', 'fennel'], gifts: ['grimoire', 'spike', 'pruner', 'seeds', 'bait', 'rinquest'], owned: true } }
  if (GUEST) await guestLeg(base, rule)
  else {
  const h = await open('H', rid('p_zz'), { ...base, 'ather.spreadmap.v1': { v: 1, seen: {}, first: true, grey: {}, rule } }, '')
  await load(h); await wilds(h); await sleep(3000)
  const wm = (await ev(h, '__ather', 'wmNodes')) as any[], me = await h.evaluate(() => { const s = (window as any).__ather.state(); return { x: s.px, z: s.pz } })
  const K = wm.filter(k => k.infected && k.d > 60 && Math.abs(k.x - me.x) < 400 && Math.abs(k.z - me.z) < 400).sort((a, b) => a.d - b.d)[0]
  ok(K, `0. a grey node to stand at (${K?.id} @ ${Math.round(K?.d)} m)`); if (!K) throw new Error('no node')
  await h.evaluate(() => { const w = window as any; w.__c2 = { log: [] as string[], crawl: new Set<number>(), maxLive: 0 }; let was = ''; setInterval(() => { const c = w.__ather?.combat?.(), q = c?.champ; if (!q) return
    const k = (q.root === 1 ? 'rooted' : q.root === 0 ? 'free' : 'noroot') + (q.tearing ? '+tear' : '') + ' ' + q.state; if (k !== was) { was = k; w.__c2.log.push(k) }
    const mine = c.hollows.filter((x: any) => x.shed === q.nodeId && x.hp > 0); for (const x of mine) w.__c2.crawl.add(x.id); w.__c2.maxLive = Math.max(w.__c2.maxLive, mine.length) }, 50) })
  await near(h, K.x, K.z + 13)
  ok(await poll(async () => (await champ(h))?.node === K.id, 90000), `1. its champion rises (${JSON.stringify(await champ(h))})`)
  await poll(async () => (await champ(h))?.state !== 'rise', 30000)
  const c0 = await champ(h)
  if (!Q.includes('champ2')) { ok(c0 && !c0.flag && c0.root === undefined, `off: no flag, no column (${JSON.stringify(c0)})`) }
  else {
    ok(c0?.flag && c0.root === 1, `2. ?champ2=1: it stands ROOTED in its column (${JSON.stringify(c0)})`)
    await h.evaluate(() => (window as any).__ather.tp((window as any).__ather.state().px, (window as any).__ather.state().pz))   // hold still 13 m off
    await sleep(6000); const c1 = await champ(h)
    ok(c1 && c1.root === 1 && Math.hypot(c1.x - c1.nx, c1.z - c1.nz) < 0.5, `2. 6 s later, 13 m off: still in the column (${c1 && Math.hypot(c1.x - c1.nx, c1.z - c1.nz).toFixed(2)} m from it)`)
    // 3: hurt it (rounds put in the sim, as m156's blow) until it rouses
    const shoot = () => h.evaluate(() => { const c = (window as any).__ather.combat(), q = c.champ; if (!q) return; for (let i = 0; i < 3; i++) c.rounds.push({ x: q.x + 2.2, y: q.y + 2.3, z: q.z, vx: -60, vy: 0, vz: 0, life: 0.5, dmg: 90, crit: 90 }) })
    ok(await poll(async () => { await tough(h); await shoot(); const q = await champ(h); return q?.tearing || q?.root === 0 }, 60000), `3. hurt, it ROUSES: the tear winds up (${JSON.stringify(await champ(h))})`)
    ok(await poll(async () => { await tough(h); return (await champ(h))?.root === 0 }, 10000), '4. it TEARS FREE (root 0)')
    // a swiftshader page steps the sim slowly (frames are clamped), so wait on the distance, not on a clock (edesk 12-01: 0.0 m after a 4 s sleep)
    const tf = await poll(async () => { await tough(h); const q = await champ(h); return q && Math.hypot(q.x - q.nx, q.z - q.nz) > 2 }, 45000), f1 = await champ(h)
    ok(tf, `4. torn free it comes off the column (${f1 && Math.hypot(f1.x - f1.nx, f1.z - f1.nz).toFixed(1)} m in ${tf.toFixed(1)} s)`)
    for (let i = 0; i < 6; i++) { await tough(h); await shoot(); await sleep(600) }
    const r = await h.evaluate(() => { const w = (window as any).__c2; return { log: w.log, crawl: w.crawl.size, maxLive: w.maxLive } })
    console.log('   states:', r.log.join(' > '))
    ok(r.crawl > 0 && r.maxLive <= 5, `5. it SHEDS crawlers (${r.crawl} took, at most ${r.maxLive} up at once, cap 5)`)
    ok(r.log.some((s: string) => s.startsWith('rooted')) && r.log.some((s: string) => s.includes('+tear')) && r.log.some((s: string) => s.startsWith('free')), '6. rooted > tear > free, in that order seen')
    await h.screenshot({ path: '/tmp/m357-champ2.png' }).catch(() => {})
  }
  }
  ok(errs.length === 0, `7. page errors: ${errs.length} ${errs.join(' | ')}`)
} catch (e) { ok(false, `error: ${String(e).slice(0, 300)}`) } finally { await br.close() }
console.log(fails ? `FAIL (${fails})` : 'PASS'); process.exit(fails ? 1 : 0)
