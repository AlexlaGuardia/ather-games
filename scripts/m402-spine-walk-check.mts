// BETA M402 s8 (world, 12-04): THE SPINE SEAMS PASS, behind ?spine=1. ONE fresh newborn walks the whole tutorial spine as ONE keeper.
// Non-owner (EliteDesk: the act 7 leg renders the Wilds). Every act slice shipped its own check from a written save; this walks them
// end to end and asserts at every HAND-OFF: the right spine act + target, ONE marker (the guide's '!' + trail = the spine's target, no
// old-tutorial diamond beside it), no old-tutorial quest line (First Steps) competing, the map's places open in M403 story order
// (none -> Brightstead -> + friends + Lingston), 0 page errors, and the save surviving a reload.
//   acts 1-3 BY PLAY on the continent, as scripts/m402-s3-courser-check.mts (teleports: footTp between the Station desk, the course
//     gates and Kael's yard ~1.4 km out; the Courser drive is 4 s of throttle, then the car is stood by the Station)
//   M522 (12-09): Veyra's pass hands the keys (worn) + the courser outside the Station door; act 2 is DRIVEN to the yard (stood in
//     60 m short of Kael's gate), the mailbox holds the rifle + note only
//   act 4: the Rune Hold gate (E) -> the Glade -> T11-T12, the split TOUR ('What is this place?' -> T14 -> Lead on. -> the hub)
//   act 4 -> 5 (s8c, NO BRIDGE): the split takes the TOUR (Lead on.); the tour's stops are STOOD IN (seedTutAt('gate-ask')); M404 s5
//     (Alex 12-04 ruling A): the six teach pads are PLAYED (no pads save written): E at each pad by the real prompt = its signed teach
//     line HEARD; E at Greg BEFORE Otto's pad stays act 4; after hearing Otto (no binding: smith never 'used') E at Greg = E at Greg = act 5's ask -> the map's Brightstead stop -> the tower (door + roof by
//     TELEPORT, the wave + the big one by the roofClear / roofFell check hooks, as s5's check) -> act 6 at Greg
//   act 6: Greg's fold talk -> home -> the table, tablet, planters (check-only __ather.placeAt + tp, as s6) -> act 7
//   act 7: the map's Lingston stop -> the Wilds -> Wend greet.1-3 -> the Exchange -> the spine FINISHED; a reload keeps it.
// Seams it guards (s8 fixes): the gate's E prompt stays up while the keeper stands in the gate (was an 8 s caption); act 7's
// 'Map updated. Lingston.' + quest line said at a LOAD are held until the keeper clicks in (they faded under the start card).
//   npx tsx scripts/m402-spine-walk-check.mts [--url https://ather.games] [--out docs/looks/m402-s8-2026-12-04]
//   tools/edesk-check.sh scripts/m402-spine-walk-check.mts --out <dir>
//   npx tsx scripts/m402-s1-course-check.mts [--url https://ather.games] [--out docs/looks/m402-s1-2026-12-03]
import puppeteer, { type Page } from 'puppeteer-core'
import { mkdirSync } from 'node:fs'
import { dismissStartCard } from './lib/start-card.mts'
import { passBirthKit } from './lib/birth-kit.mts'
import { readFileSync } from 'node:fs'
import { gunzipSync } from 'node:zlib'
import { makeRegion, type RegionMeta } from '../src/app/shimmer/open/region'
import { doorsCached } from '../src/app/shimmer/open/business/doors'
import { cleanEdits } from '../src/app/shimmer/open/ather/wilds-edits'
import { applyNyxLayer } from '../src/app/shimmer/world/nyx-builder'
import { fitBoreMouths } from '../src/app/shimmer/open/continent/passage-fit'
import { cutStationFor } from '../src/app/shimmer/open/continent/station-cut'
import { stationDoor, STATION_PARK_MAX } from '../src/app/shimmer/open/continent/station-courser'
import { ACT2_QUEST_DRIVE } from '../src/app/shimmer/open/shared/act2-courser-lines'
import { shipyardSites, KAEL_SHIPYARD } from '../src/app/shimmer/open/business/shipyards'
import { plotToWorld, PLOT } from '../src/app/shimmer/open/business/shipyard-plots'
import { ANSWERS } from '../src/app/shimmer/open/ather/greg-talk'
import { GLADE_LINES } from '../src/app/shimmer/open/ather/glade-tutorial-lines'
import { FOLD_TEXT } from '../src/app/shimmer/open/ather/garden-fold'
import { HALL_TALK } from '../src/app/shimmer/open/ather/exchange-hall-lines'
import { COUNTER, WEND_X, toWorld } from '../src/app/shimmer/open/ather/lingston'
import { seedTutAt } from '../src/app/shimmer/open/ather/tutorial-script'
import { spineQuest } from '../src/app/shimmer/open/shared/spine'
import { champTowerSeed } from '../src/app/shimmer/open/ather/spine-champion'
import { T11, T11_SCENE, WHERE_BOUND, WHERE_ANSWER, SPLIT_MAIN, SPLIT_ASK, T14, T14_SCENE, STAY, STAY_YES, STAY_NO, HUB_OPEN, GATE_PROMPT } from '../src/app/shimmer/open/shared/spine-gate-lines'
import { FOLD_LINES, FOLD_SCRIPT, CLOSE_SCRIPT } from '../src/app/shimmer/open/shared/spine-fold-lines'
import { BRIGHTSTEAD_AT, BRIGHTSTEAD_TOWER_AT, GATE_R, gateArrival } from '../src/app/shimmer/open/ather/settlement-gates'
import { CHAMP_LINES, BACK_SCRIPT, ASK_SCENE, ASK_SCRIPT, CHOICE_GO, CHOICE_WAIT, MAP_BRIGHTSTEAD, QUEST_FIND, QUEST_CLIMB, QUEST_DEFEAT, ZONE_CLEARED } from '../src/app/shimmer/open/shared/spine-champion-lines'
import { WEND_LINES, GREET_SCRIPT, MAP_LINGSTON, ATC_QUEST } from '../src/app/shimmer/open/shared/spine-atc-lines'
import { TEACH_PADS, PAD_LINES } from '../src/app/shimmer/open/ather/glade-teach-pads'
import { ROOMS } from '../src/app/shimmer/open/ather/rooms'
import { aimAt } from './lib/aim.mts'
import { installGameClock, waitFor, waitGameSeconds, gameStopwatch, type Clock } from './lib/game-time.mts'
import { playOpening } from './lib/opening.mts'
import { OPEN_EXIT_1 } from '../src/app/shimmer/open/shared/station-open-lines'
const flag = (n: string, d: string) => { const i = process.argv.indexOf(n); return i > 0 ? process.argv[i + 1] : d }
const url = flag('--url', 'https://ather.games').replace(/\/$/, ''), out = flag('--out', 'docs/looks/m402-s8c-2026-12-04'); mkdirSync(out, { recursive: true })
const sleep = (ms: number) => new Promise(r => setTimeout(r, ms)); let fails = 0
const ok = (c: boolean, m: string) => { console.log(`${c ? 'PASS' : 'FAIL'} ${m}`); if (!c) fails++ }
// M487: a poll that gates an assert counts GAME time (lib/game-time.mts): it gives up only when ms of game time AND of real time
// have passed, so a 1-3 fps EliteDesk gets the same game seconds a fast box does (never shorter than the old wall-clock poll)
let clk: Clock | null = null
const poll = async (f: () => Promise<boolean>, ms: number) => { if (clk) return (await waitFor(clk, f, { gameS: ms / 1000, pollMs: 600 })).ok
  const t = Date.now(); while (Date.now() - t < ms) { if (await f().catch(() => false)) return true; await sleep(600) } return false }
const PAR = 32
const errs: string[] = []
const br = await puppeteer.launch({ protocolTimeout: 600000, executablePath: process.env.CHROME ?? '/usr/bin/chromium-browser', args: ['--no-sandbox', '--disable-dev-shm-usage', '--mute-audio', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--window-size=1280,800'] })

async function born(p: Page) {
  await dismissStartCard(p).catch(() => false)
  const tapText = (re: RegExp) => p.evaluate((src: string) => { const r = new RegExp(src); const el = [...document.querySelectorAll('button,[role=button],div')].find(e => r.test((e as HTMLElement).innerText?.trim() ?? '')) as HTMLElement | undefined; el?.click(); return !!el }, re.source)
  if (await poll(() => p.evaluate(() => !!document.querySelector('[data-panel="birth"]')), 90000)) {
    await tapText(/^BE BORN/)
    await poll(() => p.evaluate(() => !!document.querySelector('[data-creator-done]')), 45000)
    await (await p.$('[data-creator-done]'))?.click().then(() => passBirthKit(p))
  }
}
try {
  const p: Page = await (await br.createBrowserContext()).newPage(); await p.setViewport({ width: 1280, height: 800 })
  clk = await installGameClock(p)
  p.on('pageerror', e => errs.push(String(e).slice(0, 300)))
  await p.goto(`${url}/shimmer/open/ather?spine=1&hour=13`, { waitUntil: 'load', timeout: 240000 })
  // --nyxclear0 (M448 A/B): the old towns for this tab (world/nyx-clear.ts reads the tab's sessionStorage)
  if (process.argv.includes('--nyxclear0')) await p.evaluate(() => sessionStorage.setItem('ather:nyxclear', '0'))
  await born(p)
  ok(await poll(async () => /\/shimmer\/open\/continent/.test(p.url()), 120000), `newborn on the spine is sent to the continent (${p.url()})`)
  await p.waitForFunction(() => !!(window as any).__drive && !!(window as any).__spine && !!(window as any).__course, { timeout: 240000 }).catch(() => {})
  await dismissStartCard(p).catch(() => false)
  const S = () => p.evaluate(() => (window as any).__spine?.state())
  const T = () => p.evaluate(() => (window as any).__spine?.target())
  const tp = (x: number, z: number, yaw = 0, dy?: number) => p.evaluate((a: number, b: number, c: number, d: number | null) => d === null ? (window as any).__drive.footTp(a, b, c) : (window as any).__drive.footTp(a, b, c, d), x, z, yaw, dy ?? null)
  const text = () => p.evaluate(() => document.body.innerText)
  const shot = async (n: string) => { try { await p.screenshot({ path: `${out}/${n}` }) } catch { /* slow frame */ } }
  // M396 s3b: a HUD line the game SAYS at an event (an 'item' line lives 1.8 s, a caption 8 s) can age out before a ~3 fps EliteDesk
  // reads the page once: record every text the page draws from just before the act, then ask whether the line was drawn at all
  const watchText = () => p.evaluate(() => { const w = window as any; w.__seenObs?.disconnect(); w.__seenTxt = ''
    const o = new MutationObserver(ms => { for (const m of ms) { if (m.type === 'characterData') w.__seenTxt += '\n' + (m.target.textContent ?? ''); else m.addedNodes.forEach(nd => { w.__seenTxt += '\n' + (nd.textContent ?? '') }) } if (w.__seenTxt.length > 400000) w.__seenTxt = w.__seenTxt.slice(-200000) })
    o.observe(document.body, { childList: true, subtree: true, characterData: true }); w.__seenObs = o })
  const drawn = (t: string) => p.evaluate((x: string) => document.body.innerText.includes(x) || ((window as any).__seenTxt ?? '').includes(x), t) as Promise<boolean>
  // ── s8: the walk's own helpers (the Ather page's talk, as s4/s6/s7 checks) + THE HAND-OFF ASSERT ──
  const A = (fn: string, ...args: unknown[]) => p.evaluate((f: string, a: unknown[]) => (window as any).__ather?.[f]?.(...a), fn, args)
  const bubble = () => p.evaluate(() => { const b = document.querySelector('[data-talk-bubble]'); if (!b) return null; const sc = b.querySelector('[data-talk-scene]')?.textContent ?? ''; return (b.firstElementChild?.textContent ?? '').slice(sc.length) }) as Promise<string | null>
  const scene = () => p.evaluate(() => document.querySelector('[data-talk-bubble] [data-talk-scene]')?.textContent ?? '') as Promise<string>
  const opts = () => p.evaluate(() => [...document.querySelectorAll<HTMLElement>('[data-talk-option]')].map(e => (e.textContent ?? '').replace(/^›/, '').replace(/short$/i, '').trim())) as Promise<string[]>
  const pick = async (label: string) => { const r = await p.evaluate((l: string) => { const b = [...document.querySelectorAll<HTMLButtonElement>('[data-talk-option]')].find(e => (e.textContent ?? '').replace(/^›/, '').replace(/short$/i, '').trim() === l); b?.click(); return !!b }, label); await sleep(800); return r }
  const hear = async (want: string) => { await poll(async () => (await bubble()) === want, 8000); return (await bubble()) ?? '' }
  const tut = () => p.evaluate(() => { const k = Object.keys(localStorage).find(x => x.endsWith('open.tutorial.v1')); return k ? JSON.parse(localStorage.getItem(k)!) : null }) as Promise<any>
  let shotN = 0
  /** at every hand-off: the right act + target; ONE marker (the guide's beat = the spine's target where it stands on this page, and
   *  no old-tutorial marker drawn beside it: Greg's diamond); no old-tutorial quest line (First Steps) in the journal; the map's places
   *  open exactly `places` (M403 story order); 0 page errors so far; and (`reload`) the save survives a reload. */
  const handoff = async (label: string, act: number, target: string | null, here: boolean, places: string[], reload: boolean, tour = false) => {
    ok(await poll(async () => (await S())?.act === act && (await T()) === target, 10000), `[${label}] spine act ${act}, target ${target} (${(await S())?.act} · ${await T()})`)
    if (tour) {   // s8c: act 4 'Lead on.' = Greg's tour: BY DESIGN the live tutorial leads it (its own guide + First Steps, s4/s8), not the spine
      const tb = await p.evaluate(() => (window as any).__tutBeat?.())
      const fs = await p.evaluate(() => ((window as any).__journal?.()?.entries ?? []).filter((e: any) => e.id === 'first-steps').map((e: any) => e.note))
      ok(!String(tb?.beat ?? '').startsWith('spine:'), `[${label}] the tour: the live tutorial leads, no spine beat on the guide (beat ${tb?.beat}, guides ${JSON.stringify(tb?.guides)}, First Steps ${JSON.stringify(fs)})`)
    }
    if (here) ok(await poll(async () => (await p.evaluate(() => (window as any).__tutBeat?.()))?.beat === `spine:${target}`, 12000), `[${label}] the one '!' + trail = spine:${target} (${(await p.evaluate(() => (window as any).__tutBeat?.()))?.beat})`)
    if (!tour) {
    const tb = await p.evaluate(() => (window as any).__tutBeat?.())
    ok(!(tb?.guides ?? []).includes('diamond'), `[${label}] no old-tutorial marker beside it (guides ${JSON.stringify(tb?.guides)})`)
    const fs = await p.evaluate(() => ((window as any).__journal?.()?.entries ?? []).filter((e: any) => e.id === 'first-steps').map((e: any) => e.note))
    ok(fs.length === 0, `[${label}] no old-tutorial quest line (First Steps) competing (${JSON.stringify(fs)})`)
    }
    const mo = Object.keys((await tut())?.mapOpen ?? {}).sort()
    ok(JSON.stringify(mo) === JSON.stringify([...places].sort()), `[${label}] map places open = ${JSON.stringify(places)} (${JSON.stringify(mo)})`)
    ok(errs.length === 0, `[${label}] 0 page errors so far${errs.length ? ': ' + errs.join(' | ') : ''}`)
    await shot(`hand-${++shotN}-${label.replace(/[^a-z0-9]+/gi, '-').toLowerCase()}.png`)
    if (reload) {
      await p.reload({ waitUntil: 'load', timeout: 240000 })
      await p.waitForFunction(() => !!(window as any).__spine?.state(), { timeout: 240000 }).catch(() => {})
      await sleep(3000); await dismissStartCard(p).catch(() => false)
      ok(await poll(async () => (await S())?.act === act && (await T()) === target, 20000), `[${label}] a reload keeps the save (act ${(await S())?.act}, target ${await T()})`)
    }
  }
  await handoff('act 1 (newborn at the Station)', 1, 'veyra', true, [], true)
  // M422 (Alex 12-04): no courser at the Station for the newborn: it waits parked at Kael's yard (> 1 km out)
  { const st = await p.evaluate(() => (window as any).__spine.spot('veyra')), c = await p.evaluate(() => (window as any).__drive.state())
    ok(!!st && Math.hypot(c.x - st.x, c.z - st.z) > 1000, `M422: act 1: no courser at the Station (${st ? (Math.hypot(c.x - st.x, c.z - st.z) / 1000).toFixed(2) : '?'} km out)`) }
  // ── act 1, as s1's check (fast run only) ──
  const meta = JSON.parse(readFileSync('public/open/continent.json', 'utf8')) as RegionMeta
  const raw = gunzipSync(readFileSync('public/open/continent.bin.gz'))
  const R = makeRegion(meta, new Int16Array(raw.buffer, raw.byteOffset, raw.byteLength / 2))
  // M448: the world AS THE PAGE BUILDS IT: Alex's live published Nyx layer (served, no build) + the bore fit + the Station cut.
  // Rune Hold is planned off the ground, so a sculpt moves its Station: v0075 (12-05 19:13Z) moved the door 5.3 m and a check
  // reading the raw export stood the keeper beside it ('T1 at the desk' FAIL from then on)
  applyNyxLayer(R.meta as never, R.h, cleanEdits(await (await fetch(`${url}/shimmer/open/nyx-edits`, { cache: 'no-store' })).json()))
  fitBoreMouths(R); const door = stationDoor(cutStationFor(R)!.frame)
  const yardSite = shipyardSites(R).find(q => q.key === KAEL_SHIPYARD)!, yardGate = plotToWorld(yardSite.plot.frame, 0, -PLOT / 2 - 12)
  const station = doorsCached(R, 'rune-hold').find(d => d.key === 'front:station')!
  const sfx = Math.cos(station.b.yaw), sfz = Math.sin(station.b.yaw), syaw = Math.atan2(sfx, sfz)
  const talkTo = async (until: RegExp) => {
    await tp(station.at.x + sfx * 0.8, station.at.z + sfz * 0.8, syaw)
    await poll(async () => await p.evaluate(() => (window as any).__market?.reach()) === 'front:station', 20000)
    await p.keyboard.press('KeyE')
    return poll(async () => until.test(await text()), 8000)
  }
  const click = (label: string) => p.evaluate((l: string) => { const b = [...document.querySelectorAll('[data-talk-option]')].find(e => (e as HTMLElement).innerText.replace(/^\s*›?\s*/, '').trim() === l) as HTMLElement | undefined; b?.click(); return !!b }, label)
  const through = async (last: string, n: number) => { for (let i = 0; i < n; i++) { await click('…'); await sleep(350) } await click(last); await sleep(600) }
  const car = () => p.evaluate(() => { const s = (window as any).__drive.state(); const f = (window as any).__drive.foot(); return { x: s.x, z: s.z, y: s.y, mode: f.mode } })
  // M432/M521 (052ddc437): T1 is no longer a desk talk: the newborn's OPENING says it on the course (station:open-exit-1), and the
  // Station door holds until the opening has played (act 1, intro not heard). The walk PLAYS the opening as a keeper (lib/opening.mts:
  // W, the view, X, O) instead of the old teleport-to-the-door + E. (Was: 'act 1: T1 at the desk' = E at the door, 'Three stops'.)
  await watchText()
  { const op = await playOpening(p, clk!)
    ok(op.ok, `act 1: the opening plays through (intro heard ${op.intro}, the counter's Veyra back ${op.doorBack}; steps ${op.steps.join(',')}${op.why ? '; ' + op.why : ''})`)
    ok(await drawn(OPEN_EXIT_1), `act 1: T1 = her briefing in the opening ("${OPEN_EXIT_1}")`) }
  { const c0 = await car()
    await tp(c0.x + 2.2, c0.z, 0); await sleep(1500); await p.keyboard.press('KeyE'); await sleep(2500)
    ok((await car()).mode === 'foot' && !/E · Get in/i.test(await text()), `act 1: E at the parked Courser does not get in (walked; ${JSON.stringify(await car())})`) }
  const course = await p.evaluate(() => (window as any).__course.course())
  const g = course.gates
  await tp(g[0].x, g[0].z, Math.atan2(-course.fx, -course.fz))
  ok(await poll(async () => !!(await p.evaluate(() => (window as any).__course.run())), 15000), 'act 1: standing in the start gate starts the clock (M432 s5: after the 3-2-1 = 3 game s; the wait ends on the run starting)')   // poll = GAME time (M487)
  const nextIs = () => p.evaluate(() => (window as any).__course.run()?.next ?? -1)
  for (let i = 1; i < g.length - 1; i++) { await tp(g[i].x, g[i].z, Math.atan2(-course.fx, -course.fz)); await poll(async () => (await nextIs()) > i, 10000) }
  for (const q of course.plates) for (let n = 0; n < 12 && !((await p.evaluate(() => (window as any).__course.run()))?.hit ?? []).includes(q.id); n++) { await p.evaluate((id: number) => (window as any).__course.shoot(id), q.id); await sleep(150) }   // M431: 9 plates, 3 mobile (one may cross another's line: shoot again)
  await sleep(300); await tp(g[g.length - 1].x, g[g.length - 1].z, 0)
  await poll(async () => !(await p.evaluate(() => (window as any).__course.run())), 6000)
  ok((await S())?.verdict === 'pass', `act 1: fast run passes (${JSON.stringify(await p.evaluate(() => (window as any).__course.last()))})`)
  ok(/par 0:45 · plates 9\/9/.test(await text()), 'finish label: par shown m:ss (signed label; M431 v2: par 0:45, 9 plates)')
  await talkTo(/Not bad\./); await through('…', 3)
  // M522: the pass talk gained Veyra's keys line (KEYS_HAND): answer whatever is still up
  for (let i = 0; i < 6 && await p.evaluate(() => !!document.querySelector('[data-talk-option]')); i++) { await click('…'); await sleep(500) }
  const a2 = await S()
  ok(a2?.act === 2 && !a2.arrived && (await T()) === 'yard', `act 2, marker on Kael's yard (${await T()})`)
  // M522 (ruled athernyx 2bb64f6, live 12-09): the pass hands the keys INTO THE PACK, WORN; her own courser waits just outside the
  // Station door (never at Kael's yard); the tracker 'Drive to the yard.'. (Was: act 2 walked, keys from the yard's mailbox.)
  const wornNow = () => p.evaluate(() => { for (let i = 0; i < localStorage.length; i++) { const k = localStorage.key(i)!; if (k.endsWith('open.loadout.v1')) return JSON.parse(localStorage.getItem(k)!).keys ?? null } return null })
  ok(await poll(async () => !!(await S())?.courser && (await wornNow()) === 'courser_keys', 10000), `M522: act 2: the courser hers, the keys worn (${JSON.stringify((await S())?.courser)}, ${await wornNow()})`)
  { const c = await car(); ok(Math.hypot(c.x - door.x, c.z - door.z) <= STATION_PARK_MAX && Math.hypot(c.x - yardGate.x, c.z - yardGate.z) > 1000, `M522: it waits outside the Station door (${Math.hypot(c.x - door.x, c.z - door.z).toFixed(1)} m), not at Kael's yard (${(Math.hypot(c.x - yardGate.x, c.z - yardGate.z) / 1000).toFixed(2)} km)`) }
  ok(await poll(async () => (await text()).replace(/\s+/g, ' ').includes(ACT2_QUEST_DRIVE), 8000), `M522: the tracker "${ACT2_QUEST_DRIVE}"`)
  await handoff('act 2 (to the yard)', 2, 'yard', true, [], false)

  // ── act 2 (M522): DRIVE to the yard: in at the Station door, the 1.4 km run stood in (placed 60 m short of Kael's gate), out ──
  { const c = await car(); await tp(c.x + 2.2, c.z, 0) }
  ok(await poll(async () => /E · Get in/i.test(await text()), 10000), 'M522: act 2 beside the courser: "E · Get in"')
  await p.keyboard.press('KeyE')
  ok(await poll(async () => (await car()).mode === 'drive', 8000), 'M522: act 2: at the wheel')
  { const dl = Math.hypot(door.x - yardGate.x, door.z - yardGate.z), sx = yardGate.x + (door.x - yardGate.x) / dl * 60, sz = yardGate.z + (door.z - yardGate.z) / dl * 60
    await p.evaluate((x: number, z: number, y: number) => (window as any).__drive.tp(x, z, y, 0), sx, sz, Math.atan2(-(yardGate.x - sx), -(yardGate.z - sz))) }
  await p.evaluate(() => (window as any).__drive.input({ throttle: 1, steer: 0 })); await waitGameSeconds(clk!, 3)
  await p.evaluate(() => (window as any).__drive.input({ throttle: 0, steer: 0, brake: 1 } as any)); await waitGameSeconds(clk!, 2); await p.evaluate(() => (window as any).__drive.input(null))
  await p.evaluate(() => (window as any).__drive.seat()); await waitGameSeconds(clk!, 1.5)
  { const c = await car(); ok(c.mode === 'foot' && Math.hypot(c.x - yardGate.x, c.z - yardGate.z) < 80, `M522: out of the car by Kael's yard (${Math.hypot(c.x - yardGate.x, c.z - yardGate.z).toFixed(0)} m from the gate)`)
    ok(await poll(async () => { const sc = (await S())?.courser; return !!sc && Math.hypot(sc.x - c.x, sc.z - c.z) < 1 }, 3000), 'M522: got out = parked there (the save)') }
  await p.waitForFunction(() => !!(window as any).__spineYard && !!(window as any).__mailbox?.at(), { timeout: 60000 }).catch(() => {})
  const at = await p.evaluate(() => (window as any).__mailbox.at()) as { x: number; z: number; y: number; stand: { x: number; z: number; yaw: number } }
  const box = () => p.evaluate(() => ((window as any).__mail?.box() ?? []).map((m: any) => m.mid)) as Promise<string[]>
  ok((await box()).length === 0, 'before the yard: the mailbox is empty')
  // the yard is far from Rune Hold: the ground there streams in after the jump, so stand again until the walker is on the yard floor
  const standAt = async (x: number, z: number, yaw: number, until: () => Promise<boolean>, ms = 60000) => { const sw = gameStopwatch(clk!); await sw.start()
    for (;;) { await tp(x, z, yaw, -0.3); if (await poll(until, 8000)) return true; const e = await sw.read(); if ((e.gameS * 1000 >= ms && e.realS * 1000 >= ms) || e.realS * 1000 >= ms * 15) return false } }
  ok(await standAt(at.stand.x, at.stand.z, at.stand.yaw, async () => (await S())?.arrived === true), 'T5: walking into the yard arrives (spine.arrived)')
  if (!(await S())?.arrived) console.log('  diag foot:', JSON.stringify(await p.evaluate(() => (window as any).__drive.foot?.())), 'box', JSON.stringify(at))
  ok(await poll(async () => /Nobody home\. He comes and goes\./.test(await text()), 8000), 'T5: "Nobody home. He comes and goes."')
  // T6 is a caption (8 s ttl) said the frame the keeper is in the box's reach, and the yard stand IS in reach: it fires beside T5.
  // Read it now (12-04: read after the shot + standAt, its 8 s could run out first on the EliteDesk: 2 of 4 walks FAILED here)
  ok(await poll(async () => /Mailbox\. Something's in it\./.test(await text()), 6000), 'T6 prompt: "Mailbox. Something\'s in it." (the yard stand is in the box\'s reach)')
  await sleep(1500); await shot('a-yard-arrive.png')
  ok(JSON.stringify(await box()) === '["spine:kael-rifle","spine:kael-note"]', `M522: the mailbox has 2 (rifle + note; the keys came at the Station): ${JSON.stringify(await box())}`)
  ok((await T()) === 'mailbox' && /Look around the yard\./.test(await text()), `marker on the mailbox, quest "Look around the yard." (${await T()})`)
  ok(await standAt(at.stand.x, at.stand.z, at.stand.yaw, () => p.evaluate(() => (window as any).__mailbox.reach() === true), 30000), 'in reach of the box')
  await p.keyboard.press('KeyE')
  ok(await poll(async () => p.evaluate(() => document.querySelectorAll('[data-panel="mailbox"] [data-mail]').length === 2), 15000), 'E opens the mailbox: 2 entries listed')
  await sleep(800); await shot('b-mailbox-three.png')
  await p.click('[data-mail-take-all] button')
  ok(await poll(async () => p.evaluate(() => !!document.querySelector('[data-panel="kael-note"]')), 15000), 'Take all: the note opens')
  ok(await poll(() => p.evaluate(() => !document.querySelector('[data-panel="mailbox"]')), 8000), 'the mailbox panel gave way to the note')
  ok((await box()).length === 0, 'the box is empty')
  const kit = await p.evaluate(() => { let rifle = false, keys = 0
    for (let i = 0; i < localStorage.length; i++) { const k = localStorage.key(i)!
      if (k.endsWith('open.loadout.v1')) { const l = JSON.parse(localStorage.getItem(k)!); rifle ||= l.guns?.includes('charred-rifle') && l.primary === 'charred-rifle' }
      if (k.endsWith('open.inv.v1')) for (const s of JSON.parse(localStorage.getItem(k)!).slots) { if (s?.id === 'courser_keys') keys += s.n; if (s?.id === 'charred-rifle') keys += 100 } }
    return { rifle, keys } })
  ok(kit.rifle && kit.keys === 1, `rifle OWNED + worn as primary, ONE ring of Courser keys in the bag (the Station's), no rifle in the bag (${JSON.stringify(kit)})`)
  const note = await p.evaluate(() => (document.querySelector('[data-note-body]') as HTMLElement)?.innerText ?? '')
  ok(/If you're reading this, I'm not back yet\./.test(note) && /Fallen Cap/.test(note) && /Tell her you don't know\./.test(note) && /— Kael/.test(note), "Kael's note reads the signed text")
  await shot('c-kael-note.png')
  // diag (12-09 edesk red: the click left noteRead false): what sits on top of the Close button's centre, and the panel after
  const hitAt = () => p.evaluate(() => { const b = document.querySelector('[data-note-close] button'); if (!b) return 'no button'; const r = b.getBoundingClientRect(), e = document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2)
    return e === b || b.contains(e) ? 'the button' : (e ? `${e.tagName}.${String((e as HTMLElement).className).slice(0, 80)} ${(e as HTMLElement).outerHTML.slice(0, 160)}` : 'nothing') })
  const hit0 = await hitAt()
  await p.click('[data-note-close] button')
  const closed = await poll(async () => (await S())?.noteRead === true, 8000)
  if (!closed) console.log(`  diag note close: top of the button before the click = ${hit0}; now ${await hitAt()}; panel up ${await p.evaluate(() => !!document.querySelector('[data-panel="kael-note"]'))}; spine ${JSON.stringify(await S())}`)
  ok(closed, 'closing the note = read (T7)')
  if (process.argv.includes('--stop-at-note')) throw new Error(`--stop-at-note: stopped after the note leg (${fails} FAIL so far)`)   // a short diag run
  ok(await poll(async () => (await T()) === 'ship', 4000) && /Kael's gone\. Find out what's wrong with the ship\./.test(await text()), `T7 quest, marker on the ship (${await T()})`)
  await handoff('act 2 (note read: the ship)', 2, 'ship', true, [], true)
  // the guide re-points on its own half-second tick (a few fps here): wait for it
  const beatIs = async (b: string) => { await poll(async () => (await p.evaluate(() => (window as any).__tutBeat?.()))?.beat === b, 8000); return p.evaluate(() => (window as any).__tutBeat?.()) }
  const b2 = await beatIs('spine:ship')
  ok(b2?.beat === 'spine:ship', `the '!' + trail points at the ship (${b2?.beat})`)
  const st = await p.evaluate(() => (window as any).__spineYard.stand())
  const atShip = await standAt(st.x, st.z, 0, async () => (await p.evaluate(() => (window as any).__spineYard.at().ship)) === true, 30000)
  if (!atShip) console.log('  diag ship reach:', JSON.stringify(await p.evaluate(() => { const w = window as any
    return { stand: w.__spineYard?.stand?.(), yard: w.__spineYard?.yard?.(), at: w.__spineYard?.at?.(), spot: w.__spine?.spot?.('ship'), foot: w.__drive?.foot?.(), spine: w.__spine?.state?.(), url: location.href } })))
  if (!atShip) await shot('d-ship-miss.png')   // the frame where the walker stands when the reach is missed
  ok(atShip, 'at the outlined ship: in reach')
  if (process.argv.includes('--stop-at-ship')) throw new Error(`--stop-at-ship: stopped after the ship reach leg (${fails} FAIL so far)`)   // a short diag run
  await sleep(1500); await shot('d-ship-outlined.png')
  { const f = await p.evaluate(() => (window as any).__drive.foot()), sp = await p.evaluate(() => (window as any).__spine.spot('ship'))
    const d = Math.hypot(f.px - sp.x, f.pz - sp.z)
    ok(d < 50 && /Kael's gone\. Find out what's wrong with the ship\. · here/.test(await text()), `s2 fix: at the ship the quest line measures from the walker: ${d.toFixed(1)} m, reads "here"`) }
  await p.keyboard.press('KeyE')
  ok(await poll(async () => (await S())?.act === 3, 8000), 'E at the ship (T8) -> act 3')
  ok(/It's not going anywhere like this\./.test(await text()) && /Take the Courser back to Veyra\. Tell her\./.test(await text()), 'T8 narration + quest back to Veyra')
  // s3: act 3's marker is the Courser now (s2's 'marker on Veyra' moved to after the drive, below)
  // ── act 3 (s3): the Courser home ──
  ok(/Take the Courser back to Veyra\. Tell her\./.test(await text()) && (await T()) === 'courser', `act 3: quest + marker on the Courser (${await T()})`)
  // S8C SEAM: a reload in act 3 BEFORE the drive used to seat the keeper AT THE WHEEL (the continent's own start) by the yard,
  // skipping T8's prompt by the car. Now (spine.ts spineLoadStart): on foot, by Kael's Courser at his gate; and no road-start card
  // T8's caption can come and go during the reload's own waits (a few fps here): a recorder on the new document notes it the moment it shows
  await p.evaluateOnNewDocument(() => { const w = window as any; const t = setInterval(() => { if (/Your Courser\. Keys are in your pack\./.test(document.body?.textContent ?? '')) { w.__t8seen = true; clearInterval(t) } }, 200); setTimeout(() => clearInterval(t), 180000) })
  await handoff('act 3 (the Courser)', 3, 'courser', true, [], true)
  await p.waitForFunction(() => !!(window as any).__drive?.foot, { timeout: 120000 }).catch(() => {})
  await sleep(2000)
  { const f = await p.evaluate(() => (window as any).__drive.foot()), c = await car()
    ok(f.mode === 'foot' && Math.hypot(f.px - c.x, f.pz - c.z) < 8, `S8C SEAM: after a reload in act 3 the keeper stands ON FOOT by the Courser (${f.mode}, ${Math.hypot(f.px - c.x, f.pz - c.z).toFixed(1)} m)`) }
  ok(!/Press any key to drive/.test(await text()), "S8C SEAM: no road-start card after the reload (it hid the HUD)")
  ok(await poll(async () => (await text()).includes('Take the Courser back to Veyra. Tell her.'), 10000), 'S8C SEAM: the HUD is up: the act 3 quest line shows')
  // T8's prompt is said ONCE per page, the first time she is in reach of the car with the keys: after this reload she is (on foot by it)
  const t8AtReload = await poll(async () => /Your Courser\. Keys are in your pack\./.test(await text()) || await p.evaluate(() => (window as any).__t8seen === true), 15000)
  ok(t8AtReload, 'S8C SEAM: T8\'s prompt by the Courser after the reload (not skipped): "Your Courser. Keys are in your pack."')
  await shot('e0-act3-reload-on-foot.png')
  const stDesk = await p.evaluate(() => (window as any).__spine.spot('veyra'))
  ok(await poll(async () => { const c = await car(); return Math.hypot(c.x - stDesk.x, c.z - stDesk.z) > 1000 }, 10000), `the Courser waits by Kael's yard, ${(Math.hypot((await car()).x - stDesk.x, (await car()).z - stDesk.z) / 1000).toFixed(2)} km from the Station`)
  const b4 = await beatIs('spine:courser')
  ok(b4?.beat === 'spine:courser', `the '!' + trail points at the Courser (${b4?.beat})`)
  await shot('e-act3-courser.png')
  // the keeper's name for the scene boxes (the birth kit may leave none: set one the way the roster does)
  const who = await p.evaluate(() => { let pre = ''; for (let i = 0; i < localStorage.length; i++) { const k = localStorage.key(i)!; if (k.endsWith('open.spine.v1')) pre = k.slice(0, -'open.spine.v1'.length) }
    const have = localStorage.getItem(pre + 'open.keeper.name.v1'); if (!have) localStorage.setItem(pre + 'open.keeper.name.v1', 'Ash'); return localStorage.getItem(pre + 'open.keeper.name.v1') })
  console.log('  keeper name:', who)
  // M422 (Alex 12-04): the keys are WORN to drive: P · Character · Keys; wearing them calls the courser to her side
  await p.keyboard.press('KeyP'); await poll(() => p.evaluate(() => !!document.querySelector('[data-slot-id="keys"]')), 10000)
  // M522: worn since the Station's pass: off first, so the put-on below is one (M422: a put-on is what calls it)
  if ((await wornNow()) === 'courser_keys') { await p.click('[data-slot-id="keys"] > button'); await sleep(400); await p.click('[data-slot-id="keys"] [data-keys-off]').catch(() => {}); await sleep(400)
    await p.keyboard.press('KeyP'); await sleep(600); await p.keyboard.press('KeyP'); await poll(() => p.evaluate(() => !!document.querySelector('[data-slot-id="keys"]')), 10000) }
  ok((await wornNow()) === null, `M522: keys taken off before the put-on (${await wornNow()})`)
  await p.click('[data-slot-id="keys"] > button'); await sleep(400)
  await p.click('[data-slot-id="keys"] [data-option="courser_keys"]').catch(() => {}); await sleep(400)
  await p.keyboard.press('KeyP'); await sleep(800)
  ok(await poll(async () => { const f = await p.evaluate(() => (window as any).__drive.foot()), c = await car(); return Math.hypot(f.px - c.x, f.pz - c.z) < 6 }, 8000) && (await wornNow()) === 'courser_keys', 'M422: keys worn (Character › Keys): the Courser is beside her')
  const c1 = await car()
  // (T8's prompt is once per page and this page already said it at the reload, asserted above: here only stand in reach)
  ok(await standAt(c1.x + 2.2, c1.z, 0, async () => /E · Get in/i.test(await text()), 30000), 'in reach of the Courser again (T8 seen at the reload)')
  ok(/E · Get in/i.test(await text()), 'with the keys WORN: "E · Get in"')
  // S8D SEAM: the E prompt row and the quest line are STACKED (the prompt drew over the quest line, s8c's e0 shot)
  { // (no named function inside evaluate: tsx's __name helper is not defined in the page)
    const r = await p.evaluate(() => { const q = document.querySelector('[data-hud="objective"]'), e = document.querySelector('[data-hud="prompt"]')
      const qk = q?.getBoundingClientRect(), ek = e?.getBoundingClientRect()
      return { q: qk ? { top: Math.round(qk.top), bottom: Math.round(qk.bottom) } : null, e: ek ? { top: Math.round(ek.top), bottom: Math.round(ek.bottom) } : null, eText: e?.textContent ?? '' } })
    ok(!!r.q && !!r.e && /E · Get in/i.test(r.eText) && r.e.bottom <= r.q.top, `S8D SEAM: 'E · Get in' stacked above the quest line, no overlap (prompt ${JSON.stringify(r.e)}, quest ${JSON.stringify(r.q)})`) }
  await sleep(800); await shot('f-courser-keys.png')
  await p.keyboard.press('KeyE')
  ok(await poll(async () => (await car()).mode === 'drive', 8000), 'E: at the wheel (keys in the pack)')
  ok(await poll(async () => /W \/ S drive · A D steer · Space handbrake · E get out/.test(await text()), 6000), 'the drive hint shows (driving mini tutorial)')
  ok(await poll(async () => (await T()) === 'station', 4000), `at the wheel the marker is the Station (${await T()})`)
  await p.evaluate(() => (window as any).__drive.input({ throttle: 1, steer: 0 })); { const w = await waitGameSeconds(clk!, 4); console.log(`  M487 game clock: throttle held ${w.gameS.toFixed(2)} game s over ${w.realS.toFixed(1)} real s`) }   // M487: 4 s of GAME throttle
  const sp1 = await p.evaluate(() => (window as any).__drive.state()); await p.evaluate(() => (window as any).__drive.input(null))
  ok(Math.hypot(sp1.vx, sp1.vz) > 1 || Math.hypot(sp1.x - c1.x, sp1.z - c1.z) > 3, `she drives (moved ${Math.hypot(sp1.x - c1.x, sp1.z - c1.z).toFixed(1)} m)`)
  await shot('g-driving.png')
  // the 1.4 km run to the Station is stood in: the car is placed by the Station, stopped, at the wheel
  const sx = station.at.x + sfx * 25, sz = station.at.z + sfz * 25
  for (let i = 0; i < 6 && !(await S())?.drove; i++) { await p.evaluate((x: number, z: number, y: number) => (window as any).__drive.tp(x, z, y, 0), sx, sz, Math.atan2(-(station.at.x - sx), -(station.at.z - sz))); await poll(async () => (await S())?.drove === true, 8000) }
  ok((await S())?.drove === true && (await S())?.act === 3, 'stopped at the Station at the wheel: drove (still act 3)')
  ok(await poll(async () => (await T()) === 'veyra', 4000), `marker on Veyra (${await T()})`)
  // the map, BEFORE T10: Gale Haven not uncovered
  await p.evaluate(() => (document.querySelector('[data-map="mini"]') as HTMLElement)?.click())
  ok(await poll(async () => p.evaluate(() => !!document.querySelector('[data-map="base"]')), 8000), 'the map opens (minimap click)')
  const marks0 = await p.evaluate(() => document.querySelector('[data-map="base"]')?.getAttribute('data-shop-marks') ?? '')
  ok(!/gale-haven/.test(marks0), 'before T10 Gale Haven is not on the map')
  await p.keyboard.press('Escape'); await sleep(800)
  if (await p.evaluate(() => !!document.querySelector('[data-map="base"]'))) { await p.keyboard.press('KeyM'); await sleep(800) }
  ok(!(await p.evaluate(() => !!document.querySelector('[data-map="base"]'))), 'map closed')
  await p.evaluate(() => (window as any).__drive.seat()); await poll(async () => (await car()).mode === 'foot', 6000)
  ok(await talkTo(/Did he say where\?/), 'T9 at the desk: "Did he say where?"')
  const t9 = await text()
  // M523 s3 (lark 12-10a F2, signed 12-10): the scene is narration to the keeper ('you'), no name and never 'the Player'
  ok(t9.includes('She sees you coming and puts the pen down.') && !/the Player/.test(t9) && !t9.includes(`She sees ${who} coming`), `T9 scene as narration, no name (${who})`)
  await sleep(600); await shot('h-t9.png')
  ok(await click('No.'), 'the Player answers "No."'); await sleep(600)
  ok(/No\. He wouldn't\. Not to me\./.test(await text()), 'T9: "No. He wouldn\'t. Not to me."')
  for (let i = 0; i < 4; i++) { await click('…'); await sleep(450) }
  ok(/Hollis will tell you what it needs\. The parts are in Gale Haven\./.test(await text()), 'T10.1: Hollis, Gale Haven (lark 12-10d D1 re-sign)')
  await click('…'); await sleep(600)
  const t10 = await text()
  ok(/Nobody asks what's on the other side of the old gate\. I'd not make a habit of it\./.test(t10), 'T10.3: the old gate\'s warning (12-10d D1; T10.2 cut)')
  ok(t10.includes("She taps the map on her desk, once, at a spot you can't make out.") && !/the Player/.test(t10), 'T10 scene as narration (12-10a F2)')
  await shot('i-t10.png')
  await watchText()
  await click('…')
  ok(await poll(async () => p.evaluate(() => !!document.querySelector('[data-map="base"]')), 8000), 'T10 done: the map opens')
  ok(await poll(() => drawn('Map updated. Gale Haven.'), 5000), '"Map updated. Gale Haven." (drawn: an item line, 1.8 s)')
  const marks1 = await p.evaluate(() => document.querySelector('[data-map="base"]')?.getAttribute('data-shop-marks') ?? '')
  // M448 (Alex 12-05): with Nyx's buildings off (the browser default; ?nyxclear=0 = the old towns) Gale Haven has no gun shop
  // to mark. ★ M448 s2 CHANGED THIS ASSERT BECAUSE THE RULING CHANGED (Alex 12-05 17:52, keep live the lost functions): the
  // stand-ins' courser lot (Rune Hold) and courser yard (Fernhollow) are marked where uncovered; NOTHING else, none in Gale Haven
  const nyxOff = await p.evaluate(() => !!(window as any).__towns?.nyxClear)
  const STAND_IN_MARKS = ['front:courserlot:rune-hold', 'front:courseryard:unnamed-village-24']
  const keys1 = marks1.split(',').filter(Boolean)
  // ★ M448 s4: s3 (Alex 12-06 morning: ALL working shops back as stand-ins) brought every gun shop back, Gale Haven's incl., so its
  // shop is marked again with the clear on as off (STAND_IN_MARKS is the s2 record; unread)
  void STAND_IN_MARKS
  ok(/front:gunshop:gale-haven/.test(marks1), `Gale Haven uncovered on the map (its shops marked${nyxOff ? ': stand-ins since M448 s3' : ''}: ${marks1 || '(none)'})`)
  await sleep(1200); await shot('j-map-gale-haven.png')
  const s4 = await S()
  ok(s4?.act === 4 && s4.galeHaven, `spine = act 4 (${JSON.stringify({ act: s4?.act, drove: s4?.drove, galeHaven: s4?.galeHaven })})`)
  ok(await poll(async () => (await T()) === 'hollis', 4000), `marker on Hollis's shop first (M523 F4) (${await T()})`)
  await p.keyboard.press('Escape'); await sleep(800)
  if (await p.evaluate(() => !!document.querySelector('[data-map="base"]'))) { await p.keyboard.press('KeyM'); await sleep(800) }
  const b5 = await beatIs('spine:hollis')
  ok(b5?.beat === 'spine:hollis', `the '!' + trail points at Hollis's shop (M523 F4) (${b5?.beat})`)
  await shot('k-act4-gate.png')
  ok(await talkTo(/Hollis\. Then the gate\. Go on\./), 'act 4: Veyra\'s T10 bark')
  await click('…'); await sleep(400)
  await p.reload({ waitUntil: 'load', timeout: 240000 })
  await p.waitForFunction(() => !!(window as any).__spine && !!(window as any).__drive, { timeout: 240000 }).catch(() => {})
  await sleep(3000)
  ok((await S())?.act === 4 && (await S())?.galeHaven === true, 'a reload: still act 4, Gale Haven kept')
  await handoff('act 4 (continent)', 4, 'hollis', true, [], false)   // M523 F4: Hollis first

  // ── act 4: the Rune Hold gate (s4) ──
  // S8C SEAM: the continent's road-start card ('Press any key to drive') no longer comes up on the spine after a reload, so the
  // HUD (marker + quest line) shows at once
  ok(!/Press any key to drive/.test(await text()), 'S8C SEAM: after the act 4 reload: no road-start card, no key pressed')
  // (act 4 on the continent has no quest line, spineQuest = null: the HUD = the minimap + the marker's '!' (handoff below))
  { const q = spineQuest((await S())!); ok(await poll(() => p.evaluate(() => !!document.querySelector('[data-map="mini"]')), 10000) && (!q || (await text()).includes(q)), `S8C SEAM: the HUD is up under no card (minimap shown; quest line ${JSON.stringify(q)})`) }
  await p.waitForFunction(() => !!(window as any).__spineGate, { timeout: 120000 }).catch(() => {})
  const gate = await p.evaluate(() => (window as any).__spineGate.at())
  let near = false
  for (let i = 0; i < 6 && !near; i++) { await p.evaluate((x: number, z: number) => (window as any).__drive.footTp(x + 2, z, 0), gate.x, gate.z); near = await poll(() => p.evaluate(() => (window as any).__spineGate.near() === true), 8000) }
  ok(near, 'act 4: standing in the Rune Hold gate (in reach)')
  ok(await poll(async () => (await p.evaluate(() => document.body.textContent ?? '')).includes(`E · ${GATE_PROMPT}`), 6000), `the prompt "E · ${GATE_PROMPT}"`)
  await waitGameSeconds(clk!, 10)   // M487: 10 s of game time (and >= 10 s real): an 8 s caption timer has run out on either clock
  ok((await p.evaluate(() => document.body.textContent ?? '')).includes(`E · ${GATE_PROMPT}`), 'S8 SEAM: the gate prompt is still up 10 s later while the keeper stands in the gate (was an 8 s caption)')
  await dismissStartCard(p).catch(() => false); await sleep(800); await shot('d-act4-gate-prompt.png')
  await p.keyboard.press('KeyE')
  ok(await poll(async () => /\/shimmer\/open\/ather/.test(p.url()), 60000), `E: through the gate to the Ather page (${p.url()})`)
  await p.waitForFunction(() => !!(window as any).__ather?.zone, { timeout: 240000 }).catch(() => {})
  ok(await poll(async () => (await A('zone')) === 'glade', 90000), `in the Glade (zone ${await A('zone')})`)
  ok((await hear(T11[0])) === T11[0] && (await scene()) === T11_SCENE, 'T11 opens on its own (scene + line 1)')
  await dismissStartCard(p).catch(() => false); await shot('e-act4-t11.png')
  await pick(ANSWERS.more); await pick(ANSWERS.more)
  ok((await hear(WHERE_BOUND)) === WHERE_BOUND, 'where bound?')
  await pick(WHERE_ANSWER); await pick(ANSWERS.more)
  ok(JSON.stringify(await opts()) === JSON.stringify([SPLIT_MAIN, SPLIT_ASK]), `THE SPLIT: ${JSON.stringify(await opts())}`)
  // s8c: the walk takes the TOUR ('What is this place?' -> Lead on.): only the tour leads on to act 5 (main = the Gale Haven leg, unbuilt)
  ok(await pick(SPLIT_ASK), 'What is this place?')
  ok((await hear(T14[0])) === T14[0], 'T14 line 1')
  await pick(ANSWERS.more); await pick(ANSWERS.more)
  ok((await hear(T14[2])) === T14[2] && (await scene()) === T14_SCENE, 'T14 line 3 + scene')
  await pick(ANSWERS.more); ok((await hear(STAY)) === STAY && JSON.stringify(await opts()) === JSON.stringify([STAY_YES, STAY_NO]), 'glade:stay > Lead on. / Another time.')
  await pick(STAY_YES); ok((await hear(HUB_OPEN)) === HUB_OPEN, 'Lead on. -> greg.t4.hub.open (the live hub)')
  await pick(ANSWERS.bye); await sleep(1500)
  await handoff('act 4 (Glade, Lead on: the tour)', 4, 'tour', false, [], true, true)
  await shot('f-act4-tour.png')

  if (await bubble() !== null) { await p.keyboard.press('Escape'); await sleep(700) }

  // ── the tour (s8c, STAND-IN, as s5's check seeds it): Greg's hub, the eight stops (Bonn, Hazel, Otto, Sax, Tess, Yarrow, Mallow,
  //    Fennel) and the Glade's teach pads (Otto's smith pad = a first real craft) are the live Beat 1 + M155 tour + M404 pads, each
  //    walked by its own check (glade-friends-check, m155, m404). Written on THIS keeper's keys where they leave the save:
  //    tutorial-script seedTutAt('gate-ask') (the tour walked, the gate ask owed), every pad used, Yarrow's rinquest done. ──
  const pre = await p.evaluate(() => { for (let i = 0; i < localStorage.length; i++) { const k = localStorage.key(i)!; if (k.endsWith('open.spine.v1')) return k.slice(0, -'open.spine.v1'.length) } return null })
  ok(pre !== null, `tour stand-in: found this keeper's spine key (prefix '${pre}')`)
  const T5 = { ...(seedTutAt('gate-ask') as object), mapOpen: {} }
  await p.evaluate((a: any) => {
    const tk = Object.keys(localStorage).find(x => x.endsWith('open.tutorial.v1')) ?? a.pre + 'open.tutorial.v1'
    localStorage.setItem(tk, JSON.stringify(a.T5))
    localStorage.setItem(a.pre + 'open.rinquest.v1', JSON.stringify({ v: 1, state: 'done', step: 0 }))
  }, { pre, T5 } as any)
  await p.goto(`${url}/shimmer/open/ather?spine=1&hour=13`, { waitUntil: 'load', timeout: 240000 })
  await p.waitForFunction(() => !!(window as any).__ather?.zone && !!(window as any).__spine, { timeout: 240000 }).catch(() => {})
  await sleep(2000); await dismissStartCard(p).catch(() => false)
  if ((await A('zone')) !== 'glade') { await A('travel', { kind: 'glade' }) }
  ok(await poll(async () => (await A('zone')) === 'glade', 90000), `the tour walked: in the Glade (zone ${await A('zone')})`)
  ok((await S())?.act === 4 && (await S())?.split === 'tour', `still act 4 on the tour (${JSON.stringify(await S())?.slice(0, 80)})`)

  // ── M404 s5: the teach pads PLAYED (Alex 12-04 ruling A: Otto's teach line heard at his pad = the Smith pad visited) ──
  ok(await poll(() => p.evaluate(() => !!(window as any).__gladePads), 30000), 'pads: __gladePads up (the spine draws the pads)')
  await sleep(3000)
  const pads5 = await p.evaluate(() => (window as any).__gladePads.spots()) as { pad: string; x: number; z: number; yaw: number }[]
  ok(pads5.length === 6 && JSON.stringify((await p.evaluate(() => (window as any).__gladePads.save()))?.used ?? []) === '[]', `pads: six, none used yet (${pads5.map(x => x.pad).join(',')})`)
  const greg4 = async () => { await A('open', 'greg'); await poll(async () => !!(await bubble()), 10000); await sleep(600); for (let i = 0; i < 6 && (await bubble()) !== null; i++) { await p.keyboard.press('Escape'); await sleep(600) } }
  const atPad = async (pad: string) => {
    const tp5 = TEACH_PADS.find(t => t.pad === pad)!, sp = pads5.find(x => x.pad === pad)!
    const x = sp.x + Math.sin(sp.yaw) * 2.2, z = sp.z + Math.cos(sp.yaw) * 2.2
    await A('gladeAt', x, z, Math.atan2(-(sp.x - x), -(sp.z - z))); await sleep(2500); await aimAt(p, sp.x, sp.z, 0.5)
    const name = ROOMS[tp5.room].name
    ok(await poll(async () => (await text()).includes(`E · ${name}`), 15000), `pad ${pad}: the prompt 'E · ${name}'`)
    await p.keyboard.press('KeyE')
    const line = PAD_LINES[tp5.teach].text
    ok(await poll(async () => ((await p.evaluate(() => document.querySelector('[data-gpad-line]')?.textContent ?? '')) as string).includes(line), 10000), `pad ${pad}: E opens it, ${tp5.at}'s teach line "${line}"`)
    if (pad === 'smith') await shot('f1-otto-pad-heard.png')
    for (let i = 0; i < 4 && await p.$('[data-gpad]'); i++) { await p.keyboard.press('Escape'); await sleep(400); if (await p.$('[data-gpad]')) await p.evaluate(() => { for (const b of document.querySelectorAll('button')) if (b.textContent?.trim() === 'Close') { (b as HTMLElement).click(); return } }) }
    ok(!(await p.$('[data-gpad]')), `pad ${pad}: the panel closes`)
  }
  for (const pad of ['woodwork', 'stone', 'rinn', 'hearth', 'herb']) await atPad(pad)
  await greg4()
  ok((await S())?.act === 4, `RULING A: E at Greg before Otto's pad: still act 4 (${(await S())?.act})`)
  await atPad('smith')
  { const sv = await p.evaluate(() => (window as any).__gladePads.save())
    ok((sv?.heard ?? []).includes('smith') && !(sv?.used ?? []).includes('smith'), `RULING A: Otto's teach line heard, NO binding (heard ${JSON.stringify(sv?.heard)}, used ${JSON.stringify(sv?.used)})`) }
  // ── act 5 (s5): E at Greg after the tour + Otto's pad -> the ask -> Brightstead's tower -> the roof -> the big one ──
  const greg5 = async () => { await A('open', 'greg'); await poll(async () => !!(await bubble()), 10000); await sleep(400); return (await bubble()) ?? '' }
  await greg5()
  ok(await poll(async () => (await S())?.act === 5, 8000), "E at Greg after the tour + Otto's teach line HEARD (no binding): act 5 (the ask)")
  { const heard: string[] = []; let sc = ''
    for (let k = 0; k < ASK_SCRIPT.length; k++) {
      heard.push((await bubble()) ?? ''); if (k === ASK_SCRIPT.indexOf('greg.b2.ask.5')) sc = await scene()
      if (k < ASK_SCRIPT.length - 1) await pick(ANSWERS.more)
    }
    ok(heard.join('|') === ASK_SCRIPT.map(id => CHAMP_LINES[id]).join('|'), `act 5: the ask word for word (${heard.map(s => s.slice(0, 12)).join(' | ')})`)
    ok(sc === ASK_SCENE, `act 5: the scene box with greg.b2.ask.5 (${sc.slice(0, 30)})`)
    const o = await opts(); ok(o.includes(CHOICE_GO) && o.includes(CHOICE_WAIT), `act 5 answers: ${o.join(' | ')}`)
    await pick(CHOICE_GO)
    ok((await bubble()) === CHAMP_LINES['greg.b2.go'], `I'll go. -> greg.b2.go (${await bubble()})`) }
  ok(await poll(async () => (await text()).includes(MAP_BRIGHTSTEAD), 6000), `HUD: "${MAP_BRIGHTSTEAD}"`)
  await p.keyboard.press('Escape'); await sleep(900)
  await handoff('act 5 (the ask heard, Glade)', 5, 'champion', false, ['brightstead'], true)
  // s8b ON PROD: Greg's old diamond yields to the spine after the ask (handoff's no-diamond assert above, said out loud here)
  { const tb = await p.evaluate(() => (window as any).__tutBeat?.())
    ok(!(tb?.guides ?? []).includes('diamond') && tb?.beat !== 'greg', `S8B: no old diamond on Greg after act 5's ask (beat ${tb?.beat}, guides ${JSON.stringify(tb?.guides)})`) }
  // S8D SEAM: and the old tutorial's 'gate-ask' '!' yields too: the Glade has no spot for the tower, so no marker here at all (the map's
  // Brightstead stop + the quest line lead); before s8d the director's 'gate-ask' beat put its bang back over Greg
  { const quiet = await poll(async () => { const tb = await p.evaluate(() => (window as any).__tutBeat?.()); return !tb?.on || (String(tb.beat ?? '').startsWith('spine:') && tb.beat !== 'spine:greg') }, 8000)
    const tb = await p.evaluate(() => (window as any).__tutBeat?.())
    ok(quiet && tb?.beat !== 'gate-ask' && !(tb?.guides ?? []).includes('bang'), `S8D SEAM: no old 'gate-ask' '!' over Greg after act 5's ask (on ${tb?.on}, beat ${tb?.beat}, guides ${JSON.stringify(tb?.guides)})`) }
  await shot('f2-act5-asked.png')
  ok((await text()).includes(QUEST_FIND) || (await T()) === 'champion', `act 5 quest: "${QUEST_FIND}" (as s5: or the target, the Glade has no champion spot; ${await T()})`)
  await A('open', 'gate'); await sleep(2500)
  ok(await p.evaluate(() => !!document.querySelector('[data-brightstead-stop] button')), 'the fold map: a Brightstead stop')
  // M399 s5 (Alex 12-06: "use the gate at the center of the city for the spine"): act 5's ONE Brightstead row now goes to Brightstead's
  // gate on the PLAZA (was: the tower door); the act 5 marker ('champion' = the tower door) leads on from there
  ok(await p.evaluate(() => document.querySelector('[data-brightstead-stop] button')?.getAttribute('data-gate-stop') === 'brightstead'), "M399 s5: act 5's Brightstead stop travels to Brightstead's gate")
  await sleep(600); await shot('m399s5-b-fold-map-stop.png')
  await watchText()
  await p.evaluate(() => (document.querySelector('[data-brightstead-stop] button') as HTMLButtonElement | null)?.click())
  ok(await poll(async () => (await A('zone')) === 'wilds', 120000), `the Brightstead stop: into the Wilds (zone ${await A('zone')})`)
  { const BG = (((await A('gates')) as any[]) ?? []).find(g => g.id === 'brightstead'), want = BG && gateArrival(BG)
    const PL = BRIGHTSTEAD_AT, dG = BG ? Math.hypot(BG.x - PL.x, BG.z - PL.z) : NaN
    ok(!!BG && dG <= GATE_R + 1, `M399 s5: Brightstead's gate stands on the plaza (${BG && [BG.x, BG.z].map((v: number) => v.toFixed(0))}: ${dG.toFixed(0)} m from the plaza middle ${PL.x}, ${PL.z})`)
    let st: any = null
    const landed = await poll(async () => { st = await A('state'); const x = st?.x ?? st?.px, z = st?.z ?? st?.pz; return !!want && Math.hypot(x - want.x, z - want.z) < 3 }, 60000)
    ok(landed, `M399 s5: act 5's stop set the keeper down at the plaza gate (at ${JSON.stringify([st?.x ?? st?.px, st?.z ?? st?.pz])} want ${want && [want.x.toFixed(1), want.z.toFixed(1)]})`)
    const sp = await poll(async () => !!(await p.evaluate(() => (window as any).__spine.spot('champion'))), 30000) && await p.evaluate(() => (window as any).__spine.spot('champion'))
    ok(!!sp && (await T()) === 'champion' && Math.hypot(sp.x - BRIGHTSTEAD_TOWER_AT.x, sp.z - BRIGHTSTEAD_TOWER_AT.z) < 60, `M399 s5: from the gate the act 5 marker leads to the tower door (target ${await T()}, spot ${JSON.stringify(sp)})`)
    await sleep(3000); await dismissStartCard(p).catch(() => false); await shot('m399s5-a-plaza-gate.png') }
  ok(await poll(() => p.evaluate(() => !!(window as any).__tower), 60000), "Brightstead's tower stands")
  const TW = await p.evaluate(() => { const t = (window as any).__tower; return { seed: t.seed, route: t.route, roofY: t.roofY, floors: t.floors, x0: t.x0, z0: t.z0, w: t.w, d: t.d } }) as any
  // M396 s4 -> M438 s1: the tower stands IN Brightstead, on its painted square (BRIGHTSTEAD_TOWER_AT), and no street runs through it
  { const cx = TW.x0 + TW.w / 2, cz = TW.z0 + TW.d / 2, off = Math.hypot(cx - BRIGHTSTEAD_TOWER_AT.x, cz - BRIGHTSTEAD_TOWER_AT.z)
    ok(off < 12, `M438 s1: the tower stands on its painted square (centre ${cx.toFixed(0)}, ${cz.toFixed(0)}: ${off.toFixed(0)} m off ${BRIGHTSTEAD_TOWER_AT.x}, ${BRIGHTSTEAD_TOWER_AT.z})`)
    const crossed = await p.evaluate(async (x0: number, z0: number, w: number, d: number) => {
      const n = await (await fetch('/open/ather2/network-s1.json')).json() as { paths: { pts: number[][] }[] }; let c = 0
      for (const q of n.paths) for (let k = 1; k < q.pts.length; k++) for (let t = 0; t <= 1; t += 0.05) {
        const x = q.pts[k - 1][0] + (q.pts[k][0] - q.pts[k - 1][0]) * t, z = q.pts[k - 1][1] + (q.pts[k][1] - q.pts[k - 1][1]) * t
        if (x > x0 && x < x0 + w && z > z0 && z < z0 + d) c++
      }
      return c
    }, TW.x0, TW.z0, TW.w, TW.d)
    ok(crossed === 0, `M396 s4: no path runs through the tower's footprint (${crossed} path samples inside)`) }
  ok(TW.seed === champTowerSeed(who), `the keeper's own tower seed (${TW.seed}, ${TW.floors} floors)`)
  await sleep(4000); await dismissStartCard(p).catch(() => false)
  if (!(await S())?.found) await handoff('act 5 (Brightstead: the tower door)', 5, 'champion', true, ['brightstead'], false)
  // TELEPORT (as s5's check): the landing is the plaza gate (M399 s5), ~400 m from the door, so stand at the doorway; then up to the roof
  if (!(await poll(async () => (await S())?.found === true, 12000))) { const d = TW.route[1]; await p.evaluate((x: number, z: number, y: number) => (window as any).__ather.tp(x, z, 0, y), d.x, d.z - 3, d.y + 0.3) }
  ok(await poll(async () => (await S())?.found === true, 30000), 'at the door: tower found')
  ok(await poll(() => drawn(QUEST_CLIMB), 4000), `quest "${QUEST_CLIMB}" (drawn when found; a caption, 8 s)`)
  await handoff('act 5 (found: the roof)', 5, 'tower-top', true, ['brightstead'], false)
  const top = TW.route[TW.route.length - 1]
  const upTop = () => p.evaluate((x: number, z: number, y: number) => (window as any).__ather.tp(x, z, 0, y), top.x + 3, top.z, TW.roofY + 0.3)
  for (let i = 0; i < 4 && !(await S())?.climbed; i++) { await upTop(); await waitFor(clk!, async () => (await S())?.climbed === true, { gameS: 2.5 }) }
  ok((await S())?.climbed === true && (await text()).includes(QUEST_DEFEAT), `on the roof: climbed, quest "${QUEST_DEFEAT}"`)
  // the fight is HOOKED (as s5's check): roofClear clears the wave, roofFell = the big one's last bar through the one hurt path
  const RF = () => p.evaluate(() => (window as any).__roofHook?.roofs?.()?.[0] ?? null) as Promise<any>
  { const risen = await poll(async () => ((await RF())?.hollows?.length ?? 0) > 0, 60000), rf = await RF(), st = await A('state').catch(() => null) as any
    // BETA M533: the fail line carries WHY: the roof step's phase, mine, the last frame's inputs (holding / raised / alive / settled / hp / feet y)
    // + raise calls / Hollows made (diag null = the step never ran: see gateBits), and where the keeper stands vs the roof
    ok(risen, `the roof's wave rises (${rf?.hollows?.length}; phase ${rf?.phase} mine ${rf?.mine} owner ${rf?.owner} roofY ${rf?.y} diag ${JSON.stringify(rf?.diag ?? null)} gate ${JSON.stringify(rf?.gateBits ?? null)} at ${JSON.stringify(st && [st.x ?? st.px, st.y ?? st.py, st.z ?? st.pz])} roof ${rf && [rf.x0, rf.z0, rf.x1, rf.z1].map((v: number) => Math.round(v)).join(',')})`) }
  let bigUp = false
  for (let i = 0; i < 12 && !bigUp; i++) { await p.evaluate(() => (window as any).__roofHook.roofClear()); await upTop(); bigUp = await poll(async () => !!(await RF())?.boss, 5000) }
  ok(bigUp, 'the wave cleared (hook): the big one rises')
  await poll(async () => { const b = (await RF())?.boss; return !!b && b.state !== 'rise' }, 40000)
  await shot('f3-act5-bigone.png')
  ok(await p.evaluate(() => (window as any).__roofHook.roofFell()), 'it falls (hook: its last bar)')
  ok(await poll(async () => (await S())?.act === 6, 60000), `act 5 done -> act 6 (${JSON.stringify(await S())?.slice(0, 50)})`)
  ok(await poll(async () => (await text()).includes(ZONE_CLEARED), 6000), `HUD: "${ZONE_CLEARED}"`)
  await handoff('act 6 (the big one fell, Wilds)', 6, 'greg', false, ['brightstead'], false)
  // M399 FIX (Alex 12-06: "if they choose brightstead theres no way back"): the way back is PLAYED, not hooked: in the Wilds the
  // marker stands on Brightstead's gate, and E at the gate takes the keeper straight back to Greg's Glade (the other end of his portal)
  { const BG = (((await A('gates')) as any[]) ?? []).find(g => g.id === 'brightstead')
    ok(!!BG && BG.open, `M399 FIX: Brightstead's gate is on the map and open (${JSON.stringify(BG)})`)
    const tb = await poll(async () => (await p.evaluate(() => (window as any).__tutBeat?.()))?.beat === 'spine:greg', 12000)
    const sp = (await p.evaluate(() => (window as any).__tutBeat?.()))?.spot
    ok(tb && !!BG && !!sp && Math.hypot(sp.x - BG.x, sp.z - BG.z) < 1, `M399 FIX: act 6 in the Wilds: the marker leads back = Brightstead's gate (beat ${tb}, spot ${JSON.stringify(sp)})`)
    if (BG) {
      // stand 4 m inside the gate (the city side), facing it, and press E
      const ox = BG.ox ?? 0, oz = BG.oz ?? 1, sx = BG.x - ox * 4, sz = BG.z - oz * 4
      await p.evaluate((x: number, z: number, yaw: number) => (window as any).__ather.tp(x, z, yaw), sx, sz, Math.atan2(-(BG.x - sx), -(BG.z - sz)))
      await sleep(2500); await aimAt(p, BG.x, BG.z, 2)
      ok(await poll(async () => (await A('near'))?.kind === 'gate', 8000), `M399 FIX: at Brightstead's gate, E acts on the gate (near ${JSON.stringify(await A('near'))})`)
      await shot('m399-a-brightstead-gate.png')
      await p.keyboard.press('KeyE')
    }
  }
  ok(await poll(async () => (await A('zone')) === 'glade', 90000), `back to the Glade by Brightstead's gate (zone ${await A('zone')})`)
  await sleep(1500); await shot('m399-b-back-in-the-glade.png')
  await sleep(2500); await dismissStartCard(p).catch(() => false)
  await handoff('act 6 (back at Greg)', 6, 'greg', true, ['brightstead'], true)

  // ── act 6: Greg folds the garden (s6) ──
  const greg = async () => { await A('open', 'greg'); await poll(async () => !!(await bubble()), 10000); await sleep(400); return (await bubble()) ?? '' }
  const hear6 = async () => { await poll(async () => !!(await bubble()), 6000); return (await bubble()) ?? '' }
  const L6 = (id: string) => FOLD_LINES[id] ?? CHAMP_LINES[id] ?? GLADE_LINES[id]?.text ?? id
  // act 5 (s5, Brightstead's tower) leaves `back` owed: Greg's welcome back (greg.t5.back.1-2) runs on into the fold
  const SCRIPT6 = [...BACK_SCRIPT, ...FOLD_SCRIPT]
  const heard: string[] = [await greg()]
  for (let k = 1; k < SCRIPT6.length; k++) { await pick(ANSWERS.more); heard.push(await hear6()) }
  ok(heard.join('|') === SCRIPT6.map(L6).join('|'), `act 6: back.1-2 (act 5's), fold.1-3, gift.1-4, table.1 word for word (${heard.map(s => s.slice(0, 12)).join(' | ')})`)
  for (let k = 0; k < 7; k++) await pick(ANSWERS.more)   // grimoire.1-4, then the seeds' two lines, then the bag (as s6's check)
  ok(await poll(() => p.evaluate(() => !!document.querySelector('[data-panel="seed-pick"]')), 8000), 'the seed pick panel')
  const seed = await p.evaluate(() => document.querySelector<HTMLButtonElement>('button[data-seed]')?.dataset.seed ?? '')
  await p.evaluate((s: string) => (document.querySelector(`button[data-seed="${s}"]`) as HTMLButtonElement)?.click(), seed); await sleep(700)
  await p.evaluate(() => (document.querySelector('[data-seed-confirm] button') as HTMLButtonElement)?.click()); await sleep(900)
  await pick(ANSWERS.more); await pick(ANSWERS.more)
  for (let k = 0; k < CLOSE_SCRIPT.length; k++) await pick(ANSWERS.more)
  ok((await S())?.told === true && (await T()) === 'table', `act 6: told, the marker on the planning table (${await T()})`)
  await pick(FOLD_TEXT.go)
  ok(await poll(async () => (await A('zone')) === 'plot', 40000), `home (zone ${await A('zone')})`)
  await sleep(4000); await dismissStartCard(p).catch(() => false)
  await handoff('act 6 (the garden: table)', 6, 'table', true, ['brightstead'], false)
  const tb = await A('tableSpot') as { x: number; z: number }
  // ★ walk the plot with __ather.tp (the keeper's own pose, same zone), NOT plotAt: plotAt re-arrives through the zone veil, and
  // arrive() DROPS a call made while the last veil is still up (up to ~6.5 s on the EliteDesk): 12-04 two walks stuck at
  // tablet / planters with the keeper never moved
  const walkTo = (x: number, z: number) => p.evaluate((a: any) => (window as any).__ather.tp(a.x, a.z, 0), { x, z })
  await walkTo(tb.x + 1.5, tb.z + 1.5)
  ok(await poll(async () => (await T()) === 'tablet', 15000), `the marker -> the tablet (${await T()})`)
  const bag = () => p.evaluate(() => { const k = Object.keys(localStorage).find(x => x.endsWith('open.inv.v1')); const v = k ? JSON.parse(localStorage.getItem(k)!) : null; const sl = (v?.slots ?? []) as ({ id: string; n: number } | null)[]; return `${sl.filter(Boolean).length}/${sl.length} used: ${sl.filter(Boolean).map(x => x!.id + 'x' + x!.n).join(',')}` }) as Promise<string>
  ok(await A('placeAt', 'grimoire_pedestal', tb.x + 7, tb.z) === true, `the grimoire pedestal is in the bag and stands (bag ${await bag()})`); await sleep(1500)
  await walkTo(tb.x + 7, tb.z + 1.5)
  ok(await poll(async () => (await T()) === 'planters', 15000), `the marker -> the planters (${await T()})`)
  ok(await A('placeAt', 'spirit_planter', tb.x - 7, tb.z) === true, `the spirit bed is in the bag and stands (bag ${await bag()})`); await sleep(1500)
  await walkTo(tb.x - 7, tb.z + 1.5)
  ok(await poll(async () => (await S())?.act === 7, 15000), 'all three pieces reached: act 7')
  await sleep(1500)
  ok((await text()).includes(MAP_LINGSTON), `act 7 opens (keeper at play): "${MAP_LINGSTON}" on the HUD`)
  await shot('g-act7-start.png')
  await handoff('act 7 (the plot)', 7, 'atc', false, ['brightstead', 'friends', 'lingston'], false)

  // ── S8 SEAM: act 7's start lines said at a LOAD (an act-7 keeper whose places were not opened yet) must wait for the keeper ──
  await p.evaluate((a: any) => { const k = Object.keys(localStorage).find(x => x.endsWith('open.tutorial.v1'))!; const t = JSON.parse(localStorage.getItem(k)!); localStorage.setItem(k, JSON.stringify({ ...t, mapOpen: { brightstead: 'open' } })) }, {} as any)
  await p.goto(`${url}/shimmer/open/ather?hour=13`, { waitUntil: 'load', timeout: 240000 })
  await p.waitForFunction(() => !!(window as any).__ather?.zone && !!(window as any).__spine, { timeout: 240000 }).catch(() => {})
  ok(await poll(async () => (await tut())?.mapOpen?.lingston === 'open', 60000), 'at load: act 7 re-opens friends + Lingston')
  await sleep(14000)   // no input: longer than both lines' ttl (6 s / 8 s)
  const held = await text()
  ok(held.includes(MAP_LINGSTON) && held.includes(ATC_QUEST), `S8 SEAM: 14 s after load, no input yet: "${MAP_LINGSTON}" + the quest line still up`)
  await dismissStartCard(p).catch(() => false); await sleep(1500)
  ok((await text()).includes(MAP_LINGSTON), 'after the keeper clicks in: the line is still there to read')
  await shot('h-act7-held-lines.png')
  await sleep(10000)
  ok(!(await text()).includes(MAP_LINGSTON), 'then it fades on its own ttl')

  // ── act 7: Lingston (s7) ──
  await A('open', 'gate'); await sleep(2500)
  ok(await p.evaluate(() => !!document.querySelector('[data-lingston-stop] button')), 'the map: a Lingston stop')
  await p.evaluate(() => (document.querySelector('[data-lingston-stop] button') as HTMLButtonElement | null)?.click())
  ok(await poll(async () => (await A('zone')) === 'wilds', 120000), `the Lingston stop: into the Wilds (zone ${await A('zone')})`)
  await sleep(6000); await dismissStartCard(p).catch(() => false)
  await handoff('act 7 (Lingston)', 7, 'atc', true, ['brightstead', 'friends', 'lingston'], false)
  const face = (from: { x: number; z: number }, to: { x: number; z: number }) => Math.atan2(-(to.x - from.x), -(to.z - from.z))
  const wat = toWorld(WEND_X, COUNTER.z + 1.4), look = toWorld(WEND_X, COUNTER.z - 2)
  await p.evaluate((a: any) => { const X = (window as any).__ather; X.tp(a.x, a.z, a.yaw); X.look?.(a.yaw, -0.06) }, { ...wat, yaw: face(wat, look) }); await sleep(3000)
  ok(await poll(async () => (await text()).includes('E · Wend'), 10000), 'standing at Wend: "E · Wend"')
  await p.keyboard.press('KeyE'); await sleep(1200)
  const wh: string[] = []
  for (let k = 0; k < GREET_SCRIPT.length; k++) { await poll(async () => !!(await bubble()), 6000); wh.push((await bubble()) ?? ''); if (k < GREET_SCRIPT.length - 1) await pick(ANSWERS.more) }
  ok(wh.join('|') === GREET_SCRIPT.map(id => WEND_LINES[id]).join('|'), 'wend.t7.greet.1-3 word for word')
  ok(await pick(HALL_TALK.offers), `"${HALL_TALK.offers}"`)
  ok(await poll(async () => !!(await p.$('[data-panel="exchange"]')), 8000), 'the Exchange opens')
  await shot('i-act7-exchange.png')
  await p.keyboard.press('Escape'); await sleep(900)
  const fin = await S()
  ok(fin?.done === true && (await T()) === null, `THE SPINE IS FINISHED, no marker (${JSON.stringify(fin)?.slice(0, 60)})`)
  const fb = await p.evaluate(() => (window as any).__tutBeat?.())
  ok(!fb?.on || !String(fb.beat ?? '').startsWith('spine:'), `finished: no spine beat left on the guide (${fb?.beat})`)
  await p.reload({ waitUntil: 'load', timeout: 240000 })
  await p.waitForFunction(() => !!(window as any).__ather?.zone, { timeout: 240000 }).catch(() => {})
  await sleep(4000)
  ok((await S())?.done === true, 'a reload: the spine stays finished')
  ok(errs.length === 0, `0 page errors over the whole walk${errs.length ? ': ' + errs.join(' | ') : ''}`)
} catch (e) { ok(false, `crashed: ${String(e).slice(0, 400)}`) } finally { await br.close() }
console.log(fails ? `${fails} FAIL` : 'ALL PASS'); process.exit(fails ? 1 : 0)
