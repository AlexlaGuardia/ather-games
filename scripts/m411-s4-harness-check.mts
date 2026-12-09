// M411 s4: THE STAND-IN HARNESS IS FOR CHECKS ONLY. window.__landingLobby (stand-in mates for checks + look shots) exists only in an
// automated browser (navigator.webdriver); a player's lobby never has it, so their stage holds only the real chord.
//   A a browser that is NOT automated (navigator.webdriver = false): the lobby opens, no __landingLobby, the stage = you + 3 open
//   B the automated browser (the checks): __landingLobby is there and stands a stand-in
//   C 0 page errors. Owner-only (the lobby is owner-gated): run on the box.
// Usage: OWNER_KEY=... npx tsx scripts/m411-s4-harness-check.mts [--url https://ather.games]
import puppeteer from 'puppeteer-core'
const argv = process.argv.slice(2)
const flag = (n: string, d: string) => { const i = argv.indexOf(n); return i >= 0 ? argv[i + 1] : d }
const URL_ = flag('--url', 'https://ather.games')
const KEY = process.env.OWNER_KEY
if (!KEY) { console.error('OWNER_KEY not set'); process.exit(2) }
const wait = (ms: number) => new Promise(r => setTimeout(r, ms))
let fails = 0
const check = (c: boolean, m: string) => { if (!c) fails++; console.log(`${c ? 'PASS' : 'FAIL'} ${m}`) }
const U = 'u_m411check'
const b = await puppeteer.launch({ executablePath: process.env.CHROME ?? '/usr/bin/chromium-browser', args: ['--no-sandbox', '--disable-dev-shm-usage'] })
const errors: string[] = []
async function lobby(human: boolean) {
  const p = await (await b.createBrowserContext()).newPage()
  await p.setViewport({ width: 1280, height: 800 })
  p.on('pageerror', e => errors.push(String(e).slice(0, 200)))
  await p.evaluateOnNewDocument('window.__name = (f) => f')   // tsx's name helper, for the evaluate callbacks
  if (human) await p.evaluateOnNewDocument("Object.defineProperty(Navigator.prototype, 'webdriver', { get: () => false })")
  await p.setRequestInterception(true)
  p.on('request', r => {
    const u = r.url()
    if (u.includes('/api/auth/session')) return void r.respond({ status: 200, contentType: 'application/json', body: JSON.stringify({ session: { user_id: U, username: 'm411check', character_id: null, avatar: null } }) })
    if (/\/api\/saves\//.test(u)) return void r.respond({ status: 401, contentType: 'application/json', body: '{}' })
    r.continue()
  })
  await p.goto(`${URL_}/owner?key=${encodeURIComponent(KEY!)}`, { waitUntil: 'load', timeout: 60000 })
  await p.goto(URL_ + '/', { waitUntil: 'load', timeout: 60000 })
  await p.evaluate((U: string) => {
    for (const k of Object.keys(localStorage)) if (k.startsWith(`u:${U}:`)) localStorage.removeItem(k)
    localStorage.setItem(`u:${U}:ather:roster.v1`, JSON.stringify({ v: 1, keepers: [{ id: 'k_k', created_at: 1 }], active: 'k_k' }))
    localStorage.setItem(`u:${U}:ather:shimmer:birthRune`, 'manalic')
    localStorage.removeItem('ather:mp:party')
  }, U)
  await p.goto(URL_ + '/', { waitUntil: 'networkidle2', timeout: 60000 })
  const h = await p.waitForSelector('[data-testid="lobby-handle"]', { timeout: 20000 }).catch(() => null)
  await h?.click()
  await p.waitForSelector('[data-testid="lobby-keeper"]', { timeout: 30000 }).catch(() => null)
  await wait(1500)
  return p
}
const st = (p: import('puppeteer-core').Page) => p.evaluate(() => ({
  wd: navigator.webdriver, harness: typeof (window as any).__landingLobby, seats: (window as any).__landingStage?.info().seats as { id: string | null }[] | undefined,
}))
const A = await lobby(true)
const a = await st(A)
check(a.wd === false && a.harness === 'undefined', `A not automated: no __landingLobby (webdriver ${a.wd}, harness ${a.harness})`)
check(!!a.seats && a.seats.filter(s => s.id).length === 1 && (await A.$$('[data-testid="lobby-slot"]')).length === 3, `A the stage = you + 3 open places (${JSON.stringify(a.seats)})`)
await A.screenshot({ path: 'docs/looks/m411-s4-2026-12-09/human-no-chord-1280x800.png' })
const B = await lobby(false)
const b0 = await st(B)
check(b0.wd === true && b0.harness === 'object', `B automated: __landingLobby there (webdriver ${b0.wd}, harness ${b0.harness})`)
await B.evaluate(() => (window as any).__landingLobby.chord([{ id: 'x', name: 'Stand-in', look: '1047210414520033', trio: [] }]))
await wait(2000)
const b1 = await st(B)
check(!!b1.seats && b1.seats.filter(s => s.id).length === 2, `B the harness stands a stand-in (${JSON.stringify(b1.seats)})`)
check(errors.length === 0, `C 0 page errors (${errors.length} ${errors.join(' | ')})`)
for (const p of [A, B]) await p.evaluate((U: string) => { for (const k of Object.keys(localStorage)) if (k.startsWith(`u:${U}:`)) localStorage.removeItem(k) }, U).catch(() => {})
await b.close()
console.log(fails ? `FAIL ${fails}` : 'ALL PASS')
process.exit(fails ? 1 : 0)
