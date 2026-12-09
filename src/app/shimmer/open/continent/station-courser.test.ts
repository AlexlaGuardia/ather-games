// BETA M522: the Courser waits at the Station (act 2 = the drive to the yard). Run: npx tsx src/app/shimmer/open/continent/station-courser.test.ts
import { readFileSync } from 'fs'
import { gunzipSync } from 'zlib'
import { makeRegion } from '../region'
import { planTown, footprint } from '../towns/plan'
import { cutStationFor, hallBoxes, inHall, toST } from './station-cut'
import { stationCourserSpot, stationDoor, stationGrantDue, yardMailFor, pointAlong, AIM_ALONG, STATION_PARK_MAX } from './station-courser'
import { planRoute, roadGraph } from '../shared/gps-route'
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
// s2 (Alex 12-09 'face the yard'): the nose takes the yard's GPS trail, as spine-courser.ts › yardAim plans it (mirrored: that
// module is not loadable under tsx; the source asserts in (8) pin the mirror)
const yard = shipyardSites(R).find(q => q.key === KAEL_SHIPYARD)!.plot.frame   // the yard marker (page.tsx setSpineSpot('yard'))
const at0 = stationCourserSpot(F)
const trail = planRoute({ ground: (x, z) => R.groundAt(x, z), water: (x, z) => R.heightAt(x, z) < -0.15 && !R.deckAt(x, z), roads: roadGraph(R.meta.network) }, [at0.x, at0.z], [yard.x, yard.z])
const aim = pointAlong(trail.pts, AIM_ALONG)!
const at = stationCourserSpot(F, aim)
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
// (4) s2 (Alex 12-09 'face the yard'): GET IN drives straight off toward the yard marker. The yard is straight BEHIND the hall
// (through the mountain), so 'toward it' = down its GPS trail: the trail reaches the yard, the nose points at its point AIM_ALONG
// m out, that is out of the hall, the first 12 m ahead are clear (the apron: hall, walls, Rune Hold), and driving the nose's
// line keeps closer to the trail than to the hall
{ const fx = -Math.sin(at.yaw), fz = -Math.cos(at.yaw)
  const yb = Math.atan2(-(yard.x - at.x), -(yard.z - at.z)), off = Math.abs(((at.yaw - yb) * 180 / Math.PI + 540) % 360 - 180)
  ok(trail.reached && trail.mode === 'road', `(4) the yard's trail reaches it (${trail.mode}, ${trail.length.toFixed(0)} m)`)
  ok(Math.hypot(trail.pts[0][0] - at.x, trail.pts[0][1] - at.z) < 0.01, '(4) the trail starts at the courser')
  { const a = Math.atan2(-(aim.x - at.x), -(aim.z - at.z)); ok(Math.abs(a - at.yaw) < 1e-9, '(4) the nose points at the trail, AIM_ALONG m out') }
  ok(fx * F.fx + fz * F.fz > 0.9, `(4) out of the hall, not into it (nose . out ${(fx * F.fx + fz * F.fz).toFixed(3)})`)
  ok(off > 150, `(4) the yard itself is behind the hall (${off.toFixed(0)} deg off the nose): why the trail, not the bearing`)
  const box = (b: { cx: number; cz: number; ux: number; uz: number; vx: number; vz: number; hu: number; hv: number }, x: number, z: number) => { const ex = x - b.cx, ez = z - b.cz; return Math.abs(ex * b.ux + ez * b.uz) <= b.hu + 1.2 && Math.abs(ex * b.vx + ez * b.vz) <= b.hv + 1.2 }
  let clear = 0
  for (let m = 1; m <= 40; m++) { const x = at.x + fx * m, z = at.z + fz * m
    if (inHall(F, x, z, 1.2) || hallBoxes(F).some(b => box(b, x, z)) || cut.walls.some(b => box(b, x, z)) || plan.buildings.some(b => inQuad(footprint(b, 1.2), x, z))) break
    clear = m }
  ok(clear >= 12, `(4) ${clear} m straight ahead are clear of the hall + Rune Hold (>= 12)`) }
// pointAlong: along a bent line, clamped at the end
{ const L: [number, number][] = [[0, 0], [10, 0], [10, 10]], a = pointAlong(L, 15)!, e = pointAlong(L, 99)!
  ok(a.x === 10 && a.z === 5 && e.x === 10 && e.z === 10 && pointAlong([], 5) === null, '(4) pointAlong: 15 m along an L = (10, 5); past the end = the end') }
console.log(`  nose turned ${(Math.abs(at.yaw - at0.yaw) * 180 / Math.PI).toFixed(1)} deg from 'straight out' onto the yard's trail`)
// (4b) no yard known: the old fallback, nose out of the hall
{ const o = stationCourserSpot(F), fx = -Math.sin(o.yaw), fz = -Math.cos(o.yaw); ok(fx * F.fx + fz * F.fz > 0.99 && o.x === at.x && o.z === at.z, '(4b) no trail: same spot, faces out') }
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
ok(spineLoadStart(g, false) === 'by-courser' && spineLoadStart(g, true) === 'by-courser', '(6) M522 s3: an act-2 reload with her courser stands by it where it was parked (not at the continent start)')
const parked: Spine = { ...g, arrived: true, courser: { x: 314, z: -1996, yaw: 1 } }
ok(spineLoadStart(parked, false) === 'by-courser' && parked.courser?.x === 314, '(6) M522 s3: parked at Kael\'s yard: the reload seats her there')
ok(stationGrantDue(spineAt(2)), '(6) ?spinejump=2 gets the Station grant too')

// (7) the yard's mailbox: the keys were handed at the Station: no second ring in the box
ok(yardMailFor(YARD_MAIL, MAIL_KEYS, true).every(d => d.key !== MAIL_KEYS) && yardMailFor(YARD_MAIL, MAIL_KEYS, true).length === YARD_MAIL.length - 1, '(7) keys carried: the box holds the rifle + the note only')
ok(yardMailFor(YARD_MAIL, MAIL_KEYS, false).length === YARD_MAIL.length, '(7) no keys (an old save): the box still has them')
ok(YARD_MAIL.some(d => d.key === MAIL_KEYS && d.attach?.some(a => a.id === COURSER_KEYS)), '(7) the keys\' delivery is the one left out')

// (8) the wiring: the tick grants at the Station, the hand-over wears the keys without a summon, the box asks the carry
const sc = src('./spine-courser.ts')
ok(/stationGrant\(e\); act2Tick\(e\)/.test(sc), '(8) courserTick runs the Station grant + the act-2 drive')
ok(/once\.keys = COURSER_KEYS/.test(sc) && /setLoadout\(wearKeys\(getLoadout\(\), getInv\(\), COURSER_KEYS\)\)/.test(sc), '(8) the keys are worn at the pass, noted so keysTick does not pull the car into the hall')
ok(/putSpine\(grantCourser\(s, at\)\)/.test(sc) && /const at = stationCourserSpot\(cut\.frame, yardAim\(e\.R, stationCourserSpot\(cut\.frame\)\)\)/.test(sc) && /shipyardSites\(R\)\.find\(q => q\.key === KAEL_SHIPYARD\)\?\.plot\.frame/.test(sc) && /water: \(x, z\) => R\.heightAt\(x, z\) < -0\.15 && !R\.deckAt\(x, z\), roads: roadGraph\(R\.meta\.network\) \}/.test(sc) && /return pointAlong\(r\.pts, AIM_ALONG\)/.test(sc), '(8) granted at the Station spot')
ok(/yardMailFor\(YARD_MAIL, MAIL_KEYS, hasCourserKeys\(\)\)/.test(src('./spine-yard.tsx')), '(8) the yard box leaves the keys out when carried')
ok(/scene\(hasCourserKeys\(\) \? T6_SCENE_NO_KEYS : T6_SCENE\)/.test(src('./spine-yard.tsx')), '(8) the box scene drops the keys when she carries them')
ok(/T2_DONE\(fmtTime\(s\.last \?\? 0\)\), KEYS_HAND, \.\.\.T4_MARKER/.test(src('./page.tsx')), '(8) the pass talk: T2, then Veyra hands the keys, then T4')
// (8) s2: Kael's note frees the mouse: it opens as the mailbox closes, and that close relocked the pointer under it (prod 12-09:
// a mouse click on Close went to the locked canvas). The page's menu lock counts the note, read by the same rule SpineNote opens on
ok(/const kaelNote = useSpineNoteOpen\(\)/.test(src('./page.tsx')) && /useMenuLock\([^\n]*\|\| kaelNote, getCanvas\)/.test(src('./page.tsx')), '(8) the page menu lock counts Kael\'s note')
ok(/export function SpineNote[^]*?const open = useSpineNoteOpen\(\)/.test(src('./spine-yard.tsx')), '(8) SpineNote opens on the same rule')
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
