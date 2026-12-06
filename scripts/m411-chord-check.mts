// M411 s2: THE REAL CHORD ON THE LANDING STAGE. Desktop 1280x800, two browser sessions (A, B) with two test accounts
// (u_m411check + u_m411check_b: never Alex's save), both in one chord code, both on the landing lobby, the REAL party-lobby
// socket on prod (no harness for the mates; the harness only sets B's trio, as a test account follows no spirits).
//   1 B joins A's chord -> A's stage draws B's body + B's trio; B's stage draws A's; the dress A heard for B is exactly the look
//     B carries (packed) and the trio B set, and it rides its own field (the member's `look` stays B's browser id)
//   2 B changes trio -> A's stage follows (spirit count behind B)
//   3 the server caps + cleans the dress: a raw socket member sends an oversized dress, a 4-spirit dress and a junk-token
//     dress (all ignored: its dress stays null), then a legal one (kept, unknown keys dropped)
//   4 B leaves (closes the lobby) -> A's place goes back to an open ring
//   5 0 page errors on both pages
// The session is faked page-side (real OAuth cannot be scripted); the game page is never loaded.
// Usage: OWNER_KEY=... npx tsx scripts/m411-chord-check.mts [--url https://ather.games] [--out docs/looks/m411-s2-2026-12-06]
import puppeteer, { type Page } from 'puppeteer-core'
import { mkdirSync } from 'node:fs'
const argv = process.argv.slice(2)
const flag = (n: string, d: string) => { const i = argv.indexOf(n); return i >= 0 ? argv[i + 1] : d }
const URL_ = flag('--url', 'https://ather.games'), OUT = flag('--out', 'docs/looks/m411-s2-2026-12-06')
const KEY = process.env.OWNER_KEY
if (!KEY) { console.error('OWNER_KEY not set'); process.exit(2) }
mkdirSync(OUT, { recursive: true })
const wait = (ms: number) => new Promise(r => setTimeout(r, ms))
let fails = 0
const check = (c: boolean, m: string) => { if (!c) fails++; console.log(`${c ? 'PASS' : 'FAIL'} ${m}`) }
const CODE = 'MQ' + Math.random().toString(36).slice(2, 7).toUpperCase().replace(/[^A-Z]/g, 'X')
const PACK_KEYS = ['frame', 'torso', 'skin', 'hairStyle', 'hair', 'eyes', 'brows', 'mouth', 'ears', 'topColor', 'accent', 'scarf', 'face', 'head', 'scarfStyle', 'belt']
const lookOf = (pack: string) => ({ v: 1, ...Object.fromEntries(PACK_KEYS.map((k, i) => [k, parseInt(pack[i], 36)])) })
const PLAY = '/shimmer/open/ather'

const b = await puppeteer.launch({ executablePath: process.env.CHROME ?? '/usr/bin/chromium-browser', args: ['--no-sandbox', '--disable-dev-shm-usage'] })
type Frame = { dir: 'in' | 'out'; m: Record<string, unknown> }
async function session(U: string, name: string, pack: string) {
  const ctx = await b.createBrowserContext()
  const p = await ctx.newPage()
  await p.setViewport({ width: 1280, height: 800 })
  const errors: string[] = []
  p.on('pageerror', e => errors.push(String(e).slice(0, 200)))
  await p.setRequestInterception(true)
  p.on('request', r => {
    const u = r.url()
    if (u.includes('/api/auth/session')) return void r.respond({ status: 200, contentType: 'application/json', body: JSON.stringify({ session: { user_id: U, username: name, character_id: null, avatar: null } }) })
    if (r.isNavigationRequest() && new URL(u).pathname === PLAY) return void r.respond({ status: 200, contentType: 'text/html', body: '<!doctype html><p id="stub">stub</p>' })
    if (/\/api\/saves\//.test(u)) return void r.respond({ status: 401, contentType: 'application/json', body: '{}' })
    r.continue()
  })
  const frames: Frame[] = []
  const cdp = await p.createCDPSession()
  await cdp.send('Network.enable')
  const grab = (dir: 'in' | 'out') => (e: { response: { payloadData: string } }) => { try { frames.push({ dir, m: JSON.parse(e.response.payloadData) }) } catch { /* not json */ } }
  cdp.on('Network.webSocketFrameReceived', grab('in')); cdp.on('Network.webSocketFrameSent', grab('out'))
  await p.goto(`${URL_}/owner?key=${encodeURIComponent(KEY!)}`, { waitUntil: 'load', timeout: 60000 })
  await p.goto(URL_ + '/', { waitUntil: 'load', timeout: 60000 })
  await p.evaluate((U: string, code: string, look: string) => {
    for (const k of Object.keys(localStorage)) if (k.startsWith(`u:${U}:`)) localStorage.removeItem(k)
    localStorage.setItem(`u:${U}:ather:roster.v1`, JSON.stringify({ v: 1, keepers: [{ id: 'k_' + U.slice(-1), created_at: 1 }], active: 'k_' + U.slice(-1) }))
    localStorage.setItem(`u:${U}:ather:shimmer:birthRune`, 'manalic')
    localStorage.setItem(`u:${U}:open.look.v1`, look)
    localStorage.setItem('ather:mp:party', code)
  }, U, CODE, JSON.stringify(lookOf(pack)))
  await p.goto(URL_ + '/', { waitUntil: 'networkidle2', timeout: 60000 })
  return { p, U, pack, errors, frames, cleanup: () => p.evaluate((U: string) => { for (const k of Object.keys(localStorage)) if (k.startsWith(`u:${U}:`)) localStorage.removeItem(k); localStorage.removeItem('ather:mp:party') }, U) }
}
type Info = { seats: { slot: number; id: string | null; spirits: number }[]; bodies: { id: string; h: number }[]; drawnSpirits: number }
const info = (p: Page) => p.evaluate(() => (window as unknown as { __landingStage?: { info: () => unknown } }).__landingStage?.info() as Info | undefined)
async function openLobby(p: Page) {
  const h = await p.waitForSelector('[data-testid="lobby-handle"]', { timeout: 20000 }).catch(() => null)
  await h?.click()
  await p.waitForSelector('[data-testid="lobby-keeper"]', { timeout: 30000 }).catch(() => null)
}
/** wait until the scene shows `id` standing with a body and `sp` spirits behind (or, sp = -1, until `id` is gone) */
async function until(p: Page, id: string, sp: number, ms = 30000) {
  const end = Date.now() + ms
  let last: Info | undefined
  while (Date.now() < end) {
    last = await info(p)
    const seat = last?.seats.find(s => s.id === id)
    if (sp < 0 ? !seat : (!!seat && seat.spirits === sp && !!last?.bodies.find(x => x.id === id && x.h > 1.3))) return { ok: true, last }
    await wait(500)
  }
  return { ok: false, last }
}
const lastState = (fr: Frame[]) => [...fr].reverse().find(f => f.dir === 'in' && f.m.type === 'lobby_state')?.m as { members: { id: string; look: string; dress: { k: string; t: unknown[] } | null }[] } | undefined

const PA = '1047210414520033', PB = '1126120417600043'
const A = await session('u_m411check', 'm411check', PA)
const B = await session('u_m411check_b', 'm411checkb', PB)
await openLobby(A.p)
await openLobby(B.p)
await B.p.evaluate(() => (window as unknown as { __landingLobby: { trio: (t: unknown) => void } }).__landingLobby.trio([{ sp: 'owl' }, { sp: 'fox', el: 'storm' }]))
// 1
const a1 = await until(A.p, B.U, 2)
check(a1.ok, `1 A's stage draws B (${B.U}) with a body + 2 spirits behind (${JSON.stringify(a1.last?.seats)})`)
const b1 = await until(B.p, A.U, 0)
check(b1.ok, `1 B's stage draws A (${A.U}) with a body (A follows none) (${JSON.stringify(b1.last?.seats)})`)
const seen = lastState(A.frames)?.members.find(m => m.id === B.U)
check(!!seen && seen.dress?.k === PB && JSON.stringify(seen.dress?.t) === JSON.stringify([{ sp: 'owl' }, { sp: 'fox', el: 'storm' }]),
  `1 the dress A heard for B is B's own look + trio (${JSON.stringify(seen?.dress)})`)
check(!!seen && seen.look !== PB && /^[a-z0-9_-]+$/i.test(seen.look) && seen.look.length >= 4, `1 B's lobby `+'`look`'+` stays the browser id, no look data in it (${seen?.look})`)
const sentB = B.frames.filter(f => f.dir === 'out' && f.m.type === 'lobby_dress')
check(sentB.length >= 1 && sentB.every(f => JSON.stringify(f.m).length < 320), `1 B sent its dress as its own message (${sentB.length} sends, largest ${Math.max(0, ...sentB.map(f => JSON.stringify(f.m).length))} B)`)
await A.p.screenshot({ path: `${OUT}/a-sees-b.png` }); await B.p.screenshot({ path: `${OUT}/b-sees-a.png` })
// 2
await B.p.evaluate(() => (window as unknown as { __landingLobby: { trio: (t: unknown) => void } }).__landingLobby.trio([{ sp: 'rabbit' }, { sp: 'axolotl' }, { sp: 'fox' }]))
const a2 = await until(A.p, B.U, 3)
check(a2.ok, `2 B changes trio -> A's stage shows 3 spirits behind B (${JSON.stringify(a2.last?.seats.find(s => s.id === B.U))}, ${a2.last?.drawnSpirits} drawn)`)
await A.p.screenshot({ path: `${OUT}/a-b-new-trio.png` })
// 3: the server's cap, from a raw socket in the same chord
{
  const ws = new WebSocket(`${URL_.replace(/^http/, 'ws')}/shimmer-ws/lobby?code=${CODE}&user_id=u_m411check_raw&name=raw&zone=landing&look=b_m411raw`)
  const got: Record<string, unknown>[] = []
  ws.onmessage = ev => { try { got.push(JSON.parse(String(ev.data))) } catch { /* */ } }
  await new Promise<void>((res, rej) => { ws.onopen = () => res(); ws.onerror = () => rej(new Error('raw socket failed')); setTimeout(() => rej(new Error('raw socket timeout')), 15000) }).catch(e => console.log('INFO', String(e)))
  const mine = () => (([...got].reverse().find(m => m.type === 'lobby_state') as { members?: { id: string; dress: unknown }[] } | undefined)?.members ?? []).find(m => m.id === 'u_m411check_raw')
  const send = (o: unknown) => { try { ws.send(JSON.stringify(o)) } catch { /* */ } }
  send({ type: 'lobby_dress', k: 'abc', t: [], pad: 'x'.repeat(2000) })
  send({ type: 'lobby_dress', k: 'abc', t: [{ sp: 'owl' }, { sp: 'owl' }, { sp: 'owl' }, { sp: 'owl' }] })
  send({ type: 'lobby_dress', k: 'abc', t: [{ sp: '<script>' }] })
  send({ type: 'lobby_dress', k: 'abc', t: [{ sp: 's'.repeat(40) }] })
  send({ type: 'lobby_zone', zone: 'landing' })   // forces one broadcast, so the dress it holds is read back
  await wait(2500)
  const m0 = mine()
  check(!!m0 && m0.dress === null, `3 oversize (2 KB) / 4-spirit / junk-token / long-token dresses all ignored (dress ${JSON.stringify(m0?.dress)})`)
  send({ type: 'lobby_dress', k: 'abc', t: [{ sp: 'owl', evil: 'x' }], extra: { a: 1 } })
  await wait(2500)
  const m1 = mine()
  check(JSON.stringify(m1?.dress) === JSON.stringify({ k: 'abc', t: [{ sp: 'owl' }] }), `3 a legal dress is kept, unknown keys dropped (${JSON.stringify(m1?.dress)})`)
  ws.close()
  await wait(1500)
}
// 4
await B.p.click('[data-testid="lobby-close"]')
const a4 = await until(A.p, B.U, -1)
const st4 = await info(A.p)
check(a4.ok && st4?.seats.filter(s => s.id).length === 1 && (await A.p.$$('[data-testid="lobby-slot"]')).length === 3, `4 B leaves -> A's place goes back to open (${JSON.stringify(st4?.seats)})`)
await A.p.screenshot({ path: `${OUT}/a-after-b-left.png` })
// 5
check(A.errors.length === 0 && B.errors.length === 0, `5 0 page errors (A ${A.errors.length} ${A.errors.join(' | ')}; B ${B.errors.length} ${B.errors.join(' | ')})`)
await A.cleanup().catch(() => {}); await B.cleanup().catch(() => {})
await b.close()
console.log(fails ? `FAIL ${fails}` : 'ALL PASS')
process.exit(fails ? 1 : 0)
