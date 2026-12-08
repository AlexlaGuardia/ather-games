// ── BETA M493 s7: THE CRUCIBLE QUEUE (?crucibleq=1, EVERY keeper), SEPARATE PROFILES ──────────────────────────────────────────────
// PROD. A = the owner (OWNER_KEY: env / .env / the EliteDesk's owner.env; without it A is a second guest), B / C / D = signed-out
// guests (NOT the owner). Each a browser context of its own (own storage, own tab guest id = own queue key). Saves stubbed (m360).
// PASS =
//   q0 the gates: a guest's bare Wilds = no queue panel, no City; a guest's hand-typed ?crucible=1&squads=4&match=X (no queue) = no City
//   q1 two SOLOS (A owner + B guest) press Queue: after the line's clock both walk into the SAME match code, the SAME squad (solos
//      pack), the guest's Crucible + match room are up, each sees the other in the room, seats agree
//   q2 a 2-keeper CHORD (C + D, guests, one chord code): the Fair lobby lists both at the panel, both press Queue, the lobby host
//      queues for both: both walk into the SAME match and the SAME squad
//   q3 0 page errors
//   npx tsx scripts/m493-queue-check.mts [--url https://ather.games] [--out docs/looks/m493-s7-<date>] [--gl d3d12]
import puppeteer, { type Page, type BrowserContext } from 'puppeteer-core'
import { mkdirSync, existsSync, readFileSync } from 'node:fs'
import { installGameClock, waitFor, waitGameSeconds, type Clock } from './lib/game-time.mts'
const flag = (n: string, d: string) => { const i = process.argv.indexOf(n); return i > 0 ? process.argv[i + 1] : d }
const url = flag('--url', 'https://ather.games'), out = flag('--out', `docs/looks/m493-s7-${new Date().toISOString().slice(0, 10)}`)
const GL = flag('--gl', 'swiftshader')
const glArgs = GL === 'd3d12' ? ['--use-gl=angle', '--use-angle=gl-egl', '--ignore-gpu-blocklist', '--enable-gpu-rasterization'] : ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader']
const glEnv = GL === 'd3d12' ? { ...process.env, GALLIUM_DRIVER: 'd3d12', LD_LIBRARY_PATH: ['/usr/lib/wsl/lib', process.env.LD_LIBRARY_PATH].filter(Boolean).join(':') } : process.env
const KEY = process.env.OWNER_KEY || (existsSync('.env') ? /OWNER_KEY=(.+)/.exec(readFileSync('.env', 'utf8'))?.[1]?.trim() : undefined)
mkdirSync(out, { recursive: true })
let fails = 0
const ok = (c: unknown, m: string) => { console.log(`${c ? '✓' : '✗'} ${m}`); if (!c) fails++ }
const errs: string[] = []
const br = await puppeteer.launch({ env: glEnv as Record<string, string>, protocolTimeout: 900000, executablePath: process.env.CHROME ?? '/usr/bin/chromium-browser', args: ['--no-sandbox', '--disable-dev-shm-usage', '--mute-audio', ...glArgs, '--disable-background-timer-throttling', '--disable-backgrounding-occluded-windows', '--disable-renderer-backgrounding'] })
const base = { 'open.tutorial.v1': { v: 1, live: false, greg: { welcome: true, moglins: true, spirits: true, wilds: true }, heard: ['otto', 'tess', 'bonn', 'fennel'], gifts: ['grimoire', 'spike', 'pruner', 'seeds', 'bait', 'rinquest'], owned: true } }
async function ctx(owner: boolean): Promise<BrowserContext> {
  const c = await br.createBrowserContext()
  if (owner) { const op = await c.newPage(); await op.goto(`${url}/owner?key=${encodeURIComponent(KEY!)}`, { waitUntil: 'domcontentloaded', timeout: 120000 }); await op.close() }
  return c
}
async function open(c: BrowserContext, tag: string, chord?: string): Promise<Page> {
  const p = await c.newPage()
  await p.setViewport({ width: 1280, height: 800, deviceScaleFactor: 0.5 })
  p.on('pageerror', e => errs.push(`${tag}: ${String(e).slice(0, 180)}`))
  await p.evaluateOnNewDocument('window.__name = (f) => f')
  await p.evaluateOnNewDocument((s: string) => {
    if (location.protocol !== 'https:') return
    { const f = window.fetch.bind(window); window.fetch = (u, i) => ((i?.method ?? 'GET').toUpperCase() !== 'GET' && /save|garden|owner/.test(String(u))) ? Promise.resolve(new Response('{}', { status: 200 })) : f(u, i) }
    if (sessionStorage.getItem('m493')) return; sessionStorage.setItem('m493', '1')
    localStorage.setItem('ather:shimmer:birthRune', 'star')
    if (s.includes('"__chord"')) localStorage.setItem('ather:mp:party', JSON.parse(s).__chord)
    for (const [k, v] of Object.entries(JSON.parse(s))) localStorage.setItem(k, typeof v === 'string' ? v : JSON.stringify(v))
  }, JSON.stringify(chord ? { ...base, __chord: chord } : base))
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
const sleep = (ms: number) => new Promise(r => setTimeout(r, ms))
const panel = (p: Page) => p.evaluate(() => ({ panel: !!document.querySelector('[data-cru-queue]'), probe: (window as any).__cruQueue?.() ?? null })).catch(() => ({ panel: false, probe: null }))
const press = (p: Page) => p.evaluate(() => { const b = document.querySelector('[data-cru-queue-go]') as HTMLButtonElement | null; b?.click(); return !!b })
/** wait (real time: the line's clock is the server's wall clock) until the page has walked into a match URL, then for the match */
async function walked(p: Page, capS = 120): Promise<URLSearchParams | null> {
  const t0 = Date.now()
  while (Date.now() - t0 < capS * 1000) { if (p.url().includes('match=')) return new URL(p.url()).searchParams; await sleep(1000) }
  return null
}
const afterWalk = async (p: Page) => { await p.waitForFunction(() => !!(window as any).__ather?.zone && !!(window as any).__ather?.wmNodes, { timeout: 240000, polling: 1000 }) }

// ── q0 the gates, a guest ──
{
  const C0 = await ctx(false), G = await open(C0, 'G0'), cG = await installGameClock(G)
  await load(G, '')
  await waitGameSeconds(cG, 4)
  const r = await G.evaluate(() => ({ panel: !!document.querySelector('[data-cru-queue]'), cr: !!(window as any).__crucible, sq: !!(window as any).__crucibleSquads }))
  ok(!r.panel && !r.cr && !r.sq, `q0. guest bare Wilds: no queue panel (${r.panel}), no City (${r.cr})`)
  await load(G, '&crucible=1&squads=4&match=HANDTYPE')
  await waitGameSeconds(cG, 6)
  const r2 = await G.evaluate(() => ({ cr: !!(window as any).__crucible, party: (window as any).__mp?.party?.() ?? null }))
  ok(!r2.cr && r2.party === null, `q0. guest hand-typed match without the queue: no City (${r2.cr}), no room (${r2.party})`)
  await C0.close()
}

// ── q1 two solos ──
{
  const CA = await ctx(!!KEY), CB = await ctx(false)
  console.log(`  A = ${KEY ? 'owner' : 'guest (no OWNER_KEY)'}, B = guest`)
  const A = await open(CA, 'A'), B = await open(CB, 'B')
  await Promise.all([load(A, '&crucibleq=1'), load(B, '&crucibleq=1')])
  const [pa, pb] = [await panel(A), await panel(B)]
  ok(pa.panel && pb.panel && pb.probe && !pb.probe.queued, `q1. the queue panel is up for the owner (${pa.panel}) and the guest (${pb.panel})`)
  const cr0 = await B.evaluate(() => !!(window as any).__crucible)
  ok(!cr0, 'q1. the queue page itself has no City (the flag only adds the panel)')
  await A.screenshot({ path: `${out}/a-panel.png` })
  ok(await press(A) && await press(B), 'q1. both press Queue')
  await sleep(4000)
  const wa = await panel(A)
  console.log('  A ticket', JSON.stringify(wa.probe?.ticket))
  ok(wa.probe?.ticket?.state === 'waiting' && wa.probe.ticket.inLine >= 2, `q1. waiting together: ${wa.probe?.ticket?.inLine} in line`)
  await A.screenshot({ path: `${out}/b-waiting.png` })
  const [ua, ub] = await Promise.all([walked(A), walked(B)])
  console.log('  A ->', ua?.toString(), '\n  B ->', ub?.toString())
  ok(!!ua && !!ub && ua.get('match') === ub.get('match'), `q1. two solos -> ONE match (${ua?.get('match')} / ${ub?.get('match')})`)
  ok(!!ua && !!ub && ua.get('sq') === ub.get('sq'), `q1. and ONE squad (sq ${ua?.get('sq')} / ${ub?.get('sq')})`)
  await Promise.all([afterWalk(A), afterWalk(B)])
  const cA = await installGameClock(A), cB = await installGameClock(B)
  ok(await up(B, cB), 'q1. the GUEST (not the owner) has the Crucible + match up')
  ok(await up(A, cA), 'q1. A has the match up')
  await hideCard(A); await hideCard(B); await tough(A); await tough(B)
  const seated = await waitFor(cB, async () => { const a = await mr(A), b = await mr(B); return !!a && !!b && Object.keys(a.seats).length === 2 && Object.keys(b.seats).length === 2 }, { gameS: 30, capRealS: 240 })
  const MA = (await mr(A))!, MB = (await mr(B))!, mB = await mpOf(B)
  ok(seated.ok && JSON.stringify(MA.seats) === JSON.stringify(MB.seats), `q1. seats agree on both: ${JSON.stringify(MB.seats)}`)
  ok(MB.seats[MA.me]?.squad === MB.seats[MB.me]?.squad && MB.seats[MB.me]?.squad === Number(ub?.get('sq')), `q1. both seated in the queue's squad ${ub?.get('sq')}`)
  ok(!!mB && mB.party === 'CRU' + ub?.get('match') && mB.peers.includes(MA.me), `q1. the guest is in room ${mB?.party} and sees A`)
  // the guest plays: walk forward, the keeper moves
  const pos0 = await B.evaluate(() => { const k = (window as any).__ather.wmGround?.(); return k ? { x: k.x, z: k.z } : null })
  await B.bringToFront(); await B.keyboard.down('w'); await waitGameSeconds(cB, 3); await B.keyboard.up('w')
  const pos1 = await B.evaluate(() => { const k = (window as any).__ather.wmGround?.(); return k ? { x: k.x, z: k.z } : null })
  console.log('  B pos', JSON.stringify(pos0), '->', JSON.stringify(pos1))
  if (pos0 && pos1) ok(Math.hypot(pos1.x - pos0.x, pos1.z - pos0.z) > 0.5, `q1. the guest walks in the match (${Math.hypot(pos1.x - pos0.x, pos1.z - pos0.z).toFixed(1)} m)`)
  else console.log('  (no __ather.pos probe: walk not measured)')
  await B.screenshot({ path: `${out}/c-guest-in-match.png` })
  await CA.close(); await CB.close()
}

// ── q2 a chord of 2 ──
{
  const CHORD = 'QC' + Math.random().toString(36).slice(2, 7).toUpperCase()
  const CC = await ctx(false), CD = await ctx(false)
  const C = await open(CC, 'C', CHORD), D = await open(CD, 'D', CHORD)
  await Promise.all([load(C, '&crucibleq=1'), load(D, '&crucibleq=1')])
  // a chord shares a relay instance per ZONE (the Fair lobby's rule: chordmates in the same Wilds); a fresh guest wakes on its own plot,
  // so both walk out to Greg's waymark first, as a chord heading for the Crucible would
  // travel says 'The Wilds are still loading' (and does nothing) until the Wilds are in: ask again every 15 s, as a keeper would
  for (const p of [C, D]) {
    const t1 = Date.now()
    while (Date.now() - t1 < 300000 && await p.evaluate(() => (window as any).__ather?.zone?.()) !== 'wilds') {
      await p.evaluate(() => (window as any).__ather.travel({ kind: 'waymark', w: { id: 'greg', tile: 'first-wilds', x: -300, y: 0, z: 300, biome: 2, made: 0 } })).catch(() => {})
      await sleep(15000)
    }
  }
  console.log('  zones', await C.evaluate(() => (window as any).__ather?.zone?.()), await D.evaluate(() => (window as any).__ather?.zone?.()))
  const t0 = Date.now()
  let pc = await panel(C), pd = await panel(D)
  while (Date.now() - t0 < 90000 && !(pc.probe?.lobby === 2 && pd.probe?.lobby === 2)) { await sleep(1500); pc = await panel(C); pd = await panel(D) }
  console.log('  lobby C', JSON.stringify(pc.probe), 'D', JSON.stringify(pd.probe), 'mp C', JSON.stringify(await mpOf(C)))
  ok(pc.probe?.lobby === 2 && pd.probe?.lobby === 2, `q2. the chord's lobby lists both at the panel (C ${pc.probe?.lobby}, D ${pd.probe?.lobby})`)
  ok(pc.probe?.host !== pd.probe?.host, `q2. exactly one lobby host (C ${pc.probe?.host}, D ${pd.probe?.host})`)
  ok(await press(C) && await press(D), 'q2. both press Queue')
  await sleep(4000)
  const host = pc.probe?.host ? C : D, hp = await panel(host)
  console.log('  host ticket', JSON.stringify(hp.probe?.ticket))
  ok(hp.probe?.ticket?.state === 'waiting' && hp.probe.ticket.size === 2, `q2. the host queues ONE unit of 2 (size ${hp.probe?.ticket && 'size' in hp.probe.ticket ? hp.probe.ticket.size : '?'})`)
  await C.screenshot({ path: `${out}/d-chord-waiting.png` })
  const [uc, ud] = await Promise.all([walked(C), walked(D)])
  console.log('  C ->', uc?.toString(), '\n  D ->', ud?.toString())
  ok(!!uc && !!ud && uc.get('match') === ud.get('match') && uc.get('sq') === ud.get('sq'), `q2. the chord lands in ONE match (${uc?.get('match')}) and ONE squad (${uc?.get('sq')} / ${ud?.get('sq')})`)
  if (uc && ud) {
    await Promise.all([afterWalk(C), afterWalk(D)])
    const cC = await installGameClock(C), cD = await installGameClock(D)
    ok(await up(C, cC) && await up(D, cD), 'q2. both chordmates have the match up')
    const s = await waitFor(cD, async () => { const a = await mr(C), b = await mr(D); return !!a && !!b && Object.keys(b.seats).length === 2 && Object.keys(a.seats).length === 2 }, { gameS: 30, capRealS: 240 })
    const MC = (await mr(C))!, MD = (await mr(D))!
    ok(s.ok && MD.seats[MC.me]?.squad === MD.seats[MD.me]?.squad, `q2. seated together: ${JSON.stringify(MD.seats)}`)
    await D.screenshot({ path: `${out}/e-chord-in-match.png` })
  }
  await CC.close(); await CD.close()
}

ok(errs.length === 0, `q3. no page errors${errs.length ? ': ' + errs.slice(0, 4).join(' | ') : ''}`)
await br.close()
console.log(fails ? `FAIL (${fails})` : 'PASS')
process.exit(fails ? 1 : 0)
