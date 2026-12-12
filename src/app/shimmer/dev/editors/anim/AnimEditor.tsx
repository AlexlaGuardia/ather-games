'use client'
// BETA M296 s1: THE ANIMATION EDITOR (/shimmer/dev?mode=anim, owner). Pick a rig (the Keeper, or any spirit / Mana'mal glb), pick a
// clip (the Keeper's M295 placeholders, or the glb's own clips), pose a track at the playhead with the sliders (a slider on a
// frame with no key ADDS one), move / delete keys on the timeline, play / loop / 0.25x / scrub; both panels (first person +
// third-person orbit, one Canvas) show the same frame. Save = the clip into src/app/shimmer/open/shared/anim-clips.json via the
// owner route /shimmer/save-anim; a saved Keeper clip is what the game plays from the next deploy (keeper-clips.ts reads it first).
// Spirit clips are OFFSET keys per bone layered on the glb clip (`base`); the game reader for those is savedClip() (later slice).
//
// BETA M296 s4: NEW CLIPS per rig (Alex's emotes). "New clip": a lowercase-dash name (unique on the rig, never a built-in's name),
// start from a copy of a clip on the rig or the rest pose, loop or one-shot, a duration; it is saved at once as a CUSTOM clip
// (anim-clips.ts header: `custom: true`, the game skips it). The clip list groups Built-in / Custom; only a custom clip can be
// renamed, duplicated or deleted. A spirit clip from the rest pose has no base: the glb clip stops and the keys pose bones from bind.
//
// The panels (twin-view.tsx) and the timeline (timeline.tsx) are SHARED: M292 Move Workbench mounts the same two.
import { Suspense, useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { useFrame } from '@react-three/fiber'
import { useGLTF } from '@react-three/drei'
import { clone } from 'three/examples/jsm/utils/SkeletonUtils.js'
import * as THREE from 'three'
import { TwinView, onLayer, ONLY_ORBIT, ONLY_FP, type FpEye, type Orbit } from './twin-view'
import { OpenHands, type OpenHandsApi } from '../../../open/shared/open-hands'
import { EYE_STAND } from '../../../open/shared/locomotion'
import { Timeline, type AnimClock, type KeySel } from './timeline'
import { clipKey, clipU, cleanClip, MAX_P, MAX_R, fromKeeperClip, keyAt, sampleTrack, setKey, deleteKey, sealLoop, isLoopEnd, customNameError, customNames, newCustomClip, type AnimClip } from '../../../open/shared/anim-clips'
import { CLIP_IDS, CLIP_LIMBS, KEEPER_CLIPS, restPose, type LimbKey } from '../../../open/shared/keeper-clips'
import { buildKeeper } from '../../../open/shared/keeper-figure'
import { mergeKeeper, disposeMergedKeeper } from '../../../open/shared/keeper-merge'
import { applyClipPose, HAND_PROBE } from '../../../open/shared/keeper-figure-view'
import { DEFAULT_LOOK } from '../../../open/shared/keeper-look'
import { proportionsFor } from '../../../open/shared/keeper-proportions'
import { rotWord } from '../../../open/shared/fp-hands-pose'   // M565 s1: a hand's turn sliders are labelled by what they do

type V3 = [number, number, number]
type RigRow = { rig: string; url: string }
type GlbInfo = { clips: { name: string; dur: number }[]; bones: string[] }
const chip: React.CSSProperties = { background: '#211f2b', border: '1px solid #38344a', color: '#ddd6ea', padding: '4px 9px', borderRadius: 4, fontSize: 11, cursor: 'pointer' }
const sel: React.CSSProperties = { width: '100%', background: '#211f2b', color: '#ddd6ea', border: '1px solid #38344a', fontSize: 11, padding: 3 }
const h: React.CSSProperties = { fontSize: 10, letterSpacing: '0.14em', textTransform: 'uppercase', color: '#c8b98a', margin: '10px 0 4px' }

/** what lives in the scene, read by the probe (the check reads limbs from the subject's own transforms) */
const SCENE: { root: THREE.Object3D | null; ready: boolean } = { root: null, ready: false }

// ── the clock: one driver advances it, everything samples it ─────────────────────────────────────────────────────────
function ClockDriver({ clock, clip }: { clock: React.MutableRefObject<AnimClock>; clip: React.RefObject<AnimClip> }) {
  useFrame((_, dt) => {
    const c = clock.current; if (!c.playing) return
    c.t += Math.min(dt, 0.1) * c.rate
    const cl = clip.current; if (!cl.loop && c.t >= cl.dur) { c.t = cl.dur; c.playing = false }
  })
  return null
}

// ── the Keeper ──────────────────────────────────────────────────────────────────────────────────────────────────────────
function KeeperRig({ clock, clip, fp }: { clock: React.RefObject<AnimClock>; clip: React.RefObject<AnimClip>; fp: React.MutableRefObject<FpEye> }) {
  const body = useMemo(() => mergeKeeper(buildKeeper(DEFAULT_LOOK, proportionsFor(DEFAULT_LOOK), { handRig: true })), [])   // M565 s1: skinned mitts (the hand keys curl them)
  // M296 s3: the FIRST-PERSON panel is the game's: the eye at EYE_STAND over the feet, level, along the keeper's facing (+Z here), and
  // the keeper's own doll hidden from it (the game draws the doll only in third person; first person shows the gloves, below).
  // (s1 put the eye on the ANIMATED head + 16 cm forward, pitched 0.35 rad down: it bobbed with every head key and looked at the chest.)
  useEffect(() => {
    onLayer(body.group, ONLY_ORBIT); fp.current.pos = [0, EYE_STAND, 0]; fp.current.pitch = 0
    SCENE.root = body.group; SCENE.ready = true; HAND_PROBE.set('anim', body.group)   // M565 s1: __keeperClips.hands('anim')
    return () => { SCENE.root = null; SCENE.ready = false; HAND_PROBE.delete('anim'); disposeMergedKeeper(body.group); body.group.clear() }
  }, [body, fp])
  const pose = useRef(restPose())
  useFrame(() => {
    const c = clip.current, u = clipU(c, clock.current.t)
    for (const l of CLIP_LIMBS) sampleTrack(c.tracks[l], u, pose.current[l])
    applyClipPose(body.group, pose.current)
  })
  return <primitive object={body.group} />
}

// ── a spirit / Mana'mal glb ─────────────────────────────────────────────────────────────────────────────────────────────
function GlbRig({ url, clock, clip, fp, onInfo }: { url: string; clock: React.RefObject<AnimClock>; clip: React.RefObject<AnimClip>; fp: React.MutableRefObject<FpEye>; onInfo: (i: GlbInfo) => void }) {
  const gltf = useGLTF(url)
  const { obj, mixer, actions, bones, scale } = useMemo(() => {
    const obj = clone(gltf.scene)
    const skin = new THREE.MeshToonMaterial({ vertexColors: true, emissive: new THREE.Color('#3a2a20'), emissiveIntensity: 0.4 })
    const bones: THREE.Bone[] = []
    obj.traverse(o => {
      const m = o as THREE.Mesh
      if (m.isMesh) { m.material = m.name.startsWith('eyes') ? new THREE.MeshBasicMaterial({ vertexColors: true }) : skin; m.frustumCulled = false }
      if ((o as THREE.Bone).isBone) { bones.push(o as THREE.Bone); o.userData.restQ = o.quaternion.clone(); o.userData.restP = o.position.clone() }
    })
    const box = new THREE.Box3().setFromObject(obj), size = box.getSize(new THREE.Vector3())
    const scale = size.y > 0 ? 1.1 / size.y : 1
    const mixer = new THREE.AnimationMixer(obj), actions: Record<string, THREE.AnimationAction> = {}
    for (const a of gltf.animations) actions[a.name] = mixer.clipAction(a)
    return { obj, mixer, actions, bones, scale }
  }, [gltf])
  useEffect(() => {
    onInfo({ clips: gltf.animations.map(a => ({ name: a.name, dur: a.duration })), bones: bones.map(b => b.name) })
    SCENE.root = obj; SCENE.ready = true
    const box = new THREE.Box3().setFromObject(obj)
    fp.current.pos = [0, box.max.y * scale * 0.85, box.max.z * scale + 0.05]; fp.current.pitch = 0.35
    return () => { SCENE.root = null; SCENE.ready = false; mixer.stopAllAction() }
  }, [gltf, obj, bones, mixer, scale, fp, onInfo])
  const tp = useRef({ p: [0, 0, 0] as V3, r: [0, 0, 0] as V3, s: 1 })
  const playing = useRef<string | undefined>(undefined)
  useFrame(() => {
    const c = clip.current, u = clipU(c, clock.current.t)
    for (const b of bones) { b.quaternion.copy(b.userData.restQ); b.position.copy(b.userData.restP) }
    // the glb clip at the playhead: setTime runs the mixer forward from 0 (an update(0) applies nothing: three skips a zero step)
    if (playing.current !== c.base) { mixer.stopAllAction(); actions[c.base ?? '']?.play(); playing.current = c.base }
    const base = actions[c.base ?? '']
    if (base) mixer.setTime(Math.min(u, 0.9999) * base.getClip().duration)
    for (const [name, keys] of Object.entries(c.tracks)) {
      const b = obj.getObjectByName(name); if (!b) continue
      const p = sampleTrack(keys, u, tp.current)
      b.rotation.set(b.rotation.x + p.r[0], b.rotation.y + p.r[1], b.rotation.z + p.r[2])
      b.position.set(b.position.x + p.p[0], b.position.y + p.p[1], b.position.z + p.p[2])
    }
  })
  return <group scale={scale}><primitive object={obj} /></group>
}

// ── M296 s3: THE GAME'S FIRST-PERSON GLOVES (open-hands.tsx), standing idle, drawn only in the first-person panel ────────────
function FpGloves({ onFp }: { onFp: React.MutableRefObject<((cam: THREE.PerspectiveCamera, dt: number) => void) | null> }) {
  const api = useRef<OpenHandsApi>(null), wrap = useRef<THREE.Group>(null)
  useEffect(() => {
    onFp.current = (_cam, dt) => {
      if (wrap.current) onLayer(wrap.current, ONLY_FP)
      api.current?.step({ now: performance.now(), speed: 0, airborne: false, hidden: false, castAt: -Infinity, working: false, holding: false }, dt)
    }
    return () => { onFp.current = null }
  }, [onFp])
  return <group ref={wrap}><OpenHands ref={api} /></group>
}

// ── the pose sliders ────────────────────────────────────────────────────────────────────────────────────────────────────
type Chan = { id: string; label: string; f: 'p' | 'r' | 's' | 'c'; j: number; min: number; max: number; step: number }
const P = (lim: number): Chan[] => [0, 1, 2].map(j => ({ id: `p${j}`, label: `move ${'xyz'[j]}`, f: 'p', j, min: -lim, max: lim, step: 0.005 }))
// M565 s1: the range ends on a whole step (3.14, not pi), so a slider pulled back to the middle lands on 0, not -0.0016
const R = (lim: number): Chan[] => [0, 1, 2].map(j => ({ id: `r${j}`, label: `turn ${'xyz'[j]}`, f: 'r', j, min: -Math.floor(lim * 100) / 100, max: Math.floor(lim * 100) / 100, step: 0.01 }))
function channels(rig: string, track: string): Chan[] {
  if (rig !== 'keeper') return [...R(Math.PI), ...P(1.5)]
  if (track === 'root') return [...P(1.5), ...R(Math.PI), { id: 's', label: 'squash', f: 's', j: 0, min: 0.5, max: 1.5, step: 0.005 }]
  if (HANDS.has(track)) return [...P(1.5), ...R(Math.PI), ...CURL]   // M565 s1: a mitt also turns about its centre and curls its fingers
  return P(1.5)   // the head + feet only move (keeper-clips: r is read on the root and the hands)
}
const HANDS = new Set(['hand-l', 'hand-r'])
/** M565 s1: the mitt's finger curls (hand-model curledPose: - open, 0 as modelled, + closed), the hands tuner's words */
const CURL: Chan[] = ['index', 'middle', 'ring + pinky', 'thumb'].map((label, j) => ({ id: `c${j}`, label, f: 'c', j, min: -1, max: 1, step: 0.01 }))
/** a hand key's turn slider, labelled by what it does to the mitt as the key stands (fp-hands-pose rotWord, as the hands tuner) */
const chanLabel = (ch: Chan, track: string, r: readonly number[]) => ch.f === 'r' && HANDS.has(track) ? rotWord(r[0], r[1], r[2], 'xyz'[ch.j] as 'x' | 'y' | 'z') : ch.label

export default function AnimEditor() {
  const [rigs, setRigs] = useState<RigRow[]>([])
  const [saved, setSaved] = useState<Record<string, AnimClip>>({})
  const [rig, setRig] = useState('keeper')
  const [clipName, setClipName] = useState<string>('idle')
  const [clip, setClipState] = useState<AnimClip>(() => fromKeeperClip(KEEPER_CLIPS.idle))
  const [dirty, setDirty] = useState(false)
  const [info, setInfo] = useState<GlbInfo | null>(null)
  const [track, setTrack] = useState('hand-r')
  const [ksel, setKsel] = useState<KeySel | null>(null)
  const [status, setStatus] = useState('')
  const [form, setForm] = useState<{ mode: 'new' | 'rename' | 'dup'; name: string; from: string; loop: boolean; dur: number } | null>(null)
  const [armDel, setArmDel] = useState(false)
  const [, bump] = useState(0)
  const clock = useRef<AnimClock>({ t: 0, playing: true, rate: 1 })
  const clipRef = useRef(clip); clipRef.current = clip
  const fp = useRef<FpEye>({ pos: [0, 1.5, 0.2], pitch: 0.35 })
  const orbit = useRef<Orbit>({ az: 0.6, el: 0.25, dist: 3.2, target: [0, 0.75, 0] })
  const onFp = useRef<((cam: THREE.PerspectiveCamera, dt: number) => void) | null>(null)
  const setClip = useCallback((c0: AnimClip) => { const c = sealLoop(c0); clipRef.current = c; setClipState(c); setDirty(true) }, [])   // M296 s3: a loop's end keys follow its start keys (incl. Loop toggled on)
  const tick = useCallback(() => bump(n => n + 1), [])
  const onInfo = useCallback((i: GlbInfo) => setInfo(i), [])

  useEffect(() => {
    fetch('/shimmer/save-anim', { cache: 'no-store' }).then(r => r.ok ? r.json() : Promise.reject(r.status))
      .then(j => { setRigs(j.rigs ?? []); setSaved(j.clips ?? {}); const s = j.clips?.[clipKey('keeper', 'idle')]; if (s) { clipRef.current = s; setClipState(s) } })
      .catch(e => setStatus(`could not read saved clips (${e})`))
  }, [])

  /** open a clip: the saved one, else the Keeper placeholder / an empty layer on the glb clip (`over` = a saved map newer than state) */
  const open = useCallback((r: string, name: string, inf: GlbInfo | null, over?: Record<string, AnimClip>) => {
    const s = (over ?? saved)[clipKey(r, name)]
    const c = s ?? (r === 'keeper' ? fromKeeperClip(KEEPER_CLIPS[name as keyof typeof KEEPER_CLIPS] ?? KEEPER_CLIPS.idle)
      : cleanClip({ dur: inf?.clips.find(x => x.name === name)?.dur ?? 1, loop: true, base: name, tracks: {} }))
    clipRef.current = c; setClipState(c); setDirty(false); setKsel(null); setClipName(name); setArmDel(false); clock.current.t = 0; clock.current.playing = true   // a clip opens playing
  }, [saved])
  // a glb arrives: open its first clip, pick its first bone
  useEffect(() => { if (rig !== 'keeper' && info) { open(rig, info.clips[0]?.name ?? 'idle', info); setTrack(info.bones[0] ?? '') } }, [info])   // eslint-disable-line react-hooks/exhaustive-deps

  const pickRig = (r: string) => {
    setRig(r); setInfo(null); setKsel(null)
    if (r === 'keeper') { open('keeper', 'idle', null); setTrack('hand-r'); orbit.current.target = [0, 0.75, 0]; orbit.current.dist = 3.2 }
    else { orbit.current.target = [0, 0.55, 0]; orbit.current.dist = 2.6 }
  }
  const tracks = rig === 'keeper' ? [...CLIP_LIMBS] : Array.from(new Set([...(info?.bones ?? []), ...Object.keys(clip.tracks)]))
  const rowTracks = rig === 'keeper' ? tracks : tracks.filter(t => clip.tracks[t] || t === track)
  const u = clipU(clip, clock.current.t)
  const ki = keyAt(clip, track, u)
  const cur = sampleTrack(clip.tracks[track], u)
  const keyHere = () => { const k = ki >= 0 ? clip.tracks[track][ki] : null; return { t: k ? k.t : Math.round(u * 120) / 120, p: [...cur.p] as V3, r: [...cur.r] as V3, s: cur.s, c: [...(cur.c ?? [0, 0, 0, 0])] as [number, number, number, number] } }
  const setChan = (ch: Chan, v: number) => {
    clock.current.playing = false
    const k = keyHere()
    if (ch.f === 's') k.s = v; else if (ch.f === 'c') k.c[ch.j] = v; else k[ch.f][ch.j] = v
    if (rig === 'keeper' && HANDS.has(track)) {   // M565 s1: a hand key keeps its turn + curls (only when set: an old key stays p-only)
      const kk: LimbKey = { t: k.t, p: k.p }; if (k.r.some(x => x)) kk.r = k.r; if (k.c.some(x => x)) kk.c = k.c
      setClip(setKey(clipRef.current, track, kk))
    } else if (rig === 'keeper' && track !== 'root') { const kk: { t: number; p: V3 } = { t: k.t, p: k.p }; setClip(setKey(clipRef.current, track, kk)) }
    else { const { c: _c, ...rest } = k; void _c; setClip(setKey(clipRef.current, track, rest)) }
    placeClock(k.t)
  }
  /** M296 s3: put the playhead on a key's time; a loop's end key (= the start key) keeps the playhead at the END, never wraps it to 0 */
  function placeClock(t: number) { const c = clipRef.current; clock.current.t = (isLoopEnd(c, t) ? 0.9999 : t) * c.dur }
  const save = async () => {
    setStatus('saving...')
    try {
      const r = await fetch('/shimmer/save-anim', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ key: clipKey(rig, clipName), clip: clipRef.current }) })
      const j = await r.json()
      if (!r.ok) throw new Error(j.error ?? r.status)
      setSaved(s => ({ ...s, [j.key]: j.clip })); setDirty(false); setStatus(`saved ${j.key} -> ${j.file}`)
    } catch (e) { setStatus(`save failed: ${e instanceof Error ? e.message : e}`) }
  }
  const url = rigs.find(x => x.rig === rig)?.url

  // ── M296 s4: custom clips ──
  const builtins: string[] = rig === 'keeper' ? CLIP_IDS.map(String) : info?.clips.map(c => c.name) ?? []
  const customs = customNames(rig, saved)
  const isCust = !!clip.custom
  /** a clip on this rig to copy (the saved one, else the Keeper placeholder / the glb clip with no offsets); '' = the rest pose */
  const source = (name: string): AnimClip | null => !name ? null : saved[clipKey(rig, name)]
    ?? (rig === 'keeper' ? fromKeeperClip(KEEPER_CLIPS[name as keyof typeof KEEPER_CLIPS] ?? KEEPER_CLIPS.idle)
      : cleanClip({ dur: info?.clips.find(x => x.name === name)?.dur ?? 1, loop: true, base: name, tracks: {} }))
  const post = async (body: Record<string, unknown>) => {
    const r = await fetch('/shimmer/save-anim', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) })
    const j = await r.json(); if (!r.ok) throw new Error(j.error ?? r.status); return j
  }
  const formErr = form ? customNameError(rig, form.name, builtins, saved, form.mode === 'rename' ? clipName : undefined) : null
  const submitForm = async () => {
    if (!form || formErr) return
    try {
      const key = clipKey(rig, form.name)
      if (form.mode === 'rename') {
        const j = await post({ key: clipKey(rig, clipName), renameTo: key })
        const next = { ...saved }; delete next[clipKey(rig, clipName)]; next[j.key] = j.clip
        setSaved(next); setClipName(form.name); setStatus(`renamed to ${j.key}`)
      } else {
        const c = form.mode === 'new' ? newCustomClip(source(form.from), { loop: form.loop, dur: form.dur }) : cleanClip({ ...clipRef.current, custom: true })
        const j = await post({ key, clip: c })
        const next = { ...saved, [j.key]: j.clip }; setSaved(next); open(rig, form.name, info, next); setStatus(`saved ${j.key}`)
      }
      setForm(null)
    } catch (e) { setStatus(`failed: ${e instanceof Error ? e.message : e}`) }
  }
  const delCustom = async () => {
    if (!isCust) return
    if (!armDel) { setArmDel(true); return }
    try {
      const j = await post({ key: clipKey(rig, clipName), remove: true })
      const next = { ...saved }; delete next[j.from ?? clipKey(rig, clipName)]; setSaved(next); open(rig, builtins[0] ?? 'idle', info, next); setStatus(`deleted ${clipKey(rig, clipName)}`)
    } catch (e) { setStatus(`delete failed: ${e instanceof Error ? e.message : e}`) }
  }

  // the probe the check reads
  useEffect(() => {
    (window as unknown as { __anim?: unknown }).__anim = {
      state: () => ({ custom: !!clipRef.current.custom, customs, rig, clip: clipName, key: clipKey(rig, clipName), u: clipU(clipRef.current, clock.current.t), playing: clock.current.playing, rate: clock.current.rate, loop: clipRef.current.loop, dirty, ready: SCENE.ready, data: clipRef.current, rigs: rigs.length, track }),
      limb: (name: string) => { const o = name === 'root' ? SCENE.root : SCENE.root?.getObjectByName(name); if (!o) return null; const v = o.getWorldPosition(new THREE.Vector3()); return [v.x, v.y, v.z] },
      quat: (name: string) => { const o = SCENE.root?.getObjectByName(name); return o ? [...o.quaternion.toArray(), ...o.position.toArray()] : null },
      seek: (uu: number) => { clock.current.playing = false; clock.current.t = uu * clipRef.current.dur; tick() },
      /** M296 s3: a named part's local scale (root = the figure) and the first-person eye */
      scl: (name: string) => { const o = name === 'root' ? SCENE.root : SCENE.root?.getObjectByName(name); return o ? o.scale.toArray() : null },
      fp: () => ({ ...fp.current }),
    }
  })

  return (
    <div data-anim-editor style={{ display: 'flex', flexWrap: 'wrap', gap: 10, color: '#ddd6ea', minHeight: 'calc(100dvh - 150px)' }}>
      <aside style={{ flex: '1 1 240px', maxWidth: 300, minWidth: 220, fontSize: 11 }}>
        <div style={h}>Rig</div>
        <select data-pick="rig" value={rig} style={sel} onChange={e => pickRig(e.target.value)}>
          <option value="keeper">The Keeper</option>
          {rigs.map(r => <option key={r.rig} value={r.rig}>{r.rig.replace(/-rigged$/, '')}</option>)}
        </select>
        <div style={h}>Clip</div>
        <select data-pick="clip" value={clipName} style={sel} onChange={e => { setForm(null); open(rig, e.target.value, info) }}>
          <optgroup label="Built-in">{builtins.map(n => <option key={n} value={n}>{n}{saved[clipKey(rig, n)] ? ' (saved)' : ''}</option>)}</optgroup>
          {customs.length > 0 && <optgroup label="Custom" data-group="custom">{customs.map(n => <option key={n} value={n}>{n}</option>)}</optgroup>}
        </select>
        <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', marginTop: 6 }}>
          <button data-act="new-clip" style={chip} onClick={() => setForm({ mode: 'new', name: '', from: '', loop: true, dur: 1 })}>New clip</button>
          {isCust && <>
            <button data-act="rename-clip" style={chip} onClick={() => setForm({ mode: 'rename', name: clipName, from: '', loop: clip.loop, dur: clip.dur })}>Rename</button>
            <button data-act="dup-clip" style={chip} onClick={() => setForm({ mode: 'dup', name: `${clipName}-copy`.slice(0, 32), from: '', loop: clip.loop, dur: clip.dur })}>Duplicate</button>
            <button data-act="del-clip" style={{ ...chip, borderColor: armDel ? '#d0604a' : '#38344a' }} onClick={delCustom}>{armDel ? 'Really delete?' : 'Delete'}</button>
          </>}
        </div>
        {form && <div data-clip-form={form.mode} style={{ marginTop: 6, padding: 6, border: '1px solid #38344a', borderRadius: 4, display: 'grid', gap: 4 }}>
          <label style={{ display: 'grid', gridTemplateColumns: '64px 1fr', gap: 6, alignItems: 'center' }}><span>Name</span>
            <input data-field="clip-name" value={form.name} autoFocus style={sel} onChange={e => setForm({ ...form, name: e.target.value })} onKeyDown={e => { if (e.key === 'Enter') submitForm() }} /></label>
          {form.mode === 'new' && <>
            <label style={{ display: 'grid', gridTemplateColumns: '64px 1fr', gap: 6, alignItems: 'center' }}><span>Start from</span>
              <select data-field="clip-from" value={form.from} style={sel} onChange={e => { const n = e.target.value, c = source(n); setForm({ ...form, from: n, loop: c ? c.loop : form.loop, dur: c ? c.dur : form.dur }) }}>
                <option value="">Rest pose</option>
                {[...builtins, ...customs].map(n => <option key={n} value={n}>{n}</option>)}
              </select></label>
            <label style={{ display: 'flex', gap: 6, alignItems: 'center' }}><input type="checkbox" data-field="clip-loop" checked={form.loop} onChange={e => setForm({ ...form, loop: e.target.checked })} />Loop</label>
            <label style={{ display: 'grid', gridTemplateColumns: '64px 1fr', gap: 6, alignItems: 'center' }}><span>Duration (s)</span>
              <input type="number" data-field="clip-dur" min={0.05} max={60} step={0.05} value={form.dur} style={sel} onChange={e => setForm({ ...form, dur: Number(e.target.value) || 1 })} /></label>
          </>}
          <p data-form-err style={{ margin: 0, color: formErr ? '#e08a6a' : '#7fae6a' }}>{formErr ?? 'OK'}</p>
          <div style={{ display: 'flex', gap: 6 }}>
            <button data-act="clip-form-ok" style={{ ...chip, opacity: formErr ? 0.4 : 1 }} disabled={!!formErr} onClick={submitForm}>{form.mode === 'new' ? 'Create' : form.mode === 'rename' ? 'Rename' : 'Duplicate'}</button>
            <button data-act="clip-form-cancel" style={chip} onClick={() => setForm(null)}>Cancel</button>
          </div>
        </div>}
        {isCust && <label style={{ display: 'grid', gridTemplateColumns: '64px 1fr', gap: 6, alignItems: 'center', marginTop: 6 }}><span>Duration (s)</span>
          <input type="number" data-field="cur-dur" min={0.05} max={60} step={0.05} value={clip.dur} style={sel} onChange={e => { const d = Number(e.target.value); if (d > 0) setClip({ ...clipRef.current, dur: Math.min(60, d) }) }} /></label>}
        <div style={h}>Pose: <span data-cur-track style={{ color: '#e8b04a', textTransform: 'none', letterSpacing: 0 }}>{track || '(pick a track)'}</span></div>
        {rig !== 'keeper' && <select data-pick="track" value={track} style={sel} onChange={e => { setTrack(e.target.value); setKsel(null) }}>{tracks.map(t => <option key={t} value={t}>{t}</option>)}</select>}
        <p style={{ margin: '4px 0', color: '#8b8598', lineHeight: 1.4 }}>{ki >= 0 ? 'Editing the key at the playhead.' : 'No key here: moving a slider adds one.'}</p>
        {track && channels(rig, track).map(ch => {
          const v = ch.f === 's' ? cur.s : ch.f === 'c' ? cur.c?.[ch.j] ?? 0 : cur[ch.f][ch.j]
          return <label key={ch.id} style={{ display: 'grid', gridTemplateColumns: '58px 1fr 60px', gap: 6, alignItems: 'center', marginTop: 3 }}>
            <span data-label={ch.id} style={{ color: '#b5afc2' }}>{chanLabel(ch, track, cur.r)}</span>
            <input type="range" data-chan={ch.id} min={ch.min} max={ch.max} step={ch.step} value={v} onChange={e => setChan(ch, Number(e.target.value))} />
            <input type="number" data-num={ch.id} step={ch.step} value={Number(v.toFixed(3))} style={{ width: 60, background: '#1b1826', color: '#d8d3e4', border: '1px solid #38344a', fontSize: 11 }}
              onChange={e => { const n = Number(e.target.value); if (e.target.value !== '' && Number.isFinite(n)) setChan(ch, ch.f === 's' ? Math.min(3, Math.max(0.2, n)) : ch.f === 'c' ? Math.min(1, Math.max(-1, n)) : ch.f === 'p' ? Math.min(MAX_P, Math.max(-MAX_P, n)) : Math.min(MAX_R, Math.max(-MAX_R, n))) }} />
          </label>
        })}
        <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', marginTop: 8 }}>
          <button data-act="add-key" style={chip} onClick={() => { clock.current.playing = false; const { c, ...k0 } = keyHere(), k: LimbKey = HANDS.has(track) && c.some(x => x) ? { ...k0, c } : k0; setClip(setKey(clipRef.current, track, k)); placeClock(k.t) }}>Add key</button>
          <button data-act="del-key" style={{ ...chip, opacity: ksel || ki >= 0 ? 1 : 0.4 }} onClick={() => { const s = ksel ?? (ki >= 0 ? { track, i: ki } : null); if (s) { setClip(deleteKey(clipRef.current, s.track, s.i)); setKsel(null) } }}>Delete key</button>
        </div>
        <div style={h}>Save</div>
        <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
          <button data-act="save" style={{ ...chip, borderColor: dirty ? '#e8b04a' : '#38344a' }} onClick={save}>Save clip</button>
          <button data-act="revert" style={chip} onClick={() => open(rig, clipName, info)}>Revert</button>
        </div>
        <p data-status style={{ margin: '6px 0', color: '#9a94a8', wordBreak: 'break-all' }}>{status || (dirty ? 'unsaved changes' : saved[clipKey(rig, clipName)] ? 'saved clip' : rig === 'keeper' ? 'placeholder clip (M295)' : 'the glb clip, no edits')}</p>
        <p style={{ color: '#6f6a7c', lineHeight: 1.4 }}>Saved Keeper clips play in the game from the next deploy. Delete key: select a diamond, then the button or Del.</p>
      </aside>
      <div style={{ flex: '999 1 360px', display: 'flex', flexDirection: 'column', gap: 8, minWidth: 0 }}>
        <div style={{ flex: '1 1 auto', height: 'min(62dvh, 640px)', minHeight: 340, borderRadius: 6, overflow: 'hidden', border: '1px solid #2c2a38' }}>
          <TwinView fp={fp} orbit={orbit} onFp={onFp}>
            <hemisphereLight args={['#cfe3ef', '#7d9455', 1]} />
            <directionalLight position={[3, 6, 4]} intensity={1.2} />
            <mesh rotation={[-Math.PI / 2, 0, 0]}><planeGeometry args={[40, 40]} /><meshStandardMaterial color="#86a35a" roughness={1} /></mesh>
            {[-1.5, 1.5].map(x => <mesh key={x} position={[x, 0.5, 4]}><boxGeometry args={[0.2, 1, 0.2]} /><meshStandardMaterial color="#8a6a3c" /></mesh>)}
            <ClockDriver clock={clock} clip={clipRef} />
            {rig === 'keeper' && <FpGloves onFp={onFp} />}
            {rig === 'keeper' ? <KeeperRig clock={clock} clip={clipRef} fp={fp} />
              : url ? <Suspense fallback={null}><GlbRig key={url} url={url} clock={clock} clip={clipRef} fp={fp} onInfo={onInfo} /></Suspense> : null}
          </TwinView>
        </div>
        <Timeline clip={clip} tracks={rowTracks} track={track} sel={ksel} clock={clock} onClip={setClip} onTrack={t => setTrack(t)} onSel={setKsel} onTick={tick} />
      </div>
    </div>
  )
}
