// M411 s1: THE LANDING LOBBY. Desktop 1280x800.
//   A signed out, not owner: no lobby handle, and no /api/owner request (the page is unchanged for them)
//   B owner cookie but signed out: no handle
//   C signed-in owner: the handle shows; it opens the full-screen lobby (keeper card + empty chord slots + Ready);
//     clicking the keeper lists the other keeper + Create new; picking SWAPS (roster active + live birth rune move);
//     Ready goes to the hero's Play door; Create new adds an empty keeper, makes it active and goes to the same door.
// The session is faked page-side (a test account, u_m411check: never Alex's save; real OAuth cannot be scripted), and
// the game page is answered with a stub so the world never renders in this browser.
//   D (M411 fix, Alex 12-06) THE STAGE: four places max (no fifth), no cards; a chord of 1..4 (staged through the lobby's
//     harness, window.__landingLobby.chord: test mates, never a real save) stands exactly that many keepers + their trios,
//     the rest open; the spotlight follows the pick; the scene's draw calls / triangles are printed (cap asserted).
// Usage: OWNER_KEY=... npx tsx scripts/m411-lobby-check.mts [--url https://ather.games] [--out docs/looks/m411-fix-2026-12-06]
import puppeteer, { type Page } from 'puppeteer-core'
import { mkdirSync } from 'node:fs'
const argv = process.argv.slice(2)
const flag = (n: string, d: string) => { const i = argv.indexOf(n); return i >= 0 ? argv[i + 1] : d }
const URL_ = flag('--url', 'https://ather.games'), OUT = flag('--out', 'docs/looks/m411-fix-2026-12-06')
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
    await p.waitForSelector('[data-testid="lobby-keeper"]', { timeout: 30000 }).catch(() => null)   // the stage loads on open
    const lob = await p.evaluate(() => {
      const l = document.querySelector('[data-testid="lobby"]') as HTMLElement | null
      const r = l?.getBoundingClientRect()
      return { open: !!l, full: !!r && r.width >= 1280 && r.height >= 800, slots: document.querySelectorAll('[data-testid="lobby-slot"]').length,
        label: document.querySelector('[data-testid="lobby-keeper"] [data-testid="lobby-keeper-label"]')?.textContent, ready: !!document.querySelector('[data-testid="lobby-ready"]') }
    })
    check(lob.open && lob.full, 'C lobby opens full-screen')
    // M411 fix: a chord holds four, YOU included: three open places, not four (the s1 assert was 2 + 2 beside you = 5)
    check(lob.slots === 3, `C open places beside you: 3 (a chord holds four) (${lob.slots})`)
    check(lob.label === 'Manalic', `C your keeper on the stage = the active keeper (${lob.label})`)
    check(lob.ready, 'C Ready button')
    await p.screenshot({ path: `${OUT}/c2-lobby.png` })
    // D: the stage
    const stage = () => p.evaluate(() => {
      const w = window as unknown as { __landingStage?: { info: () => { seats: { slot: number; id: string | null; you: boolean; spirits: number }[]; spot: number; calls: number; tris: number; spirits: number; bodies: { id: string; h: number; x: number }[]; drawnSpirits: number } } }
      return {
        info: w.__landingStage?.info() ?? null, canvas: !!document.querySelector('[data-testid="lobby"] canvas'),
        cards: document.querySelectorAll('[data-testid="lobby"] .rounded-xl.border').length,
        keepers: document.querySelectorAll('[data-testid="lobby-keeper"],[data-testid="lobby-member"]').length,
        open: document.querySelectorAll('[data-testid="lobby-slot"]').length,
        lit: [...document.querySelectorAll('[data-selected="1"]')].map(e => e.getAttribute('data-keeper')),
      }
    })
    /** wait (polling, the box's software GL is slow) until the SCENE holds `bodies` keeper bodies and `spirits` spirits */
    const settle = (bodies: number, spirits: number) => p.waitForFunction((b: number, sp: number) => {
      const i = (window as unknown as { __landingStage?: { info: () => { bodies: unknown[]; drawnSpirits: number } } }).__landingStage?.info()
      return !!i && i.bodies.length === b && i.drawnSpirits === sp
    }, { timeout: 45000, polling: 500 }, bodies, spirits).then(() => true, () => false)
    await settle(1, 0)
    const solo = await stage()
    check(solo.canvas && solo.cards === 0, `D a stage (canvas), no card frames (${solo.cards} cards)`)
    check(!!solo.info && solo.info.seats.length === 4 && solo.keepers + solo.open === 4, `D four places in all (${solo.info?.seats.length} seats, ${solo.keepers} keepers + ${solo.open} open)`)
    check(solo.lit.join() === 'k_aa' && solo.info?.spot === 0, `D solo: the spotlight is on you (${solo.lit.join()})`)
    // your trio (the test account has no grimoire: staged through the harness, real species ids)
    await p.evaluate(() => (window as unknown as { __landingLobby: { trio: (t: unknown) => void } }).__landingLobby.trio([{ sp: 'fox' }, { sp: 'rabbit' }, { sp: 'owl' }]))
    check(await settle(1, 3), 'D solo: your keeper + your three spirits drawn in the scene')
    await wait(1500)
    await p.screenshot({ path: `${OUT}/d1-solo.png` })
    const PACKS = ['1011200010500000', '1047210414520033', '1126120417600043', '1024750312660034']
    const MATES = [
      { id: 'u_m411_m1', name: 'Mate one', look: PACKS[1], trio: [{ sp: 'owl' }, { sp: 'fox' }] },
      { id: 'u_m411_m2', name: 'Mate two', look: PACKS[2], trio: [{ sp: 'rabbit' }, { sp: 'axolotl' }, { sp: 'fox' }] },
      { id: 'u_m411_m3', name: 'Mate three', look: PACKS[3], trio: [{ sp: 'fox' }] },
      { id: 'u_m411_m4', name: 'Mate four', look: PACKS[0], trio: [] },
    ]
    let worst = { calls: 0, tris: 0 }
    for (let n = 1; n <= 5; n++) {
      await p.evaluate((list: unknown) => (window as unknown as { __landingLobby: { chord: (l: unknown) => void } }).__landingLobby.chord(list), MATES.slice(0, n - 1))
      const want = Math.min(n, 4), wantSp = [3, 2, 3, 1].slice(0, want).reduce((a, b) => a + b, 0)
      const drawn = await settle(want, wantSp)
      const s = await stage()
      const tall = s.info ? s.info.bodies.every(x => x.h > 1.3 && x.h < 2.2) : false
      check(drawn && tall, `D chord of ${n}: the scene draws ${want} keeper bodies + ${wantSp} spirits (${s.info?.bodies.length} bodies h ${s.info?.bodies.map(x => x.h).join('/')}, ${s.info?.drawnSpirits} spirits)`)
      const trios = s.info ? s.info.seats.filter(x => x.id).map(x => x.spirits).join('/') : ''
      check(s.keepers === want && s.open === 4 - want && s.info?.seats.filter(x => x.id).length === want,
        `D chord of ${n}: ${want} keepers stand, ${4 - want} open (${s.keepers} + ${s.open}; trios ${trios})`)
      if (s.info) worst = { calls: Math.max(worst.calls, s.info.calls), tris: Math.max(worst.tris, s.info.tris) }
      if (n === 4) {
        const wantTrio = [3, 2, 3, 1].join('/')
        check(trios === wantTrio, `D full chord: each keeper's trio behind them (${trios}, want ${wantTrio})`)
        console.log(`INFO full chord scene: ${s.info?.calls} draw calls, ${s.info?.tris} triangles`)
        await p.screenshot({ path: `${OUT}/d2-full-chord.png` })
        // the spotlight follows the pick
        await wait(1500)
        await p.evaluate(() => (document.querySelector('[data-keeper="u_m411_m2"]') as HTMLElement).click())
        await p.waitForFunction(() => document.querySelectorAll('[data-selected="1"]').length === 1 && document.querySelector('[data-selected="1"]')?.getAttribute('data-keeper') === 'u_m411_m2', { timeout: 20000, polling: 300 }).catch(() => null)
        await wait(1500)
        const picked = await stage()
        check(picked.lit.join() === 'u_m411_m2' && picked.info?.spot === picked.info?.seats.find(x => x.id === 'u_m411_m2')?.slot && !(await has(p, '[data-testid="lobby-picker"]')),
          `D spotlight follows the pick (${picked.lit.join()}, spot ${picked.info?.spot}); a mate's pick opens no keeper list`)
        await p.screenshot({ path: `${OUT}/d3-spot-mate.png` })
        await p.evaluate(() => (document.querySelector('[data-testid="lobby-keeper"]') as HTMLElement).click())
        await p.waitForFunction(() => document.querySelectorAll('[data-selected="1"]').length === 1 && document.querySelector('[data-selected="1"]')?.getAttribute('data-keeper') === 'k_aa', { timeout: 20000, polling: 300 }).catch(() => null)
        const back = await stage()
        check(back.lit.join() === 'k_aa' && back.info?.spot === 0 && !(await has(p, '[data-testid="lobby-picker"]')), `D back to you (${back.lit.join()})`)
      }
    }
    check(worst.calls > 0 && worst.calls <= 400 && worst.tris <= 400_000, `D scene cost capped (worst ${worst.calls} calls <= 400, ${worst.tris} tris <= 400k)`)
    await p.evaluate(() => (window as unknown as { __landingLobby: { chord: (l: unknown) => void; trio: (t: unknown) => void } }).__landingLobby.chord([]))
    await wait(500)
    await p.click('[data-testid="lobby-keeper"]'); await p.waitForSelector('[data-testid="lobby-picker"]', { timeout: 20000 }).catch(() => null)
    const picks = await p.evaluate(() => [...document.querySelectorAll('[data-testid="lobby-pick"] [data-testid="lobby-keeper-label"]')].map(e => e.textContent))
    check(picks.join() === 'Tempest' && await has(p, '[data-testid="lobby-create"]'), `C keeper click lists the other keeper + Create new (${picks.join()})`)
    await p.screenshot({ path: `${OUT}/c3-picker.png` })
    await p.click('[data-testid="lobby-pick"]')
    await p.waitForFunction(() => document.querySelector('[data-testid="lobby-keeper"] [data-testid="lobby-keeper-label"]')?.textContent === 'Tempest', { timeout: 20000, polling: 300 }).catch(() => null)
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
    await p.waitForSelector('[data-testid="lobby-keeper"]', { timeout: 30000 }).catch(() => null)
    await p.click('[data-testid="lobby-keeper"]'); await p.waitForSelector('[data-testid="lobby-picker"]', { timeout: 20000 }).catch(() => null)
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
