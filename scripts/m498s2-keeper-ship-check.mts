// ── BETA M498 s2: FRANKY IS THE KEEPER'S SHIP ONCE THEY FIX IT (Alex 12-07) ───────────────────────────────────────────────
// Alex: "kael gifts it to the player at the end so we can count it as the keepers ship once they fix it". The ship menu
// (s1: Expedition | Starforge | Season Crucible over the destination map) opens at Franky for ANY keeper whose repair is done
// (ship-repair.ts › charged, the cells' first charge), not only the owner's ?ship=gate.
//   R · a fresh PUBLIC keeper (not the owner, no ?ship flag) whose save holds a repaired ship (open.repair.v1, the game's own
//       per-keeper save key, seeded before load): E beside Franky opens the ship panel with the three columns in order.
//   N · a fresh PUBLIC keeper with no repair: beside Franky there is no E verb and E opens nothing (as today).
// PASS = both + 0 page errors. Shots at 1280x800 into --out. No OWNER_KEY needed.
//   npx tsx scripts/m498s2-keeper-ship-check.mts [origin, default https://ather.games] [--out dir] [--only R|N]
import puppeteer, { type Page } from 'puppeteer-core'
import { mkdirSync, readFileSync } from 'node:fs'
import { gunzipSync } from 'node:zlib'
import { makeRegion, type RegionMeta } from '../src/app/shimmer/open/region'
import { REPAIR_KEY } from '../src/app/shimmer/open/shared/ship-repair'

const flag = (n: string, d: string) => { const i = process.argv.indexOf(n); return i > 0 ? process.argv[i + 1] : d }
const url = (process.argv[2] && !process.argv[2].startsWith('--') ? process.argv[2] : 'https://ather.games').replace(/\/$/, '')
const out = flag('--out', '/tmp/m498s2'), only = flag('--only', '')
mkdirSync(out, { recursive: true })
const meta = JSON.parse(readFileSync('public/open/continent.json', 'utf8')) as RegionMeta
const raw = gunzipSync(readFileSync('public/open/continent.bin.gz'))
const R = makeRegion(meta, new Int16Array(raw.buffer, raw.byteOffset, raw.byteLength / 2))
const sleep = (ms: number) => new Promise(r => setTimeout(r, ms))
const KAEL = 'front:shipyard', ORDER = ['expedition', 'starforge', 'season-crucible']
const br = await puppeteer.launch({ protocolTimeout: 300000, executablePath: process.env.CHROME ?? '/usr/bin/chromium-browser', args: ['--no-sandbox', '--disable-dev-shm-usage', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--mute-audio'] })
const errs: string[] = []
let fails = 0
const ok = (c: boolean, m: string) => { console.log(`${c ? '✓' : '✗'} ${m}`); if (!c) fails++ }
const poll = async (fn: () => Promise<boolean>, ms = 30000) => { const t = Date.now(); while (Date.now() - t < ms) { if (await fn().catch(() => false)) return true; await sleep(400) } return false }
const toW = (s: any, lx: number, lz: number) => ({ x: s.x + s.ax[0] * lx + s.az[0] * lz, z: s.z + s.ax[1] * lx + s.az[1] * lz })
const yawTo = (dx: number, dz: number) => Math.atan2(-dx, -dz)
const tapE = async (p: Page) => { await p.keyboard.down('KeyE'); await sleep(80); await p.keyboard.up('KeyE'); await sleep(1500) }

async function keeper(owner: boolean, q = '', repair: unknown = null): Promise<Page> {
  const p = await (await br.createBrowserContext()).newPage(); await p.setViewport({ width: 1280, height: 800 })
  p.on('pageerror', e => errs.push(String(e).slice(0, 200)))
  await p.evaluateOnNewDocument('window.__name = (f) => f')
  // the repaired ship, in the game's own save key (a logged-out keeper's keeperKey(REPAIR_KEY) = the bare base)
  if (repair) await p.evaluateOnNewDocument((k: string, v: string) => { try { if (!localStorage.getItem(k)) localStorage.setItem(k, v) } catch { /* */ } }, REPAIR_KEY, JSON.stringify(repair))
  await p.goto(`${url}/shimmer/open/ather${q}`, { waitUntil: 'load', timeout: 240000 })
  const own = await p.evaluate(() => fetch('/api/owner', { cache: 'no-store' }).then(r => r.json()).then(d => !!d.owner).catch(() => false))
  if (own !== owner) { ok(false, `/api/owner says ${own}, wanted ${owner}`); await finish() }
  await p.waitForFunction(() => !!(window as any).__ather?.state, { timeout: 240000 }); await sleep(4000)
  const born = await p.evaluate(() => { const b = [...document.querySelectorAll<HTMLElement>('button, div, span')].filter(e => /^BE BORN/i.test((e.innerText ?? '').trim()) && (e.innerText ?? '').length < 40).sort((a, b) => a.getBoundingClientRect().width * a.getBoundingClientRect().height - b.getBoundingClientRect().width * b.getBoundingClientRect().height)[0]; if (!b) return false; const r = b.getBoundingClientRect(); return { x: r.x + r.width / 2, y: r.y + r.height / 2 } })
  if (born) { await p.mouse.click((born as any).x, (born as any).y); await sleep(6000) }
  return p
}
async function continent(p: Page, q: string) {
  await p.goto(`${url}/shimmer/open/continent?hour=12${q}`, { waitUntil: 'load', timeout: 240000 })
  await p.waitForFunction(() => !!(window as any).__drive?.state && !!(window as any).__market && !!(window as any).__shipyards?.sites, { timeout: 240000 }); await sleep(2500)
  await p.keyboard.press('KeyW'); await sleep(500)
  if (/click to resume/i.test(await p.evaluate(() => document.body.innerText))) { await p.mouse.click(640, 400); await sleep(800) }
}
async function finish(): Promise<never> {
  ok(errs.length === 0, `no page errors${errs.length ? ': ' + errs.slice(0, 3).join(' | ') : ''}`)
  await br.close(); console.log(fails ? `m498s2-keeper-ship-check: ${fails} FAIL` : 'm498s2-keeper-ship-check: ALL PASS'); process.exit(fails ? 1 : 0)
}


async function franky(p: Page, tag: string) {
  const s = (await p.evaluate(() => (window as any).__shipyards.sites()) as any[]).find(q => q.key === KAEL)
  const g = toW(s, 3 + s.ramp.L + 2.5, -52)
  await p.evaluate((a, b, w) => { (window as any).__drive.footTp(a, b, w, -0.2) }, g.x, g.z, 0)
  ok(await poll(async () => !!(await p.evaluate((k: string) => (window as any).__shipyards?.[k]?.ship?.(), KAEL)), 240000), `${tag}: Kael's yard mounts`)
  const ship = await p.evaluate((k: string) => (window as any).__shipyards[k].ship(), KAEL)
  const at = toW(s, ship.lx + 3.5 + 1.5, ship.lz), mid = toW(s, ship.lx, ship.lz)
  await p.evaluate((a, b, w) => { (window as any).__drive.footTp(a, b, w, -0.1); (window as any).__drive.look(w, -0.1) }, at.x, at.z, yawTo(mid.x - at.x, mid.z - at.z))
  await poll(async () => !!(await p.evaluate(() => document.querySelector('[data-yard-prompt="board"]'))), 8000)
  const verb = await p.evaluate(() => document.querySelector('[data-yard-prompt]')?.getAttribute('data-yard-prompt') ?? null)
  const st = await p.evaluate(() => ({ owner: null as null | boolean, repair: (window as any).__repair?.state?.() ?? null, q: location.search }))
  st.owner = await p.evaluate(() => fetch('/api/owner', { cache: 'no-store' }).then(r => r.json()).then(d => !!d.owner).catch(() => null))
  console.log(`  ${tag}: beside Franky, data-yard-prompt = ${verb}; ${JSON.stringify(st)}`)
  await tapE(p)
  const open = await poll(async () => !!(await p.$('[data-panel="destination-map"]')), 15000)
  return { verb, open, st }
}

// ── R · a public keeper whose ship is repaired: E at Franky = the ship menu ──
if (only !== 'N') {
  const p = await keeper(false, '', { v: 1, quoted: true, made: true, stage1: true, charged: true }); await continent(p, '')
  const { verb, open, st } = await franky(p, 'R')
  ok(st.owner === false && !/ship=/.test(st.q) && st.repair?.charged === true, `R: a public keeper, no ?ship flag, repair record charged (${JSON.stringify(st)})`)
  ok(verb === 'board', `R: beside Franky the E verb is board (${verb})`)
  ok(open, 'R: E at Franky opens the ship panel')
  await sleep(1500)
  const m = await p.evaluate(() => { const cols = [...document.querySelectorAll<HTMLElement>('[data-panel="destination-map"] [data-ship-menu] > [data-col]')]
    return { cols: cols.map(e => { const r = e.getBoundingClientRect(); return { id: e.dataset.col, l: Math.round(r.left), t: Math.round(r.top), w: Math.round(r.width) } }),
      hero: !!document.querySelector('[data-panel="destination-map"] [data-col="starforge"] [data-hero="starforge"]') } })
  const ids = m.cols.map(c => c.id), side = m.cols.length === 3 && m.cols[0].l < m.cols[1].l && m.cols[1].l < m.cols[2].l && Math.abs(m.cols[0].t - m.cols[2].t) < 4 && m.cols.every(c => c.w > 150)
  ok(JSON.stringify(ids) === JSON.stringify(ORDER) && side && m.hero, `R: the ship menu = three columns, Expedition | Starforge | Season Crucible (${JSON.stringify(m.cols)})`)
  await p.screenshot({ path: `${out}/a-keeper-repaired-ship-menu.png` })
  await p.browserContext().close()   // one heavy continent page at a time on the box
}

// ── N · a public keeper with no repair: Franky as today (no E, no panel) ──
if (only !== 'R') {
  const p = await keeper(false); await continent(p, '')
  const { verb, open, st } = await franky(p, 'N')
  ok(st.owner === false && !st.repair?.charged, `N: a public keeper, repair not done (${JSON.stringify(st)})`)
  ok(verb !== 'board', `N: no board verb beside Franky (${verb})`)
  ok(!open && !(await p.$('[data-ship-menu]')), 'N: E at Franky opens nothing (no ship panel, no ship menu)')
  await p.screenshot({ path: `${out}/b-keeper-unrepaired.png` })
}
await finish()
