// ── BETA M493 s7b: THE CRUCIBLE QUEUE FROM THE SHIP (?crucibleq=1, EVERY keeper), SEPARATE PROFILES ───────────────────────────────
// (s7's same-zone Fair-lobby legs are gone with the Fair-lobby grouping: Alex 12-08 "queued FROM THE SHIP" + invite, s7b.)
// PROD. A = the owner (OWNER_KEY: env / .env; the EliteDesk has none, so run this on the box or give it one), G = a signed-out
// guest (NOT the owner). Each a browser context of its own (own storage, own tab guest id = own queue key). Saves stubbed (m360).
// PASS =
//   q0 the gates: a guest's bare Wilds = no invite prompt, no City; a guest's hand-typed ?crucible=1&squads=4&match=X = no City
//   q1 a SOLO in the line alone (the route itself, a fresh guest key): waits (waitMs 45 s, still waiting past 40 s) and is matched
//      at the 45 s mark with bots in every other seat (keepers 1)
//   q2 the INVITE: G (guest) sits on its own plot (ather page), A (owner) boards Franky on the continent (a different zone), the
//      ship's Season Crucible card lists G (the chord's cross-zone roster), A invites, G's page shows the prompt, G joins, A sees
//      'yes', A queues: ONE unit of 2; both walk into the SAME match and the SAME squad, the guest's match room is up, seats agree
//   q3 0 page errors
//   npx tsx scripts/m493-queue-check.mts [--url https://ather.games] [--out docs/looks/m493-s7b-<date>] [--gl d3d12]
import puppeteer, { type Page, type BrowserContext } from 'puppeteer-core'
import { mkdirSync, existsSync, readFileSync } from 'node:fs'
import { installGameClock, waitFor, waitGameSeconds, type Clock } from './lib/game-time.mts'
const flag = (n: string, d: string) => { const i = process.argv.indexOf(n); return i > 0 ? process.argv[i + 1] : d }
const url = flag('--url', 'https://ather.games'), out = flag('--out', `docs/looks/m493-s7b-${new Date().toISOString().slice(0, 10)}`)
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
  const r = await G.evaluate(() => ({ panel: !!document.querySelector('[data-cru-invite],[data-cru-ship-queue]'), cr: !!(window as any).__crucible, sq: !!(window as any).__crucibleSquads }))
  ok(!r.panel && !r.cr && !r.sq, `q0. guest bare Wilds: no queue UI (${r.panel}), no City (${r.cr})`)
  await load(G, '&crucible=1&squads=4&match=HANDTYPE')
  await waitGameSeconds(cG, 6)
  const r2 = await G.evaluate(() => ({ cr: !!(window as any).__crucible, party: (window as any).__mp?.party?.() ?? null }))
  ok(!r2.cr && r2.party === null, `q0. guest hand-typed match without the queue: no City (${r2.cr}), no room (${r2.party})`)

  // ── q1 a solo alone in the line: the route's own clock (the line runs on the server's wall clock, not the page's) ──
  // run from node, not in the page: the 12-09 edesk run read a page-side loop that got the SAME waiting answer (44795 ms) for 45 s while
  // a curl loop against prod matched at 45 s; the page's renderer (Wilds, 1-3 fps) is not an instrument for a server's wall clock
  const solo = await (async () => {
    const guest = 'solo' + Math.random().toString(36).slice(2, 12), t0 = Date.now(), seen: { at: number; t: any }[] = []
    const H = { 'content-type': 'application/json', origin: url }
    for (;;) {
      const t = await fetch(`${url}/api/crucible/queue`, { method: 'POST', headers: H, cache: 'no-store', body: JSON.stringify({ op: 'join', guest }) }).then(r => r.json())
      seen.push({ at: Date.now() - t0, t })
      if (t.state !== 'waiting' || Date.now() - t0 > 90000) break
      await new Promise(r => setTimeout(r, 1500))
    }
    await fetch(`${url}/api/crucible/queue`, { method: 'POST', headers: H, body: JSON.stringify({ op: 'leave', guest }) })
    const waits = seen.filter(s => s.t.state === 'waiting')
    return { first: seen[0].t, lastWait: waits[waits.length - 1]?.t ?? null, end: seen[seen.length - 1], polls: seen.length }
  })()
  console.log('  solo', JSON.stringify(solo))
  ok(solo.first.state === 'waiting' && solo.first.waitMs === 45000, `q1. a solo waits, the line's bot-fill wait is 45 s (${solo.first.waitMs})`)
  ok(!!solo.lastWait && solo.lastWait.waited >= 40000 && solo.lastWait.waited < 45000, `q1. still waiting at ${solo.lastWait?.waited} ms (alone, no match before 45 s)`)
  ok(solo.end.t.state === 'matched' && solo.end.t.keepers === 1 && solo.end.at >= 44000, `q1. matched alone at ${solo.end.at} ms (keepers ${solo.end.t.keepers}: bots take every other seat)`)
  await C0.close()
}

// ── q2 the invite: A at the ship (continent), G on its own plot ──
{
  const CHORD = 'QI' + Math.random().toString(36).slice(2, 7).toUpperCase()
  const CA = await ctx(!!KEY), CG = await ctx(false)
  console.log(`  A = ${KEY ? 'owner' : 'guest (no OWNER_KEY: the ship override will not open)'}, G = guest, chord ${CHORD}`)
  const A = await open(CA, 'A', CHORD), G = await open(CG, 'G', CHORD)
  await Promise.all([load(A, ''), load(G, '&crucibleq=1')])
  const gZone = await G.evaluate(() => (window as any).__ather?.zone?.())
  console.log('  G zone', gZone)
  // A boards Franky: the continent with the owner's ship override, at Kael's yard (m498-travelers-split-check's path)
  await A.goto(`${url}/shimmer/open/continent?hour=12&ship=open&crucibleq=1`, { waitUntil: 'load', timeout: 240000 })
  await A.waitForFunction(() => !!(window as any).__drive?.state && !!(window as any).__shipyards?.sites, { timeout: 240000, polling: 1000 }); await sleep(2500)
  await A.bringToFront(); await A.keyboard.press('KeyW'); await sleep(500)
  if (/click to resume/i.test(await A.evaluate(() => document.body.innerText))) { await A.mouse.click(640, 400); await sleep(800) }
  const toW = (s: any, lx: number, lz: number) => ({ x: s.x + s.ax[0] * lx + s.az[0] * lz, z: s.z + s.ax[1] * lx + s.az[1] * lz })
  const yawTo = (dx: number, dz: number) => Math.atan2(-dx, -dz)
  const KAEL = 'front:shipyard'
  const s = (await A.evaluate(() => (window as any).__shipyards.sites()) as any[]).find(q => q.key === KAEL)
  const g0 = toW(s, 3 + s.ramp.L + 2.5, -52)
  await A.evaluate((a, b, w) => { (window as any).__drive.footTp(a, b, w, -0.2) }, g0.x, g0.z, 0)
  const t1 = Date.now(); while (Date.now() - t1 < 240000 && !(await A.evaluate((k: string) => !!(window as any).__shipyards?.[k]?.ship?.(), KAEL))) await sleep(1000)
  const ship = await A.evaluate((k: string) => (window as any).__shipyards[k].ship(), KAEL)
  const at = toW(s, ship.lx + 3.5 + 1.5, ship.lz), mid = toW(s, ship.lx, ship.lz)
  await A.evaluate((a, b, w) => { (window as any).__drive.footTp(a, b, w, -0.1); (window as any).__drive.look(w, -0.1) }, at.x, at.z, yawTo(mid.x - at.x, mid.z - at.z))
  await sleep(2500)
  let opened = false
  for (let i = 0; i < 4 && !opened; i++) {
    await A.keyboard.down('KeyE'); await sleep(80); await A.keyboard.up('KeyE')
    const t2 = Date.now(); while (Date.now() - t2 < 15000 && !opened) { opened = !!(await A.$('[data-panel="destination-map"]')); await sleep(500) }
  }
  ok(opened && gZone === 'plot', `q2. A boards Franky (the ship panel: ${opened}) while G stands on its own plot (zone ${gZone})`)
  const card = await A.evaluate(() => !!document.querySelector('[data-panel="destination-map"] [data-col="season-crucible"] [data-cru-ship-queue]'))
  ok(card, 'q2. the ship\'s Season Crucible card is the queue (flag on)')
  // the chord's cross-zone roster lists G at the ship
  const t3 = Date.now(); let mates = 0
  while (Date.now() - t3 < 120000 && !(mates = await A.evaluate(() => document.querySelectorAll('[data-cru-mate]').length))) await sleep(1500)
  ok(mates === 1, `q2. the ship's card lists the chordmate on another plot (${mates})`)
  ok(await A.evaluate(() => { const b = document.querySelector('[data-cru-invite-go]') as HTMLButtonElement | null; b?.click(); return !!b }), 'q2. A presses Invite')
  const t4 = Date.now(); let prompt = false
  while (Date.now() - t4 < 30000 && !(prompt = await G.evaluate(() => document.querySelector('[data-cru-invite]')?.getAttribute('data-cru-invite') === 'asked'))) await sleep(1000)
  ok(prompt, 'q2. G\'s page (its plot) shows the invite prompt')
  await hideCard(G); await G.screenshot({ path: `${out}/a-guest-invite.png` })
  ok(await G.evaluate(() => { const b = document.querySelector('[data-cru-invite-yes]') as HTMLButtonElement | null; b?.click(); return !!b }), 'q2. G joins')
  const t5 = Date.now(); let yes = false
  while (Date.now() - t5 < 20000 && !(yes = await A.evaluate(() => document.querySelector('[data-cru-mate]')?.getAttribute('data-state') === 'yes'))) await sleep(1000)
  ok(yes, 'q2. the ship\'s card shows G coming')
  await hideCard(A); await A.screenshot({ path: `${out}/b-ship-panel-invite.png` })
  ok(await A.evaluate(() => { const b = document.querySelector('[data-cru-queue-go]') as HTMLButtonElement | null; b?.click(); return !!b }), 'q2. A queues')
  await sleep(4000)
  const pa = await A.evaluate(() => (window as any).__cruQueue?.() ?? null)
  console.log('  A probe', JSON.stringify(pa))
  ok(pa?.ticket?.state === 'waiting' && pa.ticket.size === 2, `q2. A + G wait as ONE unit of 2 (size ${pa?.ticket?.size})`)
  await A.screenshot({ path: `${out}/c-ship-panel-queued.png` })
  const [ua, ug] = await Promise.all([walked(A, 150), walked(G, 150)])
  console.log('  A ->', ua?.toString(), '\n  G ->', ug?.toString())
  ok(!!ua && !!ug && ua.get('match') === ug.get('match'), `q2. one match (${ua?.get('match')} / ${ug?.get('match')})`)
  ok(!!ua && !!ug && ua.get('sq') === ug.get('sq'), `q2. one squad (sq ${ua?.get('sq')} / ${ug?.get('sq')})`)
  if (ua && ug) {
    await Promise.all([afterWalk(A), afterWalk(G)])
    const cA = await installGameClock(A), cG = await installGameClock(G)
    ok(await up(G, cG), 'q2. the GUEST has the Crucible + match room up')
    ok(await up(A, cA), 'q2. A has the match up')
    await hideCard(A); await hideCard(G); await tough(A); await tough(G)
    const seated = await waitFor(cG, async () => { const a = await mr(A), b = await mr(G); return !!a && !!b && Object.keys(a.seats).length === 2 && Object.keys(b.seats).length === 2 }, { gameS: 30, capRealS: 240 })
    const MA = (await mr(A))!, MG = (await mr(G))!
    ok(seated.ok && JSON.stringify(MA.seats) === JSON.stringify(MG.seats) && MG.seats[MA.me]?.squad === MG.seats[MG.me]?.squad && MG.seats[MG.me]?.squad === Number(ug?.get('sq')),
      `q2. seated in ONE squad on both: ${JSON.stringify(MG.seats)}`)
    await G.screenshot({ path: `${out}/d-guest-in-match.png` })
  }
  await CA.close(); await CG.close()
}

ok(errs.length === 0, `q3. no page errors${errs.length ? ': ' + errs.slice(0, 4).join(' | ') : ''}`)
await br.close()
console.log(fails ? `FAIL (${fails})` : 'PASS')
process.exit(fails ? 1 : 0)
