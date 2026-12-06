// ── BETA M263 prod check: 'Exit game' IN THE OPEN WORLD'S OPTIONS, DIRECTLY UNDER RESUME ─────────────────────────────────────
// Alex 11-28: an 'Exit game' row under Resume that takes the keeper to the landing page, saving the way leaving already saves
// and leaving the MP room cleanly. PROD ONLY (the game socket is behind the tunnel). PASS =
//   A. DESKTOP + MP: two signed-in test keepers (dummy_m233_a / dummy_m233_b) in one private party in the Wilds, each sees the other.
//      A writes a keeper change (a seen-marker, a synced keeper key) and opens Options: the row right after '▶ Resume' is
//      'Exit game'. A clicks it: A lands on '/', the change is in A's CLOUD save (the server's doc, pushed on the way out, not
//      by the 30 s timer: the rev did not move between the change and the click), and B's view drops A inside STALE_MS (a clean
//      'left', not a timeout).
//   B. PHONE 390x844 (anonymous keeper, Ather plot): Options holds 'Exit game' directly under Resume, inside the viewport;
//      a tap lands on '/'; the setting changed just before (FOV) is still there.
//   C. 0 page errors.
// Hooks READ only: __mp, __openCloud.   npx tsx scripts/m263-exit-check.mts [--url https://ather.games] [--out dir]
import puppeteer, { type Page } from 'puppeteer-core'
import { readFileSync } from 'fs'
import { dismissStartCard } from './lib/start-card.mts'
import { wipeKeeperSaves } from './lib/keeper-save.mts'
if (!process.env.ATHER_SESSION_SECRET) {
  const m = readFileSync('.env', 'utf8').match(/^ATHER_SESSION_SECRET=(.*)$/m)
  if (m) process.env.ATHER_SESSION_SECRET = m[1].trim()
}
const { upsertGoogleAccount, claimUsername, accountsDb } = await import('../src/lib/accounts/db')
const { mintSession } = await import('../src/lib/accounts/session')
const flag = (n: string, d: string) => { const i = process.argv.indexOf(n); return i > 0 ? process.argv[i + 1] : d }
const url = flag('--url', 'https://ather.games'), out = flag('--out', '/tmp')
const sleep = (ms: number) => new Promise(r => setTimeout(r, ms))
let fails = 0
const ok = (c: unknown, m: string) => { console.log(`${c ? '✓' : '✗'} ${m}`); if (!c) fails++ }
const errs: string[] = []
const CODE = 'mx' + Math.random().toString(36).slice(2, 8), MARK = 'm263-' + Date.now().toString(36)
const [KA, KB] = ['dummy_m233_a', 'dummy_m233_b'].map(n => {
  const a = upsertGoogleAccount(`dummy-m233-${n}`, null, null)
  if (!a.username) { const c = claimUsername(a.user_id, n); if (!c.ok) throw new Error(`claim ${n}: ${JSON.stringify(c)}`) }
  return { id: a.user_id, name: n }
})
wipeKeeperSaves(accountsDb(), KA.id, KB.id)
const launch = () => puppeteer.launch({ protocolTimeout: 300000, executablePath: process.env.CHROME ?? '/usr/bin/chromium-browser', args: ['--no-sandbox', '--disable-dev-shm-usage', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] })
const brs = [await launch(), await launch()]
const poll = async (fn: () => Promise<boolean>, ms = 90000) => { const t = Date.now(); while (Date.now() - t < ms) { if (await fn().catch(() => false)) return true; await sleep(300) } return false }
const mp = (p: Page, f: string) => p.evaluate((k: string) => (window as any).__mp?.[k]?.(), f)
const peerOf = async (p: Page, name: string) => (((await mp(p, 'peers')) ?? []) as { name: string }[]).find(q => q.name === name) ?? null
const isOpen = (p: Page) => p.evaluate(() => !!document.querySelector('[data-panel="options"]'))
async function openOptions(p: Page) {
  await p.evaluate(() => document.exitPointerLock?.()); await sleep(600)
  for (const key of ['KeyO', 'Escape', 'KeyO'] as const) { if (await isOpen(p)) break; await p.keyboard.press(key); await poll(() => isOpen(p), 6000) }
  return isOpen(p)
}
/** the Game tab's rows in order, and where Exit game sits */
const rows = (p: Page) => p.evaluate(() => {
  const panel = document.querySelector('[data-panel="options"]'); if (!panel) return null
  const all = [...panel.querySelectorAll('a, button')] as HTMLElement[]
  const resume = all.find(e => /Resume/.test(e.textContent ?? '')), exit = all.find(e => /^Exit game/.test(e.textContent?.trim() ?? ''))
  const r = resume?.getBoundingClientRect(), x = exit?.getBoundingClientRect()
  return { resume: !!resume, exit: !!exit, next: resume?.nextElementSibling === exit, below: !!(r && x && x.top >= r.bottom - 1),
    inView: !!(x && x.top >= 0 && x.bottom <= innerHeight && x.left >= 0 && x.right <= innerWidth), href: exit?.getAttribute('href') ?? null,
    at: x ? { x: x.left + x.width / 2, y: x.top + x.height / 2 } : null }
})
async function open(k: { id: string; name: string }, br: (typeof brs)[number]): Promise<Page> {
  const p = await (await br.createBrowserContext()).newPage(); await p.setViewport({ width: 640, height: 400 })
  p.on('pageerror', e => errs.push(`${k.name}: ${String(e).slice(0, 180)}`))
  await p.setCookie({ name: 'ather_session', value: mintSession(k.id, k.name), domain: new URL(url).hostname, path: '/', httpOnly: true })
  await p.evaluateOnNewDocument('window.__name = (f) => f')
  const TUT = { v: 1, live: true, greg: { welcome: true, moglins: true, spirits: true, wilds: true }, heard: [], gifts: ['pruner', 'spike'], b2: 'none', baitDay: null, m70: 'none', m70node: null, m70side: 'none', folded: true }
  await p.evaluateOnNewDocument((s: any) => {
    if (location.pathname === '/') return
    localStorage.setItem('ather:shimmer:birthRune', 'star'); localStorage.setItem('ather:mp:party', s.code)
    for (const pre of ['', `u:${s.id}:`]) {
      localStorage.setItem(`${pre}ather:mp:party`, s.code); localStorage.setItem(`${pre}ather:shimmer:birthRune`, 'star')
      localStorage.setItem(`${pre}open.tutorial.v1`, JSON.stringify(s.TUT))
      localStorage.setItem(`${pre}open.rinquest.v1`, JSON.stringify({ v: 1, state: 'done', step: 0 }))
    }
  }, { code: CODE, id: k.id, TUT } as any)
  return p
}
async function toWilds(p: Page, tag: string) {
  await p.goto(`${url}/shimmer/open/ather?spine=0&hour=13&waymark=greg`, { waitUntil: 'load', timeout: 240000 })
  await dismissStartCard(p).catch(() => {})
  ok(await poll(async () => (await mp(p, 'status')) === 'live' && (await mp(p, 'zone')) === 'open:wilds', 240000), `A0. ${tag}: live in the Wilds`)
  await sleep(2000)
  await p.evaluate(() => { const b = [...document.querySelectorAll('[data-panel="roster-prompt"] button')].find(e => e.textContent?.trim() === 'Not now') as HTMLElement | undefined; b?.click() })
  await sleep(500)
}
try {
  // ── A · desktop + MP ──
  const a = await open(KA, brs[0]); await toWilds(a, 'A')
  const b = await open(KB, brs[1]); await toWilds(b, 'B')
  ok(await poll(async () => !!(await peerOf(b, KA.name)), 60000), 'A1. B sees A')
  ok(await poll(async () => (await a.evaluate(() => (window as any).__openCloud?.state?.()?.mode)) === 'live', 60000), `A1. A's cloud save is live (${await a.evaluate(() => (window as any).__openCloud?.state?.()?.mode)})`)
  ok(await openOptions(a), 'A2. A opens Options')
  const ra = await rows(a)
  ok(ra?.resume && ra.exit && ra.next && ra.below, `A2. the row right under Resume is 'Exit game' ${JSON.stringify(ra)}`)
  await a.screenshot({ path: `${out}/m263-desktop-options.png` })
  // the keeper change goes in with Options already open, right before the click: opening Options + the 1280 swiftshader screenshot
  // took long enough that the 30 s timer (cloud-sync PUSH_EVERY_MS) pushed it first on 2/2 sweep runs (11-30), a check race, not the game
  const rev0 = await a.evaluate((id: string, m: string) => { localStorage.setItem(`u:${id}:ather:shimmer:seen:m263`, m); return (window as any).__openCloud.state().rec?.rev }, KA.id, MARK)
  const rev1 = await a.evaluate(() => (window as any).__openCloud.state().rec?.rev)
  if (ra?.at) {
    const t0 = Date.now()
    await Promise.all([a.waitForNavigation({ waitUntil: 'load', timeout: 60000 }).catch(() => null), a.mouse.click(ra.at.x, ra.at.y)])
    ok(new URL(a.url()).pathname === '/', `A3. A lands on the landing page (${a.url()})`)
    const gone = await poll(async () => !(await peerOf(b, KA.name)), 7500)
    ok(gone, `A4. B sees A leave in ${((Date.now() - t0) / 1000).toFixed(1)} s (< 8 s STALE_MS: a clean leave)`)
    ok(rev0 === rev1, `A5. no timed push between the change and the click (rev ${rev0} -> ${rev1})`)
    let doc: any = null
    await poll(async () => {
      doc = await a.evaluate(() => fetch('/api/saves/open', { cache: 'no-store' }).then(r => r.json()))
      return JSON.stringify(doc?.doc ?? {}).includes(MARK)
    }, 15000)
    const keys = (doc?.doc?.keepers ?? []).find((k: any) => k.id === doc?.doc?.active)?.keys ?? {}
    ok(keys['ather:shimmer:seen:m263'] === MARK, `A5. the change made just before Exit is in A's cloud save (server rev ${doc?.rev}, was ${rev0}; ${keys['ather:shimmer:seen:m263']})`)
    await a.screenshot({ path: `${out}/m263-desktop-landed.png` })
  }
  await a.browserContext().close(); await b.browserContext().close()
  // ── B · phone 390 ──
  const ctx = await brs[0].createBrowserContext(), p = await ctx.newPage()
  await p.setViewport({ width: 1280, height: 800 })
  p.on('pageerror', e => errs.push(`phone: ${String(e).slice(0, 180)}`))
  await p.evaluateOnNewDocument(() => { try { if (location.pathname !== '/' && !localStorage.getItem('ather:shimmer:birthRune')) localStorage.setItem('ather:shimmer:birthRune', 'star') } catch {} })
  await p.goto(`${url}/shimmer/open/ather?spine=0&hour=13`, { waitUntil: 'load', timeout: 240000 })
  await p.waitForFunction('!!window.__ather?.state', { timeout: 240000 })
  await dismissStartCard(p).catch(() => {}); await sleep(2000)
  ok(await openOptions(p), 'B1. phone opens Options')
  // a change just before exit: the FOV setting, through the Video tab's slider
  await p.evaluate(() => { const t = [...document.querySelectorAll('[data-panel="options"] button')].find(b => b.textContent === 'Video') as HTMLButtonElement; t?.click() })
  await poll(() => p.evaluate(() => !!document.querySelector('[data-panel="options"] input[type=range]')), 6000)
  await p.evaluate(() => { const i = document.querySelector('[data-panel="options"] input[type=range]') as HTMLInputElement; if (!i) return; const set = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!; set.call(i, '87'); i.dispatchEvent(new Event('input', { bubbles: true })); i.dispatchEvent(new Event('change', { bubbles: true })) })
  await sleep(400)
  await p.evaluate(() => { const t = [...document.querySelectorAll('[data-panel="options"] button')].find(b => b.textContent === 'Game') as HTMLButtonElement; t?.click() })
  await sleep(500)
  const rp = await rows(p)
  ok(rp?.resume && rp.exit && rp.next && rp.below && rp.inView, `B2. phone: 'Exit game' directly under Resume, on screen ${JSON.stringify(rp)}`)
  await p.screenshot({ path: `${out}/m263-phone-options.png` })
  if (rp?.at) {
    await Promise.all([p.waitForNavigation({ waitUntil: 'load', timeout: 60000 }).catch(() => null), p.mouse.click(rp.at.x, rp.at.y)])
    ok(new URL(p.url()).pathname === '/', `B3. phone lands on the landing page (${p.url()})`)
    const fov = await p.evaluate(() => JSON.parse(localStorage.getItem('open.settings.v1') ?? '{}').fov)
    ok(fov === 87, `B4. the setting changed just before Exit is kept (fov ${fov})`)
    await p.screenshot({ path: `${out}/m263-phone-landed.png` })
    // and back in: the game boots with it
    await p.goto(`${url}/shimmer/open/ather?spine=0&hour=13`, { waitUntil: 'load', timeout: 240000 })
    await p.waitForFunction('!!window.__ather?.state', { timeout: 240000 })
    ok(await p.evaluate(() => JSON.parse(localStorage.getItem('open.settings.v1') ?? '{}').fov) === 87, 'B5. back in the game, the change is there')
  }
  await ctx.close()
  ok(errs.length === 0, `C. page errors: ${errs.length} ${errs.join(' | ')}`)
} finally { for (const br of brs) await br.close(); wipeKeeperSaves(accountsDb(), KA.id, KB.id) }
console.log(fails ? `FAIL (${fails})` : 'ALL PASS'); process.exit(fails ? 1 : 0)
