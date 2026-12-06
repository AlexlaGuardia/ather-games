// ── BETA M271: FACE YOUR SPIRITS AND STAND, THEY COME AND SIT 2 M IN FRONT OF YOU ───────────────────────────────────────
// Alex 11-29: "when the player turns around and faces the spirits 'if' they do this and stand there the spirits should walk up to
// and sit 2m in front of them.. lol i went to check the panel and now they were too far".
// SETUP (stated, as m253): a NON-owner keeper, 3 bloomed spirits on 3 Spirit Beds (pa Vulnyx, pb Vulnyx, pc Manalotl), all three
// FOLLOWING, no Mana'mal. Hooks: __ather.tp (moves + turns the keeper), __formation (read-only probe: keeper, where each spirit
// stands, members + radii, facing, sitting), __spiritModel.rigs (each spirit's drawn rig: its body's clip weights).
//  1. Boot: the formation holds the 3 spirits.
//  2. Walk 4 m, stop with her BACK to them 2.5 s: nobody comes to sit.
//  3. She turns to face them and stands: within 15 s (25 s --desktop: swiftshader draws a 1280 frame ~1/s and the trot caps a frame at 0.25 s) every spirit is 1.8-2.4 m from her, in front of her (within 60 deg of her
//     forward), sat (her sit clip's weight > 0.5), facing her (within 25 deg), and no two bodies overlap.
//  4. E at one of them opens her (the talk options offer Open).
//  3g. She turns 90 deg in place and stands 2.5 s: still sat (sit > 0.5), none moved 0.3 m (Alex 11-29: the camera does not matter).
//  5. She turns away and walks 4 m (out of the 2 m circle): within 1.5 s of setting off nobody is sat any more; 3 s after she stops, all three keep with
//     her (within the 30 m roam, not on her: > 1.2 m) and the formation is roaming again (sitting off).
//  6. 0 page errors.
//   npx tsx scripts/m271-face-sit-check.mts [--url https://ather.games] [--out dir] [--desktop]
import puppeteer from 'puppeteer-core'
import { mkdirSync } from 'fs'
import { dismissStartCard } from './lib/start-card.mts'
import { aimAt } from './lib/aim.mts'
const flag = (n: string, d: string) => { const i = process.argv.indexOf(n); return i > 0 ? process.argv[i + 1] : d }
const url = flag('--url', 'https://ather.games').replace(/\/$/, ''), out = flag('--out', '/tmp/m271-face-sit'), desk = true /* M305 desktop only (was process.argv.includes('--desktop')) */
mkdirSync(out, { recursive: true })
const BEDS = ['pa', 'pb', 'pc'].map((id, k) => ({ id, item: 'spirit_planter', x: -146, z: 90 + k * 3, q: 0, placedAt: 1 }))
const at0 = Date.now() - 20 * 86400000
const POTS = {
  pa: { seed: 'mana_seed_fox', at: at0, v: 2, tends: [], bloomed: true },
  pb: { seed: 'mana_seed_fox', at: at0 + 1, v: 2, tends: [], bloomed: true },
  pc: { seed: 'mana_seed_axolotl', at: at0 + 2, v: 2, tends: [], bloomed: true },
}
const TUT = { v: 1, live: false, greg: { welcome: true, moglins: true, spirits: true, wilds: true }, heard: ['otto', 'tess', 'bonn', 'fennel'], gifts: ['grimoire', 'spike', 'pruner', 'seeds', 'bait', 'rinquest'], b2: 'accepted', baitDay: null, m70: 'none', m70node: null, m70side: 'none', folded: true }
const sleep = (ms: number) => new Promise(r => setTimeout(r, ms))
let fails = 0
const ok = (c: boolean, m: string) => { console.log(`${c ? 'PASS' : 'FAIL'} ${m}`); if (!c) fails++ }
type V = { x: number; z: number }
type F = { facing?: boolean; sitting?: boolean; keeper: V & { yaw: number }; members: { id: string; kind: string; r: number }[]; pos: Record<string, V>; yaw?: Record<string, number> }
const br = await puppeteer.launch({ protocolTimeout: 600000, executablePath: process.env.CHROME ?? '/usr/bin/chromium-browser', args: ['--no-sandbox', '--disable-dev-shm-usage', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--mute-audio'] })
try {
  const p = await (await br.createBrowserContext()).newPage(); await p.setViewport(desk ? { width: 1280, height: 800 } : { width: 1280, height: 800 })
  const errs: string[] = []; p.on('pageerror', e => errs.push(String(e).slice(0, 200)))
  await p.evaluateOnNewDocument('window.__name = (f) => f')
  await p.goto(`${url}/api/owner`, { waitUntil: 'load', timeout: 60000 })
  ok(!await p.evaluate(() => fetch('/api/owner', { cache: 'no-store' }).then(r => r.json()).then(d => !!d.owner)), '0. a NON-owner keeper')
  await p.evaluateOnNewDocument((s: { pieces: unknown[]; pots: unknown; tut: unknown }) => {
    if (sessionStorage.getItem('m271')) return; sessionStorage.setItem('m271', '1')
    localStorage.setItem('ather:shimmer:birthRune', 'star')
    localStorage.setItem('open.inv.v1', JSON.stringify({ v: 1, slots: Array(32).fill(null), gifts: ['bait1'] }))
    localStorage.setItem('open.works.v1', JSON.stringify({ v: 1, rooms: [], chests: [], pieces: s.pieces, walls: {} }))
    localStorage.setItem('open.tutorial.v1', JSON.stringify(s.tut))
    localStorage.setItem('ather.grimoire.v1', JSON.stringify({ v: 1, pages: [{ species: 'fox', stage: 'seen', at: 1 }], pots: s.pots, met: [] }))
    localStorage.setItem('ather.spiritFollow.v1', JSON.stringify(['pa', 'pb', 'pc']))
    for (const k of ['open.companion.v1', 'ather.spiritFed.v1', 'ather.trainAssign.v1', 'open.bank.v1', 'ather.spiritParty.v1']) localStorage.removeItem(k)
  }, { pieces: BEDS, pots: POTS, tut: TUT })
  const shot = async (n: string) => { try { await p.screenshot({ path: `${out}/${n}.png` }) } catch { /* slow frame */ } }
  const form = () => p.evaluate(() => JSON.parse(JSON.stringify((window as any).__formation ?? null))) as Promise<F | null>
  const tpF = (x: number, z: number, yaw: number) => p.evaluate((a: number, b: number, c: number) => { (window as any).__ather?.tp?.(a, b, c); return JSON.parse(JSON.stringify((window as any).__formation ?? null)) }, x, z, yaw) as Promise<F | null>
  await p.goto(`${url}/shimmer/open/ather?spine=0&hour=14`, { waitUntil: 'load', timeout: 240000 })
  await p.waitForFunction(() => !!(window as any).__ather?.state, { timeout: 240000 }); await sleep(5000)
  await dismissStartCard(p); await sleep(600)

  let K = { x: -139, z: 97, yaw: 0 }
  const walk = async (to: V, yaw: number, mps = 3) => {
    const d = Math.hypot(to.x - K.x, to.z - K.z), n = Math.max(1, Math.ceil(d / 0.25))
    for (let i = 1; i <= n; i++) { const t0 = Date.now(); await tpF(K.x + (to.x - K.x) * i / n, K.z + (to.z - K.z) * i / n, yaw); const w = 250 / mps - (Date.now() - t0); if (w > 0) await sleep(w) }
    K = { x: to.x, z: to.z, yaw }
  }
  const hold = async (ms: number) => { const until = Date.now() + ms; let f: F | null = null; do { f = await tpF(K.x, K.z, K.yaw); await sleep(100) } while (Date.now() < until); return f }
  const spirits = (f: F) => f.members.filter(m => m.kind === 'spirit').map(m => m.id)
  const wrap = (a: number) => Math.atan2(Math.sin(a), Math.cos(a))
  /** deg between each spirit's forward (sin yaw, cos yaw) and the way to the keeper */
  const offEye = (f: F) => spirits(f).map(id => { const q = f.pos[id], y = f.yaw?.[id]; return q && y !== undefined ? Math.abs(wrap(y - Math.atan2(f.keeper.x - q.x, f.keeper.z - q.z))) * 180 / Math.PI : NaN })
  const fmt = (a: number[]) => a.map(v => v.toFixed(1)).join(', ')

  await tpF(K.x, K.z, K.yaw); await sleep(1500)
  let f0: F | null = null
  for (let t = 0; t < 60; t++) { f0 = await tpF(K.x, K.z, K.yaw); if (f0 && spirits(f0).length === 3 && spirits(f0).every(id => f0!.pos[id])) break; await sleep(500) }
  ok(!!f0 && spirits(f0).length === 3, `1. the formation holds the 3 spirits (${f0 ? spirits(f0).join(',') : 'none'})`)

  const yawTo = (f: F, toward: boolean) => { const ids = spirits(f).filter(id => f.pos[id]), cx = ids.reduce((a, id) => a + f.pos[id].x, 0) / ids.length - f.keeper.x, cz = ids.reduce((a, id) => a + f.pos[id].z, 0) / ids.length - f.keeper.z
    return toward ? Math.atan2(-cx, -cz) : Math.atan2(cx, cz) }
  /** each spirit's sit clip weight (her drawn rig's body), else the trot's sit */
  const sits = () => p.evaluate(() => { const w = window as any, R = w.__spiritModel?.rigs as Map<string, any> | undefined, out: Record<string, number> = {}
    for (const id of ['pa', 'pb', 'pc']) { const r = R?.get(id); out[id] = r?.body?.state?.()?.w?.sit ?? (r?.mode === 'sit' ? 1 : 0) } return out }) as Promise<Record<string, number>>
  const dK = (f: F, id: string) => Math.hypot(f.pos[id].x - f.keeper.x, f.pos[id].z - f.keeper.z)
  const front = (f: F, id: string) => { const q = f.pos[id], d = dK(f, id); return ((q.x - f.keeper.x) * -Math.sin(f.keeper.yaw) + (q.z - f.keeper.z) * -Math.cos(f.keeper.yaw)) / d }

  // 2. walk 4 m, stop, her back to them
  await walk({ x: K.x, z: K.z - 4 }, 0); const f1 = (await hold(2000))!
  K = { ...K, yaw: yawTo(f1, false) }
  let f2 = (await hold(1000))!; K = { ...K, yaw: yawTo(f2, false) }; f2 = (await hold(1500))!
  ok(!f2.sitting, `2. stopped, her back to them 2.5 s: nobody comes to sit (sitting ${!!f2.sitting})`)
  await shot('a-back-to-them')

  // 3. she turns to face them and stands
  K = { ...K, yaw: yawTo(f2, true) }
  const t3 = Date.now(); let f3: F | null = null, s3: Record<string, number> = {}, good = false
  const sat = (f: F, s: Record<string, number>) => !!f.sitting && spirits(f).every(id => f.pos[id] && dK(f, id) >= 1.8 && dK(f, id) <= 2.4 && front(f, id) > 0.5 && (s[id] ?? 0) > 0.5)
  while (Date.now() - t3 < (desk ? 25000 : 15000)) { f3 = await tpF(K.x, K.z, K.yaw); s3 = await sits(); if (f3 && sat(f3, s3)) { await sleep(1200); f3 = await tpF(K.x, K.z, K.yaw); s3 = await sits(); good = true; break } await sleep(150) }
  f3 = f3!
  const ids = spirits(f3), r = Object.fromEntries(f3.members.map(m => [m.id, m.r]))
  const eye = ids.map(id => { const q = f3!.pos[id], y = f3!.yaw?.[id]; return y === undefined ? NaN : Math.abs(wrap(y - Math.atan2(f3!.keeper.x - q.x, f3!.keeper.z - q.z))) * 180 / Math.PI })
  console.log(`   faced at ${((Date.now() - t3) / 1000).toFixed(1)} s: ${ids.map((id, i) => `${id} ${dK(f3!, id).toFixed(2)} m, front ${front(f3!, id).toFixed(2)}, sit ${(s3[id] ?? 0).toFixed(2)}, eye ${eye[i].toFixed(0)}, slot ${(f3 as any).slots?.[id]?.sit ? 'sit' : 'no-sit'} ${(f3 as any).slots?.[id] ? Math.hypot((f3 as any).slots[id].x - f3!.pos[id].x, (f3 as any).slots[id].z - f3!.pos[id].z).toFixed(2) : '-'} m off it`).join(' | ')}`)
  ok(good && !!f3.sitting, `3a. faced and stood: the formation sits them (sitting ${!!f3.sitting}, reached ${good})`)
  ok(ids.every(id => dK(f3!, id) >= 1.8 && dK(f3!, id) <= 2.4), `3b. every spirit 1.8-2.4 m from her (${ids.map(id => dK(f3!, id).toFixed(2)).join(', ')})`)
  ok(ids.every(id => front(f3!, id) > 0.5), `3c. every spirit in front of her (cos ${ids.map(id => front(f3!, id).toFixed(2)).join(', ')})`)
  ok(ids.every(id => (s3[id] ?? 0) > 0.5), `3d. every spirit plays her sit clip (${ids.map(id => (s3[id] ?? 0).toFixed(2)).join(', ')})`)
  ok(eye.every(a => a < 25), `3e. every spirit faces her (${eye.map(a => a.toFixed(0)).join(', ')} deg off)`)
  const pairs: string[] = []; for (let i = 0; i < ids.length; i++) for (let j = i + 1; j < ids.length; j++) { const a = f3.pos[ids[i]], b = f3.pos[ids[j]], d = Math.hypot(a.x - b.x, a.z - b.z); if (d < r[ids[i]] + r[ids[j]]) pairs.push(`${ids[i]}-${ids[j]} ${d.toFixed(2)}`) }
  ok(!pairs.length, `3f. no two bodies overlap (${pairs.join(', ') || 'none'})`)
  await shot('b-sat')

  // 3g. Alex 11-29: "once they reach the player the camera shouldnt matter": she turns 90 deg in place and stands 2.5 s: still sat, unmoved
  { const p0 = f3.pos, yaw3 = K.yaw, s0 = await sits(); K = { ...K, yaw: K.yaw + Math.PI / 2 }; const f4b = (await hold(2500))!, s4b = await sits()
    const mv = spirits(f4b).map(id => p0[id] && f4b.pos[id] ? Math.hypot(f4b.pos[id].x - p0[id].x, f4b.pos[id].z - p0[id].z) : 99)
    ok(!!f4b.sitting && mv.length === 3 && mv.every(d => d < 0.3) && Object.values(s4b).every(v => v > 0.5), `3g. she turns 90 deg in place: still sat, unmoved (moved ${mv.map(d => d.toFixed(2)).join(', ')} m; sit ${Object.values(s0).map(v => v.toFixed(2)).join(', ')} -> ${Object.values(s4b).map(v => v.toFixed(2)).join(', ')}; sitting ${!!f4b.sitting})`)
    K = { ...K, yaw: yaw3 }; await hold(600) }

  // 4. E at the one sat nearest straight ahead opens her
  const mid = [...ids].sort((a, b) => front(f3!, b) - front(f3!, a))[0], q = f3.pos[mid]
  const gy = await p.evaluate((x: number, z: number) => (window as any).__ather.ground(x, z), q.x, q.z) as number
  const rig = await p.evaluate((id: string) => { const r = (window as any).__spiritModel?.rigs?.get(id); return r ? { y: r.y, h: r.h } : null }, mid)
  await aimAt(p, q.x, q.z, (rig ? rig.y - gy + rig.h * 0.4 : 0.4), 4)
  const near = await p.evaluate(() => JSON.stringify((window as any).__ather.near?.() ?? null)?.slice(0, 100))
  await p.keyboard.press('e'); await sleep(1200)
  const opts = await p.evaluate(() => [...document.querySelectorAll('[data-talk-option]')].map(b => (b.textContent ?? '').replace('›', '').trim()))
  const panel = await p.evaluate(() => !!document.querySelector('[data-panel="spirit"]'))
  await shot('c-e-at-her')
  ok(opts.some(o => o.startsWith('Open')) || panel, `4. E at ${mid} opens her (near ${near}; options ${JSON.stringify(opts)}; panel ${panel})`)
  if (opts.length || panel) { await p.keyboard.press('Escape'); await sleep(500) }
  const f4 = (await hold(600))!
  K = { ...K, yaw: f4.keeper.yaw }

  // 5. she turns away and walks on (4 m: out of the 2 m circle)
  const away = yawTo(f4, false), dir = { x: -Math.sin(away), z: -Math.cos(away) }
  const to = { x: K.x + dir.x * 4, z: K.z + dir.z * 4 }
  const t5 = Date.now(); await walk(to, away)
  let up = false, s5: Record<string, number> = {}
  while (Date.now() - t5 < 4000) { s5 = await sits(); if (Object.values(s5).every(v => v < 0.3)) { up = true; break } await sleep(150) }
  console.log(`   up ${((Date.now() - t5) / 1000).toFixed(1)} s after setting off (walk took part of it)`)
  ok(up, `5a. she walks off: they get up (sit ${Object.values(s5).map(v => v.toFixed(2)).join(', ')})`)
  const f6 = (await hold(3000))!
  const dk = spirits(f6).map(id => dK(f6, id))
  ok(!f6.sitting && dk.length === 3 && dk.every(d => d <= 30 && d > 1.2), `5b. 3 s after she stops all three keep with her, roaming again (sitting ${!!f6.sitting}; ${dk.map(d => d.toFixed(1)).join(', ')} m)`)
  await shot('d-walked-on')

  ok(errs.length === 0, `6. 0 page errors (${errs.length}${errs.length ? ': ' + errs.slice(0, 3).join(' | ') : ''})`)
} finally { await br.close() }
console.log(fails ? `FAIL: ${fails}` : 'ALL PASS')
process.exit(fails ? 1 : 0)
