// ── BETA M493 s13: THE THRONE: the Three Puppet Guards, their turn, the last squad, the wooden door (solo, owner: ?crucible=1&squads=4&pad=0) ──
// PROD, OWNER (OWNER_KEY: env / .env; the EliteDesk has it in owner.env). One throwaway keeper, saves stubbed (m360 pattern).
// PASS =
//   g1 three guards drawn ON the three plinths (Cade, Seren, Wren), holding; the wooden door shut + solid
//   g2 HOLD: a foe set by Seren's plinth is worn down; the guards never leave their plinths; my keeper far from them is not fired on
//   g3 THE TURN: the clock past the Throne's time with 2+ squads: they turn, leave the plinths onto the floor, and hunt my keeper too
//   g4 THE END: every other squad out -> my squad the winner, status 'last squad standing', the door opens (not solid), guards stand down
//   g5 a real walk (W held) through the open door into the Vault
//   g6 control ?crucible=1 without squads: no Throne, no guards   g7 0 page errors
// s13c (review s13 FAIL): REAL health (the keeper is healed to its own max, never a god-mode 1e6), and
//   h1 the Crucible's HUD only: no Ather hotbar, day clock, cast plates (Q Firewall), Grey matter / Grimoire pills; health shown = the keeper's real hp
//   s1 the guards' rounds are DRAWN (the shot mesh has live rounds while they fire), a drawn round within 10 game s of the turn
//   t1 the turn's cue: 'the guards turn' (lark 12-12b row 4) on screen + on the status line; before it, 'guards turn in m:ss'; turned guards go ember
//   g4 the result word is lark 12-12b row 1: 'last team standing'
//   shots -> docs/looks/m493-s13c-<date>/ (OPEN them): d-guard-mid-shot, t-turn-cue, h-full-hud + the s13 four
//   npx tsx scripts/m493-throne-check.mts [--url https://ather.games] [--out docs/looks/m493-s13-2026-12-12] [--gl d3d12]
import puppeteer, { type Page, type BrowserContext } from 'puppeteer-core'
import { mkdirSync, existsSync, readFileSync } from 'node:fs'
import { installGameClock, waitFor, waitGameSeconds, walkUntilNoProgress } from './lib/game-time.mts'
import { dismissStartCard } from './lib/start-card.mts'
const flag = (n: string, d: string) => { const i = process.argv.indexOf(n); return i > 0 ? process.argv[i + 1] : d }
const url = flag('--url', 'https://ather.games'), out = flag('--out', `docs/looks/m493-s13c-${new Date().toISOString().slice(0, 10)}`)
const GL = flag('--gl', 'swiftshader')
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
    // every 'zone' message line ever drawn, stamped with whether the Crucible was up (the observer outlives the line's ttl)
    const seen: { text: string; crucible: boolean }[] = []; (window as any).__zoneSays = seen
    const scan = () => { for (const d of document.querySelectorAll('[data-say="zone"]')) { const t = (d.textContent ?? '').trim(), cu = !!(window as any).__crucible; if (t && !seen.some(s => s.text === t && s.crucible === cu)) seen.push({ text: t, crucible: cu }) } }
    setInterval(scan, 100)
    if (sessionStorage.getItem('m493a')) return; sessionStorage.setItem('m493a', '1')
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
const hideCard = (p: Page) => dismissStartCard(p)
const status = (p: Page) => p.evaluate(() => document.querySelector('[data-hud="status"]')?.textContent ?? '') as Promise<string>
const hasMini = (p: Page) => p.evaluate(() => !!document.querySelector('canvas[data-map="mini"]')) as Promise<boolean>
const yawTo = (fx: number, fz: number, tx: number, tz: number) => Math.atan2(-(tx - fx), -(tz - fz))
const BIOME = /infected|cleared|meadow|wilds|thicket|marsh|grove|camp/i
// s13c h1: the Ather HUD nodes that must not stand in the Crucible, and the health the HUD shows vs the keeper's own
const hudRead = (p: Page) => p.evaluate(() => {
  const k = (window as any).__ather.combat?.()?.keeper, st = document.querySelector('[data-hud="status"]')?.textContent ?? ''
  return { hotbar: !!document.querySelector('[data-hud="hotbar"]'), clock: !!document.querySelector('[data-hud="clock"]'), casts: !!document.querySelector('[data-hud="casts"]'),
    firewall: /firewall/i.test(document.body.innerText), grey: /grey matter/i.test(st), grimoire: /grimoire/i.test(st), status: st,
    vitals: [...document.querySelectorAll('[data-hud="vitals"] span.tabular-nums')].pop()?.textContent?.trim() ?? null, hp: k?.hp ?? null, maxHp: k?.maxHp ?? null }
}) as Promise<{ hotbar: boolean; clock: boolean; casts: boolean; firewall: boolean; grey: boolean; grimoire: boolean; status: string; vitals: string | null; hp: number | null; maxHp: number | null }>
const cueText = (p: Page) => p.evaluate(() => document.querySelector('[data-cru-cue="turn"]')?.textContent ?? '') as Promise<string>
const ATHER_TOAST = /wilds|burrfolk|camp|settlement|moglin|infected|cleared|fair|lingston/i
type Floor = { level: number; y: number; x0: number; x1: number; z0: number; z1: number }


const sq = (p: Page) => p.evaluate(() => (window as any).__crucibleSquads?.throne?.() ?? null) as Promise<any>
const clockOf = (p: Page) => p.evaluate(() => (window as any).__crucibleSquads?.clock?.() ?? null) as Promise<any>
const hpOf = (p: Page) => p.evaluate(() => (window as any).__ather.combat?.()?.keeper?.hp ?? null) as Promise<number | null>
const meshCount = (p: Page, name: string) => p.evaluate((n: string) => { let c = -1; (window as any).__ather?.scene?.()?.traverse?.((o: any) => { if (o.name === n) c = o.count }); return c }, name) as Promise<number>

const OW = await ctx()
const p = await open(OW, 'owner')
const clk = await installGameClock(p)
await load(p, '&crucible=1&squads=4&pad=0')
const shot = async (x: number, y: number, z: number, yaw: number, pitch: number, file: string) => {
  await p.evaluate((x: number, y: number, z: number, yw: number, pt: number) => { const a = (window as any).__ather; a.tp(x, z, yw, y); a.pin(true); a.look(yw, pt) }, x, y, z, yaw, pitch)
  await waitGameSeconds(clk, 2); await sleep(2500); await hideCard(p); await p.screenshot({ path: `${out}/${file}`, type: 'jpeg', quality: 82 })
  console.log(`  shot ${file}`)
  await p.evaluate(() => (window as any).__ather.pin(false))
}
const up = await waitFor(clk, () => p.evaluate(() => !!(window as any).__crucibleSquads?.throne?.()), { gameS: 60, minRealS: 60, capRealS: 400 })
ok(up.ok, `g0. the Crucible + squads + Throne are up (${up.gameS.toFixed(0)} game s)`)
if (!up.ok) { console.log('errors:', errs); await br.close(); process.exit(1) }
await waitGameSeconds(clk, 4); await hideCard(p)
// h1 THE CRUCIBLE'S OWN HUD (review s13 (2)): none of the Ather's kit; health = the keeper's real hp (not god mode)
{ await waitGameSeconds(clk, 1); const h = await hudRead(p)
  ok(!h.hotbar && !h.clock && !h.casts && !h.firewall && !h.grey && !h.grimoire, `h1. no Ather HUD in the Crucible: hotbar ${h.hotbar}, day clock ${h.clock}, cast plates ${h.casts}, Firewall ${h.firewall}, Grey matter ${h.grey}, Grimoire ${h.grimoire} (status "${h.status.slice(0, 80)}")`)
  ok(h.hp !== null && h.maxHp !== null && h.maxHp <= 1000 && h.hp > 0 && h.vitals === String(Math.round(h.hp)), `h1. health shown = the keeper's real hp: HUD "${h.vitals}", keeper ${h.hp} / ${h.maxHp}`) }
const C = await p.evaluate(() => { const c = (window as any).__crucible; return { y: c.y, floors: c.floors, ve: c.vaultEntrance } }) as { y: number; floors: Floor[]; ve: { x: number; y: number; z: number } }
const TY = C.floors[2].y
const t0 = await sq(p)
const seren = t0.guards.find((g: any) => g.id === 'seren')
ok(t0.drawn === 3 && t0.guards.map((g: any) => g.name).join() === 'Cade,Seren,Wren' && t0.guards.every((g: any) => g.y > TY + 0.5) && t0.mode === 'hold',
  `g1. three guards drawn on their plinths: ${t0.guards.map((g: any) => `${g.name} y${(g.y - TY).toFixed(1)}`).join(', ')}, mode ${t0.mode}, mesh ${await meshCount(p, 'm493-guards')}`)
// the wooden door, solid while shut (a box query across the doorway between the antechamber and the Vault)
const doorAt = () => p.evaluate((v: any) => (window as any).__crucible.at(v.x, v.y + 3, v.z - 4, 1.6), C.ve) as Promise<string[]>
ok((await doorAt()).includes('vaultdoor') && !t0.doorOpen, `g1. the wooden door is shut + solid`)
await shot(C.ve.x + 3, C.ve.y + 1.7, C.ve.z + 3, yawTo(C.ve.x + 3, C.ve.z + 3, C.ve.x, C.ve.z - 30), 0.02, 'c0-door-shut.jpg')
// keeper onto the Throne, well clear of every plinth (the guards hold: they must not fire on it)
const kx = seren.post.x + 40, kz = seren.post.z - 34
// s13c: REAL health: a heal to the keeper's own max between legs (never the s13 god mode: review s13 'health 999914')
const tough = () => p.evaluate(() => { const k = (window as any).__ather.combat?.()?.keeper; if (k) k.hp = k.maxHp })
await p.evaluate((x: number, z: number, y: number) => (window as any).__ather.tp(x, z, 0, y), kx, kz, TY + 0.3)
await tough(); await waitGameSeconds(clk, 2)
const pv = await p.evaluate(() => (window as any).__crucibleSquads.pvp()) as any
const mySq = pv.me.squad
// g2 HOLD: a foe held by Seren's plinth is worn down; the guards never leave their plinths
const foe = pv.bodies.find((b: any) => b.squad !== mySq && !b.down)
await p.evaluate((id: string, x: number, y: number, z: number) => { const s = (window as any).__crucibleSquads; s.hold(id); s.place(id, x, y, z) }, foe.id, seren.post.x + 2, TY, seren.post.z - 8)
// the body's floor is read by the squads' brain from its route; set it on the Throne for the arena
await p.evaluate((id: string) => { const b = (window as any).__crucibleSquads.pvp().bodies.find((o: any) => o.id === id); return b?.level }, foe.id)
const f0 = (await p.evaluate(() => (window as any).__crucibleSquads.pvp().bodies) as any[]).find(b => b.id === foe.id)
const h0 = await hpOf(p)
await waitGameSeconds(clk, 15)
{
  const f1 = (await p.evaluate(() => (window as any).__crucibleSquads.pvp().bodies) as any[]).find(b => b.id === foe.id)
  const t = await sq(p), h1 = await hpOf(p)
  ok(t.mode === 'hold' && t.hits > 0 && (f1.down || f1.hp + f1.skin < f0.hp + f0.skin), `g2. HOLD: the foe by Seren's plinth worn down (hp+skin ${(f0.hp + f0.skin).toFixed(0)} -> ${f1.down ? 'down' : (f1.hp + f1.skin).toFixed(0)}, level ${f1.level}), guard hits ${t.hits}`)
  ok(t.guards.every((g: any) => Math.hypot(g.x - g.post.x, g.z - g.post.z) < 0.01), `g2. holding guards never leave their plinths`)
  ok(h0 === h1, `g2. my keeper ${Math.hypot(kx - seren.post.x, kz - seren.post.z).toFixed(0)} m from the plinths is not fired on (hp ${h0} -> ${h1})`)
  const st = await status(p)
  ok(/Pyramid Zero · Throne · guards turn in \d+:\d\d/.test(st), `t1. before the turn the Throne counts to it (lark 12-12b row 3): "${st.slice(0, 90)}"`)
}
// h-full-hud: the whole Crucible HUD on the Throne (real health), the plinths ahead
await shot(kx, TY + 1.7, kz, yawTo(kx, kz, seren.post.x, seren.post.z), -0.04, 'h-full-hud.jpg')
await tough()
// in front of the plinths (the throne faces +z; the plinths stand before it), looking back at the three and the throne behind them
await shot(seren.post.x + 4, TY + 2.6, seren.post.z + 17, yawTo(seren.post.x + 4, seren.post.z + 17, seren.post.x, seren.post.z - 6), -0.06, 'a-guards-hold-plinths.jpg')
// s1 + d-guard-mid-shot: a fresh foe held by Seren's plinth, the camera off to the side: the rounds are drawn (muzzle, tracer, landing)
{ const pv2 = await p.evaluate(() => (window as any).__crucibleSquads.pvp()) as any
  const foe2 = pv2.bodies.find((b: any) => b.squad !== mySq && !b.down && b.id !== foe.id)
  await p.evaluate((id: string, x: number, y: number, z: number) => { const s = (window as any).__crucibleSquads; s.hold(id); s.place(id, x, y, z) }, foe2.id, seren.post.x + 2, TY, seren.post.z - 8)
  const cx = seren.post.x + 46, cz = seren.post.z - 2   // outside every plinth's ring (run 1212-130149 at +36 was in Wren's: hp 14)
  await p.evaluate((x: number, y: number, z: number, yw: number) => { const a = (window as any).__ather; a.tp(x, z, yw, y); a.pin(true); a.look(yw, -0.08) }, cx, TY + 2.2, cz, yawTo(cx, cz, seren.post.x, seren.post.z - 5))
  await waitGameSeconds(clk, 1.5); await hideCard(p)
  // the moment a round is drawn, hold that moment's rounds on screen (automation: the edesk's screenshot outlasts a 0.45 game s round)
  const live = await waitFor(clk, () => p.evaluate(() => { const s = (window as any).__crucibleSquads; if ((s.throne().drawnShots ?? 0) > 0) { s.fxFreeze(true); return true } return false }), { gameS: 8, minRealS: 8, capRealS: 200 })
  await sleep(1500)
  const t = await sq(p)
  if (live.ok) { await p.screenshot({ path: `${out}/d-guard-mid-shot.jpg`, type: 'jpeg', quality: 82 }); console.log('  shot d-guard-mid-shot.jpg') }
  ok(live.ok && t.drawnShots > 0 && t.fx.length > 0, `s1. a holding guard's round is drawn (${t.drawnShots} live, ${t.fx.length} kept, ${t.shots} fired)`)
  await p.evaluate(() => { (window as any).__crucibleSquads.fxFreeze(false); (window as any).__ather.pin(false) })
  await p.evaluate((id: string) => (window as any).__crucibleSquads.down(id), foe2.id) }
// g3 THE TURN: the clock past the Throne's time (3 floor windows after the glyph); the held foe drops out first, so my keeper is the
// only body on the Throne (the turned guards must come for it)
await p.evaluate((id: string) => (window as any).__crucibleSquads.down(id), foe.id)
await p.evaluate((x: number, z: number, y: number, yw: number) => (window as any).__ather.tp(x, z, yw, y), kx, kz, TY + 0.3, yawTo(kx, kz, seren.post.x, seren.post.z))
await p.evaluate((yw: number) => (window as any).__ather.look(yw, -0.03), yawTo(kx, kz, seren.post.x, seren.post.z))
await tough()
{ const k = await clockOf(p); const G = k.tune.glyphSec, F = k.tune.floorSec
  await p.evaluate((s: number) => (window as any).__crucibleSquads.jump(s), G + 3 * F + 3 - k.elapsed) }
await waitGameSeconds(clk, 1)
{ const t = await sq(p); const k = await clockOf(p)
  ok(t.mode === 'turned' && t.standing.length >= 2 && k.floors[2].phase === 'sealed', `g3. Throne time spent (${k.floors[2].phase}) with squads ${JSON.stringify(t.standing)} standing: the guards turn (${t.mode})`)
  // t1 the turn's cue: on the screen (signed words), on the status line, and on the constructs (ember)
  const cue = await cueText(p), st = await status(p)
  await hideCard(p); await p.screenshot({ path: `${out}/t-turn-cue.jpg`, type: 'jpeg', quality: 82 }); console.log('  shot t-turn-cue.jpg')
  ok(t.cue && cue === 'the guards turn' && /Pyramid Zero · Throne · the guards turn/.test(st) && t.guardCol !== '#4a4845', `t1. the turn's cue: screen "${cue}", status "${st.slice(0, 60)}", guards ${t.guardCol}`) }
const hT = await hpOf(p)
// s1 a drawn round within 10 game s of the turn (the hunters close on my keeper, 52 m off, at 3.4 m/s, range 28 m)
{ const r = await waitFor(clk, () => p.evaluate(() => { const t = (window as any).__crucibleSquads.throne(); return (t.drawnShots ?? 0) > 0 && t.fx.some((f: any) => f.at >= t.turnedAt) }), { gameS: 10, minRealS: 10, capRealS: 300 })
  const t = await sq(p)
  ok(r.ok, `s1. a turned guard's round is drawn within 10 game s of the turn (${t.fx.filter((f: any) => f.at >= t.turnedAt).map((f: any) => (f.at - t.turnedAt).toFixed(1)).join(', ')} s after)`) }
// the hunt: wait for the first blow, then heal (real health: the keeper must not fall and leave the Crucible)
await waitFor(clk, () => hpOf(p).then(h => h !== null && hT !== null && h < hT), { gameS: 8, minRealS: 8, capRealS: 300 })
await waitGameSeconds(clk, 1)
{ const t = await sq(p), h = await hpOf(p)
  const moved = t.guards.map((g: any) => Math.hypot(g.x - g.post.x, g.z - g.post.z))
  ok(moved.every((d: number) => d > 3) && t.guards.every((g: any) => Math.abs(g.y - TY) < 0.01), `g3. turned guards left their plinths onto the floor (${moved.map((d: number) => d.toFixed(1)).join(' / ')} m)`)
  ok(h !== null && hT !== null && h < hT, `g3. they hunt my keeper too, far from the plinths (hp ${hT} -> ${h})`)
  console.log(`  status on the Throne after the turn: "${(await status(p)).slice(0, 90)}"`) }
{ const t = await sq(p); const gx = t.guards.reduce((a: number, g: any) => a + g.x, 0) / 3, gz = t.guards.reduce((a: number, g: any) => a + g.z, 0) / 3
  // a foe held 7 m off the hunters (nearer to them than the camera, 17 m): they fire on it across the view, not on my keeper
  // (run 1212-130149: the hunters shot the camera keeper to 0 during this frame, real health)
  const pv3 = await p.evaluate(() => (window as any).__crucibleSquads.pvp()) as any
  const bait = pv3.bodies.find((b: any) => b.squad !== mySq && !b.down && b.level !== 2)
  if (bait) await p.evaluate((id: string, x: number, y: number, z: number) => { const s = (window as any).__crucibleSquads; s.hold(id); s.place(id, x, y, z) }, bait.id, gx - 7, TY, gz)
  await tough()
  await shot(gx + 10, TY + 3, gz + 14, yawTo(gx + 10, gz + 14, gx - 3, gz), -0.12, 'b-guards-turned.jpg')
  if (bait) await p.evaluate((id: string) => (window as any).__crucibleSquads.down(id), bait.id) }
// g4 THE END: every other squad drops out (automation: as at 0 hp) -> my squad is the last standing
await p.evaluate((x: number, z: number, y: number) => (window as any).__ather.tp(x, z, 0, y), kx, kz, TY + 0.3)
await tough()
await p.evaluate((me: number) => { const s = (window as any).__crucibleSquads; for (const q of [0, 1, 2, 3]) if (q !== me) s.downSquad(q) }, mySq)
await waitGameSeconds(clk, 2)
{ const t = await sq(p), s = await status(p), shots0 = t.shots
  ok(t.winner === mySq && t.mode === 'stood' && t.result === 'won' && t.standing.join() === String(mySq), `g4. one squad left: winner ${t.winner} (mine ${mySq}), mode ${t.mode}, result ${t.result}`)
  ok(/Pyramid Zero · Throne · last team standing/.test(s), `g4. status line (lark 12-12b row 1): "${s.slice(0, 90)}"`)
  ok(t.doorOpen && t.opened === 1 && !(await doorAt()).includes('vaultdoor'), `g4. the wooden door opened (not solid: ${JSON.stringify(await doorAt())})`)
  await waitGameSeconds(clk, 4)
  ok((await sq(p)).shots === shots0, `g4. the guards stood down (shots ${shots0} -> ${(await sq(p)).shots})`) }
// g5 walk through the open door (real walker, W held) toward the Vault's pedestal
await p.evaluate((x: number, z: number, y: number) => (window as any).__ather.tp(x, z, 0, y), C.ve.x, C.ve.z, C.ve.y + 0.3)
await tough(); await waitGameSeconds(clk, 1.5)
await p.evaluate((x: number, z: number) => { const w = window as any; clearInterval(w.__vwalk); w.__vwalk = setInterval(() => { const s = w.__ather.state(); w.__ather.look(Math.atan2(-(x - s.px), -(z - s.pz)), -0.1) }, 33) }, C.ve.x, C.ve.z - 30)
await p.keyboard.down('KeyW'); await waitGameSeconds(clk, 6); await p.keyboard.up('KeyW')
{ const s = await p.evaluate(() => { const w = window as any; clearInterval(w.__vwalk); return w.__ather.state() }) as { px: number; py: number; pz: number }
  // the door plane is 4 m in from the entrance; past it by 4 m+ = through. y: on the Vault floor or on something standing on it (run 1
  // 1212-104054 ended on the pedestal, +1.4 m), never below it
  ok(C.ve.z - s.pz > 8 && s.py > C.ve.y - 0.6 && s.py < C.ve.y + 2, `g5. walked through the open door into the Vault (${(C.ve.z - s.pz).toFixed(1)} m past the entrance, ${(s.py - C.ve.y).toFixed(2)} m over its floor)`) }
await shot(C.ve.x + 3, C.ve.y + 1.7, C.ve.z + 3, yawTo(C.ve.x + 3, C.ve.z + 3, C.ve.x, C.ve.z - 30), 0.02, 'c-door-open-vault.jpg')
await p.close()
// g6 control: the Crucible without squads = no guards, no Throne
{
  const g = await open(OW, 'nosquads'), gc = await installGameClock(g)
  await load(g, '&crucible=1&pad=0')
  await waitFor(gc, () => g.evaluate(() => !!(window as any).__crucible), { gameS: 60, minRealS: 60, capRealS: 400 })
  await waitGameSeconds(gc, 4)
  const r = await g.evaluate(() => { const w = window as any; let n = -1; w.__ather?.scene?.()?.traverse?.((o: any) => { if (o.name === 'm493-guards') n = o.count }); return { sq: !!w.__crucibleSquads, mesh: n } })
  ok(!r.sq && r.mesh === -1, `g6. ?crucible=1 without squads: no Throne, no guards mesh ${JSON.stringify(r)}`)
  await g.close()
}
ok(errs.length === 0, `g7. no page errors${errs.length ? ': ' + errs.slice(0, 4).join(' | ') : ''}`)
await br.close()
console.log(fails ? `FAIL (${fails})` : 'PASS')
process.exit(fails ? 1 : 0)
