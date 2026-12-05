// Controller vs 'Click to resume' (Alex 12-05, spine walk: "when I'm using the controller a 'click to resume' tooltip is hovering
// center screen, forcing the player to use mouse and keyboard"). A pad never needs pointer lock (shared/pad-bridge.tsx lets it go),
// so while a pad holds the game the click card must not show. A fake DualSense (navigator.getGamepads stubbed, hidden until its
// first press, as Chrome does it), desktop 1280x800, no owner key, never the Wilds:
//   per page (continent ?at=rune-hold on foot; ather ?hour=13, not the Wilds):
//   M. mouse only (no pad pressed): the mouse moves -> the click card shows, as before
//   P. a pad press -> the pad holds the game, NO click card; the left stick walks the keeper
//   B. the mouse moves again -> the click card is back (mouse behaviour unchanged)
// Before the fix the continent's P leg FAILS (its 'Click to resume' had no pad gate; ather's had M186's).
//   npx tsx scripts/pad-resume-check.mts [--url https://ather.games]
import puppeteer, { type Page } from 'puppeteer-core'
const flag = (n: string, d: string) => { const i = process.argv.indexOf(n); return i > 0 ? process.argv[i + 1] : d }
const url = flag('--url', 'https://ather.games').replace(/\/$/, '')
const sleep = (ms: number) => new Promise(r => setTimeout(r, ms))
let fails = 0
const ok = (c: boolean, m: string) => { console.log(`${c ? 'PASS' : 'FAIL'} ${m}`); if (!c) fails++ }
const ARGS = ['--no-sandbox', '--disable-dev-shm-usage', '--mute-audio', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader']
const TUT = { v: 1, live: true, greg: { welcome: true, moglins: true, spirits: true, wilds: true }, heard: [], gifts: ['pruner', 'spike'], b2: 'none', baitDay: null, m70: 'none', m70node: null, m70side: 'none', folded: true }
const CARD = /click to (play|resume)/i

async function leg(name: 'continent' | 'ather') {
  const br = await puppeteer.launch({ protocolTimeout: 300000, executablePath: process.env.CHROME ?? '/usr/bin/chromium-browser', args: ARGS })
  try {
    const p: Page = await (await br.createBrowserContext()).newPage()
    await p.setViewport({ width: 1280, height: 800 })
    const errs: string[] = []; p.on('pageerror', e => errs.push(String(e).slice(0, 200)))
    await p.evaluateOnNewDocument('window.__name = (f) => f')
    await p.evaluateOnNewDocument((s: any) => {
      if (!sessionStorage.getItem('padresume-seeded')) {
        sessionStorage.setItem('padresume-seeded', '1')
        localStorage.setItem('ather:shimmer:birthRune', 'star')
        localStorage.setItem('open.tutorial.v1', JSON.stringify(s.TUT))
        localStorage.setItem('open.rinquest.v1', JSON.stringify({ v: 1, state: 'done', step: 0 }))
      }
      const f = window.fetch.bind(window)   // never write a save
      window.fetch = (u, i) => ((i?.method ?? 'GET').toUpperCase() !== 'GET') ? Promise.resolve(new Response('{}', { status: 200 })) : f(u, i)
      navigator.sendBeacon = () => true
      const W = window as any
      const buttons = Array.from({ length: 17 }, () => ({ pressed: false, touched: false, value: 0 }))
      const gp = { id: 'DualSense Wireless Controller (STANDARD GAMEPAD Vendor: 054c Product: 0ce6)', index: 0, connected: true, mapping: 'standard', timestamp: 0, axes: [0, 0, 0, 0], buttons }
      let seen = false
      W.__fake = { set: (i: number, on: boolean) => { buttons[i] = { pressed: on, touched: on, value: on ? 1 : 0 }; if (on) seen = true; gp.timestamp++ }, axes: (a: number[]) => { gp.axes = a; gp.timestamp++ } }
      Object.defineProperty(Navigator.prototype, 'getGamepads', { configurable: true, value: () => [seen ? gp : null, null, null, null] })
    }, { TUT } as any)
    // reads and fake-pad writes WITHOUT a user gesture (page.evaluate carries one), as m186s2-check
    const cdp = await p.createCDPSession()
    const ev = async (fn: any, ...args: any[]): Promise<any> => {
      const r: any = await cdp.send('Runtime.evaluate', { expression: `(${fn.toString()})(...${JSON.stringify(args)})`, returnByValue: true, awaitPromise: true, userGesture: false })
      if (r.exceptionDetails) throw new Error(String(r.exceptionDetails.exception?.description ?? r.exceptionDetails.text).slice(0, 200))
      return r.result.value
    }
    const poll = async (fn: () => Promise<boolean>, ms = 20000) => { const t = Date.now(); while (Date.now() - t < ms) { if (await fn().catch(() => false)) return true; await sleep(250) } return false }
    const card = () => ev((src: string) => new RegExp(src, 'i').test(document.body.innerText), CARD.source) as Promise<boolean>
    const pos = name === 'continent'
      ? () => ev(() => { const f = (window as any).__drive?.foot?.(); return f && f.mode === 'foot' ? { x: f.px, z: f.pz } : null })
      : () => ev(() => { const s = (window as any).__ather?.state?.(); return s ? { x: s.px, z: s.pz } : null })
    const wiggle = async () => { await p.mouse.move(300, 300); await p.mouse.move(380, 340, { steps: 5 }); await sleep(600) }

    await p.goto(name === 'continent' ? `${url}/shimmer/open/continent?at=rune-hold` : `${url}/shimmer/open/ather?hour=13`, { waitUntil: 'load', timeout: 240000 })
    if (name === 'ather') {
      ok(await poll(() => ev(() => !!(window as any).__ather?.zone?.() && !!(window as any).__pad), 180000), `ather: loaded, the pad bridge mounted`)
      const z = await ev(() => (window as any).__ather?.zone?.())
      if (z === 'wilds') { ok(false, 'ather: landed in the Wilds (never rendered on the box): stopping this leg'); return }
      console.log(`  zone ${z}`)
    } else {
      ok(await poll(async () => !!(await pos()) && await ev(() => !!(window as any).__pad), 180000), `continent: on foot at Rune Hold, the pad bridge mounted`)
    }
    await sleep(4000)
    // M: mouse only
    await wiggle()
    ok(await poll(card, 8000), `${name}: M. mouse only, no pointer lock -> the click card shows`)
    // P: the pad takes the game
    await ev(() => (window as any).__fake.set(0, true)); await sleep(150); await ev(() => (window as any).__fake.set(0, false)); await sleep(800)
    ok(await poll(() => ev(() => (window as any).__pad.kind() === 'playstation'), 5000), `${name}: P. a pad press -> the pad is in use (${await ev(() => (window as any).__pad.kind())})`)
    ok(!(await card()), `${name}: P. with the pad in use: NO click card (${(await ev(() => document.body.innerText.replace(/\s+/g, ' ').match(/.{0,30}click to.{0,20}/i)?.[0] ?? 'none'))})`)
    const a = await pos()
    await ev(() => (window as any).__fake.axes([0, -1, 0, 0])); await sleep(3000); await ev(() => (window as any).__fake.axes([0, 0, 0, 0])); await sleep(500)
    const b = await pos(), moved = a && b ? Math.hypot(b.x - a.x, b.z - a.z) : 0
    // swiftshader runs a few fps, so the stick is judged against the SAME page's keyboard walk (W, same time), read after leg B
    const padMoved = moved
    ok(!(await card()), `${name}: P. still no click card after walking`)
    // B: the mouse takes it back
    await wiggle()
    ok(await poll(() => ev(() => (window as any).__pad.kind() === null), 5000), `${name}: B. the mouse moved -> the pad lets go`)
    ok(await poll(card, 8000), `${name}: B. the click card is back for the mouse`)
    const k0 = await pos(); await p.keyboard.down('KeyW'); await sleep(3000); await p.keyboard.up('KeyW'); await sleep(500)
    const k1 = await pos(), keyMoved = k0 && k1 ? Math.hypot(k1.x - k0.x, k1.z - k0.z) : 0
    ok(keyMoved > 0.05 && padMoved > 0.05 && padMoved >= 0.4 * keyMoved, `${name}: P. the left stick walks the keeper like W does (stick ${padMoved.toFixed(2)} m, W ${keyMoved.toFixed(2)} m, same 3 s)`)
    ok(errs.length === 0, `${name}: 0 page errors ${errs.slice(0, 2).join(' | ')}`)
  } finally { await br.close() }
}

await leg('continent')
await leg('ather')
console.log(fails ? `${fails} FAIL` : 'ALL PASS')
process.exit(fails ? 1 : 0)
