// BETA M402 s1 (world, 12-03): THE TUTORIAL SPINE, act 1 = Veyra's course, behind ?spine=1.
// (A) ?spine=1, a fresh keeper: born -> sent to the continent at Rune Hold (the Station), spine act 1, marker on Veyra; T1 at her
//     desk (signed lines); a deliberately SLOW run (over par) -> T3 run-again at the desk, still act 1; 'Again.' -> a FAST run
//     (gates in order, 4 plates shot) -> T2 + T4 ALT at the desk -> act 2, the marker on Kael's yard.
// (B) ?spine=0 (the explicit OFF, M457), a fresh keeper: born in the Glade (today's tutorial), no spine.
//     M446 s31: was "NO flag"; since M457 (12-05) no device flag = the spine is ON for a newborn, so a no-flag newborn goes to the
//     Station and the Glade wait ran the edesk run to its 1800 s cap (1209-104532). The OFF case is now the explicit '0'.
// The run is scripted: the walker is stood in each gate in turn (__drive.footTp) and the plates are shot through the course's
// hit-scan probe (__course.shoot). Continent at 1280x800; run on the EliteDesk (tools/edesk-check.sh) or the box.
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
import { installGameClock, waitFor, waitGameSeconds, type Clock } from './lib/game-time.mts'
import { playOpening } from './lib/opening.mts'
const flag = (n: string, d: string) => { const i = process.argv.indexOf(n); return i > 0 ? process.argv[i + 1] : d }
const url = flag('--url', 'https://ather.games').replace(/\/$/, ''), out = flag('--out', 'docs/looks/m402-s1-2026-12-03'); mkdirSync(out, { recursive: true })
const sleep = (ms: number) => new Promise(r => setTimeout(r, ms)); let fails = 0
const ok = (c: boolean, m: string) => { console.log(`${c ? 'PASS' : 'FAIL'} ${m}`); if (!c) fails++ }
// M446 s30 (M432 s5 made the course count GAME time): a poll that gates an assert counts game time (lib/game-time.mts), never
// shorter than the old wall-clock poll; --mut-no-gate stands the keeper BESIDE the start gate: the clock must not start (red)
let clk: Clock | null = null
const MUT_NO_GATE = process.argv.includes('--mut-no-gate')
// M446 (world-M446): the mutator must DIE when it cannot apply (PATTERNS mutation-never-confirmed-applied): MUT_DIST = how far beside
// gate 0 it stands the keeper (--mut-dist <m>, default 8; 0 = a deliberate miss, proves the guard). mutApplied flips only once the
// walker is measured OUTSIDE the gate's radius; any other end of a --mut-no-gate run exits 3 'MUTATION NOT APPLIED', never a red.
const MUT_DIST = Number(flag('--mut-dist', '8')); let mutApplied = false
const poll = async (f: () => Promise<boolean>, ms: number) => { if (clk) return (await waitFor(clk, f, { gameS: ms / 1000, pollMs: 600 })).ok
  const t = Date.now(); while (Date.now() - t < ms) { if (await f().catch(() => false)) return true; await sleep(600) } return false }
const PAR = 45   // M431 v2 (shared/spine.ts COURSE_PAR)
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
  // ── (A) the spine ──
  const p: Page = await (await br.createBrowserContext()).newPage(); await p.setViewport({ width: 1280, height: 800 })
  clk = await installGameClock(p)
  p.on('pageerror', e => errs.push(String(e).slice(0, 300)))
  await p.goto(`${url}/shimmer/open/ather?spine=1&hour=13`, { waitUntil: 'load', timeout: 240000 })
  await born(p)
  ok(await poll(async () => /\/shimmer\/open\/continent/.test(p.url()), 120000), `newborn on the spine is sent to the continent (${p.url()})`)
  await p.waitForFunction(() => !!(window as any).__drive && !!(window as any).__spine && !!(window as any).__course, { timeout: 240000 }).catch(() => {})
  await dismissStartCard(p).catch(() => false)
  const S = () => p.evaluate(() => (window as any).__spine?.state())
  const T = () => p.evaluate(() => (window as any).__spine?.target())
  const spot = (t: string) => p.evaluate((x: string) => (window as any).__spine?.spot(x), t)
  const tp = (x: number, z: number, yaw = 0) => p.evaluate((a: number, b: number, c: number) => (window as any).__drive.footTp(a, b, c), x, z, yaw)
  const text = () => p.evaluate(() => document.body.innerText)
  const s0 = await S()
  ok(s0?.act === 1 && !s0.intro && (await T()) === 'veyra', `spine act 1, marker on Veyra (${JSON.stringify(s0)} · ${await T()})`)
  const where = await p.evaluate(() => { const d = (window as any).__drive, w = (window as any).__station; return { me: d?.pos?.() ?? null, land: w?.land?.() ?? null, veyra: w?.veyra?.() ?? null } })
  const vy = await spot('veyra')
  console.log('spawn', JSON.stringify(where), 'veyra spot', JSON.stringify(vy))
  ok(!!vy, 'Veyra has a marker spot (the Station)')
  const beat = await p.evaluate(() => (window as any).__tutBeat?.())
  ok(beat?.beat === 'spine:veyra' && beat?.kind === 'trail', `the '!' + trail points at Veyra (${beat?.beat})`)
  await p.screenshot({ path: `${out}/a-spawn-station.png` })

  // talk to Veyra: stand by her, E, then click through ('…' / 'Again.')
  // the Station's door (as m73-chain-check): stand on its step facing it until E reaches it, then E
  const meta = JSON.parse(readFileSync('public/open/continent.json', 'utf8')) as RegionMeta
  const raw = gunzipSync(readFileSync('public/open/continent.bin.gz'))
  const R = makeRegion(meta, new Int16Array(raw.buffer, raw.byteOffset, raw.byteLength / 2))
  // M446 s30 (as m402-spine-walk, M448): the world AS THE PAGE BUILDS IT (Alex's live Nyx layer + the bore fit + the Station cut);
  // the raw export stands the keeper metres off the moved Station door (diag reach: null, 'at the desk' FAIL 1209-022713)
  applyNyxLayer(R.meta as never, R.h, cleanEdits(await (await fetch(`${url}/shimmer/open/nyx-edits`, { cache: 'no-store' })).json()))
  fitBoreMouths(R); cutStationFor(R)
  const station = doorsCached(R, 'rune-hold').find(d => d.key === 'front:station')!
  const sfx = Math.cos(station.b.yaw), sfz = Math.sin(station.b.yaw), syaw = Math.atan2(sfx, sfz)
  const talkTo = async (until: RegExp) => {
    await tp(station.at.x + sfx * 0.8, station.at.z + sfz * 0.8, syaw)
    const r = await poll(async () => await p.evaluate(() => (window as any).__market?.reach()) === 'front:station', 20000)
    if (!r) console.log('  diag reach:', await p.evaluate(() => (window as any).__market?.reach()))
    await p.keyboard.press('KeyE')
    return poll(async () => until.test(await text()), 8000)
  }
  const click = (label: string) => p.evaluate((l: string) => { const b = [...document.querySelectorAll('[data-talk-option]')].find(e => (e as HTMLElement).innerText.replace(/^\s*›?\s*/, '').trim() === l) as HTMLElement | undefined; b?.click(); return !!b }, label)
  const through = async (last: string, n: number, shot?: string) => { for (let i = 0; i < n; i++) { if (shot && i === 1) await p.screenshot({ path: `${out}/${shot}` }); await click('…'); await sleep(350) } await click(last); await sleep(600) }
  // M446 s32 (as m402-spine-walk, 052ddc437 M521): the Station door HOLDS while the opening is due (act 1, intro not heard), so the
  // old shortcut (teleport to the door, E, 'Three stops on the path.') opens nothing. T1 is the opening's briefing: PLAY it as a keeper
  // (lib/opening.mts). Was: 'M432: at the desk before the opening ended, her exit lines' + three '…' clicks.
  { const op = await playOpening(p, clk!)
    ok(op.ok, `the opening plays through (intro heard ${op.intro}, the counter's Veyra back ${op.doorBack}; steps ${op.steps.join(',')}${op.why ? '; ' + op.why : ''})`)
    await p.screenshot({ path: `${out}/b-t1-opening.png` }) }
  ok((await S())?.intro === true && (await T()) === 'course-start', `T1 heard: marker on the course start (${await T()})`)
  const course = await p.evaluate(() => (window as any).__course.course())
  console.log('course', JSON.stringify({ x: course.x, z: course.z, fx: course.fx, fz: course.fz }))
  // a run: stand in each gate in turn; shoot the plates at the firing line; `hold` = seconds to wait before the finish gate
  const runCourse = async (hold: number, shots: number = course.plates.length) => {
    const g = course.gates
    // M432 s5: the gate arms after the opening; a keeper seen outside it since (the desk, the -9 m look) who stands in it gets a
    // 3-2-1 (COUNT_S = 3 game s) and then the clock: 15 game s is the count + slack, and the wait ends on the run starting
    await tp(g[0].x + (MUT_NO_GATE ? course.fz * MUT_DIST : 0), g[0].z - (MUT_NO_GATE ? course.fx * MUT_DIST : 0), Math.atan2(-course.fx, -course.fz));
    ok(await poll(async () => !!(await p.evaluate(() => (window as any).__course.run())), 15000), `standing in the start gate starts the clock (s5: after the 3-2-1, game time)${MUT_NO_GATE ? ' [MUTATION --mut-no-gate: expect FAIL]' : ''}`)
    if (MUT_NO_GATE) {   // M446 s32: prove the mutation APPLIED (the walker really stands ~8 m beside the gate, not in it)
      const w = await p.evaluate(() => { const f = (window as any).__drive.foot(); return { x: f.px, z: f.pz } })   // the WALKER (state() = the courser)
      console.log(`mutation applied: walker (${w.x.toFixed(1)},${w.z.toFixed(1)}) is ${Math.hypot(w.x - g[0].x, w.z - g[0].z).toFixed(1)} m from gate 0 (${g[0].x.toFixed(1)},${g[0].z.toFixed(1)}); run=${JSON.stringify(await p.evaluate(() => (window as any).__course.run()))}`)
      const d = Math.hypot(w.x - g[0].x, w.z - g[0].z)
      if (!(d > g[0].r + 1)) throw new Error(`MUTATION NOT APPLIED: walker ${d.toFixed(1)} m from gate 0 (radius ${g[0].r}): still in the gate`)
      mutApplied = true
      throw new Error('mutation run ends after the start-gate assert')
    }
    // the box/EliteDesk renders the continent at a few fps: wait for the course's own frame to tick each gate
    const nextIs = () => p.evaluate(() => (window as any).__course.run()?.next ?? -1)
    for (let i = 1; i < g.length - 1; i++) {
      await tp(g[i].x, g[i].z, Math.atan2(-course.fx, -course.fz))
      if (!(await poll(async () => (await nextIs()) > i, 10000))) console.log(`  gate ${g[i].id} not ticked (next ${await nextIs()})`)
    }
    for (const q of course.plates.slice(0, shots)) for (let n = 0; n < 12 && !((await p.evaluate(() => (window as any).__course.run()))?.hit ?? []).includes(q.id); n++) { await p.evaluate((id: number) => (window as any).__course.shoot(id), q.id); await sleep(150) }   // M431: mobile plates may cross a line
    await sleep(300)
    const r = await p.evaluate(() => (window as any).__course.run())
    console.log('run before finish', JSON.stringify(r))
    if (hold > 0 && clk) await waitGameSeconds(clk, hold)   // M432 s5 F15: par counts GAME time: a wall-clock hold is 1/3-1/10 of it on a slow box
    await tp(g[g.length - 1].x, g[g.length - 1].z, 0)
    await poll(async () => !(await p.evaluate(() => (window as any).__course.run())), 6000)
    return p.evaluate(() => (window as any).__course.last())
  }
  await tp(course.x - course.fx * 9, course.z - course.fz * 9, Math.atan2(-course.fx, -course.fz)); await sleep(4000)
  await p.screenshot({ path: `${out}/b2-course-from-start.png` })
  const slow = await runCourse(PAR + 2)
  const s1 = await S()
  ok(!!slow && slow.scored > PAR && s1?.verdict === 'slow' && s1.act === 1, `SLOW run ${slow?.scored}s (par ${PAR}) -> verdict slow, act 1 (${JSON.stringify(s1)})`)
  await p.screenshot({ path: `${out}/c-slow-finish.png` })
  ok((await T()) === 'veyra', 'slow: the marker goes back to Veyra')
  ok(await talkTo(/I've seen dockhands do it faster\./), 'T3 at the desk: run again')
  await p.screenshot({ path: `${out}/d-t3-again.png` })
  await through('Again.', 1)
  const s2 = await S()
  ok(s2?.act === 1 && s2.verdict === null && (await T()) === 'course-start', `'Again.' -> act 1, the course open again (${await T()})`)
  const fast = await runCourse(0)
  const s3 = await S()
  ok(!!fast && fast.scored <= PAR && fast.missed === 0 && s3?.verdict === 'pass', `FAST run ${fast?.scored}s, all plates -> pass (${JSON.stringify(s3)})`)
  ok(await talkTo(/Not bad\./), 'T2 at the desk: "<time>. Not bad."')
  await through('…', 3, 'e-t2-done.png')
  // M446 s32 (as m402-spine-walk): M522 (9873ea832) gave the pass talk Veyra's keys line (KEYS_HAND); answer whatever is still up.
  // Was: three '…' ended the talk (1209-210418 red: still act 1, verdict pass, after three '…')
  for (let i = 0; i < 6 && await p.evaluate(() => !!document.querySelector('[data-talk-option]')); i++) { await click('…'); await sleep(500) }
  const tx = await text()
  const s4 = await S()
  ok(s4?.act === 2 && (await T()) === 'yard', `T2 + T4 heard -> act 2, marker on the yard (${JSON.stringify(s4)} · ${await T()})`)
  const b2 = await p.evaluate(() => (window as any).__tutBeat?.())
  ok(b2?.beat === 'spine:yard' && !!b2.spot, `the '!' + trail points at Kael's yard (${JSON.stringify(b2?.spot)})`)
  await p.evaluate(() => (window as any).__drive.footTp((window as any).__course.course().x, (window as any).__course.course().z, 0)); await sleep(1500)
  await p.screenshot({ path: `${out}/f-act2-marker.png` })
  void tx
  ok(errs.length === 0, `0 page errors (spine)${errs.length ? ': ' + errs.join(' | ') : ''}`)

  // ── (B) ?spine=0: today's tutorial ──
  await p.close().catch(() => {})   // one WebGL page at a time on the slow edesk
  const q: Page = await (await br.createBrowserContext()).newPage(); await q.setViewport({ width: 1280, height: 800 })
  clk = await installGameClock(q)
  const errs2: string[] = []; q.on('pageerror', e => errs2.push(String(e).slice(0, 300)))
  await q.goto(`${url}/shimmer/open/ather?spine=0&hour=13`, { waitUntil: 'load', timeout: 240000 })
  await q.waitForFunction(() => !!(window as any).__ather?.state, { timeout: 240000 })
  await born(q)
  ok(await poll(async () => (await q.evaluate(() => (window as any).__ather?.zone?.())) === 'glade', 90000), 'no flag: born in the Glade (today\'s tutorial)')
  await sleep(4000)
  const offRead = await q.evaluate(() => { const s = (window as any).__spine; return { flag: s ? !!s.flag() : false, state: s ? s.state() : null, dev: localStorage.getItem('open.spine.flag') } })
  ok(/\/shimmer\/open\/ather/.test(q.url()) && !offRead.flag && !offRead.state && offRead.dev === '0', `spine=0: still on the Ather page, no spine (${q.url()} ${JSON.stringify(offRead)})`)
  await q.screenshot({ path: `${out}/g-noflag-glade.png` })
  ok(errs2.length === 0, `0 page errors (no flag)${errs2.length ? ': ' + errs2.join(' | ') : ''}`)
} catch (e) { if (!MUT_NO_GATE) throw e; console.log(String(e)) } finally { await br.close() }
if (MUT_NO_GATE && !mutApplied) { console.log('MUTATION NOT APPLIED: the run never measured the walker outside gate 0; this is NOT a red'); process.exit(3) }
console.log(fails ? `${fails} FAIL` : 'ALL PASS'); process.exit(fails ? 1 : 0)
