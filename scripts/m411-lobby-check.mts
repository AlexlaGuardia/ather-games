// M411 s1: THE LANDING LOBBY. Desktop 1280x800.
//   A signed out, not owner: no lobby handle, and no /api/owner request (the page is unchanged for them)
//   B owner cookie but signed out: no handle
//   C signed-in owner: the handle shows; it opens the full-screen lobby (keeper card + empty chord slots + Ready);
//     clicking the keeper lists the other keeper + Create new; picking SWAPS (roster active + live birth rune move);
//     Ready goes to the hero's Play door; Create new adds an empty keeper, makes it active and goes to the same door.
// The session is faked page-side (a test account, u_m411check: never Alex's save; real OAuth cannot be scripted), and
// the game page is answered with a stub so the world never renders in this browser.
// Usage: OWNER_KEY=... npx tsx scripts/m411-lobby-check.mts [--url https://ather.games] [--out docs/looks/m411-2026-12-04]
import puppeteer, { type Page } from 'puppeteer-core'
import { mkdirSync } from 'node:fs'
const argv = process.argv.slice(2)
const flag = (n: string, d: string) => { const i = argv.indexOf(n); return i >= 0 ? argv[i + 1] : d }
const URL_ = flag('--url', 'https://ather.games'), OUT = flag('--out', 'docs/looks/m411-2026-12-04')
const KEY = process.env.OWNER_KEY
if (!KEY) { console.error('OWNER_KEY not set'); process.exit(2) }
mkdirSync(OUT, { recursive: true })
const wait = (ms: number) => new Promise(r => setTimeout(r, ms))
const U = 'u_m411check', ROSTER = `u:${U}:ather:roster.v1`, BIRTH = 'ather:shimmer:birthRune'
const PLAY = '/shimmer/open/ather'
let fails = 0
const check = (c: boolean, m: string) => { if (!c) fails++; console.log(`${c ? 'PASS' : 'FAIL'} ${m}`) }

const b = await puppeteer.launch({ executablePath: process.env.CHROME ?? '/usr/bin/chromium-browser', args: ['--no-sandbox', '--disable-dev-shm-usage'] })

async function open(o: { session: boolean }): Promise<{ p: Page; ownerAsks: () => number }> {
  const ctx = await b.createBrowserContext()
  const p = await ctx.newPage()
  await p.setViewport({ width: 1280, height: 800 })
  let asks = 0
  await p.setRequestInterception(true)
  p.on('request', r => {
    const u = r.url()
    if (u.includes('/api/owner') && !u.includes('/api/owner/')) asks++
    if (o.session && u.includes('/api/auth/session')) return void r.respond({ status: 200, contentType: 'application/json', body: JSON.stringify({ session: { user_id: U, username: 'm411check', character_id: null, avatar: null } }) })
    if (r.isNavigationRequest() && new URL(u).pathname === PLAY) return void r.respond({ status: 200, contentType: 'text/html', body: '<!doctype html><title>stub</title><p id="stub">game stub</p>' })
    if (/\/api\/saves\//.test(u)) return void r.respond({ status: 401, contentType: 'application/json', body: '{}' })
    r.continue()
  })
  return { p, ownerAsks: () => asks }
}
const has = (p: Page, sel: string) => p.evaluate((s: string) => !!document.querySelector(s), sel)

// A: signed out, not owner
{
  const { p, ownerAsks } = await open({ session: false })
  await p.goto(URL_ + '/', { waitUntil: 'networkidle2', timeout: 60000 }); await wait(3000)
  check(!(await has(p, '[data-testid="lobby-handle"]')), 'A signed-out visitor: no lobby handle')
  check(ownerAsks() === 0, `A signed-out visitor: no /api/owner request (${ownerAsks()})`)
  check(await has(p, '[data-testid="hero-play"]'), 'A hero Play still there')
  await p.screenshot({ path: `${OUT}/a-signed-out.png` })
  await p.browserContext().close()
}
// B: owner cookie, signed out
{
  const { p } = await open({ session: false })
  await p.goto(`${URL_}/owner?key=${encodeURIComponent(KEY)}`, { waitUntil: 'load', timeout: 60000 })
  await p.goto(URL_ + '/', { waitUntil: 'networkidle2', timeout: 60000 }); await wait(3000)
  check(!(await has(p, '[data-testid="lobby-handle"]')), 'B owner but signed out: no lobby handle')
  await p.browserContext().close()
}
// C: signed-in owner
{
  const { p } = await open({ session: true })
  await p.goto(`${URL_}/owner?key=${encodeURIComponent(KEY)}`, { waitUntil: 'load', timeout: 60000 })
  await p.goto(URL_ + '/', { waitUntil: 'load', timeout: 60000 })
  await p.evaluate((R: string, U: string, B: string) => {
    for (const k of Object.keys(localStorage)) if (k.startsWith(`u:${U}:`)) localStorage.removeItem(k)
    localStorage.setItem(R, JSON.stringify({ v: 1, keepers: [{ id: 'k_aa', created_at: 1 }, { id: 'k_bb', created_at: 2 }], active: 'k_aa' }))
    localStorage.setItem(`u:${U}:${B}`, 'manalic')
    localStorage.setItem(`u:${U}:k:k_bb:${B}`, 'tempest')
  }, ROSTER, U, BIRTH)
  await p.goto(URL_ + '/', { waitUntil: 'networkidle2', timeout: 60000 })
  const handle = await p.waitForSelector('[data-testid="lobby-handle"]', { timeout: 15000 }).catch(() => null)
  check(!!handle, 'C signed-in owner: lobby handle shows')
  const box = handle ? await handle.boundingBox() : null
  check(!!box && box.x + box.width >= 1270 && box.y > 100 && box.y < 700, `C handle sits on the right edge of the hero (${box ? `${Math.round(box.x)},${Math.round(box.y)} ${Math.round(box.width)}x${Math.round(box.height)}` : 'none'})`)
  await p.screenshot({ path: `${OUT}/c1-hero-handle.png` })
  if (handle) {
    await handle.click(); await wait(400)
    const lob = await p.evaluate(() => {
      const l = document.querySelector('[data-testid="lobby"]') as HTMLElement | null
      const r = l?.getBoundingClientRect()
      return { open: !!l, full: !!r && r.width >= 1280 && r.height >= 800, slots: document.querySelectorAll('[data-testid="lobby-slot"]').length,
        label: document.querySelector('[data-testid="lobby-keeper"] [data-testid="lobby-keeper-label"]')?.textContent, ready: !!document.querySelector('[data-testid="lobby-ready"]') }
    })
    check(lob.open && lob.full, 'C lobby opens full-screen')
    check(lob.slots === 4, `C empty chord slots left + right (${lob.slots})`)
    check(lob.label === 'Manalic', `C default keeper card = the active keeper (${lob.label})`)
    check(lob.ready, 'C Ready button')
    await p.screenshot({ path: `${OUT}/c2-lobby.png` })
    await p.click('[data-testid="lobby-keeper"]'); await wait(300)
    const picks = await p.evaluate(() => [...document.querySelectorAll('[data-testid="lobby-pick"] [data-testid="lobby-keeper-label"]')].map(e => e.textContent))
    check(picks.join() === 'Tempest' && await has(p, '[data-testid="lobby-create"]'), `C keeper click lists the other keeper + Create new (${picks.join()})`)
    await p.screenshot({ path: `${OUT}/c3-picker.png` })
    await p.click('[data-testid="lobby-pick"]'); await wait(300)
    const after = await p.evaluate((R: string, U: string, B: string) => ({
      label: document.querySelector('[data-testid="lobby-keeper"] [data-testid="lobby-keeper-label"]')?.textContent,
      active: JSON.parse(localStorage.getItem(R) ?? '{}').active, live: localStorage.getItem(`u:${U}:${B}`), parkedA: localStorage.getItem(`u:${U}:k:k_aa:${B}`) }), ROSTER, U, BIRTH)
    check(after.label === 'Tempest' && after.active === 'k_bb' && after.live === 'tempest' && after.parkedA === 'manalic', `C swap: card ${after.label}, active ${after.active}, live rune ${after.live}, old keeper parked ${after.parkedA}`)
    await p.screenshot({ path: `${OUT}/c4-swapped.png` })
    await Promise.all([p.waitForNavigation({ timeout: 20000 }).catch(() => null), p.click('[data-testid="lobby-ready"]')])
    check(new URL(p.url()).pathname === PLAY && await has(p, '#stub'), `C Ready -> the hero's Play door (${p.url()})`)
    // Create new
    await p.goto(URL_ + '/', { waitUntil: 'networkidle2', timeout: 60000 })
    await (await p.waitForSelector('[data-testid="lobby-handle"]', { timeout: 15000 }))!.click(); await wait(300)
    await p.click('[data-testid="lobby-keeper"]'); await wait(300)
    await Promise.all([p.waitForNavigation({ timeout: 20000 }).catch(() => null), p.click('[data-testid="lobby-create"]')])
    const made = await p.evaluate((R: string, U: string, B: string) => { const r = JSON.parse(localStorage.getItem(R) ?? '{}'); return { n: r.keepers?.length, active: r.active, live: localStorage.getItem(`u:${U}:${B}`) } }, ROSTER, U, BIRTH)
    check(new URL(p.url()).pathname === PLAY && made.n === 3 && !['k_aa', 'k_bb'].includes(made.active) && made.live === null,
      `C Create new -> new empty keeper active (${made.n} keepers, active ${made.active}, birth rune ${made.live}) and into the game door (birth ritual runs there)`)
    await p.evaluate((U: string) => { for (const k of Object.keys(localStorage)) if (k.startsWith(`u:${U}:`)) localStorage.removeItem(k) }, U)
  }
  await p.browserContext().close()
}
await b.close()
console.log(fails ? `FAIL ${fails}` : 'ALL PASS')
process.exit(fails ? 1 : 0)
