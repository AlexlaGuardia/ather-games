// ── HOST BUBBLES s2: THE ZONE BOOK, LIVE AND INERT (BETA M348 s2, world / Jin, 12-01) ─────────────────────────────────────────
// PROD ONLY, EliteDesk (it renders the Wilds). Two throwaway browsers in one throwaway party (A started it, B next); nothing of Alex's.
// PASS = 0 (rewritten 12-02: since world-flagsync2 a party runs the HOST's flags) B ?bubbles=0 in on-host A's party: B's own flag is
//   off but it runs A's (on, from 'host'), so B keeps a book and A hears B's claims (flag-off fights: m156-champ-check, all pages ?bubbles=0); 1 both on, A and B 400 m apart: each owns its own
//   zone and the two books agree; 2 B walks into A's zone: A keeps it (first in wins), B's old zone empties, in both books, and A's
//   zone never changed hands; 3 A's tab closes: B takes A's zone within a few seconds; 4 no page errors.
// s3 (BETA M348 s3, each zone owner runs its zones' Hollows): 1f A and B (580 m apart, B > 450 m from the party starter A) each RUN
//   Hollows in their own zone, and each draws the other's (no host radius); 2f B in A's zone: B runs none there, every Hollow B draws
//   in A's zone is A's, the same ids on both, no duplicate ids; 3f A's tab closes mid-fight (one of A's Hollows hurt to half): B runs
//   A's Hollows, same ids, the hurt one's hp unchanged.
// SETUP (stated): positions by wmGoto + tp, keepers' health set high (Hollows come); the leg-3 hurt is set on A's sim by the hook.
//   Flag-off fight: m156-champ-check --alone is the control.
//   npx tsx scripts/m348-zones-check.mts [--url https://ather.games]
import puppeteer, { type Page } from 'puppeteer-core'
const flag = (n: string, d: string) => { const i = process.argv.indexOf(n); return i > 0 ? process.argv[i + 1] : d }
const url = flag('--url', 'https://ather.games')
const sleep = (ms: number) => new Promise(r => setTimeout(r, ms))
let fails = 0
const ok = (c: unknown, m: string) => { console.log(`${c ? '✓' : '✗'} ${m}`); if (!c) fails++ }
const errs: string[] = []
const CODE = 'HZ' + Math.random().toString(36).slice(2, 7).toUpperCase().replace(/[^A-Z2-9]/g, 'X')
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
    if (sessionStorage.getItem('m348z')) return; sessionStorage.setItem('m348z', '1')
    localStorage.setItem('ather:shimmer:birthRune', 'star'); localStorage.setItem('ather:mp:party', c); localStorage.setItem('ather:mp:id', id)
    localStorage.setItem('open.works.v1', JSON.stringify({ v: 1, rooms: [], chests: [], pieces: [] }))
    localStorage.setItem('open.tutorial.v1', JSON.stringify({ v: 1, live: false, greg: { welcome: true, moglins: true, spirits: true, wilds: true }, heard: ['otto', 'tess', 'bonn', 'fennel'], gifts: ['grimoire', 'spike', 'pruner', 'seeds', 'bait', 'rinquest'], owned: true }))
  }, CODE, id)
  return p
}
const load = async (p: Page, bubbles: boolean) => {
  // M348 flip 12-02: bubbles is the shipped default, so ON = a BARE url and OFF = ?bubbles=0
  await p.goto(`${url}/shimmer/open/ather?spine=0&hour=13${bubbles ? '' : '&bubbles=0'}`, { waitUntil: 'load', timeout: 240000 })
  await p.waitForFunction(() => !!(window as any).__ather?.zone && !!(window as any).__ather?.wmNodes && !!(window as any).__mp && !!(window as any).__lobby, { timeout: 240000, polling: 1000 })
  const lf = await p.waitForFunction(() => (window as any).__flags?.()?.local, { timeout: 60000, polling: 500 }).then(h => h.jsonValue()).catch(() => null) as { bubbles?: boolean } | null
  ok(lf?.bubbles === bubbles, `flags: ${bubbles ? 'bare url' : '?bubbles=0'} -> this page's own bubbles flag ${lf?.bubbles} (want ${bubbles})`)
  await sleep(2500)
  // two pages, both must keep their frame loop going (a page the browser takes for hidden throttles rAF to ~0: PATTERNS 'automation-layer-stops-the-subject')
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
const owners = (p: Page) => ev(p, '__zones', 'owners') as Promise<Record<string, string> | undefined>
const mine = (p: Page) => ev(p, '__zones', 'mine') as Promise<string[] | undefined>
const show = async (p: Page) => JSON.stringify({ owners: await owners(p), mine: await mine(p), heard: await ev(p, '__zones', 'heard'), why: await ev(p, '__zones', 'why'), me: await p.evaluate(() => { const s = (window as any).__ather?.state?.(); return s ? [Math.round(s.px), Math.round(s.pz)] : null }) })
// zone centres (200 m cells, tile 0 spans -500..500, so cell g spans g*200-500..+200): A in 1,3 (-200, 200); B in 3,3 (200, 200), 400 m off
const same = (x?: Record<string, string>, y?: Record<string, string>) => !!x && !!y && JSON.stringify(Object.entries(x).sort()) === JSON.stringify(Object.entries(y).sort())
const ZA = '1,3', ZB = '4,3', PA = { x: -200, z: 200 }, PB = { x: 380, z: 200 }
type FH = { id: number; by: string | null; home: string | null; hp: number; x: number; z: number }
const fight = (p: Page) => ev(p, '__zones', 'fight') as Promise<{ on: boolean; handed: number; took: number; sent: number; heard: number; hollows: FH[] } | undefined>
const inZ = (hs: FH[] | undefined, z: string) => (hs ?? []).filter(h => (h.home ?? '') === z)
const fsum = async (p: Page) => { const f = await fight(p); if (!f) return 'no fight'; const by: Record<string, number> = {}; for (const h of f.hollows) { const k = `${h.home}:${h.by ? h.by.slice(0, 6) : 'me'}`; by[k] = (by[k] ?? 0) + 1 } return JSON.stringify({ on: f.on, handed: f.handed, took: f.took, sent: f.sent, heard: f.heard, by }) }
try {
  const a = await open('A', IDA), b = await open('B', IDB)
  await load(a, true); await wilds(a); await near(a, PA.x, PA.z)
  await load(b, false); await wilds(b); await near(b, PB.x, PB.z)
  ok(await met(a, b, IDA, IDB), '0. A and B together in the Wilds')
  ok((await ev(a, '__zones', 'self')) === IDA, `0. A's book is on, its id is its socket id (${await ev(a, '__zones', 'self')})`)
  await sleep(10000)
  const fb0 = await b.evaluate(() => (window as any).__flags?.()) as { bubbles?: boolean; from?: string; local?: { bubbles?: boolean } } | undefined
  ok(fb0?.local?.bubbles === false && fb0?.bubbles === true && fb0?.from === 'host', `0. B ?bubbles=0 runs the host's flag: own ${fb0?.local?.bubbles}, runs ${fb0?.bubbles} from ${fb0?.from} (want false / true / host)`)
  ok(await b.evaluate(() => !!(window as any).__zones), '0. so B keeps a book (__zones), the host\'s bubbles')
  const fromB0 = (await ev(a, '__zones', 'heardFrom'))?.[IDB] ?? 0
  ok(fromB0 > 0, `0. A heard ${fromB0} zone claims from B in 10 s (want > 0: B follows the host)`)
  ok((await ev(a, '__zones', 'sent')) > 0, `0. control: A (on) did send its claims (${await ev(a, '__zones', 'sent')})`)

  // 1: B on too
  await load(b, true); await wilds(b); await near(b, PB.x, PB.z)
  ok(await met(a, b, IDA, IDB), '1. B back, with the flag')
  console.log(`   frames: A ${await raf(a)} | B ${await raf(b)}`)
  const agree = async () => { const oa = await owners(a), ob = await owners(b); return oa?.[ZA] === IDA && oa?.[ZB] === IDB && ob?.[ZA] === IDA && ob?.[ZB] === IDB && same(oa, ob) && (await mine(a))?.join() === ZA && (await mine(b))?.join() === ZB }
  ok(await poll(agree, 30000), `1. A owns ${ZA}, B owns ${ZB}, both books agree (A ${await show(a)} / B ${await show(b)})`)
  ok((await ev(b, '__zones', 'heardFrom'))?.[IDA] > 0 && (await ev(a, '__zones', 'heardFrom'))?.[IDB] > 0, '1. each heard the other\'s claims on the relay')
  // 1f: each runs its own zone's Hollows; each draws the other's, 580 m off (B is past the old 450 m box round the starter)
  const own = async () => { const fa = await fight(a), fb = await fight(b)
    return !!fa?.on && !!fb?.on && inZ(fa.hollows, ZA).filter(h => !h.by).length > 0 && inZ(fb.hollows, ZB).filter(h => !h.by).length > 0 }
  ok(await poll(own, 60000), `1f. A runs Hollows in ${ZA}, B runs Hollows in ${ZB} (A ${await fsum(a)} / B ${await fsum(b)})`)
  ok(await poll(async () => inZ((await fight(b))?.hollows, ZA).some(h => h.by === IDA) && inZ((await fight(a))?.hollows, ZB).some(h => h.by === IDB), 20000), '1f. each draws the other\'s Hollows as theirs (no host radius)')
  ok(inZ((await fight(a))?.hollows, ZB).every(h => h.by === IDB) && inZ((await fight(b))?.hollows, ZA).every(h => h.by === IDA), '1f. nobody runs a Hollow of the other\'s zone')
  const logA0 = ((await ev(a, '__zones', 'log')) as any[]).filter(h => h.zone === ZA).length

  // 2: B walks into A's zone
  await near(b, PA.x + 20, PA.z + 10)
  const into = async () => { const oa = await owners(a), ob = await owners(b); return oa?.[ZA] === IDA && ob?.[ZA] === IDA && !(ZB in (oa ?? {})) && !(ZB in (ob ?? {})) && (await mine(b))?.length === 0 }
  ok(await poll(into, 30000), `2. B in A's zone: A keeps ${ZA}, ${ZB} empties, both books (A ${await show(a)} / B ${await show(b)})`)
  await sleep(5000)
  ok(await into(), '2. and it holds 5 s on (no flapping)')
  const logA = ((await ev(a, '__zones', 'log')) as any[]).filter(h => h.zone === ZA)
  ok(logA.length === logA0, `2. ${ZA} never changed hands in A's book (${JSON.stringify(logA)})`)
  ok(((await ev(b, '__zones', 'log')) as any[]).some(h => h.zone === ZB && h.from === IDB && h.to === null), `2. B's book logs ${ZB} emptying`)
  // 2f: the same Hollows on both, no duplicates, none of A's zone run by B
  const shared = async () => { const fa = await fight(a), fb = await fight(b); if (!fa || !fb) return false
    const ra = inZ(fa.hollows, ZA).filter(h => !h.by).map(h => h.id), db = inZ(fb.hollows, ZA), idsB = new Set(db.map(h => h.id))
    return ra.length > 0 && db.every(h => h.by === IDA) && ra.every(id => idsB.has(id)) && db.every(h => ra.includes(h.id)) }
  ok(await poll(shared, 20000), `2f. in ${ZA} B draws exactly A's Hollows, all run by A (A ${await fsum(a)} / B ${await fsum(b)})`)
  { const fb = await fight(b), ids = (fb?.hollows ?? []).map(h => h.id); ok(new Set(ids).size === ids.length, `2f. no duplicate Hollow ids on B (${ids.length})`) }
  // mid-fight: hurt the A Hollow nearest B to half, on A's sim; B must see it at half before A goes
  const hurt = await a.evaluate((bx: number, bz: number) => { const c = (window as any).__ather.combat(); const hs = c.hollows.filter((h: any) => h.by === undefined && h.hp > 0)
    hs.sort((p: any, q: any) => Math.hypot(p.x - bx, p.z - bz) - Math.hypot(q.x - bx, q.z - bz)); const h = hs[0]; if (!h) return null; h.hp = Math.ceil(h.maxHp / 2); return { id: h.id, hp: h.hp } }, PA.x + 20, PA.z + 10)
  ok(!!hurt && await poll(async () => (await fight(b))?.hollows.some(h => h.id === hurt.id && h.hp === hurt.hp), 10000), `2f. A's Hollow ${hurt?.id} hurt to ${hurt?.hp}: B draws it at that hp`)
  const before = inZ((await fight(b))?.hollows, ZA).map(h => h.id)

  // 3: A's tab closes
  await a.close()
  const s3 = await poll(async () => (await owners(b))?.[ZA] === IDB && (await mine(b))?.join() === ZA, 30000)
  ok(s3 > 0 && s3 < 15, `3. A gone: B takes ${ZA} in ${s3.toFixed(1)} s (want < 15) (B ${await show(b)})`)
  ok(((await ev(b, '__zones', 'log')) as any[]).some(h => h.zone === ZA && h.from === IDA && h.to === IDB && h.why === 'gone'), '3. B\'s book logs the handover as gone')
  // 3f: the fight carries over: B runs A's Hollows (same ids), the hurt one at the same hp, never reset
  const carried = await poll(async () => { const fb = await fight(b); return !!fb && (fb.hollows.find(h => h.id === hurt?.id)?.by === null) }, 15000)
  const fb3 = await fight(b), hh = fb3?.hollows.find(h => h.id === hurt?.id)
  // two pages: A gone leaves B ALONE, so B's sim goes solo (bubbles off, leaveBubbles: every Hollow B's) rather than taking them through the
  // book ('took'); with 3+ here the book's take-over runs (zone-fight.test 'THE RUNNER VANISHES'). Either way B must run A's Hollows.
  ok(carried > 0, `3f. B runs A's Hollows now, in ${carried.toFixed(1)} s (${fb3?.on ? `book take-over, took ${fb3?.took}` : 'alone now: solo carry-over'}) (B ${await fsum(b)})`)
  ok(!!hh && hh.hp === hurt?.hp, `3f. the hurt one keeps its hp: ${hh?.hp} (was ${hurt?.hp})`)
  { const now = new Set((fb3?.hollows ?? []).map(h => h.id)), kept = before.filter(id => now.has(id)).length
    ok(before.length > 0 && kept >= Math.ceil(before.length * 0.8) && (fb3?.hollows ?? []).filter(h => h.home === ZA).every(h => h.by === null), `3f. the same Hollows: ${kept}/${before.length} of A's ids still here, all B's to run`) }
} catch (e) { ok(false, `threw: ${String(e).slice(0, 300)}`) }
ok(errs.length === 0, `4. no page errors (${errs.slice(0, 3).join(' | ')})`)
await br.close()
console.log(fails ? `\n${fails} FAILED` : '\nALL PASS')
process.exit(fails ? 1 : 0)
