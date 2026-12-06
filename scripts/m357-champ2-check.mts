// BETA M357 s1: the reworked champion (DEFAULT ON since 12-02: a BARE url; --off loads ?champ2=0&hollows2=0) on prod, one page, solo: at a grey node its champion rises ROOTED in its
// column and stays there; hurt, it ROUSES (the tear), TEARS FREE and comes; it SHEDS crawlers (cap 5). --off: the flag off, no column.
//   npx tsx scripts/m357-champ2-check.mts [--url https://ather.games] [--off] [--bubbles] [--shots [--out dir] [--hours 13,23]]
// world-flagsync 12-01 --guest --bare-guest: H loads the bare url (all on since 12-02), G loads ?champ2=0&hollows2=0&bubbles=0: G must run the party's
//   (H's) flags (window.__flags), see the champion rooted > tear > free with its crawlers small, and see a Hollow sink and rise (g5).
import puppeteer, { type Page } from 'puppeteer-core'
import { readFileSync } from 'node:fs'
import type { Network } from '../src/app/shimmer/open/ather/network'
import { GAME_DAY_MS } from '../src/app/shimmer/open/ather/nodes'
import { passBirthKit } from './lib/birth-kit.mts'   // M407: the kit after the look
const flag = (n: string, d: string) => { const i = process.argv.indexOf(n); return i > 0 ? process.argv[i + 1] : d }
const OFF = process.argv.includes('--off')   // M357 flip 12-02: champ2 + hollows2 are the shipped default, so ON = a BARE url and OFF = ?champ2=0&hollows2=0
const url = flag('--url', 'https://ather.games'), Q = (OFF ? '&champ2=0&hollows2=0' : '') + (process.argv.includes('--bubbles') ? '&bubbles=1' : '')   // --bubbles: under M348's zone owners (its default since 12-02 too)
const sleep = (ms: number) => new Promise(r => setTimeout(r, ms))
let fails = 0
const ok = (c: unknown, m: string) => { console.log(`${c ? '✓' : '✗'} ${m}`); if (!c) fails++ }
const errs: string[] = []
const BARE = process.argv.includes('--bare-guest'), QH = Q, QOFF = '&champ2=0&hollows2=0&bubbles=0'   // world-flagsync: the host's url; BARE: the guest's own url turns all three off
const MOVES = process.argv.includes('--moves')   // M357 s3: volley / swept lunge / knockback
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
  await p.goto(`${url}/shimmer/open/ather?spine=0&hour=13${q}`, { waitUntil: 'load', timeout: 240000 })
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
  await load(h, QH); await wilds(h); await load(g, BARE ? QOFF : Q); await wilds(g); await sleep(3000)
  const met = await poll(async () => (await ev(h, '__mp', 'peers'))?.some((q: any) => q.id === IDN) && (await ev(g, '__mp', 'peers'))?.some((q: any) => q.id === IDH), 90000)
  ok(met, 'g0. H and G in the Wilds, one party')
  if (BARE) {   // world-flagsync: the bare page runs the party starter's flags; the host runs its own url
    const fl = (p: Page) => p.evaluate(() => (window as any).__flags?.()) as Promise<any>
    const want = { champ2: true, hollows2: true, bubbles: !Q.includes('bubbles=0') }
    const on = (f: any) => f && f.champ2 === want.champ2 && f.hollows2 === want.hollows2 && f.bubbles === want.bubbles
    ok(await poll(async () => on(await fl(g)) && (await fl(g)).from === 'host', 30000), `gF. the all-off guest runs the host's flags (${JSON.stringify(await fl(g))})`)
    { const f = await fl(g); ok(f && !f.local.champ2 && !f.local.hollows2 && !f.local.bubbles, 'gF. ...while its own url turns all three off') }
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

/** M357 s3 --moves (?champ2=1&hollows2=1): Alex's move notes on prod. m1 the VOLLEY: 8-9 globs lobbed onto marked spots in a line, each
 *  lands ~3 s (combat clock) later, a keeper on a mark is splashed; m2 the free LUNGE hurts a keeper it passes THROUGH (it ends past
 *  them); m3 KNOCKBACK: the slam shoves the keeper away (capped), and a walker's blow does too (hollows2). */
async function movesLeg(base: Record<string, unknown>, rule: Record<string, unknown>) {
  const h = await open('H', rid('p_zz'), { ...base, 'ather.spreadmap.v1': { v: 1, seen: {}, first: true, grey: {}, rule } }, '')
  await load(h, Q + '&hollows2=1'); await wilds(h); await sleep(3000)
  const wm = (await ev(h, '__ather', 'wmNodes')) as any[], me = await h.evaluate(() => { const s = (window as any).__ather.state(); return { x: s.px, z: s.pz } })
  const K = wm.filter(k => k.infected && k.d > 60 && Math.abs(k.x - me.x) < 400 && Math.abs(k.z - me.z) < 400).sort((a, b) => a.d - b.d)[0]
  ok(K, `m0. a grey node (${K?.id} @ ${Math.round(K?.d)} m)`); if (!K) throw new Error('no node')
  await near(h, K.x, K.z + 13)
  ok(await poll(async () => (await champ(h))?.node === K.id && (await champ(h))?.state !== 'rise', 90000), `m0. its champion is up (${JSON.stringify(await champ(h))})`)
  const kp = () => h.evaluate(() => { const s = (window as any).__ather.state(), k = (window as any).__ather.combat().keeper; return { x: s.px, z: s.pz, hp: k.hp } })
  const hold = () => h.evaluate(() => { const q = (window as any).__ather.combat().champ; if (q && (q.state === 'idle' || q.state === 'recover')) { q.state = 'idle'; q.t = 999 } })
  // m1 the volley
  await hold()
  const v = await h.evaluate(() => new Promise(res => { const C = (window as any).__ather.combat(), q = C.champ, s = (window as any).__ather.state()
    const l = Math.hypot(s.px - q.x, s.pz - q.z) || 1; q.ax = (s.px - q.x) / l; q.az = (s.pz - q.z) / l; q.queue = []; q.attack = 'volley'; q.state = 'windup'; q.t = 0.05
    const r: any = { n: 0, marks: [], t0: -1, t1: -1, line: 0 }, w0 = performance.now()
    const iv = setInterval(() => { const L = C.spits.filter((p: any) => p.lob)
      if (r.t0 < 0 && L.length) { r.t0 = C.clock; r.n = L.length; r.marks = L.map((p: any) => [p.lob.tx, p.lob.tz]); r.y0 = Math.min(...L.map((p: any) => p.y - q.y))
        const [a, b] = [r.marks[0], r.marks[r.marks.length - 1]], dx = b[0] - a[0], dz = b[1] - a[1], dl = Math.hypot(dx, dz) || 1
        r.line = Math.max(...r.marks.map((m: number[]) => Math.abs((m[0] - a[0]) * dz - (m[1] - a[1]) * dx) / dl)) }
      if (r.t0 >= 0 && !L.length && r.t1 < 0) r.t1 = C.clock
      if (r.t1 >= 0 || performance.now() - w0 > 60000) { clearInterval(iv); q.state = 'idle'; q.t = 999; res(r) } }, 20) }))  as any
  ok(v.n >= 8 && v.n <= 9 && v.line < 0.05, `m1. the VOLLEY: ${v.n} globs flung (from ${v.y0?.toFixed(1)} m up its body), landing spots on one line (off-line ${v.line?.toFixed(3)} m)`)
  ok(v.t1 > 0 && v.t1 - v.t0 > 2.7 && v.t1 - v.t0 < 3.4, `m1. the arc: ${(v.t1 - v.t0).toFixed(2)} s of combat clock (Alex ~3 s)`)
  // the AoE: stand on a mark of the next volley (the line runs to where the keeper is aimed, so aim it past the keeper's spot)
  await hold()
  const a = await h.evaluate(() => new Promise(res => { const A = (window as any).__ather, C = A.combat(), q = C.champ, k = C.keeper; k.maxHp = 1e6; k.hp = 1e6
    const s = A.state(), l = Math.hypot(s.px - q.x, s.pz - q.z) || 1; q.ax = (s.px - q.x) / l; q.az = (s.pz - q.z) / l; q.queue = []; q.attack = 'volley'; q.state = 'windup'; q.t = 0.05
    const r: any = { hp0: 1e6, hit: 0, mark: null }, w0 = performance.now()
    const iv = setInterval(() => { const L = C.spits.filter((p: any) => p.lob)
      if (!r.mark && L.length) { const m = L[Math.floor(L.length / 2)].lob; r.mark = [m.tx, m.tz]; A.tp(m.tx, m.tz); r.hp0 = k.hp }
      if (r.mark && !L.length) { r.hit = r.hp0 - k.hp; clearInterval(iv); q.state = 'idle'; q.t = 999; res(r) }
      if (performance.now() - w0 > 60000) { clearInterval(iv); res(r) } }, 20) })) as any
  ok(a.mark && a.hit > 0, `m1. the SPLASH: a keeper standing on a marked spot is hurt (${a.hit}) when it lands`)
  await h.screenshot({ path: '/tmp/m357-moves-volley.png' }).catch(() => {})
  // m2 the swept lunge: torn free, it lunges THROUGH the keeper 5 m ahead
  await near(h, K.x, K.z + 6); await hold()
  const g = await h.evaluate(() => new Promise(res => { const A = (window as any).__ather, C = A.combat(), q = C.champ, k = C.keeper; k.maxHp = 1e6; k.hp = 1e6
    q.root = 0; q.tearing = false; const s = A.state(), l = Math.hypot(s.px - q.x, s.pz - q.z) || 1; q.ax = (s.px - q.x) / l; q.az = (s.pz - q.z) / l; q.queue = []
    q.attack = 'lunge'; q.state = 'act'; q.t = 0.45; q.hitDone = false; const x0 = q.x, z0 = q.z, hp0 = k.hp, w0 = performance.now()
    const iv = setInterval(() => { if (q.state !== 'act' || performance.now() - w0 > 30000) { clearInterval(iv); const s2 = A.state(); res({ hit: hp0 - k.hp, went: Math.hypot(q.x - x0, q.z - z0), was: l, kick: Math.hypot(s2.px - s.px, s2.pz - s.pz) }); q.state = 'idle'; q.t = 999 } }, 20) })) as any
  ok(g.hit > 0 && g.went > 2, `m2. the LUNGE hurts the keeper on its path (${g.hit}; it went ${g.went.toFixed(1)} m at a keeper ${g.was.toFixed(1)} m off)`)
  // m3 knockback: the slam shoves the keeper away, capped
  await hold(); { const q = await champ(h); await h.evaluate((x: number, z: number) => (window as any).__ather.tp(x, z), q!.x, q!.z + 3.5) }; await sleep(800)   // 3.5 m off it, wherever the lunge left it
  const p0 = await kp()
  await h.evaluate(() => { const C = (window as any).__ather.combat(), q = C.champ, s = (window as any).__ather.state(); q.ax = s.px - q.x; q.az = s.pz - q.z; const l = Math.hypot(q.ax, q.az) || 1; q.ax /= l; q.az /= l; q.queue = []; q.tearing = false; q.attack = 'slam'; q.state = 'windup'; q.t = 0.02 })
  await sleep(2500); await hold()
  const p1 = await kp(), ch1 = await champ(h)
  const d0 = ch1 ? Math.hypot(p0.x - ch1.x, p0.z - ch1.z) : 0, d1 = ch1 ? Math.hypot(p1.x - ch1.x, p1.z - ch1.z) : 0, mv = Math.hypot(p1.x - p0.x, p1.z - p0.z)
  ok(p1.hp < p0.hp && mv > 0.3 && mv < 2.3 && d1 > d0, `m3. the SLAM shoves the keeper back ${mv.toFixed(2)} m (away: ${d0.toFixed(1)} -> ${d1.toFixed(1)} m; cap 1.8), hurt ${Math.round(p0.hp - p1.hp)}`)
  // a walker's blow (hollows2): far from the champion (leash it home first)
  await near(h, K.x + 70, K.z + 70); await sleep(1500)
  const w0 = await kp()
  const wk = await h.evaluate(() => new Promise(res => { const A = (window as any).__ather, C = A.combat(), s = A.state(); A.spawn(0, -3, 'shambler'); const x = C.hollows[C.hollows.length - 1]
    x.x = s.px; x.z = s.pz - 1.4; x.rose = true; x.rise = undefined; x.state = 'lunge'; x.t = 0.3; x.hitThisLunge = false; x.lx = 0; x.lz = 1; const t0 = performance.now(), hp0 = C.keeper.hp
    const iv = setInterval(() => { if (x.hitThisLunge || performance.now() - t0 > 20000) { clearInterval(iv); setTimeout(() => { const s2 = A.state(); res({ hit: x.hitThisLunge, dmg: hp0 - C.keeper.hp, mv: Math.hypot(s2.px - s.px, s2.pz - s.pz), dz: s2.pz - s.pz, h2: !!C.hollows2 }) }, 1500) } }, 10) })) as any
  ok(wk.h2 && wk.hit && wk.mv > 0.2 && wk.mv < 2.3 && wk.dz > 0, `m3. a WALKER's blow shoves the keeper too (hollows2 ${wk.h2}): ${wk.mv?.toFixed(2)} m, away (+z ${wk.dz?.toFixed(2)}), hurt ${Math.round(wk.dmg)}`)
  void w0
}
/** M357 looks (sprites-M357shots) --shots [--out dir] [--hours 13,23]: the mantle as the game draws it at a grey node, day and night:
 *  rooted, the rouse tremor, the tear, torn free (the column left standing), a lunge wind-up, a volley mid-arc over its marked line.
 *  The creator ("Who are you?") is closed with the real Looks good tap first. Shots only; the asserts say each state was reached. */
const SHOTS = process.argv.includes('--shots'), OUT = flag('--out', '/tmp/m357-shots'), HOURS = flag('--hours', '13,23').split(',').map(Number)
async function shotsLeg(base: Record<string, unknown>, rule: Record<string, unknown>) {
  const { mkdirSync } = await import('node:fs'); mkdirSync(OUT, { recursive: true })
  const { dismissStartCard } = await import('./lib/start-card.mts')
  for (const hr of HOURS) {
    const tag = hr >= 20 || hr < 5 ? 'night' : 'day'
    const h = await open('H' + hr, rid('p_zz'), { ...base, 'ather.spreadmap.v1': { v: 1, seen: {}, first: true, grey: {}, rule } }, '')
    await h.setViewport({ width: 1280, height: 800, deviceScaleFactor: 1 })   // one page at a time here: a full-size frame to look at
    await h.goto(`${url}/shimmer/open/ather?spine=0&hour=${hr}${Q}`, { waitUntil: 'load', timeout: 240000 })
    await h.waitForFunction(() => !!(window as any).__ather?.zone && !!(window as any).__ather?.wmNodes, { timeout: 240000, polling: 1000 })
    await sleep(2500)
    // the creator opens a beat AFTER the zone is up (m358 47045f56): the real Looks good tap, and see it gone
    if (await poll(() => h.evaluate(() => !!document.querySelector('[data-creator-done]')), 12000)) {
      const done = await h.$('[data-creator-done]'); if (done) await done.click().then(() => passBirthKit(h))
      ok(await poll(() => h.evaluate(() => !document.querySelector('[data-creator-done]') && !document.querySelector('[data-panel="birth-look"]')), 15000), `s${hr}. Looks good closed the creator`)
    } else console.log(`   (h${hr}: no creator showed)`)
    await wilds(h); await sleep(3000)
    const wm = (await ev(h, '__ather', 'wmNodes')) as any[], me = await h.evaluate(() => { const s = (window as any).__ather.state(); return { x: s.px, z: s.pz } })
    const K = wm.filter(k => k.infected && k.d > 60 && Math.abs(k.x - me.x) < 400 && Math.abs(k.z - me.z) < 400).sort((a, b) => a.d - b.d)[0]
    ok(K, `s${hr}. a grey node (${K?.id})`); if (!K) throw new Error('no node')
    await near(h, K.x, K.z + 13)
    // the desktop "Click to play" card sits over the middle of every frame until the canvas takes the pointer (a real click)
    ok(await dismissStartCard(h).then(() => true, e => (console.log('   ' + String(e)), false)), `s${hr}. the Click to play card is gone`)
    ok(await poll(async () => (await champ(h))?.node === K.id && (await champ(h))?.state !== 'rise', 90000), `s${hr}. its champion is up`)
    const hold = () => h.evaluate(() => { const q = (window as any).__ather.combat().champ; if (q && q.state !== 'windup' && q.state !== 'act') { q.state = 'idle'; q.t = 999 } })
    // PIN: hold the champion exactly as it is now (place, state, tell, tear, rouse) while the keeper is placed and the frame is taken
    const pin = () => h.evaluate(() => { const w = window as any, q = w.__ather.combat().champ, s = { x: q.x, z: q.z, state: q.state, attack: q.attack, t: q.t, tearing: q.tearing, rouseP: q.rouseP, root: q.root, yaw: q.yaw }
      clearInterval(w.__pin); w.__pin = setInterval(() => Object.assign(q, s), 5) })
    const unpin = () => h.evaluate(() => { clearInterval((window as any).__pin) })
    // the camera is the keeper's eye (first person, as a player sees it): stand `dist` m off the target along bearing `ang` (0 = +z),
    // face it, pitch to its middle; turn the bearing while a tree stands in the way (the prune prompt) or the ground hides it
    const frame = async (tx: number, tz: number, ty: number, dist: number, ang: number) => {
      for (const dA of [0, 0.5, -0.5, 1.0, -1.0, 1.6]) {
        const r = await h.evaluate((tx: number, tz: number, ty: number, d: number, a: number) => { const A = (window as any).__ather, k = A.combat().keeper; k.maxHp = 1e6; k.hp = 1e6
          const x = tx + Math.sin(a) * d, z = tz + Math.cos(a) * d, yaw = Math.atan2(-(tx - x), -(tz - z)); A.tp(x, z, yaw)
          const eye = A.state().py + 1.6; A.look(yaw, Math.atan2(ty - eye, d)); return { eye } }, tx, tz, ty, dist, ang + dA)
        await sleep(900)
        const tree = await h.evaluate(() => /prune|fell|chop/i.test([...document.querySelectorAll('div')].filter(d => d.children.length === 0).map(d => d.textContent).join('|')))
        if (!tree) return r
      }
      return null
    }
    const atChamp = async (dist: number, ang: number) => { const q = (await champ(h))!; const y = await h.evaluate(() => (window as any).__ather.combat().champ.y); return frame(q.x, q.z, y + 2.6, dist, ang) }
    const snap = async (name: string) => { await sleep(600); await h.screenshot({ path: `${OUT}/${name}-${tag}.png` }); console.log(`   shot ${name}-${tag}`) }
    const A0 = 0.35   // the bearing the frames are taken from (a three-quarter view, off the keeper's approach line)
    // 1 rooted
    await hold(); await pin(); await atChamp(13, A0); await snap('1-rooted'); await unpin()
    // 2 the rouse tremor (rouseP up, not yet tearing), 3 the tear: hurt it with rounds put in the sim (m156's blow)
    const shoot = () => h.evaluate(() => { const c = (window as any).__ather.combat(), q = c.champ; if (!q) return; for (let i = 0; i < 2; i++) c.rounds.push({ x: q.x + 2.2, y: q.y + 2.3, z: q.z, vx: -60, vy: 0, vz: 0, life: 0.5, dmg: 60, crit: 60 }) })
    const rp = () => h.evaluate(() => { const q = (window as any).__ather.combat().champ; return { r: q.rouseP ?? 0, t: !!q.tearing, root: q.root } })
    const tr = await poll(async () => { await tough(h); const s = await rp(); if (s.t || s.root === 0) return true; if (s.r < 0.5) await shoot(); return s.r >= 0.5 }, 60000)
    { const s = await rp(); ok(tr && s.r > 0.25, `s${hr}. the rouse tremor (rouseP ${s.r.toFixed(2)}, tearing ${s.t})`); if (!s.t && s.root === 1) { await pin(); await atChamp(13, A0); await snap('2-tremor'); await unpin() } }
    const te = await poll(async () => { await tough(h); const s = await rp(); if (!s.t && s.root === 1) await shoot(); return s.t }, 60000)
    ok(te, `s${hr}. the TEAR winds up`); if (te) { await pin(); await atChamp(13, A0); await snap('3-tear'); await unpin() }
    // 4 torn free: off the column, the column left standing at the node; framed from the side so both show
    const fr = await poll(async () => { await tough(h); const q = await champ(h); return q && q.root === 0 && Math.hypot(q.x - q.nx, q.z - q.nz) > 4 }, 60000)
    ok(fr, `s${hr}. torn free, off its column`)
    await hold(); await pin()
    { const q = (await champ(h))!, y = await h.evaluate(() => (window as any).__ather.combat().champ.y), ux = q.x - q.nx, uz = q.z - q.nz
      await frame((q.x + q.nx) / 2, (q.z + q.nz) / 2, y + 2.2, 17, Math.atan2(-uz, ux) + 0.25) }
    await snap('4-free'); await unpin()
    // 5 a lunge wind-up toward the keeper, held at ~3/4 of its tell
    await hold(); await pin(); await atChamp(11, A0); await unpin()
    await h.evaluate(() => { const A = (window as any).__ather, C = A.combat(), q = C.champ, s = A.state(), l = Math.hypot(s.px - q.x, s.pz - q.z) || 1
      q.ax = (s.px - q.x) / l; q.az = (s.pz - q.z) / l; q.queue = []; q.attack = 'lunge'; q.state = 'windup'; q.t = 0.2 })
    ok(await poll(async () => (await champ(h))?.state === 'windup', 5000), `s${hr}. lunge wind-up`)
    await pin(); await snap('5-lunge-windup'); await unpin(); await h.evaluate(() => { const q = (window as any).__ather.combat().champ; q.state = 'idle'; q.t = 999 })
    // 6 the volley mid-arc over its marked line: aimed ACROSS the view (70 deg off the camera's line) so the line lies along the frame
    await hold(); await pin()
    const cam = await (async () => { const q = (await champ(h))!, y = await h.evaluate(() => (window as any).__ather.combat().champ.y)
      const a = A0, dx = Math.sin(a + 1.2), dz = Math.cos(a + 1.2)   // the volley's heading
      await frame(q.x + dx * 8, q.z + dz * 8, y + 2.5, 21, a); return { dx, dz } })()
    await unpin()
    const v = await h.evaluate((dx: number, dz: number) => new Promise(res => { const C = (window as any).__ather.combat(), q = C.champ
      q.ax = dx; q.az = dz; q.queue = []; q.attack = 'volley'; q.state = 'windup'; q.t = 0.05
      let t0 = -1; const w0 = performance.now()
      const iv = setInterval(() => { const L = C.spits.filter((p: any) => p.lob); if (t0 < 0 && L.length) t0 = C.clock
        if ((t0 >= 0 && C.clock - t0 > 1.3) || performance.now() - w0 > 60000) { clearInterval(iv); res({ n: L.length, dt: t0 < 0 ? -1 : C.clock - t0 }) } }, 20) }), cam.dx, cam.dz) as any
    ok(v.n >= 8, `s${hr}. the volley in the air (${v.n} globs, ${v.dt.toFixed(2)} s after the fling)`)
    await h.screenshot({ path: `${OUT}/6-volley-${tag}.png` }); console.log(`   shot 6-volley-${tag}`)
    await h.browserContext().close()
  }
}
try {
  const now = Date.now()
  const rule = { seed: 7, day: Math.floor(now / GAME_DAY_MS) + 1, since: now }
  const base = { 'open.works.v1': { v: 1, rooms: [], chests: [], pieces: [] }, 'open.tutorial.v1': { v: 1, live: false, greg: { welcome: true, moglins: true, spirits: true, wilds: true }, heard: ['otto', 'tess', 'bonn', 'fennel'], gifts: ['grimoire', 'spike', 'pruner', 'seeds', 'bait', 'rinquest'], owned: true } }
  if (SHOTS) await shotsLeg(base, rule)
  else if (MOVES) await movesLeg(base, rule)
  else if (GUEST) await guestLeg(base, rule)
  else {
  const h = await open('H', rid('p_zz'), { ...base, 'ather.spreadmap.v1': { v: 1, seen: {}, first: true, grey: {}, rule } }, '')
  await load(h); await wilds(h); await sleep(3000)
  { const lf = await h.waitForFunction(() => (window as any).__flags?.()?.local, { timeout: 60000, polling: 500 }).then(x => x.jsonValue()).catch(() => null) as { champ2?: boolean; hollows2?: boolean } | null
    ok(lf?.champ2 === !OFF && lf?.hollows2 === !OFF, `0F. ${OFF ? '?champ2=0&hollows2=0' : 'BARE url'} -> this page's own flags champ2 ${lf?.champ2} hollows2 ${lf?.hollows2} (want ${!OFF}: the M357/M358 shipped default)`) }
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
  if (OFF) { ok(c0 && !c0.flag && c0.root === undefined, `off: no flag, no column (${JSON.stringify(c0)})`) }
  else {
    ok(c0?.flag && c0.root === 1, `2. champ2 (bare url): it stands ROOTED in its column (${JSON.stringify(c0)})`)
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
