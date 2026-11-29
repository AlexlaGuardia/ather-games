// BETA M295: placeholder keeper clips (keeper-clips.ts). npx tsx src/app/shimmer/open/shared/keeper-clips.test.ts
import { KEEPER_CLIPS, PLACEHOLDER_CLIPS, savedKeeperClips, CLIP_IDS, CLIP_LIMBS, sampleClip, stepPlayer, newPlayer, restPose, clipForLocal, clipForPeer, CLIP_FADE, type ClipId, type LocalBody } from './keeper-clips'
import { pickState, decodeState, encodeState, MP_STATES, type BodyNow } from './mp-state'
import { THIRD } from './third-person'
let f = 0; const ok = (c: boolean, m: string) => { console.log(`${c ? '✓' : '✗'} ${m}`); if (!c) f++ }

// the data: every clip is loadable as JSON (the M296 tool), keys in order inside 0..1, limbs known
const back = JSON.parse(JSON.stringify(PLACEHOLDER_CLIPS))
ok(CLIP_IDS.every(id => back[id] && back[id].dur > 0), 'every clip survives a JSON round trip with a length')
for (const id of CLIP_IDS) for (const [l, keys] of Object.entries(PLACEHOLDER_CLIPS[id].tracks)) {
  ok((CLIP_LIMBS as readonly string[]).includes(l), `${id}: ${l} is a limb`)
  ok(keys!.length > 0 && keys!.every((k, i) => k.t >= 0 && k.t <= 1 && (i === 0 || k.t >= keys![i - 1].t)), `${id}.${l}: keys in order inside 0..1`)
  if (PLACEHOLDER_CLIPS[id].loop) { const a = keys![0], b = keys![keys!.length - 1]; ok(a.t === 0 && b.t === 1 && JSON.stringify([a.p, a.r, a.s]) === JSON.stringify([b.p, b.r, b.s]), `${id}.${l}: a loop ends where it starts (no pop)`) }
}

// movement: walk + run swing the feet front-to-back, opposite each other; idle breathes; nothing is a statue
const span = (id: ClipId, limb: (typeof CLIP_LIMBS)[number], axis: number, field: 'p' | 'r' | 's' = 'p') => {
  const c = PLACEHOLDER_CLIPS[id]; let lo = Infinity, hi = -Infinity
  for (let i = 0; i <= 40; i++) { const p = sampleClip(c, c.dur * i / 40)[limb]; const v = field === 's' ? p.s : p[field][axis]; lo = Math.min(lo, v); hi = Math.max(hi, v) }
  return hi - lo
}
ok(span('walk', 'foot-l', 2) > 0.2 && span('walk', 'foot-r', 2) > 0.2, 'walk: both feet swing front to back (>0.2 m)')
ok(span('run', 'foot-l', 2) > span('walk', 'foot-l', 2) && span('run', 'foot-l', 1) > span('walk', 'foot-l', 1), 'run: a longer, higher stride than walk')
{ const p = sampleClip(PLACEHOLDER_CLIPS.walk, 0); ok(Math.sign(p['foot-l'].p[2]) === -Math.sign(p['foot-r'].p[2]) && p['foot-l'].p[2] !== 0, 'walk: the feet are opposite') }
{ const p = sampleClip(PLACEHOLDER_CLIPS.walk, 0); ok(Math.sign(p['hand-l'].p[2]) === -Math.sign(p['foot-l'].p[2]), 'walk: a hand swings against its foot') }
ok(span('idle', 'root', 0, 's') > 0.01 && span('idle', 'head', 1) > 0.01, 'idle: breathes (root squash) and the head bobs')
for (const id of CLIP_IDS) ok(CLIP_LIMBS.some(l => span(id, l, 0) + span(id, l, 1) + span(id, l, 2) + span(id, l, 0, 'r') + span(id, l, 0, 's') > 0.01), `${id}: something moves`)
ok(sampleClip(PLACEHOLDER_CLIPS.jump, 99)['foot-l'].p[1] > 0.1, 'jump: a one-shot holds its last key (feet tucked)')
ok(sampleClip(PLACEHOLDER_CLIPS.cast, 0.35)['hand-r'].p[1] > 0.2, 'cast: the right hand comes up')
ok(sampleClip(PLACEHOLDER_CLIPS.hit, 0.084).root.r[0] < -0.2, 'hit: the body rocks back')

// saved clips replace the placeholders (a FIXTURE, never anim-clips.json: that is Alex's live data)
{ const fx = { 'keeper/walk': { dur: 7, loop: false, tracks: { root: [{ t: 0, s: 1 }, { t: 1, s: 1.2 }] } } }
  const merged = { ...PLACEHOLDER_CLIPS, ...savedKeeperClips(fx) }
  ok(merged.walk.dur === 7 && merged.walk.dur !== PLACEHOLDER_CLIPS.walk.dur, 'a saved clip overrides its placeholder')
  ok(merged.idle === PLACEHOLDER_CLIPS.idle, 'a clip with no saved version keeps its placeholder') }

// the player: a change crossfades (no snap), then settles on the new clip
{ const pl = newPlayer('walk'), out = restPose(); for (let i = 0; i < 30; i++) stepPlayer(pl, 'walk', 1, 1 / 60, out)
  const before = out['foot-l'].p[2]; stepPlayer(pl, 'jump', 1, 1 / 60, out)
  const tuckNow = sampleClip(KEEPER_CLIPS.jump, 1 / 60)['foot-l'].p[2]
  ok(Math.abs(out['foot-l'].p[2] - before) < Math.abs(tuckNow - before), 'a clip change fades in (the first frame is near the old pose)')
  for (let i = 0; i < Math.ceil(CLIP_FADE * 60) + 2; i++) stepPlayer(pl, 'jump', 1, 1 / 60, out)
  ok(pl.prev === null && pl.id === 'jump', 'and settles on the new clip after the fade') }
{ const pl = newPlayer(), out = restPose(); const a = stepPlayer(pl, 'walk', NaN, 1 / 60, out)['foot-l'].p[2]; ok(Number.isFinite(a), 'a NaN rate plays at 1, never NaN limbs') }

// which clip: the local doll
const B = (o: Partial<LocalBody>): LocalBody => ({ speed: 0, airborne: false, vy: 0, working: false, castAgoMs: Infinity, hurtAgoS: Infinity, gun: false, walkAt: 0.3, runAt: THIRD.RUN_AT, walkSpeed: THIRD.WALK, runSpeed: THIRD.RUN, ...o })
ok(clipForLocal(B({})).id === 'idle', 'standing = idle')
ok(clipForLocal(B({ speed: 4.2 })).id === 'walk' && Math.abs(clipForLocal(B({ speed: 4.2 })).rate - 1) < 1e-9, 'walking = walk at rate 1')
ok(clipForLocal(B({ speed: 6.5 })).id === 'run', 'running = run')
ok(clipForLocal(B({ airborne: true, vy: 4 })).id === 'jump' && clipForLocal(B({ airborne: true, vy: -3 })).id === 'fall', 'rising = jump, dropping = fall')
ok(clipForLocal(B({ speed: 6.5, castAgoMs: 100 })).id === 'cast', 'a cast outranks the feet')
ok(clipForLocal(B({ castAgoMs: 100, hurtAgoS: 0.1 })).id === 'hit', 'a hit outranks a cast')
ok(clipForLocal(B({ airborne: true, vy: -3, hurtAgoS: 0.1 })).id === 'fall', 'the air outranks a hit')
ok(clipForLocal(B({ hurtAgoS: 0.5 })).id === 'idle', 'a hit wears off')

// which clip: a peer, off the SAME states the page sends (mp-state pickState -> wire -> decodeState -> clipForPeer)
const sent = (o: Partial<BodyNow>) => decodeState(encodeState(pickState({ airborne: false, vy: 0, landAgoMs: Infinity, climbing: false, sliding: false, crouching: false, punchAgoMs: Infinity, aiming: false, speed: 0, runAt: THIRD.RUN_AT, ...o })))
ok(clipForPeer(sent({}), 'walk', 4.2, THIRD.WALK, THIRD.RUN).id === 'walk', 'a walking peer walks')
ok(clipForPeer(sent({}), 'idle', 0, THIRD.WALK, THIRD.RUN).id === 'idle', 'a standing peer breathes (idle)')
ok(clipForPeer(sent({ speed: 6.5 }), 'run', 6.5, THIRD.WALK, THIRD.RUN).id === 'run', 'a sprinting peer runs')
ok(clipForPeer(sent({ airborne: true, vy: 4 }), 'idle', 0, THIRD.WALK, THIRD.RUN).id === 'jump', 'a jumping peer jumps')
ok(clipForPeer(sent({ airborne: true, vy: -4 }), 'walk', 3, THIRD.WALK, THIRD.RUN).id === 'fall', 'a falling peer falls')
ok(clipForPeer(sent({ castAgoMs: 100 }), 'idle', 0, THIRD.WALK, THIRD.RUN).id === 'cast', 'a casting peer casts (new state on the wire)')
ok(clipForPeer(sent({ hurtAgoMs: 100 }), 'idle', 0, THIRD.WALK, THIRD.RUN).id === 'hit', 'a hit peer flinches (new state on the wire)')
ok(clipForPeer(null, 'walk', 4.2, THIRD.WALK, THIRD.RUN).id === 'walk', 'an old client (no state) still walks off its gait')
ok(decodeState(256 + 99) === 'ground' && MP_STATES.cast === 11 && MP_STATES.hit === 12, 'the new codes are past the old ones (an old client reads them as ground)')

console.log(f ? `\n${f} FAILED` : '\nall pass'); process.exit(f ? 1 : 0)
