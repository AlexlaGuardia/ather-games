// ── BETA M253: THE TRIO LOOKS AT THE KEEPER WHEN SHE FACES THEM, PLAYED AT 390x844 AS A NON-OWNER ─────────────────────
// Alex 11-28: "when the player turns and faces the trio of spirits that follow lets make it so they are looking at the keeper
// since this mode is how the player checks em out and feeds them".
// SETUP (stated): 3 bloomed spirits on 3 Spirit Beds (pa Vulnyx, pb Vulnyx, pc Manalotl), all three FOLLOWING
// (ather.spiritFollow.v1), no Mana'mal. Hooks: __ather.tp (moves + turns the keeper), __formation (read-only probe,
// shared/follow-formation.ts: keeper, where each spirit stands, which way each faces (yaw, +z at 0), facing = the check-out mode).
//  1. Boot: the formation holds the 3 spirits.
//  2. Walk 4 m, stop, turn her BACK to the spirits (M259: they roam round her on their own spots, so "behind" is read off where
//     they stand, not assumed): NOT looking at her (out-facing, > 60 deg off her).
//  3. She turns in place to face them (towards the spirits' middle): facing; 0.5 s later each spirit's forward points at her within 15 deg.
//  4. Held: once they have come up and sat in front of her (M271), still within 15 deg.
//  5. She turns away: facing off, they look out again (> 60 deg off); she walks 4 m and all three keep with her (M259 s2: within the
//     30 m roam max and never on her, > 1.2 m; was within 4 m, the M126 heel).
//  6. 0 page errors.
//   npx tsx scripts/m253-face-keeper-check.mts [--url https://ather.games] [--out dir]
import puppeteer from 'puppeteer-core'
import { mkdirSync } from 'fs'
import { dismissStartCard } from './lib/start-card.mts'
const flag = (n: string, d: string) => { const i = process.argv.indexOf(n); return i > 0 ? process.argv[i + 1] : d }
const url = flag('--url', 'https://ather.games').replace(/\/$/, ''), out = flag('--out', '/tmp/m253-face-keeper')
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
type F = { facing?: boolean; keeper: V & { yaw: number }; members: { id: string; kind: string }[]; pos: Record<string, V>; yaw?: Record<string, number> }
const br = await puppeteer.launch({ protocolTimeout: 600000, executablePath: process.env.CHROME ?? '/usr/bin/chromium-browser', args: ['--no-sandbox', '--disable-dev-shm-usage', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--mute-audio'] })
try {
  const p = await (await br.createBrowserContext()).newPage(); await p.setViewport({ width: 390, height: 844, isMobile: true, hasTouch: true })
  const errs: string[] = []; p.on('pageerror', e => errs.push(String(e).slice(0, 200)))
  await p.evaluateOnNewDocument('window.__name = (f) => f')
  await p.goto(`${url}/api/owner`, { waitUntil: 'load', timeout: 60000 })
  ok(!await p.evaluate(() => fetch('/api/owner', { cache: 'no-store' }).then(r => r.json()).then(d => !!d.owner)), '0. a NON-owner keeper')
  await p.evaluateOnNewDocument((s: { pieces: unknown[]; pots: unknown; tut: unknown }) => {
    if (sessionStorage.getItem('m253')) return; sessionStorage.setItem('m253', '1')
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
  await p.goto(`${url}/shimmer/open/ather?hour=14`, { waitUntil: 'load', timeout: 240000 })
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
  // 1. the formation holds the trio
  let f0: F | null = null
  for (let t = 0; t < 60; t++) { f0 = await tpF(K.x, K.z, K.yaw); if (f0 && spirits(f0).length === 3 && spirits(f0).every(id => f0!.pos[id] && f0!.yaw?.[id] !== undefined)) break; await sleep(500) }
  ok(!!f0 && spirits(f0).length === 3 && spirits(f0).every(id => f0!.yaw?.[id] !== undefined), `1. the formation holds the 3 spirits, each with a facing (${f0 ? spirits(f0).join(',') : 'none'}; yaw probe ${f0?.yaw ? 'present' : 'MISSING'})`)

  // 2. walk 4 m (-z, facing -z), stop: behind her, looking out
  /** M259: the yaw whose forward (-sin, -cos) points at (toward = true) or away from the spirits' middle */
  const yawTo = (f: F, toward: boolean) => { const ids = spirits(f).filter(id => f.pos[id]), cx = ids.reduce((a, id) => a + f.pos[id].x, 0) / ids.length - f.keeper.x, cz = ids.reduce((a, id) => a + f.pos[id].z, 0) / ids.length - f.keeper.z
    return toward ? Math.atan2(-cx, -cz) : Math.atan2(cx, cz) }
  await walk({ x: K.x, z: K.z - 4 }, 0); const f1 = (await hold(2000))!
  K = { ...K, yaw: yawTo(f1, false) }; const f2 = (await hold(2500))!
  const e2 = offEye(f2)
  ok(!f2.facing && e2.every(a => a > 60), `2. stopped, her back to them: not the check-out mode, they look out (${fmt(e2)} deg off her)`)
  await shot('a-back-to-them')

  // 3. she turns round in place: 0.5 s
  // the turn and the read in ONE in-page call, timed by the page's own clock (a round trip under swiftshader takes ~0.5 s itself)
  K = { ...K, yaw: yawTo(f2, true) }
  const r3 = await p.evaluate(async (x: number, z: number, yaw: number) => {
    const w = window as any; w.__ather.tp(x, z, yaw); const t0 = performance.now()
    let frames = 0, game = 0, last = t0, run = true   // frames drawn, and the game time the trot saw (its dt is capped at 0.25 s a frame)
    const tick = (n: number) => { frames++; game += Math.min(0.25, (n - last) / 1000); last = n; if (run) requestAnimationFrame(tick) }; requestAnimationFrame(tick)
    // 0.5 s of GAME time (the trot's clock): the swiftshader phone draws ~3 fps, so 0.5 s of wall clock is one or two trot steps;
    // a real phone draws 0.5 s of game in 0.5 s. Read at the first frame past 0.5 s of game time (5 s cap).
    await new Promise<void>(r => { const t = () => { if (game >= 0.5 || performance.now() - t0 > 5000) { run = false; r() } else setTimeout(t, 10) }; t() })
    return { f: JSON.parse(JSON.stringify(w.__formation ?? null)), ms: performance.now() - t0, frames, game }
  }, K.x, K.z, K.yaw) as { f: F; ms: number; frames: number; game: number }
  const f3 = r3.f, e3 = offEye(f3)
  ok(!!f3.facing, '3a. turned round to them: the check-out mode (facing)')
  ok(e3.every(a => a < 15) && r3.game >= 0.5 && r3.game < 0.75, `3b. 0.5 s (game time) after the turn every spirit looks at her within 15 deg (${fmt(e3)}; read at ${r3.ms.toFixed(0)} ms, ${r3.frames} frames, ${(r3.game * 1000).toFixed(0)} ms of game time)`)
  await shot('b-faced')

  // 4. held
  // M271 (11-29): faced and stood ~1.2 s they now walk up and sit 2 m in front of her, so "held" is read once they have sat (a walk up
  // faces where she walks); scripts/m271-face-sit-check.mts checks the sit itself
  let f4 = (await hold(2000))!, e4 = offEye(f4)
  for (let t = 0; t < 40 && !(f4.facing && (f4 as any).sitting && e4.every(a => a < 15)); t++) { f4 = (await hold(500))!; e4 = offEye(f4) }
  ok(!!f4.facing && e4.every(a => a < 15), `4. held while she keeps facing them, sat in front of her (M271) (${fmt(e4)}; sitting ${!!(f4 as any).sitting})`)

  // 5. she turns away, then walks on
  K = { ...K, yaw: yawTo(f4, false) }; const f5 = (await hold(2500))!, e5 = offEye(f5)
  // Alex 11-29 (M271 feel): once sat, turning (or the camera) never frees them: they stay sat facing her until she steps out of the
  // 2 m circle or clicks one. So 5a (was: "they look out again") reads: her facing ends, they stay sat watching her. The look-out
  // after an UNSAT glance is follow-roam.test "faced then turned away".
  ok(!f5.facing && !!(f5 as any).sitting && e5.every(a => a < 25), `5a. turned away while they sit: her facing ends, they stay sat watching her (${fmt(e5)}; sitting ${!!(f5 as any).sitting})`)
  await walk({ x: K.x, z: K.z - 4 }, 0); const f6 = (await hold(3000))!
  const dk = spirits(f6).map(id => Math.hypot(f6.pos[id].x - f6.keeper.x, f6.pos[id].z - f6.keeper.z))
  ok(dk.length === 3 && dk.every(d => d <= 30 && d > 1.2), `5b. she walks 4 m on: all three keep with her, within the 30 m roam and not on her (${fmt(dk)} m from her)`)
  await shot('c-walked-on')

  ok(errs.length === 0, `6. 0 page errors (${errs.length}${errs.length ? ': ' + errs.slice(0, 3).join(' | ') : ''})`)
} finally { await br.close() }
console.log(fails ? `FAIL: ${fails}` : 'ALL PASS')
process.exit(fails ? 1 : 0)
