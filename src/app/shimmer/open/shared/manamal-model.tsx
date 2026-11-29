'use client'

// BETA M274 s1: A MANA'MAL AS A RIGGED MODEL (the first: DRIFTHORN, the young fawn, Forestry @15). Until now every Mana'mal drew as a
// code-built glow (companion-follower.tsx). The model is built the way the spirits were (docs/looks/m274-drifthorn-2026-11-29: a code
// sculpt off the LOCKED concept, the Vulnyx quadruped rig, clips idle / walk / run / sit / lie) and drawn here in the spirits' live
// recipe (art-medium law: a living thing = live glow material): toon on the glb's sRGB vertex colours with a warm emissive floor, the
// eyes + the antler-tip beads UNLIT (the canon "antler tips glow faintly").
// OWNER PREVIEW: the keeper's companion draws the model only for the owner (/api/owner); everyone else keeps the glow. Going public is
// one line (MANAMAL_PUBLIC). The next species = one MANAMAL_MODELS row + its glb.
import { Suspense, useEffect, useMemo, useRef, type ReactNode } from 'react'
import { useFrame } from '@react-three/fiber'
import { useGLTF } from '@react-three/drei'
import { clone } from 'three/examples/jsm/utils/SkeletonUtils.js'
import * as THREE from 'three'
import { BlobAnchor } from './blob-shadows-view'   // BETA M286 s1
import { useOwnerFlag } from '../ather/use-owner-flag'
import { manamalClip, type ManamalClip, type ManamalModelSpec, type ManamalModelId } from './manamal-models'
export { MANAMAL_MODELS, MANAMAL_PUBLIC, manamalModel } from './manamal-models'
import { MANAMAL_PUBLIC, manamalModel } from './manamal-models'
import { glbRig } from './anim-clips'
import { makeClipOffsets } from './anim-offsets'   // M296 s2: the animation editor's saved clips layer on the glb's

/** read-only probe for the checks: the Mana'mal models mounted now, by id, and the clip each plays */
type MmProbe = { mounted: Record<string, number>; clips: Record<string, string>; /** M277 s2: the height (m) each tag draws at */ h?: Record<string, number> }
const probe = (): MmProbe => { const w = window as unknown as { __manamalModel?: MmProbe }; return (w.__manamalModel ??= { mounted: {}, clips: {} }) }

const lin = (geo: THREE.BufferGeometry) => {
  const g = geo.clone(), a = g.getAttribute('color'); if (!a) return g
  const out = new Float32Array(a.count * 3), c = new THREE.Color()
  for (let i = 0; i < a.count; i++) { c.setRGB(a.getX(i), a.getY(i), a.getZ(i), THREE.SRGBColorSpace); out[i * 3] = c.r; out[i * 3 + 1] = c.g; out[i * 3 + 2] = c.b }
  g.setAttribute('color', new THREE.BufferAttribute(out, 3)); return g
}

/** the model body. `clip` given = play it in place (the gallery); else the parent group's userData (speed, nap: the Follower's)
 *  picks idle / walk / run / lie. */
export function ManamalModel({ spec, clip, tag, flip }: { spec: ManamalModelSpec; clip?: ManamalClip; tag: string; /** the companion's nose is -z (the glb's is +z) */ flip?: boolean }) {
  const gltf = useGLTF(spec.url)
  const g = useRef<THREE.Group>(null)
  const { obj, mixer, actions, off, actList } = useMemo(() => {
    const obj = clone(gltf.scene)
    const skin = new THREE.MeshToonMaterial({ vertexColors: true, emissive: new THREE.Color(spec.emissive), emissiveIntensity: spec.emissiveI })
    const eye = new THREE.MeshBasicMaterial({ vertexColors: true, toneMapped: false })
    obj.traverse(o => {
      const m = o as THREE.Mesh; if (!m.isMesh) return
      m.geometry = m.name.startsWith('eyes') ? m.geometry : lin(m.geometry)
      m.material = m.name.startsWith('eyes') ? eye : skin; m.frustumCulled = false; m.castShadow = false
    })
    const mixer = new THREE.AnimationMixer(obj), actions: Record<string, THREE.AnimationAction> = {}
    for (const a of gltf.animations) actions[a.name] = mixer.clipAction(a)
    // M296 s2: offsets saved for this glb's clips, bound to this copy's bones once (null = none saved: nothing per frame)
    const off = makeClipOffsets(glbRig('manamal', spec.url), Object.keys(actions), n => obj.getObjectByName(n)), actList = Object.entries(actions)
    return { obj, mixer, actions, off, actList }
  }, [gltf, spec])
  const cur = useRef<string>('')
  useEffect(() => { const p = probe(); p.mounted[tag] = (p.mounted[tag] ?? 0) + 1; (p.h ??= {})[tag] = spec.h; return () => { p.mounted[tag] = Math.max(0, (p.mounted[tag] ?? 1) - 1); delete p.clips[tag]; mixer.stopAllAction() } }, [tag, mixer, spec.h])
  useEffect(() => { off?.revive(); return () => off?.dispose() }, [off])
  useFrame((_, dt) => {
    const u = g.current?.parent?.userData ?? {}
    // M273 s3: the parent may ask for a named clip outside MANAMAL_CLIPS (userData.clip, e.g. Sporeling's 'dance' at the alchemy
    // table); a glb without it keeps its usual pick. userData.playing says back what plays (the idler drops its code dance for it)
    const asked = typeof u.clip === 'string' && actions[u.clip] ? u.clip : null
    const want = clip ?? asked ?? manamalClip(Number(u.speed) || 0, Number(u.nap) || 0)
    const name = actions[want] ? want : 'idle'
    if (g.current?.parent) g.current.parent.userData.playing = name
    if (cur.current !== name) {
      const next = actions[name], prev = actions[cur.current]
      if (next) { next.reset().setEffectiveWeight(1).play(); if (prev) next.crossFadeFrom(prev, 0.25, false) }
      cur.current = name; probe().clips[tag] = name
    }
    const a = actions[name]
    if (a) a.timeScale = clip || name === asked ? 1 : name === 'walk' ? Math.max(0.6, (Number(u.speed) || 0) / spec.walkV) : name === 'run' ? Math.max(0.6, (Number(u.speed) || 0) / spec.runV) : 1
    off?.before(); mixer.update(Math.min(0.05, dt)); off?.after(actList)
  })
  return <group ref={g} scale={spec.h} rotation-y={flip ? Math.PI : 0}><BlobAnchor r={0.45} kind="manamal" /><primitive object={obj} /></group>   // M286 s1: the blob anchor (x spec.h)
}

/** the companion's body: the model where one exists (owner preview until MANAMAL_PUBLIC), else the glow it had */
export function ManamalOrGlow({ id, glow }: { id: ManamalModelId; glow: ReactNode }) {   // M273 s4: + a dev Legendary (the Stillwyrm swimmer)
  const owner = useOwnerFlag(), spec = manamalModel(id)
  if (!spec || !(MANAMAL_PUBLIC || owner)) return <>{glow}</>
  return <Suspense fallback={glow}><ManamalModel spec={spec} tag={id} flip /></Suspense>
}
