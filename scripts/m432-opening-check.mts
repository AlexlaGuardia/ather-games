// BETA M432: THE GAME OPENING (Alex 12-05, signed lark 12-05c revised + 12-05e). A fresh keeper on ?spine=1, after character
// creation, lands on Veyra's course at course.spawn with Veyra beside them, mid-conversation; the lines play in order; the move
// card clears on walking, the look card on turning, the O card on O; she walks back in and ends behind her counter; the course
// then opens (the Repeater HUD line by device). Two legs, desktop 1280x800, no owner key, never the Wilds:
//   K. keyboard + mouse: walks with W held, turns the view (the walker's look hook: headless has no pointer lock), presses O
//   P. a fake Xbox pad (getGamepads stubbed, hidden until its first input, as m433): the cards read the stick lines; the left
//      stick walks, the right stick turns
// M432 s5 (Alex 12-08 + the M510 newborn walk) asserts, both legs: F9 no 'Approaching' toast / 'Get out' prompt before the opening
// ends + open-1 after a settle; F14 the move card's controls are key caps; F3 no line while Options is open, exit-1 after it closes;
// F1 the clock idle at the opening's end (keeper wherever the opening left them), walking into the gate -> 3,2,1 -> the run, the
// count lasting ~3 GAME s; F2 the run HUD with the par from the gate arming; F7 the Repeater in hand + its hint before the run and
// still up mid-run; F4 (?act1q=1) the act-1 quest line; F15 the run's clock = game time.
// M432 s6 (lark 12-09a SIGNED 12-09): open-harbor; the glove line + the X card (K: X, P: RB + LB) -> open-hand; after the menu,
// open-repeater with the Repeater in hand + its hint (data-course-hud 'hand'); exit-1, exit-2 (par), exit-3 as she turns; the quest
// line in signed words for everyone; K leg also runs a SLOW run (every plate missed), sees 'Back to Veyra's counter.', the counter
// prompt 'E · Talk to Veyra', T3 then the Again / Later row, picks Later: course-later, and the quest line is 'Run the course.' again.
//   npx tsx scripts/m432-opening-check.mts [--url https://ather.games] [--out docs/looks/m432-2026-12-05] [--only K|P]
import puppeteer, { type Page } from 'puppeteer-core'
import { mkdirSync } from 'node:fs'
import { dismissStartCard } from './lib/start-card.mts'
import { passBirthKit } from './lib/birth-kit.mts'
import * as L from '../src/app/shimmer/open/shared/station-open-lines'
import { PAGE_GAME_CLOCK } from './lib/game-time.mts'
import { ACT1_QUEST_COURSE, ACT1_QUEST_COUNTER } from '../src/app/shimmer/open/shared/act1-quest-lines'
import { COURSE_GATE_CARD } from '../src/app/shimmer/open/shared/course-gate-lines'
import * as C from '../src/app/shimmer/open/shared/station-course-lines'
import { COURSE_PAR, fmtPar } from '../src/app/shimmer/open/shared/spine'
import { hallVeyra, inHall, type HallFrame } from '../src/app/shimmer/open/continent/station-cut'
import { STEADY_N, STEADY_DT, SETTLE_MAX_S, GLOVE_S } from '../src/app/shimmer/open/continent/station-open'   // M516 / M521 reshoot
const flag = (n: string, d: string) => { const i = process.argv.indexOf(n); return i > 0 ? process.argv[i + 1] : d }
const rs516 = 'docs/looks/m516-2026-12-09/reshoot'   // review-M516's two frames (12-09)
const url = flag('--url', 'https://ather.games').replace(/\/$/, ''), out = flag('--out', 'docs/looks/m432-2026-12-05'), only = flag('--only', '')
mkdirSync(out, { recursive: true }); mkdirSync(rs516, { recursive: true })
const sleep = (ms: number) => new Promise(r => setTimeout(r, ms)); let fails = 0
const ok = (c: boolean, m: string) => { console.log(`${c ? 'PASS' : 'FAIL'} ${m}`); if (!c) fails++ }
const ARGS = ['--no-sandbox', '--disable-dev-shm-usage', '--mute-audio', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--window-size=1280,800']
const SPOKEN: [string, string][] = [['open-1', L.OPEN_1], ['open-2', L.OPEN_2], ['move-done', L.OPEN_MOVE_DONE], ['look-done', L.OPEN_LOOK_DONE], ['harbor', L.OPEN_HARBOR], ['glove', L.OPEN_GLOVE], ['hand', L.OPEN_HAND], ['menu', L.OPEN_MENU], ['repeater', L.OPEN_REPEATER], ['exit-1', L.OPEN_EXIT_1], ['exit-2', L.OPEN_EXIT_2], ['exit-3', L.OPEN_EXIT_3]]
const ORDER = 'open-1,open-2,move,move-done,look,look-done,harbor,glove,hand,menu,repeater,exit-1,exit-2,exit-3'
const STEPS = [...ORDER.split(','), 'walk', 'done']

async function leg(br: Awaited<ReturnType<typeof puppeteer.launch>>, pad: boolean) {
  const tag = pad ? 'P' : 'K'
  const p: Page = await (await br.createBrowserContext()).newPage()
  await p.setViewport({ width: 1280, height: 800 })
  const errs: string[] = []; p.on('pageerror', e => errs.push(String(e).slice(0, 200)))
  await p.evaluateOnNewDocument('window.__name = (f) => f')
  // the message line + the run's start, recorded from the document's first frame: the run can start on its own the moment the
  // intro is heard (a keeper left standing in the start gate), long before the course leg, and an item line lives 1.8 s
  await p.evaluateOnNewDocument(() => {
    const w = window as any; w.__say = []; w.__runAt = null
    const rec = (n: Node) => { const els = n instanceof Element ? [...(n.matches('[data-say]') ? [n] : []), ...n.querySelectorAll('[data-say]')] : []; for (const e of els) w.__say.push({ at: performance.now(), kind: e.getAttribute('data-say'), text: e.textContent ?? '' }) }
    const go = () => new MutationObserver(ms => { for (const m of ms) m.addedNodes.forEach(rec) }).observe(document.documentElement, { childList: true, subtree: true })
    if (document.documentElement) go(); else document.addEventListener('DOMContentLoaded', go)
    // the Repeater line still up 2.5 s into the run, read by a page timer (a CDP read after a screenshot lands seconds late)
    w.__upLate = undefined
    // every opening step + line as it is drawn, from load (armed later, open-1 could come and go before it on the EliteDesk)
    w.__seen = []
    const recOpen = () => { const el = document.querySelector('[data-open]'); if (!el) return; const s = el.getAttribute('data-open')!, t = el.querySelector('[data-open-text]')?.textContent ?? '', who = el.querySelector('[data-open-line]')?.getAttribute('data-open-line') ?? ''
      const last = w.__seen[w.__seen.length - 1]; if (!last || last.s !== s || last.t !== t) w.__seen.push({ s, t, who }) }
    const goOpen = () => new MutationObserver(recOpen).observe(document.documentElement, { childList: true, subtree: true, characterData: true, attributes: true, attributeFilter: ['data-open'] })
    if (document.documentElement) goOpen(); else document.addEventListener('DOMContentLoaded', goOpen)
    // M432 s5: the run's start + the Repeater hint 2.5 s in; the 3-2-1 as shown (with the game clock); toasts/prompts over the opening
    w.__count = []; w.__heldPre = null; w.__hudPre = null; w.__over = []
    // M516: the arrival's settle as the scene ran it: the last {waited, calm} while open-1 was held, then the release
    w.__settleLast = null; w.__settle = null
    const rs = () => { const s = w.__open?.state?.(); if (s && s.step === 'open-1' && !w.__settle) { if (s.settle) w.__settleLast = { ...s.settle, at: performance.now() }; else if (s.hold <= 0) w.__settle = { last: w.__settleLast, relWaited: w.__settleLast ? w.__settleLast.waited + (performance.now() - w.__settleLast.at) / 1000 : null } } requestAnimationFrame(rs) }
    requestAnimationFrame(rs)
    const phase = () => { const st = w.__open?.state?.()?.step; return st ?? (w.__spine?.state?.()?.intro ? 'post' : 'pre') }
    const recOver = (n: Node) => { if (!(n instanceof Element)) return; const t = n.textContent ?? ''; if (/^Approaching |Get out/i.test(t) && t.length < 80) w.__over.push({ at: performance.now(), text: t, phase: phase() }) }
    const goOver = () => new MutationObserver(ms => { for (const m of ms) m.addedNodes.forEach(recOver) }).observe(document.documentElement, { childList: true, subtree: true })
    if (document.documentElement) goOver(); else document.addEventListener('DOMContentLoaded', goOver)
    setInterval(() => {
      const c = w.__course; if (!c?.gate) return
      const g = c.gate(), last = w.__count[w.__count.length - 1]
      if (g.shown !== null && (!last || last.shown !== g.shown)) w.__count.push({ shown: g.shown, clock: c.clock() })
      if (w.__runAt === null && !c.run()) { w.__heldPre = c.held?.() ?? null; const h = document.querySelector('[data-course-hud]'); if (h) w.__hudPre = { mode: h.getAttribute('data-course-hud'), par: h.querySelector('[data-course-par]')?.textContent, stops: h.querySelector('[data-course-stops]')?.textContent, hint: h.querySelector('[data-course-hint]')?.textContent ?? null } }
      if (w.__runAt === null && c.run()) { w.__runAt = performance.now(); w.__runT0 = c.run().t0; w.__gc0 = w.__gameClock?.()?.t ?? null
        setTimeout(() => { w.__upLate = document.querySelector('[data-course-hint]')?.textContent ?? null }, 2500) }
    }, 50)
  })
  if (pad) await p.evaluateOnNewDocument(() => {
    const W = window as any
    const buttons = Array.from({ length: 17 }, () => ({ pressed: false, touched: false, value: 0 }))
    const gp = { id: 'Xbox Wireless Controller (STANDARD GAMEPAD Vendor: 045e Product: 0b13)', index: 0, connected: true, mapping: 'standard', timestamp: 0, axes: [0, 0, 0, 0], buttons }
    let seen = false
    W.__fake = { axis: (i: number, v: number) => { gp.axes[i] = v; if (v) seen = true; gp.timestamp++ },
      button: (i: number, on: boolean) => { buttons[i] = { pressed: on, touched: on, value: on ? 1 : 0 }; if (on) seen = true; gp.timestamp++ } }
    Object.defineProperty(Navigator.prototype, 'getGamepads', { configurable: true, value: () => [seen ? gp : null, null, null, null] })
  })
  // reads + fake-pad writes WITHOUT a user gesture (a gesture would hand the game back to the mouse), as m433
  const cdp = await p.createCDPSession()
  const ev = async (fn: any, ...args: any[]): Promise<any> => {
    const r: any = await cdp.send('Runtime.evaluate', { expression: `(${fn.toString()})(...${JSON.stringify(args)})`, returnByValue: true, awaitPromise: true, userGesture: false })
    if (r.exceptionDetails) throw new Error(String(r.exceptionDetails.exception?.description ?? r.exceptionDetails.text).slice(0, 200))
    return r.result.value
  }
  const poll = async (f: () => Promise<boolean>, ms: number) => { const t = Date.now(); while (Date.now() - t < ms) { if (await f().catch(() => false)) return true; await sleep(300) } return false }
  const shot = async (n: string) => { try { await p.screenshot({ path: `${out}/${tag}-${n}`, type: 'jpeg', quality: 82 }) } catch { /* slow frame */ } }
  const step = () => ev(() => (window as any).__open?.state()?.step ?? null) as Promise<string | null>
  // s5 F14: the signed text (quotes and all) rides data-open-card-text; the screen draws the quoted controls as key caps
  const card = () => ev(() => document.querySelector('[data-open-card]')?.getAttribute('data-open-card-text') ?? null) as Promise<string | null>
  const at = (s: string) => poll(async () => { const n = await step(); return n === s || STEPS.indexOf(n ?? '') > STEPS.indexOf(s) }, 150000)   // a slow box: a later step also counts (the recorder checks the order)

  await p.evaluateOnNewDocument(PAGE_GAME_CLOCK)   // M487: the run's clock is checked against game time (s5 F15)
  await p.goto(`${url}/shimmer/open/ather?spine=1&hour=13`, { waitUntil: 'load', timeout: 240000 })
  await dismissStartCard(p).catch(() => false)
  console.log(`  ${tag} loaded`)
  const tapText = (re: RegExp) => p.evaluate((src: string) => { const r = new RegExp(src); const el = [...document.querySelectorAll('button,[role=button],div')].find(e => r.test((e as HTMLElement).innerText?.trim() ?? '')) as HTMLElement | undefined; el?.click(); return !!el }, re.source)
  if (await poll(() => p.evaluate(() => !!document.querySelector('[data-panel="birth"]')), 90000)) {
    await tapText(/^BE BORN/)
    await poll(() => p.evaluate(() => !!document.querySelector('[data-creator-done]')), 45000)
    // M516: the look + the kit sit on the ritual's own dark (BIRTH_BACKDROP), not over the Glade
    const backdrop = () => p.evaluate(() => { const b = document.querySelector('[data-birth-backdrop]') as HTMLElement | null; if (!b) return null
      const r = b.getBoundingClientRect(), cs = getComputedStyle(b); return { full: r.left <= 0 && r.top <= 0 && r.right >= innerWidth && r.bottom >= innerHeight, bg: cs.backgroundImage.slice(0, 40), z: cs.zIndex } })
    await sleep(800); const bdLook = await backdrop()
    ok(!!bdLook?.full && /radial-gradient/.test(bdLook.bg), `${tag}. M516: the creator sits on the ritual's dark backdrop (${JSON.stringify(bdLook)})`)
    await shot('m516-1-creator.jpg')
    // review-M516 reshoot (a): the creator once its portrait (an R3F canvas) has had time to draw on this box
    await poll(() => p.evaluate(() => { const c = document.querySelector('[data-creator-preview] canvas, canvas[data-creator-preview]') as HTMLCanvasElement | null; return !!c && c.width > 0 && c.height > 0 }), 20000); await sleep(8000)
    console.log(`  ${tag} creator preview: ${JSON.stringify(await p.evaluate(() => [...document.querySelectorAll('canvas')].map(c => ({ w: c.width, h: c.height, pv: !!c.closest('[data-creator-preview]') }))))}`)
    await p.screenshot({ path: `${rs516}/${tag}-m516-1b-creator-portrait.jpg`, type: 'jpeg', quality: 82 }).catch(() => {})
    await (await p.$('[data-creator-done]'))?.click()
    await poll(() => p.evaluate(() => !!document.querySelector('[data-panel="birth-kit"]')), 8000); await sleep(600)
    const bdKit = await backdrop()
    ok(!!bdKit?.full, `${tag}. M516: the kit sits on it too (${JSON.stringify(bdKit)})`)
    await shot('m516-2-kit.jpg')
    await passBirthKit(p)
    await sleep(150); await shot('m516-3-hop.jpg')   // the page hops: the dark stays up (no Glade frame)
  }
  ok(await poll(async () => /\/shimmer\/open\/continent/.test(p.url()), 120000), `${tag}. after creation the keeper is sent to the continent (${p.url()})`)
  // record every opening step + line as it is drawn (a ~3 fps box can miss a 3 s line between two reads)
  ok(await poll(() => ev(() => !!(window as any).__open?.state()), 240000), `${tag}. the opening runs (__open)`)
  // review-M516 reshoot (b): one frame after the dark hop, the scene settling, BEFORE open-1's first card
  { const pre = await poll(() => ev(() => { const st = (window as any).__open?.state?.(); return !!st && st.step === 'open-1' && !!st.settle && st.settle.calm >= 2 && !document.querySelector('[data-open-card]') }), 20000)
    console.log(`  ${tag} pre-card settle frame: ${pre} ${JSON.stringify(await ev(() => (window as any).__open?.state?.()?.settle ?? null))}`)
    await p.screenshot({ path: `${rs516}/${tag}-m516-4-settled-before-card.jpg`, type: 'jpeg', quality: 82 }).catch(() => {}) }
  console.log(`  ${tag} on the continent: ${p.url()}`)
  await sleep(2000)   // the opening's steps + lines are recorded from the document's first frame (see the recorder at the top of leg)
  // the pad's first input during open-1 (a stick past PAD_TAKE_STICK takes the game: the cards then name the sticks). The right
  // stick turns the view a little; only the LOOK step counts turning, so this clears nothing.
  if (pad) { await ev(() => (window as any).__fake.axis(2, 0.7)); await sleep(700); await ev(() => (window as any).__fake.axis(2, 0)); ok(await poll(() => ev(() => (window as any).__pad?.kind?.() === 'xbox'), 8000), `P. the pad holds the game (${await ev(() => (window as any).__pad?.kind?.() ?? null)})`) }
  // the spawn: at course.spawn, Veyra beside
  const course = await ev(() => (window as any).__course.course())
  ok(await poll(async () => { const f = await ev(() => (window as any).__drive.foot()); return Math.hypot(f.px - course.spawn.x, f.pz - course.spawn.z) < 1.5 }, 30000),
    `${tag}. the keeper stands at course.spawn (${JSON.stringify(course.spawn)}; ${JSON.stringify(await ev(() => { const f = (window as any).__drive.foot(); return { x: f.px, z: f.pz } }))})`)
  { const v = await ev(() => (window as any).__open.veyra()), f = await ev(() => (window as any).__drive.foot())
    ok(!!v && Math.hypot(v.x - f.px, v.z - f.pz) <= 5.2, `${tag}. Veyra within ~5 m (M521 s3: the spawn moved back and left, she stayed; ${v ? Math.hypot(v.x - f.px, v.z - f.pz).toFixed(2) : '?'} m)`) }
  await sleep(1200); await shot('a-spawn-veyra.jpg')
  // M521 s3 (Alex 12-09): at open-1 Veyra's whole box is inside the frame, and no start-gate post within 1.5 m of the camera
  { const st = await step(), sc = await ev(() => (window as any).__open.screen()) as { x0: number; x1: number; y0: number; y1: number; behind: boolean } | null
    const cam = await ev(() => (window as any).__drive.camAt()) as { x: number; z: number }, g = course.gates[0] as { x: number; z: number; r: number }
    const posts = [-1, 1].map(k => Math.hypot(g.x + k * g.r - cam.x, g.z - cam.z)), nearest = Math.min(...posts)
    ok(!!sc && !sc.behind && sc.x0 >= -1 && sc.x1 <= 1 && sc.y0 >= -1 && sc.y1 <= 1, `${tag}. M521 s3: Veyra's screen box fully in frame at ${st} (${JSON.stringify(sc)})`)
    ok(nearest > 1.5, `${tag}. M521 s3: no start-gate post within 1.5 m of the camera (nearest ${nearest.toFixed(2)} m; cam ${cam.x.toFixed(1)},${cam.z.toFixed(1)}; gate ${g.x.toFixed(1)},${g.z.toFixed(1)} r ${g.r})`)
    await shot('s3-open-1-frame.jpg') }
  // M516: open-1 went up only once the scene ran steady (STEADY_N frames each <= STEADY_DT) or at the SETTLE_MAX_S cap
  // (the release frame's real time is read off the page clock: on the EliteDesk one frame is ~0.8 s, so the last HELD frame can sit
  //  that far under the cap)
  { const r = await ev(() => (window as any).__openRelease) as { waited: number; calm: number } | null   // the opening's own record of its release frame
    ok(!!r && (r.calm >= STEADY_N || r.waited >= SETTLE_MAX_S), `${tag}. M516: open-1 held until the scene settled (release ${JSON.stringify(r)}; steady ${STEADY_N} x <= ${STEADY_DT} s or cap ${SETTLE_MAX_S} s real)`) }
  // the pad's take (a right-stick nudge, its size set by the frame rate) turned the view, up to straight at Veyra: then the stick walks
  // the keeper into her and the move card cannot clear (2 of 4 EliteDesk P runs). Face down the course again, as a keeper would
  if (pad) { const f = await ev(() => (window as any).__drive.foot()); await ev((x: number, z: number, y: number) => (window as any).__drive.footTp(x, z, y), f.px, f.pz, course.spawn.yaw); await sleep(500) }
  // MOVE
  ok(await at('move'), `${tag}. the move card comes up (${await step()})`)
  const mv = await card()
  ok(mv === (pad ? L.MOVE_CARD_PAD : L.moveCardKeys('W', 'A', 'S', 'D')), `${tag}. move card text "${mv}"`)
  { const caps = await ev(() => { const c = document.querySelector('[data-open-card]'); return c ? { caps: [...c.querySelectorAll('[data-cap]')].map(e => e.textContent), text: c.textContent } : null })
    ok(!!caps && caps.caps.join() === (pad ? 'Left Stick' : 'W,A,S,D') && !/"/.test(caps.text ?? '"'), `${tag}. s5 F14: the controls are key caps, no quote marks (${JSON.stringify(caps)})`) }
  await shot('b-move-card.jpg')
  ok(await step() === 'move', `${tag}. standing still, the move card stays`)
  const f0 = await ev(() => (window as any).__drive.foot())
  if (pad) await ev(() => (window as any).__fake.axis(1, -0.85)); else await p.keyboard.down('KeyW')
  // s6: the walk window counts GAME time (M487: the EliteDesk's ~3 fps walked 2.89 of 3 m in 30 s wall, a false red): 30 game s, 240 s wall cap
  const gt = () => ev(() => (window as any).__gameClock?.()?.t ?? 0) as Promise<number>
  const gs0 = await gt()
  const moved = await poll(async () => (await step()) !== 'move' || (await gt()) - gs0 > 30, 240000) && (await step()) !== 'move'
  { const f1 = await ev(() => (window as any).__drive.foot()); console.log(`  ${tag} walk: ${Math.hypot(f1.px - f0.px, f1.pz - f0.pz).toFixed(2)} m in the walk window, open state ${JSON.stringify(await ev(() => (window as any).__open?.state?.() ?? null))}`) }   // diag: the P leg's move card failed 3 of 5 EliteDesk runs
  if (pad) await ev(() => (window as any).__fake.axis(1, 0)); else await p.keyboard.up('KeyW')
  ok(moved, `${tag}. walking clears the move card (${await step()})`)
  // LOOK
  ok(await at('look'), `${tag}. the look card comes up (${await step()})`)
  const lk = await card()
  ok(lk === (pad ? L.LOOK_CARD_PAD : L.LOOK_CARD_KEY), `${tag}. look card text "${lk}"`)
  await shot('c-look-card.jpg')
  if (pad) await ev(() => (window as any).__fake.axis(2, 0.9))
  const turned = await poll(async () => { if (!pad) await ev(() => { const d = (window as any).__drive, w = window as any; w.__ly = (w.__ly ?? 0) + 0.25; d.look(w.__ly) }); return (await step()) !== 'look' }, 30000)
  if (pad) await ev(() => (window as any).__fake.axis(2, 0))
  ok(turned, `${tag}. turning the view clears the look card (${await step()})`)
  // s6 (12-09a (b)): the glove line + the X card (a newborn's kit puts a cast on the glove); X / RB + LB moves on to open-hand
  ok(await poll(async () => (await step()) === 'glove', 150000), `${tag}. s6: the glove line (${await step()})`)
  { const gc = pad ? L.gloveCardPad('xbox') : L.gloveCardKey('X')
    ok(await poll(async () => (await card()) === gc, 8000), `${tag}. s6: the X card "${await card()}" (want "${gc}")`) }
  await sleep(1000); await shot('c2-glove-card.jpg')
  // M521 reshoot (d): the X card WAITS for X: still up well past the old GLOVE_S timeout
  await sleep((GLOVE_S + 2) * 1000)
  { const c = await card(), s = await step()
    ok(s === 'glove' && !!c, `${tag}. M521: the X card still up ${GLOVE_S + 2} s later, waiting on X (${s}: "${c}")`) }
  await shot('c2b-x-card-waited.jpg')
  if (pad) { await ev(() => (window as any).__fake.button(5, true)); await sleep(200); await ev(() => (window as any).__fake.button(4, true)); await sleep(250)
    await ev(() => (window as any).__fake.button(4, false)); await ev(() => (window as any).__fake.button(5, false)) }
  else await p.keyboard.press('KeyX')
  ok(await poll(async () => (await step()) !== 'glove', 4000), `${tag}. s6: ${pad ? 'RB + LB' : 'X'} clears the X card at once (${await step()})`)
  await sleep(400); await shot('c2c-after-x.jpg')
  // MOREL + O
  ok(await poll(async () => (await step()) === 'menu', 150000), `${tag}. Morel's line + the O card (${await step()})`)
  ok(await card() === (pad ? L.menuCardPad('xbox') : L.MENU_CARD), `${tag}. menu card text "${await card()}"`)   // lark 12-05f: the pad reads "Menu"
  ok(await ev(() => document.querySelector('[data-open-line]')?.getAttribute('data-open-line')) === 'morel', `${tag}. the menu line is Morel's (no figure)`)
  await sleep(900); await shot('d-morel-menu.jpg')
  if (!pad) {
    await p.keyboard.press('KeyO')
    ok(await poll(async () => (await step()) === 'repeater', 4000), `${tag}. O clears the O card at once (${await step()})`)
    // s5 F3: Options open: the next line (s6: open-repeater) is held, unread, under it
    ok(await poll(() => ev(() => !!document.querySelector('[data-panel="options"]')), 4000), `${tag}. s5 F3: O opened Options`)
    let lineUnder = false, aged = 0
    for (let k = 0; k < 12; k++) { await sleep(500); const r = await ev(() => ({ line: !!document.querySelector('[data-open-line]'), st: (window as any).__open.state() })); if (r.line) lineUnder = true; aged = Math.max(aged, r.st.t); if (r.st.step !== 'repeater') aged = 99 }
    ok(!lineUnder && aged === 0, `${tag}. s5 F3: no line while Options is open, open-repeater not aged (6 s; line ${lineUnder}, t ${aged})`)
    await shot('d2-options-held.jpg')
    await p.keyboard.press('Escape'); await sleep(300); if (await ev(() => !!document.querySelector('[data-panel="options"]'))) await p.keyboard.press('KeyO')
    ok(await poll(() => ev((t: string) => document.querySelector('[data-open-text]')?.textContent === t, L.OPEN_REPEATER), 20000), `${tag}. s5 F3: Options closed -> open-repeater shows`)
  } else {   // lark 12-05f: the pad's Start (Xbox "Menu", pad.ts START = KeyO) clears it as O does
    await ev(() => (window as any).__fake.button(9, true)); await sleep(250); await ev(() => (window as any).__fake.button(9, false))
    ok(await poll(async () => (await step()) === 'repeater', 4000), `${tag}. a Start press clears the menu card at once (${await step()})`)
    const opened = await poll(() => ev(() => !!document.querySelector('[data-panel="options"]')), 3000)   // the press landed (a timeout would not open the menu)
    ok(opened, `${tag}. the Start press opened the menu (not the card's own timeout)`)
    await sleep(600); if (opened) { await ev(() => (window as any).__fake.button(9, true)); await sleep(250); await ev(() => (window as any).__fake.button(9, false)) }
  }
  // s6 (12-09a (c)): open-repeater: the Repeater in hand + its hint (the HUD's 'hand' mode, the hint alone) from this beat
  { const want0 = pad ? L.REPEATER_HUD_PAD : L.REPEATER_HUD_MOUSE
    ok(await poll(() => ev((t: string) => document.querySelector('[data-course-hud="hand"] [data-course-hint]')?.textContent === t, want0), 30000), `${tag}. s6: the Repeater hint is up at the hand-over (${await ev(() => document.querySelector('[data-course-hud]')?.outerHTML.slice(0, 160) ?? null)})`)
    ok(!!(await ev(() => (window as any).__course.held?.()))?.id && ['repeater', 'exit-1', 'exit-2'].includes((await step()) ?? ''), `${tag}. s6: the Repeater is in hand at open-repeater, before the briefing ends (${await step()})`)
    // s7 (hub 12-09, K-d3 showed empty hands): the Repeater is DRAWN in the fp rig from the hand-over (FpGun's model, on screen)
    ok(await poll(() => ev(() => { const f = (window as any).__fpGun; const m = f?.model?.(); const a = f?.aim?.() as number[] | undefined
      return !!f?.shown() && String(f.key()).startsWith('repeater:') && (m?.draws ?? 0) > 0 && !!a && Math.abs(a[0]) < 1 && Math.abs(a[1]) < 1 }), 6000),
      `${tag}. s7: the fp Repeater mesh is drawn at the hand-over (${JSON.stringify(await ev(() => { const f = (window as any).__fpGun; return f && { shown: f.shown(), key: f.key(), model: f.model(), aim: f.aim() } }))})`)
    ok(await ev(() => !(window as any).__course.run() && (window as any).__spine.state()?.intro === false), `${tag}. s6: no run, intro not heard yet at the hand-over`) }
  await sleep(600); await shot('d3-repeater-hand.jpg')
  // she turns and walks in (s6: on exit-3; exit-2 says the clock + par)
  ok(await at('exit-2'), `${tag}. exit-2 (the clock, par ${fmtPar(COURSE_PAR)})`)
  await shot('d4-briefing-par.jpg')
  ok(await at('exit-3'), `${tag}. exit-3 as she turns`)
  ok(await poll(async () => (await ev(() => (window as any).__spine.state()))?.intro === true, 8000), `${tag}. the spine's intro is heard`)
  await sleep(1500); await shot('e-she-walks.jpg')
  const F = await ev(() => (window as any).__hall.frame()) as HallFrame, hv = hallVeyra(F)
  let lastV: { x: number; z: number } | null = null
  // the moment a run starts (it may start here, as she walks home): the shot, and the Repeater line still up 2.5 s on (the
  // item line's own 1.8 s was gone before a keeper could read it; REPEATER_HUD_TTL keeps it)
  const home = await poll(async () => {
    const v = await ev(() => (window as any).__open?.veyra?.() ?? null); if (v) lastV = v; return !(await ev(() => !!(window as any).__open?.veyra?.())) || (!!v && Math.hypot(v.x - hv.x, v.z - hv.z) < 0.3) }, 240000)
  ok(home && !!lastV && Math.hypot(lastV!.x - hv.x, lastV!.z - hv.z) < 0.6 && inHall(F, lastV!.x, lastV!.z), `${tag}. Veyra ends behind her counter (${lastV ? Math.hypot(lastV!.x - hv.x, lastV!.z - hv.z).toFixed(2) : '?'} m off her spot, in the hall)`)
  ok(await poll(() => ev(() => (window as any).__doorFolk.all().some((t: any) => t.key === 'front:station')), 20000), `${tag}. the counter's Veyra is back (the opening ended)`)
  // M521 (walk 2 N7): the opening's unmount cleared the page's 'veyra' spot, so every later Veyra line read '· here' (and act 3 had no desk)
  ok(await poll(() => ev(() => !!(window as any).__spine.spot('veyra')), 8000), `${tag}. M521: Veyra's marker spot is set again after the opening (${JSON.stringify(await ev(() => (window as any).__spine.spot('veyra')))})`)
  ok(await poll(() => ev(() => !document.querySelector('[data-open]')), 8000), `${tag}. no caption or card left up`)
  ok(await poll(async () => (await ev(() => (window as any).__spine.target())) === 'course-start', 8000), `${tag}. the marker is on the course's start (${await ev(() => (window as any).__spine.target())})`)
  // s5 F1: the opening is over and the clock has NOT started by itself (the M510 run started 0.1 s after Veyra's last line)
  ok(await ev(() => (window as any).__runAt === null && !(window as any).__course.run()), `${tag}. s5 F1: no run at the opening's end (gate ${JSON.stringify(await ev(() => (window as any).__course.gate()))})`)
  // s5 F9: no place toast / car prompt over the opening
  { const over = await ev(() => (window as any).__over) as { text: string; phase: string }[], bad = over.filter(o => o.phase !== 'done' && o.phase !== 'post')
    ok(bad.length === 0, `${tag}. s5 F9: no 'Approaching' toast or 'Get out' prompt before the opening ended (${JSON.stringify(bad.slice(0, 4))}; all ${over.length})`) }
  // s5 F4 + s6: act 1's quest line, signed words (on for every keeper; the ?act1q flag is gone)
  ok(await poll(() => ev((t: string) => (document.querySelector('[data-hud="objective"]')?.textContent ?? '').includes(t), ACT1_QUEST_COURSE), 8000), `${tag}. s5 F4: act 1's quest line (${await ev(() => document.querySelector('[data-hud="objective"]')?.textContent ?? null)})`)
  // the lines, in order, word for word
  const seen = await ev(() => (window as any).__seen) as { s: string; t: string; who: string }[]
  const steps = seen.map(x => x.s).filter((s, i, a) => s !== a[i - 1])
  ok(steps.join() === ORDER, `${tag}. the steps in order (${steps.join()})`)
  for (const [s, t] of SPOKEN) ok(seen.some(x => x.s === s && x.t === t), `${tag}. ${s}: "${t}"`)
  // stand at the counter to see her there
  { const kx = F.x - F.fx * (1.6 - 1.4), kz = F.z - F.fz * (1.6 - 1.4)
    await ev((x: number, z: number, y: number) => (window as any).__drive.footTp(x, z, y), kx, kz, Math.atan2(-(hv.x - kx), -(hv.z - kz))); await sleep(2500); await shot('f-veyra-at-counter.jpg') }
  // the course: the Repeater HUD line by device, said as the run starts (recorded from load: the run may have started already)
  if (pad) { await ev(() => (window as any).__fake.axis(2, 0.7)); await sleep(500); await ev(() => (window as any).__fake.axis(2, 0)) }
  const g0 = course.gates[0]
  const want = pad ? L.REPEATER_HUD_PAD : L.REPEATER_HUD_MOUSE
  // s5 F2 + F7: the gate is armed: the run HUD with the par, the Repeater in hand and its hint, all before any run
  ok(await poll(() => ev(() => (window as any).__hudPre?.mode === 'armed'), 8000), `${tag}. s5 F2: the run HUD is up before the run (${JSON.stringify(await ev(() => (window as any).__hudPre))})`)
  { const h = await ev(() => (window as any).__hudPre)
    ok(h?.par === `par ${fmtPar(COURSE_PAR)}` && h?.stops === '0/3', `${tag}. s5 F2: it shows the par + 0/3 from the start (${h?.par}, ${h?.stops})`)
    ok(h?.hint === want, `${tag}. s5 F7: the Repeater hint is up before the run ("${h?.hint}")`)
    ok(!!(await ev(() => (window as any).__heldPre))?.id, `${tag}. s5 F7: the Repeater is in hand before the run (${JSON.stringify(await ev(() => (window as any).__heldPre))})`) }
  await shot('g-armed-hud.jpg')
  // M521 (lark 12-09b (a), signed): standing at the armed gate, the card says walking in starts it (after ~4 game s)
  ok(await poll(() => ev((t: string) => document.querySelector('[data-course-gate-card]')?.textContent === t, COURSE_GATE_CARD), 90000), `${tag}. M521: the start-gate card "${COURSE_GATE_CARD}" (${await ev(() => document.querySelector('[data-course-gate-card]')?.textContent ?? null)})`)
  await shot('g2-gate-card.jpg')
  // s5 F1: walk INTO the gate (from the spawn, outside it): 3, 2, 1, then the clock
  await ev((x: number, z: number, y: number) => (window as any).__drive.footTp(x, z, y), course.spawn.x - (g0.x - course.spawn.x) * 2, course.spawn.z - (g0.z - course.spawn.z) * 2, course.spawn.yaw); await sleep(1500)
  ok(await ev(() => !(window as any).__course.run()), `${tag}. s5 F1: outside the gate, no run`)
  await ev((x: number, z: number, y: number) => (window as any).__drive.footTp(x, z, y), g0.x, g0.z, course.spawn.yaw)
  ok(await poll(() => ev(() => (window as any).__count.length > 0), 15000), `${tag}. s5 F1: walking into the gate starts the count`)
  await sleep(300); await shot('h-count.jpg')
  ok(await poll(() => ev(() => !!(window as any).__course.run()), 120000), `${tag}. the start gate starts the run, after the count`)
  { const r = await ev(() => { const w = window as any; return { count: w.__count, t0: w.__runT0 } }) as { count: { shown: number; clock: number }[]; t0: number }
    const shown = r.count.map(c => c.shown).filter((x, i, a) => x !== a[i - 1]).join(), span = r.t0 - (r.count[0]?.clock ?? r.t0)
    ok(shown === '3,2,1' && span >= 2.7 && span <= 3.4, `${tag}. s5 F1: the count shows 3,2,1 and the clock starts ${span.toFixed(2)} game s after it began (${shown})`) }
  await poll(() => ev(() => (window as any).__upLate !== undefined), 60000)
  const upLate = await ev(() => (window as any).__upLate ?? null)
  ok(upLate === want, `${tag}. s5 F7: the Repeater hint is still up 2.5 s into the run (${upLate})`)
  await shot('i-run-hud.jpg')
  // s5 F15: the run's clock counts GAME time: its seconds track the page's game clock (the walker's own capped frame), not the wall
  { const a = await ev(() => { const w = window as any; return { secs: w.__course.run()?.secs ?? null, gc: (w.__gameClock?.()?.t ?? 0) - (w.__gc0 ?? 0), wall: (performance.now() - w.__runAt) / 1000 } })
    ok(a.secs !== null && Math.abs(a.secs - a.gc) <= Math.max(0.4, a.gc * 0.1), `${tag}. s5 F15: run clock ${a.secs?.toFixed(2)} s = game clock ${a.gc.toFixed(2)} s (wall ${a.wall.toFixed(2)} s)`)
    const t = await ev(() => document.querySelector('[data-course-time]')?.textContent ?? null)
    ok(!!t && t !== '0:00.0', `${tag}. s5 F2: the run HUD's time runs (${t})`) }
  // s6 (12-09a (e)-(g)), K leg: a SLOW run (every gate, no plate: 9 misses x 5 s puts it over par), the counter, Again / Later
  if (!pad) {
    const gates = course.gates as { x: number; z: number }[]
    for (let k = 1; k < gates.length; k++) {
      await ev((x: number, z: number, y: number) => (window as any).__drive.footTp(x, z, y), gates[k].x, gates[k].z, course.spawn.yaw)
      await poll(() => ev((n: number) => { const r = (window as any).__course.run(); return !r || r.next > n }, k), 20000)
    }
    ok(await poll(() => ev(() => !(window as any).__course.run() && (window as any).__spine.state()?.verdict === 'slow'), 20000), `${tag}. s6: a slow run (${JSON.stringify(await ev(() => (window as any).__course.last()))})`)
    ok(await poll(() => ev((t: string) => (document.querySelector('[data-hud="objective"]')?.textContent ?? '').includes(t), ACT1_QUEST_COUNTER), 8000), `${tag}. s6: quest "${ACT1_QUEST_COUNTER}" (${await ev(() => document.querySelector('[data-hud="objective"]')?.textContent ?? null)})`)
    await shot('j-quest-back.jpg')
    const kx = F.x - F.fx * 0.2, kz = F.z - F.fz * 0.2
    const n0 = await ev(() => (window as any).__say.length)
    await ev((x: number, z: number) => (window as any).__drive.footTp(x + 30, z + 30, 0), kx, kz); await sleep(800)   // away, then in: the reach edge says the prompt
    await ev((x: number, z: number, y: number) => (window as any).__drive.footTp(x, z, y), kx, kz, Math.atan2(-(hv.x - kx), -(hv.z - kz)))
    ok(await poll(() => ev(() => !!(window as any).__hall.reach()), 10000), `${tag}. s6: at Veyra's counter (${JSON.stringify(await ev(() => (window as any).__hall.dbg()))})`)
    await sleep(1200)
    { const said = (await ev((n: number) => (window as any).__say.slice(n).map((x: any) => x.text), n0)) as string[]
      ok(said.includes(C.COUNTER_PROMPT) && !said.some(t => /E to go in|^E · Travelers Station$/.test(t)), `${tag}. s6: the counter prompt "${C.COUNTER_PROMPT}", no door line (M568: 'E · Travelers Station') (${JSON.stringify(said.slice(-4))})`) }
    await shot('k-counter-prompt.jpg')
    await p.keyboard.press('KeyE')
    const bodyHas = (t: string) => ev((x: string) => document.body.innerText.includes(x), t)
    const opts = () => ev(() => [...document.querySelectorAll('[data-talk-option]')].map(e => (e as HTMLElement).innerText.replace('›', '').trim())) as Promise<string[]>
    ok(await poll(() => bodyHas("I've seen dockhands do it faster."), 10000), `${tag}. s6: E at the counter: T3 (the slow line)`)
    for (let k = 0; k < 4 && !(await opts()).includes(C.T3_LATER); k++) { await ev(() => (document.querySelector('[data-talk-option="0"]') as HTMLElement | null)?.click()); await sleep(900) }
    const row = await opts()
    ok(row.join('|') === `${C.T3_AGAIN}|${C.T3_LATER}`, `${tag}. s6: the choice row ${JSON.stringify(row)}`)
    await shot('l-again-later.jpg')
    await ev((t: string) => ([...document.querySelectorAll('[data-talk-option]')].find(e => (e as HTMLElement).innerText.includes(t)) as HTMLElement | undefined)?.click(), C.T3_LATER)
    ok(await poll(() => bodyHas(C.COURSE_LATER), 8000), `${tag}. s6: Later -> "${C.COURSE_LATER}"`)
    await shot('m-course-later.jpg')
    await ev(() => (document.querySelector('[data-talk-option="0"]') as HTMLElement | null)?.click())
    ok(await poll(() => ev(() => { const s = (window as any).__spine.state(); return s.act === 1 && s.verdict === null && s.runs === 1 }), 8000), `${tag}. s6: Later = free to leave: act 1, verdict heard, the course open`)
    ok(await poll(() => ev((t: string) => (document.querySelector('[data-hud="objective"]')?.textContent ?? '').includes(t), ACT1_QUEST_COURSE), 8000), `${tag}. s6: the quest line is "${ACT1_QUEST_COURSE}" again (${await ev(() => document.querySelector('[data-hud="objective"]')?.textContent ?? null)})`)
    // s7 (hub 12-09 (b)): a second slow run, the counter, then LEAVE without answering (Esc): the same as '> Later.'
    await ev((x: number, z: number, y: number) => (window as any).__drive.footTp(x, z, y), course.spawn.x - (g0.x - course.spawn.x) * 2, course.spawn.z - (g0.z - course.spawn.z) * 2, course.spawn.yaw); await sleep(1500)
    await ev((x: number, z: number, y: number) => (window as any).__drive.footTp(x, z, y), g0.x, g0.z, course.spawn.yaw)
    ok(await poll(() => ev(() => !!(window as any).__course.run()), 120000), `${tag}. s7: a second run starts at the gate`)
    for (let k = 1; k < gates.length; k++) {
      await ev((x: number, z: number, y: number) => (window as any).__drive.footTp(x, z, y), gates[k].x, gates[k].z, course.spawn.yaw)
      await poll(() => ev((n: number) => { const r = (window as any).__course.run(); return !r || r.next > n }, k), 20000)
    }
    ok(await poll(() => ev(() => { const s = (window as any).__spine.state(); return !(window as any).__course.run() && s?.verdict === 'slow' && s.runs === 2 }), 20000), `${tag}. s7: a second slow run waits at the desk`)
    await ev((x: number, z: number) => (window as any).__drive.footTp(x + 30, z + 30, 0), kx, kz); await sleep(800)
    await ev((x: number, z: number, y: number) => (window as any).__drive.footTp(x, z, y), kx, kz, Math.atan2(-(hv.x - kx), -(hv.z - kz)))
    ok(await poll(() => ev(() => !!(window as any).__hall.reach()), 10000), `${tag}. s7: back at the counter`)
    await sleep(600); await p.keyboard.press('KeyE')
    ok(await poll(() => bodyHas("I've seen dockhands do it faster."), 10000), `${tag}. s7: E at the counter: T3 again`)
    const n1 = await ev(() => (window as any).__say.length)
    await p.keyboard.press('Escape')
    ok(await poll(() => ev(() => !document.querySelector('[data-talk-choices]')), 6000), `${tag}. s7: Esc leaves the talk with no answer`)
    ok(await poll(() => ev((n: number, t: string) => (window as any).__say.slice(n).some((x: any) => x.text.includes(t)), n1, C.COURSE_LATER), 8000),
      `${tag}. s7: walking off = Veyra's "${C.COURSE_LATER}" (${JSON.stringify(await ev((n: number) => (window as any).__say.slice(n).map((x: any) => x.text), n1))})`)
    await sleep(300); await shot('n-walkoff-later.jpg')
    // M521 / M516: the Esc that left the talk is spent: Options does not open over the Later caption
    await sleep(700)
    ok(!(await ev(() => !!document.querySelector('[data-panel="options"]'))), `${tag}. M521: the Esc that left her talk did not open Options`)
    await shot('n2-after-esc-no-options.jpg')
    ok(await poll(() => ev(() => { const s = (window as any).__spine.state(); return s.act === 1 && s.verdict === null && s.runs === 2 }), 8000), `${tag}. s7: walking off = Later: verdict heard, the course open`)
    ok(await poll(() => ev((t: string) => (document.querySelector('[data-hud="objective"]')?.textContent ?? '').includes(t), ACT1_QUEST_COURSE), 8000), `${tag}. s7: the tracker resets to "${ACT1_QUEST_COURSE}" (${await ev(() => document.querySelector('[data-hud="objective"]')?.textContent ?? null)})`)
  }
  ok(errs.length === 0, `${tag}. 0 page errors${errs.length ? ': ' + errs.join(' | ') : ''}`)
  await p.close()
}
const br = await puppeteer.launch({ protocolTimeout: 600000, executablePath: process.env.CHROME ?? '/usr/bin/chromium-browser', args: ARGS })
try {
  if (only !== 'P') await leg(br, false)
  if (only !== 'K') await leg(br, true)
} catch (e) { ok(false, `crashed: ${String((e as Error)?.stack ?? e).slice(0, 600)}`) } finally { await br.close() }
console.log(fails ? `M432 opening: ${fails} FAIL` : 'M432 opening: ALL PASS')
process.exit(fails ? 1 : 0)
