// BETA M296 s1: the animation editor's clip shape, edits, sampler and readers. Run: npx tsx src/app/shimmer/open/shared/anim-clips.test.ts
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { cleanKey, isLoopEnd, sealLoop, cleanClip, cleanClips, isClipKey, clipKey, setKey, moveKey, deleteKey, keyAt, sampleTrack, clipU, fromKeeperClip, keeperClip, savedClip } from './anim-clips'
import { KEEPER_CLIPS, CLIP_IDS, sampleClip } from './keeper-clips'

let pass = 0, fail = 0
const ok = (c: boolean, m: string) => { if (c) pass++; else { fail++; console.log('FAIL', m) } }
const near = (a: number, b: number, e = 1e-6) => Math.abs(a - b) <= e

// keys: rig + clip
ok(isClipKey('keeper/walk'), 'keeper key'); ok(isClipKey('spirit:luminore-rigged/idle'), 'spirit key'); ok(isClipKey('manamal:vulnyx/run'), 'manamal key')
ok(!isClipKey('keeper'), 'no clip'); ok(!isClipKey('../etc/walk'), 'path refused'); ok(!isClipKey('spirit:A B/idle'), 'bad rig refused'); ok(!isClipKey(3), 'non-string')
ok(clipKey('keeper', 'run') === 'keeper/run', 'clipKey')

// cleaning
const c0 = cleanClip({ dur: 999, loop: false, base: 'Idle', tracks: { 'hand-r': [{ t: 0.5, p: [1, 2, 3] }, { t: 2, s: 9 }, { t: 0.5, p: [0, 0, 0] }, { p: [1, 1, 1] }], 'bad name!': [{ t: 0 }], head: [] } })
ok(c0.dur === 60 && c0.loop === false && c0.base === 'Idle', 'dur clamped, base kept'); ok(cleanClip({ loop: 'x' }).loop === true, 'loop default')
ok(c0.tracks['hand-r'].length === 2, 'no-t key dropped, duplicate t collapsed')
ok(c0.tracks['hand-r'][0].p?.[0] === 0, 'later duplicate wins'); ok(c0.tracks['hand-r'][1].t === 1 && c0.tracks['hand-r'][1].s === 3, 't + s clamped')
ok(!('bad name!' in c0.tracks) && !('head' in c0.tracks), 'bad / empty tracks dropped')
ok(Object.keys(cleanClips({ 'keeper/walk': {}, 'nope': {} })).join() === 'keeper/walk', 'cleanClips drops unknown keys')

// every M295 placeholder survives the cleaner unchanged in what it plays (the editor round-trips them)
for (const id of CLIP_IDS) {
  const e = fromKeeperClip(KEEPER_CLIPS[id]); let same = true
  for (const u of [0, 0.13, 0.5, 0.77, 0.999]) {
    const a = sampleClip(KEEPER_CLIPS[id], u * KEEPER_CLIPS[id].dur), b = sampleClip({ ...e, tracks: e.tracks } as never, u * e.dur)
    for (const l of Object.keys(a) as (keyof typeof a)[]) for (let j = 0; j < 3; j++) if (!near(a[l].p[j], b[l].p[j], 1e-3) || !near(a[l].r[j], b[l].r[j], 1e-3)) same = false
  }
  ok(same, `placeholder ${id} round-trips`)
  // and the editor's sampler agrees with the game's
  const tr = e.tracks['hand-r'] ?? e.tracks.root
  if (tr) { const name = e.tracks['hand-r'] ? 'hand-r' : 'root'; const g = sampleClip(KEEPER_CLIPS[id], 0.3 * KEEPER_CLIPS[id].dur)[name as 'root']; const m = sampleTrack(tr, clipU(e, 0.3 * e.dur)); ok(near(g.p[1], m.p[1], 1e-3) && near(g.r[0], m.r[0], 1e-3) && near(g.s, m.s, 1e-3), `editor sampler = game sampler (${id})`) }
}

// edits
let c = cleanClip({ dur: 1, loop: false, tracks: {} })   // a ONE-SHOT: edits are plain (loops: the seam block below)
c = setKey(c, 'head', { t: 0, p: [0, 0, 0] }); c = setKey(c, 'head', { t: 1, p: [0, 0.2, 0] })
ok(near(sampleTrack(c.tracks.head, 0.5).p[1], 0.1), 'midpoint between two keys (smoothstep at 0.5 = half)')
c = setKey(c, 'head', { t: 0.5, p: [0, 0.5, 0] })
ok(c.tracks.head.length === 3 && near(sampleTrack(c.tracks.head, 0.5).p[1], 0.5), 'added key changes the pose there')
c = setKey(c, 'head', { t: 0.5, p: [0, 0.4, 0] }); ok(c.tracks.head.length === 3 && c.tracks.head[1].p?.[1] === 0.4, 'set at an existing t replaces')
ok(keyAt(c, 'head', 0.502) === 1 && keyAt(c, 'head', 0.3) === -1, 'keyAt')
const m = moveKey(c, 'head', 1, 0.25); ok(m.tracks.head[1].t === 0.25 && near(sampleTrack(m.tracks.head, 0.25).p[1], 0.4), 'moved key carries its pose')
ok(c.tracks.head[1].t === 0.5, 'edits never mutate the input')
const mv = moveKey(c, 'head', 1, 1); ok(mv.tracks.head.length === 2 && mv.tracks.head[1].p?.[1] === 0.4, 'moving onto a key replaces it')
const d = deleteKey(c, 'head', 1); ok(d.tracks.head.length === 2 && near(sampleTrack(d.tracks.head, 0.5).p[1], 0.1), 'delete restores the in-between')
ok(!('head' in deleteKey(deleteKey(d, 'head', 0), 'head', 0).tracks), 'last key deleted drops the track')


// ── M296 s3: A LOOP'S END KEY IS ITS START KEY ────────────────────────────────────────────────────────────────────────
{
  const L0 = cleanClip({ dur: 1, loop: true, tracks: { head: [{ t: 0, p: [0, 0.1, 0] }, { t: 0.5, p: [0, 0.4, 0] }, { t: 1, p: [0, 0.9, 0] }] } })
  ok(L0.tracks.head[2].t === 1 && L0.tracks.head[2].p?.[1] === 0.1, 'load: the saved end key is replaced by the start key')
  ok(L0.tracks.head[1].p?.[1] === 0.4, 'load: interior keys untouched')
  // editing key 0 changes the pose at t = dur
  const L1 = setKey(L0, 'head', { t: 0, p: [0, 0.25, 0] })
  ok(near(sampleTrack(L1.tracks.head, 1).p[1], 0.25) && near(sampleTrack(L1.tracks.head, 0.99999).p[1], 0.25, 1e-3), 'edit key 0 -> the end follows')
  // editing the END key edits the start (it never becomes a separate, mismatched key)
  const L2 = setKey(L0, 'head', { t: 1, p: [0, 0.6, 0] })
  ok(L2.tracks.head.length === 3 && L2.tracks.head[0].p?.[1] === 0.6 && L2.tracks.head[2].p?.[1] === 0.6, 'edit the end key -> start + end both')
  ok(isLoopEnd(L0, 1) && !isLoopEnd(L0, 0.5) && !isLoopEnd({ loop: false }, 1), 'isLoopEnd')
  // seam keys do not move, and nothing lands on the seam
  ok(moveKey(L0, 'head', 2, 0.7) === L0 && moveKey(L0, 'head', 0, 0.3) === L0 && moveKey(L0, 'head', 1, 1) === L0, 'seam keys stay put')
  ok(moveKey(L0, 'head', 1, 0.3).tracks.head[1].t === 0.3, 'interior keys still move')
  // a track with no t=0 key gets one (its first key's pose), mirrored to the end
  const L3 = cleanClip({ dur: 1, loop: true, tracks: { head: [{ t: 0.3, p: [0, 0.2, 0] }, { t: 0.7, p: [0, 0.5, 0] }] } })
  ok(L3.tracks.head.length === 4 && L3.tracks.head[0].t === 0 && L3.tracks.head[3].t === 1 && L3.tracks.head[3].p?.[1] === 0.2, 'missing start key: first key copied to 0 and 1')
  // deleting the end key is a no-op (it comes straight back from the start)
  ok(deleteKey(L0, 'head', 2).tracks.head.length === 3, 'end key re-mirrors after delete')
  // one-shots are unchanged
  const N0 = cleanClip({ dur: 1, loop: false, tracks: { head: [{ t: 0, p: [0, 0.1, 0] }, { t: 1, p: [0, 0.9, 0] }] } })
  ok(N0.tracks.head[1].p?.[1] === 0.9 && setKey(N0, 'head', { t: 0, p: [0, 0.3, 0] }).tracks.head[1].p?.[1] === 0.9, 'one-shot: end key independent')
  // turning loop on seals; the shipped keeper/run has no pop at the seam, in BOTH the editor reader and the game player
  ok(sealLoop({ ...N0, loop: true }).tracks.head[1].p?.[1] === 0.1, 'sealLoop on a newly looped clip')
  const raw = JSON.parse(readFileSync(join(__dirname, 'anim-clips.json'), 'utf-8')) as Record<string, { loop: boolean; tracks: Record<string, { t: number }[]> }>
  for (const [key, rc] of Object.entries(raw)) {
    if (!rc.loop) continue
    const ed = cleanClip(rc)
    for (const [tn, ks] of Object.entries(ed.tracks)) {
      const a = sampleTrack(ks, 0), b = sampleTrack(ks, 1 - 1e-6); let same = near(a.s, b.s, 1e-4)
      for (let j = 0; j < 3; j++) if (!near(a.p[j], b.p[j], 1e-4) || !near(a.r[j], b.r[j], 1e-4)) same = false
      ok(same, `${key} ${tn}: no pop at the seam (editor)`)
      // interior keys = the saved ones, exactly
      const inner = (rc.tracks[tn] ?? []).filter(k => k.t > 1e-4 && k.t < 1 - 1e-4)
      ok(JSON.stringify(ks.filter(k => k.t > 1e-4 && k.t < 1 - 1e-4)) === JSON.stringify(inner.map(k => cleanKey(k))), `${key} ${tn}: interior keys as saved`)
    }
    if (key.startsWith('keeper/')) {
      const id = key.slice(7) as typeof CLIP_IDS[number], kc = KEEPER_CLIPS[id]
      const a = sampleClip(kc, 0), b = sampleClip(kc, kc.dur * (1 - 1e-6)); let same = true
      for (const l of Object.keys(a) as (keyof typeof a)[]) { if (!near(a[l].s, b[l].s, 1e-4)) same = false; for (let j = 0; j < 3; j++) if (!near(a[l].p[j], b[l].p[j], 1e-4) || !near(a[l].r[j], b[l].r[j], 1e-4)) same = false }
      ok(same, `${key}: no pop at the seam (game player)`)
    }
  }
  ok(!!raw['keeper/run'] && near(sampleClip(KEEPER_CLIPS.run, 1 - 1e-6).root.s, 0.98, 1e-4), 'keeper/run: root scale at the end = his t=0 0.98')
}

// clock
ok(near(clipU({ dur: 2, loop: true }, 3), 0.5), 'loop wraps'); ok(clipU({ dur: 2, loop: false }, 3) === 1, 'one-shot holds')

// readers: with the shipped json, keeperClip = the placeholder unless saved; and keeper-clips applies the saved json itself
const saved = cleanClips(JSON.parse(readFileSync(join(__dirname, 'anim-clips.json'), 'utf-8')))
for (const id of CLIP_IDS) ok(saved[`keeper/${id}`] ? keeperClip(id).dur === saved[`keeper/${id}`].dur : keeperClip(id) === KEEPER_CLIPS[id], `keeperClip(${id})`)
ok(savedClip('spirit:none', 'idle') === null, 'unsaved -> null')
const src = readFileSync(join(__dirname, 'keeper-clips.ts'), 'utf-8')
ok(/import SAVED_CLIPS from '\.\/anim-clips\.json'/.test(src) && /KEEPER_CLIPS\[id\] = \{ dur: c\.dur/.test(src), 'keeper-clips plays the saved clip first')

console.log(`anim-clips: ${pass} pass, ${fail} fail`)
if (fail) process.exit(1)
