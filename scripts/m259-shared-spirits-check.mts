// ── EVERY KEEPER'S SPIRITS, SEEN BY THE PARTY (BETA M259 s1, play / Jin, 11-28) ─────────────────────────────────────────────
// Alex 11-28: "id like the spirits to be visible to all players as well in the ather they should be with you everywhere".
// PROD ONLY (the game socket is behind the tunnel). Two throwaway browsers in one throwaway party, 390x844; no account, every
// non-GET stubbed, nothing of Alex's. H follows three: Athowl evolved Storm (Voltowl, a public form), a base Vulnyx, Lepara evolved
// Water (Lepnix); N follows one: Noctyx evolved Storm.
// PASS = A the plot (N visits H's plot): N draws H's three, the right looks (the evolved ones evolved), near H; H draws N's one;
//   B H walks ~16 m: on N's screen they follow (still near H, moved with her, a moving clip seen on the way);
//   C the Wilds (both): the same both ways; D N stops all follows: H draws none of N's; E 0 page errors.
// Hooks: __mp (peers / zone) and __mpSpirits (heard / drawn / sent / follow) READ; __ather.tp / travel to place.
//   npx tsx scripts/m259-shared-spirits-check.mts [--url https://ather.games]
import puppeteer, { type Page } from 'puppeteer-core'
import { dismissStartCard } from './lib/start-card.mts'
import { keeperSpiritLook } from '../src/app/shimmer/open/ather/spirit-keeper-look'
const flag = (n: string, d: string) => { const i = process.argv.indexOf(n); return i > 0 ? process.argv[i + 1] : d }
const url = flag('--url', 'https://ather.games')
const sleep = (ms: number) => new Promise(r => setTimeout(r, ms))
let fails = 0
const ok = (c: unknown, m: string) => { console.log(`${c ? '✓' : '✗'} ${m}`); if (!c) fails++ }
const errs: string[] = []
const CODE = 'SP' + Math.random().toString(36).slice(2, 7).toUpperCase().replace(/[^A-Z2-9]/g, 'X')
const rid = (p: string) => p + Math.random().toString(36).slice(2, 8), IDH = rid('p_zz'), IDN = rid('p_mm')
const at = Date.now() - 20 * 86400000
const pot = (sp: string, el?: string) => ({ seed: `mana_seed_${sp}`, at, v: 2, tends: [], bloomed: true, ...(el ? { element: el, meals: [el, el, el] } : {}) })
const H_POTS = { h0: pot('owl', 'storm'), h1: pot('fox'), h2: pot('rabbit', 'water') }, N_POTS = { n0: pot('bat', 'storm') }
const want = (pots: Record<string, any>) => Object.values(pots).map(p => keeperSpiritLook(p.seed.slice(10), p, false)!.name).sort().join()
const H_WANT = want(H_POTS), N_WANT = want(N_POTS)
ok(/voltowl/.test(H_WANT) && /lepnix/.test(H_WANT) && /^noct/.test(N_WANT), `the instrument: H's looks ${H_WANT}; N's ${N_WANT} (evolved ones evolved for a non-owner)`)
const TUT = { v: 1, live: false, greg: { welcome: true, moglins: true, spirits: true, wilds: true }, heard: ['otto', 'tess', 'bonn', 'fennel'], gifts: ['grimoire', 'spike', 'pruner', 'seeds', 'bait', 'rinquest'], owned: true, b2: 'accepted', baitDay: null }
const br = await puppeteer.launch({ protocolTimeout: 300000, executablePath: process.env.CHROME ?? '/usr/bin/chromium-browser', args: ['--no-sandbox', '--disable-dev-shm-usage', '--mute-audio', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--disable-background-timer-throttling', '--disable-backgrounding-occluded-windows', '--disable-renderer-backgrounding'] })
const poll = async (fn: () => Promise<unknown>, ms: number) => { const t = Date.now(); while (Date.now() - t < ms) { if (await fn().catch(() => false)) return (Date.now() - t) / 1000 + 0.01; await sleep(400) } return 0 }
const ev = (p: Page, obj: string, f: string, ...a: unknown[]) => p.evaluate((o: string, k: string, a: unknown[]) => (window as any)[o]?.[k]?.(...a), obj, f, a) as Promise<any>
async function open(tag: string, id: string, pots: Record<string, any>): Promise<Page> {
  const p = await (await br.createBrowserContext()).newPage()
  await p.setViewport({ width: 1280, height: 800, deviceScaleFactor: 0.4 })   // M305 desktop layout; DPR 0.4 kept: two swiftshader pages must stay cheap
  p.on('pageerror', e => errs.push(`${tag}: ${String(e).slice(0, 180)}`))
  await p.evaluateOnNewDocument('window.__name = (f) => f')
  await p.evaluateOnNewDocument((c: string, id: string, s: any) => {
    if (location.protocol !== 'https:') return
    { const f = window.fetch.bind(window); window.fetch = (u, i) => ((i?.method ?? 'GET').toUpperCase() !== 'GET' && /save|garden|owner|grimoire|spirit/.test(String(u))) ? Promise.resolve(new Response('{}', { status: 200 })) : f(u, i) }
    if (sessionStorage.getItem('m259')) return; sessionStorage.setItem('m259', '1')
    localStorage.setItem('ather:shimmer:birthRune', 'star'); localStorage.setItem('ather:mp:party', c); localStorage.setItem('ather:mp:id', id)
    const ids = Object.keys(s.pots)
    localStorage.setItem('open.works.v1', JSON.stringify({ v: 1, rooms: [], chests: [], pieces: ids.map((k, i) => ({ id: k, item: 'spirit_planter', x: -134 + i * 3, z: 100, q: 0, placedAt: 1 })) }))
    localStorage.setItem('open.tutorial.v1', JSON.stringify(s.tut))
    localStorage.setItem('ather.grimoire.v1', JSON.stringify({ v: 1, pages: Object.values(s.pots).map((p: any) => ({ species: p.seed.slice(10), stage: 'seen', at: 1 })), pots: s.pots, met: [] }))
    localStorage.setItem('ather.spiritFollow.v1', JSON.stringify(ids)); localStorage.setItem('ather.spiritParty.v1', JSON.stringify(ids))
  }, CODE, id, { pots, tut: TUT })
  return p
}
const load = async (p: Page, extra = '') => {
  await p.goto(`${url}/shimmer/open/ather?spine=0&hour=13${extra}`, { waitUntil: 'load', timeout: 240000 })
  await p.waitForFunction(() => !!(window as any).__ather?.zone && !!(window as any).__mp && !!(window as any).__mpSpirits, { timeout: 240000, polling: 1000 })
  await sleep(2500); await dismissStartCard(p).catch(() => {})
}
const wilds = async (p: Page) => { for (let i = 0; i < 30 && (await ev(p, '__ather', 'zone')) !== 'wilds'; i++) {
  await p.evaluate(() => (window as any).__ather.travel({ kind: 'waymark', w: { id: 'greg', tile: 'first-wilds', x: -300, y: 0, z: 300, biome: 2, made: 0 } }))
  await p.waitForFunction(() => (window as any).__ather.zone() === 'wilds', { timeout: 15000, polling: 1000 }).catch(() => {}) } }
const met = (a: Page, b: Page, ia: string, ib: string) => poll(async () => (await ev(a, '__mp', 'peers'))?.some((q: any) => q.id === ib) && (await ev(b, '__mp', 'peers'))?.some((q: any) => q.id === ia), 90000)
type Drawn = { peer: string; sp: string; look: string; x: number; z: number; clip: string }
const drawnOf = async (p: Page, peer: string) => ((await ev(p, '__mpSpirits', 'drawn')) as Drawn[] ?? []).filter(d => d.peer === peer)
const peerAt = async (p: Page, peer: string) => ((await ev(p, '__mp', 'peers')) as any[] ?? []).find(q => q.id === peer) as { x: number; z: number } | undefined
/** viewer V draws keeper K's spirits: the right looks, every one within `r` m of K's drawn figure */
async function sees(v: Page, k: string, looks: string, r = 9): Promise<string> {
  let last = ''
  const t = await poll(async () => { const d = await drawnOf(v, k), q = await peerAt(v, k); if (!q) { last = 'no peer'; return false }
    const names = d.map(s => s.look).sort().join(), far = Math.max(0, ...d.map(s => Math.hypot(s.x - q.x, s.z - q.z)))
    last = `${names || 'none'} (furthest ${far.toFixed(1)} m)`; return names === looks && far < r }, 60000)
  return t ? `${last} in ${t.toFixed(1)} s` : `NO: ${last}`
}
/** K walks `n` m along +x in small steps; V samples K's spirits as she goes */
async function walk(k: Page, v: Page, kid: string, n: number): Promise<{ moved: number; near: number; clips: string }> {
  const d0 = await drawnOf(v, kid), s = await ev(k, '__ather', 'state'), clips = new Set<string>()
  for (let i = 1; i <= n * 2; i++) { await k.evaluate((x: number, z: number) => (window as any).__ather.tp(x, z), s.px + i * 0.5, s.pz)
    if (i % 3 === 0) for (const d of await drawnOf(v, kid)) clips.add(d.clip); await sleep(150) }
  await sleep(4000)
  const d1 = await drawnOf(v, kid), q = await peerAt(v, kid)
  const moved = Math.min(...d1.map(a => { const b = d0.find(o => o.look === a.look); return b ? Math.hypot(a.x - b.x, a.z - b.z) : 0 }))
  const near = Math.max(...d1.map(a => (q ? Math.hypot(a.x - q.x, a.z - q.z) : 99)))
  return { moved, near, clips: [...clips].join() }
}
try {
  const h = await open('H', IDH, H_POTS); await load(h)
  const n = await open('N', IDN, N_POTS); await load(n, `&visit=${IDH}&vn=Host`)
  // A. the plot: N on H's plot
  const zoneH = await ev(h, '__mp', 'zone'), metA = await met(h, n, IDH, IDN)
  ok(metA, `A. one party on H's plot (H ${zoneH}, N ${await ev(n, '__mp', 'zone')})`)
  { const s = await sees(n, IDH, H_WANT); ok(!s.startsWith('NO'), `A. N sees H's three near her: ${s}`) }
  { const s = await sees(h, IDN, N_WANT); ok(!s.startsWith('NO'), `A. H sees N's one near her: ${s}`) }
  { const w = await walk(h, n, IDH, 16); ok(w.moved > 8 && w.near < 9 && /walk|run/.test(w.clips), `B. H walks 16 m: on N's screen they follow (moved ${w.moved.toFixed(1)} m, furthest ${w.near.toFixed(1)} m from her, clips ${w.clips})`) }
  // C. the Wilds
  await wilds(h); await wilds(n)
  const s = await ev(h, '__ather', 'state'); await n.evaluate((x: number, z: number) => (window as any).__ather.tp(x, z), s.px + 4, s.pz + 4)
  ok(await met(h, n, IDH, IDN), `C. both in the Wilds (H ${await ev(h, '__mp', 'zone')}, N ${await ev(n, '__mp', 'zone')})`)
  { const r = await sees(n, IDH, H_WANT); ok(!r.startsWith('NO'), `C. N sees H's three near her: ${r}`) }
  { const r = await sees(h, IDN, N_WANT); ok(!r.startsWith('NO'), `C. H sees N's one near her: ${r}`) }
  { const w = await walk(h, n, IDH, 16); ok(w.moved > 8 && w.near < 9 && /walk|run/.test(w.clips), `C. H walks 16 m in the Wilds: they follow (moved ${w.moved.toFixed(1)} m, furthest ${w.near.toFixed(1)} m, clips ${w.clips})`) }
  { const w = await walk(n, h, IDN, 12); ok(w.moved > 6 && w.near < 9, `C. and back: N walks, H sees hers follow (moved ${w.moved.toFixed(1)} m, furthest ${w.near.toFixed(1)} m)`) }
  // D. a keeper with no spirits shows none
  await ev(n, '__mpSpirits', 'follow', 'n0', false)
  ok(await poll(async () => (await drawnOf(h, IDN)).length === 0 && JSON.stringify((await ev(h, '__mpSpirits', 'heard'))?.[IDN]) === '[]', 20000), `D. N follows none: H draws none of hers (${JSON.stringify((await ev(h, '__mpSpirits', 'heard'))?.[IDN])})`)
  ok((await drawnOf(n, IDH)).length === 3, `D. H's three still drawn on N (${(await drawnOf(n, IDH)).length})`)
  console.log(`   sent H ${JSON.stringify(await ev(h, '__mpSpirits', 'sent'))} N ${JSON.stringify(await ev(n, '__mpSpirits', 'sent'))}`)
  ok(errs.length === 0, `E. page errors: ${errs.length} ${errs.join(' | ')}`)
} catch (e) { ok(false, `error: ${String(e).slice(0, 300)}`) } finally { await br.close() }
console.log(fails ? `FAIL (${fails})` : 'PASS'); process.exit(fails ? 1 : 0)
