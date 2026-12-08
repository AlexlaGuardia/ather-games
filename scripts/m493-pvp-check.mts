// ── BETA M493 s5: PvP DAMAGE INSIDE THE CRUCIBLE ONLY (?crucible=1&squads=4, owner) ───────────────────────────────────────────────
// PROD, OWNER (OWNER_KEY: env / .env; the EliteDesk has it in owner.env). One throwaway keeper, no account; saves stubbed (m360).
// PASS =
//   s1 the squads + arena up; 15 bots at full health; the keeper's fight carries the PvP hook and no passive regen
//   s2 the keeper shoots: a squad-mate takes nothing (no friendly fire); a foe bot's skin then health drop (first blow cut 40%), it
//      dies and drops out (down, never stepped again)
//   s3 a foe bot shoots back: the keeper's hp drops; unhurt in the Crucible, half hp stays half (no passive heal)
//   s4 ?crucible=1 alone and the bare URL (the Wilds): no PvP hook, regen as before
//   s5 perf: the bots drawn vs hidden, calls / tris / fps (vs s4: 48.7 fps, +1 call)
//   s6 0 page errors
//   npx tsx scripts/m493-pvp-check.mts [--url https://ather.games] [--out docs/looks/m493-s5-<date>] [--pad 0] [--gl d3d12]
import puppeteer, { type Page, type BrowserContext } from 'puppeteer-core'
import { mkdirSync, existsSync, readFileSync } from 'node:fs'
import { installGameClock, waitFor, waitGameSeconds } from './lib/game-time.mts'
const flag = (n: string, d: string) => { const i = process.argv.indexOf(n); return i > 0 ? process.argv[i + 1] : d }
const url = flag('--url', 'https://ather.games'), out = flag('--out', `docs/looks/m493-s5-${new Date().toISOString().slice(0, 10)}`)
const PAD = Number(flag('--pad', '0')), GL = flag('--gl', 'swiftshader')
const glArgs = GL === 'd3d12' ? ['--use-gl=angle', '--use-angle=gl-egl', '--ignore-gpu-blocklist', '--enable-gpu-rasterization'] : ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader']
const glEnv = GL === 'd3d12' ? { ...process.env, GALLIUM_DRIVER: 'd3d12', LD_LIBRARY_PATH: ['/usr/lib/wsl/lib', process.env.LD_LIBRARY_PATH].filter(Boolean).join(':') } : process.env
const KEY = process.env.OWNER_KEY || (existsSync('.env') ? /OWNER_KEY=(.+)/.exec(readFileSync('.env', 'utf8'))?.[1]?.trim() : undefined)
if (!KEY) { console.log('no OWNER_KEY (env or .env)'); process.exit(2) }
mkdirSync(out, { recursive: true })
const sleep = (ms: number) => new Promise(r => setTimeout(r, ms))
let fails = 0
const ok = (c: unknown, m: string) => { console.log(`${c ? '✓' : '✗'} ${m}`); if (!c) fails++ }
const errs: string[] = []
const br = await puppeteer.launch({ env: glEnv as Record<string, string>, protocolTimeout: 900000, executablePath: process.env.CHROME ?? '/usr/bin/chromium-browser', args: ['--no-sandbox', '--disable-dev-shm-usage', '--mute-audio', ...glArgs, '--disable-background-timer-throttling', '--disable-backgrounding-occluded-windows', '--disable-renderer-backgrounding'] })
const base = { 'open.tutorial.v1': { v: 1, live: false, greg: { welcome: true, moglins: true, spirits: true, wilds: true }, heard: ['otto', 'tess', 'bonn', 'fennel'], gifts: ['grimoire', 'spike', 'pruner', 'seeds', 'bait', 'rinquest'], owned: true } }
async function ctx(owner: boolean): Promise<BrowserContext> {
  const c = await br.createBrowserContext()
  if (owner) { const op = await c.newPage(); await op.goto(`${url}/owner?key=${encodeURIComponent(KEY!)}`, { waitUntil: 'domcontentloaded', timeout: 120000 }); await op.close() }
  return c
}
async function open(c: BrowserContext, tag: string): Promise<Page> {
  const p = await c.newPage()
  await p.setViewport({ width: 1280, height: 800, deviceScaleFactor: 0.5 })
  p.on('pageerror', e => errs.push(`${tag}: ${String(e).slice(0, 180)}`))
  await p.evaluateOnNewDocument('window.__name = (f) => f')
  await p.evaluateOnNewDocument((s: string) => {
    if (location.protocol !== 'https:') return
    { const f = window.fetch.bind(window); window.fetch = (u, i) => ((i?.method ?? 'GET').toUpperCase() !== 'GET' && /save|garden|owner/.test(String(u))) ? Promise.resolve(new Response('{}', { status: 200 })) : f(u, i) }
    if (sessionStorage.getItem('m493')) return; sessionStorage.setItem('m493', '1')
    localStorage.setItem('ather:shimmer:birthRune', 'star')
    for (const [k, v] of Object.entries(JSON.parse(s))) localStorage.setItem(k, typeof v === 'string' ? v : JSON.stringify(v))
  }, JSON.stringify(base))
  const cdp = await p.createCDPSession(); await cdp.send('Emulation.setFocusEmulationEnabled', { enabled: true }).catch(() => {}); await cdp.send('Page.setWebLifecycleState', { state: 'active' }).catch(() => {})
  return p
}
const load = async (p: Page, q: string) => {
  await p.goto(`${url}/shimmer/open/ather?spine=0&hour=13${q}`, { waitUntil: 'load', timeout: 240000 })
  await p.waitForFunction(() => !!(window as any).__ather?.zone && !!(window as any).__ather?.wmNodes, { timeout: 240000, polling: 1000 })
}
const hideCard = (p: Page) => p.evaluate(() => { const hits = [...document.querySelectorAll('div')].filter(d => (d.textContent ?? '').includes('Click to play')); for (const d of hits.filter(d => !hits.some(o => o !== d && d.contains(o)))) (d as HTMLElement).style.visibility = 'hidden' }).catch(() => {})
const tough = (p: Page) => p.evaluate(() => { const k = (window as any).__ather.combat?.()?.keeper; if (k) { k.maxHp = 1e6; k.hp = 1e6 } }).catch(() => {})
const perf = (p: Page, ms = 4000) => p.evaluate((ms: number) => new Promise<{ fps: number; calls: number; tris: number; vis: string }>(res => {
  const w = window as any, C: number[] = [], T: number[] = [], t0 = performance.now(); let n = 0
  const med = (a: number[]) => { const b = [...a].sort((x, y) => x - y); return b.length ? b[b.length >> 1] : -1 }
  const f = () => { n++; const r = (w.__crucibleSquads ?? w.__crucible).info(); C.push(r.calls); T.push(r.tris); if (performance.now() - t0 < ms) requestAnimationFrame(f); else res({ fps: n * 1000 / (performance.now() - t0), calls: med(C), tris: med(T), vis: document.visibilityState }) }
  requestAnimationFrame(f)
}), ms)



type PB = { id: string; squad: number; level: number; x: number; y: number; z: number; down: boolean; hp: number; skin: number }
type Pvp = { shots: number; hits: number; kills: number; maxHp: number; log: { by: string; on: string; raw: number; cost: number; killed: boolean; src: { kind: string; id?: string } }[]; bodies: PB[]; me: { squad: number; level: number; down: boolean } | null }
const pvp = (p: Page) => p.evaluate(() => (window as any).__crucibleSquads?.pvp() ?? null) as Promise<Pvp | null>

// ── s1 up ──
const OW = await ctx(true)
const p = await open(OW, 'owner')
const clk = await installGameClock(p)
await load(p, `&crucible=1&squads=4&pad=${PAD}`)
const up = await waitFor(clk, () => p.evaluate(() => !!(window as any).__crucibleSquads?.pvp && (window as any).__ather.zone() === 'wilds'), { gameS: 60, minRealS: 60, capRealS: 400 })
ok(up.ok, `s1. ?crucible=1&squads=4 as the owner: the squads + arena are up (${up.gameS.toFixed(0)} game s)`)
if (!up.ok) { console.log('errors:', errs); await br.close(); process.exit(1) }
await tough(p); await hideCard(p)
const C = await p.evaluate(() => { const c = (window as any).__crucible; return { y: c.y, pads: c.pads } }) as { y: number; pads: { x: number; z: number; yaw: number; y: number }[] }
const pad = C.pads[PAD]
const P0 = (await pvp(p))!
ok(P0.bodies.length === 15 && P0.bodies.every(b => b.hp === P0.maxHp && !b.down), `s1. 15 bots at full health (${P0.maxHp})`)
// combat-layer wires the hook on its first frame with the arena (the arena is set in an effect after the squads mount)
await waitFor(clk, () => p.evaluate(() => typeof (window as any).__ather.combat()?.pvp?.round === 'function'), { gameS: 10, capRealS: 120 })
const hooked = await p.evaluate(() => { const c = (window as any).__ather.combat(); return { pvp: typeof c.pvp?.round === 'function', noRegen: !!c.noRegen } })
ok(hooked.pvp && hooked.noRegen, `s1. the keeper's fight carries the Crucible's PvP hook (${hooked.pvp}) and no passive regen (${hooked.noRegen})`)

// ── s2 the keeper shoots a bot: its skin + hp drop, it dies, it drops out ──
const foe = P0.bodies.find(b => b.squad !== P0.me!.squad)!
const mate = P0.bodies.find(b => b.squad === P0.me!.squad)!
// stand on the pad facing out; the foe held 12 m in front (graybox floor, clear line), every other bot far off on its own pad
const fx = Math.sin(pad.yaw), fz = Math.cos(pad.yaw)
await p.evaluate((x: number, z: number, yw: number, y: number) => { const a = (window as any).__ather; a.tp(x, z, yw, y); a.look(yw, -0.05) }, pad.x, pad.z, pad.yaw, C.y + 0.1)
await waitGameSeconds(clk, 2)
const feet = await p.evaluate(() => { const c = (window as any).__ather.combat(); return c.keeper.at ? { x: c.keeper.at.x, z: c.keeper.at.z } : null }) as { x: number; z: number } | null
const K = feet ?? { x: pad.x, z: pad.z }
const tx = K.x + fx * 12, tz = K.z + fz * 12
// the friendly check first (no foe placed yet): a squad-mate 12 m in front takes nothing from my round
await p.evaluate((id: string, x: number, y: number, z: number) => { const s = (window as any).__crucibleSquads; s.hold(id, 9999); s.place(id, x, y, z) }, mate.id, tx + fz * 3, C.y, tz - fx * 3)
// a round from my eye at a target: pushed onto my own fight's rounds (the trigger needs a pointer lock automation lacks; the round's
// flight, wall/ground clip and the PvP hook are the game's own code)
const shoot = (x: number, z: number) => p.evaluate((x: number, z: number, y: number) => {
  const c = (window as any).__ather.combat(), k = c.keeper.at, e = { x: k.x, y: y + 1.55, z: k.z }
  const dx = x - e.x, dy = (y + 1.0) - e.y, dz = z - e.z, L = Math.hypot(dx, dy, dz), v = 120
  c.rounds.push({ x: e.x, y: e.y, z: e.z, vx: dx / L * v, vy: dy / L * v, vz: dz / L * v, life: 1, dmg: c.gun.damage, crit: c.gun.crit, from: { ...e }, gun: c.gun.id })
  return c.gun.id
}, x, z, C.y)
const gun = await shoot(tx + fz * 3, tz - fx * 3)
await waitGameSeconds(clk, 1)
const Pm = (await pvp(p))!, m1 = Pm.bodies.find(b => b.id === mate.id)!
ok(m1.hp === Pm.maxHp && m1.skin === mate.skin && !Pm.log.some(l => l.by === 'keeper' && l.on === mate.id), `s2. no friendly fire: a round at my own squad-mate takes nothing (hp ${m1.hp}, skin ${m1.skin})`)
// my whole squad far off (their own shots at the foe must not be read as mine), then the foe 12 m in front
for (const b of P0.bodies.filter(b => b.squad === P0.me!.squad)) await p.evaluate((id: string) => { const s = (window as any).__crucibleSquads; s.hold(id, 9999); s.place(id, 1e5, -999, 1e5) }, b.id)
await p.evaluate((id: string, x: number, y: number, z: number) => { const s = (window as any).__crucibleSquads; s.hold(id, 9999); s.place(id, x, y, z) }, foe.id, tx, C.y, tz)
await shoot(tx, tz)
await waitGameSeconds(clk, 1)
const P1 = (await pvp(p))!, f1 = P1.bodies.find(b => b.id === foe.id)!
const firstHit = P1.log.find(l => l.on === foe.id && l.by === 'keeper')
ok(!!firstHit && P1.log.filter(l => l.on === foe.id).every(l => l.by === 'keeper') && (f1.skin < foe.skin || f1.hp < foe.hp), `s2. my ${gun} round hits ${foe.id}: skin ${foe.skin} -> ${f1.skin.toFixed(1)}, hp ${foe.hp} -> ${f1.hp.toFixed(1)}`)
if (firstHit) ok(Math.abs(firstHit.cost - firstHit.raw * 0.6) < 1e-6, `s2. its skin held: the blow cut 40% (raw ${firstHit.raw.toFixed(2)} -> ${firstHit.cost.toFixed(2)})`)
await hideCard(p); await p.screenshot({ path: `${out}/a-foe-hit.png` })
let sawHpDrop = false
const dead = await waitFor(clk, async () => {
  await shoot(tx, tz)
  const s = (await pvp(p))!, f = s.bodies.find(b => b.id === foe.id)!
  if (f.hp < s.maxHp) sawHpDrop = true
  return f.down
}, { gameS: 60, capRealS: 600 })
const P2 = (await pvp(p))!, f2 = P2.bodies.find(b => b.id === foe.id)!
ok(sawHpDrop, `s2. past its skin its health drops`)
ok(dead.ok && f2.down && f2.hp === 0 && P2.kills >= 1, `s2. ${foe.id} dies in ${dead.gameS.toFixed(1)} game s (hp ${f2.hp}, down ${f2.down}, kills ${P2.kills})`)
const xyz = { x: f2.x, z: f2.z }
await waitGameSeconds(clk, 3)
const P3 = (await pvp(p))!, f3 = P3.bodies.find(b => b.id === foe.id)!
ok(f3.down && f3.x === xyz.x && f3.z === xyz.z, `s2. it dropped out: stays down, never stepped again`)
await hideCard(p); await p.screenshot({ path: `${out}/b-foe-down.png` })

// ── s3 a bot hits the keeper ──
{
  const foe2 = P3.bodies.find(b => b.squad !== P0.me!.squad && !b.down && b.id !== foe.id)!
  await p.evaluate((id: string, x: number, y: number, z: number) => { const s = (window as any).__crucibleSquads; s.hold(id, 9999); s.place(id, x, y, z) }, foe2.id, tx, C.y, tz)
  const hp0 = await p.evaluate(() => (window as any).__ather.combat().keeper.hp) as number
  const r = await waitFor(clk, () => p.evaluate((h: number) => (window as any).__ather.combat().keeper.hp < h, hp0), { gameS: 20, capRealS: 400 })
  const hp1 = await p.evaluate(() => (window as any).__ather.combat().keeper.hp) as number
  const S = (await pvp(p))!
  ok(r.ok && hp1 < hp0, `s3. ${foe2.id} shoots back: the keeper's hp ${hp0} -> ${hp1} in ${r.gameS.toFixed(1)} game s (${S.shots} bot shots, ${S.hits} hits)`)
  // no regen in the Crucible: unhurt for 8 game s (the foe gone), hp stays
  await p.evaluate((id: string) => (window as any).__crucibleSquads.place(id, 1e5, -999, 1e5), foe2.id)
  // and my own squad-mates far off too: a mate's mend is a heal by rule (not passive), so it must not be the one we read
  for (const b of P0.bodies.filter(b => b.squad === P0.me!.squad)) await p.evaluate((id: string) => { const s = (window as any).__crucibleSquads; s.hold(id, 9999); s.place(id, 1e5, -999, 1e5) }, b.id)
  await p.evaluate(() => { const k = (window as any).__ather.combat().keeper; k.hp = k.maxHp * 0.5 })
  await waitGameSeconds(clk, 10)
  const k2 = await p.evaluate(() => { const k = (window as any).__ather.combat().keeper; return { hp: k.hp, max: k.maxHp, since: k.sinceHurt } }) as { hp: number; max: number; since: number }
  ok(k2.hp <= k2.max * 0.5 + 1e-6, `s3. no passive heal in the Crucible: half hp stays half after ${k2.since.toFixed(0)} s unhurt (${(k2.hp / k2.max * 100).toFixed(1)}%)`)
}

// ── s5 perf vs s4 (same page, pad pose, the bots drawn vs hidden) ──
{
  await p.evaluate((x: number, z: number, yw: number, y: number) => { const a = (window as any).__ather; a.tp(x, z, yw, y); a.look(yw, -0.12) }, pad.x, pad.z, pad.yaw, C.y + 0.1)
  await sleep(2500)
  const on: Awaited<ReturnType<typeof perf>>[] = [], off: Awaited<ReturnType<typeof perf>>[] = []
  for (let k = 0; k < 3; k++) for (const v of [true, false]) { await p.evaluate((v: boolean) => (window as any).__crucibleSquads.show(v), v); await sleep(800); (v ? on : off).push(await perf(p)) }
  await p.evaluate(() => (window as any).__crucibleSquads.show(true))
  const md = (a: number[]) => { const b = [...a].sort((x, y) => x - y); return b[b.length >> 1] }
  const A = { fps: md(on.map(r => r.fps)), calls: md(on.map(r => r.calls)), tris: md(on.map(r => r.tris)) }, B = { fps: md(off.map(r => r.fps)), calls: md(off.map(r => r.calls)), tris: md(off.map(r => r.tris)) }
  console.log(`  READING s5 [${GL}] pad ${PAD}: BOTS DRAWN ${A.fps.toFixed(1)} fps, ${A.calls} calls, ${A.tris} tris | HIDDEN ${B.fps.toFixed(1)} fps, ${B.calls} calls, ${B.tris} tris (visibility ${on[0].vis}) | s4: 48.7 fps hidden, +1 call / +900 tris`)
  ok(on[0].vis === 'visible' && A.calls > 0 && A.calls - B.calls <= 2, `s5. perf: the bots cost ${A.calls - B.calls} calls, ${A.tris - B.tris} tris`)
}
await p.close()

// ── s4 NO PvP outside the Crucible's squads: ?crucible=1 alone, and the bare URL (the Wilds) ──
{
  const c = await ctx(true), g = await open(c, 'owner-noflag'), gc = await installGameClock(g)
  await load(g, `&crucible=1&pad=${PAD}`)
  const r = await waitFor(gc, () => g.evaluate(() => !!(window as any).__crucible && !!(window as any).__ather.combat), { gameS: 60, minRealS: 60, capRealS: 400 })
  await waitGameSeconds(gc, 3)
  const a = await g.evaluate(() => { const c = (window as any).__ather.combat(); return { pvp: !!c.pvp, noRegen: !!c.noRegen, squads: !!(window as any).__crucibleSquads } })
  ok(r.ok && !a.pvp && !a.noRegen && !a.squads, `s4. ?crucible=1 without &squads: no PvP hook (${a.pvp}), regen as before (${!a.noRegen})`)
  await load(g, '')
  await waitFor(gc, () => g.evaluate(() => !!(window as any).__ather.combat), { gameS: 60, minRealS: 30, capRealS: 400 })
  await waitGameSeconds(gc, 3)
  await g.evaluate(() => { const k = (window as any).__ather.combat().keeper; k.hp = k.maxHp * 0.5; k.sinceHurt = 99 })
  await waitGameSeconds(gc, 4)
  const w = await g.evaluate(() => { const c = (window as any).__ather.combat(); return { pvp: !!c.pvp, noRegen: !!c.noRegen, c: !!(window as any).__crucible, hp: c.keeper.hp / c.keeper.maxHp } })
  ok(!w.c && !w.pvp && !w.noRegen, `s4. the Wilds (bare URL): no Crucible (${w.c}), no PvP hook (${w.pvp})`)
  ok(w.hp > 0.5, `s4. the Wilds still regen (half -> ${(w.hp * 100).toFixed(1)}%)`)
  await g.close()
}
ok(errs.length === 0, `s6. no page errors${errs.length ? ': ' + errs.slice(0, 4).join(' | ') : ''}`)
await br.close()
console.log(fails ? `FAIL (${fails})` : 'PASS')
process.exit(fails ? 1 : 0)
