// node test: npx tsx src/app/shimmer/open/ather/spirit-share.test.ts (BETA M259 s1)
import { AWAKENED_BRANCHES, SPECIES_NAMES, type Species } from '../../spirits/spirit'
import { SPIRIT_ELEMENTS } from './spirit-models'
import { keeperSpiritLook } from './spirit-keeper-look'
import { decodeTrio, newTrail, remoteLook, trailClip, trailSlot, trailStep, trioEntry, trioKey, TRAIL_SNAP } from './spirit-share'
import type { Pot } from './spirit-seeds'
let fails = 0
const ok = (c: boolean, m: string) => { console.log(`${c ? '✓' : '✗'} ${m}`); if (!c) fails++ }
const pot = (p: Partial<Pot>): Pot => ({ seed: 'x' as Pot['seed'], at: 0, bloomed: true, ...p })
const name = (sp: Species, p: Pot, owner: boolean) => keeperSpiritLook(sp, p, owner)?.name

// 1. the viewer draws exactly the look the SENDER resolved, for every species x form x branch, owner and player
let n = 0, evolved = 0, awake = 0
for (const sp of Object.keys(SPECIES_NAMES) as Species[]) for (const el of [undefined, ...SPIRIT_ELEMENTS]) for (const aw of [undefined, ...AWAKENED_BRANCHES]) for (const owner of [false, true]) {
  const p = pot({ element: el, awakened: el ? aw : undefined }), e = trioEntry(sp, p, owner), want = name(sp, p, owner)
  if (!want) { ok(e === null, `${sp}: no model = nothing sent`); continue }
  const back = decodeTrio(JSON.parse(JSON.stringify({ t: [e] })))
  const got = back && remoteLook(back[0])?.name
  if (got !== want) ok(false, `${sp} ${el ?? 'base'} ${aw ?? ''} owner=${owner}: viewer draws ${got}, sender ${want}`)
  n++; if (e!.el) evolved++; if (e!.aw) awake++
}
ok(n > 0 && evolved > 0 && awake > 0, `every look round-trips sender -> wire -> viewer (${n} cases, ${evolved} in a form, ${awake} awakened)`)
// a player's evolved spirit whose form is not public sends her BASE (the sender's gate holds on every screen)
const crag = pot({ element: 'earth' })
ok(name('axolotl', crag, false) !== name('axolotl', crag, true), 'fixture: axolotl earth is owner-only')
ok(remoteLook(trioEntry('axolotl', crag, false)!)?.name === name('axolotl', crag, false), "a player's gated form reads as her base on the viewer")
ok(remoteLook(trioEntry('owl', pot({ element: 'storm' }), false)!)?.name === 'voltowl', 'a public form (Voltowl) shows evolved to everyone')

// 2. the wire refuses junk and keeps "no spirits" distinct from junk
ok(JSON.stringify(decodeTrio({ t: [] })) === '[]', 'an empty trio = she has none (draw none)')
ok(decodeTrio({ t: [{ sp: 'dragon' }] }) === undefined && decodeTrio({ t: [{ sp: 'fox', el: 'fire' }] }) === undefined && decodeTrio({ t: [{ sp: 'fox', aw: 'king' }] }) === undefined, 'unknown species / element / branch: refused')
ok(decodeTrio({ t: [{ sp: 'fox' }, { sp: 'fox' }, { sp: 'fox' }, { sp: 'fox' }] }) === undefined && decodeTrio('x') === undefined && decodeTrio(null) === undefined, 'too many / not a trio: refused')
ok(trioKey([{ sp: 'fox' }]) !== trioKey([{ sp: 'fox', el: 'storm' }]) && trioKey([]) === '', 'an evolution is a change (sent at once)')

// 3. placed round her synced position: behind her, set down on a join, trailing as she walks, settling when she stops
const k = { x: 10, z: 10, yaw: 0 }
const s0 = trailSlot(k, 0, 0.2)
ok(s0.z > k.z && Math.abs(s0.x - k.x) < 1e-9, 'the first spot is straight behind her (+z at yaw 0)')
ok(Math.hypot(trailSlot(k, 1, 0.2).x - trailSlot(k, 2, 0.2).x, trailSlot(k, 1, 0.2).z - trailSlot(k, 2, 0.2).z) > 1.5, 'the three fan out, never stacked')
ok(Math.hypot(trailSlot(k, 0, 1).x - k.x, trailSlot(k, 0, 1).z - k.z) > Math.hypot(s0.x - k.x, s0.z - k.z), 'a big body stands further out')
let t = trailStep(newTrail(), s0, k, 1 / 60)
ok(t.x === s0.x && t.z === s0.z, 'a fresh one is set down on her spot')
const walk = { ...k }
let maxV = 0
for (let i = 0; i < 300; i++) { walk.z -= 3 / 60; t = trailStep(t, trailSlot(walk, 0, 0.2), walk, 1 / 60); maxV = Math.max(maxV, t.v) }
const gap = Math.hypot(t.x - walk.x, t.z - walk.z)
ok(gap < 6 && t.z > walk.z, `she keeps up behind a keeper walking 3 m/s for 5 s (gap ${gap.toFixed(2)} m)`)
ok(trailClip(maxV, 0.5) !== 'idle' && Math.abs(Math.sin(t.yaw) * 0) < 1 && Math.cos(t.yaw) < -0.9, `walking: a moving clip (${trailClip(maxV, 0.5)}) and she faces the way she goes`)
for (let i = 0; i < 240; i++) t = trailStep(t, trailSlot(walk, 0, 0.2), walk, 1 / 60)
ok(trailClip(t.v, 0.5) === 'idle' && Math.hypot(t.x - trailSlot(walk, 0, 0.2).x, t.z - trailSlot(walk, 0, 0.2).z) < 0.3, 'she stops: settles on her spot, idle')
{ // a phone at 2 fps: she still keeps up (frames of 0.5 s)
  const kk = { x: 0, z: 0, yaw: 0 }; let q = trailStep(newTrail(), trailSlot(kk, 0, 0.2), kk, 0.5)
  kk.x = 16; for (let i = 0; i < 8; i++) q = trailStep(q, trailSlot(kk, 0, 0.2), kk, 0.5)
  ok(Math.hypot(q.x - trailSlot(kk, 0, 0.2).x, q.z - trailSlot(kk, 0, 0.2).z) < 1, `2 fps: 16 m behind, she is on her spot within 4 s (${Math.hypot(q.x - trailSlot(kk, 0, 0.2).x, q.z - trailSlot(kk, 0, 0.2).z).toFixed(2)} m off)`)
}
const far = { x: walk.x + TRAIL_SNAP + 30, z: walk.z, yaw: 0 }
t = trailStep(t, trailSlot(far, 0, 0.2), far, 1 / 60)
ok(Math.hypot(t.x - far.x, t.z - far.z) < 3, 'a waymark jump: set down beside her at once')
console.log(fails ? `FAIL (${fails})` : 'PASS'); process.exit(fails ? 1 : 0)
