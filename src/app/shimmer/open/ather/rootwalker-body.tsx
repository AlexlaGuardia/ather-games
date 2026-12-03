'use client'
// ── BETA M131 s2: a ROOTWALKER drawn as its MODEL (body C, Alex 12-03) ──────────────────────────────────────────────────────────────
// The skinned root ball (rootwalker-model.ts) in place of s1's graybox. Until the glb is in (and if it fails to load) the graybox
// stands in (rootwalker-view.tsx, kept as the fallback). The sim says what it does; poseRoot turns that into its bones: the shamble
// (its roots ripple round as it walks), the SLAM (both heavy roots up over it, then down into the ground), the SNATCH (one root arm
// reaches out, then reels in) and, when it is beaten, it SETTLES: a copy left where it fell splays, sinks and is plain ground.
import { useEffect, useMemo, useRef, useSyncExternalStore } from 'react'
import { useFrame } from '@react-three/fiber'
import * as THREE from 'three'
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js'
import type { Combat } from './combat'
import { ROOT } from './rootwalkers'
import { ROOT_RIG } from './rootwalker-rig'
import { prepareRootGeo, makeRootRig, poseRoot, ROOT_POSE_SEEN, type RootRig } from './rootwalker-model'
import { RootwalkerBody as RootwalkerGraybox } from './rootwalker-view'

const TELL = '#c9a25a', SETTLE_S = 1.6, SETTLE_CAP = 8
type Load = { state: 'idle' | 'loading' | 'ok' | 'fail'; geo: THREE.BufferGeometry | null; err?: string }
let load: Load = { state: 'idle', geo: null }
const subs = new Set<() => void>()
function start() {
  if (load.state !== 'idle') return
  load = { state: 'loading', geo: null }
  new GLTFLoader().load(ROOT_RIG.glb, g => {
    try { load = { state: 'ok', geo: prepareRootGeo(g.scene) } } catch (e) { load = { state: 'fail', geo: null, err: String(e) } }
    subs.forEach(f => f())
  }, undefined, e => { load = { state: 'fail', geo: null, err: String(e) }; subs.forEach(f => f()) })
}
const useRootGeo = () => useSyncExternalStore(f => { subs.add(f); start(); return () => { subs.delete(f) } }, () => load, () => load)
let mat: THREE.MeshStandardMaterial | null = null
const M = () => mat ??= new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.95, metalness: 0 })

/** the beaten ones settling where they fell (the body unmounts the frame the sim drops it) */
const settles: { x: number; y: number; z: number; yaw: number; at: number }[] = []
const SEEN = { live: 0, made: 0, settles: 0, calls: 0, tris: 0, /** ms of pose work (all bodies) per frame, smoothed */ poseMs: 0, gone: null as null | Record<string, unknown> }
let poseAcc = 0
/** ?rootmodel=0: the s1 graybox, for a same-session A/B against the model (a check's frame-time leg) */
const modelOff = () => typeof window !== 'undefined' && /[?&]rootmodel=0\b/.test(window.location.search)
if (typeof window !== 'undefined') (window as unknown as { __rootModel?: () => unknown }).__rootModel = () => ({ off: modelOff(), load: load.state, err: load.err ?? null, ...SEEN, tris: ROOT_RIG.tris, frameTris: SEEN.tris, seen: { ...ROOT_POSE_SEEN } })

export function RootwalkerBody({ c, id }: { c: React.MutableRefObject<Combat>; id: number }) {
  const L = useRootGeo()
  if (L.state !== 'ok' || !L.geo || modelOff()) return <RootwalkerGraybox c={c} id={id} />
  return <RootwalkerModel c={c} id={id} geo={L.geo} />
}

function RootwalkerModel({ c, id, geo }: { c: React.MutableRefObject<Combat>; id: number; geo: THREE.BufferGeometry }) {
  const g = useRef<THREE.Group>(null), strip = useRef<THREE.Mesh>(null)
  const rig = useMemo<RootRig>(() => { SEEN.made++; return makeRootRig(geo, M()) }, [geo])
  const stripGeo = useMemo(() => { const s = new THREE.PlaneGeometry(ROOT.slam.halfW * 2, ROOT.slam.reach); s.rotateX(-Math.PI / 2); s.translate(0, 0.05, ROOT.slam.reach / 2); return s }, [])
  const stripMat = useMemo(() => new THREE.MeshBasicMaterial({ color: TELL, transparent: true, opacity: 0, depthWrite: false }), [])
  const last = useRef({ x: NaN, z: NaN, y: 0, yaw: 0, speed: 0, state: '', since: 0, settled: 0 })
  useEffect(() => {
    SEEN.live++
    return () => {
      SEEN.live--; stripGeo.dispose(); stripMat.dispose(); rig.mesh.skeleton.dispose()
      const C = c.current, l = last.current   // gone from the sim with one more settled than it last saw: it was beaten here
      SEEN.gone = { id, inSim: C.hollows.some(h => h.id === id), settled: C.roots?.settled ?? null, saw: l.settled, x: l.x }
      if (!C.hollows.some(h => h.id === id) && (C.roots?.settled ?? 0) > l.settled && Number.isFinite(l.x)) {
        settles.push({ x: l.x, y: l.y, z: l.z, yaw: l.yaw, at: performance.now() / 1000 }); if (settles.length > SETTLE_CAP) settles.shift(); SEEN.settles++
      }
    }
  }, [c, id, rig, stripGeo, stripMat])
  useFrame(({ clock }, dt) => {
    const h = c.current.hollows.find(k => k.id === id), G = g.current; if (!h || !G) return
    const l = last.current, now = clock.elapsedTime
    if (Number.isFinite(l.x) && dt > 0) l.speed += (Math.min(4, Math.hypot(h.x - l.x, h.z - l.z) / dt) - l.speed) * Math.min(1, dt * 6)
    if (h.state !== l.state) { l.state = h.state; l.since = now }
    l.x = h.x; l.y = h.y; l.z = h.z; l.yaw = h.yaw; l.settled = c.current.roots?.settled ?? 0
    G.position.set(h.x, h.y, h.z); G.rotation.y = h.yaw
    const a0 = h.root?.act, act = a0 === 'slam' || a0 === 'snatch' ? a0 : undefined, wind = act === 'snatch' ? ROOT.snatch.windup : ROOT.slam.windup
    const p0 = performance.now()
    poseRoot(rig, {
      t: now + id * 0.7, speed: h.state === 'windup' || h.state === 'recover' ? 0 : l.speed, act: h.state === 'windup' || h.state === 'recover' ? act : undefined,
      windup: h.state === 'windup' ? 1 - Math.max(0, h.t) / wind : undefined, strike: h.state === 'recover' ? now - l.since : undefined,
    })
    poseAcc += performance.now() - p0
    const S = strip.current, slamUp = act === 'slam' && h.state === 'windup' ? 1 - Math.max(0, h.t) / ROOT.slam.windup : 0
    if (S) { S.visible = act === 'slam' && (h.state === 'windup' || h.state === 'recover'); S.rotation.y = Math.atan2(h.root?.ax ?? 0, h.root?.az ?? 1) - h.yaw; stripMat.opacity = h.state === 'recover' ? 0.15 : 0.15 + 0.45 * slamUp }
  })
  return (
    <group ref={g}>
      <mesh ref={strip} geometry={stripGeo} material={stripMat} visible={false} />
      <primitive object={rig.mesh} />
    </group>
  )
}

/** mounted once beside the bodies: the beaten ones settling into the ground (a pool of SETTLE_CAP rigs, drawn only while one plays) */
export function RootSettles() {
  const L = useRootGeo(), pool = useRef<RootRig[]>([]), grp = useRef<THREE.Group>(null)
  useEffect(() => () => { for (const r of pool.current) r.mesh.skeleton.dispose(); pool.current = [] }, [L.geo])
  useFrame(({ gl }) => {
    SEEN.calls = gl.info.render.calls; SEEN.tris = gl.info.render.triangles; SEEN.poseMs += (poseAcc - SEEN.poseMs) * 0.1; poseAcc = 0   // the last frame's (a check reads them beside the graybox's)
    const G = grp.current; if (!G || L.state !== 'ok' || !L.geo) return
    const now = performance.now() / 1000
    while (settles.length && now - settles[0].at > SETTLE_S) settles.shift()
    for (let i = 0; i < Math.max(settles.length, pool.current.length); i++) {
      const s = settles[i]
      if (s && !pool.current[i]) { const r = makeRootRig(L.geo, M()); pool.current[i] = r; G.add(r.mesh) }
      const r = pool.current[i]; if (!r) continue
      r.mesh.visible = !!s; if (!s) continue
      r.mesh.position.set(s.x, s.y, s.z); r.mesh.rotation.y = s.yaw
      poseRoot(r, { t: 0, speed: 0, settle: (now - s.at) / SETTLE_S })
    }
  })
  return <group ref={grp} />
}
