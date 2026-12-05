// npx tsx src/app/shimmer/open/ather/lasting-wall.test.ts
// M428 LASTING WALLS (Alex 12-04): a location ability saved in the Workbench (Targeting = Location, a Duration) stands on the ground
// for that Duration. Firewall: whoever ENTERS or STAYS inside while it stands is slowed (and keeps it its splashSecs, 3 s, after
// leaving); one that never comes near is untouched; shots crossing it stop; it ends on time. No damage (abilities = utility).
import { newCombat, spawnHollow, stepCombat, fxOn, type Terrain } from './combat'
import { runCast, stepFields, HOLD_S } from './combat-casts'
import { castForMove } from '../../play3d/cast'
import { benchCastSpec, cleanEntry, copySettings, heldDelay, HELD_FADE_S, codeWallShape, codeLineLen, LINE_WIDTH, LINE_WIDTH_CODE } from '../shared/move-fx'
import { inWallLine, lineAngleAcross, wallLineScale, wallLineSpots } from '../shared/wall-line'
let pass = 0, fail = 0
const ok = (c: boolean, m: string) => { if (c) pass++; else { fail++; console.log('  ✗', m) } }
const T: Terrain = { heightAt: () => 0, walkable: () => true } as unknown as Terrain
const eye = { x: 0, y: 1.6, z: 0 }
const at = (z: number) => { const l = Math.hypot(1.6, z); return { x: 0, y: -1.6 / l, z: z / l } }   // aim down at (0, 0, z)
const far = { x: 80, y: 0, z: 80 }
const step = (c: ReturnType<typeof newCombat>, secs: number, dt = 0.05) => { for (let t = 0; t < secs - 1e-9; t += dt) { stepFields(c, T, far); stepCombat(c, T, far, dt) } }
const saved = (secs: number) => (k: string) => k === 'keeper:firewall' ? cleanEntry({ targeting: 'location', areaSecs: secs }) : null
const fw = castForMove('firewall')

// the spec: a saved location Firewall comes back lasting, at the saved seconds; unsaved / self stays the old once-at-cast status
ok(fw.archetype === 'status' && fw.statuses.includes('slowed') && fw.damage === 0, `firewall is a damage-free status cast (${fw.archetype}, dmg ${fw.damage})`)
const sp = benchCastSpec(fw, saved(10))
ok(sp.lasting === true && sp.areaSecs === 10, `saved location 10 s -> lasting 10 s (${sp.lasting}, ${sp.areaSecs})`)
ok(!benchCastSpec(fw, () => null).lasting && !benchCastSpec(fw, () => cleanEntry({ targeting: 'self', areaSecs: 10 })).lasting, 'unsaved / self: not lasting')
ok(!benchCastSpec(castForMove('healing-grove'), k => k === 'keeper:healing-grove' ? cleanEntry({ targeting: 'location', areaSecs: 4 }) : null).lasting, 'a field cast already stands: no lasting flag')

// the wall stands: a Hollow walking in at t = 5 s is slowed; one that stays out is not
{
  const c = newCombat(1); c.clock = 0
  const out = spawnHollow(c, T, 30, -6); out.state = 'wander'
  const late = spawnHollow(c, T, -30, -6); late.state = 'wander'
  runCast(c, T, eye, at(-6), sp)
  const f = c.fields?.[0]
  ok(!!f && f.wall === true && !f.dome && f.moveId === 'firewall' && Math.abs(f.until - 10) < 1e-9, `a wall field stands 10 s (${JSON.stringify(f)})`)
  ok(!!f && f.stopsShots && f.dps === 0 && f.hps === 0, 'it eats shots, burns no one, heals no one')
  ok(!fxOn(late, 'slowed') && !fxOn(out, 'slowed'), 'no one inside at the cast: no one slowed')
  step(c, 5)
  ok((c.fields ?? []).length === 1, 'still standing at 5 s')
  late.x = f!.x; late.z = f!.z; late.state = 'wander'   // walks in at t = 5
  out.x = 30; out.z = -6
  step(c, 0.1)
  ok(fxOn(late, 'slowed'), 'a Hollow that walks in at 5 s is slowed')
  ok(!fxOn(out, 'slowed'), 'a Hollow outside is not')
  // it leaves: still slowed for the move's splashSecs (3 s), then not
  late.x = -30; late.z = -6
  step(c, 0.1)
  ok(fxOn(late, 'slowed'), 'just out: still slowed (splashSecs)')
  step(c, fw.splashSecs + 0.3)
  ok(!fxOn(late, 'slowed'), `${fw.splashSecs + 0.4} s out: no longer slowed`)
  // the wall ends on time and holds no one after
  step(c, 10 - (c.clock ?? 0) + 0.2)
  ok(!(c.fields ?? []).length, `gone after 10 s (clock ${c.clock?.toFixed(1)})`)
  late.x = f!.x; late.z = f!.z
  step(c, 0.2)
  ok(!fxOn(late, 'slowed'), 'walking onto the spot after it ended: nothing')
}
// shots: Hollow spit crossing the wall stops while it stands
{
  const c = newCombat(1); c.clock = 0
  runCast(c, T, eye, at(-6), sp)
  const f = c.fields![0]
  c.spits.push({ x: f.x, y: 1, z: f.z } as unknown as (typeof c.spits)[number])
  stepFields(c, T, far)
  ok(c.spits.length === 0, 'spit inside the wall is eaten')
}
// M428 s2 FIREWALL IS A LINE (Alex 12-05): laid across the aim, length x width from the move's data (cast.ts: areaSize 9 = its
// length; width 1.8 = Shimmer3D's line zone), or the Workbench's saved Shape / Length / Width
{
  ok(fw.line === true && codeWallShape('keeper:firewall') === 'line' && codeLineLen('keeper:firewall') === 9, 'firewall is a line by its own data, 9 m long')
  ok(codeWallShape('keeper:grey-arena') === 'disc' && codeWallShape('keeper:hush') === 'disc', 'other location moves keep the disc')
  ok(JSON.stringify(sp.wallLine) === JSON.stringify({ len: 9, w: LINE_WIDTH_CODE }), `saved Firewall (no shape saved) -> line 9 x ${LINE_WIDTH_CODE} (${JSON.stringify(sp.wallLine)})`)
  const asDisc = benchCastSpec(fw, k => k === 'keeper:firewall' ? cleanEntry({ targeting: 'location', areaSecs: 10, wallShape: 'disc' }) : null)
  ok(asDisc.lasting === true && !asDisc.wallLine, 'saved Shape = Disc -> a disc wall')
  const custom = benchCastSpec(fw, k => k === 'keeper:firewall' ? cleanEntry({ targeting: 'location', areaSecs: 10, wallShape: 'line', lineLen: 14.2, lineWidth: 99 }) : null)
  ok(custom.wallLine?.len === 14 && custom.wallLine?.w === LINE_WIDTH.max, `saved Length / Width snap and clamp (${JSON.stringify(custom.wallLine)})`)
  const e0 = cleanEntry({ wallShape: 'line', lineLen: 12, lineWidth: 2.5 }), copied = copySettings(e0, cleanEntry({}))
  ok(copied.wallShape === 'line' && copied.lineLen === 12 && copied.lineWidth === 2.5 && cleanEntry({ wallShape: 'zigzag' }).wallShape === undefined, 'shape fields survive a save / copy; junk shape dropped')
  // cast facing NORTH (-z): an east-west line at the aim point
  const c = newCombat(1); c.clock = 0
  const mid = spawnHollow(c, T, 30, -6), end = spawnHollow(c, T, -30, -6), side = spawnHollow(c, T, 30, 30)
  for (const h of [mid, end, side]) h.state = 'wander'
  runCast(c, T, eye, at(-6), sp)
  const f = c.fields![0], L = f.line
  ok(!!L && Math.abs(Math.cos(L.ang)) > 0.999 && L.len === 9 && L.w === LINE_WIDTH_CODE, `facing north lays an east-west line (${JSON.stringify(L)})`)
  ok(Math.abs(f.z + 6) < 0.5 && Math.abs(f.x) < 0.05, `centred at the aim point (aimPoint's ray step) (${f.x.toFixed(2)}, ${f.z.toFixed(2)})`)
  ok(lineAngleAcross(1, 0) !== lineAngleAcross(0, -1) && Math.abs(Math.sin(lineAngleAcross(1, 0))) > 0.999, 'facing east lays a north-south line')
  step(c, 1)
  mid.x = f.x + 1; mid.z = f.z + 0.3          // crossing its middle
  end.x = f.x + 4.5 + 3; end.z = f.z          // 3 m past its east END
  side.x = f.x; side.z = f.z + 3              // 3 m off its face (a 4.5 m disc would hold it)
  step(c, 0.1)
  ok(fxOn(mid, 'slowed'), 'a Hollow crossing its middle is slowed')
  ok(!fxOn(end, 'slowed'), 'one 3 m past an end is not')
  ok(!fxOn(side, 'slowed'), 'one 3 m off its face is not (a line, not a 4.5 m disc)')
  ok(inWallLine(0, 0, { ang: 0, len: 9, w: 1.8 }, 4.4, 0.8) && !inWallLine(0, 0, { ang: 0, len: 9, w: 1.8 }, 4.6, 0) && !inWallLine(0, 0, { ang: 0, len: 9, w: 1.8 }, 0, 1), 'footprint edges')
  // shots: a spit on the line stops, one off its face flies on
  c.spits.push({ x: f.x - 3, y: 1, z: f.z + 0.5 } as unknown as (typeof c.spits)[number], { x: f.x, y: 1, z: f.z + 2.5 } as unknown as (typeof c.spits)[number])
  stepFields(c, T, far)
  ok(c.spits.length === 1 && Math.abs(c.spits[0].z - (f.z + 2.5)) < 1e-9, `the spit crossing the line stops, the one beside it does not (${c.spits.length} left)`)
  step(c, 10 - (c.clock ?? 0) + 0.2)
  ok(!(c.fields ?? []).length, 'the line ends on time')
  const spots = wallLineSpots(0, 0, { ang: 0, len: 9, w: 1.8 })
  ok(spots.length >= 5 && Math.abs(spots[0].x + 4.5) < 1e-9 && Math.abs(spots[spots.length - 1].x - 4.5) < 1e-9 && spots.every(q => q.z === 0), `the look lays out end to end (${spots.length} spots)`)
  ok(wallLineScale(4, 2, 3, 1.8) < 3 && wallLineScale(0.2, 0, 0.5, 4) === 0.5, 'the look is fitted to the width, never larger than saved')
}
// the Grey Arena (holds) is untouched: still a dome that lapses at once
{
  const c = newCombat(1); c.clock = 0
  runCast(c, T, eye, at(-6), castForMove('grey-arena'))
  const f = c.fields?.[0]
  ok(!!f && f.dome === true && !f.wall && f.fxSecs === undefined, `grey arena stays the dome (${JSON.stringify(f)})`)
  ok(HOLD_S < 0.5, 'hold slack stays a frame')
}
// the look fades out with the wall: no burst outlives secs + HELD_FADE_S, none starts early mid-wall
ok(heldDelay(5, 0, 10) === 0 && heldDelay(5, 3, 10) === 0, 'early bursts play whole')
ok(Math.abs(6 + 5 + heldDelay(5, 6, 10) - (10 + HELD_FADE_S)) < 1e-9, 'a late burst dies at secs + fade')
ok(Math.abs(9 + 5 + heldDelay(5, 9, 10) - (10 + HELD_FADE_S)) < 1e-9 && heldDelay(5, 9, 10) <= 0, 'the last burst too')

console.log(fail ? `❌ ${pass} passed, ${fail} FAILED` : `✅ ${pass} passed`)
process.exit(fail ? 1 : 0)
