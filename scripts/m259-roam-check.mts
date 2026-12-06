// ── BETA M259 s2 + s3: THE COMPANY ROAMS (30 m max, never on her) AND IS SOLID (no walls, no overlap), PLAYED AT 390x844 ─────────
// Alex 11-28: "extend the follow distance to like a max of 30 meters.. and respect their surroundings that way they dont sacrifice
// personal space just to follow the player.. the bigger awakened forms walking around they shouldnt be fazing through the
// buildings or each other".
// SETUP (stated; nothing reaches any server: every non-GET and every /api/saves call is answered in the harness): the OWNER (the
// awakened forms are owner-only today), three bloomed spirits FOLLOWING: pa Vulnyx awakened Champion (Vulnarok), pb Vulnyx
// awakened Ace (Vulnavex), pc Manalotl (base). On the plot a closed goldwood house (walls round x -144..-136, z 98..104).
// In-page sampler every frame off __formation (keeper, where each spirit stands, each member's body radius r):
//   A. PLOT: the keeper walks a 52 m loop round the house at 4 m/s, then stands 8 s.
//   B. WILDS: travel to the first Wilds, walk 50 m, stand 8 s.
//   (Paced in GAME time: a frame counts min(its length, 0.25 s), the trot's own floor. See walkPath.)
// Each: (1) every spirit within 30 m of her, every frame; (2) none nearer than 1.5 m while she walks; (3) the two awakened bodies
// never overlap (centre distance >= rA + rB - 0.05); (4) PLOT: no body inside a house wall (circle of r vs each wall box, 0.05 slack,
// the same test the garden's ground uses); (5) the two awakened forms ARE big (r >= 0.8); (6) 0 page errors.
//   OWNER_KEY=... npx tsx scripts/m259-roam-check.mts [--url https://ather.games] [--out dir] [--desk] [--only plot|wilds]
import puppeteer from 'puppeteer-core'
import { mkdirSync } from 'fs'
import { dismissStartCard } from './lib/start-card.mts'
import { findRooms, type Walls } from '../src/app/shimmer/open/ather/plot-walls'
import { loneTree } from './lib/lone-tree.mts'
const flag = (n: string, d: string) => { const i = process.argv.indexOf(n); return i > 0 ? process.argv[i + 1] : d }
const url = flag('--url', 'https://ather.games').replace(/\/$/, ''), out = flag('--out', '/tmp/m259-roam'), desk = true /* M305 desktop only (was process.argv.includes('--desk')) */, only = flag('--only', '')
const KEY = process.env.OWNER_KEY; if (!KEY) { console.error('no OWNER_KEY'); process.exit(2) }
mkdirSync(out, { recursive: true })
const sleep = (ms: number) => new Promise(r => setTimeout(r, ms)); let fails = 0
const ok = (c: boolean, m: string) => { console.log(`${c ? 'PASS' : 'FAIL'} ${m}`); if (!c) fails++ }
const X0 = -144, X1 = -136, Z0 = 98, Z1 = 104, W: Record<string, Walls[string]> = {}
for (let i = X0; i < X1; i++) { W[`h,${i},${Z0}`] = { mat: 'goldwood' }; W[`h,${i},${Z1}`] = { mat: 'goldwood' } }
for (let j = Z0; j < Z1; j++) { W[`v,${X0},${j}`] = { mat: 'goldwood' }; W[`v,${X1},${j}`] = { mat: 'goldwood' } }
const SOLID = Object.keys(W).map(k => { const [o, a, b] = k.split(','), i = +a, j = +b; return o === 'h' ? { x0: i, x1: i + 1, z0: j - 0.1, z1: j + 0.1 } : { x0: i - 0.1, x1: i + 0.1, z0: j, z1: j + 1 } })
const at0 = Date.now() - 20 * 86400000
const POTS = {
  pa: { seed: 'mana_seed_fox', at: at0, v: 2, tends: [], bloomed: true, element: 'mana', awakened: 'champion' },
  pb: { seed: 'mana_seed_fox', at: at0 + 1, v: 2, tends: [], bloomed: true, element: 'mana', awakened: 'ace' },
  pc: { seed: 'mana_seed_axolotl', at: at0 + 2, v: 2, tends: [], bloomed: true },
}
const S = { works: { v: 1, rooms: [], chests: [], pieces: ['pa', 'pb', 'pc'].map((id, k) => ({ id, item: 'spirit_planter', x: -124, z: 112 + k * 3, q: 0, placedAt: 1 })), walls: W, paid: { [findRooms(W)[0].key]: 48 } },
  pots: POTS, tut: { v: 1, live: false, folded: true, greg: { welcome: true, moglins: true, spirits: true, wilds: true }, heard: ['otto', 'tess', 'bonn', 'fennel'], gifts: ['grimoire', 'spike', 'pruner', 'seeds', 'bait', 'rinquest'], b2: 'accepted', baitDay: null, m70: 'none', m70node: null, m70side: 'none' } }
const br = await puppeteer.launch({ protocolTimeout: 600000, executablePath: process.env.CHROME ?? '/usr/bin/chromium-browser', args: ['--no-sandbox', '--disable-dev-shm-usage', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--mute-audio'] })
try {
  const p = await (await br.createBrowserContext()).newPage()
  await p.setViewport(desk ? { width: 1440, height: 900 } : { width: 1280, height: 800 })
  const errs: string[] = []; p.on('pageerror', e => errs.push(String(e).slice(0, 200))); await p.evaluateOnNewDocument('window.__name = (f) => f')
  await p.setRequestInterception(true)
  p.on('request', r => { const u = r.url()
    if (u.includes('/api/saves')) return void r.respond({ status: r.method() === 'GET' ? 404 : 200, contentType: 'application/json', body: '{}' })
    if (r.method() !== 'GET' && r.method() !== 'HEAD' && !u.includes('/owner')) return void r.respond({ status: 200, contentType: 'application/json', body: '{}' })
    r.continue() })
  await p.goto(`${url}/owner?key=${encodeURIComponent(KEY)}`, { waitUntil: 'domcontentloaded', timeout: 60000 }).catch(() => {})
  ok(await p.evaluate(() => fetch('/api/owner', { cache: 'no-store' }).then(r => r.json()).then(d => !!d.owner)), '0. the harness is the owner (awakened forms are owner-only)')
  await p.evaluateOnNewDocument((s: any) => {
    navigator.sendBeacon = () => true
    if (sessionStorage.getItem('m259')) return; sessionStorage.setItem('m259', '1'); const L = localStorage
    L.setItem('ather:shimmer:birthRune', 'star'); L.setItem('open.inv.v1', JSON.stringify({ v: 1, slots: Array(32).fill(null), gifts: ['bait1'] })); L.setItem('open.works.v1', JSON.stringify(s.works)); L.setItem('open.tutorial.v1', JSON.stringify(s.tut))
    L.setItem('ather.grimoire.v1', JSON.stringify({ v: 1, pages: [{ species: 'fox', stage: 'seen', at: 1 }], pots: s.pots, met: [] })); L.setItem('ather.spiritFollow.v1', JSON.stringify(['pa', 'pb', 'pc']))
    for (const k of ['open.companion.v1', 'ather.spiritFed.v1', 'ather.trainAssign.v1', 'ather.spiritParty.v1']) L.removeItem(k)
  }, S)
  await p.goto(`${url}/shimmer/open/ather?spine=0&hour=14`, { waitUntil: 'load', timeout: 240000 }); await p.waitForFunction(() => !!(window as any).__ather?.state, { timeout: 240000 }); await sleep(4000)
  await dismissStartCard(p); await sleep(600)
  ok(await p.waitForFunction(() => { const f = (window as any).__formation; return f?.members.filter((m: any) => m.kind === 'spirit').length === 3 && Object.keys(f.pos).length === 3 }, { timeout: 120000 }).then(() => true).catch(() => false), '1. the formation holds the three')
  const shot = async (n: string) => { try { await p.screenshot({ path: `${out}/${n}${desk ? '-desk' : ''}.png` }) } catch { /* slow frame */ } }
  // the sampler: every frame, off the formation probe
  await p.evaluate((solid: any) => { const w = window as any; const D = w.__m259 = { on: false, walk: false, n: 0, maxD: 0, minWalk: 99, gap: 99, inside: [] as string[], r: {} as Record<string, number>, at: '' }
    const tick = () => { const f = w.__formation; if (D.on && f) { D.n++; const k = f.keeper, sp = f.members.filter((m: any) => m.kind === 'spirit')
      for (const m of sp) { D.r[m.id] = m.r; const q = f.pos[m.id]; if (!q) continue; const d = Math.hypot(q.x - k.x, q.z - k.z)
        if (d > D.maxD) { D.maxD = d; D.at = `${m.id} at ${q.x.toFixed(1)},${q.z.toFixed(1)} keeper ${k.x.toFixed(1)},${k.z.toFixed(1)}` }
        if (D.walk && d < D.minWalk) { D.minWalk = d; D.minAt = `${m.id} at ${q.x.toFixed(1)},${q.z.toFixed(1)} keeper ${k.x.toFixed(1)},${k.z.toFixed(1)} layout ${f.layout} slot ${f.slots[m.id] ? f.slots[m.id].x.toFixed(1) + ',' + f.slots[m.id].z.toFixed(1) : '-'}` }
        if (solid) for (const b of solid) { const dx = Math.max(b.x0 - q.x, 0, q.x - b.x1), dz = Math.max(b.z0 - q.z, 0, q.z - b.z1); if (Math.hypot(dx, dz) < m.r - 0.05 && D.inside.length < 20) D.inside.push(`${m.id} ${q.x.toFixed(2)},${q.z.toFixed(2)}`) } }
      const a = f.pos.pa, b = f.pos.pb, ra = sp.find((m: any) => m.id === 'pa')?.r, rb = sp.find((m: any) => m.id === 'pb')?.r
      if (a && b && ra && rb) D.gap = Math.min(D.gap, Math.hypot(a.x - b.x, a.z - b.z) - ra - rb) }
      requestAnimationFrame(tick) }
    requestAnimationFrame(tick) }, null)
  const setSolid = (on: boolean) => p.evaluate((s: any) => { (window as any).__m259solid = s }, on ? SOLID : null)
  void setSolid
  const tp = (x: number, z: number, yaw: number) => p.evaluate((a: number, b: number, c: number) => { (window as any).__ather.tp(a, b, c) }, x, z, yaw)
  // GAME TIME (11-29): the keeper's own walk caps a frame at 0.05 s (locomotion.ts) and a spirit's trot at 0.25 s (spirit-trot.ts:
  // "a phone at 4 fps trots at speed"), so below 4 fps the game itself slows. The box runs this at ~1 fps with 2-4 s frames; a
  // wall-clock keeper there walked 3-13 m a frame while the trot may cover 2.25, which no keeper can do in the game (0.2 m a frame).
  // So the walk, the gather and the stand run on a game clock that counts each frame as min(its length, 0.25 s): unchanged at 4+ fps
  // (every phone and desk run), and still 5x faster than a real keeper's walk on a slower frame. The 30 m bound is untouched.
  await p.evaluate(() => { const w = window as any; w.__m259g = 0; let last = performance.now()
    const tick = () => { const now = performance.now(); w.__m259g += Math.min(0.25, (now - last) / 1000); last = now; requestAnimationFrame(tick) }; requestAnimationFrame(tick) })
  const gclock = () => p.evaluate(() => (window as any).__m259g as number)
  const gsleep = async (s: number, every?: () => Promise<unknown>) => { const g0 = await gclock(), t0 = Date.now()
    while (((await gclock()) - g0 < s || Date.now() - t0 < s * 1000) && Date.now() - t0 < 120000) { if (every) await every(); await sleep(250) } }
  const walkPath = async (pts: { x: number; z: number }[], mps = 4) => {
    await p.evaluate(() => { (window as any).__m259.walk = true })
    for (let i = 1; i < pts.length; i++) { const a = pts[i - 1], b = pts[i], d = Math.hypot(b.x - a.x, b.z - a.z), yaw = Math.atan2(-(b.x - a.x), -(b.z - a.z))
      const g0 = await gclock(), w0 = Date.now(); let s = 0
      while (s < d && Date.now() - w0 < 180000) { const t0 = Date.now(); s = Math.min(d, ((await gclock()) - g0) * mps); await tp(a.x + (b.x - a.x) * s / d, a.z + (b.z - a.z) * s / d, yaw); const w = 250 - (Date.now() - t0); if (w > 0) await sleep(w) } }
    await p.evaluate(() => { (window as any).__m259.walk = false })
  }
  const run = async (name: string, path: { x: number; z: number }[], solid: boolean) => {
    await tp(path[0].x, path[0].z, 0); await gsleep(6)   // they gather round her (6 s of game time)
    await p.evaluate((s: any) => { const D = (window as any).__m259; Object.assign(D, { on: true, n: 0, maxD: 0, minWalk: 99, gap: 99, inside: [], at: '', minAt: '' }); (window as any).__m259s = s }, solid ? SOLID : null)
    // the sampler reads its solid list from the closure: re-arm it with this run's
    await p.evaluate((solid: any) => { const w = window as any, D = w.__m259; D.solid = solid }, solid ? SOLID : null)
    let len = 0; for (let i = 1; i < path.length; i++) len += Math.hypot(path[i].x - path[i - 1].x, path[i].z - path[i - 1].z)
    await walkPath(path); await shot(`${name}-walked`)
    const end = path[path.length - 1]; await gsleep(8, () => tp(end.x, end.z, 0))   // she stands 8 s (game time)
    await shot(`${name}-stood`)
    const D = await p.evaluate(() => { const D = (window as any).__m259; D.on = false; return JSON.parse(JSON.stringify(D)) })
    console.log(`   ${name}: ${D.n} frames sampled, walk ${len.toFixed(0)} m; r ${Object.entries(D.r).map(([k, v]: any) => `${k} ${v.toFixed(2)}`).join(', ')}`)
    ok(D.n > 20, `${name}: sampled (${D.n} frames)`)
    ok(len >= 50, `${name}: she walked ${len.toFixed(0)} m (>= 50)`)
    ok(D.maxD <= 30, `${name} 1. every spirit within 30 m of her every frame (max ${D.maxD.toFixed(1)} m; ${D.at})`)
    ok(D.minWalk >= 1.5, `${name} 2. none within 1.5 m of her while she walks (min ${D.minWalk.toFixed(2)} m; ${D.minAt})`)
    ok(D.gap >= -0.05, `${name} 3. the two awakened bodies never overlap (closest gap ${D.gap.toFixed(2)} m)`)
    if (solid) ok(D.inside.length === 0, `${name} 4. no body inside a house wall (${D.inside.length}${D.inside.length ? ': ' + D.inside.slice(0, 4).join(' | ') : ''})`)
    ok((D.r.pa ?? 0) >= 0.8 && (D.r.pb ?? 0) >= 0.8, `${name} 5. the awakened forms are big bodies (r ${(D.r.pa ?? 0).toFixed(2)}, ${(D.r.pb ?? 0).toFixed(2)})`)
  }
  // the sampler's wall test reads D.solid
  await p.evaluate(() => { const w = window as any, D = w.__m259; const f0 = w.__formation; void f0
    const tick = () => { const f = w.__formation; if (D.on && D.solid && f) for (const m of f.members) { if (m.kind !== 'spirit') continue; const q = f.pos[m.id]; if (!q) continue
      for (const b of D.solid) { const dx = Math.max(b.x0 - q.x, 0, q.x - b.x1), dz = Math.max(b.z0 - q.z, 0, q.z - b.z1); if (Math.hypot(dx, dz) < m.r - 0.05 && D.inside.length < 20) D.inside.push(`${m.id} ${q.x.toFixed(2)},${q.z.toFixed(2)}`) } }
      requestAnimationFrame(tick) }; requestAnimationFrame(tick) })
  if (only !== 'wilds') await run('plot', [{ x: -147, z: 107 }, { x: -147, z: 95 }, { x: -133, z: 95 }, { x: -133, z: 107 }, { x: -147, z: 107 }], true)
  if (only !== 'plot') {
    const g = loneTree('goldwood', 12), sx = g.x + 6, sz = g.z
    let there = false
    for (let k = 0; k < 8 && !there; k++) { await p.evaluate((x: number, z: number) => (window as any).__ather.travel({ kind: 'waymark', w: { id: 'check', tile: 'first-wilds', x, y: 0, z, biome: 2, made: 0 } }), sx, sz); await sleep(6000)
      there = await p.evaluate(() => (window as any).__ather.zone()) === 'wilds' }
    ok(there, 'wilds: travelled to the first Wilds')
    if (there) {
      await p.waitForFunction(() => Object.keys((window as any).__formation?.pos ?? {}).length === 3, { timeout: 60000 }).catch(() => {})
      await run('wilds', [{ x: sx, z: sz }, { x: sx, z: sz - 26 }, { x: sx + 26, z: sz - 26 }], false)
    }
  }
  ok(errs.length === 0, `6. 0 page errors (${errs.length}${errs.length ? ': ' + errs.slice(0, 3).join(' | ') : ''})`)
} finally { await br.close() }
console.log(fails ? `FAIL: ${fails}` : 'ALL PASS')
process.exit(fails ? 1 : 0)
