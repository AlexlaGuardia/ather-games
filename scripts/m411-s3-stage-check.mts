// M411 s3 (Alex 12-08 "the full chord on the lobby stage is too CRAMPED: scale the keepers + spirits down ... spread
// everyone out more"): the FULL CHORD (you + 3 harness mates, every trio full = 4 keepers + 12 spirits) at 1280x800 and
// 1920x1080 (desktop only). Shots of each; then asserts (skipped with --before, the shot-only pass on the old build):
//   every drawn body + spirit inside the canvas (screen box from window.__landingStage.info().ndc, |ndc| <= 0.97),
//   the four name plates inside the viewport and apart, the spotlight target = the picked keeper's body x, 0 page errors.
// Owner-only (OWNER_KEY): runs on the box. The session is faked page-side (test account u_m411s3, never Alex's save) and the
// game page is stubbed, so the world never renders here.
// Usage: OWNER_KEY=... npx tsx scripts/m411-s3-stage-check.mts [--url https://ather.games] [--out docs/looks/m411-s3-2026-12-09] [--tag after] [--before]
import puppeteer from 'puppeteer-core'
import { mkdirSync } from 'node:fs'
const argv = process.argv.slice(2)
const flag = (n: string, d: string) => { const i = argv.indexOf(n); return i >= 0 ? argv[i + 1] : d }
const URL_ = flag('--url', 'https://ather.games'), OUT = flag('--out', 'docs/looks/m411-s3-2026-12-09'), TAG = flag('--tag', 'after')
const BEFORE = argv.includes('--before')
const KEY = process.env.OWNER_KEY
if (!KEY) { console.error('OWNER_KEY not set'); process.exit(2) }
mkdirSync(OUT, { recursive: true })
const wait = (ms: number) => new Promise(r => setTimeout(r, ms))
const U = 'u_m411s3', ROSTER = `u:${U}:ather:roster.v1`, BIRTH = 'ather:shimmer:birthRune', PLAY = '/shimmer/open/ather'
let fails = 0
const check = (c: boolean, m: string) => { if (BEFORE) { console.log(`INFO ${m}`); return } if (!c) fails++; console.log(`${c ? 'PASS' : 'FAIL'} ${m}`) }
const PACKS = ['1011200010500000', '1047210414520033', '1126120417600043', '1024750312660034']
const MATES = [
  { id: 'u_m411_m1', name: 'Mate one', look: PACKS[1], trio: [{ sp: 'owl' }, { sp: 'fox' }, { sp: 'rabbit' }] },
  { id: 'u_m411_m2', name: 'Mate two', look: PACKS[2], trio: [{ sp: 'rabbit' }, { sp: 'axolotl' }, { sp: 'fox' }] },
  { id: 'u_m411_m3', name: 'Mate three', look: PACKS[3], trio: [{ sp: 'fox' }, { sp: 'owl' }, { sp: 'axolotl' }] },
]
type Info = { spot: number; spotX?: number; bodies: { id: string; h: number; x: number }[]; drawnSpirits: number; calls: number; tris: number; ndc?: { x0: number; x1: number; y0: number; y1: number } | null }

const b = await puppeteer.launch({ executablePath: process.env.CHROME ?? '/usr/bin/chromium-browser', args: ['--no-sandbox', '--disable-dev-shm-usage'] })
for (const [W, H] of [[1280, 800], [1920, 1080]]) {
  const ctx = await b.createBrowserContext()
  const p = await ctx.newPage()
  await p.setViewport({ width: W, height: H })
  const errors: string[] = []
  p.on('pageerror', e => errors.push(String(e).slice(0, 160)))
  await p.setRequestInterception(true)
  p.on('request', r => {
    const u = r.url()
    if (u.includes('/api/auth/session')) return void r.respond({ status: 200, contentType: 'application/json', body: JSON.stringify({ session: { user_id: U, username: 'm411s3', character_id: null, avatar: null } }) })
    if (r.isNavigationRequest() && new URL(u).pathname === PLAY) return void r.respond({ status: 200, contentType: 'text/html', body: '<!doctype html><p>stub</p>' })
    if (/\/api\/saves\//.test(u)) return void r.respond({ status: 401, contentType: 'application/json', body: '{}' })
    r.continue()
  })
  await p.goto(`${URL_}/owner?key=${encodeURIComponent(KEY)}`, { waitUntil: 'load', timeout: 60000 })
  await p.goto(URL_ + '/', { waitUntil: 'load', timeout: 60000 })
  await p.evaluate((R: string, U: string, B: string) => {
    for (const k of Object.keys(localStorage)) if (k.startsWith(`u:${U}:`)) localStorage.removeItem(k)
    localStorage.setItem(R, JSON.stringify({ v: 1, keepers: [{ id: 'k_aa', created_at: 1 }], active: 'k_aa' }))
    localStorage.setItem(`u:${U}:${B}`, 'manalic')
  }, ROSTER, U, BIRTH)
  await p.goto(URL_ + '/', { waitUntil: 'networkidle2', timeout: 60000 })
  const handle = await p.waitForSelector('[data-testid="lobby-handle"]', { timeout: 15000 }).catch(() => null)
  if (!handle) { console.log(`FAIL ${W}x${H}: no lobby handle`); fails++; await ctx.close(); continue }
  await handle.click()
  await p.waitForSelector('[data-testid="lobby-keeper"]', { timeout: 30000 }).catch(() => null)
  await p.evaluate((m: unknown) => {
    const L = (window as unknown as { __landingLobby: { trio: (t: unknown) => void; chord: (l: unknown) => void } }).__landingLobby
    L.trio([{ sp: 'fox' }, { sp: 'rabbit' }, { sp: 'owl' }]); L.chord(m)
  }, MATES)
  const drawn = await p.waitForFunction(() => {
    const i = (window as unknown as { __landingStage?: { info: () => Info } }).__landingStage?.info()
    return !!i && i.bodies.length === 4 && i.drawnSpirits === 12
  }, { timeout: 60000, polling: 500 }).then(() => true, () => false)
  await wait(2500)
  const info = () => p.evaluate(() => (window as unknown as { __landingStage: { info: () => Info } }).__landingStage.info())
  const s = await info()
  check(drawn, `${W}x${H} full chord drawn: ${s.bodies.length} keeper bodies + ${s.drawnSpirits} spirits (want 4 + 12); ${s.calls} calls ${s.tris} tris`)
  await p.screenshot({ path: `${OUT}/${TAG}-full-chord-${W}x${H}.png` })
  const n = s.ndc
  check(!!n && n.x0 >= -0.97 && n.x1 <= 0.97 && n.y0 >= -0.97 && n.y1 <= 0.97, `${W}x${H} every figure inside the stage canvas (ndc ${n ? [n.x0, n.x1, n.y0, n.y1].map(v => v.toFixed(2)).join(' ') : 'none'})`)
  const plates = await p.evaluate(() => [...document.querySelectorAll('[data-testid="lobby-keeper"],[data-testid="lobby-member"]')].map(e => { const r = e.getBoundingClientRect(); return { x0: r.left, x1: r.right, y0: r.top, y1: r.bottom } }).sort((a, b) => a.x0 - b.x0))
  const inView = plates.every(r => r.x0 >= 0 && r.x1 <= W && r.y0 >= 0 && r.y1 <= H)
  const apart = plates.every((r, i) => i === 0 || r.x0 >= plates[i - 1].x1)
  check(plates.length === 4 && inView && apart, `${W}x${H} four name plates in view and apart (${plates.map(r => `${Math.round(r.x0)}-${Math.round(r.x1)}`).join(' ')})`)
  // body spacing on screen: keeper centres in px (the world x through the canvas width is ndc; the gap is what Alex sees)
  for (const id of ['u_m411_m2', 'u_m411_m3', 'u_m411_m1', 'k_aa']) {
    await p.evaluate((k: string) => (document.querySelector(`[data-keeper="${k}"]`) as HTMLElement).click(), id)
    await p.waitForFunction((k: string) => document.querySelector('[data-selected="1"]')?.getAttribute('data-keeper') === k, { timeout: 20000, polling: 300 }, id).catch(() => null)
    await wait(600)
    const t = await info()
    const body = t.bodies.find(x => x.id === id)
    check(!!body && t.spotX !== undefined && Math.abs(t.spotX - body.x) < 0.05, `${W}x${H} pick ${id}: spotlight target ${t.spotX} = its body x ${body?.x}`)
  }
  check(errors.length === 0, `${W}x${H} 0 page errors (${errors.join(' | ')})`)
  await ctx.close()
}
await b.close()
console.log(BEFORE ? 'BEFORE pass: shots only' : fails ? `FAILS ${fails}` : 'ALL PASS')
process.exit(BEFORE ? 0 : fails ? 1 : 0)
