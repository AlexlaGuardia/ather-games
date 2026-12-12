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
// s14 (Alex 12-12 + Magii's brief puppet-guards.md; the meaning of t1 + g1 changed with the rework):
//   a0 AUTO-DRAW: the keeper arrives in the Crucible with the primary drawn (stance 'weapon')
//   t1 NO RED anywhere: the turn cue's colours, the Three, the suits, the stands, the chips, the rounds (s13c's ember turn is gone)
//   g1 the Three are figures (not capsules), one mesh each, in colour; 14 grey suits stand on stands, asleep while the guards hold
//   w1 THE TURN = suits WAKE: none awake before/at the turn, the first wakes >= 1.4 game s after it, a woken suit steps off its stand
//      and fires (a drawn round from a suit), they wake one by one (not all at once)
//   p1 WEAPONS: the Three + the suits carry the player's guns (RANGE_GUNS ids), sigils none; a suit's round is grey, the Three's amber
//   f1 HIT FLAKE: my keeper's REAL rounds (aimed + mouse) on Seren flake her colour toward grey (the material's flake uniform) + chips
//   shots -> docs/looks/m493-s14-<date>/ (OPEN them): s14b + s-close-<id>, w-wake-1..5 (the clip mid-motion), w-suit-waking, w2-suit-awake, g-guard-fires-close, s-three-stance, f-hit-flake + the s13/s13c set
//   npx tsx scripts/m493-throne-check.mts [--url https://ather.games] [--out docs/looks/m493-s13-2026-12-12] [--gl d3d12]
import puppeteer, { type Page, type BrowserContext } from 'puppeteer-core'
import sharp from 'sharp'
import { mkdirSync, existsSync, readFileSync } from 'node:fs'
import { installGameClock, waitFor, waitGameSeconds, walkUntilNoProgress } from './lib/game-time.mts'
import { dismissStartCard } from './lib/start-card.mts'
const flag = (n: string, d: string) => { const i = process.argv.indexOf(n); return i > 0 ? process.argv[i + 1] : d }
const url = flag('--url', 'https://ather.games'), out = flag('--out', `docs/looks/m493-s14b-${new Date().toISOString().slice(0, 10)}`)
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
// s14 t1: a colour reads RED (a mood light) when red clearly leads both green and blue
const hexRgb = (h: string) => { const m = /^#?([0-9a-f]{6})$/i.exec(h.trim()); if (!m) return null; const n = parseInt(m[1], 16); return [n >> 16 & 255, n >> 8 & 255, n & 255] }
const cssRgb = (c: string) => { const m = /rgba?\(([^)]+)\)/.exec(c); return m ? m[1].split(',').slice(0, 3).map(v => parseFloat(v)) : hexRgb(c) }
const isRed = (rgb: number[] | null) => !!rgb && rgb[0] > 90 && rgb[0] > 1.45 * rgb[1] && rgb[0] > 1.45 * rgb[2]
const GUN_IDS = ['repeater', 'spitter', 'backbone', 'roar', 'lance', 'charred-rifle', 'twins']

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
{ const st = await p.evaluate(() => (window as any).__ather.stance?.()?.kind ?? null)
  ok(st === 'weapon', `a0. AUTO-DRAW: the keeper arrives in the Crucible with the primary drawn (stance ${st})`) }
// h1 THE CRUCIBLE'S OWN HUD (review s13 (2)): none of the Ather's kit; health = the keeper's real hp (not god mode)
{ await waitGameSeconds(clk, 1); const h = await hudRead(p)
  ok(!h.hotbar && !h.clock && !h.casts && !h.firewall && !h.grey && !h.grimoire, `h1. no Ather HUD in the Crucible: hotbar ${h.hotbar}, day clock ${h.clock}, cast plates ${h.casts}, Firewall ${h.firewall}, Grey matter ${h.grey}, Grimoire ${h.grimoire} (status "${h.status.slice(0, 80)}")`)
  ok(h.hp !== null && h.maxHp !== null && h.maxHp <= 1000 && h.hp > 0 && h.vitals === String(Math.round(h.hp)), `h1. health shown = the keeper's real hp: HUD "${h.vitals}", keeper ${h.hp} / ${h.maxHp}`) }
const C = await p.evaluate(() => { const c = (window as any).__crucible; return { y: c.y, floors: c.floors, ve: c.vaultEntrance } }) as { y: number; floors: Floor[]; ve: { x: number; y: number; z: number } }
const TY = C.floors[2].y
const t0 = await sq(p)
const seren = t0.guards.find((g: any) => g.id === 'seren')
ok(t0.drawn === 3 && t0.guards.map((g: any) => g.name).join() === 'Cade,Seren,Wren' && t0.guards.every((g: any) => g.y > TY + 0.5) && t0.mode === 'hold',
  `g1. three guards drawn on their plinths: ${t0.guards.map((g: any) => `${g.name} y${(g.y - TY).toFixed(1)}`).join(', ')}, mode ${t0.mode}`)
ok(t0.guards.every((g: any) => g.tris >= 100) && new Set(t0.guards.map((g: any) => g.tris)).size === 3, `g1. the Three are three distinct figures (not capsules): tris ${t0.guards.map((g: any) => g.tris).join(' / ')}`)
// s14b g1b: the figures ARE the sprites lane's glbs (not s14's placeholder boxes): loaded from public/open/guards/, the scene's guards carry the
// glb's 'hand-r' node with a player gun hung on it, the hall's suits are the suit glb baked per gun, the wake clip merged whole
{ const want = ['seren', 'cade', 'wren', 'suit'].map(id => `/open/guards/${id}.glb`), m = t0.models
  ok(!!m && m.loaded && want.every(u => m.urls.includes(u)) && m.sceneGuards.length === 3 && m.sceneGuards.every(Boolean) && !m.placeholders,
    `g1b. the Three + the suits are the glbs: ${m?.urls.join(' ')}; hand-r in scene ${m?.sceneGuards}; placeholder suits ${m?.placeholders}`)
  ok(t0.guards.every((g: any) => g.node === `m493-guard-${g.id}` && /^gun:/.test(g.gunProp ?? '') && g.tris > 1000),
    `g1b. each guard holds its gun on the glb's hand: ${t0.guards.map((g: any) => `${g.name} ${g.gunProp} ${g.tris} tris`).join(', ')}`)
  ok(m.suitMeshes.reduce((a: number, q: any) => a + q.count, 0) === 14 && m.suitMeshes.every((q: any) => q.tris > 1000) && m.wakeClip?.name === 'wake' && m.wakeClip.duration > 1,
    `g1b. the suits: ${m.suitMeshes.map((q: any) => `${q.gun} x${q.count} (${q.tris} tris)`).join(', ')}; wake clip ${m.wakeClip?.name} ${m.wakeClip?.duration?.toFixed(2)} s`)
  // the Three are IN COLOUR (never grey: the brief): each figure's garment reads saturated
  const satOf = (h: string) => { const c = hexRgb(h)!; const mx = Math.max(...c), mn = Math.min(...c); return mx === 0 ? 0 : (mx - mn) / mx }
  // (run 1 used sat > 0.2, a number of mine: Wren's wrap is dark olive by the brief ("armour that does not catch light"), sat 0.19. The rule is
  // "colour, not the construct grey": each garment clearly more saturated than the suits' own grey plate)
  ok(t0.cols.figures.length === 3 && t0.cols.figures.every((h: string) => satOf(h) > satOf(t0.cols.suit) + 0.1), `g1b. the Three in colour (not the grey ${t0.cols.suit}, sat ${satOf(t0.cols.suit).toFixed(2)}): ${t0.cols.figures.map((h: string) => `${h} sat ${satOf(h).toFixed(2)}`).join(', ')}`) }
ok(t0.suits.length === 14 && t0.suitsDrawn === 14 && t0.suits.every((u: any) => u.phase === 'asleep') && t0.suits.filter((u: any) => u.wakeIn !== null).length >= 2,
  `g1. ${t0.suits.length} suits of grey armour on their stands, all asleep while the guards hold (${t0.suits.filter((u: any) => u.wakeIn !== null).length} will wake)`)
// p1 WEAPONS: the player's guns, no sigils
ok(t0.guards.every((g: any) => GUN_IDS.includes(g.gun) && g.sigils === null) && t0.suits.every((u: any) => GUN_IDS.includes(u.gun) && u.sigils === null) && new Set(t0.suits.map((u: any) => u.gun)).size >= 4,
  `p1. the Three (${t0.guards.map((g: any) => `${g.name} ${g.gun}`).join(', ')}) + the suits (${[...new Set(t0.suits.map((u: any) => u.gun))].join(' / ')}) carry player guns, sigils none`)
{ const s = hexRgb(t0.cols.roundSuit)!, th = hexRgb(t0.cols.roundThree)!
  ok(Math.max(...s) - Math.min(...s) < 12 && th[0] > th[1] && th[1] > th[2] && th[0] - th[2] > 120, `p1. a suit's round trails no colour (${t0.cols.roundSuit}); the Three's the amber placeholder (${t0.cols.roundThree})`) }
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
// s14: real health, kept up while the guards fire on a keeper standing among them (healed to its own max under 60%, never god mode)
await p.evaluate(() => { const w = window as any; clearInterval(w.__heal); w.__heal = setInterval(() => { const k = w.__ather.combat?.()?.keeper; if (k && k.hp < k.maxHp * 0.6) k.hp = k.maxHp }, 150) })
// s14 g-guard-fires-close + s-three-stance: a foe in front of Seren's plinth, the camera 11 m off her: a Guard firing up close
{ const pvc = await p.evaluate(() => (window as any).__crucibleSquads.pvp()) as any
  const fc = pvc.bodies.find((b: any) => b.squad !== mySq && !b.down && b.id !== foe.id)
  if (fc) await p.evaluate((id: string, x: number, y: number, z: number) => { const s = (window as any).__crucibleSquads; s.hold(id); s.place(id, x, y, z) }, fc.id, seren.post.x + 0.5, TY, seren.post.z + 4)
  // s14b (review s14: the 11 m tracer barely read): the camera 6.7 m off Seren's side, the foe 8 m in front of her: the whole round is in frame
  // (run 1: the camera 6.7 m off was nearer than the foe at 8 m, so Seren fired at MY keeper, the camera: the foe now 4 m off her, the camera 7.6 m)
  const cx = seren.post.x + 6.5, cz = seren.post.z + 4
  await p.evaluate((x: number, y: number, z: number, yw: number) => { const a = (window as any).__ather; a.tp(x, z, yw, y); a.pin(true); a.look(yw, -0.12) }, cx, TY + 2.4, cz, yawTo(cx, cz, seren.post.x + 0.3, seren.post.z + 2))
  await tough(); await waitGameSeconds(clk, 1.5); await hideCard(p)
  // only a round fired by a Guard within 10 m of the camera that LANDED (flash, tracer and impact all drawn; run 1: Cade's Roar from 23 m was caught first)
  const live = await waitFor(clk, () => p.evaluate((cx: number, cz: number) => { const s = (window as any).__crucibleSquads, t = s.throne(), f = t.fx[t.fx.length - 1]
    if ((t.drawnShots ?? 0) > 0 && f && f.gi >= 0 && f.hit && t.now - f.at < 0.25 && Math.hypot(t.guards[f.gi].x - cx, t.guards[f.gi].z - cz) < 10 && Math.hypot(f.x1 - cx, f.z1 - cz) > 3 && (t.aims[f.gi]?.w ?? 0) >= 0.9) {
      s.fxFreeze(true); (window as any).__frozen = { f, aim: t.aims[f.gi] }; return true } return false }, cx, cz), { gameS: 90, minRealS: 10, capRealS: 600 })
  await sleep(1500)
  // s14c (s14b red: fx[last] read AFTER the freeze was a later round): assert on the round captured AT the freeze
  const t = await sq(p), fr = await p.evaluate(() => (window as any).__frozen ?? null) as any, last = fr?.f, g = last && last.gi >= 0 ? t.guards[last.gi] : null
  const aimNow = g ? t.aims[last.gi] : null
  const d = g ? Math.hypot(g.x - cx, g.z - cz) : -1
  if (live.ok) { await p.screenshot({ path: `${out}/g-guard-fires-close.jpg`, type: 'jpeg', quality: 82 }); console.log(`  shot g-guard-fires-close.jpg (${g?.name} ${g?.gun} at ${d.toFixed(1)} m)`) }
  // s14c (2) THE AIM: the Guard firing has its gun up and on the body it fires at (the barrel within 8 deg + the recoil's kick of its target)
  ok(!!aimNow && aimNow.w >= 0.9 && aimNow.err !== null && aimNow.err < 8 + aimNow.kick, `a2. ${g?.name ?? '-'} aims as it fires: gun up (w ${aimNow?.w}), barrel ${aimNow?.err} deg off its target (< 8 + recoil ${aimNow?.kick})`)
  ok(t.fxNear.min >= 3.2 && t.transparentNear.length === 0, `a1. no round's box within 3.2 m of the camera (nearest ${Number(t.fxNear.min).toFixed(2)} m of ${t.fxNear.n} boxes), no see-through mesh by it (${JSON.stringify(t.transparentNear)})`)
  ok(live.ok && d > 0 && d < 10 && !!last?.hit && Math.hypot(last.x1 - cx, last.z1 - cz) > 3, `p1. a Guard's round (landed: ${last?.hit}, on a body ${last ? Math.hypot(last.x1 - cx, last.z1 - cz).toFixed(1) : '-'} m from the camera) drawn at < 10 m from the camera (${g?.name ?? '-'} with the ${g?.gun ?? '-'}, ${d.toFixed(1)} m)`)
  await p.evaluate(() => { (window as any).__crucibleSquads.fxFreeze(false); (window as any).__ather.pin(false) })
  if (fc) await p.evaluate((id: string) => (window as any).__crucibleSquads.down(id), fc.id) }
await tough()
await shot(seren.post.x + 3, TY + 2.2, seren.post.z + 12, yawTo(seren.post.x + 3, seren.post.z + 12, seren.post.x, seren.post.z), -0.05, 's-three-stance.jpg')
// s14b: each of the Three close (4.5 m in front of its plinth, a little to the side), the glb in its stance
for (const g of (await sq(p)).guards as any[]) {
  const gx = g.post.x + 1.2, gz = g.post.z + 4.3
  await shot(gx, g.y + 1.5, gz, yawTo(gx, gz, g.post.x, g.post.z), -0.1, `s-close-${g.id}.jpg`)
}
// f1 THE HIT FLAKE: my keeper's REAL rounds (the drawn gun, aimed, mouse held) on Seren on her plinth: her colour flakes toward grey
{ const fx = seren.post.x, fz = seren.post.z + 8, yw = yawTo(fx, fz, seren.post.x, seren.post.z)
  await p.evaluate((x: number, z: number, y: number, w: number) => { const a = (window as any).__ather; a.tp(x, z, w, y); a.pin(true) }, fx, fz, TY + 0.3, yw)
  await tough(); await waitGameSeconds(clk, 1); await hideCard(p)
  const st0 = await p.evaluate(() => (window as any).__ather.stance?.()?.kind ?? null)
  if (st0 !== 'weapon') { await p.keyboard.down('KeyR'); await sleep(80); await p.keyboard.up('KeyR'); await waitGameSeconds(clk, 1) }
  const s0 = (await sq(p)).struck
  let pitchHit: number | null = null
  for (const pt of [0.03, 0.0, 0.06, -0.03, 0.1, 0.14, -0.07, 0.18]) {
    await p.evaluate((w: number, q: number) => (window as any).__ather.look(w, q), yw, pt)
    const b = (await sq(p)).struck
    await p.mouse.move(640, 400); await p.mouse.down(); await waitGameSeconds(clk, 1.2); await p.mouse.up(); await waitGameSeconds(clk, 0.6)
    await tough()
    if ((await sq(p)).struck > b) { pitchHit = pt; break }
  }
  if (pitchHit !== null) { await p.mouse.down(); await waitGameSeconds(clk, 3); await p.mouse.up() }   // a few more rounds: the flake builds
  // the side view of her, and the chips of the next hit frozen in the air
  const t = await sq(p), sr = t.guards.find((g: any) => g.id === 'seren')
  // s14b: the figure's grey is now WOUNDS where the rounds landed (sprites s3 addHit), so the material reads coverage, one wound per hit
  ok(pitchHit !== null && sr.hitsTaken > 0 && sr.flake > 0 && sr.wounds === sr.hitsTaken && sr.shown > 0 && t.struck > s0,
    `f1. my keeper's real rounds on Seren (pitch ${pitchHit}): ${sr.hitsTaken} hits, ${sr.wounds} wounds grown on the glb, ${(sr.shown * 100).toFixed(1)}% of her surface grey, stance ${st0}`)
  const cx = seren.post.x + 5, cz = seren.post.z + 6
  await p.evaluate((x: number, y: number, z: number, w: number) => { const a = (window as any).__ather; a.tp(x, z, w, y); a.look(w, -0.1) }, cx, TY + 2.2, cz, yawTo(cx, cz, seren.post.x, seren.post.z))
  await waitGameSeconds(clk, 1)
  const c1 = (await sq(p)).struck
  await p.evaluate((x: number, y: number, z: number) => (window as any).__crucibleSquads.strike(x, y, z + 6, x, y, z - 6), seren.post.x, TY + 2.2, seren.post.z)   // one more (probe) round for the chips
  await p.evaluate(() => (window as any).__crucibleSquads.fxFreeze(true)); await sleep(1200); await hideCard(p)
  const t2 = await sq(p)
  await p.screenshot({ path: `${out}/f-hit-flake.jpg`, type: 'jpeg', quality: 82 }); console.log(`  shot f-hit-flake.jpg (flake ${(t2.guards[1].flake * 100).toFixed(0)}%)`)
  ok(t2.struck > c1 && t2.chips > 0, `f1. a hit throws grey chips (${t2.chips} flying, colour ${t2.cols.chip})`)
  await p.evaluate(() => { (window as any).__crucibleSquads.fxFreeze(false); (window as any).__ather.pin(false) }) }
// (run 2: clearing the heal here let the hunters take my keeper to 0 at the b shot, 'out', and the wake leg read a decided match: it stays on to the wake leg's end)
// s14: one foe body of another squad kept OFF the Throne (held in the Vault's antechamber): the field must keep 2+ squads through the wake leg
// (run 1: the guards + suits wore every other squad down, the match ended 'last team standing' and the suits stopped waking)
{ const pvk = await p.evaluate(() => (window as any).__crucibleSquads.pvp()) as any
  const keep = pvk.bodies.find((b: any) => b.squad !== mySq && !b.down && b.id !== foe.id)
  if (keep) await p.evaluate((id: string, x: number, y: number, z: number) => { const s = (window as any).__crucibleSquads; s.hold(id, 3600); s.place(id, x, y, z) }, keep.id, C.ve.x + 2, C.ve.y, C.ve.z - 1) }   // in the Vault's antechamber: no guard hunts there, no floor drains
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
  ok(t.cue && cue === 'the guards turn' && /Pyramid Zero · Throne · the guards turn/.test(st), `t1. the turn's cue: screen "${cue}", status "${st.slice(0, 60)}"`)
  const cueCss = await p.evaluate(() => { const d = document.querySelector('[data-cru-cue="turn"]') as HTMLElement | null; if (!d) return null; const c = getComputedStyle(d); return [c.color, c.backgroundColor, c.outlineColor] }) as string[] | null
  const all: [string, number[] | null][] = [...(cueCss ?? []).map(c => ['cue ' + c, cssRgb(c)] as [string, number[] | null]),
    ...[t.cols.suit, t.cols.stand, t.cols.chip, t.cols.roundSuit, t.cols.roundThree].map(h => [h, hexRgb(h)] as [string, number[] | null])]
  const red = all.filter(([, v]) => isRed(v))
  ok(!!cueCss && red.length === 0 && t.guards.every((g: any) => g.flake === 0 || g.flake > 0), `t1. NO RED anywhere at the turn (${all.length} colours read${red.length ? ': RED ' + red.map(r => r[0]).join(', ') : ''})`)
  ok(t.suits.every((u: any) => u.wokeAt === null), `w1. at the turn itself no suit has woken yet`) }
// w1 THE SUITS WAKE (s14), straight after the turn (run 3: by +14 s the hunters had decided the match every run, and a decided match wakes no more suits): one with a wake time still ahead; the camera 7 m in front of its stand; shoot it waking, then awake
{ const heal = await p.evaluate(() => { const w = window as any; clearInterval(w.__heal); w.__heal = setInterval(() => { const k = w.__ather.combat?.()?.keeper; if (k) w.__minHp = Math.min(w.__minHp ?? 1e9, k.hp); if (k && k.hp < k.maxHp * 0.6) k.hp = k.maxHp }, 100); return true })
  ok((await sq(p)).mode === 'turned', `w0. the match still on at the wake leg (mode ${(await sq(p)).mode}, standing ${JSON.stringify((await sq(p)).standing)})`)
  const t = await sq(p), since = t.now - t.turnedAt
  const ahead = t.suits.filter((u: any) => u.wakeIn !== null && u.wokeAt === null && u.wakeIn > since + 2).sort((a: any, b: any) => a.wakeIn - b.wakeIn)
  const u0 = ahead[0]
  if (!u0) ok(false, `w1. a suit still to wake (${since.toFixed(1)} s after the turn: ${t.suits.filter((u: any) => u.wokeAt !== null).length} woke)`)
  else {
    const toC = Math.sign(seren.post.x - u0.stand.x) || 1   // the suit faces the hall's centre line: stand on that side of it
    const fx2 = u0.stand.x + toC * 5, fz2 = u0.stand.z + 2.5
    await p.evaluate((x: number, y: number, z: number, w: number) => { const a = (window as any).__ather; a.tp(x, z, w, y); a.pin(true); a.look(w, -0.08) }, fx2, TY + 2.0, fz2, yawTo(fx2, fz2, u0.stand.x, u0.stand.z))
    await hideCard(p)
    const r = await waitFor(clk, () => p.evaluate((i: number) => { const s = (window as any).__crucibleSquads, u = s.throne().suits[i]; return u.phase !== 'asleep' }, u0.i), { gameS: 120, minRealS: 10, capRealS: 900 })   // the match clock steps dt <= 0.1 a frame: at the edesk's fps it runs slower than the game clock
    const wk = (await sq(p)).models.waking
    await p.screenshot({ path: `${out}/w-suit-waking.jpg`, type: 'jpeg', quality: 82 }); console.log(`  shot w-suit-waking.jpg (suit ${u0.i} ${u0.gun}, live clip ${JSON.stringify(wk)})`)
    ok(wk.some((w: any) => w.suit === u0.i && w.clipT >= 0), `w1. the waking suit plays the glb's own wake clip (${JSON.stringify(wk)})`)
    const t1 = await sq(p), woke = t1.suits.filter((u: any) => u.wokeAt !== null)
    ok(r.ok && woke.length >= 1 && woke.every((u: any) => u.wokeAt - t1.turnedAt >= 1.4), `w1. the suits wake AFTER the final round starts: ${woke.map((u: any) => '+' + (u.wokeAt - t1.turnedAt).toFixed(1)).join(' ')} s (suit ${u0.i} phase ${t1.suits[u0.i].phase})`)
    ok(woke.length < t1.suits.filter((u: any) => u.wakeIn !== null).length && t1.suits.some((u: any) => u.phase === 'asleep'), `w1. at random, one by one: ${woke.length} awake of ${t1.suits.length}, the rest still on their stands`)
    const r2 = await waitFor(clk, () => p.evaluate((i: number) => { const s = (window as any).__crucibleSquads, t = s.throne(), u = t.suits[i]; return u.phase === 'awake' && Math.hypot(u.x - u.stand.x, u.z - u.stand.z) > 1 }, u0.i), { gameS: 30, minRealS: 6, capRealS: 400 })
    // s14c run 1: 'a suit round within 0.4 s' never caught one at the edesk's fps: freeze the moment a suit tracer is drawn ON the screen
    const rf = await waitFor(clk, () => p.evaluate(() => { const s = (window as any).__crucibleSquads, t = s.throne(); if (t.suitTracer && !t.suitTracer.off && t.suitTracer.d > 4) { s.fxFreeze(true); return true } return false }), { gameS: 40, minRealS: 10, capRealS: 500 })
    await sleep(1200); await hideCard(p)
    await p.screenshot({ path: `${out}/w2-suit-awake.jpg`, type: 'jpeg', quality: 82 }); console.log('  shot w2-suit-awake.jpg')
    const t2 = await sq(p), u2 = t2.suits[u0.i]
    ok(r2.ok, `w1. a woken suit steps off its stand (${Math.hypot(u2.x - u2.stand.x, u2.z - u2.stand.z).toFixed(1)} m off, ${u2.phase})`)
    // s14c (3) A SUIT ROUND IS SEEN: the middle of its tracer on the screen (probe), the pixels there: a pale core against a dark ink edge
    { const st = t2.suitTracer; let px: any = null
      if (st && !st.off) { const R = 6, x0 = Math.max(0, st.x - R), y0 = Math.max(0, st.y - R)
        const buf = await p.screenshot({ type: 'png', clip: { x: x0, y: y0, width: 2 * R + 1, height: 2 * R + 1 } }) as Buffer
        const { data } = await sharp(buf).removeAlpha().raw().toBuffer({ resolveWithObject: true })
        let hi = 0, lo = 255; for (let i = 0; i < data.length; i += 3) { const l = (data[i] + data[i + 1] + data[i + 2]) / 3; hi = Math.max(hi, l); lo = Math.min(lo, l) }
        px = { hi: Math.round(hi), lo: Math.round(lo), at: [st.x, st.y], d: st.d } }
      ok(!!px && px.hi >= 205 && px.hi - px.lo >= 110, `a3. a suit's round is SEEN: at its tracer on screen ${JSON.stringify(px)} (pale core >= 205, ink contrast >= 110), colour ${t2.cols.roundSuit}`) }
    ok(t2.fxNear.min >= 3.2 && t2.transparentNear.length === 0, `a1. suit fire: no round's box within 3.2 m of the camera (nearest ${Number(t2.fxNear.min).toFixed(2)} m), no see-through mesh (${JSON.stringify(t2.transparentNear)})`)
    ok(t2.suitAims.length > 0 && t2.suitAims.every((a: any) => a.err < 10), `a2. awake suits face their targets, guns up (${JSON.stringify(t2.suitAims.slice(0, 5))})`)
    ok(t2.fxSi.some((si: number) => si >= 0), `p1. a woken suit fires its (sigil-free) gun: a drawn round (${t2.fxSi.filter((si: number) => si >= 0).length} suit rounds kept; frozen for the shot ${rf.ok})`)
    await p.evaluate(() => { (window as any).__crucibleSquads.fxFreeze(false); (window as any).__ather.pin(false) })
    // s14b: the wake MID-MOTION, frame by frame: the same suit held at k of its clip (wakeShow, automation only), the camera where it watched
    // s14c (review s14b: the suit sat at the frame's left edge): the camera 4.5 m out in front of the stand, 1.5 m aside, on the suit's mid-step
    const wx = u0.stand.x + toC * 4.5, wz = u0.stand.z + 1.5, mx = u0.stand.x + toC * 0.5
    await p.evaluate((x: number, y: number, z: number, w: number) => { const a = (window as any).__ather; a.tp(x, z, w, y); a.pin(true); a.look(w, -0.1) }, wx, TY + 0.3, wz, yawTo(wx, wz, mx, u0.stand.z))
    const seen: number[] = [], nears: number[] = [], trans: string[] = []
    for (const [n, k] of [[1, 0.3], [2, 0.5], [3, 0.65], [4, 0.8], [5, 0.95]] as const) {
      await p.evaluate((i: number, k: number) => (window as any).__crucibleSquads.wakeShow(i, k), u0.i, k); await waitGameSeconds(clk, 0.5); await sleep(1500); await hideCard(p)
      const ws = (await sq(p)).models.waking.find((w: any) => w.suit === u0.i)
      if (ws) seen.push(ws.clipT)
      { const tq = await sq(p); nears.push(tq.fxNear.min); trans.push(...tq.transparentNear) }
      await p.screenshot({ path: `${out}/w-wake-${n}.jpg`, type: 'jpeg', quality: 82 }); console.log(`  shot w-wake-${n}.jpg (k ${k}, clip t ${ws?.clipT})`)
    }
    await p.evaluate(() => (window as any).__crucibleSquads.wakeShow(null))
    ok(seen.length === 5 && seen.every((t, j) => j === 0 || t > seen[j - 1]), `w1. the wake shot mid-motion: clip times ${seen.join(' / ')} s`)
    ok(nears.every(n => n >= 3.2) && trans.length === 0, `a1. wake frames: no round's box within 3.2 m of the camera (${nears.map(n => Number(n).toFixed(1)).join(' / ')} m), no see-through mesh (${JSON.stringify(trans)})`)
    await p.evaluate(() => (window as any).__ather.pin(false))
  }
  void heal }   // s14c (s14b g4 red: the match was decided against my keeper once the heal stopped): the check-only heal runs to the end
const hT = await hpOf(p)
await p.evaluate(() => { (window as any).__minHp = 1e9 })   // s14c: the heal runs to the end, so g3 reads the LOWEST hp since here (a blow landed), not the hp now
// s1 a drawn round within 10 game s of the turn (the hunters close on my keeper, 52 m off, at 3.4 m/s, range 28 m)
{ const r = await waitFor(clk, () => p.evaluate(() => { const t = (window as any).__crucibleSquads.throne(); return (t.drawnShots ?? 0) > 0 && t.fx.some((f: any) => f.at >= t.turnedAt) }), { gameS: 10, minRealS: 10, capRealS: 300 })
  const t = await sq(p)
  ok(r.ok, `s1. a turned guard's round is drawn within 10 game s of the turn (${t.fx.filter((f: any) => f.at >= t.turnedAt).map((f: any) => (f.at - t.turnedAt).toFixed(1)).join(', ')} s after)`) }
// the hunt: wait for the first blow, then heal (real health: the keeper must not fall and leave the Crucible)
await waitFor(clk, () => p.evaluate(() => (window as any).__minHp as number).then(h => hT !== null && h < hT), { gameS: 8, minRealS: 8, capRealS: 300 })
await waitGameSeconds(clk, 1)
{ const t = await sq(p), h = await p.evaluate(() => (window as any).__minHp as number)
  const moved = t.guards.map((g: any) => Math.hypot(g.x - g.post.x, g.z - g.post.z))
  ok(moved.every((d: number) => d > 3) && t.guards.every((g: any) => Math.abs(g.y - TY) < 0.01), `g3. turned guards left their plinths onto the floor (${moved.map((d: number) => d.toFixed(1)).join(' / ')} m)`)
  ok(h !== null && hT !== null && h < hT, `g3. they hunt my keeper too, far from the plinths (hp ${hT} -> lowest ${h})`)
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
await p.keyboard.down('KeyW'); await waitGameSeconds(clk, 4); await p.keyboard.up('KeyW')   // s14: 4 s (run 1212 s14-1 at 6 s ran 25.6 m and up onto a prop, 2.45 m)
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
  const r = await g.evaluate(() => { const w = window as any; let n = -1; w.__ather?.scene?.()?.traverse?.((o: any) => { if (o.name === 'm493-suits') n = o.count }); return { sq: !!w.__crucibleSquads, mesh: n } })
  ok(!r.sq && r.mesh === -1, `g6. ?crucible=1 without squads: no Throne, no guards, no suits mesh ${JSON.stringify(r)}`)
  await g.close()
}
ok(errs.length === 0, `g7. no page errors${errs.length ? ': ' + errs.slice(0, 4).join(' | ') : ''}`)
await br.close()
console.log(fails ? `FAIL (${fails})` : 'PASS')
process.exit(fails ? 1 : 0)
