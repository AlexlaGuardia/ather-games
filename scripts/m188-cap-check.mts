// BETA M188 s8: THE BREWING DATE CAP IS 7 DAYS (Alex 12-08: 2 weeks is too long; the hub picked 7). One signed-in TEST
// keeper (dummy_ash, from m188-brew-check), never Alex's account. Posts nothing that stays: the server leg is a refusal.
//   1. A at the Chordstone, Brewings card, Host tab: the day picker offers Today .. +7 (8 options, values 0..7), the last
//      one names today+7's date; the first pick (as the card opens) reads fine
//   2. A picks +7 at 23:55 (past the cap unless it is that late now): the picker says 'too far' and Post waits
//   3. The server: POST /api/brewing host 8 days out is refused 'That is too far ahead'; 7 days + 1 min too
//   0 page errors.   npx tsx scripts/m188-cap-check.mts [--url https://ather.games] [--out dir]
// ⚠ Reads/writes the LIVE accounts db (data/accounts.db) for the test keeper only: run from the repo root, on the box.
import puppeteer, { type Page } from 'puppeteer-core'
import { readFileSync, mkdirSync } from 'node:fs'
if (!process.env.ATHER_SESSION_SECRET) {
  const m = readFileSync('.env', 'utf8').match(/^ATHER_SESSION_SECRET=(.*)$/m)
  if (m) process.env.ATHER_SESSION_SECRET = m[1].trim()
}
const { mintSession } = await import('../src/lib/accounts/session')
const { upsertGoogleAccount, claimUsername, accountsDb } = await import('../src/lib/accounts/db')
const BW = await import('../src/lib/accounts/brewings')
import { CHORDSTONE, GATE_FACE } from '../src/app/shimmer/open/ather/plot'
import { pickAt } from '../src/lib/accounts/brewing-rules'

const flag = (n: string, d: string) => { const i = process.argv.indexOf(n); return i > 0 ? process.argv[i + 1] : d }
const url = flag('--url', 'https://ather.games'), out = flag('--out', '/tmp/m188s8')
mkdirSync(out, { recursive: true })
const sleep = (ms: number) => new Promise(r => setTimeout(r, ms))
const errs: string[] = [], fails: string[] = []
const ok = (c: unknown, m: string) => { console.log(`${c ? '✓' : '✗'} ${m}`); if (!c) fails.push(m) }
const poll = async (fn: () => Promise<boolean>, ms = 60000) => { const t = Date.now(); while (Date.now() - t < ms) { if (await fn().catch(() => false)) return true; await sleep(700) } return false }
const DAY = 24 * 3600_000

const a = upsertGoogleAccount('dummy-m188-dummy_ash', null, null)
if (!a.username) { const c = claimUsername(a.user_id, 'dummy_ash'); if (!c.ok) throw new Error(`claim: ${JSON.stringify(c)}`) }
const KA = { id: a.user_id, name: 'dummy_ash' }
const cookie = `ather_session=${mintSession(KA.id, KA.name)}`
const hostedBefore = new Set(BW.listBrewings(KA.id).filter(b => b.mine).map(b => b.brewing_id))
const post = async (at: number) => {
  const r = await fetch(`${url}/api/brewing`, { method: 'POST', headers: { cookie, 'content-type': 'application/json' }, body: JSON.stringify({ action: 'host', potion: 'health', at, public: false, seats: [0] }) })
  return { status: r.status, body: await r.text() }
}

const br = await puppeteer.launch({ protocolTimeout: 300000, executablePath: process.env.CHROME ?? '/usr/bin/chromium-browser', args: ['--no-sandbox', '--disable-dev-shm-usage', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] })
const TUT = { v: 1, live: false, greg: { welcome: true, moglins: true, spirits: true, wilds: true }, heard: ['otto', 'tess', 'bonn', 'fennel'], gifts: ['grimoire', 'spike', 'pruner', 'seeds', 'bait', 'rinquest'], b2: 'accepted', baitDay: null, m70: 'none', m70node: null, m70side: 'none', folded: true }
const text = (p: Page, sel: string) => p.evaluate((s: string) => (document.querySelector(s)?.textContent ?? '').replace(/\s+/g, ' ').trim(), sel)
const click = (p: Page, sel: string) => p.evaluate((s: string) => { const b = document.querySelector<HTMLElement>(s); b?.click(); return !!b }, sel)
try {
  const p = await (await br.createBrowserContext()).newPage()
  await p.setViewport({ width: 1280, height: 800 })
  p.on('pageerror', e => errs.push(String(e).slice(0, 180)))
  await p.evaluateOnNewDocument('window.__name = (f) => f')
  await p.setCookie({ name: 'ather_session', value: mintSession(KA.id, KA.name), domain: new URL(url).hostname, path: '/', httpOnly: true })
  await p.evaluateOnNewDocument((tut: unknown, id: string) => {
    if (sessionStorage.getItem('m188s8')) return; sessionStorage.setItem('m188s8', '1')
    localStorage.setItem('ather:epoch', '2')
    const pre = `u:${id}:`
    localStorage.setItem(`${pre}ather:shimmer:birthRune`, 'star'); localStorage.setItem(`${pre}ather:shimmer:runes`, JSON.stringify(['star']))
    localStorage.setItem(`${pre}open.tutorial.v1`, JSON.stringify(tut))
  }, TUT, KA.id)
  await p.goto(`${url}/shimmer/open/ather?spine=0&hour=14&mp=on`, { waitUntil: 'load', timeout: 240000 })
  await p.waitForFunction(() => !!(window as any).__ather?.travel && !!(window as any).__ather?.state, { timeout: 240000, polling: 1000 })
  const side = { x: Math.cos(GATE_FACE), z: -Math.sin(GATE_FACE) }
  const STAND = { x: CHORDSTONE.x + side.x * 2.4, z: CHORDSTONE.z + side.z * 2.4, yaw: Math.atan2(side.x, side.z) }
  for (let i = 0; i < 20 && (await p.evaluate(() => (window as any).__ather.zone())) !== 'plot'; i++) { await p.evaluate(() => (window as any).__ather.travel({ kind: 'home' })); await sleep(3000) }
  await poll(async () => { await p.evaluate((s: typeof STAND) => (window as any).__ather.tp(s.x, s.z, s.yaw), STAND); await sleep(900); return (await p.evaluate(() => (window as any).__ather.near()?.kind)) === 'chordstone' }, 40000)
  await p.keyboard.press('KeyE')
  ok(await poll(async () => !!(await p.$('[data-card="brewings"]')), 10000), 'A: E at the Chordstone, the Brewings card is there')
  ok(await poll(async () => (await p.$eval('[data-card="brewings"]', e => e.getAttribute('data-brew-mode')).catch(() => '')) === 'on', 10000), 'the card is signed in')
  await click(p, '[data-brew-tab="host"]'); await sleep(500)
  // 1 the day list
  const days = await p.$$eval('[data-brew-day] option', os => os.map(o => ({ v: (o as HTMLOptionElement).value, t: (o.textContent ?? '').trim() })))
  const want7 = await p.evaluate((at: number) => new Date(at).toLocaleDateString(undefined, { weekday: 'short', day: 'numeric', month: 'short' }), pickAt(Date.now(), 7, 12, 0))
  ok(days.length === 8 && days.map(d => d.v).join(',') === '0,1,2,3,4,5,6,7' && days[0].t === 'Today' && days[7].t === want7,
    `★ s8: the day picker offers Today .. +7 (${days.length} options: ${days.map(d => d.t).join(' | ')}; want last "${want7}")`)
  const firstTxt = await text(p, '[data-brew-pick-at]')
  ok((await p.$eval('[data-brew-pick-at]', e => e.getAttribute('data-brew-pick-ok'))) === '1', `s8: the first pick reads fine ("${firstTxt}")`)
  await p.screenshot({ path: `${out}/desk-a-host-days.png` })
  // 2 +7 at 23:55
  await p.select('[data-brew-potion]', 'health')
  await click(p, '[data-brew-step="0"]'); await sleep(300)
  await p.select('[data-brew-day]', '7'); await p.select('[data-brew-hour]', '23'); await p.select('[data-brew-min]', '55'); await sleep(400)
  const over = pickAt(Date.now(), 7, 23, 55) > Date.now() + 7 * DAY
  const farTxt = await text(p, '[data-brew-pick-at]'), postOff = await p.$eval('[data-brew-post]', e => (e as HTMLButtonElement).disabled)
  ok(!over || (/too far/i.test(farTxt) && postOff), `s8: +7 at 23:55 past the cap: the picker says so and Post waits ("${farTxt}", post disabled ${postOff}, over ${over})`)
  await p.screenshot({ path: `${out}/desk-b-too-far.png` })
  // 3 the server
  const r8 = await post(Date.now() + 8 * DAY)
  ok(r8.status >= 400 && /That is too far ahead/.test(r8.body), `★ s8: the server refuses 8 days out (${r8.status} ${r8.body.slice(0, 120)})`)
  const r71 = await post(Date.now() + 7 * DAY + 5 * 60_000)
  ok(r71.status >= 400 && /That is too far ahead/.test(r71.body), `s8: and 7 days + 5 min (${r71.status} ${r71.body.slice(0, 120)})`)
  ok(errs.length === 0, `0 page errors (${errs.length}${errs.length ? ': ' + errs.slice(0, 3).join(' | ') : ''})`)
} catch (e) {
  ok(false, `threw: ${String(e).slice(0, 300)}`)
} finally {
  // a refusal writes nothing; if a regression let one through, call it off so prod keeps no test brewing
  for (const b of BW.listBrewings(KA.id)) if (b.mine && !hostedBefore.has(b.brewing_id)) { BW.cancelBrewing(KA.id, b.brewing_id); console.log(`  (called off ${b.brewing_id})`) }
  void accountsDb
  await br.close()
}
console.log(fails.length ? `FAIL (${fails.length})` : 'ALL PASS')
process.exit(fails.length ? 1 : 0)
