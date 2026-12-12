// BETA M554 (Alex 12-11): GREG WALKS THE NEWBORN TO BONN (lark 12-11j, signed). Non-owner, 1280 desktop (EliteDesk). Seeds a
// throwaway keeper at act 4 through the gate (as m549), then the main path: T11 -> THE SPLIT -> What is this place? -> T14 ->
// Lead on. -> the hub to its Bonn send -> Back soon, Greg. Then:
//   A  Greg gets up and walks (moves off his bench); the keeper stays put -> walk-wait, then walk-wait2
//   B  the keeper follows him (set down 4 m behind, FACING him, each poll): walk-1, walk-2 (lark 12-11l), walk-3, walk-4,
//      walk-handoff, each once, in that order, each said with the keeper in range, each line on screen
//   F  (s5) then E at Bonn on her path: her own welcome opens (no second handoff); f-bonn-welcome.png with her line up
//   --legs c (its own run, s3): both C walks start from his BENCH, as in play. s2 restarted them beside Bonn (run 1211-202324):
//      that walk runs Bonn -> his garden -> back to Bonn, so a keeper beside him projected onto the route's END = 45 m+ ahead =
//      let go at once (started, on false, said []). Not a game bug: in play a walk only ever starts at his bench.
//   C1 run-ahead (the first walk): the keeper set down far ahead on his route (Bonn's garden corner) -> Greg lets them go (no wait
//      line, no handoff); he walks home to his bench
//   C2 E at Bonn while Greg walks with you (a second walk from the bench, __gwalk.again()): the keeper hops 12 m ahead of him on
//      his route (stops skipped, he never holds), then, with him 13-24 m off, stands on Bonn's path facing her, E -> Greg's handoff
//      line FIRST, then her welcome opens
//   s7 (walk 8 fixes): W  during the pack walkthrough (W1-W5) Greg's walk is ON and he stands facing the keeper (not seated, not
//      walking), then sets off once it closes, with his set-off cue (a wave before his first step); B also: the handoff comes
//      HANDOFF_AFTER game s after walk-4 (their lines no longer stack); P  7 m off Bonn after the handoff, the prompt is hers (walk 8:
//      `E · talk to Greg`); G  after F, Bonn's talk clicked through: the W6 dial card waits DIAL_SETTLE_S after her talk closes
//   s7b (review): looks only: w shot before I (W1 card, bag shut), a0 his set-off wave, the ARROW read (pill turn vs questTurn at Greg / Bonn), g off the line to her house
//   default --legs ab (A + B), --legs c (C1 + C2)
// Waits count GAME time (scripts/lib/game-time.mts).
//   smalls (12-12, walk 8): N8 live route + Greg keep off her fence, body fits along it; N7 camera clear + LOS at her welcome; N7b a
//   set-down asked inside a solid lands clear; HW the quest pill is down while the W6 card is up.
//   npx tsx scripts/m554-greg-walk-check.mts [--url https://ather.games] [--out docs/looks/m554-s2-2026-12-11]
import puppeteer, { type Page } from 'puppeteer-core'
import { mkdirSync } from 'node:fs'
import { dismissStartCard } from './lib/start-card.mts'
import { passBirthKit } from './lib/birth-kit.mts'
import { installGameClock, waitFor, gameStopwatch } from './lib/game-time.mts'
import { ANSWERS } from '../src/app/shimmer/open/ather/greg-talk'
import { GO_ON } from '../src/app/shimmer/open/ather/spine-greg'
import { GLADE_LINES } from '../src/app/shimmer/open/ather/glade-tutorial-lines'
import { gladeGateHopSpot, gladeKeepers } from '../src/app/shimmer/open/ather/glade-cluster'
import { WALK_LINES, WALK_SPEAKER } from '../src/app/shimmer/open/ather/greg-walk-lines'
import { STOP_R, walkPlan, routeArc, HANDOFF_AFTER, LINE_PAUSE } from '../src/app/shimmer/open/ather/greg-walk'
import { DIAL_SETTLE_S } from '../src/app/shimmer/open/ather/walkthrough'
import { questTurn } from '../src/app/shimmer/open/shared/quest-line'
import { gregWalkPlaces, walkFree, FENCE_CLEAR } from '../src/app/shimmer/open/ather/greg-walk-places'
import { parseGladeLayer, gladeLayerGround, gladeWaterAt } from '../src/app/shimmer/open/ather/glade-layer'
import { setGladePeople } from '../src/app/shimmer/open/ather/glade-people'
import { sceneryPlaced, sceneryBoxes } from '../src/app/shimmer/open/ather/scenery'
import { padGround } from '../src/app/shimmer/open/ather/glade-pads'
import { bodyBlocked } from '../src/app/shimmer/open/ather/obstacles'
import { T11_SCENE, T11, WHERE_ANSWER, T12, SPLIT_MAIN, SPLIT_ASK, T14, STAY, STAY_YES, HUB_OPEN } from '../src/app/shimmer/open/shared/spine-gate-lines'
const flag = (n: string, d: string) => { const i = process.argv.indexOf(n); return i > 0 ? process.argv[i + 1] : d }
const LEGS = flag('--legs', 'ab')
const url = flag('--url', 'https://ather.games').replace(/\/$/, ''), out = flag('--out', 'docs/looks/m554-s2-2026-12-11'); mkdirSync(out, { recursive: true })
const sleep = (ms: number) => new Promise(r => setTimeout(r, ms)); let fails = 0
const ok = (c: boolean, m: string) => { console.log(`${c ? 'PASS' : 'FAIL'} ${m}`); if (!c) fails++ }
const poll = async (f: () => Promise<boolean>, ms: number) => { const t = Date.now(); while (Date.now() - t < ms) { if (await f().catch(() => false)) return true; await sleep(600) } return false }
const errs: string[] = []
// M554 smalls (walk 8 N7/N8): the published Glade layer, read the way the page reads it: her fence's pieces + the placed solids
const LAYER = parseGladeLayer(await (await fetch(`${url}/shimmer/open/glade-edits`, { cache: 'no-store' })).json()); setGladePeople(LAYER.props)
const LAND = gladeLayerGround(LAYER.edits), SC = sceneryPlaced(LAYER.props ?? [], padGround(LAYER.props, LAND), LAND, gladeWaterAt(LAYER))
const FENCES = SC.filter(q => q.k === 'piece:fence').map(q => ({ x: q.x, z: q.z })), SBOX = sceneryBoxes(SC)
const ZG = padGround(LAYER.props, LAND)
const nodeFree = (x: number, z: number) => !bodyBlocked(((x0: number, z0: number, x1: number, z1: number) => SBOX.filter(b => b.x0 < x1 && b.x1 > x0 && b.z0 < z1 && b.z1 > z0)) as any, x, LAND(x, z), z, 0.35)
const fenceD = (pts: readonly { x: number; z: number }[]) => { let m = Infinity; for (let i = 0; i + 1 < pts.length; i++) for (let t = 0; t <= 1; t += 0.02) { const x = pts[i].x + (pts[i + 1].x - pts[i].x) * t, z = pts[i].z + (pts[i + 1].z - pts[i].z) * t; for (const f of FENCES) m = Math.min(m, Math.hypot(f.x - x, f.z - z)) } return m }
console.log(`  (layer: ${FENCES.length} fence pieces, ${SBOX.length} placed solids)`)
// M554 N7 'Move the pad' (Alex 12-12, walk 9 N4 + smalls f-bonn-welcome): Bonn has open ground behind her. From a keeper's eye 2.8 m off
// her, every 30 deg round her where a keeper can stand (0 = towards her road's corner = the side a follower comes in on, 180 = the far
// side the smalls F shot stood on), a +-35 deg fan of rays at eye height round the line to her: the share that meets a placed solid
// within PAD_NFILL m of the eye stays <= PAD_FILL (prod 12-12 before the move: road side 0.33, far side 0.40, worst 1.00 at 270)
{ const PAD_NFILL = 9, PAD_FILL = 0.15, b0 = gladeKeepers().find(k => k.id === 'bonn')!, c0 = gregWalkPlaces().bonnRoad[0], bx = c0.x - b0.x, bz = c0.z - b0.z, bl = Math.hypot(bx, bz)
  const fills: string[] = []; let worst = 0, road = NaN, far = NaN, nv = 0
  for (let deg = 0; deg < 360; deg += 30) { const r = deg * Math.PI / 180, k = { x: b0.x + ((bx * Math.cos(r) - bz * Math.sin(r)) / bl) * 2.8, z: b0.z + ((bx * Math.sin(r) + bz * Math.cos(r)) / bl) * 2.8 }
    if (!nodeFree(k.x, k.z)) { fills.push(`${deg}:wall`); continue }
    const eye = LAND(k.x, k.z) + 1.5, base = Math.atan2(b0.x - k.x, b0.z - k.z); let hit = 0, n = 0
    for (let a = -35; a <= 35; a += 5) { n++; const t = base + a * Math.PI / 180, ux = Math.sin(t), uz = Math.cos(t)
      for (let d = 0.3; d <= PAD_NFILL; d += 0.1) { const x = k.x + ux * d, z = k.z + uz * d; if (SBOX.some(q => x > q.x0 && x < q.x1 && z > q.z0 && z < q.z1 && q.y0 < eye && q.y1 > eye - 0.3)) { hit++; break } } }
    const f = hit / n; nv++; worst = Math.max(worst, f); if (deg === 0) road = f; if (deg === 180) far = f; fills.push(`${deg}:${f.toFixed(2)}`) }
  ok(nv >= 8 && worst <= PAD_FILL, `N7pad: open ground behind Bonn: no solid within ${PAD_NFILL} m fills the frame from any side (worst ${worst.toFixed(2)} <= ${PAD_FILL}, road side ${road.toFixed(2)}, far side ${far.toFixed(2)}; ${fills.join(' ')})`) }
const br = await puppeteer.launch({ protocolTimeout: 600000, executablePath: process.env.CHROME ?? '/usr/bin/chromium-browser', args: ['--no-sandbox', '--disable-dev-shm-usage', '--mute-audio', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--window-size=1280,800'] })
try {
  const p: Page = await (await br.createBrowserContext()).newPage(); await p.setViewport({ width: 1280, height: 800 })
  p.on('pageerror', e => errs.push(String(e).slice(0, 300)))
  const clk = await installGameClock(p)
  const bubble = () => p.evaluate(() => { const b = document.querySelector('[data-talk-bubble]'); if (!b) return null; const sc = b.querySelector('[data-talk-scene]')?.textContent ?? ''; return (b.firstElementChild?.textContent ?? '').slice(sc.length) }) as Promise<string | null>
  const scene = () => p.evaluate(() => document.querySelector('[data-talk-bubble] [data-talk-scene]')?.textContent ?? '') as Promise<string>
  const opts = () => p.evaluate(() => [...document.querySelectorAll<HTMLElement>('[data-talk-option]')].map(e => (e.textContent ?? '').replace(/^›/, '').trim())) as Promise<string[]>
  const pick = async (label: string) => { const r = await p.evaluate((l: string) => { const b = [...document.querySelectorAll<HTMLButtonElement>('[data-talk-option]')].find(e => (e.textContent ?? '').replace(/^›/, '').trim() === l); b?.click(); return !!b }, label); await sleep(800); return r }
  const hear = async (want: string) => { await poll(async () => (await bubble()) === want, 10000); return (await bubble()) ?? '' }
  const S = () => p.evaluate(() => (window as any).__spine?.state())
  const T = () => p.evaluate(() => (window as any).__spine?.target())
  const A = (fn: string, ...args: unknown[]) => p.evaluate((f: string, a: unknown[]) => (window as any).__ather?.[f]?.(...a), fn, args)
  const quest = () => p.evaluate(() => document.querySelector('[data-hud="objective"]')?.textContent ?? '') as Promise<string>
  const beat = async () => String((await p.evaluate(() => (window as any).__tutBeat?.()).catch(() => null))?.beat)
  const lineSeen = new Set<string>()   // every walk line seen on the message line as 'Greg: <line>', sampled each poll AND in each shot
  // s4: a 2nd line can come and go between two polls on the edesk (run 1211-225842: walk-2's 'Every spirit you meet fills a page.' is IN
  // c2's frame but was never sampled). An in-page sampler (every 150 ms, page time) keeps every message line it has seen.
  const markLines = async () => {
    const t = await (p.evaluate(() => { const w = window as any; if (!w.__m554seen) { w.__m554seen = new Set<string>(); setInterval(() => { for (const l of document.body.innerText.split('\n')) w.__m554seen.add(l.trim()) }, 150) } for (const l of document.body.innerText.split('\n')) w.__m554seen.add(l.trim()); return [...w.__m554seen].join('\n') }) as Promise<string>).catch(() => '')
    for (const ls of Object.values(WALK_LINES)) for (const l of ls) if (t.includes(`${WALK_SPEAKER}: ${l}`)) lineSeen.add(l)
  }
  // s4 (hub review of s2's looks): e-handoff was shot under the set-down veil (page.tsx data-veil="fade", #f6f1e4 cream; the edesk lifts
  // it late), and c1's 3 s pre-sleep outlived walk-1's line. Shoot as soon as the veil is fully down (computed opacity 0), not after a
  // blind 3 s; log what was on the message line at the frame so a look can be read against its line.
  const veilUp = () => p.evaluate(() => { const v = document.querySelector('[data-veil="fade"],[data-veil="resume"]'); return !!v && +getComputedStyle(v).opacity > 0.01 }).catch(() => true) as Promise<boolean>
  const shot = async (n: string, veilCapMs = 15000) => {
    const t0 = Date.now(); while (await veilUp() && Date.now() - t0 < veilCapMs) await sleep(250)   // UI settle, not an assert wait
    await sleep(300); await markLines()
    const said = await (p.evaluate(() => document.body.innerText) as Promise<string>).catch(() => '')
    const on = Object.values(WALK_LINES).flat().filter(l => said.includes(`${WALK_SPEAKER}: ${l}`))
    try { await p.screenshot({ path: `${out}/${n}` }) } catch { /* slow frame */ }
    console.log(`  (shot ${n}: veil ${await veilUp() ? 'UP' : 'down'}, lines on screen ${JSON.stringify(on)})`)
  }
  /** the walker's yaw that FACES (tx,tz): forward = (-sin yaw, -cos yaw) (glade-cluster gladeNewbornSpot). s1 used atan2(t - me): it faced AWAY, so the shots missed Greg */
  const faceTo = (x: number, z: number, tx: number, tz: number) => Math.atan2(x - tx, z - tz)
  /** s2 run 1211-194442: page.tsx arrive() DROPS a set-down asked for while the last one's fade still runs (if (fading) return), so
   *  C's set-downs right after B's last one never landed (the keeper stayed in Greg's garden). Set down, then confirm the pose; retry. */
  const setDown = async (x: number, z: number, yaw: number) => {
    for (let i = 0; i < 6; i++) {
      await A('gladeAt', x, z, yaw); await sleep(3000)
      const k = await p.evaluate(() => (window as any).__lanceProbe?.pose() ?? null) as { x: number; z: number } | null
      if (k && Math.hypot(k.x - x, k.z - z) < 1.5) return true
    }
    return false
  }
  /** after again(): wait past the page's 400 ms tick, so __gwalk is the NEW walk's (s1 read the old walk's on: true and passed) */
  const restart = async () => { await p.evaluate(() => (window as any).__gwalk?.again()); await sleep(2500) }
  const why = () => p.evaluate(() => { const w = (window as any).__gwalk; return JSON.stringify({ armed: w?.armed, started: w?.started, sent: w?.was, on: w?.on, panel: !!document.querySelector('[data-talk-bubble],[data-panel]') }) }) as Promise<string>
  // born (a throwaway keeper) -> the spine sends a newborn to the continent; seed act 4 through the gate there
  await p.goto(`${url}/shimmer/open/ather?spine=1&hour=13`, { waitUntil: 'load', timeout: 240000 })
  await dismissStartCard(p).catch(() => false)
  if (await poll(() => p.evaluate(() => !!document.querySelector('[data-panel="birth"]')), 90000)) {
    await sleep(800)
    await p.evaluate(() => { for (const e of document.querySelectorAll<HTMLElement>('button')) if (/^BE BORN/i.test((e.innerText ?? '').trim())) { e.click(); break } })
    await poll(() => p.evaluate(() => !!document.querySelector('[data-creator-done]')), 45000)
    await p.evaluate(() => (document.querySelector('[data-creator-done]') as HTMLElement | null)?.click()).catch(() => {}); await passBirthKit(p, 15000).catch(() => {})
  }
  ok(await poll(async () => /\/shimmer\/open\/continent/.test(p.url()), 120000), `newborn sent to the continent (${p.url()})`)
  await p.waitForFunction(() => !!(window as any).__spine?.state(), { timeout: 240000 }).catch(() => {})
  const seeded = await p.evaluate(() => { let pre: string | null = null; for (let i = 0; i < localStorage.length; i++) { const k = localStorage.key(i)!; if (k.endsWith('open.spine.v1')) pre = k.slice(0, -'open.spine.v1'.length) }
    if (pre === null) return false
    localStorage.setItem(pre + 'open.spine.v1', JSON.stringify({ v: 1, act: 4, done: false, intro: true, runs: 1, best: 30, last: 30, verdict: null, arrived: true, noteRead: true, inspected: true, drove: true, galeHaven: true, hollis: true, gifted: false, told: false, piece: 0, glade: true, split: null }))
    localStorage.setItem(pre + 'open.keeper.name.v1', 'Ash'); return true })
  ok(seeded, 'seeded the throwaway keeper: act 4, through the gate, the split open')
  await p.goto(`${url}/shimmer/open/ather?hour=13`, { waitUntil: 'load', timeout: 240000 })
  await p.waitForFunction(() => !!(window as any).__ather?.zone, { timeout: 240000 }).catch(() => {})
  await dismissStartCard(p).catch(() => false)
  ok(await poll(async () => (await A('zone')) === 'glade', 90000) && (await T()) === 'greg', `in the Glade, marker on Greg (${await A('zone')}, ${await T()})`)
  // M551: dismissStartCard's fallback presses Escape when no canvas takes its click (a slow EliteDesk frame), and that opens Options,
  // which takes every world E (prod run 1211-144844: E 5 m off Greg under the menu did nothing). A player closes the menu: so do we.
  const optsUp = () => p.evaluate(() => /Resume[\s\S]{0,40}Tooltips/.test(document.body.innerText)) as Promise<boolean>
  for (let i = 0; i < 4 && await optsUp(); i++) { console.log('  (Options up after the start card: Esc closes it)'); await p.keyboard.press('Escape'); await sleep(800) }
  // M551: stand where the gate hop lands a keeper (5 m off Greg, facing him) for the whole leg, as walk 6 did
  const hop = gladeGateHopSpot(), G0 = await p.evaluate(() => (window as any).__glade?.greg) as { x: number; z: number } | undefined
  await A('gladeAt', hop.x, hop.z, hop.yaw); await sleep(1500)
  // like a player: press E once his prompt is up (the set-down's veil ignores keys until it lifts, and shows no prompt meanwhile)
  const promptTxt = () => p.evaluate(() => document.querySelector('[data-hud="prompt"],[data-prompt]')?.textContent ?? '') as Promise<string>
  const pressE = async () => { if (await optsUp()) console.log('  (WARN: Options up before E)'); await poll(async () => /Greg/.test(await promptTxt()), 20000); const n0 = await A('near'); await p.keyboard.press('e'); return n0 }
  console.log(`  (set down ${G0 ? Math.hypot(G0.x - hop.x, G0.z - hop.z).toFixed(2) : '?'} m off Greg)`)
  if (!(await poll(async () => (await scene()) === T11_SCENE, 12000))) { await A('open', 'greg'); await poll(async () => (await scene()) === T11_SCENE, 20000) }
  ok((await scene()) === T11_SCENE, 'Greg\'s act-4 talk: T11\'s scene')
  await pick(GO_ON); await hear(T11[0]); await pick(ANSWERS.more); await pick(ANSWERS.more); await pick(WHERE_ANSWER); await pick(ANSWERS.more)
  await hear(T12[1]); ok(await pick(SPLIT_ASK), 'THE SPLIT > What is this place?')
  await hear(T14[0]); await pick(ANSWERS.more); await hear(T14[1]); await pick(ANSWERS.more); await hear(T14[2]); await pick(ANSWERS.more)
  ok((await hear(STAY)) === STAY && await pick(STAY_YES), 'glade:stay > Lead on.')
  ok((await hear(HUB_OPEN)) === HUB_OPEN, 'the hub opener')
  await pick(GLADE_LINES['greg.b1.choice.b'].text)
  const W4 = GLADE_LINES['greg.b1.wilds.4'].text, CH = ['greg.b1.choice.c', 'greg.b1.choice.a'].map(k => GLADE_LINES[k].text)
  let heardW4 = false
  for (let i = 0; i < 40; i++) {
    if ((await bubble()) === W4) heardW4 = true
    const o = await opts()
    if (heardW4 && o.includes(ANSWERS.bye)) break
    const c = o.includes(ANSWERS.more) ? ANSWERS.more : CH.find(x => o.includes(x))
    if (!c) { await sleep(800); continue }
    await pick(c)
  }
  ok(heardW4, `the hub's Bonn send: "${W4}"`)
  const me0 = await p.evaluate(() => { const g = (window as any).__greg; return g ? { x: g.x, z: g.z } : null }) as { x: number; z: number } | null
  await pick(ANSWERS.bye)
  // s7: an in-page sampler (100 ms): each walk id's first GAME time; Greg's set-off wave (walk i 0, nothing said, within 1.5 m of where
  // he stood up, no walk card up); Bonn's talk closing and the W6 card coming (page ms)
  await p.evaluate(() => { const w = window as any; if (w.__m554s7) return; const r: any = w.__m554s7 = { t: {}, cue: false, at0: null, hadBubble: false, bubbleOff: null, dialAt: null }
    setInterval(() => { const gc = w.__gameClock?.().t ?? 0, gw = w.__gwalk, g = w.__greg
      for (const x of gw?.said ?? []) if (!(x.id in r.t)) r.t[x.id] = gc
      if (gw?.on && g && !r.at0) r.at0 = { x: g.x, z: g.z }
      if (g?.walk && r.at0 && g.walk.i === 0 && !g.walk.said.length && g.action === 'wave' && Math.hypot(g.x - r.at0.x, g.z - r.at0.z) < 1.5 && !document.querySelector('[data-walk]')) r.cue = true
      const b = !!document.querySelector('[data-talk-bubble]'); if (r.hadBubble && !b) r.bubbleOff = performance.now(); r.hadBubble = b
      if (r.dialAt === null && document.querySelector('[data-walk="dial"]')) r.dialAt = performance.now() }, 100) })
  const S7 = () => p.evaluate(() => (window as any).__m554s7) as Promise<{ t: Record<string, number>; cue: boolean; bubbleOff: number | null; dialAt: number | null }>
  // s7b (review: the quest arrow's turn was never read): the pill's ▲ turn off the DOM beside the keeper's pose + Greg's spot, the same
  // instant; compared with questTurn() at Greg and at Bonn. Only reads where those two differ by > ARROW_SPLIT say which one it points at.
  const ARROW_SPLIT = 0.35, ARROW_TOL = 0.2, arrowReads: { dom: number; greg: number; bonn: number; text: string }[] = []
  const wrap = (a: number) => { while (a > Math.PI) a -= 2 * Math.PI; while (a < -Math.PI) a += 2 * Math.PI; return a }
  const readArrow = async (tag: string) => {
    const r = await p.evaluate(() => { const o = document.querySelector('[data-hud="objective"]'), sp = o?.querySelector('span') as HTMLElement | null, m = sp?.style.transform.match(/rotate\((-?[\d.e-]+)rad\)/)
      const g = (window as any).__greg, k = (window as any).__lanceProbe?.pose(), w = (window as any).__gwalk
      return { dom: m ? +m[1] : null, text: o?.textContent ?? '', g: g ? { x: g.x, z: g.z } : null, k: k ? { x: k.x, z: k.z, yaw: k.yaw } : null, on: !!w?.on } }).catch(() => null)
    if (!r || r.dom === null || !r.g || !r.k || !r.on) return null
    const b = gladeKeepers().find(x => x.id === 'bonn')!, a = { dom: r.dom, greg: questTurn(r.k, r.g), bonn: questTurn(r.k, b), text: r.text }
    arrowReads.push(a); console.log(`  (arrow ${tag}: dom ${a.dom.toFixed(2)} rad, at Greg ${a.greg.toFixed(2)}, at Bonn ${a.bonn.toFixed(2)}, "${a.text}")`); return a
  }
  // M351 W1-W5 (the pack walkthrough) owns the screen right after Greg's send: a player does it, then walks; Greg waits for it
  if (await poll(() => p.evaluate(() => !!document.querySelector('[data-walk]')), 8000)) {
    const click = (sel: string) => p.evaluate((q: string) => { const e = document.querySelector(q) as HTMLElement | null; e?.click(); return !!e }, sel)
    if (LEGS !== 'c') {   // s7b (review): s7 shot this with the bag open, which blurs the world: shoot it first with W1's small card, Greg up
      await waitFor(clk, () => p.evaluate(() => { const g = (window as any).__greg; return g?.pose === 'stand' && g?.action === 'idle' }), { gameS: 10, capRealS: 120 })
      await shot('w-greg-waits-under-pack.png')
    }
    await p.keyboard.press('KeyI'); await sleep(1500)
    if (LEGS !== 'c') {   // s7 (walk 8 N1): under the lock he is up and waiting for you, not on his bench
      const ok1 = await poll(async () => { const w = await p.evaluate(() => { const g = (window as any).__greg, gw = (window as any).__gwalk; return { on: !!gw?.on, pose: g?.pose, action: g?.action, card: !!document.querySelector('[data-walk]') } }); return w.on && w.pose === 'stand' && w.action === 'idle' && w.card }, 15000)
      const w = await p.evaluate(() => { const g = (window as any).__greg, gw = (window as any).__gwalk; return { on: !!gw?.on, pose: g?.pose, action: g?.action, said: (gw?.said ?? []).length, card: !!document.querySelector('[data-walk]') } })
      ok(ok1 && w.said === 0, `W: under the pack walkthrough Greg's walk is on and he stands waiting (no line): ${JSON.stringify(w)}`)
    }
    await click('[data-walk-advance]'); await sleep(1000)
    await click('[data-pack-tab="journal"]'); await sleep(1000)
    await click('[data-walk-advance]'); await sleep(1000)
    await click('[data-entry="first-steps"]'); await sleep(1000)
    for (let i = 0; i < 4 && await p.evaluate(() => !!document.querySelector('[data-walk]')); i++) { await click('[data-walk-advance]'); await click('[data-entry="first-steps"]'); await sleep(1000) }
    ok(!(await p.evaluate(() => !!document.querySelector('[data-walk]'))), 'the pack walkthrough (W1-W5) done')
    if (LEGS !== 'c') {   // s7b (review): his set-off wave in a frame: shoot the moment he waves (no set-down, so no veil; the hop spot faces him)
      const waving = () => p.evaluate(() => { const g = (window as any).__greg; return !!g?.walk && g.walk.i === 0 && !g.walk.said.length && g.action === 'wave' })
      const t0 = Date.now(); while (!(await waving().catch(() => false)) && Date.now() - t0 < 30000) await sleep(150)   // UI settle for a frame, not an assert (r.cue asserts it)
      if (await waving().catch(() => false)) { try { await p.screenshot({ path: `${out}/a0-greg-wave-sets-off.png` }) } catch { /* slow frame */ }
        console.log(`  (shot a0-greg-wave-sets-off.png: waving at the frame: ${await waving().catch(() => false)})`) } else console.log('  (no wave seen for a0: not shot)')
    }
  }
  // ── the walk
  const GW = () => p.evaluate(() => { const w = (window as any).__gwalk, g = (window as any).__greg; return { started: !!w?.started, on: !!w?.on, said: (w?.said ?? []).map((x: any) => x.id) as string[], greg: g ? { x: g.x, z: g.z, action: g.action, walk: g.walk } : null } })
  const chat = () => p.evaluate(() => document.body.innerText) as Promise<string>
  // M554 c (12-12b stay-beside): the in-page game times Bonn is heard (__gwalk.was: sent goes false) and the walk goes off, and where
  // Greg stood when she was heard; then he must walk AWAY from her (home), not stand at her shoulder for good
  const armLeave = () => p.evaluate(() => { const w = window as any; const r: any = w.__m554leave = { heardAt: null, offAt: null, gAt: null }
    const id = setInterval(() => { const gc = w.__gameClock?.().t ?? 0, gw = w.__gwalk, g = w.__greg
      if (r.heardAt === null && gw && gw.was === false) { r.heardAt = gc; r.gAt = g ? { x: g.x, z: g.z } : null }
      if (r.offAt === null && gw && !gw.on) r.offAt = gc
      if (r.heardAt !== null && r.offAt !== null) clearInterval(id) }, 100) })
  const leaves = async (tag: string, LEAVE_S = 20, AWAY_M = 2) => {
    const b = gladeKeepers().find(k => k.id === 'bonn')!
    const hd = await waitFor(clk, async () => (await p.evaluate(() => (window as any).__m554leave?.heardAt ?? null)) !== null, { gameS: 10, capRealS: 300 })
    const r = await p.evaluate(() => (window as any).__m554leave) as { heardAt: number | null; offAt: number | null; gAt: { x: number; z: number } | null }
    ok(hd.ok && r.heardAt !== null, `${tag}: Bonn heard once her talk is through (sent goes false)`)
    const lag = r.offAt !== null && r.heardAt !== null ? Math.max(0, r.offAt - r.heardAt) : NaN
    ok(r.offAt !== null && lag <= 1.5, `${tag}: the walk is off by the time she is heard (${Number.isNaN(lag) ? 'still on' : `${lag.toFixed(1)} game s after`}, <= 1.5)`)
    const d0 = r.gAt ? Math.hypot(r.gAt.x - b.x, r.gAt.z - b.z) : NaN
    const away = await waitFor(clk, async () => { const g = (await GW()).greg; return !!g && Math.hypot(g.x - b.x, g.z - b.z) >= d0 + AWAY_M }, { gameS: LEAVE_S, capRealS: 900 })
    const g1 = (await GW()).greg, d1 = g1 ? Math.hypot(g1.x - b.x, g1.z - b.z) : NaN
    ok(away.ok, `${tag}: Greg leaves her once she is heard: ${d0.toFixed(1)} -> ${d1.toFixed(1)} m from Bonn in ${away.gameS.toFixed(0)} game s (+${AWAY_M} m within ${LEAVE_S}; ${g1?.action})`)
  }
  ok((await waitFor(clk, async () => (await GW()).on, { gameS: 20, capRealS: 240 })).ok, `M554: Greg starts the walk after Back soon, Greg. (${JSON.stringify(await p.evaluate(() => { const w = (window as any).__gwalk; return w && { armed: w.armed, started: w.started, was: w.was } }))})`)
  if (LEGS !== 'c') {
    const G1 = (await GW()).greg
    ok((await waitFor(clk, async () => { const g = (await GW()).greg; return !!g && !!G1 && Math.hypot(g.x - G1.x, g.z - G1.z) > 5 }, { gameS: 25, capRealS: 400 })).ok, `A: Greg moves off (from ${JSON.stringify(G1 && { x: +G1.x.toFixed(1), z: +G1.z.toFixed(1) })})`)
    const lookAtGreg = async () => { const g = (await GW()).greg; if (g) await A('gladeAt', hop.x, hop.z, faceTo(hop.x, hop.z, g.x, g.z)) }   // the same spot, turned to him
    await lookAtGreg(); await shot('a-greg-sets-off.png'); await readArrow('a shot')
    // A: the keeper stays put (wandered / dawdled): walk-wait, then walk-wait2
    ok((await waitFor(clk, async () => { await readArrow('A'); return (await GW()).said.includes('walk-wait') }, { gameS: 40, capRealS: 600 })).ok, `A: wander -> walk-wait (said ${JSON.stringify((await GW()).said)})`)
    ok((await chat()).includes(`${WALK_SPEAKER}: ${WALK_LINES['walk-wait'][0]}`), `A: the line on screen: "${WALK_SPEAKER}: ${WALK_LINES['walk-wait'][0]}"`)
    ok((await waitFor(clk, async () => { await readArrow('A'); return (await GW()).said.includes('walk-wait2') }, { gameS: 20, capRealS: 400 })).ok, 'A: still away -> walk-wait2')
    { const split = arrowReads.filter(a => Math.abs(wrap(a.greg - a.bonn)) > ARROW_SPLIT), atG = split.filter(a => Math.abs(wrap(a.dom - a.greg)) <= ARROW_TOL)
      ok(split.length >= 3 && atG.length === split.length, `ARROW (s7b): while Greg walks the quest arrow points at HIM, not Bonn: ${atG.length}/${split.length} reads at Greg (of ${arrowReads.length}; text "${arrowReads[0]?.text ?? ''}")`) }
    await shot('b-wait-up.png')   // s4: no turn first: lookAtGreg's set-down veil hid the whole frame (run 1211-225842); a's turn still faces his way
    // B: follow him, set down 4 m behind him each poll (a walking keeper stand-in), to the end of the walk
    const dists: Record<string, number> = {}
    const shotAt: Record<string, string> = { 'walk-1': 'c1-stop1-open-ground.png', 'walk-2': 'c2-stop2-the-book.png', 'walk-3': 'c3-stop3-mist.png', 'walk-4': 'd-stop4-bonn-in-sight.png', 'walk-handoff': 'e-handoff.png' }
    let midShot = false, liveRoute: { x: number; z: number }[] | null = null
    let handAt: { k: { x: number; z: number }; g: { x: number; z: number } } | null = null   // N7 (walk 9 N3): keeper + Greg at the handoff
    const gregNearBonn: { x: number; z: number }[] = []   // N8: Greg's own spots in her garden (his walker, sampled each poll)
    const follow = async () => {
      const w = await GW(); await markLines(); if (!w.greg) return w
      if (!liveRoute) liveRoute = await p.evaluate(() => (window as any).__gwalk?.route ?? null)
      { const b0 = gladeKeepers().find(k => k.id === 'bonn')!; if (Math.hypot(w.greg.x - b0.x, w.greg.z - b0.z) < 30) gregNearBonn.push({ x: w.greg.x, z: w.greg.z }) }
      const k = await p.evaluate(() => (window as any).__lanceProbe?.pose() ?? null) as { x: number; z: number } | null, from = k ?? me0 ?? w.greg
      const dx = from.x - w.greg.x, dz = from.z - w.greg.z, d = Math.hypot(dx, dz) || 1
      // s5: the stop's shot BEFORE this poll's set-down (s4 shot after it: the fresh veil outlived walk-1's line, c1 came out lineless)
      for (const id of w.said) if (shotAt[id] && !(id in dists)) { dists[id] = d; if (id === 'walk-handoff' && k) handAt = { k: { x: k.x, z: k.z }, g: { x: w.greg.x, z: w.greg.z } }; await shot(shotAt[id]) }
      if (d > 5) { const x = w.greg.x + (dx / d) * 4, z = w.greg.z + (dz / d) * 4; await A('gladeAt', x, z, faceTo(x, z, w.greg.x, w.greg.z)) }
      if (!midShot && w.said.includes('walk-1') && !w.said.includes('walk-2')) { midShot = true; await shot('c1b-walking-with-greg.png') }
      return w
    }
    // smalls 12-12b: past the handoff the walk stays ON (Greg at her shoulder until she is heard), so its end = the handoff said and
    // its line's pause run out on GAME time (run 1212-172129 waited on !on and hit the 45 min cap)
    let hsw: ReturnType<typeof gameStopwatch> | null = null
    const fin = await waitFor(clk, async () => { const w = await follow(); if (!w.said.includes('walk-handoff')) return false; if (!w.on) return true
      if (!hsw) { hsw = gameStopwatch(clk); await hsw.start() }; return (await hsw.read()).gameS >= LINE_PAUSE + 1.5 }, { gameS: 260, capRealS: 2700, pollMs: 1500 })
    const said = (await GW()).said
    const stops = said.filter(x => !x.startsWith('walk-wait') && x !== 'walk-setoff')   // walk-setoff = lark 12-12e set-off cue (66936d70b), not a stop
    { const r = await S7(), gap = (r.t['walk-handoff'] ?? NaN) - (r.t['walk-4'] ?? NaN)
      ok(gap >= HANDOFF_AFTER - 0.5, `B (s7): the handoff ${gap.toFixed(1)} game s after walk-4 (>= ${HANDOFF_AFTER}; walk 8: 7)`)
      ok(r.cue, 'A (s7): his set-off cue: a wave at the keeper before his first step, the pack walkthrough closed') }
    ok(fin.ok, `B: the walk ends at Bonn (${fin.gameS.toFixed(0)} game s, ${fin.realS.toFixed(0)} real s)`)
    // N8 (walk 8: his way into her garden ran ON her fence line, the keeper 4 m behind came out on the other side of the rails)
    { const b0 = gladeKeepers().find(k => k.id === 'bonn')!, tail = (liveRoute ?? []).filter(q => Math.hypot(q.x - b0.x, q.z - b0.z) < 40)
      ok(FENCES.length > 0 && tail.length >= 2, `N8: the page's live route read (${liveRoute?.length ?? 0} pts, ${tail.length} within 40 m of Bonn; ${FENCES.length} fence pieces)`)
      const fd = fenceD(tail); ok(fd >= FENCE_CLEAR - 0.05, `N8: his way into her garden keeps off her fence: ${fd.toFixed(2)} m (>= ${FENCE_CLEAR}; walk 8 ~0.1 m)`)
      // run 1212-111925: one 1 m step read 'blocked' because it was asked at the KEEPER's feet height (by Bonn), not that step's ground
      const pts: number[][] = []; for (let i = 0; i + 1 < tail.length; i++) { const L = Math.hypot(tail[i + 1].x - tail[i].x, tail[i + 1].z - tail[i].z); for (let d = 0; d < L; d += 1) { const x = tail[i].x + (tail[i + 1].x - tail[i].x) * d / L, z = tail[i].z + (tail[i + 1].z - tail[i].z) * d / L; pts.push([x, z, ZG(x, z) + 0.05]) } }
      // run 1212-115351: the one blocked step was the handoff spot itself, where GREG stands (his capsule is a walker solid): skip his body
      const gNow = (await GW()).greg
      const bad = (await p.evaluate((ps: number[][]) => ps.filter(([x, z, y]) => (window as any).__lanceProbe?.free(x, z, y) === false), pts) as number[][]).filter(([x, z]) => !gNow || Math.hypot(x - gNow.x, z - gNow.z) > 1.0), blocked = bad.length
      if (blocked) console.log(`  (N8 blocked steps: ${JSON.stringify(bad.map(q => q.map(v => +v.toFixed(1))))})`)
      ok(pts.length > 5 && blocked === 0, `N8: a keeper's body fits all along it (${pts.length - blocked}/${pts.length} 1 m steps clear in the game's own walker world)`)
      const gd = gregNearBonn.length ? Math.min(...gregNearBonn.map(g => fenceD([g, g]))) : NaN
      ok(gregNearBonn.length >= 2 && gd >= 1.0, `N8: Greg himself walked clear of the rails (${gregNearBonn.length} samples within 30 m of her, nearest fence ${gd.toFixed(2)} m)`) }
    ok(stops.join() === 'walk-1,walk-2,walk-3,walk-4,walk-handoff', `B: each stop once, in order (walk-1 + walk-2 = lark 12-11l): ${JSON.stringify(said)}`)
    ok(Object.entries(dists).every(([, d]) => d <= STOP_R + 6), `B: each stop said with the keeper near (${JSON.stringify(Object.fromEntries(Object.entries(dists).map(([k, v]) => [k, +v.toFixed(1)])))})`)
    await markLines()
    for (const id of ['walk-1', 'walk-2', 'walk-3', 'walk-4', 'walk-handoff'] as const) ok(said.includes(id) && WALK_LINES[id].every(l => lineSeen.has(l)), `B: ${id} said + every line on screen: "${WALK_LINES[id].map(l => `${l}${lineSeen.has(l) ? '' : ' [NOT SEEN]'}`).join(' ')}"`)
    const bonn = gladeKeepers().find(k => k.id === 'bonn')!, gEnd = (await GW()).greg
    ok(!!gEnd && Math.hypot(gEnd.x - bonn.x, gEnd.z - bonn.z) < 8, `B: Greg handed over beside Bonn (${gEnd ? Math.hypot(gEnd.x - bonn.x, gEnd.z - bonn.z).toFixed(1) : '?'} m)`)
    // N7 (walk 9 N3, Alex 12-12 'Greg stops BESIDE Bonn'): at the handoff Greg stands clear of the keeper's sight line to her
    { const sd = handAt ? (() => { const { k, g } = handAt!, vx = bonn.x - k.x, vz = bonn.z - k.z, t = Math.max(0, Math.min(1, ((g.x - k.x) * vx + (g.z - k.z) * vz) / (vx * vx + vz * vz))); return Math.hypot(k.x + vx * t - g.x, k.z + vz * t - g.z) })() : NaN
      ok(sd >= 0.8 && (handAt ? Math.hypot(handAt.g.x - bonn.x, handAt.g.z - bonn.z) < 3 : false), `N7hand: Greg hands over beside Bonn, off the keeper's line to her (${sd.toFixed(2)} m off it, >= 0.8; ${handAt ? Math.hypot(handAt.g.x - bonn.x, handAt.g.z - bonn.z).toFixed(1) : '?'} m from her; walk 9: on it)`) }
    // P (s7, walk 8 N5): 7 m off Bonn behind Greg's handoff spot, facing her: the prompt is hers, not `E · talk to Greg`
    { const g = (await GW()).greg ?? bonn, vx = g.x - bonn.x, vz = g.z - bonn.z, vl = Math.hypot(vx, vz) || 1, P7 = { x: bonn.x + (vx / vl) * 7, z: bonn.z + (vz / vl) * 7 }
      await setDown(P7.x, P7.z, faceTo(P7.x, P7.z, bonn.x, bonn.z))
      const up = await poll(async () => /Bonn/.test(await promptTxt()), 30000), pt = await promptTxt()
      ok(up && !/Greg/.test(pt), `P: 7 m off Bonn after the handoff, the prompt is hers ("${pt}")`)
      await shot('p-prompt-bonn-7m.png') }
    // F (s5, hub): the REAL Bonn welcome on the normal walk: Greg has handed you over; stand on her path (the side away from Greg, so
    // he stays in frame past her), facing her, E -> her own welcome (no second handoff), shot with her line in the bubble
    const PLb = gregWalkPlaces(), cb = PLb.bonnRoad[0], bx = cb.x - bonn.x, bz = cb.z - bonn.z, bl = Math.hypot(bx, bz) || 1
    const bspot = (deg: number) => { const r = (deg * Math.PI) / 180; return { x: bonn.x + ((bx * Math.cos(r) - bz * Math.sin(r)) / bl) * 2.8, z: bonn.z + ((bx * Math.sin(r) + bz * Math.cos(r)) / bl) * 2.8 } }
    const gF = (await GW()).greg ?? bonn, [fA, fB] = [bspot(40), bspot(-40)], fS = Math.hypot(fA.x - gF.x, fA.z - gF.z) >= Math.hypot(fB.x - gF.x, fB.z - gF.z) ? fA : fB
    // s6 (hub): s5's f had Greg out of frame: after the handoff he walks HOME back up the road, i.e. towards the road-side spot, so he
    // passed behind the camera. First try the far side of Bonn from Greg's live spot (30 deg off the line, so she does not hide him),
    // facing her: he stays ahead of the camera, past her. A spot that gives no Bonn prompt (her house) falls back to s5's road-side one.
    const gNow = (await GW()).greg ?? gF, ux = bonn.x - gNow.x, uz = bonn.z - gNow.z, ul = Math.hypot(ux, uz) || 1
    const far = (deg: number) => { const r = (deg * Math.PI) / 180; return { x: bonn.x + ((ux * Math.cos(r) - uz * Math.sin(r)) / ul) * 2.8, z: bonn.z + ((ux * Math.sin(r) + uz * Math.cos(r)) / ul) * 2.8 } }
    let fOk = false, fAt = fS
    for (const c of [far(30), far(-30), fS]) {
      if (!(await setDown(c.x, c.z, faceTo(c.x, c.z, bonn.x, bonn.z)))) continue
      if (await poll(async () => /Bonn/.test(await promptTxt()), c === fS ? 30000 : 12000)) { fOk = true; fAt = c; console.log(`  (F spot ${c === fS ? 'road side (fallback)' : 'far side of Bonn from Greg'})`); break }
    }
    ok(fOk, 'F: set down on Bonn\'s path facing her')
    ok(/Bonn/.test(await promptTxt()), `F: her E prompt is up ("${await promptTxt()}")`)
    // pad2 (run 1212-144434: the pill said 'E · Bonn', E opened nothing, bonn-welcome never logged): what E would act on at the press
    const eDiag = () => p.evaluate(() => { const a = (window as any).__ather, n = a?.near?.(); return JSON.stringify({ near: n ? { kind: n.kind, f: n.f, id: n.id } : null, panel: a?.panel?.() ?? null, focus: document.activeElement?.tagName ?? null, veil: !!document.querySelector('[data-veil="fade"]'), walk: !!document.querySelector('[data-walk]'), prompt: document.querySelector('[data-hud="prompt"]')?.textContent ?? '' }) }) as Promise<string>
    console.log(`  (F before E: ${await eDiag()}; options up ${await optsUp()})`)
    await armLeave()
    await p.keyboard.press('e')
    const fTalk = await poll(async () => !!(await bubble()), 30000)
    if (!fTalk) console.log(`  (F after E, no talk: ${await eDiag()}; options up ${await optsUp()}; said ${JSON.stringify((await GW()).said)})`)
    ok(fTalk, 'F: E at Bonn opens her talk')
    // pad2 (hub 12-12: 'Bonn hidden'): the figure in 1212-144434's f was Bonn herself from behind (her talk never opened, so she never
    // turned). In a talk she turns to the keeper (M229 npc-face, ~1-2 game s); the shot waits for that, on GAME time (1-3 fps edesk)
    if (fTalk) { const fc = await waitFor(clk, async () => { const f = await p.evaluate(() => (window as any).__npcFace?.['friend:bonn'] ?? null) as { err: number } | null; return !!f && f.err < 20 }, { gameS: 6, capRealS: 120 })
      const f = await p.evaluate(() => (window as any).__npcFace?.['friend:bonn'] ?? null) as { err: number } | null
      ok(fc.ok, `F: Bonn turns to face the keeper in her welcome (${f ? f.err.toFixed(0) : '?'} deg off, < 20)`) }
    const allF = await p.evaluate(() => ((window as any).__gwalk?.said ?? []).map((x: any) => x.id)) as string[]
    ok(allF.filter(x => x === 'bonn-welcome').length === 1 && allF.filter(x => x === 'walk-handoff').length === 1, `F: her welcome, his handoff not repeated (${JSON.stringify(allF)})`)
    const welcome = (await bubble()) ?? ''
    // M554 c (12-12b f: the answer bar covered Momo at her boots): in her talk he sits a step behind her, off Greg's side, in frame
    { const mr = async () => p.evaluate(() => { const m = (window as any).__glade?.momoNow, k = (window as any).__lanceProbe?.pose(), g = (window as any).__greg; return m && k ? { m, k: { x: k.x, z: k.z }, g: g ? { x: g.x, z: g.z } : null } : null }) as Promise<{ m: { x: number; z: number; talk: boolean }; k: { x: number; z: number }; g: { x: number; z: number } | null } | null>
      const geo = (r: NonNullable<Awaited<ReturnType<typeof mr>>>) => { const fb = Math.atan2(bonn.x - r.k.x, bonn.z - r.k.z), ang = (q: { x: number; z: number }) => ((Math.atan2(q.x - r.k.x, q.z - r.k.z) - fb + 3 * Math.PI) % (2 * Math.PI)) - Math.PI
        return { back: Math.hypot(r.m.x - r.k.x, r.m.z - r.k.z) - Math.hypot(bonn.x - r.k.x, bonn.z - r.k.z), deg: ang(r.m) * 180 / Math.PI, gdeg: r.g ? ang(r.g) * 180 / Math.PI : NaN } }
      // he trots there (12-12c run: read mid-trot at -3 deg): wait for him to stop, on game time
      let last: { x: number; z: number } | null = null
      await waitFor(clk, async () => { const r = await mr(); if (!r || !r.m.talk) return false; const st = !!last && Math.hypot(r.m.x - last.x, r.m.z - last.z) < 0.02; last = { x: r.m.x, z: r.m.z }; return st }, { gameS: 10, capRealS: 240, pollMs: 1500 })
      const r = await mr(), q = r ? geo(r) : null
      ok(!!r && !!q && r.m.talk && q.back >= 0.5 && Math.abs(q.deg) >= 8 && (Number.isNaN(q.gdeg) || Math.sign(q.deg) !== Math.sign(q.gdeg)), `Fm: Momo in her welcome sits behind her, off Greg's side, clear of her (${q ? `${q.back.toFixed(2)} m behind her, ${q.deg.toFixed(0)} deg off her line, Greg ${q.gdeg.toFixed(0)} deg` : 'no read'}; 12-12b: under the answer bar at her boots)`)
      // on the screen: his middle projected by the game's own camera lands ABOVE the answer bar, in the frame
      const bar = await p.evaluate(() => { const o = document.querySelector('[data-talk-option]')?.getBoundingClientRect(); return o ? { top: o.top, l: o.left, r: o.right } : null }) as { top: number; l: number; r: number } | null
      const m2 = (r?.m ?? {}) as { sx?: number; sy?: number; front?: boolean }
      ok(!!bar && m2.front === true && typeof m2.sy === 'number' && m2.sy < bar.top - 10 && m2.sx! > 0 && m2.sx! < 1280, `Fm: Momo on screen above the answer bar (his middle at ${m2.sx?.toFixed(0)},${m2.sy?.toFixed(0)} px; bar top ${bar?.top.toFixed(0)})`) }
    await shot('f-bonn-welcome.png')
    // N7 (walk 8: half the frame was a wall at her welcome): the camera's body is in clear air, and nothing solid stands between it and her
    { const k = await p.evaluate(() => (window as any).__lanceProbe?.pose() ?? null) as { x: number; z: number; y: number } | null
      const free0 = k ? await p.evaluate((x: number, z: number, y: number) => (window as any).__lanceProbe?.free(x, z, y), k.x, k.z, k.y) : null
      // the sight line: a thin ray at eye height (keeper feet + EYE) to her chest, against the placed solids (run 1212-111925 asked a
      // 0.35 m BODY along it, which the lantern post 1 m off the line failed while the frame shows her whole)
      const L = k ? Math.hypot(bonn.x - k.x, bonn.z - k.z) : 0, los: number[][] = []
      if (k) for (let d = 0.3; d < L - 0.4; d += 0.1) los.push([k.x + (bonn.x - k.x) * d / L, k.z + (bonn.z - k.z) * d / L])
      const eyeY = (k?.y ?? 0) + 1.5, losBad = k ? los.filter(([x, z]) => SBOX.some(b => x > b.x0 && x < b.x1 && z > b.z0 && z < b.z1 && b.y0 < eyeY && b.y1 > eyeY - 0.5)).length : -1
      ok(free0 === true, `N7: at her welcome the camera stands in clear air (walker bodyFree at ${k ? `${k.x.toFixed(1)},${k.z.toFixed(1)}` : '?'}: ${free0})`)
      ok(losBad === 0, `N7: nothing solid between the camera and Bonn (${los.length - losBad}/${los.length} steps clear, ${L.toFixed(1)} m)`) }
    { const g = (await GW()).greg, k = await p.evaluate(() => (window as any).__lanceProbe?.pose() ?? null) as { x: number; z: number } | null
      if (g && k) { const fb = Math.atan2(bonn.x - k.x, bonn.z - k.z), fg = Math.atan2(g.x - k.x, g.z - k.z), d = ((fg - fb + 3 * Math.PI) % (2 * Math.PI)) - Math.PI
        console.log(`  (f: Greg ${Math.hypot(g.x - k.x, g.z - k.z).toFixed(1)} m from the keeper, ${(d * 180 / Math.PI).toFixed(0)} deg off her line)`)
        // smalls 12-12b (pad2 f: -4 deg, he was walking home across her back): he stays at her shoulder through her welcome, in frame beside her
        ok(Math.abs(d * 180 / Math.PI) >= 12 && Math.hypot(g.x - bonn.x, g.z - bonn.z) < 3, `Ff: Greg beside Bonn in her welcome, not hidden behind her (${(d * 180 / Math.PI).toFixed(0)} deg off her line, >= 12; ${Math.hypot(g.x - bonn.x, g.z - bonn.z).toFixed(1)} m from her, < 3; pad2: -4)`) }
      else ok(false, 'Ff: Greg and the keeper read at her welcome') }
    ok(!!welcome && (await bubble()) === welcome, `F: her welcome on screen at the shot: "${welcome.slice(0, 80)}"`)
    // G (s7, walk 8 N6): through her talk as a player clicking on ('…' or the first answer); then the W6 card waits DIAL_SETTLE_S
    for (let i = 0; i < 40 && await bubble() !== null; i++) {
      const o = await opts(), pk = o.find(x => /^…/.test(x)) ?? o[0]
      if (pk) await pick(pk); else await p.keyboard.press('e')
      await sleep(1800)
    }
    ok((await bubble()) === null, 'G: her talk clicked through and closed')
    await leaves('L')
    ok(await poll(async () => (await S7()).dialAt !== null, 45000), 'G: the W6 dial card comes after her talk')
    { const r = await S7(), gap = r.dialAt !== null && r.bubbleOff !== null ? (r.dialAt - r.bubbleOff) / 1000 : NaN
      ok(gap >= DIAL_SETTLE_S - 0.25, `G: W6 waited ${gap.toFixed(1)} s after her talk closed (>= ${DIAL_SETTLE_S}; walk 8: at once, on top of her Hazel send)`)
      // HW (walk 8 / s7 review: 'Visit Hazel's Woodwork Pad' pill + the W6 card, two asks at once): one ask on screen while the card is up
      { const rd = () => p.evaluate(() => ({ card: !!document.querySelector('[data-walk="dial"]'), pill: (document.querySelector('[data-hud="objective"]')?.textContent ?? '').trim() }))
        await poll(async () => { const r = await rd(); return r.card && !r.pill }, 8000); const both = await rd()
        ok(both.card && !both.pill, `HW: the W6 card is up and the quest pill is not (card ${both.card}, pill "${both.pill}")`) }
      // s7b (review): s7's g had the camera inside Bonn's house (the F spot sits on the line from her to it). Step 60-90 deg round her off
      // that line, facing her, on a spot whose camera side (2-6 m behind the keeper) is clear of solids; then shoot with the W6 card up
      const fx = fAt.x - bonn.x, fz = fAt.z - bonn.z, fl = Math.hypot(fx, fz) || 1, ky = (await p.evaluate(() => (window as any).__lanceProbe?.pose()?.y ?? 0)) as number
      const rot = (deg: number) => { const r = (deg * Math.PI) / 180; return { x: bonn.x + ((fx * Math.cos(r) - fz * Math.sin(r)) / fl) * 3.5, z: bonn.z + ((fx * Math.sin(r) + fz * Math.cos(r)) / fl) * 3.5 } }
      let gAt: { x: number; z: number; deg: number } | null = null
      for (const deg of [75, -75, 90, -90, 60, -60]) {
        const c = rot(deg), yaw = faceTo(c.x, c.z, bonn.x, bonn.z), bx2 = Math.sin(yaw), bz2 = Math.cos(yaw)   // behind = -forward
        const clear = await p.evaluate((pts: number[][], y: number) => pts.every(([x, z]) => (window as any).__lanceProbe?.free(x, z, y) !== false), [0, 2, 4, 6].map(m => [c.x + bx2 * m, c.z + bz2 * m]), ky)
        if (clear) { gAt = { ...c, deg }; break }
      }
      if (gAt) { await setDown(gAt.x, gAt.z, faceTo(gAt.x, gAt.z, bonn.x, bonn.z)); console.log(`  (g spot ${gAt.deg} deg round Bonn off the F line; W6 card up: ${await p.evaluate(() => !!document.querySelector('[data-walk="dial"]'))})`) }
      else console.log('  (g: no clear spot 60-90 deg off the F line; shot from F)')
      await shot('g-w6-after-settle.png', 120000) }   // s7b run 1212-030422: the edesk held this set-down's veil past 15 s (its sync shader warm)
    // N7b: a set-down asked INSIDE a solid beside Bonn (walk 8's driver stood there: 2.8 m round her, in Hazel's pad wall) lands clear
    { const ins = Array.from({ length: 72 }, (_, i) => { const a = (i * 5 * Math.PI) / 180; return { x: bonn.x + 2.8 * Math.sin(a), z: bonn.z + 2.8 * Math.cos(a) } }).find(c => !nodeFree(c.x, c.z))
      // N7 'Move the pad' (12-12): the pad no longer stands within 2.8 m of her, so the ring is clear and there is nothing to set down
      // inside; then the ring itself being clear is the pass (nearestFree stays unit-tested in greg-walk.test)
      ok(true, `N7b: ${ins ? `a 2.8 m spot round Bonn inside a placed solid: ${ins.x.toFixed(1)},${ins.z.toFixed(1)}` : 'the 2.8 m ring round Bonn is all clear ground (the pad moved off her corner)'}`)
      if (ins) {
        let k: { x: number; z: number; y: number } | null = null
        for (let i = 0; i < 6; i++) { await A('gladeAt', ins.x, ins.z, faceTo(ins.x, ins.z, bonn.x, bonn.z)); await sleep(3000); k = await p.evaluate(() => (window as any).__lanceProbe?.pose() ?? null); if (k && Math.hypot(k.x - ins.x, k.z - ins.z) < 3) break }
        const fr = k ? await p.evaluate((x: number, z: number, y: number) => (window as any).__lanceProbe?.free(x, z, y), k.x, k.z, k.y) : null
        ok(!!k && Math.hypot(k.x - ins.x, k.z - ins.z) < 3 && fr === true, `N7b: set down there, the keeper lands in clear air ${k ? `${Math.hypot(k.x - ins.x, k.z - ins.z).toFixed(2)} m off it` : '?'} (bodyFree ${fr})`)
        await shot('n7b-setdown-in-wall-lands-clear.png', 120000) } }
  } else {
  // ── C (s3): both walks from his bench. The route as the page builds it (gregWalkPlaces() = from his bench, his seat)
  const PL = gregWalkPlaces(), plan = walkPlan(PL), route = plan.route, bonn = gladeKeepers().find(k => k.id === 'bonn')!
  const along = (arc: number) => { let acc = 0; for (let k = 0; k + 1 < route.length; k++) { const a = route[k], b = route[k + 1], L = Math.hypot(b.x - a.x, b.z - a.z); if (acc + L >= arc) { const t = L ? (arc - acc) / L : 0; return { x: a.x + (b.x - a.x) * t, z: a.z + (b.z - a.z) * t, yaw: faceTo(a.x, a.z, b.x, b.z) } } acc += L } const e = route[route.length - 1]; return { x: e.x, z: e.z, yaw: 0 } }
  const gArc = async () => { const g = (await GW()).greg; return g ? routeArc(route, g) : 0 }
  // C1: run-ahead. The first walk is on (from the bench); the keeper set down far ahead on his route: Bonn's garden corner
  const far = PL.bonnRoad[0]
  console.log(`  (C1: keeper to Bonn's corner: ${(routeArc(route, far) - await gArc()).toFixed(0)} m ahead of Greg on his route)`)
  ok(await setDown(far.x, far.z, 0), 'C1: set down far ahead on his route (Bonn\'s garden corner)')
  ok((await waitFor(clk, async () => !(await GW()).on, { gameS: 8, capRealS: 200 })).ok, 'C1: run ahead -> Greg lets them go (the walk ends)')
  const s1 = (await GW()).said
  ok(!s1.includes('walk-wait') && !s1.includes('walk-wait2') && !s1.includes('walk-handoff'), `C1: no wait-up, no handoff from far off (${JSON.stringify(s1)})`)
  // he walks home the way he came; back on his bench, the keeper beside him again (the gate hop spot), a second walk from there
  ok((await waitFor(clk, async () => (await GW()).greg?.action === 'sit', { gameS: 40, capRealS: 900 })).ok, `C1: Greg walks home to his bench (${(await GW()).greg?.action})`)
  ok(await setDown(hop.x, hop.z, hop.yaw), 'C2: set down beside his bench')
  await restart()
  ok((await waitFor(clk, async () => (await GW()).on, { gameS: 10, capRealS: 200 })).ok, `C2: a second walk starts from his bench ${await why()}`)
  // hop ahead of him (12 m on his route) so he never stops to wait and skips the stops, until he is ~24 m short of the handoff spot
  const handArc = routeArc(route, plan.legs[plan.legs.length - 1][0])
  const hopped = await waitFor(clk, async () => {
    const w = await GW(); if (!w.on) return true
    const ga = routeArc(route, w.greg ?? route[0]); if (handArc - ga <= 24) return true
    const k = await p.evaluate(() => (window as any).__lanceProbe?.pose() ?? null) as { x: number; z: number } | null
    if (!k || routeArc(route, k) - ga < 8) { const q = along(Math.min(ga + 12, handArc - 14)); await A('gladeAt', q.x, q.z, q.yaw) }
    return false
  }, { gameS: 160, capRealS: 2400, pollMs: 1200 })
  const sC = (await GW()).said
  ok(hopped.ok && (await GW()).on, `C2: Greg walks his route with the keeper ahead, to ${(handArc - await gArc()).toFixed(0)} m short of the handoff (${hopped.gameS.toFixed(0)} game s, ${hopped.realS.toFixed(0)} real s; said ${JSON.stringify(sC)})`)
  // her path (2.8 m out from her toward her road's corner, turned 40 deg off the handoff spot), facing her
  const corner = PL.bonnRoad[0], ux = corner.x - bonn.x, uz = corner.z - bonn.z, ul = Math.hypot(ux, uz), gNow = (await GW()).greg!
  const spot = (deg: number) => { const r = (deg * Math.PI) / 180; return { x: bonn.x + ((ux * Math.cos(r) - uz * Math.sin(r)) / ul) * 2.8, z: bonn.z + ((ux * Math.sin(r) + uz * Math.cos(r)) / ul) * 2.8 } }
  const [kA, kB] = [spot(40), spot(-40)], { x: kx, z: kz } = Math.hypot(kA.x - gNow.x, kA.z - gNow.z) <= Math.hypot(kB.x - gNow.x, kB.z - gNow.z) ? kA : kB
  ok(await setDown(kx, kz, faceTo(kx, kz, bonn.x, bonn.z)), 'C2: set down on Bonn\'s path facing her')
  const promptUp = await poll(async () => /Bonn/.test(await promptTxt()), 30000)
  ok(promptUp, `C2: her E prompt is up on her path ("${await promptTxt()}")`)
  const gE = (await GW()).greg, onE = (await GW()).on, dE = gE ? Math.hypot(gE.x - kx, gE.z - kz) : 99, saidE = (await GW()).said
  await armLeave()
  await p.keyboard.press('e')
  ok(await poll(async () => !!(await bubble()), 30000), `C2: E at Bonn opens her talk ("${(await bubble())?.slice(0, 60)}")`)
  const all = await p.evaluate(() => ((window as any).__gwalk?.said ?? []).map((x: any) => x.id)) as string[]
  ok(onE && dE < 25 && !saidE.includes('walk-handoff'), `C2: Greg was walking with the keeper when E went, his handoff not yet said (on ${onE}, ${dE.toFixed(1)} m, said ${JSON.stringify(saidE)})`)
  ok(all.filter(x => x === 'walk-handoff').length === 1 && all.indexOf('walk-handoff') >= 0 && all.indexOf('walk-handoff') < all.indexOf('bonn-welcome'), `C2: his handoff came FIRST, then her welcome (${JSON.stringify(all)})`)
  ok(await poll(async () => (await chat()).includes(`${WALK_SPEAKER}: ${WALK_LINES['walk-handoff'][0]}`), 8000), `C2: the handoff line on screen: "${WALK_SPEAKER}: ${WALK_LINES['walk-handoff'][0]}"`)
  ok(!(await GW()).on, 'C2: the walk is over once she takes the keeper')
    await shot('c2-bonn-welcome.png')
  for (let i = 0; i < 40 && await bubble() !== null; i++) { const o = await opts(), pk = o.find(x => /^…/.test(x)) ?? o[0]; if (pk) await pick(pk); else await p.keyboard.press('e'); await sleep(1800) }
  ok((await bubble()) === null, 'C2: her talk clicked through and closed')
  await leaves('C2L')
  }
  ok(errs.length === 0, `0 page errors${errs.length ? ': ' + errs.join(' | ') : ''}`)
} catch (e) { ok(false, `threw: ${String(e).slice(0, 300)}`) }
await br.close()
console.log(fails ? `FAILED ${fails}` : 'ALL PASS'); process.exit(fails ? 1 : 0)
