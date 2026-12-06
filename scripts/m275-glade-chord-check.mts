// ── CHORD MATES SEE EACH OTHER IN THE GLADE (BETA M275 s1, play / Jin, 11-29) ───────────────────────────────────────────
// Alex 11-29: a veteran walks a newcomer / tester through the tutorial. Canon (Magii #19770): the Glade is Greg's, one place;
// the tutorial stays each keeper's own; Greg talks to the keeper whose tutorial it is; visibility is ours.
// PROD ONLY (the game socket is behind the tunnel). Three throwaway browsers at 390x844, no account, every non-GET stubbed,
// nothing of Alex's. N = a newcomer mid-tutorial (Greg not yet met, garden unfolded: wakes in the Glade), V = a veteran (tutorial
// done, garden folded) in the SAME chord who travels into the Glade, S = a stranger (no chord) also in the Glade.
// PASS = A both in the Glade, in the chord's Glade room, each in the other's peers; B V walks ~10 m: N's copy of V moves with
//   her (+ a name plate drawn on each side); C V's spirit is drawn on N's screen near V; D S opens no Glade socket and neither
//   N nor V ever has S as a peer; E N talks to Greg: N's tutorial moves on (welcome heard), V's tutorial is byte-identical
//   before / after the whole visit; F 0 page errors.
//   npx tsx scripts/m275-glade-chord-check.mts [--url https://ather.games]
import puppeteer, { type Page } from 'puppeteer-core'
import { dismissStartCard } from './lib/start-card.mts'
import { freshTut, legacyTut } from '../src/app/shimmer/open/ather/glade-tutorial'
const flag = (n: string, d: string) => { const i = process.argv.indexOf(n); return i > 0 ? process.argv[i + 1] : d }
const url = flag('--url', 'https://ather.games')
const sleep = (ms: number) => new Promise(r => setTimeout(r, ms))
let fails = 0
const ok = (c: unknown, m: string) => { console.log(`${c ? '✓' : '✗'} ${m}`); if (!c) fails++ }
const errs: string[] = []
const CODE = 'GL' + Math.random().toString(36).slice(2, 7).toUpperCase().replace(/[^A-Z2-9]/g, 'X')
const rid = (p: string) => p + Math.random().toString(36).slice(2, 8), IDN = rid('p_gn'), IDV = rid('p_gv'), IDS = rid('p_gs')
const at = Date.now() - 20 * 86400000
const V_POTS = { v0: { seed: 'mana_seed_owl', at, v: 2, tends: [], bloomed: true } }
const br = await puppeteer.launch({ protocolTimeout: 300000, executablePath: process.env.CHROME ?? '/usr/bin/chromium-browser', args: ['--no-sandbox', '--disable-dev-shm-usage', '--mute-audio', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--disable-background-timer-throttling', '--disable-backgrounding-occluded-windows', '--disable-renderer-backgrounding'] })
const poll = async (fn: () => Promise<unknown>, ms: number) => { const t = Date.now(); while (Date.now() - t < ms) { if (await fn().catch(() => false)) return (Date.now() - t) / 1000 + 0.01; await sleep(400) } return 0 }
const ev = (p: Page, obj: string, f: string, ...a: unknown[]) => p.evaluate((o: string, k: string, a: unknown[]) => (window as any)[o]?.[k]?.(...a), obj, f, a) as Promise<any>
async function open(tag: string, id: string, party: string | null, tut: unknown, pots: Record<string, any>): Promise<Page> {
  const p = await (await br.createBrowserContext()).newPage()
  await p.setViewport({ width: 1280, height: 800, deviceScaleFactor: 0.4 })   // M305 desktop layout; DPR 0.4 kept: two swiftshader pages must stay cheap
  p.on('pageerror', e => errs.push(`${tag}: ${String(e).slice(0, 180)}`))
  await p.evaluateOnNewDocument('window.__name = (f) => f')
  await p.evaluateOnNewDocument((c: string | null, id: string, s: any) => {
    if (location.protocol !== 'https:') return
    { const f = window.fetch.bind(window); window.fetch = (u, i) => ((i?.method ?? 'GET').toUpperCase() !== 'GET' && /save|garden|owner|grimoire|spirit/.test(String(u))) ? Promise.resolve(new Response('{}', { status: 200 })) : f(u, i) }
    if (sessionStorage.getItem('m275')) return; sessionStorage.setItem('m275', '1')
    localStorage.setItem('ather:shimmer:birthRune', 'star'); localStorage.setItem('ather:mp:id', id)
    if (c) localStorage.setItem('ather:mp:party', c)
    localStorage.setItem('open.tutorial.v1', JSON.stringify(s.tut))
    const ids = Object.keys(s.pots)
    if (ids.length) {
      localStorage.setItem('open.works.v1', JSON.stringify({ v: 1, rooms: [], chests: [], pieces: ids.map((k, i) => ({ id: k, item: 'spirit_planter', x: -134 + i * 3, z: 100, q: 0, placedAt: 1 })) }))
      localStorage.setItem('ather.grimoire.v1', JSON.stringify({ v: 1, pages: Object.values(s.pots).map((p: any) => ({ species: p.seed.slice(10), stage: 'seen', at: 1 })), pots: s.pots, met: [] }))
      localStorage.setItem('ather.spiritFollow.v1', JSON.stringify(ids)); localStorage.setItem('ather.spiritParty.v1', JSON.stringify(ids))
    }
  }, party, id, { tut, pots })
  return p
}
const load = async (p: Page) => {
  await p.goto(`${url}/shimmer/open/ather?spine=0&hour=13`, { waitUntil: 'load', timeout: 240000 })
  await p.waitForFunction(() => !!(window as any).__ather?.zone && !!(window as any).__mp, { timeout: 240000, polling: 1000 })
  await sleep(2500); await dismissStartCard(p).catch(() => {})
}
/** into the Glade: a newcomer's home is the Glade (M71 s1); if the page landed elsewhere first, take the map's Glade stop */
const toGlade = async (p: Page) => { await poll(async () => (await ev(p, '__ather', 'zone')) === 'glade', 20000)
  for (let i = 0; i < 4 && (await ev(p, '__ather', 'zone')) !== 'glade'; i++) { await p.evaluate(() => (window as any).__ather.travel({ kind: 'glade' })); await poll(async () => (await ev(p, '__ather', 'zone')) === 'glade', 30000) } }
const tutOf = (p: Page) => p.evaluate(() => { const k = Object.keys(localStorage).find(x => x.endsWith('open.tutorial.v1')); return k ? localStorage.getItem(k) : null }) as Promise<string | null>
const peers = async (p: Page) => ((await ev(p, '__mp', 'peers')) as any[] ?? [])
const peerAt = async (p: Page, id: string) => (await peers(p)).find(q => q.id === id) as { x: number; z: number; name: string } | undefined
const met = (a: Page, b: Page, ia: string, ib: string) => poll(async () => !!(await peerAt(a, ib)) && !!(await peerAt(b, ia)), 90000)
const plates = (p: Page) => p.evaluate(() => [...document.querySelectorAll('[data-mp-plate]')].map(e => e.textContent ?? '')) as Promise<string[]>
try {
  const n = await open('N', IDN, CODE, { ...freshTut() }, {}); await load(n)
  await toGlade(n); ok((await ev(n, '__ather', 'zone')) === 'glade', `A. N (newcomer, mid-tutorial) in the Glade (${await ev(n, '__ather', 'zone')})`)
  const v = await open('V', IDV, CODE, legacyTut(), V_POTS); await load(v)
  const vTut0 = await tutOf(v)
  await toGlade(v)
  ok((await ev(v, '__ather', 'zone')) === 'glade', `A. V (veteran) walks into the Glade (${await ev(v, '__ather', 'zone')})`)
  const zn = await ev(n, '__mp', 'zone'), zv = await ev(v, '__mp', 'zone')
  ok(zn === 'open:glade' && zv === 'open:glade', `A. both in the chord's Glade room (N ${zn} / ${await ev(n, '__mp', 'room')}, V ${zv} / ${await ev(v, '__mp', 'room')})`)
  const tMet = await met(n, v, IDN, IDV); ok(tMet, `A. each in the other's peers (${tMet} s)`)
  // B. V walks ~10 m beside N; N's copy of V moves with her
  const ns = await ev(n, '__ather', 'state'); await v.evaluate((x: number, z: number) => (window as any).__ather.tp(x, z), ns.px + 3, ns.pz + 3); await sleep(2500)
  const before = await peerAt(n, IDV), vs = await ev(v, '__ather', 'state')
  for (let i = 1; i <= 20; i++) { await v.evaluate((x: number, z: number) => (window as any).__ather.tp(x, z), vs.px + i * 0.5, vs.pz); await sleep(150) }
  await sleep(2500)
  const after = await peerAt(n, IDV), vs1 = await ev(v, '__ather', 'state')
  const moved = before && after ? Math.hypot(after.x - before.x, after.z - before.z) : 0, off = after ? Math.hypot(after.x - vs1.px, after.z - vs1.pz) : 99
  ok(moved > 6 && off < 2, `B. V walks: on N's screen she moved ${moved.toFixed(1)} m, ${off.toFixed(2)} m from where V is`)
  { const pn = await plates(n), pv = await plates(v); ok(pn.length >= 1 && pv.length >= 1, `B. name plates: N draws ${JSON.stringify(pn)}, V draws ${JSON.stringify(pv)} (peer names N->V "${after?.name}")`) }
  // C. V's spirit, drawn on N's screen near V
  { const t = await poll(async () => { const d = ((await ev(n, '__mpSpirits', 'drawn')) as any[] ?? []).filter(s => s.peer === IDV), q = await peerAt(n, IDV); return q && d.length === 1 && Math.hypot(d[0].x - q.x, d[0].z - q.z) < 9 }, 60000)
    ok(t, `C. N draws V's spirit near V (${JSON.stringify(((await ev(n, '__mpSpirits', 'drawn')) as any[] ?? []).filter(s => s.peer === IDV).map(s => s.look))}, ${t} s)`) }
  // D. a stranger in the Glade: no socket, never a peer
  const s = await open('S', IDS, null, { ...freshTut() }, {}); await load(s)
  await toGlade(s); await sleep(8000)
  const zs = await ev(s, '__mp', 'zone'), ps = await peers(s)
  ok((await ev(s, '__ather', 'zone')) === 'glade' && zs === null && ps.length === 0, `D. S (no chord) in the Glade: socket zone ${zs}, sees ${ps.length} peers`)
  ok(!(await peerAt(n, IDS)) && !(await peerAt(v, IDS)), `D. neither N nor V has S (N peers ${(await peers(n)).map(q => q.id)}, V peers ${(await peers(v)).map(q => q.id)})`)
  // E. N's tutorial is N's: N talks to Greg, the beat moves on for N only
  const nTut0 = await tutOf(n)
  await ev(n, '__ather', 'open', 'greg'); await poll(() => n.evaluate(() => document.querySelectorAll('[data-talk-option]').length > 0), 15000)
  for (let k = 0; k < 12; k++) { const has = await n.evaluate(() => { const b = document.querySelector<HTMLButtonElement>('[data-talk-option]'); b?.click(); return !!b }); if (!has) break; await sleep(800) }
  await n.keyboard.press('Escape'); await sleep(1500)
  const nTut1 = await tutOf(n)
  ok(JSON.parse(nTut0 ?? '{}')?.greg?.welcome === false && JSON.parse(nTut1 ?? '{}')?.greg?.welcome === true, `E. N's Greg beat fired for N (welcome ${JSON.parse(nTut0 ?? '{}')?.greg?.welcome} -> ${JSON.parse(nTut1 ?? '{}')?.greg?.welcome})`)
  await v.evaluate(() => (window as any).__ather.travel({ kind: 'home' })); await sleep(6000)
  const vTut1 = await tutOf(v)
  ok(!!vTut0 && vTut0 === vTut1, `E. V's tutorial unchanged before/after the Glade visit (${vTut0 === vTut1 ? 'byte-identical' : `${vTut0} -> ${vTut1}`})`)
  ok(errs.length === 0, `F. page errors: ${errs.length} ${errs.join(' | ')}`)
} catch (e) { ok(false, `error: ${String(e).slice(0, 300)}`) } finally { await br.close() }
console.log(fails ? `FAIL (${fails})` : 'PASS'); process.exit(fails ? 1 : 0)
