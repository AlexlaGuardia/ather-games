// BETA M446 s6 (play-M145): the Escape that closes a talk closes ONLY the talk; Options opens on an Escape only when nothing is open,
// and while Options is up a talk under it takes no clicks (Esc closes the menu, then the talk works).
// Glade only (never the Wilds), a veteran save. Greg via __ather.open('greg'); a friend (otto) by walking up + E.
// npx tsx scripts/m446-esc-talk-check.mts [--url http://localhost:3203]
import puppeteer, { type Page } from 'puppeteer-core'
import { veilDown, gladeAtVeil } from './lib/veil.mts'
import { gladeKeepers } from '../src/app/shimmer/open/ather/glade-cluster'
import { setGladePeople } from '../src/app/shimmer/open/ather/glade-people'
import { parseGladeLayer } from '../src/app/shimmer/open/ather/glade-layer'
import { installGameClock, waitFor, waitGameSeconds } from './lib/game-time.mts'
const flag = (n: string, d: string) => { const i = process.argv.indexOf(n); return i > 0 ? process.argv[i + 1] : d }
const url = flag('--url', 'https://ather.games').replace(/\/$/, '')
const sleep = (ms: number) => new Promise(r => setTimeout(r, ms))
let fails = 0
const ok = (c: unknown, m: string) => { console.log(`${c ? '✓' : '✗'} ${m}`); if (!c) fails++ }
const errs: string[] = []
const br = await puppeteer.launch({ protocolTimeout: 300000, executablePath: process.env.CHROME ?? '/usr/bin/chromium-browser', args: ['--no-sandbox', '--disable-dev-shm-usage', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--mute-audio'] })
try {
  { const layer = parseGladeLayer(await (await fetch(`${url}/shimmer/open/glade-edits`, { cache: 'no-store' })).json()); setGladePeople(layer.props) }
  const all = { welcome: true, moglins: true, spirits: true, wilds: true }
  const old = { v: 1, live: false, greg: all, heard: ['otto', 'tess', 'bonn', 'fennel'], gifts: ['grimoire', 'spike', 'pruner', 'seeds', 'bait', 'rinquest'], b2: 'accepted', baitDay: null, m70: 'thanked', m70node: null, m70side: 'none', folded: true, fs: 'done' }
  const p: Page = await (await br.createBrowserContext()).newPage()
  await p.setViewport({ width: 1280, height: 800 })
  p.on('pageerror', e => errs.push(String(e).slice(0, 200)))
  await p.evaluateOnNewDocument('window.__name = (f) => f')
  await p.evaluateOnNewDocument((s: string) => { if (sessionStorage.getItem('seeded')) return; sessionStorage.setItem('seeded', '1'); localStorage.setItem('ather:shimmer:birthRune', 'star'); localStorage.setItem('open.tutorial.v1', s) }, JSON.stringify(old))
  const A = (fn: string, ...args: unknown[]) => p.evaluate((f: string, a: unknown[]) => (window as any).__ather?.[f]?.(...a), fn, args)
  await p.goto(`${url}/shimmer/open/ather?hour=13&spine=0`, { waitUntil: 'load', timeout: 240000 })
  await p.waitForFunction(() => !!(window as any).__ather?.state, { timeout: 240000 })
  const clk = await installGameClock(p)
  if ((await A('zone')) !== 'glade') { await A('travel', { kind: 'glade' }); await waitFor(clk, async () => (await A('zone')) === 'glade', { gameS: 120 }) }
  await veilDown(p, 30000); await waitGameSeconds(clk, 2)
  const optsOn = () => p.evaluate(() => !!document.querySelector('[data-panel="options"]'))
  const talkOn = () => p.evaluate(() => document.querySelectorAll('[data-talk-option]').length > 0)

  // an Escape that should open nothing: wait ~2 game s (the menu opens on a 120 ms timer and mounts late on a slow box)
  const escThenSettle = async () => { await p.keyboard.press('Escape'); await waitGameSeconds(clk, 2); await sleep(400) }
  ok(!(await optsOn()), 'start: no Options menu')

  // ── A: Greg's talk, Escape ──
  await A('open', 'greg'); ok((await waitFor(clk, talkOn, { gameS: 15 })).ok, 'Greg: his talk is up')
  await escThenSettle()
  ok(!(await talkOn()), 'Greg: Escape closed the talk')
  ok(!(await optsOn()), 'Greg: that same Escape did NOT open Options')

  // ── B: a friend's talk (otto), E then Escape ──
  const f = gladeKeepers().find(x => x.id === 'otto')
  if (!f) ok(false, 'otto stands in the Glade')
  else {
    let up = false
    for (let k = 0; k < 3 && !up; k++) {
      const x = f.x + Math.sin(f.yaw) * 1.8, z = f.z + Math.cos(f.yaw) * 1.8, yaw = Math.atan2(-(f.x - x), -(f.z - z))
      await gladeAtVeil(p, A, x, z, yaw, 1500); await A('look', yaw, -0.15); await waitGameSeconds(clk, 1)
      await p.keyboard.press('KeyE'); up = (await waitFor(clk, talkOn, { gameS: 6 })).ok
    }
    ok(up, 'otto: E opened his talk')
    if (up) {
      await escThenSettle()
      ok(!(await talkOn()), 'otto: Escape closed the talk')
      ok(!(await optsOn()), 'otto: that same Escape did NOT open Options')
    }
  }

  // ── C: nothing open: Escape opens Options; Escape closes it ──
  await escThenSettle()
  ok((await waitFor(clk, optsOn, { gameS: 6 })).ok, 'nothing open: Escape opens Options')
  // ── D: Options up, then a talk is asked for: its answers do not act under the menu ──
  await A('open', 'greg'); await waitGameSeconds(clk, 2)
  const under = await p.evaluate(() => { const b = document.querySelector<HTMLElement>('[data-talk-option]'); if (!b) return { btn: false, hit: false }; const r = b.getBoundingClientRect(); const at = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2); return { btn: true, hit: !!at && (at === b || b.contains(at)) } })
  ok(under.btn && !under.hit, `menu up: the talk's answers sit under it, a pointer cannot reach them (${JSON.stringify(under)})`)
  const line = () => p.evaluate(() => (document.querySelector('[data-talk-bubble]')?.textContent ?? '') + '|' + [...document.querySelectorAll('[data-talk-option]')].map(e => e.textContent).join('/'))
  const l0 = await line()
  await p.keyboard.press('KeyE'); await waitGameSeconds(clk, 2); await sleep(300)
  ok((await line()) === l0 && await optsOn(), `menu up: E does not answer the talk under it (${l0.slice(0, 60)})`)
  await p.keyboard.press('Escape'); ok((await waitFor(clk, async () => !(await optsOn()), { gameS: 6 })).ok, 'Escape closes Options')
  await waitGameSeconds(clk, 2); await sleep(300)
  ok(!(await optsOn()), 'and it stays closed')
  ok(await talkOn(), 'that Escape closed the menu ONLY: Greg\'s talk is still up')
  if (await talkOn()) {
    await p.keyboard.press('KeyE'); const moved = (await waitFor(clk, async () => (await line()) !== l0, { gameS: 6 })).ok
    ok(moved, 'menu gone: E answers the talk again')
    await p.keyboard.press('Escape'); await waitGameSeconds(clk, 2); await sleep(300)
    ok(!(await optsOn()), 'and the Escape that ends it opens no menu')
  }
  ok(errs.length === 0, `page errors: ${errs.length} ${errs.slice(0, 3).join(' | ')}`)
} finally { await br.close() }
console.log(fails ? `m446-esc-talk-check: ${fails} FAIL` : 'm446-esc-talk-check: PASS'); process.exit(fails ? 1 : 0)
