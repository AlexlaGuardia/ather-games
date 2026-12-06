// ── THE ROOFTOP HOLLOW ZONE (BETA M360 s2, world / Jin, 12-02) ─────────────────────────────────────────────────────────────────
// PROD ONLY, EliteDesk (it renders the Wilds). Two throwaway browsers in one throwaway party, both ?tower=1 (bubbles = the shipped
// default); nothing of Alex's (saves stubbed).
// PASS = r1 A on the roof first: A holds the roof zone (both books), runs the rooftop set (ROOF_HOLLOWS) standing on the roof;
//   r2 B arrives on the roof: A keeps it, B runs none there and draws EXACTLY A's rooftop Hollows (same ids, all A's, no dups);
//   r3 one of A's rooftop Hollows hurt to half (on A's sim), A goes down off the roof: B holds the roof and runs A's set, the
//   hurt one at the same hp; r4 frame time + draw calls on the roof (swiftshader: relative only); r5 no flag: no tower, no roof
//   zone; r6 no page errors.
// SETUP (stated): positions by tp (the climb itself is m360-tower-check's), keepers' health set high; the r3 hurt is set by the hook.
//   npx tsx scripts/m360-roof-check.mts [--url https://ather.games]
import puppeteer, { type Page } from 'puppeteer-core'
const flag = (n: string, d: string) => { const i = process.argv.indexOf(n); return i > 0 ? process.argv[i + 1] : d }
const url = flag('--url', 'https://ather.games')
const sleep = (ms: number) => new Promise(r => setTimeout(r, ms))
let fails = 0
const ok = (c: unknown, m: string) => { console.log(`${c ? '✓' : '✗'} ${m}`); if (!c) fails++ }
const errs: string[] = []
const CODE = 'RF' + Math.random().toString(36).slice(2, 7).toUpperCase().replace(/[^A-Z2-9]/g, 'X')
const rid = (p: string) => p + Math.random().toString(36).slice(2, 8), IDA = rid('p_aa'), IDB = rid('p_bb')
const br = await puppeteer.launch({ protocolTimeout: 300000, executablePath: process.env.CHROME ?? '/usr/bin/chromium-browser', args: ['--no-sandbox', '--disable-dev-shm-usage', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--disable-background-timer-throttling', '--disable-backgrounding-occluded-windows', '--disable-renderer-backgrounding'] })
const poll = async (fn: () => Promise<unknown>, ms: number) => { const t = Date.now(); while (Date.now() - t < ms) { if (await fn().catch(() => false)) return (Date.now() - t) / 1000 + 0.01; await sleep(300) } return 0 }
const ev = (p: Page, obj: string, f: string) => p.evaluate((o: string, k: string) => (window as any)[o]?.[k]?.(), obj, f) as Promise<any>
async function open(tag: string, id: string): Promise<Page> {
  const p = await (await br.createBrowserContext()).newPage()
  await p.setViewport({ width: 1280, height: 800, deviceScaleFactor: 0.4 })   // M305 desktop layout; DPR 0.4: two swiftshader pages stay cheap
  p.on('pageerror', e => errs.push(`${tag}: ${String(e).slice(0, 180)}`))
  await p.evaluateOnNewDocument('window.__name = (f) => f')
  await p.evaluateOnNewDocument((c: string, id: string) => {
    if (location.protocol !== 'https:') return
    { const f = window.fetch.bind(window); window.fetch = (u, i) => ((i?.method ?? 'GET').toUpperCase() !== 'GET' && /save|garden|owner/.test(String(u))) ? Promise.resolve(new Response('{}', { status: 200 })) : f(u, i) }
    if (sessionStorage.getItem('m360r')) return; sessionStorage.setItem('m360r', '1')
    localStorage.setItem('ather:shimmer:birthRune', 'star'); localStorage.setItem('ather:mp:party', c); localStorage.setItem('ather:mp:id', id)
    localStorage.setItem('open.works.v1', JSON.stringify({ v: 1, rooms: [], chests: [], pieces: [] }))
    localStorage.setItem('open.tutorial.v1', JSON.stringify({ v: 1, live: false, greg: { welcome: true, moglins: true, spirits: true, wilds: true }, heard: ['otto', 'tess', 'bonn', 'fennel'], gifts: ['grimoire', 'spike', 'pruner', 'seeds', 'bait', 'rinquest'], owned: true }))
  }, CODE, id)
  return p
}
const load = async (p: Page, q: string) => {
  await p.goto(`${url}/shimmer/open/ather?spine=0&hour=13${q}`, { waitUntil: 'load', timeout: 240000 })
  await p.waitForFunction(() => !!(window as any).__ather?.zone && !!(window as any).__ather?.wmNodes && !!(window as any).__mp && !!(window as any).__lobby, { timeout: 240000, polling: 1000 })
  const lf = await p.waitForFunction(() => (window as any).__flags?.()?.local, { timeout: 60000, polling: 500 }).then(h => h.jsonValue()).catch(() => null) as { bubbles?: boolean } | null
  ok(lf?.bubbles === true, `flags: bare url -> this page's own bubbles flag ${lf?.bubbles} (the shipped default)`)
  await sleep(2500)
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

const ROOF_HOLLOWS = 8
type RH = { id: number; kind: string; by: string | null; hp: number; maxHp: number; x: number; y: number; z: number }
type RZ = { id: string; y: number; owner: string | null; mine: number; hollows: RH[] }
const roof = async (p: Page) => ((await ev(p, '__zones', 'roofs')) as RZ[] | undefined)?.[0]
const rsum = async (p: Page) => { const r = await roof(p); return r ? JSON.stringify({ owner: r.owner?.slice(0, 7), mine: r.mine, n: r.hollows.length, by: [...new Set(r.hollows.map(h => h.by?.slice(0, 7) ?? 'me'))] }) : 'no roof' }
const frames = (p: Page, ms: number) => p.evaluate((ms: number) => new Promise<{ med: number; p90: number; calls: number }>(res => {
  const t: number[] = []; let last = performance.now(); const t0 = last
  const f = () => { const n = performance.now(); t.push(n - last); last = n; if (n - t0 < ms) requestAnimationFrame(f); else { t.sort((a, b) => a - b); res({ med: Math.round(t[t.length >> 1]), p90: Math.round(t[Math.floor(t.length * 0.9)]), calls: (window as any).__ather?.calls?.() ?? -1 }) } }
  requestAnimationFrame(f)
}), ms)
try {
  const a = await open('A', IDA), b = await open('B', IDB)
  await load(a, '&tower=1'); await wilds(a); await load(b, '&tower=1'); await wilds(b)
  ok(await met(a, b, IDA, IDB), '0. A and B together in the Wilds')
  ok(await poll(() => a.evaluate(() => !!(window as any).__tower), 60000) && await poll(() => b.evaluate(() => !!(window as any).__tower), 60000), '0. both pages stand the tower')
  const T = await a.evaluate(() => { const t = (window as any).__tower; return { x0: t.x0, z0: t.z0, w: t.w, d: t.d, y: t.y, roofY: t.roofY, route: t.route } }) as { x0: number; z0: number; w: number; d: number; y: number; roofY: number; route: { x: number; y: number; z: number }[] }
  const top = T.route[T.route.length - 1], door = T.route[0]
  await tough(a); await tough(b)
  const fGround = await frames(a, 4000)
  // r1: A up first
  await a.evaluate((x: number, z: number, y: number) => (window as any).__ather.tp(x, z, 0, y), top.x, top.z, T.roofY + 0.3); await tough(a)
  const holdA = async () => { const ra = await roof(a); return ra?.owner === IDA && ra.mine === ROOF_HOLLOWS }
  ok(await poll(holdA, 45000), `r1. A on the roof first: A holds the roof zone and runs the rooftop set (A ${await rsum(a)})`)
  { const ra = await roof(a), st = await a.evaluate(() => (window as any).__ather.state())
    ok(Math.abs(st.py - T.roofY) < 0.6, `r1. A stands on the roof (y ${st.py.toFixed(1)} / roof ${T.roofY.toFixed(1)})`)
    ok(!!ra && ra.hollows.filter(h => !h.by).every(h => h.y >= T.roofY - 1.5 && h.x > T.x0 && h.x < T.x0 + T.w && h.z > T.z0 && h.z < T.z0 + T.d), `r1. every rooftop Hollow stands on the roof (y >= roof - 1.5: a hollows2 Hollow sinks into its ground and rises; ${ra?.hollows.map(h => h.kind[0] + '@' + h.y).join(' ')})`) }
  // r2: B arrives
  await b.evaluate((x: number, z: number, y: number) => (window as any).__ather.tp(x + 3, z + 1, 0, y), top.x, top.z, T.roofY + 0.3); await tough(b)
  const same = async () => { const ra = await roof(a), rb = await roof(b); if (!ra || !rb) return false
    const ia = ra.hollows.filter(h => !h.by).map(h => h.id).sort(), ib = rb.hollows.map(h => h.id).sort()
    return ra.owner === IDA && rb.owner === IDA && rb.mine === 0 && rb.hollows.every(h => h.by === IDA) && ia.length === ROOF_HOLLOWS && JSON.stringify(ia) === JSON.stringify(ib) }
  ok(await poll(same, 40000), `r2. B on the roof: A keeps it; B runs none and draws exactly A's rooftop Hollows (A ${await rsum(a)} / B ${await rsum(b)})`)
  await sleep(4000)
  ok(await same(), 'r2. and it holds 4 s on (no flapping, no dups)')
  { const rb = await roof(b), ids = (rb?.hollows ?? []).map(h => h.id); ok(new Set(ids).size === ids.length && ids.length === ROOF_HOLLOWS, `r2. B: ${ids.length} rooftop Hollows, ${ids.length - new Set(ids).size} dup ids`) }
  const fRoof = await frames(a, 4000)
  console.log(`   frame time (swiftshader, 1280x800 @ DPR 0.4, same session): arrival ${fGround.med} ms med / ${fGround.p90} p90, ${fGround.calls} calls; roof (2 keepers + ${ROOF_HOLLOWS} rooftop) ${fRoof.med} / ${fRoof.p90}, ${fRoof.calls} calls`)
  ok(fRoof.calls > 0 && fRoof.calls < fGround.calls + 140, `r4. draw calls on the roof ${fRoof.calls} (arrival ${fGround.calls})`)
  // r3: hurt one, then A goes down
  const hurt = await a.evaluate((rid: string) => { const c = (window as any).__ather.combat(); const h = c.hollows.find((h: any) => h.home === rid && h.by === undefined && h.hp > 0); if (!h) return null; h.hp = Math.ceil(h.maxHp / 2); return { id: h.id, hp: h.hp } }, (await roof(a))!.id)
  ok(!!hurt && await poll(async () => (await roof(b))?.hollows.some(h => h.id === hurt.id && h.hp === hurt.hp), 10000), `r3. A's rooftop Hollow ${hurt?.id} hurt to ${hurt?.hp}: B draws it at that hp`)
  const before = (await roof(b))!.hollows.map(h => h.id).sort()
  await a.evaluate((x: number, z: number, y: number) => (window as any).__ather.tp(x, z, 0, y), door.x, door.z, door.y + 0.5); await tough(a)
  const took = async () => { const ra = await roof(a), rb = await roof(b); return rb?.owner === IDB && ra?.owner === IDB && rb.mine === before.length && rb.hollows.every(h => !h.by) }
  const t3 = await poll(took, 30000)
  ok(t3 > 0, `r3. A down off the roof: B holds it and runs the set, in ${t3.toFixed(1)} s (A ${await rsum(a)} / B ${await rsum(b)})`)
  { const rb = await roof(b), now = (rb?.hollows ?? []).map(h => h.id).sort(), hh = rb?.hollows.find(h => h.id === hurt?.id)
    ok(JSON.stringify(now) === JSON.stringify(before), `r3. the same ${before.length} Hollows (ids kept)`)
    ok(!!hh && hh.hp === hurt?.hp, `r3. the hurt one keeps its hp: ${hh?.hp} (was ${hurt?.hp})`)
    ok(((await ev(b, '__zones', 'log')) as any[]).some(h => h.zone === rb?.id && h.from === IDA && h.to === IDB && h.why === 'left'), "r3. B's book logs the roof handed from A to B (left)") }
  { // and A (down at the door) runs none of them any more: it draws B's, the same ids (no second copy)
    const aSide = async () => { const ra = await roof(a); if (!ra) return false; const ia = ra.hollows.map(h => h.id).sort(); return ra.mine === 0 && ra.hollows.every(h => h.by === IDB) && JSON.stringify(ia) === JSON.stringify(before) }
    const t = await poll(aSide, 20000), ra = await roof(a)
    ok(t > 0, `r3. A runs none of the roof's now and draws B's ${before.length} (in ${t.toFixed(1)} s; A ${await rsum(a)} ids ${ra?.hollows.map(h => h.id % 100000).join(',')} / before ${before.map(i => i % 100000).join(',')})`)
    await sleep(4000); ok(await aSide(), 'r3. and it holds 4 s on') }
  // r5: no flag
  await a.close(); await b.close()
  const n = await open('N', rid('p_nn'))
  await load(n, ''); await wilds(n); await sleep(8000)
  ok((await ev(n, '__ather', 'zone')) === 'wilds' && !(await n.evaluate(() => !!(window as any).__tower)) && ((await ev(n, '__zones', 'roofs')) ?? []).length === 0, 'r5. no flag: in the Wilds, no tower, no roof zone')
} catch (e) { ok(false, `threw: ${String(e).slice(0, 300)}`) }
ok(errs.length === 0, `r6. no page errors (${errs.slice(0, 3).join(' | ')})`)
await br.close()
console.log(fails ? `\n${fails} FAILED` : '\nALL PASS')
process.exit(fails ? 1 : 0)
