// ── M493 s13c follow-up (M565 s2 PART 1): does a real player in the Crucible hold a visible gun? ──
// The s13c looks (docs/looks/m493-s13c-2026-12-12/) show both mitts open + empty under 'Repeater 12/12'. That check never drew a gun.
// This one asks the GAME, by a real R key press (stance.ts: R tap draws the loadout primary), the same keeper in both places:
//   w0 open world (no crucible): before R stowed (FP gun hidden), after R: stance weapon + __fpGun.shown() + a model in hand
//   c0 the Crucible (?crucible=1&squads=4&pad=0): the same two readings, and the arena HUD's R still draws (s13c hid the hotbar)
//   c1 R HOLD stows again in the Crucible     e0 no page errors
// ★ s14 (Alex 12-12 AUTO-DRAW = YES; c0's MEANING CHANGED): in the Crucible the keeper ARRIVES WITH THE PRIMARY DRAWN (c0), R tap keeps
//   a gun in hand (c1), R hold stows (c2), and a second R tap draws again (c3). The open world (w) is unchanged: arrives stowed.
// PROD, OWNER (OWNER_KEY: env / .env; edesk owner.env). Saves stubbed. Shots -> --out (OPEN them).
//   npx tsx scripts/m493-crucible-gun-check.mts [--url https://ather.games] [--out docs/looks/m565-s2-2026-12-12]
import puppeteer, { type Page, type BrowserContext } from 'puppeteer-core'
import { mkdirSync, existsSync, readFileSync } from 'node:fs'
import { installGameClock, waitFor, waitGameSeconds } from './lib/game-time.mts'
import { dismissStartCard } from './lib/start-card.mts'
const flag = (n: string, d: string) => { const i = process.argv.indexOf(n); return i > 0 ? process.argv[i + 1] : d }
const url = flag('--url', 'https://ather.games'), out = flag('--out', `docs/looks/m565-s2-${new Date().toISOString().slice(0, 10)}`)
const KEY = process.env.OWNER_KEY || (existsSync('.env') ? /OWNER_KEY=(.+)/.exec(readFileSync('.env', 'utf8'))?.[1]?.trim() : undefined)
if (!KEY) { console.log('no OWNER_KEY (env or .env)'); process.exit(2) }
mkdirSync(out, { recursive: true })
const sleep = (ms: number) => new Promise(r => setTimeout(r, ms))
let fails = 0
const ok = (c: unknown, m: string) => { console.log(`${c ? '✓' : '✗'} ${m}`); if (!c) fails++ }
const errs: string[] = []
const br = await puppeteer.launch({ protocolTimeout: 900000, executablePath: process.env.CHROME ?? '/usr/bin/chromium-browser', args: ['--no-sandbox', '--disable-dev-shm-usage', '--mute-audio', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--disable-background-timer-throttling', '--disable-backgrounding-occluded-windows', '--disable-renderer-backgrounding'] })
const base = { 'open.tutorial.v1': { v: 1, live: false, greg: { welcome: true, moglins: true, spirits: true, wilds: true }, heard: ['otto', 'tess', 'bonn', 'fennel'], gifts: ['grimoire', 'spike', 'pruner', 'seeds', 'bait', 'rinquest'], owned: true } }
async function ctx(): Promise<BrowserContext> {
  const c = await br.createBrowserContext()
  const op = await c.newPage(); await op.goto(`${url}/owner?key=${encodeURIComponent(KEY!)}`, { waitUntil: 'domcontentloaded', timeout: 120000 }); await op.close()
  return c
}
async function open(c: BrowserContext, tag: string): Promise<Page> {
  const p = await c.newPage()
  await p.setViewport({ width: 1280, height: 800, deviceScaleFactor: 1 })
  p.on('pageerror', e => errs.push(`${tag}: ${String(e).slice(0, 180)}`))
  await p.evaluateOnNewDocument('window.__name = (f) => f')
  await p.evaluateOnNewDocument((s: string) => {
    if (location.protocol !== 'https:') return
    { const f = window.fetch.bind(window); window.fetch = (u, i) => ((i?.method ?? 'GET').toUpperCase() !== 'GET' && /save|garden|owner/.test(String(u))) ? Promise.resolve(new Response('{}', { status: 200 })) : f(u, i) }
    if (sessionStorage.getItem('m565g')) return; sessionStorage.setItem('m565g', '1')
    localStorage.setItem('ather:shimmer:birthRune', 'star')
    for (const [k, v] of Object.entries(JSON.parse(s))) localStorage.setItem(k, typeof v === 'string' ? v : JSON.stringify(v))
  }, JSON.stringify(base))
  const cdp = await p.createCDPSession(); await cdp.send('Emulation.setFocusEmulationEnabled', { enabled: true }).catch(() => {}); await cdp.send('Page.setWebLifecycleState', { state: 'active' }).catch(() => {})
  return p
}
type Read = { stance: string; shown: boolean | null; model: { draws: number } | null; held: string | null; pill: string | null; crucible: boolean }
const read = (p: Page) => p.evaluate(() => {
  const w = window as any, st = w.__ather?.stance?.() ?? null, h = w.__held?.() ?? null
  const pill = /Repeater\s*\d+ \/ \d+|\w+\s*\d+ \/ \d+/.exec(document.body.innerText)?.[0] ?? null
  return { stance: st ? st.kind : 'none', shown: w.__fpGun?.shown?.() ?? null, model: w.__fpGun?.model?.() ?? null, held: h?.id ?? null, pill, crucible: !!w.__crucible }
}) as Promise<Read>
const fmt = (r: Read) => `stance ${r.stance}, held ${r.held}, fp gun shown ${r.shown}, model draws ${r.model?.draws ?? '-'}, pill "${r.pill}"`
// a real key: down then up inside HOLD_MS (350 ms) = a TAP; held past it = a stow
const tapR = async (p: Page) => { await p.keyboard.down('KeyR'); await sleep(80); await p.keyboard.up('KeyR') }
const holdR = async (p: Page) => { await p.keyboard.down('KeyR'); await sleep(900); await p.keyboard.up('KeyR') }

async function leg(tag: string, q: string, shotBase: string, crucible: boolean) {
  const p = await open(OW, tag), clk = await installGameClock(p)
  await p.goto(`${url}/shimmer/open/ather?spine=0&hour=13${q}`, { waitUntil: 'load', timeout: 240000 })
  await p.waitForFunction(() => !!(window as any).__ather?.zone && !!(window as any).__ather?.stance, { timeout: 240000, polling: 1000 })
  if (crucible) { const up = await waitFor(clk, () => p.evaluate(() => !!(window as any).__crucibleSquads?.throne?.()), { gameS: 60, minRealS: 60, capRealS: 400 }); ok(up.ok, `${tag}. the Crucible + squads up (${up.gameS.toFixed(0)} game s)`) }
  await waitGameSeconds(clk, 4); await dismissStartCard(p); await p.click('canvas').catch(() => {}); await waitGameSeconds(clk, 1)
  const r0 = await read(p)
  if (crucible) ok(r0.crucible && r0.stance === 'weapon' && r0.shown === true && !!r0.held, `${tag}0. AUTO-DRAW: arrives in the Crucible with the primary drawn, the FP gun in hand: ${fmt(r0)}`)
  else ok(!r0.crucible && r0.stance === 'stowed' && r0.shown === false, `${tag}0. arrives stowed, no gun in the FP view: ${fmt(r0)}`)
  await p.screenshot({ path: `${out}/${shotBase}-stowed.jpg`, type: 'jpeg', quality: 82 })
  await tapR(p); await waitGameSeconds(clk, 2); await sleep(1500)
  const r1 = await read(p)
  ok(r1.stance === 'weapon' && r1.shown === true && !!r1.model && r1.model.draws > 0 && !!r1.held, `${tag}1. R (real key tap) draws the primary, the FP gun is in hand: ${fmt(r1)}`)
  await p.screenshot({ path: `${out}/${shotBase}-gun-drawn.jpg`, type: 'jpeg', quality: 82 })
  await holdR(p); await waitGameSeconds(clk, 1)
  const r2 = await read(p)
  ok(r2.stance === 'stowed' && r2.shown === false, `${tag}2. R hold stows it again: ${fmt(r2)}`)
  if (crucible) { await tapR(p); await waitGameSeconds(clk, 2); await sleep(1200); const r3 = await read(p)
    ok(r3.stance === 'weapon' && r3.shown === true, `${tag}3. R tap draws again after the stow: ${fmt(r3)}`) }
  await p.close()
  return { r0, r1 }
}
const OW = await ctx()
const w = await leg('w', '', 'p1-world', false)
const c = await leg('c', '&crucible=1&squads=4&pad=0', 'p1-crucible', true)
ok(w.r1.held === c.r1.held, `x. the same gun drawn in both places: world ${w.r1.held}, Crucible ${c.r1.held}`)
ok(errs.length === 0, `e0. no page errors${errs.length ? ': ' + errs.slice(0, 4).join(' | ') : ''}`)
await br.close()
console.log(fails ? `FAIL (${fails})` : 'PASS')
process.exit(fails ? 1 : 0)
