// BETA M522: the Courser waits at the Station (act 2 = the drive to the yard). Run: npx tsx src/app/shimmer/open/continent/station-courser.test.ts
import { readFileSync } from 'fs'
import { gunzipSync } from 'zlib'
import { makeRegion } from '../region'
import { planTown, footprint } from '../towns/plan'
import { cutStationFor, hallBoxes, inHall, toST } from './station-cut'
import { stationCourserSpot, stationDoor, stationGrantDue, yardMailFor, STATION_PARK_MAX } from './station-courser'
import { KEYS_HAND, ACT2_QUEST_DRIVE, BOARD_CARD, boardCardPad, driveHintPad, T6_SCENE_NO_KEYS, KEYS_BLURB } from '../shared/act2-courser-lines'
import { OPEN_ITEMS } from '../shared/inventory'
import { spineQuest } from '../shared/spine'
import { shipyardSites, KAEL_SHIPYARD } from '../business/shipyards'
import { plotToWorld, PLOT } from '../business/shipyard-plots'
import { freshSpine, finishRun, heardIntro, advance, grantCourser, canDrive, spineAt, spineLoadStart, type Spine } from '../shared/spine'
import { YARD_MAIL, MAIL_KEYS, COURSER_KEYS } from '../shared/spine-yard-lines'
let pass = 0; const fails: string[] = []
const ok = (c: boolean, m: string) => { if (c) pass++; else fails.push(m) }
const src = (p: string) => readFileSync(new URL(p, import.meta.url), 'utf8')

const meta = JSON.parse(readFileSync('public/open/continent.json', 'utf8'))
const buf = gunzipSync(readFileSync('public/open/continent.bin.gz'))
const R = makeRegion(meta, new Int16Array(buf.buffer, buf.byteOffset, buf.byteLength / 2))
const cut = cutStationFor(R)!
ok(!!cut, 'the Station cut lays on the continent')
const F = cut.frame
// Kael's yard gate, as spine-courser.ts › kaelCourserSpot lays it (that module pulls the HUD's fonts: not loadable under tsx)
const ys = shipyardSites(R).find(q => q.key === KAEL_SHIPYARD)!, gate = { ...plotToWorld(ys.plot.frame, 0, -PLOT / 2 - 12), yaw: 0 }
ok(/plotToWorld\(s\.plot\.frame, 0, -PLOT \/ 2 - 12\)/.test(src('./spine-courser.ts')), "the gate spot mirrors kaelCourserSpot")
ok(!!gate, "Kael's yard gate spot exists")
const at = stationCourserSpot(F)
const door = stationDoor(F), dDoor = Math.hypot(at.x - door.x, at.z - door.z)
// (1) near the Station: just outside the hall door (lark 12-09c 'It's waiting outside.'), well within ~30 m
ok(dDoor <= STATION_PARK_MAX && dDoor <= 12, `(1) the Courser stands ${dDoor.toFixed(1)} m from the Station door (<= 12, the check's 30)`)
// (2) on ground a car stands on: level enough across its 2 x 4.4 m body, above the water
{ const fx = -Math.sin(at.yaw), fz = -Math.cos(at.yaw), rx = -fz, rz = fx
  const hs = [[2.2, 1], [2.2, -1], [-2.2, 1], [-2.2, -1]].map(([f, r]) => R.groundAt(at.x + fx * f + rx * r, at.z + fz * f + rz * r))
  const span = Math.max(...hs) - Math.min(...hs)
  ok(span < 1.2, `(2) the ground under it is drivable (${span.toFixed(2)} m across the body)`)
  ok(Math.min(...hs) > 1.5, `(2) above the water (${Math.min(...hs).toFixed(1)} m)`) }
// (3) clear of the hall, its walls, and every building of Rune Hold (a car ~2 x 4.4 m: 2.5 m round its centre)
ok(!inHall(F, at.x, at.z, 2.5), '(3) not in the hall')
{ const [s, t] = toST(F, at.x, at.z); ok(t < -F.d / 2 - 2 && Math.abs(s) > 2.5, `(3) out in front of the hall, off the door's path (s ${s.toFixed(1)}, t ${t.toFixed(1)})`) }
const pi = R.meta.places.findIndex(p => p.id === 'rune-hold'), plan = planTown(R, R.meta.places[pi], pi)
const inQuad = (q: [number, number][], x: number, z: number) => { let s = 0; for (let i = 0; i < 4; i++) { const [ax, az] = q[i], [bx, bz] = q[(i + 1) % 4]; const c = (bx - ax) * (z - az) - (bz - az) * (x - ax); if (c !== 0) { if (s === 0) s = Math.sign(c); else if (Math.sign(c) !== s) return false } } return true }
ok(plan.buildings.every(b => !inQuad(footprint(b, 2.5), at.x, at.z)), '(3) clear of every Rune Hold building')
ok(hallBoxes(F).every(b => { const dx = at.x - b.cx, dz = at.z - b.cz; return Math.abs(dx * b.ux + dz * b.uz) > b.hu + 2.5 || Math.abs(dx * b.vx + dz * b.vz) > b.hv + 2.5 }), '(3) clear of the hall\'s walls and counter')
ok(cut.walls.every(b => { const dx = at.x - b.cx, dz = at.z - b.cz; return Math.abs(dx * b.ux + dz * b.uz) > b.hu + 2.5 || Math.abs(dx * b.vx + dz * b.vz) > b.hv + 2.5 }), '(3) clear of the cut\'s retaining walls')
ok(cut.course.path.every(q => Math.hypot(q.x - at.x, q.z - at.z) > 4), '(3) off the course path')
// (4) nose out of the hall: GET IN drives straight off, not into the wall
{ const fx = -Math.sin(at.yaw), fz = -Math.cos(at.yaw); ok(fx * F.fx + fz * F.fz > 0.99, '(4) it faces out, away from the hall') }
// (5) the drive is the point: the yard is far
ok(Math.hypot(gate.x - at.x, gate.z - at.z) > 500, `(5) the yard is ${Math.hypot(gate.x - at.x, gate.z - at.z).toFixed(0)} m off (a drive)`)

// (6) the spine: the pass opens act 2, the grant is due once, granted at the Station; act 3 does not grant a second at the yard
let s: Spine = advance(finishRun(heardIntro(freshSpine()), 30), 1)
ok(s.act === 2 && stationGrantDue(s), '(6) the pass heard: act 2, the Station grant is due')
ok(!stationGrantDue(freshSpine()) && !stationGrantDue(heardIntro(freshSpine())), '(6) act 1: no Courser at the Station yet')
const g = grantCourser(s, at)
ok(g.courser?.x === at.x && g.courser?.z === at.z, '(6) granted where the Station spot is')
ok(!stationGrantDue(g) && grantCourser(g, gate) === g, '(6) once: no second Courser (the yard gate grant is refused)')
ok(canDrive(g, true), '(6) act 2: GET IN with the keys')
const three: Spine = { ...g, act: 3, arrived: true, noteRead: true, inspected: true }
ok(grantCourser(three, gate) === three && three.courser?.x === at.x, '(6) act 3: still hers, not re-granted at Kael\'s gate')
ok(spineLoadStart(g, false) === 'on-foot', '(6) an act-2 reload stands on foot')
ok(stationGrantDue(spineAt(2)), '(6) ?spinejump=2 gets the Station grant too')

// (7) the yard's mailbox: the keys were handed at the Station: no second ring in the box
ok(yardMailFor(YARD_MAIL, MAIL_KEYS, true).every(d => d.key !== MAIL_KEYS) && yardMailFor(YARD_MAIL, MAIL_KEYS, true).length === YARD_MAIL.length - 1, '(7) keys carried: the box holds the rifle + the note only')
ok(yardMailFor(YARD_MAIL, MAIL_KEYS, false).length === YARD_MAIL.length, '(7) no keys (an old save): the box still has them')
ok(YARD_MAIL.some(d => d.key === MAIL_KEYS && d.attach?.some(a => a.id === COURSER_KEYS)), '(7) the keys\' delivery is the one left out')

// (8) the wiring: the tick grants at the Station, the hand-over wears the keys without a summon, the box asks the carry
const sc = src('./spine-courser.ts')
ok(/stationGrant\(e\); act2Tick\(e\)/.test(sc), '(8) courserTick runs the Station grant + the act-2 drive')
ok(/once\.keys = COURSER_KEYS/.test(sc) && /setLoadout\(wearKeys\(getLoadout\(\), getInv\(\), COURSER_KEYS\)\)/.test(sc), '(8) the keys are worn at the pass, noted so keysTick does not pull the car into the hall')
ok(/putSpine\(grantCourser\(s, at\)\)/.test(sc) && /const at = stationCourserSpot\(cut\.frame\)/.test(sc), '(8) granted at the Station spot')
ok(/yardMailFor\(YARD_MAIL, MAIL_KEYS, hasCourserKeys\(\)\)/.test(src('./spine-yard.tsx')), '(8) the yard box leaves the keys out when carried')
ok(/scene\(hasCourserKeys\(\) \? T6_SCENE_NO_KEYS : T6_SCENE\)/.test(src('./spine-yard.tsx')), '(8) the box scene drops the keys when she carries them')
ok(/T2_DONE\(fmtTime\(s\.last \?\? 0\)\), KEYS_HAND, \.\.\.T4_MARKER/.test(src('./page.tsx')), '(8) the pass talk: T2, then Veyra hands the keys, then T4')
ok(spineQuest(spineAt(2)) === ACT2_QUEST_DRIVE, '(8) the act-2 tracker: Drive to the yard.')
ok(OPEN_ITEMS[COURSER_KEYS].blurb === KEYS_BLURB, '(8) the keys\' blurb no longer says the rifle')
ok(/hudSay\(k \? boardCardPad\(k\) : BOARD_CARD, 'item'\)/.test(sc) && /k \? driveHintPad\(k\) : DRIVE_HINT/.test(sc), '(8) the board card + the drive hint on the device in use')

// (9) lark 12-09c (signed by Alex 12-09, athernyx a92fee1 + 0f3fc6e) MAIN, word for word against the canon file
const canon = readFileSync('/root/athernyx/CANON/game/shimmer-lines-batch-2026-12-09c.md', 'utf8')
const row = (k: string) => canon.split('\n').find(l => l.startsWith(`| \`${k}\``)) ?? ''
const main = (k: string) => row(k).split(' | ')[2] ?? ''
ok(/^\*\*SIGNED by Alex 2026-12-09[^\n]*pad drive hint/.test(canon), '(9) 12-09c is SIGNED (with the pad drive hint)')
ok(main('station:keys-hand') === `[SCENE: ${KEYS_HAND.scene}] VEYRA: ${KEYS_HAND.line}`, `(9) station:keys-hand ("${main('station:keys-hand')}")`)
ok(main('act2:quest-go') === `QUEST: ${ACT2_QUEST_DRIVE}`, `(9) act2:quest-go ("${main('act2:quest-go')}")`)
ok(main('courser:board-card') === BOARD_CARD, `(9) courser:board-card ("${main('courser:board-card')}")`)
ok(main('courser:board-card-pad') === boardCardPad('xbox') && boardCardPad('playstation') === 'Press "□" to get in', `(9) courser:board-card-pad ("${main('courser:board-card-pad')}")`)
ok(main('drive.hint-pad') === driveHintPad('xbox'), `(9) drive.hint-pad ("${main('drive.hint-pad')}")`)
{ const t6 = canon.split('\n').find(l => l.startsWith('| 3 | `T6_SCENE`')) ?? '', blurb = canon.split('\n').find(l => l.startsWith('| 1 | `item.keys.blurb`')) ?? ''
  ok(t6.includes(`**MAIN:** ${T6_SCENE_NO_KEYS}`), '(9) T6 replacement MAIN')
  ok(blurb.includes(`**MAIN:** ${KEYS_BLURB} **ALT:**`), '(9) item.keys.blurb replacement MAIN') }

console.log(`station-courser.test: ${pass} pass, ${fails.length} fail · spot (${at.x.toFixed(1)}, ${at.z.toFixed(1)}) ${dDoor.toFixed(1)} m from the door`)
for (const f of fails) console.log('  ✗ ' + f)
process.exit(fails.length ? 1 : 0)
