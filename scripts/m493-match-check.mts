// ── BETA M493 s6: THE MATCH ROOM (?crucible=1&squads=4&match=<code>, owner), TWO SEPARATE PROFILES ─────────────────────────────────
// PROD, OWNER (OWNER_KEY: env / .env; the EliteDesk has it in owner.env). Two browser contexts = two profiles (own localStorage, own
// keeper id), never one profile twice. Saves stubbed (m360).
// PASS =
//   m1 both in ONE relay room, each sees the other (presence + a seat in the match); A squad 0, B squad 1; host = A (joined first)
//   m2 bots: every standing bot has exactly one runner, the two clients agree, the runner is the owner of its section (else the host)
//   m3 A's round at B (other squad) lands in B's own fight (B's log: a blow by A; B's hp drops)
//   m4 B rejoins with &sq=0 (A's squad): A's rounds at B take nothing (no friendly fire)
//   m5 A leaves: B is host, runs every bot, keeps the ledger; the bots go on moving
//   m6 ?crucible=1&squads=4 without &match / ?crucible=1 alone / the bare Wilds: no match room (party null), as before
//   m7 relay load: each client's cru.* sends per second; 0 page errors
//   npx tsx scripts/m493-match-check.mts [--url https://ather.games] [--out docs/looks/m493-s6-<date>] [--gl d3d12]
import puppeteer, { type Page, type BrowserContext } from 'puppeteer-core'
import { mkdirSync, existsSync, readFileSync } from 'node:fs'
import { installGameClock, waitFor, waitGameSeconds, type Clock } from './lib/game-time.mts'
const flag = (n: string, d: string) => { const i = process.argv.indexOf(n); return i > 0 ? process.argv[i + 1] : d }
const url = flag('--url', 'https://ather.games'), out = flag('--out', `docs/looks/m493-s6-${new Date().toISOString().slice(0, 10)}`)
const GL = flag('--gl', 'swiftshader')
const glArgs = GL === 'd3d12' ? ['--use-gl=angle', '--use-angle=gl-egl', '--ignore-gpu-blocklist', '--enable-gpu-rasterization'] : ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader']
const glEnv = GL === 'd3d12' ? { ...process.env, GALLIUM_DRIVER: 'd3d12', LD_LIBRARY_PATH: ['/usr/lib/wsl/lib', process.env.LD_LIBRARY_PATH].filter(Boolean).join(':') } : process.env
const KEY = process.env.OWNER_KEY || (existsSync('.env') ? /OWNER_KEY=(.+)/.exec(readFileSync('.env', 'utf8'))?.[1]?.trim() : undefined)
if (!KEY) { console.log('no OWNER_KEY (env or .env)'); process.exit(2) }
mkdirSync(out, { recursive: true })
const CODE = 'T' + Math.random().toString(36).slice(2, 7).toUpperCase()
let fails = 0
const ok = (c: unknown, m: string) => { console.log(`${c ? '✓' : '✗'} ${m}`); if (!c) fails++ }
const errs: string[] = []
const br = await puppeteer.launch({ env: glEnv as Record<string, string>, protocolTimeout: 900000, executablePath: process.env.CHROME ?? '/usr/bin/chromium-browser', args: ['--no-sandbox', '--disable-dev-shm-usage', '--mute-audio', ...glArgs, '--disable-background-timer-throttling', '--disable-backgrounding-occluded-windows', '--disable-renderer-backgrounding'] })
const base = { 'open.tutorial.v1': { v: 1, live: false, greg: { welcome: true, moglins: true, spirits: true, wilds: true }, heard: ['otto', 'tess', 'bonn', 'fennel'], gifts: ['grimoire', 'spike', 'pruner', 'seeds', 'bait', 'rinquest'], owned: true } }
async function ctx(): Promise<BrowserContext> {
  const c = await br.createBrowserContext()
  const op = await c.newPage(); await op.goto(`${url}/owner?key=${encodeURIComponent(KEY!)}`, { waitUntil: 'domcontentloaded', timeout: 120000 }); await op.close()
  return c
}
async function open(c: BrowserContext, tag: string): Promise<Page> {
  const p = await c.newPage()
  await p.setViewport({ width: 1280, height: 800, deviceScaleFactor: 0.5 })
  p.on('pageerror', e => errs.push(`${tag}: ${String(e).slice(0, 180)}`))
  await p.evaluateOnNewDocument('window.__name = (f) => f')
  await p.evaluateOnNewDocument((s: string) => {
    if (location.protocol !== 'https:') return
    { const f = window.fetch.bind(window); window.fetch = (u, i) => ((i?.method ?? 'GET').toUpperCase() !== 'GET' && /save|garden|owner/.test(String(u))) ? Promise.resolve(new Response('{}', { status: 200 })) : f(u, i) }
    if (sessionStorage.getItem('m493')) return; sessionStorage.setItem('m493', '1')
    localStorage.setItem('ather:shimmer:birthRune', 'star')
    for (const [k, v] of Object.entries(JSON.parse(s))) localStorage.setItem(k, typeof v === 'string' ? v : JSON.stringify(v))
  }, JSON.stringify(base))
  const cdp = await p.createCDPSession(); await cdp.send('Emulation.setFocusEmulationEnabled', { enabled: true }).catch(() => {}); await cdp.send('Page.setWebLifecycleState', { state: 'active' }).catch(() => {})
  return p
}
const load = async (p: Page, q: string) => {
  await p.goto(`${url}/shimmer/open/ather?spine=0&hour=13${q}`, { waitUntil: 'load', timeout: 240000 })
  await p.waitForFunction(() => !!(window as any).__ather?.zone && !!(window as any).__ather?.wmNodes, { timeout: 240000, polling: 1000 })
}
const hideCard = (p: Page) => p.evaluate(() => { const hits = [...document.querySelectorAll('div')].filter(d => (d.textContent ?? '').includes('Click to play')); for (const d of hits.filter(d => !hits.some(o => o !== d && d.contains(o)))) (d as HTMLElement).style.visibility = 'hidden' }).catch(() => {})
const tough = (p: Page) => p.evaluate(() => { const k = (window as any).__ather.combat?.()?.keeper; if (k) { k.maxHp = 1e6; k.hp = 1e6 } }).catch(() => {})
type KB = { id: string; squad: number; x: number; y: number; z: number; level: number; down: boolean; section: string }
type MR = { code: string; me: string; host: string | null; order: string[]; seats: Record<string, { squad: number; member: number }>; owners: Record<string, string>; runners: Record<string, string | null>; runs: string[]
  ledger: { host: string | null; alive: number[]; winner: number; kills: Record<string, number> }; mySquad: number | null; myHp: number | null; keepers: KB[]; taken: { by: string; on: string; raw: number }[]
  sent: Record<string, number>; heard: Record<string, number>; secs: number; rate: number; handovers: unknown[] }
const mr = (p: Page) => p.evaluate(() => (window as any).__crucibleSquads?.match?.() ?? null) as Promise<MR | null>
const bodies = (p: Page) => p.evaluate(() => (window as any).__crucibleSquads?.pvp()?.bodies ?? []) as Promise<{ id: string; x: number; z: number; down: boolean; level: number; y: number }[]>
const mpOf = (p: Page) => p.evaluate(() => { const m = (window as any).__mp; return m ? { room: m.room(), party: m.party(), status: m.status(), peers: m.peers().map((q: any) => q.id) } : null }) as Promise<{ room: string | null; party: string | null; status: string; peers: string[] } | null>
const up = async (p: Page, clk: Clock) => (await waitFor(clk, () => p.evaluate(() => !!(window as any).__crucibleSquads?.match?.() && (window as any).__ather.zone() === 'wilds'), { gameS: 60, minRealS: 60, capRealS: 400 })).ok

// ── m1 ──
const CA = await ctx(), CB = await ctx()
const A = await open(CA, 'A'), cA = await installGameClock(A)
await load(A, `&crucible=1&squads=4&pad=2&match=${CODE}`)
ok(await up(A, cA), `m1. A up in match ${CODE}`)
await tough(A); await hideCard(A)
const B = await open(CB, 'B'), cB = await installGameClock(B)
await load(B, `&crucible=1&squads=4&pad=7&match=${CODE}`)
ok(await up(B, cB), 'm1. B up')
await tough(B); await hideCard(B)
const both = await waitFor(cB, async () => { const a = await mr(A), b = await mr(B); return !!a && !!b && Object.keys(a.seats).length === 2 && Object.keys(b.seats).length === 2 }, { gameS: 30, capRealS: 240 })
let MA = (await mr(A))!, MB = (await mr(B))!
const [mA, mB] = [await mpOf(A), await mpOf(B)]
console.log('  A', MA.me, 'B', MB.me, 'rooms', mA?.room, mB?.room, 'party', mA?.party)
ok(both.ok && MA.me !== MB.me, `m1. two keepers (two profiles: ${MA.me} / ${MB.me}) seated on both clients`)
ok(!!mA?.room && mA.room === mB?.room && mA.party === 'CRU' + CODE && mA.peers.includes(MB.me) && mB!.peers.includes(MA.me), `m1. one relay room (${mA?.room}), each sees the other`)
ok(MA.seats[MA.me]?.squad === 0 && MA.seats[MB.me]?.squad === 1 && JSON.stringify(MA.seats) === JSON.stringify(MB.seats), `m1. seats agree: A squad ${MA.seats[MA.me]?.squad}, B squad ${MA.seats[MB.me]?.squad}`)
ok(MA.host === MA.me && MB.host === MA.me, `m1. host = A (first in) on both`)
// B stands where A sees it
const kbA = MA.keepers.find(k => k.id === MB.me), kbB = MB.keepers.find(k => k.id === MB.me)
ok(!!kbA && !!kbB && Math.hypot(kbA.x - kbB.x, kbA.z - kbB.z) < 3, `m1. A draws B's body where B stands (${kbA && kbB ? Math.hypot(kbA.x - kbB.x, kbA.z - kbB.z).toFixed(2) : '?'} m off)`)
await A.screenshot({ path: `${out}/a-A-sees-B.png` })

// ── m2 bots ──
{
  await waitGameSeconds(cA, 3)
  MA = (await mr(A))!; MB = (await mr(B))!
  const live = (await bodies(A)).filter(b => !b.down).map(b => b.id)
  const one = live.filter(id => MA.runs.includes(id) !== MB.runs.includes(id)).length
  const agree = live.filter(id => MA.runners[id] === MB.runners[id]).length
  console.log('  owners A', JSON.stringify(MA.owners), 'B', JSON.stringify(MB.owners), 'runs A', MA.runs.length, 'B', MB.runs.length)
  ok(one >= live.length - 1 && agree >= live.length - 1, `m2. ${live.length} standing bots: ${one} run by exactly one client, runners agree on ${agree}`)
  const bb = await bodies(A)
  const bySection = bb.filter(b => !b.down).every(b => { const r = MA.runners[b.id]; return r === MA.me || r === MB.me })
  ok(bySection && MB.runs.length + MA.runs.length >= live.length - 1, `m2. every bot is run by a keeper of the match (A ${MA.runs.length}, B ${MB.runs.length}); B's section's bots are B's: ${Object.entries(MA.owners).filter(([, o]) => o === MB.me).map(([s]) => s).join(',') || '-'}`)
}

// ── m3 A shoots B ──
const shootAt = (p: Page, id: string) => p.evaluate((id: string) => {
  const c = (window as any).__ather.combat(), k = c.keeper.at, t = (window as any).__crucibleSquads.match().keepers.find((b: any) => b.id === id)
  if (!k || !t) return null
  const e = { x: k.x, y: (k.y ?? t.y) + 1.55, z: k.z }
  const dx = t.x - e.x, dy = (t.y + 1.0) - e.y, dz = t.z - e.z, L = Math.hypot(dx, dy, dz), v = 120
  c.rounds.push({ x: e.x, y: e.y, z: e.z, vx: dx / L * v, vy: dy / L * v, vz: dz / L * v, life: 1, dmg: c.gun.damage, crit: c.gun.crit, from: { ...e }, gun: c.gun.id })
  return c.gun.id
}, id)
async function faceOff() {
  const a = (await mr(A))!.keepers.find(k => k.id === MA.me)!
  await B.evaluate((x: number, z: number, y: number) => { const w = (window as any).__ather; w.tp(x, z, Math.PI, y) }, a.x, a.z + 10, a.y + 0.1)
  await waitFor(cA, async () => { const k = (await mr(A))!.keepers.find(k => k.id === MB.me); return !!k && Math.hypot(k.x - a.x, k.z - (a.z + 10)) < 1.5 }, { gameS: 10, capRealS: 120 })
}
{
  await faceOff()
  const hp0 = (await mr(B))!.myHp ?? 0
  let gun: string | null = null
  const hit = await waitFor(cB, async () => { gun = await shootAt(A, MB.me); await waitGameSeconds(cA, 0.4); return (await mr(B))!.taken.some(t => t.by === MA.me) }, { gameS: 20, capRealS: 240 })
  const MB3 = (await mr(B))!, blows = MB3.taken.filter(t => t.by === MA.me)
  ok(hit.ok && blows.length > 0, `m3. A's ${gun} round at B (other squad) lands in B's fight: ${blows.length} blow(s) by A, raw ${blows[0]?.raw}`)
  ok((MB3.myHp ?? hp0) < hp0, `m3. B's hp ${hp0} -> ${MB3.myHp}`)
  await A.screenshot({ path: `${out}/b-A-shoots-B.png` })
}

// ── m4 same squad ──
{
  await load(B, `&crucible=1&squads=4&pad=7&match=${CODE}&sq=0`)
  ok(await up(B, cB), 'm4. B back with &sq=0')
  await tough(B); await hideCard(B)
  const same = await waitFor(cA, async () => { const a = await mr(A), b = await mr(B); return !!a && !!b && a.seats[MB.me]?.squad === 0 && b.seats[MB.me]?.squad === 0 }, { gameS: 30, capRealS: 240 })
  MA = (await mr(A))!
  ok(same.ok && MA.host === MA.me, `m4. B now in A's squad (squad ${MA.seats[MB.me]?.squad}, member ${MA.seats[MB.me]?.member}); A still host`)
  await faceOff()
  const t0 = (await mr(B))!.taken.filter(t => t.by === MA.me).length
  for (let i = 0; i < 8; i++) { await shootAt(A, MB.me); await waitGameSeconds(cA, 0.4) }
  await waitGameSeconds(cB, 2)
  const t1 = (await mr(B))!.taken.filter(t => t.by === MA.me).length
  ok(t1 === t0 && t0 === 0, `m4. same squad: 8 rounds from A, B took ${t1 - t0} (no friendly fire)`)
}

// ── m7 relay load (before A leaves) ──
{
  MA = (await mr(A))!; MB = (await mr(B))!
  console.log('  sent A', JSON.stringify(MA.sent), 'B', JSON.stringify(MB.sent), 'heard B', JSON.stringify(MB.heard))
  ok(MA.rate > 0 && MA.rate <= 12 && MB.rate <= 12, `m7. relay load: A ${MA.rate.toFixed(1)} cru words/s, B ${MB.rate.toFixed(1)}/s (cap 20/s a socket)`)
}

// ── m5 A leaves ──
{
  const before = await bodies(B)
  await A.close()
  const ho = await waitFor(cB, async () => { const b = await mr(B); return !!b && b.host === b.me && Object.keys(b.seats).length === 1 }, { gameS: 30, minRealS: 8, capRealS: 240 })
  await waitGameSeconds(cB, 4)
  MB = (await mr(B))!
  const live = (await bodies(B)).filter(b => !b.down)
  ok(ho.ok && MB.host === MB.me && MB.ledger.host === MB.me, `m5. A left: B is host (${MB.host === MB.me}) and keeps the ledger (alive ${MB.ledger.alive.join('/')})`)
  ok(live.every(b => MB.runs.includes(b.id)), `m5. B runs every standing bot (${MB.runs.length}/${live.length})`)
  const after = await bodies(B)
  const moved = after.filter(b => { const o = before.find(x => x.id === b.id); return o && !b.down && Math.hypot(b.x - o.x, b.z - o.z) > 0.5 }).length
  ok(moved >= 3, `m5. the bots go on moving under B (${moved} moved)`)
  await B.screenshot({ path: `${out}/c-B-host.png` })
}

// ── m6 the gates unchanged ──
for (const [q, tag] of [['&crucible=1&squads=4', 'squads, no match'], ['&crucible=1', '?crucible=1 alone'], ['', 'bare Wilds']] as const) {
  await load(B, q)
  await waitGameSeconds(cB, 6)
  const r = await B.evaluate(() => ({ m: (window as any).__crucibleSquads?.match?.() ?? null, party: (window as any).__mp?.party?.() ?? null, sq: !!(window as any).__crucibleSquads, cr: !!(window as any).__crucible }))
  ok(r.m === null && r.party === null && r.sq === (tag === 'squads, no match') && r.cr === (tag !== 'bare Wilds'), `m6. ${tag}: no match room (party ${r.party}), squads ${r.sq}, City ${r.cr}`)
}

ok(errs.length === 0, `m7. no page errors${errs.length ? ': ' + errs.slice(0, 4).join(' | ') : ''}`)
await br.close()
console.log(fails ? `FAIL (${fails})` : 'PASS')
process.exit(fails ? 1 : 0)
