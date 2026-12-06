// BETA M460 (Alex 12-05): LOOSE placement in plan mode: floors and walls never block each other; the real blocks stay.
// Run: npx tsx src/app/shimmer/open/ather/plan-loose.test.ts
import { groundBlockers, deckCellWhy, isFloorPiece, isWallPiece, pieceBlocks, roomSnap } from './plan-loose'
import { overlapFrac, sharedArea, quad } from './build-prefs'
import { planPiece, canPlacePiece, KEEP_CLEAR, type Works } from './rooms'
import { canLay, planRun, runKeys, findRooms, type Walls } from './plot-walls'
import { planDecks } from './plot-decks'
import { FURNITURE, PLAN_PIECES } from './furniture'
import { STARTING_SQUARES, squareAt, sqId } from './plot'
let pass = 0; const fails: string[] = []
const ok = (c: boolean, m: string) => { if (c) pass++; else fails.push(m) }
const own = new Set(STARTING_SQUARES)
const held = (x: number, z: number) => { const s = squareAt(x, z); return !!s && own.has(sqId(s.i, s.j)) }
let X = 0, Z = 0
find: for (let z = -150; z < 150; z++) for (let x = -150; x < 150; x++) if ([[-6, -6], [8, -6], [-6, 6], [8, 6], [0, 0], [4, 4]].every(([a, b]) => held(x + a, z + b)) && KEEP_CLEAR.every(c => Math.hypot(c.x - x, c.z - z) > c.r + 7)) { X = x; Z = z; break find }
ok(held(X, Z), 'found held open ground for the test')
const base = (): Works => ({ v: 1, rooms: [], chests: [], pieces: [] })
const plan = (w: Works, item: string, x: number, z: number, q = 0) => { const r = planPiece(w, own, item, x, z, q); if ('why' in r) throw new Error(`${item}: ${r.why}`); return r.works }
const lay = (w: Works, a: [number, number], b: [number, number]) => canLay(w.walls ?? {}, runKeys({ i: a[0], j: a[1] }, { i: b[0], j: b[1] }), 'goldwood', held, groundBlockers(w, 'wall'))
const withWall = (w: Works, a: [number, number], b: [number, number]): Works => { const v = lay(w, a, b); if (!v.ok) throw new Error(v.why); return { ...w, walls: planRun(w.walls ?? {}, v.add, 'goldwood') } }
const I = Math.round(X), J = Math.round(Z)

// the kinds
ok(['goldwood_slab', 'stone_slab_wide', 'foundation_low', 'deck', 'porch'].every(id => isFloorPiece(FURNITURE[id]) && !isWallPiece(FURNITURE[id])), 'slabs, foundations, deck, porch = floors')
ok(['goldwood_panel', 'brick_panel_wide', 'door', 'window', 'arch', 'column'].every(id => isWallPiece(FURNITURE[id]) && !isFloorPiece(FURNITURE[id])), 'panels, doors, windows, openings, columns = walls')
ok(PLAN_PIECES.every(id => !(isFloorPiece(FURNITURE[id]) && isWallPiece(FURNITURE[id]))), 'no piece is both')
ok(!pieceBlocks('goldwood_slab', 'wall') && !pieceBlocks('goldwood_panel', 'floor') && pieceBlocks('goldwood_slab', 'floor') && pieceBlocks('goldwood_panel', 'wall'), 'a floor never stops a wall, a wall never stops a floor; same kind does')

// 1. FLOOR then WALL: a drawn wall across a planned floor slab, and across a STANDING one
const slabbed = plan(base(), 'goldwood_slab_wide', I + 0.5, J + 0.5)   // covers I-0.5..I+1.5
const v1 = lay(slabbed, [I - 2, J], [I + 3, J])
ok(v1.ok, `wall drawn across a planned floor slab is accepted (${v1.ok ? '' : v1.why})`)
const stood: Works = { ...base(), pieces: [{ id: 's1', item: 'stone_slab_wide', x: I + 0.5, z: J + 0.5, q: 0, placedAt: 0 }] }
ok(lay(stood, [I - 2, J], [I + 3, J]).ok, 'wall drawn across a standing floor slab is accepted')
ok(lay({ ...base(), pieces: [{ id: 'f1', item: 'foundation_low', x: I + 0.5, z: J + 0.5, q: 0, placedAt: 0 }] }, [I - 2, J], [I + 3, J]).ok, 'wall on a foundation is accepted')
// 2. WALL then FLOOR: a slab planned across a drawn wall
const walled = withWall(base(), [I - 2, J], [I + 3, J])
const p2 = planPiece(walled, own, 'goldwood_slab_wide', I + 0.5, J + 0.5, 0)
ok(!('why' in p2), `floor slab planned across a drawn wall is accepted (${'why' in p2 ? p2.why : ''})`)
ok(canPlacePiece(walled, own, 'deck', I + 0.5, J + 0.5, 0).ok, 'a deck piece across a drawn wall is accepted')
// 3. a wall PIECE and the Floor tool: open floor under a planned panel, and inside a room the walls close
const paneled = plan(base(), 'goldwood_panel_wide', I + 1, J)
ok(deckCellWhy(paneled, 0, held)(I, J) === null, `open floor under a wall panel is accepted (${deckCellWhy(paneled, 0, held)(I, J)})`)
let room = base(); for (const [a, b] of [[[I, J], [I + 3, J]], [[I + 3, J], [I + 3, J + 3]], [[I + 3, J + 3], [I, J + 3]], [[I, J + 3], [I, J]]] as [[number, number], [number, number]][]) room = withWall(room, a, b)
ok(findRooms(room.walls as Walls).length === 1, 'four walls close a room')
const inRoom = planDecks(undefined, [[I + 1, J + 1], [I + 2, J + 1]], 'planks', '#aa8855', deckCellWhy(room, 0, held))
ok(inRoom.ok, `open floor inside a room the walls close is accepted (${inRoom.ok ? '' : inRoom.why})`)
ok(lay({ ...room, decks: inRoom.ok ? inRoom.decks : {} }, [I + 1, J + 1], [I + 1, J + 2]).ok, 'and a wall drawn across that open floor too')
// and the save stays whole: the slab + the wall are both in it
const both = 'why' in p2 ? null : p2.works
ok(!!both && both.planned!.length === 1 && Object.keys(both.walls ?? {}).length === 5, 'both pieces kept in the plan')

// KEPT blocks (each protects something real)
ok(!lay(base(), [I + 400, J], [I + 402, J]).ok, 'KEPT: a wall off held ground')
ok('why' in planPiece(base(), own, 'goldwood_slab', I + 400.5, J + 0.5, 0), 'KEPT: a slab off held ground')
ok(deckCellWhy(base(), 0, held)(I + 400, J) !== null, 'KEPT: open floor off held ground')
ok('why' in planPiece(slabbed, own, 'stone_slab', I + 0.5, J + 0.5, 0), 'KEPT: floor on floor (two slabs in one place)')
ok(deckCellWhy(slabbed, 0, held)(I, J) !== null, 'KEPT: open floor over a floor slab')
ok('why' in planPiece(walled, own, 'goldwood_panel', I + 0.5, J, 0), 'KEPT: wall panel inside a drawn wall')
ok(!lay(paneled, [I - 2, J], [I + 3, J]).ok, 'KEPT: drawn wall through a wall panel')
ok(!lay({ ...base(), pieces: [{ id: 'w1', item: 'brick_panel_wide', x: I + 1, z: J, q: 0, placedAt: 0 }] }, [I - 2, J], [I + 3, J]).ok, 'KEPT: drawn wall through a STANDING wall panel')
const chest: Works = { ...base(), chests: [{ id: 'c1', x: I + 0.5, z: J, q: 0 } as never] }
ok(!lay(chest, [I - 2, J], [I + 3, J]).ok && deckCellWhy(chest, 0, held)(I, J) !== null, 'KEPT: a Keepstone blocks walls and floors')
const lift: Works = { ...base(), pieces: [{ id: 'l1', item: 'lift', x: I + 0.5, z: J + 0.5, q: 0, placedAt: 0 }] }
ok(FURNITURE.lift ? !lay(lift, [I - 2, J], [I + 3, J]).ok : true, 'KEPT: a lift shaft blocks a wall')


// ── s2 (Alex 12-05 21:1x): the SAME kind may overlap up to ~40% of the smaller one; more still blocks ──
ok(Math.abs(overlapFrac(quad(0, 0, 1, 1, 0), quad(0.7, 0, 1, 1, 0)) - 0.3) < 1e-9 && Math.abs(overlapFrac(quad(0, 0, 1, 1, 0), quad(0.5, 0.5, 1, 1, 0.5)) - sharedArea(quad(0, 0, 1, 1, 0), quad(0.5, 0.5, 1, 1, 0.5))) < 1e-9, 'overlapFrac: 30% of the smaller, turned too')
ok(Math.abs(sharedArea(quad(0, 0, 2, 2, 0), quad(0, 0, 2, 2, 0.5)) - 8 * (Math.SQRT2 - 1)) < 1e-6, 'sharedArea: a square and itself at 45 deg = the octagon')
// floor on floor: the wide slab covers I-0.5..I+1.5; a 1 m slab off its +x edge
const ffOk = planPiece(slabbed, own, 'goldwood_slab', I + 1.7, J + 0.5, 0), ffBad = planPiece(slabbed, own, 'goldwood_slab', I + 1.5, J + 0.5, 0)
ok(!('why' in ffOk), `floor on floor, 30% shared: accepted (${'why' in ffOk ? ffOk.why : ''})`)
ok('why' in ffBad, 'floor on floor, 50% shared: blocked')
const ffStood: Works = { ...base(), pieces: [{ id: 's9', item: 'stone_slab_wide', x: I + 0.5, z: J + 0.5, q: 0, placedAt: 0 }] }
ok(canPlacePiece(ffStood, own, 'stone_slab', I + 1.7, J + 0.5, 0).ok && !canPlacePiece(ffStood, own, 'stone_slab', I + 1.5, J + 0.5, 0).ok, 'floor on a STANDING floor: 30% yes, 50% no')
// wall on wall: the wide panel covers I..I+2 along z = J; a 1 m panel off its end
const wwOk = planPiece(paneled, own, 'goldwood_panel', I + 2.2, J, 0), wwBad = planPiece(paneled, own, 'goldwood_panel', I + 2, J, 0)
ok(!('why' in wwOk), `wall on wall, 30% shared: accepted (${'why' in wwOk ? wwOk.why : ''})`)
ok('why' in wwBad, 'wall on wall, 50% shared: blocked')
ok(lay(paneled, [I + 2, J], [I + 4, J]).ok, 'a drawn wall run on from a panel end (a hand of overlap at the corner) is accepted')
ok(!lay(paneled, [I + 1, J], [I + 3, J]).ok, 'a drawn wall half along a panel: blocked')
const tee = planPiece(walled, own, 'goldwood_panel', I + 0.5, J + 0.35, 1)
ok(!('why' in tee), `a panel butted across a drawn wall (a T, 30%) is accepted (${'why' in tee ? tee.why : ''})`)
// open floor (the Floor tool) against a slab: a cell may share 30% of itself, not 50%
const slabW = (x: number): Works => plan(base(), 'goldwood_slab_wide', x, J + 0.5)
ok(deckCellWhy(slabW(I - 0.7), 0, held)(I, J) === null, 'open floor sharing 30% of a cell with a slab: accepted')
ok(deckCellWhy(slabW(I - 0.5), 0, held)(I, J) !== null, 'open floor sharing 50% of a cell with a slab: blocked')
const chair = Object.keys(FURNITURE).find(id => !FURNITURE[id].slab && !FURNITURE[id].build && FURNITURE[id].w <= 1 && FURNITURE[id].d <= 1 && !FURNITURE[id].shaft && !FURNITURE[id].spirit)!
const chairs: Works = { ...base(), pieces: [{ id: 'c1', item: chair, x: I + 0.5, z: J + 0.5, q: 0, placedAt: 0 }] }
ok(!canPlacePiece(chairs, own, chair, I + 0.5 + FURNITURE[chair].w * 0.7, J + 0.5, 0).ok, `furniture (${chair}) on furniture still blocks at 30% (only floors and walls loosen)`)

// ── s2: a slab set inside a room the walls close SNAPS flush to the room's metre cells (the room boards stay under it) ──
// `room` = walls round cells I..I+2 x J..J+2
const flush = (v: number, half: number) => Math.abs((v - half) - Math.round(v - half)) < 1e-9
const s1 = roomSnap(room.walls, 'goldwood_slab_wide', I + 1.3, J + 1.4, 0)
ok(!!s1 && s1[0] === I + 1 && s1[1] === J + 1 && flush(s1[0], 1) && flush(s1[1], 1), `a wide slab in the room lands flush on its cells (${s1})`)
const s2 = roomSnap(room.walls, 'goldwood_slab_wide', I + 2.6, J + 2.7, 0)
ok(!!s2 && s2[0] === I + 2 && s2[1] === J + 2, `near the far corner it slides in flush against the walls, not through them (${s2})`)
const s3 = roomSnap(room.walls, 'goldwood_slab', I + 0.4, J + 2.9, 0)
ok(!!s3 && s3[0] === I + 0.5 && s3[1] === J + 2.5, `a 1 m slab fills its cell (${s3})`)
const s4 = roomSnap(room.walls, 'deck', I + 1.2, J + 1.5, 1)
ok(!!s4 && flush(s4[0], 1) && flush(s4[1], 2), `a turned deck (2 x 4) bigger than the room stays on its metre lines (${s4})`)
ok(roomSnap(room.walls, 'goldwood_slab', I + 5.5, J + 1.5, 0) === null, 'outside the room: no room snap')
ok(roomSnap(room.walls, 'goldwood_slab', I + 1.3, J + 1.3, 0.5) === null, 'a slab at 45 deg is set by hand')
ok(roomSnap(room.walls, 'goldwood_panel', I + 1.3, J + 1.3, 0) === null, 'a wall piece does not room-snap')
ok(roomSnap(base().walls, 'goldwood_slab', I + 1.3, J + 1.3, 0) === null, 'no walls: no room snap')
const inSnap = planPiece(room, own, 'goldwood_slab_wide', s2![0], s2![1], 0)
ok(!('why' in inSnap), `and the snapped slab plans inside the walled room (${'why' in inSnap ? inSnap.why : ''})`)
const two = 'why' in inSnap ? null : planPiece(inSnap.works, own, 'goldwood_slab_wide', ...(roomSnap(room.walls, 'goldwood_slab_wide', I + 0.6, J + 0.6, 0) ?? [0, 0]), 0)
ok(!!two && !('why' in two), 'two wide slabs snapped into one 3 x 3 room meet at a corner (1 m of 4 shared = 25%)')

if (fails.length) { console.error(`plan-loose: ${fails.length} FAIL\n  ` + fails.join('\n  ')); process.exit(1) }
console.log(`plan-loose: ${pass} ok`)
