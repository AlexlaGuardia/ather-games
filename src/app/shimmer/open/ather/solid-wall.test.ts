// npx tsx src/app/shimmer/open/ather/solid-wall.test.ts
// M435 SOLID LINE (Alex 12-05, building Stonewall: "instant cover"): the M428 line gets a HEIGHT and a SOLID toggle. A saved solid line
// stands across the aim for its Duration as an upright slab: the walker cannot enter it, Hollows cannot walk through it, a keeper's
// round and a Hollow's spit stop on it, it relays to chord mates as the M428 s3 wall record, and it is gone after its Duration.
import { newCombat, spawnHollow, stepCombat, fire, type Terrain } from './combat'
import { runCast, stepFields } from './combat-casts'
import { castForMove } from '../../play3d/cast'
import { benchCastSpec, cleanEntry, copySettings, solidLineOf, LINE_HEIGHT, LINE_HEIGHT_CODE } from '../shared/move-fx'
import { slabOfField, slabOBox, slabBoxes, inSlab, setSolidWalls, noteKeeperAt, solidWallHit, solidWallBoxes, withSolidWalls, bodyHits, type Slab } from '../shared/solid-wall'
import { encodeWall, decodeWall } from '../shared/wall-sync'
import { segmentHit } from './obstacles'
let pass = 0, fail = 0
const ok = (c: boolean, m: string) => { if (c) pass++; else { fail++; console.log('  ✗', m) } }
const structures = (x0: number, z0: number, x1: number, z1: number) => solidWallBoxes(x0, z0, x1, z1)
const T: Terrain = { heightAt: () => 0, walkable: () => true, structures } as unknown as Terrain
const eye = { x: 0, y: 1.6, z: 0 }
const at = (z: number) => { const l = Math.hypot(1.6, z); return { x: 0, y: -1.6 / l, z: z / l } }   // aim down at (0, 0, z)
const sw = castForMove('stonewall')
const saved = (e: Record<string, unknown>) => (k: string) => k === 'keeper:stonewall' ? cleanEntry({ targeting: 'location', areaSecs: 8, ...e }, k) : null

// ── the saved entry: Height + Solid on the LINE; off = the M428 line unchanged ──
{
  const e = cleanEntry({ targeting: 'location', areaSecs: 8, wallShape: 'line', lineLen: 6, lineWidth: 0.8, lineHeight: 2.53, lineSolid: true }, 'keeper:stonewall')
  ok(e.lineSolid === true && e.lineHeight === 2.5, `height snaps to its step, solid kept (${e.lineHeight}, ${e.lineSolid})`)
  ok(cleanEntry({ lineHeight: 99 }).lineHeight === LINE_HEIGHT.max && cleanEntry({ lineHeight: -3 }).lineHeight === LINE_HEIGHT.min, 'height clamped to its bounds')
  ok(cleanEntry({ lineSolid: 'yes' }).lineSolid === undefined, 'solid only from a real true')
  ok(cleanEntry({ wallShape: 'line', lineSolid: true }, 'spirit:mana_shard').lineSolid === undefined, 'a spirit move never lays cover')
  ok(JSON.stringify(solidLineOf('keeper:stonewall', e)) === JSON.stringify({ len: 6, w: 0.8, h: 2.5 }), `solidLineOf = {len,w,h} (${JSON.stringify(solidLineOf('keeper:stonewall', e))})`)
  ok(solidLineOf('keeper:stonewall', { ...e, wallShape: 'disc' }) === null, 'a disc is never solid')
  ok(solidLineOf('keeper:stonewall', { ...e, lineSolid: undefined }) === null, 'solid off = no cover')
  ok(solidLineOf('keeper:stonewall', cleanEntry({ wallShape: 'line', lineSolid: true }, 'keeper:stonewall'))?.h === LINE_HEIGHT_CODE, 'no height saved = the code height')
  const cp = copySettings(cleanEntry({ wallShape: 'line' }), e, 'keeper:stonewall')
  ok(cp.lineSolid === undefined && cp.lineHeight === undefined, 'copy from a plain line drops solid + height')
}
// ── the spec: a saved solid line comes back wallSolid at the saved Duration; solid off = exactly the old spec ──
const sp = benchCastSpec(sw, saved({ wallShape: 'line', lineLen: 6, lineWidth: 0.8, lineHeight: 2.5, lineSolid: true }))
ok(sp.areaSecs === 8 && JSON.stringify(sp.wallSolid) === JSON.stringify({ len: 6, w: 0.8, h: 2.5 }), `stonewall saved solid -> wallSolid 6x0.8x2.5, 8 s (${JSON.stringify(sp.wallSolid)})`)
{
  const off = benchCastSpec(sw, saved({ wallShape: 'line', lineLen: 6, lineWidth: 0.8, lineHeight: 2.5 }))
  ok(off.wallSolid === undefined && off.areaSecs === 8, 'solid off: no wallSolid (the M426 duration only)')
  const fw = benchCastSpec(castForMove('firewall'), k => k === 'keeper:firewall' ? cleanEntry({ targeting: 'location', areaSecs: 10, wallShape: 'line', lineHeight: 3 }, k) : null)
  ok(fw.lasting === true && !!fw.wallLine && fw.wallSolid === undefined, 'Firewall line + a height, solid off: still the M428 lasting line, not solid')
}

// ── the geometry: the slab footprint, the walker's turned box, the Structures stair ──
{
  const s: Slab = { id: 1, cx: 10, cz: -4, base: 0, ang: 0.6, w: 6, t: 0.8, h: 2.5 }
  const ux = Math.cos(0.6), uz = Math.sin(0.6)
  ok(inSlab(s, 10 + ux * 2.9, -4 + uz * 2.9) && !inSlab(s, 10 + ux * 3.2, -4 + uz * 3.2), 'footprint ends at half its length')
  ok(inSlab(s, 10 - uz * 0.35, -4 + ux * 0.35) && !inSlab(s, 10 - uz * 0.5, -4 + ux * 0.5), 'footprint is its thickness across')
  const ob = slabOBox(s)
  ok(bodyHits(ob, 10, -4, 0) && !bodyHits(ob, 10 - uz * 1.5, -4 + ux * 1.5, 0), 'the walker box: the middle is solid, 1.5 m off its face is not')
  ok(!bodyHits(ob, 10, -4, 2.6), 'feet above its top: clear (it is h tall)')
  // the stair covers the whole footprint at any angle, and never reaches more than its thickness past it
  for (const ang of [0, 0.3, Math.PI / 4, 1.2, Math.PI / 2, 2.5]) {
    const q = { ...s, ang }, bx = slabBoxes(q), cu = Math.cos(ang), su = Math.sin(ang)
    const inBox = (x: number, z: number) => bx.some(b => x >= b.x0 && x <= b.x1 && z >= b.z0 && z <= b.z1)
    let hole = 0, over = 0
    for (let a = -2.95; a <= 2.95; a += 0.1) for (let c = -0.38; c <= 0.38; c += 0.08) if (!inBox(q.cx + cu * a - su * c, q.cz + su * a + cu * c)) hole++
    for (const b of bx) for (const [x, z] of [[b.x0, b.z0], [b.x1, b.z0], [b.x0, b.z1], [b.x1, b.z1]]) if (!inSlab(q, x, z, q.t + 0.01)) over++
    ok(hole === 0 && over === 0, `stair at ${ang.toFixed(2)} rad: ${hole} holes, ${over} corners past t`)
  }
}

// ── the cast: a solid line stands ACROSS the aim at the aim point, h tall, for its Duration, then is gone ──
{
  const c = newCombat(1); c.clock = 0; setSolidWalls([])
  const behind = spawnHollow(c, T, 0, -14); behind.state = 'wander'
  const hp0 = behind.hp
  runCast(c, T, eye, at(-6), sp)
  const f = c.fields?.[0]
  ok(!!f && f.wall === true && f.solid === 2.5 && f.stopsShots && !!f.line && f.line.len === 6 && f.line.w === 0.8, `a solid wall field (${JSON.stringify(f)})`)
  ok(!!f && Math.abs(f.z + 6) < 0.6 && Math.abs(f.x) < 1e-6 && Math.abs(f.until - 8) < 1e-9, 'at the aim point, standing 8 s')
  ok(!!f && Math.abs(Math.cos(f.line!.ang)) > 0.999, `facing north lays it east-west (ang ${f?.line?.ang})`)
  ok(!!f && (f.fx ?? []).length === 0 && f.dps === 0 && f.hps === 0 && !c.pieces?.length, 'no statuses, no damage, no heal, no terrain piece: only cover')
  const slab = slabOfField(f!)!
  setSolidWalls([slab])
  // the walker: walking north through it is blocked at its face; beside its end is free
  const W = withSolidWalls({ bodyFree: () => true } as never)
  ok(!W.bodyFree(0, -6, 0) && W.bodyFree(0, -4.8, 0) && W.bodyFree(4, -6, 0), 'the walker: its middle blocked, in front of it and past its end free')
  noteKeeperAt(0, -1, 0); ok(solidWallHit(0, -6, 0), 'a keeper clear of it may not enter')
  // a keeper stood where it rose may walk OUT, never back in once clear
  noteKeeperAt(0, -6, 0); ok(!solidWallHit(0, -6, 0), 'a keeper it rose on may move out')
  noteKeeperAt(0, -3, 0); ok(solidWallHit(0, -6, 0), 'once clear it is solid to her again')
  // the Structures query: a keeper's round toward the Hollow behind it stops
  ok(segmentHit(structures, 0, 1.4, 0, 0, 1.4, -14) !== null && segmentHit(structures, 0, 3.2, 0, 0, 3.2, -14) === null, 'a line through it is cut below its top, clear above')
  c.keeper.ammo = 30
  for (let i = 0; i < 6; i++) { c.keeper.sinceShot = 99; fire(c, { x: 0, y: 1.0, z: 0 }, { x: 0, y: 0, z: -1 }); for (let k = 0; k < 20; k++) stepCombat(c, T, { x: 0, z: 0 } as never, 0.02) }
  ok(behind.hp === hp0, `rounds at the Hollow behind it stop on it (hp ${hp0} -> ${behind.hp})`)
  // a spit inside it below its top is eaten; one over its top flies on
  c.spits = [{ x: 0, y: 1, z: -6, vx: 0, vy: 0, vz: 1, life: 2 } as never, { x: 0, y: 3, z: -6, vx: 0, vy: 0, vz: 1, life: 2 } as never]
  stepFields(c, T, { x: 80, z: 80 })
  ok(c.spits.length === 1 && c.spits[0].y === 3, `spit on it stops, over it flies (${c.spits.length})`)
  // a Hollow wandering into it cannot stand in it
  const walker = spawnHollow(c, T, 0, -9); walker.state = 'chase'
  let insideAny = false
  for (let k = 0; k < 150; k++) { stepFields(c, T, { x: 0, z: 0 }); stepCombat(c, T, { x: 0, z: 0 } as never, 0.02); if (walker.hp > 0 && inSlab(slab, walker.x, walker.z, -0.05)) insideAny = true; c.clock = (c.clock ?? 0) + 0.02 }
  ok(!insideAny, 'a Hollow chasing through it never stands inside it')
  // it ends on time
  c.clock = 8.01; stepFields(c, T, { x: 80, z: 80 })
  ok(!(c.fields ?? []).some(q => q.solid), 'gone after its Duration')
  setSolidWalls([])
  ok(W.bodyFree(0, -6, 0) && segmentHit(structures, 0, 1.4, 0, 0, 1.4, -14) === null, 'and nothing blocks once it is gone')
}

// ── the wire: the M428 s3 record carries the height; a mate lays the same solid slab on their own clock ──
{
  const c = newCombat(1); c.clock = 3
  runCast(c, T, eye, at(-6), sp)
  const f = c.fields![0], msg = encodeWall(f, 5)
  ok(msg.b === 2.5 && msg.l?.n === 6 && msg.l?.w === 0.8 && msg.s === 6, `record: b 2.5, line 6x0.8, 6 s left (${JSON.stringify(msg)})`)
  const g = decodeWall(JSON.parse(JSON.stringify(msg)), 'mate', 100, 77)
  ok(!!g && g.solid === 2.5 && g.from === 'mate' && Math.abs(g.until - 106) < 1e-9 && !!slabOfField(g), 'heard: the same solid slab, 6 s on my clock')
  ok(decodeWall({ ...msg, b: 'tall' }, 'mate', 0, 1) === null && decodeWall({ ...msg, b: 99 }, 'mate', 0, 1) === null, 'a bad height = a bad record')
  const { l: _l, ...noLine } = msg; void _l
  ok(decodeWall(noLine, 'mate', 0, 1) === null, 'solid without a line = a bad record')
  const fw = { ...f, solid: undefined }
  ok(encodeWall(fw, 5).b === undefined && decodeWall(encodeWall(fw, 5), 'mate', 0, 1)?.solid === undefined, 'a plain line: no b, not solid (M428 unchanged)')
}

console.log(`solid-wall.test: ${pass} pass, ${fail} fail`)
if (fail) process.exit(1)
