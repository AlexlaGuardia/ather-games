// M535 s3: Hollis's shopfront layout. Run: npx tsx src/app/shimmer/open/continent/hollis-shop.test.ts
import { readFileSync } from 'node:fs'
import { bangBaseY, BANG_BOB, BANG_DOT_RIM, BANG_MAX_SCALE } from '../shared/quest-bang'
import { hollisShopOn, hollisShopAtDoor, signCorners, signClearOf, SIGN_FRAME, HOLLIS_SIGN_TEXT, SIGN_Y, STEP_H, TALK_OVER_SIGN } from './hollis-shop'
import { folkCasingAt, FOLK_CASING, FOLK_FRAME, FOLK_WORK } from '../shared/folk-figure'
import { FRONT_SHOPS } from '../business/doors'
import { standOf, talkerOf, talkAnchorOf, headOf, HOLLIS_DOOR } from './door-folk'
import type { Foundation } from '../../world/nyx-foundations'
const SIGN_W_H = 2.6 * 0.3125
let pass = 0; const fails: string[] = []
const ok = (c: boolean, m: string) => { if (c) pass++; else fails.push(m) }

// the sign's words are the shop's own name, already in the game (no new copy), and say manatech
ok(HOLLIS_SIGN_TEXT === FRONT_SHOPS.manatech.name && /manatech/i.test(HOLLIS_SIGN_TEXT), `sign = FRONT_SHOPS name ('${HOLLIS_SIGN_TEXT}')`)

// a desk foundation facing +x (the street is +x): e = (0, 1)·(x,z)? use yaw 0: f = (1, 0), e = (0, -1)
const f = { kind: 'desk', x: 0, z: 0, yaw: 0, ex: 0, ez: -1, fx: 1, fz: 0, top: 5, solids: [{ cx: 2, cz: 0, ux: 0, uz: -1, vx: 1, vz: 0, hu: 1.2, hv: 0.35, y0: 4.9, y1: 6.05 }] } as unknown as Foundation
const L = hollisShopOn(f)!
ok(!!L, 'a desk foundation gets a shopfront')
ok(L.sign.at[0] < 2 - 0.35 && Math.abs(L.sign.at[2]) < 1e-9, `the sign stands BEHIND the desk, centred on it (${L.sign.at})`)
ok(Math.abs(L.sign.at[1] - (5 + SIGN_Y)) < 1e-9 && L.sign.at[1] > 6.05 + 0.8, 'the sign hangs over the desk top, clear of it')
ok(Math.abs(Math.sin(L.sign.rotY) - 1) < 1e-9, 'its face looks out to the street (+f)')
ok(L.posts.length === 2 && L.posts.every(p => p.at[1] === 5 && p.at[1] + p.h > L.sign.at[1]), 'two posts from the pad up past the board')
ok(Math.abs(L.posts[0].at[2] - L.posts[1].at[2]) > 2, 'the posts stand at the two ends of the board')
ok(L.parts.length === 3 && new Set(L.parts.map(p => p.kind)).size === 3, 'a gauge, a coil, gears')
ok(L.parts.every(p => p.at[1] === 6.05 && Math.abs(p.at[0] - 2) < 0.35 && Math.abs(p.at[2]) < 1.2), 'the parts stand ON the desk top, inside its footprint')
ok(hollisShopOn({ ...f, kind: 'bar' } as Foundation) === null, 'only a register desk')

// M535 s4 (walk 4 N3: the counter stood EMPTY): Hollis stands BEHIND his desk, under the sign, facing the street, on his step
const S = L.stand!, desk = { x: 2, hv: 0.35, hu: 1.2, top: 6.05 }
ok(!!S && S.at[0] < desk.x - desk.hv && S.at[0] > L.sign.at[0] && Math.abs(S.at[2]) < 1e-9, `he stands between the desk's back edge and the sign, centred (${S?.at})`)
ok(Math.hypot(S.at[0] - L.counter![0], S.at[2] - L.counter![2]) < 1.5, 'within 1.5 m of the counter')
ok(Math.abs(Math.sin(S.yaw) - 1) < 1e-9, 'facing the street (+f), like the sign')
ok(Math.abs(S.at[1] - (5 + STEP_H)) < 1e-9 && L.step!.h === STEP_H && L.step!.at[1] === 5, 'on his step on the pad')
// pose A's casing (folk-figure.ts, in his mittens) rests ON the counter top: the body frame leaned LEAN about the hip, then placed
const c = folkCasingAt(), lean = FOLK_WORK.LEAN, ry = c[1] - FOLK_FRAME.HIP, cz = c[2]
const wy = S.at[1] + FOLK_FRAME.HIP + ry * Math.cos(lean) - cz * Math.sin(lean), wz = ry * Math.sin(lean) + cz * Math.cos(lean)
const foot = wy - FOLK_CASING.H / 2, cx = S.at[0] + wz
ok(foot > desk.top - 0.03 && foot < desk.top + 0.08, `the casing's foot sits on the counter top (${foot.toFixed(3)} vs ${desk.top})`)
ok(cx - FOLK_CASING.R > desk.x - desk.hv && cx + FOLK_CASING.R < desk.x + desk.hv, `the casing lies over the desk, not behind it (${cx.toFixed(2)})`)
ok(L.sign.at[1] - SIGN_W_H / 2 > S.at[1] + 1.95, 'the board hangs clear over his head')
ok(L.parts.every(p => Math.abs(p.at[2] - S.at[2]) > FOLK_CASING.R + 0.12), 'the counter parts leave the middle (where his casing rests) clear')

// M535 s6 (s5 talk shot: HOLLIS + the bubble sat over 'THE MAN..CH SHOP'): his bubble anchor sits on the sign's centre (within
// TALK_CLAIM_R of him, so npc-face still turns HIM) at its top edge + TALK_OVER_SIGN, i.e. above the words; the 4 sign corners bound the words box
const Tk = L.talk!, C = signCorners(L.sign)
ok(!!Tk && Math.abs(Tk[0] - L.sign.at[0]) < 1e-9 && Math.abs(Tk[2] - L.sign.at[2]) < 1e-9 && Math.hypot(Tk[0] - S.at[0], Tk[2] - S.at[2]) < 1.6, `his talk anchor is on the sign's plane, within npc-face's claim of him (${Tk} vs ${S.at})`)
ok(!!Tk && Math.abs(Tk[1] - (L.sign.at[1] + SIGN_W_H / 2 + TALK_OVER_SIGN)) < 1e-9 && TALK_OVER_SIGN > 0 && TALK_OVER_SIGN < 0.2, `...just above the words' top edge (on its frame, not up the screen) (${Tk?.[1]} vs top ${L.sign.at[1] + SIGN_W_H / 2})`)
ok(C.length === 4 && Math.abs(Math.max(...C.map(q => q[1])) - (L.sign.at[1] + SIGN_W_H / 2)) < 1e-9 && Math.abs(Math.min(...C.map(q => q[1])) - (L.sign.at[1] - SIGN_W_H / 2)) < 1e-9, 'sign corners: the board face top..bottom')
ok(C.every(q => Math.abs(q[0] - L.sign.at[0]) < 1e-9) && Math.abs(Math.abs(C[0][2] - C[1][2]) - 2.6) < 1e-9, `sign corners: across the board, along its face (${JSON.stringify(C)})`)
ok(hollisShopAtDoor({ key: HOLLIS_DOOR, name: 'x', b: { x: 10, z: 10 }, at: { x: 10, y: 3, z: 14 } } as never).talk === null && talkAnchorOf({ heightAt: () => 0 }, { key: HOLLIS_DOOR, name: 'x', b: { x: 10, z: 10 }, at: { x: 10, y: 3, z: 14 } } as never, standOf({ key: HOLLIS_DOOR, name: 'x', b: { x: 10, z: 10 }, at: { x: 10, y: 3, z: 14 } } as never), false).y === headOf(standOf({ key: HOLLIS_DOOR, name: 'x', b: { x: 10, z: 10 }, at: { x: 10, y: 3, z: 14 } } as never)).y, 'no desk / no pads: his bubble over his head as ever')
// no foundation: the sign alone at the door, set back toward the building, facing out; Hollis (standOf) stays in front of it
const d = { key: HOLLIS_DOOR, name: 'x', b: { x: 10, z: 10 }, at: { x: 10, y: 3, z: 14 } }
const A = hollisShopAtDoor(d), t = standOf(d as never)
ok(A.stand === null && JSON.stringify(talkerOf({ heightAt: () => 0 }, d as never, false)) === JSON.stringify(t), 'no pads: Hollis where he was (standOf)')
ok(A.parts.length === 0 && A.sign.at[2] < 14 && A.sign.at[2] > 10 && Math.abs(Math.cos(A.sign.rotY) - 1) < 1e-9, `at the door: set back, facing out (${A.sign.at})`)
ok(t.z > A.sign.at[2], 'Hollis stands street-side of his sign')

// the view mounts it only with Hollis drawn (so it follows his door)
const scene = readFileSync(new URL('./door-folk-scene.tsx', import.meta.url), 'utf8')
ok(/near\.some\(t => t\.key === HOLLIS_DOOR\) && <HollisShop/.test(scene), 'DoorFolk draws the shopfront only while Hollis is drawn')
const view = readFileSync(new URL('./hollis-shop-view.tsx', import.meta.url), 'utf8')
ok(!/emissive|pointLight|toneMapped=\{false\} \/>\s*<\/mesh>/.test(view.replace(/<Board[^>]*>/g, '')), 'no glow on the parts (canon: the light is hidden)')

// M535 s7 (Alex look 12-11: the act-4 '!' over him stood on MANATECH from the street): the board registers as a '!' keep-clear whose
// reach takes in his stand spot (the spine's 'hollis' spot) and whose top is the frame's top edge; a '!' there clears it at any scale
const Cl = signClearOf(L.sign), topW = Math.max(...C.map(c => c[1]))
ok(Math.hypot(S.at[0] - Cl.x, S.at[2] - Cl.z) < Cl.r && Math.abs(Cl.top - (topW + SIGN_FRAME)) < 1e-9, `the sign's keep-clear reaches his stand (r ${Cl.r}) at its frame's top (${Cl.top.toFixed(2)})`)
for (const sc of [1, BANG_MAX_SCALE]) ok(bangBaseY(S.at[1] - STEP_H, { x: S.at[0], z: S.at[2] }, sc, [Cl]) - BANG_BOB - BANG_DOT_RIM * sc > Cl.top, `the '!' at his stand (scale ${sc}) sits wholly over the board`)
ok(/setBangClear\(HOLLIS_DOOR, signClearOf\(lay\.sign\)\)/.test(view) && /setBangClear\(HOLLIS_DOOR, null\)/.test(view), 'the shop view registers its board (and drops it on unmount)')

if (fails.length) { console.error('FAIL\n  ' + fails.join('\n  ')); process.exit(1) }
console.log(`hollis-shop: ${pass} asserts`)
