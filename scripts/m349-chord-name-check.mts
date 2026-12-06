// BETA M349 (Alex 12-01): "if you start a new char before signing in/signing up ..the chord stays partied up to the temp username
// instead of refreshing to the new name so the players have to leave the chord and rejoin".
// TWO keepers in ONE chord, in the garden (no Wilds: the lobby roster is what the Chord tab + the chordmates' bars read):
//   A = a FRESH guest (anonymous context, a new keeper, 'Traveler-xxxx'); B = signed-in test keeper dummy_birch.
//   1. both carry the same chord code; B's roster lists A under A's guest name
//   2. A signs in in ANOTHER TAB (the cookie lands in A's browser; a second page of A's context opens /room), then A's game tab
//      comes back to the front. NO reload of A's game tab, nobody leaves the chord.
//   PASS = B's roster names A 'dummy_ash' (the account name) within 30 s, A is still in the chord (same code, same look id,
//   the roster still holds exactly A + B), and A's own roster says so too. 0 page errors.
// M356 (server, shimmer-server lobby.py + instances.py): A joins FIRST, so A leads the chord as a guest. After the sign-in A must
//   STILL lead (first in the roster = the earliest place in line = the leader), roster 2, the same order: the lobby re-keys A's
//   guest entry to the account instead of seating a new member at the back. Leg 3 (direct sockets on /shimmer-ws/ws, its own
//   party code): a mate, then X, then X again under the same id (a reconnect), then X's OLD socket closes: the mate must hear
//   no player_left for X (the new socket still holds the id). --skip-ws drops leg 3; --ws-only runs only leg 3 (no browser).
// Test keepers only (dummy_ash / dummy_birch: `dummy-m188-*` google subs, never a real Google id, never Alex's account).
// ⚠ Upserts those two rows in the LIVE accounts db (data/accounts.db): run from the repo root, on the box.
//   npx tsx scripts/m349-chord-name-check.mts [--url https://ather.games] [--out dir]
import puppeteer, { type Page } from 'puppeteer-core'
import { readFileSync, mkdirSync } from 'node:fs'
if (!process.env.ATHER_SESSION_SECRET) {
  const m = readFileSync('.env', 'utf8').match(/^ATHER_SESSION_SECRET=(.*)$/m)
  if (m) process.env.ATHER_SESSION_SECRET = m[1].trim()
}
const { mintSession } = await import('../src/lib/accounts/session')
const { upsertGoogleAccount, claimUsername } = await import('../src/lib/accounts/db')
import { dismissStartCard } from './lib/start-card.mts'

const flag = (n: string, d: string) => { const i = process.argv.indexOf(n); return i > 0 ? process.argv[i + 1] : d }
const url = flag('--url', 'https://ather.games'), out = flag('--out', '/tmp/m349')
// --old: the pre-M349 game, replayed on a build that has the fix. Before M349 useAccount read /api/auth/session ONCE on mount;
// every later read is M349's. --old answers each later read on A's game tab with what the first one said (signed out), so the
// run shows what the old game did. Expect FAIL with it (the counterfactual), PASS without.
const OLD = process.argv.includes('--old')
mkdirSync(out, { recursive: true })
const sleep = (ms: number) => new Promise(r => setTimeout(r, ms))
const errs: string[] = [], fails: string[] = []
const ok = (c: unknown, m: string) => { console.log(`${c ? '✓' : '✗'} ${m}`); if (!c) fails.push(m) }
const poll = async (fn: () => Promise<boolean>, ms = 60000, step = 700) => { const t = Date.now(); while (Date.now() - t < ms) { if (await fn().catch(() => false)) return true; await sleep(step) } return false }

const acct = (n: string) => {
  const a = upsertGoogleAccount(`dummy-m188-${n}`, null, null)
  if (!a.username) { const c = claimUsername(a.user_id, n); if (!c.ok) throw new Error(`claim ${n}: ${JSON.stringify(c)}`) }
  return { id: a.user_id, name: n }
}
const KA = acct('dummy_ash'), KB = acct('dummy_birch')
const CODE = 'M349' + Math.random().toString(36).slice(2, 6).toUpperCase().replace(/[^A-Z2-9]/g, 'Q')
const host = new URL(url).hostname
type Mem = { id: string; name: string; look: string }
const roster = (p: Page) => p.evaluate(() => ((window as any).__lobby?.members?.() ?? []).map((m: any) => ({ id: m.id, name: m.name, look: m.look }))) as Promise<Mem[]>

const br = await puppeteer.launch({ protocolTimeout: 300000, executablePath: process.env.CHROME ?? '/usr/bin/chromium-browser', args: ['--no-sandbox', '--disable-dev-shm-usage', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] })
const open = async (tag: string, who: { id: string; name: string } | null) => {
  const ctx = await br.createBrowserContext()
  const p = await ctx.newPage()
  await p.setViewport({ width: 1280, height: 800 })
  p.on('pageerror', e => errs.push(`${tag}: ${String(e).slice(0, 180)}`))
  await p.evaluateOnNewDocument('window.__name = (f) => f')
  if (who) await p.setCookie({ name: 'ather_session', value: mintSession(who.id, who.name), domain: host, path: '/', httpOnly: true })
  await p.evaluateOnNewDocument((code: string, id: string | null) => {
    if (sessionStorage.getItem('m349')) return; sessionStorage.setItem('m349', '1')
    localStorage.setItem('ather:epoch', '2')
    localStorage.setItem('ather:mp:party', code)   // the chord code is the browser's (lib/party), not the keeper's
    const pre = id ? `u:${id}:` : ''
    localStorage.setItem(`${pre}ather:shimmer:birthRune`, 'star'); localStorage.setItem(`${pre}ather:shimmer:runes`, JSON.stringify(['star']))
  }, CODE, who?.id ?? null)
  await p.goto(`${url}/shimmer/open/ather?spine=0&hour=14&mp=on`, { waitUntil: 'domcontentloaded', timeout: 240000 })
  await p.waitForFunction(() => !!(window as any).__ather?.state && !!(window as any).__lobby, { timeout: 240000, polling: 1000 })
  await dismissStartCard(p).catch(() => false)
  return { ctx, p }
}
// 3. M356 /ws: a late close from X's OLD socket must not drop X's NEW socket of the same id (mate M must hear no player_left)
async function staleClose() {
  const party = 'M356' + Math.random().toString(36).slice(2, 6).toUpperCase().replace(/[^A-Z2-9]/g, 'Q')
  const wsUrl = (pid: string) => `${url.replace(/^http/, 'ws')}/shimmer-ws/ws?${new URLSearchParams({ player_id: pid, name: pid, zone: 'm356:test', party })}`
  const heard: any[] = []
  const conn = (pid: string, onMsg?: (m: any) => void) => new Promise<WebSocket>((res, rej) => {
    const w = new WebSocket(wsUrl(pid)); w.onopen = () => res(w); w.onerror = () => rej(new Error(`ws ${pid}`))
    if (onMsg) w.onmessage = e => { try { onMsg(JSON.parse(String(e.data))) } catch {} }
  })
  const xid = 'p_m356' + Math.random().toString(36).slice(2, 6)
  const M = await conn('p_m356mate', m => heard.push(m))
  const x1 = await conn(xid); await sleep(500)
  const x2 = await conn(xid); await sleep(500)
  heard.length = 0
  x1.close(); await sleep(2500)
  const left = heard.filter(m => m.type === 'player_left' && m.player_id === xid).length
  ok(left === 0, `3. ★ M356: X's old socket closes after X reconnected: mate hears ${left} player_left for X (want 0)`)
  // X's live socket still reaches the mate: a move from x2 arrives
  heard.length = 0
  x2.send(JSON.stringify({ type: 'move', x: 1, y: 0, z: 2, yaw: 0, direction: 0, moving: true })); await sleep(1500)
  ok(heard.some(m => m.type === 'player_moved' && m.player_id === xid), '3. X\'s new socket still moves for the mate')
  x2.close(); M.close(); await sleep(300)
}

if (process.argv.includes('--ws-only')) {   // leg 3 alone: no browser, no accounts touched beyond the upsert above
  await staleClose().catch(e => ok(false, `threw: ${String(e).slice(0, 200)}`))
  console.log(fails.length ? `\n${fails.length} FAIL` : '\nPASS'); process.exit(fails.length ? 1 : 0)
}
try {
  const A = await open('A', null)
  ok(await poll(async () => (await roster(A.p)).length === 1, 90000), '0. A (guest) is in the chord alone, before B')
  const B = await open('B', KB)
  if (OLD) {
    await A.p.setRequestInterception(true)
    A.p.on('request', r => { if (r.url().includes('/api/auth/session')) void r.respond({ status: 200, contentType: 'application/json', body: '{"session":null}' }); else void r.continue() })
    console.log('   --old: A\'s game tab hears only the mount-time session (the pre-M349 game)')
  }
  const aLook = await A.p.evaluate(() => localStorage.getItem('ather:mp:id'))
  ok(!!aLook, `A is a fresh guest keeper (${aLook})`)
  const both = await poll(async () => { const r = await roster(B.p); return r.length === 2 && r.some(m => m.look === aLook) }, 90000)
  const r0 = await roster(B.p), a0 = r0.find(m => m.look === aLook)
  ok(both, `1. one chord (${CODE}): B's roster = ${JSON.stringify(r0.map(m => m.name))}`)
  ok(!!a0 && /^Traveler/.test(a0.name), `1. B names A by the guest name (${a0?.name})`)
  const order0 = r0.map(m => m.look)
  ok(r0[0]?.look === aLook, `1. A leads as a guest (first in line: ${r0[0]?.name})`)
  await A.p.screenshot({ path: `${out}/a-before.png` }).catch(() => {})

  // 2. A signs in in another tab: the session cookie lands in A's browser, a second tab of it opens The Room, then A comes back
  await A.p.setCookie({ name: 'ather_session', value: mintSession(KA.id, KA.name), domain: host, path: '/', httpOnly: true })
  const tab2 = await A.ctx.newPage()
  await tab2.goto(`${url}/room`, { waitUntil: 'domcontentloaded', timeout: 120000 }).catch(() => {})
  await sleep(2000)
  await A.p.bringToFront()
  const vis = await A.p.evaluate(() => document.visibilityState)
  console.log(`   A's game tab back in front (visibility ${vis})`)
  const named = await poll(async () => (await roster(B.p)).some(m => m.look === aLook && m.name === KA.name), 30000)
  const r1 = await roster(B.p), a1 = r1.find(m => m.look === aLook)
  ok(named, `2. ★ B's roster names A '${KA.name}' without a rejoin (now ${JSON.stringify(r1.map(m => m.name))})`)
  ok(r1.length === 2 && !!a1 && r1.some(m => m.name === KB.name), `2. A is still in the chord with B (roster ${r1.length}, A's look ${a1?.look ?? 'gone'})`)
  ok((await A.p.evaluate(() => localStorage.getItem('ather:mp:party'))) === CODE, '2. A never left: same chord code')
  ok(r1[0]?.look === aLook && r1[0]?.name === KA.name, `2. ★ M356: A still leads after signing in (first in line: ${r1[0]?.name})`)
  ok(JSON.stringify(r1.map(m => m.look)) === JSON.stringify(order0), `2. ★ M356: same order (${JSON.stringify(r1.map(m => m.name))})`)
  const mine = await roster(A.p)
  ok(mine.some(m => m.look === aLook && m.name === KA.name) && mine.some(m => m.name === KB.name), `2. A's own roster agrees (${JSON.stringify(mine.map(m => m.name))})`)
  await B.p.screenshot({ path: `${out}/b-after.png` }).catch(() => {})
  await tab2.close().catch(() => {})
  if (!process.argv.includes('--skip-ws')) await staleClose()
} catch (e) {
  ok(false, `threw: ${String(e).slice(0, 300)}`)
} finally {
  await br.close().catch(() => {})
}
ok(errs.length === 0, `0 page errors${errs.length ? ': ' + errs.slice(0, 3).join(' | ') : ''}`)
console.log(fails.length ? `\n${fails.length} FAIL` : '\nPASS')
process.exit(fails.length ? 1 : 0)
