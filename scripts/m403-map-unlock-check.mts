// ── THE FOLD MAP OPENS IN STORY ORDER (BETA M403 s1, Alex 12-03 tutorial spine › The map ties it together) ──
// One throwaway keeper in the Glade (desktop 1280x800, non-owner). The tutorial save is rewritten between map openings (M closes,
// M reopens: FoldMap reads the save on render):
//   spine newborn (mapOpen {}) -> no toggle (no [data-map-toggle], Tab does not flip), only the Glade listed;
//   Greg's welcome -> the toggle shows (and Tab flips); + brightstead -> + Brightstead; + folded -> + the garden;
//   + friends -> + friends; + lingston -> + Lingston; then a pre-existing save (legacyTut, no mapOpen) -> all + toggle.
//   npx tsx scripts/m403-map-unlock-check.mts [--url u] [--out dir]
import { mkdirSync } from 'node:fs'
import puppeteer, { type Page } from 'puppeteer-core'
import { freshTut, legacyTut, type Tut } from '../src/app/shimmer/open/ather/glade-tutorial'
import { openMapPlace } from '../src/app/shimmer/open/ather/map-unlock'
import { GLADE_TILE, GLADE_GATE } from '../src/app/shimmer/open/ather/glade-cluster'
import { makeSpot } from '../src/app/shimmer/open/ather/last-spot'
const flag = (n: string, d: string) => { const i = process.argv.indexOf(n); return i > 0 ? process.argv[i + 1] : d }
const url = flag('--url', 'https://ather.games'), out = flag('--out', '')
const sleep = (ms: number) => new Promise(r => setTimeout(r, ms))
let fails = 0
const ok = (c: unknown, m: string) => { console.log(`${c ? '✓' : '✗'} ${m}`); if (!c) fails++ }
const poll = async (f: () => Promise<unknown>, ms = 60000) => { const t = Date.now(); while (Date.now() - t < ms) { if (await f().catch(() => false)) return true; await sleep(400) } return false }
const sx = GLADE_GATE.x + 6, sz = GLADE_GATE.z - 6, yaw = 0
const errs: string[] = []
const br = await puppeteer.launch({ protocolTimeout: 300000, executablePath: process.env.CHROME ?? '/usr/bin/chromium-browser', args: ['--no-sandbox', '--disable-dev-shm-usage', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--mute-audio'] })
const MAP = '[data-panel="fold-map"]'
const born: Tut = { ...freshTut(), mapOpen: {} }
const welcomed: Tut = { ...born, greg: { ...born.greg, welcome: true } }
const bright = openMapPlace(welcomed, 'brightstead')
const garden: Tut = { ...bright, folded: true }
const friends = openMapPlace(garden, 'friends')
const ling = openMapPlace(friends, 'lingston')
const shot = async (p: Page, n: string) => { if (out) { mkdirSync(out, { recursive: true }); await p.screenshot({ path: `${out}/${n}-1280.png` as `${string}.png` }).catch(() => {}) } }
const setTut = (p: Page, t: Tut) => p.evaluate((s: string) => { localStorage.setItem('open.tutorial.v1', s); window.dispatchEvent(new Event('ather-tutorial')) }, JSON.stringify(t))
async function openMap(p: Page) {
  for (let i = 0; i < 4 && (await p.$(MAP)); i++) { await p.keyboard.press('Escape'); await sleep(600) }
  for (let i = 0; i < 6 && !(await p.$(MAP)); i++) { await p.keyboard.press('KeyM'); await sleep(1500) }
  return !!(await p.$(MAP))
}
const read = (p: Page) => p.evaluate((M: string) => ({
  toggle: !!document.querySelector(`${M} [data-map-toggle]`),
  places: [...document.querySelectorAll(`${M} [data-map-place]`)].map(e => e.getAttribute('data-map-place')).join(),
  title: (document.querySelector(M) as HTMLElement | null)?.innerText.includes('The fold map · Athernyx') ? 'athernyx' : 'ather',
  h: (document.querySelector(`${M} [data-map-toggle] button`) as HTMLElement | null)?.getBoundingClientRect().height ?? 0,
}), MAP)
async function leg(p: Page, tag: string, t: Tut, want: { toggle: boolean; places: string }) {
  await setTut(p, t); await sleep(500)
  ok(await openMap(p), `${tag}: M opens the fold map`)
  const r = await read(p)
  ok(r.toggle === want.toggle, `${tag}: toggle ${r.toggle ? 'shown' : 'hidden'} (want ${want.toggle ? 'shown' : 'hidden'})${r.toggle ? ` · ${r.h.toFixed(0)} px tall` : ''}`)
  if (r.toggle) ok(r.h >= 42, `${tag}: the toggle is the BIGGER button (${r.h.toFixed(0)} px >= 42; the old small one was 32)`)
  ok(r.places === want.places, `${tag}: places [${r.places}] (want [${want.places}])`)
  await p.keyboard.press('Tab'); await sleep(900)
  const flip = (await read(p)).title
  ok(want.toggle ? flip === 'athernyx' : flip === 'ather', `${tag}: Tab ${want.toggle ? 'flips' : 'does not flip'} the map (${flip})`)
  if (flip === 'athernyx') { await p.keyboard.press('Tab'); await sleep(600) }
  await shot(p, tag)
}
try {
  const p = await (await br.createBrowserContext()).newPage()
  await p.setViewport({ width: 1280, height: 800, deviceScaleFactor: 1 })
  p.on('pageerror', e => errs.push(String(e).slice(0, 180)))
  await p.evaluateOnNewDocument('window.__name = (f) => f')
  await p.evaluateOnNewDocument((t: string, s: string) => {
    try { if (sessionStorage.getItem('m403')) return; sessionStorage.setItem('m403', '1')
      localStorage.setItem('ather:shimmer:birthRune', 'star'); localStorage.setItem('open.tutorial.v1', t); localStorage.setItem('open.lastspot.v1', s) } catch { /* sandboxed */ }
  }, JSON.stringify(born), JSON.stringify(makeSpot(GLADE_TILE, sx, sz, yaw)))
  await p.goto(`${url}/shimmer/open/ather?hour=13`, { waitUntil: 'load', timeout: 240000 })
  await p.waitForFunction(() => !!(window as any).__ather?.zone, { timeout: 240000, polling: 1000 })
  ok(await poll(() => p.evaluate(() => (window as any).__ather.zone() === 'glade'), 60000), 'wakes in the Glade')
  await sleep(5000)
  await leg(p, 'a-newborn', born, { toggle: false, places: 'glade' })
  await leg(p, 'b-greg', welcomed, { toggle: true, places: 'glade' })
  await leg(p, 'c-brightstead', bright, { toggle: true, places: 'glade,brightstead' })
  await leg(p, 'd-garden', garden, { toggle: true, places: 'glade,brightstead,garden' })
  await leg(p, 'e-friends', friends, { toggle: true, places: 'glade,brightstead,garden,friends' })
  await leg(p, 'f-lingston', ling, { toggle: true, places: 'glade,brightstead,garden,friends,lingston' })
  await leg(p, 'g-old-save', legacyTut(), { toggle: true, places: 'glade,brightstead,garden,friends,lingston' })
  ok(errs.length === 0, `no page errors (${errs.slice(0, 2).join(' | ')})`)
} finally { await br.close() }
console.log(fails ? `FAIL ${fails} failed` : 'PASS 0 failed')
process.exit(fails ? 1 : 0)
