// M520 s1: the lobby's dressings + its launch. Run: npx tsx src/app/_components/lobby-dressing.test.ts
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { LANDING_DRESSING, CRUCIBLE_DRESSING, dressingOf } from './lobby-dressing'
import { launchStep, LAUNCH_START, searchLeftS, barLit, clock, SEARCH_CAP_S, BAR_SEGMENTS, LAUNCH_NOW_UNTIL_BETA, type LaunchState, type LaunchEvent } from './lobby-launch'
import { CHORD_CAP } from './landing-lobby-model'

let pass = 0
const fails: string[] = []
const ok = (c: boolean, m: string) => { if (c) pass++; else fails.push(m) }

// ── the default dressing = the landing lobby as it was at a6adead8c (M411 s4), value for value ──
{
  const L = LANDING_DRESSING, S = L.stage
  const pinned: [unknown, unknown, string][] = [
    [L.title, null, 'no title'], [L.backdrop, 'bg-[#05060e]/95', 'backdrop'],
    [L.glow, 'bg-[radial-gradient(circle_at_50%_55%,rgba(212,168,67,0.12),transparent_60%)]', 'glow'],
    [L.accent, '#d4a843', 'gold'], [L.goLabel, 'Ready', 'Ready'], [L.seats, 4, 'four places'], [L.openLabel, null, 'open place says nothing'],
    [L.seatFrames, false, 'no seat frames'],
    [S.floor, '#14131a', 'floor'], [S.edge, '#d4a843', 'edge'], [S.edgeOpacity, 0.55, 'edge opacity'],
    [S.spot, '#ffe9b8', 'spot'], [S.beam, '#ffe3a6', 'beam'], [S.pool, '#ffe3a6', 'pool'],
    [S.sky, '#c9d4ff', 'sky'], [S.ground, '#2a2116', 'ground'], [S.house, 0.55, 'house'], [S.key, 0.35, 'key'],
    [S.openRing, '#e8dcc0', 'open ring'], [S.openOpacity, 0.18, 'open opacity'],
  ]
  for (const [got, want, m] of pinned) ok(got === want, `landing default byte-identical: ${m} (${String(got)} != ${String(want)})`)
  ok(L.seats === CHORD_CAP, 'a chord holds four')
  ok(Object.isFrozen(L) && Object.isFrozen(L.stage), 'the default cannot be dressed over by accident')
  // the scaffold reads the dressing: no stage colour is hard-coded in the stage or the lobby any more
  const src = readFileSync(join(__dirname, 'LandingStage.tsx'), 'utf8') + readFileSync(join(__dirname, 'LandingLobby.tsx'), 'utf8')
  for (const lit of ['#14131a', '#ffe9b8', '#ffe3a6', '#c9d4ff', '#2a2116', '#e8dcc0', 'bg-[#05060e]/95']) ok(!src.includes(lit), `scaffold reads the dressing, not a literal ${lit}`)
}
// ── the Crucible dressing (mock B: dark band, ember edge, four tall seats, open seat = bot, Launch) ──
{
  const C = CRUCIBLE_DRESSING
  ok(C.id === 'crucible' && C.title === 'Season Crucible', 'titled Season Crucible')
  ok(C.seats === 4 && C.seatFrames && C.openLabel === 'Bot' && C.goLabel === 'Launch', 'four tall seats, open = Bot, Launch')
  ok(C.stage.floor !== LANDING_DRESSING.stage.floor && C.stage.edge !== LANDING_DRESSING.stage.edge && C.accent !== LANDING_DRESSING.accent, 'its own stage look')
  ok(/#0b0a0d/.test(C.backdrop), 'the dark band')
  ok(dressingOf('crucible') === C && dressingOf('landing') === LANDING_DRESSING && dressingOf('nope') === LANDING_DRESSING && dressingOf(7) === LANDING_DRESSING, 'dressingOf, unknown = landing')
}
// ── launch / abort / launch now ──
{
  const run = (evs: LaunchEvent['type'][], s: LaunchState = LAUNCH_START) => evs.reduce((st, t) => launchStep(st, { type: t } as LaunchEvent), s)
  ok(run([]).phase === 'open', 'opens open')
  ok(run(['launch']).phase === 'searching' && !run(['launch']).rush, 'Launch -> searching')
  ok(run(['launch', 'matched']).phase === 'going', 'matched -> going')
  ok(run(['launch', 'abort']).phase === 'open', 'Abort while searching -> back to the lobby')
  ok(run(['abort']).phase === 'closed', 'Abort in the lobby -> closed')
  ok(run(['launchNow']).phase === 'searching' && run(['launchNow']).rush === LAUNCH_NOW_UNTIL_BETA, 'Launch now from the lobby: searching with rush')
  ok(run(['launch', 'launchNow']).rush, 'Launch now while searching: rush')
  ok(!run(['launch', 'launchNow', 'abort']).rush && run(['launch', 'launchNow', 'abort']).phase === 'open', 'Abort clears the rush')
  ok(run(['launch', 'left']).phase === 'open', 'dropped by the line -> back to the lobby')
  ok(run(['matched']).phase === 'open', 'a stray match in the lobby does nothing')
  ok(run(['launch', 'matched', 'abort']).phase === 'going', 'nothing undoes a walk-in')
  ok(run(['abort', 'launch']).phase === 'closed', 'a shut lobby stays shut')
  ok(run(['launch', 'launch']).phase === 'searching', 'Launch twice = once')
}
// ── the 300 s cap ──
{
  ok(SEARCH_CAP_S === 300, 'the search cap is 300 s')
  ok(searchLeftS(0) === 300 && searchLeftS(299_001) === 1 && searchLeftS(300_000) === 0 && searchLeftS(999_999) === 0, 'seconds left count down to 0')
  ok(searchLeftS(0, 900_000) === 300, 'a longer server wait is still capped at 300 s')
  ok(searchLeftS(10_000, 45_000) === 35, 'a shorter server wait is read as it is')
  ok(searchLeftS(-5) === 300 && searchLeftS(NaN) === 300, 'junk clocks read as the full search')
  ok(barLit(0) === 0 && barLit(150_000) === Math.floor(BAR_SEGMENTS / 2) && barLit(300_000) === BAR_SEGMENTS && barLit(1e9) === BAR_SEGMENTS, 'bar segments')
  ok(clock(300) === '5:00' && clock(65) === '1:05' && clock(0) === '0:00', 'm:ss')
}

console.log(`lobby-dressing: ${pass} passed, ${fails.length} failed`)
if (fails.length) { for (const f of fails) console.log('  FAIL ' + f); process.exit(1) }
