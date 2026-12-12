// ── M520 s1: THE UNIVERSAL CHORD LOBBY, CRUCIBLE DRESSING, OPENED FROM THE SHIP (?crucibleq=1) ─────────────────────────────────────
// PROD, EliteDesk (the continent + the Ather are 3D worlds: never the box browser). A = the owner (OWNER_KEY: edesk owner.env / .env;
// the ship override needs it), G = a signed-out guest in A's chord on its own plot (so the chord stands on A's stage). Saves stubbed.
// PASS =
//   l1 A boards Franky; the Season Crucible card is the destination picker (no s7b queue card); Crucible -> the lobby opens in the
//      Crucible dressing: title band, four places (dressing seats), open seats say Bot, A + G both stand on the stage (chord visible),
//      LAUNCH / LAUNCH NOW / ABORT there
//   l2 ABORT leg: Launch -> searching, the line's wait is the 300 s cap (waitMs 300000, the clock reads <= 5:00 and > 4:30); Abort ->
//      back to the lobby (phase open, still open, out of the line); Abort again -> the lobby shuts
//   l3 LAUNCH NOW leg: reopen, Launch now -> matched at once (no 300 s wait) -> A walks into a match URL and the match room is up
//   l5 (s2) THE MATE'S SIDE: A invites the chord; G accepts -> G stands in the SAME lobby (Crucible dressing, role mate): A + G on
//      G's stage, Abort only (no Launch: the host launches), nothing of the world drawn over it (minimap / toasts / prompts: the
//      lobby is the top element at the corners + centre); A Launches -> G's lobby searches on the host's clock (waitMs 300000,
//      <= 5:00 and > 4:30); G Aborts -> G's lobby shuts, G is out of the unit (A sees Not coming); A Aborts -> back open
//   l6 (s4) THE CHORD GOES IN TOGETHER (l3 runs with G in the unit): A invites again, G says yes; A presses Launch now -> both
//      lobbies read going, A + G walk into ONE match + ONE squad (own pads), both match rooms up, seated in one squad on both
//   l4 0 page errors
//   npx tsx scripts/m520-lobby-check.mts [--url https://ather.games] [--out docs/looks/m520-s1-<date>] [--gl d3d12]
//   npx tsx scripts/m493-queue-check.mts [--url https://ather.games] [--out docs/looks/m520-s1-<date>] [--gl d3d12]
import puppeteer, { type Page, type BrowserContext } from 'puppeteer-core'
import { mkdirSync, existsSync, readFileSync } from 'node:fs'
import { installGameClock, waitFor, waitGameSeconds, type Clock } from './lib/game-time.mts'
import { dismissStartCard } from './lib/start-card.mts'
const flag = (n: string, d: string) => { const i = process.argv.indexOf(n); return i > 0 ? process.argv[i + 1] : d }
const url = flag('--url', 'https://ather.games'), out = flag('--out', `docs/looks/m520-s2-${new Date().toISOString().slice(0, 10)}`)
const GL = flag('--gl', 'swiftshader')
const glArgs = GL === 'd3d12' ? ['--use-gl=angle', '--use-angle=gl-egl', '--ignore-gpu-blocklist', '--enable-gpu-rasterization'] : ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader']
const glEnv = GL === 'd3d12' ? { ...process.env, GALLIUM_DRIVER: 'd3d12', LD_LIBRARY_PATH: ['/usr/lib/wsl/lib', process.env.LD_LIBRARY_PATH].filter(Boolean).join(':') } : process.env
const KEY = process.env.OWNER_KEY || (existsSync('.env') ? /OWNER_KEY=(.+)/.exec(readFileSync('.env', 'utf8'))?.[1]?.trim() : undefined)
mkdirSync(out, { recursive: true })
let fails = 0
const ok = (c: unknown, m: string) => { console.log(`${c ? '✓' : '✗'} ${m}`); if (!c) fails++ }
const errs: string[] = []
const wsTrail = new Map<string, string[]>()   // M520 s2c trace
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
    if (sessionStorage.getItem('m520')) return; sessionStorage.setItem('m520', '1')
    localStorage.setItem('ather:shimmer:birthRune', 'star')
    if (s.includes('"__chord"')) localStorage.setItem('ather:mp:party', JSON.parse(s).__chord)
    for (const [k, v] of Object.entries(JSON.parse(s))) localStorage.setItem(k, typeof v === 'string' ? v : JSON.stringify(v))
  }, JSON.stringify(chord ? { ...base, __chord: chord } : base))
  // M520 s2b: each queue POST's landing time + the page's visibility, and a 1 s heartbeat (its lateness = main-thread stall)
  await p.evaluateOnNewDocument(() => {
    const w = window as any, log: string[] = (w.__cruLog = []), t0 = (w.__cruT0 = Date.now()), f = window.fetch.bind(window)
    const vis = () => `${document.visibilityState[0]}${document.hidden ? 'H' : ''}${document.hasFocus() ? 'F' : ''}`
    window.fetch = (u, i) => {
      if (!/crucible\/queue/.test(String(u)) || (i?.method ?? 'GET').toUpperCase() !== 'POST') return f(u, i)
      const s = Date.now(), op = (() => { try { return JSON.parse(String(i?.body)).op ?? 'line' } catch { return '?' } })()
      return f(u, i).then(r => { r.clone().json().then(j => {
        if (op === 'invites' || op === 'answer') log.push(`${((s - t0) / 1000).toFixed(1)}+${Date.now() - s}ms ${op}:${j?.state ?? '-'} ${vis()}`)
        // M520 s2c trace: every host-side op (party / launch / invite / join / leave) with what the server answered
        else (w.__cruOps ??= []).push(`${((s - t0) / 1000).toFixed(1)} ${op}${JSON.parse(String(i?.body)).chord ? '+chord' : ''}:${'party' in (j ?? {}) ? (j.party ? `party(order ${j.party.order?.length ?? '-'})` : 'party=null') : (j?.state ?? '-')}`)
      }).catch(() => {}); return r })
    }
    let last = Date.now(); setInterval(() => { const n = Date.now(); if (n - last > 3000) log.push(`${((n - t0) / 1000).toFixed(1)} STALL ${n - last}ms ${vis()}`); last = n }, 1000)
    document.addEventListener('visibilitychange', () => log.push(`${((Date.now() - t0) / 1000).toFixed(1)} vis->${vis()}`))
  })
  const cdp = await p.createCDPSession(); await cdp.send('Emulation.setFocusEmulationEnabled', { enabled: true }).catch(() => {}); await cdp.send('Page.setWebLifecycleState', { state: 'active' }).catch(() => {})
  // M520 s2c trace: the chord lobby socket's member list as it arrives (does each member carry a dress?)
  await cdp.send('Network.enable').catch(() => {})
  cdp.on('Network.webSocketFrameReceived', (e: any) => { try { const m = JSON.parse(e.response.payloadData); const mem = m?.members ?? m?.state?.members; if (Array.isArray(mem)) wsTrail.set(tag, [...(wsTrail.get(tag) ?? []).slice(-6), `${m.type ?? '?'}[${mem.map((x: any) => `${String(x.look ?? x.id).slice(0, 10)}:${x.dress ? 'dress' + String(x.dress.k ?? '').length : 'nodress'}`).join(',')}]`]) } catch { /* not json */ } })
  return p
}
const load = async (p: Page, q: string) => {
  await p.goto(`${url}/shimmer/open/ather?spine=0&hour=13${q}`, { waitUntil: 'load', timeout: 240000 })
  await p.waitForFunction(() => !!(window as any).__ather?.zone && !!(window as any).__ather?.wmNodes, { timeout: 240000, polling: 1000 })
}
const hideCard = (p: Page) => dismissStartCard(p)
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

const lobby = (p: Page) => p.evaluate(() => (window as any).__cruLobby?.() ?? null) as Promise<{ open: boolean; phase: string; rush: boolean; seats: number; mates: number; dressing: string; secs: number | null } | null>
const click = (p: Page, sel: string) => p.evaluate((s: string) => { const b = document.querySelector(s) as HTMLButtonElement | null; if (!b || b.disabled) return false; b.click(); return true }, sel)
async function until(p: Page, f: () => Promise<boolean>, capS: number): Promise<boolean> { const t0 = Date.now(); while (Date.now() - t0 < capS * 1000) { if (await f()) return true; await sleep(700) } return false }

{
  const CHORD = 'QL' + Math.random().toString(36).slice(2, 7).toUpperCase()
  const CA = await ctx(!!KEY), CG = await ctx(false)
  console.log(`  A = ${KEY ? 'owner' : 'guest (no OWNER_KEY: the ship override will not open)'}, G = guest, chord ${CHORD}`)
  const A = await open(CA, 'A', CHORD), G = await open(CG, 'G', CHORD)
  await Promise.all([load(A, ''), load(G, '&crucibleq=1')])
  // A boards Franky: the continent with the owner's ship override, at Kael's yard (m493-queue-check's path)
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
  ok(opened, `l1. A boards Franky (the ship panel: ${opened})`)
  const card = await A.evaluate(() => ({ dest: !!document.querySelector('[data-col="season-crucible"] [data-cru-dest] [data-cru-open]'), old: !!document.querySelector('[data-cru-ship-queue]') }))
  ok(card.dest && !card.old, `l1. the Season Crucible card is the destination picker, not s7b's queue card (${JSON.stringify(card)})`)
  await hideCard(A); await A.screenshot({ path: `${out}/a-ship-destinations.png` })

  ok(await click(A, '[data-cru-open]'), 'l1. A picks Crucible')
  const up1 = await until(A, async () => !!(await A.$('[data-testid="cru-lobby"][data-dressing="crucible"]')), 30)
  ok(up1, 'l1. the chord lobby opens in the Crucible dressing')
  // the chord on the stage: A + G (G's dress comes over the chord's socket)
  const both = await until(A, async () => ((await lobby(A))?.seats ?? 0) >= 2 && ((await A.evaluate(() => (window as any).__landingStage?.info?.()?.bodies?.length ?? 0)) >= 2), 120)
  // the name plates / Bot labels are drei <Html>: they mount a frame or more after the seats (edesk 1-3 fps), so wait for them
  await until(A, () => A.evaluate(() => document.querySelectorAll('[data-testid="lobby-open-label"]').length === 2 &&
    document.querySelectorAll('[data-testid="lobby-keeper"],[data-testid="lobby-member"],[data-testid="lobby-slot"]').length === 4), 30)
  const L1 = await lobby(A), info = await A.evaluate(() => (window as any).__landingStage?.info?.() ?? null)
  const dom = await A.evaluate(() => ({
    title: document.querySelector('[data-testid="lobby-title"]')?.textContent ?? '',
    open: document.querySelectorAll('[data-testid="lobby-open-label"]').length,
    places: document.querySelectorAll('[data-testid="lobby-keeper"],[data-testid="lobby-member"],[data-testid="lobby-slot"]').length,
    launch: !!document.querySelector('[data-cru-launch]'), now: !!document.querySelector('[data-cru-launch-now]'), abort: !!document.querySelector('[data-cru-abort]'),
    clock: document.querySelector('[data-cru-clock]')?.textContent ?? '' }))
  console.log('  lobby', JSON.stringify(L1), JSON.stringify(dom), 'bodies', JSON.stringify(info?.bodies))
  ok(both && L1?.dressing === 'crucible' && L1.seats === 2 && L1.mates === 1, `l1. the chord is on the stage: A + G (${L1?.seats} seated, ${info?.bodies?.length} bodies drawn)`)
  ok(/season crucible/i.test(dom.title) && dom.places === 4 && dom.open === 2, `l1. title band + four places, the two open ones say Bot (${dom.title} / ${dom.places} / ${dom.open})`)
  ok(dom.launch && dom.now && dom.abort && dom.clock === '5:00', `l1. LAUNCH / LAUNCH NOW / ABORT beside the stage, the search clock reads 5:00 (${dom.clock})`)
  await sleep(2500); await A.screenshot({ path: `${out}/b-lobby-crucible-chord.png` })

  // l2 Abort leg
  ok(await click(A, '[data-cru-launch]'), 'l2. A presses Launch')
  const srch = await until(A, async () => { const t = await A.evaluate(() => (window as any).__cruQueue?.()?.ticket ?? null); return (await lobby(A))?.phase === 'searching' && t?.state === 'waiting' }, 30)
  const tk = await A.evaluate(() => (window as any).__cruQueue?.()?.ticket ?? null), L2 = await lobby(A)
  console.log('  ticket', JSON.stringify(tk), JSON.stringify(L2))
  ok(srch && tk?.waitMs === 300000 && L2!.secs !== null && L2!.secs! <= 300 && L2!.secs! > 270, `l2. searching, the line's wait is the 300 s cap (waitMs ${tk?.waitMs}, ${L2?.secs} s left)`)
  await sleep(1500); await A.screenshot({ path: `${out}/c-lobby-searching.png` })
  ok(await click(A, '[data-cru-abort]'), 'l2. A presses Abort')
  const back = await until(A, async () => (await lobby(A))?.phase === 'open', 10)
  await sleep(2000)
  const gone = await A.evaluate(() => fetch('/api/crucible/queue').then(r => r.json()).catch(() => null))
  ok(back && !!(await A.$('[data-testid="cru-lobby"]')) && (await lobby(A))?.phase === 'open', 'l2. Abort while searching -> back in the lobby, still open')
  const tk2 = await A.evaluate(() => (window as any).__cruQueue?.()?.ticket ?? null)
  ok(tk2 === null, `l2. out of the line (ticket ${JSON.stringify(tk2)}; line now ${JSON.stringify(gone)})`)

  // l5 (s2) the mate's side of the lobby
  ok(await until(A, async () => !!(await A.$('[data-cru-invite-go]')), 30) && await click(A, '[data-cru-invite-go]'), 'l5. A invites the chord')
  const asked = await until(G, async () => !!(await G.$('[data-cru-invite-yes]')), 60)
  ok(asked && await click(G, '[data-cru-invite-yes]'), `l5. G hears the invite and says yes (${asked})`)
  const gUp = await until(G, async () => { const l = await lobby(G); return !!l?.open && (l as any).role === 'mate' && !!(await G.$('[data-testid="cru-lobby"][data-dressing="crucible"] [data-cru-lobby-bar][data-role="mate"]')) }, 30)
  // the mate's invite state through the stage's first frames (s2 run 1: G's poll stalled past the 10 s stale window -> 'no')
  const tG = Date.now(); console.log('  G trail t0 at page', await G.evaluate(() => ((Date.now() - (window as any).__cruT0) / 1000).toFixed(1))); const trail: string[] = []; let lastS = ''
  const gTrail = setInterval(() => { void G.evaluate(() => (window as any).__cruQueue?.()?.invite?.state ?? 'null').then(s => { if (s !== lastS) { trail.push(`${((Date.now() - tG) / 1000).toFixed(0)}s:${s}`); lastS = s } }).catch(() => {}) }, 1000)
  const gBoth = await until(G, async () => ((await lobby(G))?.seats ?? 0) >= 2 && ((await G.evaluate(() => (window as any).__landingStage?.info?.()?.bodies?.length ?? 0)) >= 2), 120)
  await until(G, () => G.evaluate(() => document.querySelectorAll('[data-testid="lobby-keeper"],[data-testid="lobby-member"],[data-testid="lobby-slot"]').length === 4), 30)
  const G1 = await lobby(G)
  clearInterval(gTrail); console.log('  G invite trail', trail.join(' '))
  for (const [n, q] of [['G', G], ['A', A]] as const) console.log(`  ${n} vis ${await q.evaluate(() => `${document.visibilityState} hidden=${document.hidden} focus=${document.hasFocus()}`)} | now ${await q.evaluate(() => ((Date.now() - (window as any).__cruT0) / 1000).toFixed(1))} | polls: ${(await q.evaluate(() => ((window as any).__cruLog ?? []).slice(-60).join(' · '))).slice(-3000)}`)
  const gDom = await G.evaluate(() => ({
    launch: !!document.querySelector('[data-cru-launch],[data-cru-launch-now]'), abort: !!document.querySelector('[data-cru-abort]'),
    prompt: !!document.querySelector('[data-cru-invite]'), clock: document.querySelector('[data-cru-clock]')?.textContent ?? '',
    title: document.querySelector('[data-testid="lobby-title"]')?.textContent ?? '',
    host: [...document.querySelectorAll('[data-testid="lobby-member"],[data-testid="lobby-keeper"]')].some(e => /host/i.test(e.textContent ?? '')),
    // nothing of the world over the lobby: the top element at the corners, the edges' middles and the centre is the lobby's
    over: [[8, 8], [1272, 8], [8, 792], [1272, 792], [640, 8], [640, 400], [1180, 120], [100, 400]].map(([x, y]) => { const e = document.elementFromPoint(x, y); return e && !e.closest('[data-testid="cru-lobby"]') ? `${x},${y}:${e.tagName}.${String(e.className).slice(0, 40)}` : '' }).filter(Boolean) }))
  console.log('  G ws members:', (wsTrail.get('G') ?? []).join(' | '), '|| A ws members:', (wsTrail.get('A') ?? []).slice(-2).join(' | '))
  console.log('  G stage bodies', JSON.stringify(await G.evaluate(() => (window as any).__landingStage?.info?.()?.bodies ?? null)))
  console.log('  G lobby', JSON.stringify(G1), JSON.stringify(gDom), 'world paused:', await G.evaluate(() => (window as any).__interior?.paused?.() ?? 'n/a'))
  ok(gUp && G1?.dressing === 'crucible' && G1.phase === 'open', `l5. G accepted -> G stands in the Crucible lobby as a mate (${JSON.stringify(G1)})`)
  ok(gBoth && G1!.seats === 2 && G1!.mates === 1, `l5. the chord on G's stage: A + G (${G1?.seats} seated)`)
  ok(!gDom.launch && gDom.abort && !gDom.prompt && gDom.clock === '5:00' && /season crucible/i.test(gDom.title), `l5. G: Abort only (no Launch), the invite prompt gone, clock 5:00, title band (${JSON.stringify(gDom)})`)
  ok(gDom.host, 'l5. A is tagged Host on G\'s stage')
  ok(gDom.over.length === 0, `l5. nothing of the world over G's lobby (${gDom.over.join(' | ') || 'clean'})`)
  await sleep(2500); await G.screenshot({ path: `${out}/e-mate-lobby.png` })
  ok(await click(A, '[data-cru-launch]'), 'l5. A Launches with G')
  const gS = await until(G, async () => { const l = await lobby(G); return l?.phase === 'searching' && l.secs !== null }, 30)
  const G2 = await lobby(G), gInv = await G.evaluate(() => (window as any).__cruQueue?.()?.invite ?? null)
  console.log('  G search', JSON.stringify(G2), JSON.stringify(gInv))
  for (const [n, q] of [['A', A], ['G', G]] as const) console.log(`  ${n} ops: ${(await q.evaluate(() => ((window as any).__cruOps ?? []).slice(-30).join(' · '))).slice(-2500)}`)
  ok(gS && gInv?.search?.waitMs === 300000 && G2!.secs! <= 300 && G2!.secs! > 270, `l5. G's lobby searches on the host's clock (waitMs ${gInv?.search?.waitMs}, ${G2?.secs} s left)`)
  await sleep(1500); await G.screenshot({ path: `${out}/f-mate-searching.png` }); await A.screenshot({ path: `${out}/g-host-searching-with-mate.png` })
  ok(await click(G, '[data-cru-abort]'), 'l5. G presses Abort')
  ok(await until(G, async () => !(await G.$('[data-testid="cru-lobby"]')), 15), 'l5. G\'s lobby shuts')
  const gOut = await until(A, () => A.evaluate(() => ((window as any).__cruQueue?.()?.party?.mates ?? []).every((m: any) => m.state === 'no')), 20)
  ok(gOut, `l5. G is out of the unit (A's party: ${JSON.stringify(await A.evaluate(() => (window as any).__cruQueue?.()?.party?.mates ?? null))})`)
  ok(await click(A, '[data-cru-abort]') && await until(A, async () => (await lobby(A))?.phase === 'open', 10), 'l5. A Aborts the search -> back open')
  await sleep(2000)
  ok(await click(A, '[data-cru-abort]'), 'l2. Abort again')
  ok(await until(A, async () => !(await A.$('[data-testid="cru-lobby"]')), 10), 'l2. Abort in the lobby shuts it')

  // l3 Launch now leg
  ok(await click(A, '[data-cru-open]'), 'l3. reopen the Crucible lobby')
  ok(await until(A, async () => !!(await A.$('[data-testid="cru-lobby"]')), 20), 'l3. lobby up')
  // l6 (s4) THE CHORD GOES IN TOGETHER: l3's Launch now runs with G in the unit (it ran solo through s3; the solo rush is
  // crucible-queue.test's): A invites again, G says yes and stands in the lobby, A presses Launch now -> BOTH lobbies read
  // going, both walk into ONE match + ONE squad, both match rooms up, seated in one squad on both
  ok(await until(A, async () => !!(await A.$('[data-cru-invite-go]')), 30) && await click(A, '[data-cru-invite-go]'), 'l6. A invites the chord again')
  const asked6 = await until(G, async () => !!(await G.$('[data-cru-invite-yes]')), 60)
  ok(asked6 && await click(G, '[data-cru-invite-yes]'), `l6. G says yes (${asked6})`)
  const g6 = await until(G, async () => { const l = await lobby(G); return !!l?.open && (l as any).role === 'mate' && l.phase === 'open' }, 30)
  const a6 = await until(A, () => A.evaluate(() => ((window as any).__cruQueue?.()?.party?.mates ?? []).some((m: any) => m.state === 'yes')), 30)
  ok(g6 && a6, `l6. G stands in the lobby as a mate, A sees G coming (${g6}/${a6})`)
  // the going frame on both: watch each lobby's phase until the page leaves (the walk waits 600 ms after the match)
  const sawGoing = { A: false, G: false }, shot = { A: false, G: false }
  const goWatch = setInterval(() => {
    for (const [n, q] of [['A', A], ['G', G]] as const) void q.evaluate(() => (window as any).__cruLobby?.()?.phase ?? null).then(async ph => {
      if (ph !== 'going' && ph !== 'matched') return
      sawGoing[n] = true
      if (!shot[n]) { shot[n] = true; await q.screenshot({ path: `${out}/${n === 'A' ? 'h-host-going' : 'i-mate-going'}.png` }).catch(() => { shot[n] = false }) }
    }).catch(() => {})
  }, 150)
  const t0 = Date.now()
  ok(await click(A, '[data-cru-launch-now]'), 'l3. A presses Launch now (with G)')
  const [ua, ug] = await Promise.all([walked(A, 60), walked(G, 90)])
  clearInterval(goWatch)
  const took = (Date.now() - t0) / 1000
  console.log('  A ->', ua?.toString(), `(${took.toFixed(1)} s)`, '\n  G ->', ug?.toString(), '| going seen', JSON.stringify(sawGoing))
  ok(!!ua && took < 45, `l3. Launch now: matched at once (no 300 s wait), A walks into match ${ua?.get('match')} in ${took.toFixed(1)} s`)
  ok(sawGoing.A && sawGoing.G, `l6. both lobbies read going before the walk (${JSON.stringify(sawGoing)})`)
  ok(!!ua && !!ug && ua.get('match') === ug.get('match'), `l6. one match (${ua?.get('match')} / ${ug?.get('match')})`)
  ok(!!ua && !!ug && ua.get('sq') === ug.get('sq') && ua.get('pad') !== ug.get('pad'), `l6. one squad, own pads (sq ${ua?.get('sq')} / ${ug?.get('sq')}, pad ${ua?.get('pad')} / ${ug?.get('pad')})`)
  if (ua) {
    await afterWalk(A)
    const cA = await installGameClock(A)
    ok(await up(A, cA), 'l3. the match room is up')
    await hideCard(A); await sleep(2000); await A.screenshot({ path: `${out}/d-launch-now-in-match.png` })
  }
  if (ua && ug) {
    await afterWalk(G)
    const cG = await installGameClock(G)
    ok(await up(G, cG), 'l6. G has the match room up')
    await hideCard(G); await tough(A); await tough(G)
    const seated = await waitFor(cG, async () => { const a = await mr(A), b = await mr(G); return !!a && !!b && Object.keys(a.seats).length === 2 && Object.keys(b.seats).length === 2 }, { gameS: 30, capRealS: 240 })
    const MA = await mr(A), MG = await mr(G)
    ok(seated.ok && !!MA && !!MG && JSON.stringify(MA.seats) === JSON.stringify(MG.seats) && MG.seats[MA.me]?.squad === MG.seats[MG.me]?.squad && MG.seats[MG.me]?.squad === Number(ug.get('sq')),
      `l6. seated in ONE squad on both: ${JSON.stringify(MG?.seats)}`)
    await sleep(1500); await G.screenshot({ path: `${out}/j-mate-in-match.png` })
  }
  await CA.close(); await CG.close()
}

ok(errs.length === 0, `l4. no page errors${errs.length ? ': ' + errs.slice(0, 4).join(' | ') : ''}`)
await br.close()
console.log(fails ? `FAIL (${fails})` : 'PASS')
process.exit(fails ? 1 : 0)
