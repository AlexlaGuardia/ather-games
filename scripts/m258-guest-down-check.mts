// ── THE GUEST GOES DOWN AT THE HOST'S CHAMPION (BETA M258, play / Jin, 11-28) ─────────────────────────────────────────────
// Alex 11-28, live MP test (Alex hosting the chord): at the tutorial champion the guest "kept playing at 0" and the gun was
// stuck on one round (no shot, no reload). Cause: the host's blows reach a guest as a relay applied BEFORE stepCombat, which
// starts c.events again, so the guest's 'down' was wiped: hp 0 forever, no fold home, no regen, held gun + reload refused at 0.
// PROD ONLY. Two throwaway browsers in one throwaway party (H started it, N the guest); no account, nothing of Alex's.
// SETUP (stated): H's health set high (it stands in the fight); N's health held LOW (3) until a blow lands, so the champion's
//   first blow fells it at swiftshader frame rates. Positions by wmGoto/tp.
// PASS = 1 H hosts, N is shown H's champion; 2 a host blow takes N to 0 and N GOES DOWN (leaves the Wilds, the fold home);
//   3 N comes back whole (hp = max) and can reload/fire again (hp > 0); 4 no page errors.
//   npx tsx scripts/m258-guest-down-check.mts [--url https://ather.games]
import puppeteer, { type Page } from 'puppeteer-core'
import { GAME_DAY_MS } from '../src/app/shimmer/open/ather/nodes'
const flag = (n: string, d: string) => { const i = process.argv.indexOf(n); return i > 0 ? process.argv[i + 1] : d }
const url = flag('--url', 'https://ather.games'), owner = process.argv.includes('--owner')
const sleep = (ms: number) => new Promise(r => setTimeout(r, ms))
let fails = 0
const ok = (c: unknown, m: string) => { console.log(`${c ? '✓' : '✗'} ${m}`); if (!c) fails++ }
const errs: string[] = []
const CODE = 'HG' + Math.random().toString(36).slice(2, 7).toUpperCase().replace(/[^A-Z2-9]/g, 'X')
const rid = (p: string) => p + Math.random().toString(36).slice(2, 8), IDH = rid('p_zz'), IDN = rid('p_mm'), IDX = rid('p_aa')
const KEYS = ['ather.nodes.v2', 'ather.spreadmap.v1', 'ather.infection.v1']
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
    if (sessionStorage.getItem('m258h')) return; sessionStorage.setItem('m258h', '1')
    localStorage.setItem('ather:shimmer:birthRune', 'star'); if (c) localStorage.setItem('ather:mp:party', c); localStorage.setItem('ather:mp:id', id)
    for (const [k, v] of Object.entries(JSON.parse(s))) localStorage.setItem(k, JSON.stringify(v))
  }, party, id, JSON.stringify(seed))
  return p
}
const load = async (p: Page) => {
  await p.goto(`${url}/shimmer/open/ather?spine=0&hour=13`, { waitUntil: 'load', timeout: 240000 })
  await p.waitForFunction(() => !!(window as any).__ather?.zone && !!(window as any).__ather?.wmNodes && !!(window as any).__mp && !!(window as any).__lobby, { timeout: 240000, polling: 1000 })
  await sleep(2500)
}
const wilds = async (p: Page) => { for (let i = 0; i < 30 && (await ev(p, '__ather', 'zone')) !== 'wilds'; i++) {
  await p.evaluate(() => (window as any).__ather.travel({ kind: 'waymark', w: { id: 'greg', tile: 'first-wilds', x: -300, y: 0, z: 300, biome: 2, made: 0 } }))
  await p.waitForFunction(() => (window as any).__ather.zone() === 'wilds', { timeout: 15000, polling: 1000 }).catch(() => {}) } }
/** the clear nodes of the tile both stand in, as the PAGE reads them */
const clear = async (p: Page) => ((await ev(p, '__ather', 'wmNodes')) as any[] ?? []).filter(n => !n.infected).map(n => n.id).sort().join()
const bytes = (p: Page) => p.evaluate((ks: string[]) => JSON.stringify(ks.map(k => localStorage.getItem(k))), KEYS) as Promise<string>
type Ch = { node: string; bar: number; hp: number; state: string; x: number; y: number; z: number; remote: boolean } | null
const champ = (p: Page) => p.evaluate(() => { const c = (window as any).__ather?.combat?.(), h = c?.champ; return h ? { node: h.nodeId, bar: h.bar, hp: h.hp, state: h.state, x: h.x, y: h.y, z: h.z, remote: !!c.remote } : null }) as Promise<Ch>
const tough = (p: Page) => p.evaluate(() => { const k = (window as any).__ather.combat().keeper; k.maxHp = 1e6; k.hp = 1e6 })
const near = async (p: Page, x: number, z: number) => { await p.evaluate((x: number, z: number) => (window as any).__ather.wmGoto(x, z), x, z)
  await poll(() => p.evaluate((x: number, z: number) => { const s = (window as any).__ather.state?.(); return s && Math.hypot(s.px - x, s.pz - z) < 60 }, x, z), 30000); await sleep(1500)
  await p.evaluate((x: number, z: number) => (window as any).__ather.tp(x, z), x, z); await tough(p) }
const host = (p: Page) => p.evaluate(() => (window as any).__fight?.hostId?.()) as Promise<string>
const met = async (a: Page, b: Page, ia: string, ib: string) => poll(async () => (await ev(a, '__mp', 'peers'))?.some((q: any) => q.id === ib) && (await ev(b, '__mp', 'peers'))?.some((q: any) => q.id === ia), 90000)
const kp = (p: Page) => p.evaluate(() => { const k = (window as any).__ather.combat().keeper; return { hp: k.hp, max: k.maxHp } }) as Promise<{ hp: number; max: number }>
try {
  const now = Date.now(), WORKS = { v: 1, rooms: [], chests: [], pieces: [] }
  const rule = { seed: 7, day: Math.floor(now / GAME_DAY_MS) + 1, since: now }
  const base = { 'open.works.v1': WORKS, 'open.tutorial.v1': { v: 1, live: false, greg: { welcome: true, moglins: true, spirits: true, wilds: true }, heard: ['otto', 'tess', 'bonn', 'fennel'], gifts: ['grimoire', 'spike', 'pruner', 'seeds', 'bait', 'rinquest'], owned: true } }
  const map = { v: 1, seen: {}, first: true, grey: {}, rule }
  const h = await open('H', IDH, { ...base, 'ather.spreadmap.v1': map })
  await load(h); await wilds(h); await sleep(3000)
  const all = ((await ev(h, '__ather', 'wmNodes')) as any[]).filter(k => k.infected && k.d > 180), K = all[0]
  console.log(`   K ${K?.id}`)
  const n = await open('N', IDN, { ...base, 'ather.spreadmap.v1': map })
  await load(n); await wilds(n)
  ok(await met(h, n, IDH, IDN), '0. both in the Wilds, one party')
  ok(await poll(async () => (await host(h)) === IDH && (await host(n)) === IDH, 30000), '0. H hosts, both agree')
  await near(h, K.x + 14, K.z + 3); await near(n, K.x - 3, K.z + 2)
  await n.evaluate(() => { const k = (window as any).__ather.combat().keeper; k.maxHp = 100; k.hp = 3 })
  ok(await poll(async () => (await champ(h))?.node === K.id && !(await champ(h))!.remote, 90000), `1. H's champion is up (${JSON.stringify(await champ(h))})`)
  ok(await poll(async () => { const c = await champ(n); return c?.node === K.id && c.remote }, 30000), `1. N is shown H's, runs none (${JSON.stringify(await champ(n))})`)
  // hold N low (regen climbs) until a blow lands; keep N beside it (the champion leashes, N stands)
  let zeroAt = 0, min = 99, it = 0
  const t0 = Date.now()
  while (Date.now() - t0 < 150000) {
    const z = await ev(n, '__ather', 'zone')
    if (z !== 'wilds') break
    const k = await kp(n); min = Math.min(min, k.hp)
    if (k.hp <= 0) { if (!zeroAt) zeroAt = Date.now(); if (Date.now() - zeroAt > 20000) break }
    else { await n.evaluate(() => { const k = (window as any).__ather.combat().keeper; if (k.hp > 3) k.hp = 3 })
      const c = await champ(h); if (c) await n.evaluate((x: number, z: number) => (window as any).__ather.tp(x, z), c.x - 2.5, c.z + 1) }
    if (++it % 12 === 1) console.log('   diag', JSON.stringify(await h.evaluate((idn: string) => { const c = (window as any).__ather.combat(), ch = c?.champ, o = (c?.others ?? []).find((q: any) => q.id === idn)
      return { st: ch?.state, ch: ch && [ch.x, ch.y, ch.z].map((v: number) => +v.toFixed(1)), others: c?.others?.length ?? -1, nAt: o && [o.x, o.y, o.z].map((v: number) => +v.toFixed(1)) } }, IDN)), 'N', JSON.stringify(await n.evaluate(() => { const s = (window as any).__ather.state?.(); return s && [s.px, s.pz].map((v: number) => +v.toFixed(1)) })))
    await sleep(700)
  }
  const zn = await ev(n, '__ather', 'zone')
  ok(min <= 0, `2. a host blow took N to 0 (lowest hp ${min})`)
  ok(zn !== 'wilds', `2. N went DOWN: folded out of the Wilds (zone ${zn}${zeroAt ? `, ${((Date.now() - zeroAt) / 1000).toFixed(1)} s after 0` : ''})`)
  await sleep(3000)
  { const k = await kp(n); ok(k.hp > 0 && k.hp === k.max, `3. N is back whole (${k.hp}/${k.max}): the gun fires and reloads again`) }
  ok(errs.length === 0, `4. page errors: ${errs.length} ${errs.join(' | ')}`)
} catch (e) { ok(false, `error: ${String(e).slice(0, 300)}`) } finally { await br.close() }
console.log(fails ? `FAIL (${fails})` : 'PASS'); process.exit(fails ? 1 : 0)
