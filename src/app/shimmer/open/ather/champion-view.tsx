'use client'
// BETA M357 model s2 (sprites, 2026-12-01): THE MANTLE IN THE GAME. Behind ?champ2=1 only (a reworked champion = `root` set); flag off,
// combat-layer's old ChampionBody draws the old champion exactly as before. Alex 12-01 ~13:4x picked C, the mantle (champion-body.ts).
// What it draws, per champion: ROOTED = the mantle standing in its leak column (one skin, the column runs into the leak); TORN FREE =
// the body (pose `loose`) where the sim has it, and the torn column (`stump`) left standing at its node. The skin is DRIVEN
// (champion-body.ts champMaterial): the rouse tremor (champ2 tremorM), the TEAR heaving it up out of the column, a lunge / slam's
// lean back and throw, and the VOLLEY's gather-and-fling (canon: grey FLUNG off the arms and the crown of drips, never spat). The
// globs a volley throws (`spit.fling`) are drawn here in the same goop, not as lit spits.
// Surface = every Hollow's (hollow-goop.ts): near-black wet grey, the ground's colour in its highlights, no emissive.
import { useEffect, useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import * as THREE from 'three'
import type { Combat } from './combat'
import type { GoopWorld } from './combat-layer'
import { champDims, tellOf, FLING_EASE, type Champion } from './champion'
import { tremorM } from './champ2'
import { championGeometry, champMaterial, champDrive, CHAMP2_MODEL, poolGeometry, poolMaterial, TEAR_STRANDS, strandR, strandSpan, poolHeight } from './champion-body'
import { BORROW, borrowedGround, greyAt, greyStep, sharedGoop } from './hollow-goop'
import { borrowedSky } from '../../voxel3d/sky-env'
import { dayProgress, daylight } from '../../engine/day-cycle'

const SLOTS = [0, 1, 2, 3]   // c.champ + c.champs (M348 s6: up to 3 more)
const slotOf = (C: Combat, slot: number): Champion | undefined => (slot ? C.champs?.[slot - 1] : C.champ)
const GRASS = '#7fae5a'
const noBorrow = () => typeof window !== 'undefined' && !!(window as unknown as { __noBorrow?: boolean }).__noBorrow

/** every reworked champion on the page, and the grey their volleys fling */
type HeightAt = (x: number, z: number) => number
export function Champ2Bodies({ c, world, heightAt }: { c: React.MutableRefObject<Combat>; world: React.MutableRefObject<GoopWorld>; heightAt?: HeightAt }) {
  return <>{SLOTS.map(k => <Champ2Body key={k} c={c} slot={k} world={world} heightAt={heightAt} />)}<Flung c={c} world={world} /></>
}

function Champ2Body({ c, slot, world, heightAt }: { c: React.MutableRefObject<Combat>; slot: number; world: React.MutableRefObject<GoopWorld>; heightAt?: HeightAt }) {
  const g = useRef<THREE.Group>(null), body = useRef<THREE.Mesh>(null), stump = useRef<THREE.Group>(null), leak = useRef<THREE.Group>(null)
  const pool = useRef<THREE.Group>(null), poolMesh = useRef<THREE.Mesh>(null), strands = useRef<(THREE.Mesh | null)[]>([])
  const mat = useMemo(() => champMaterial(GRASS, !noBorrow()), [])
  const stumpMat = useMemo(() => champMaterial(GRASS, !noBorrow()), [])
  const pMat = useMemo(() => poolMaterial(GRASS, !noBorrow()), [])   // M357 ooze: the soup it rises out of
  const sMat = useMemo(() => champMaterial(GRASS, !noBorrow()), [])   // the tear's strands (undriven: the same goop)
  const strandGeo = useMemo(() => new THREE.CylinderGeometry(1, 0.7, 1, 6, 1, true).translate(0, 0.5, 0), [])
  const tmp = useMemo(() => ({ a: new THREE.Vector3(), b: new THREE.Vector3(), d: new THREE.Vector3(), up: new THREE.Vector3(0, 1, 0), q: new THREE.Quaternion() }), [])
  useEffect(() => () => { mat.dispose(); stumpMat.dispose(); pMat.dispose(); sMat.dispose(); strandGeo.dispose(); const pg = st.current.poolGeo; if (pg) pg.dispose() }, [mat, stumpMat, pMat, sMat, strandGeo])
  const st = useRef({ hex: GRASS, next: 0, built: false, pose: '' as '' | 'rooted' | 'loose', lean: 0, fling: 0, knock: 0, drive: champDrive(), sdrive: champDrive(), ny: NaN,
    poolNode: '', poolGeo: null as THREE.BufferGeometry | null, poolY: 0, tornAt: -1, pull: 0 })
  useFrame(({ clock }, dt) => {
    const h = slotOf(c.current, slot), s = st.current
    const on = !!h && h.root !== undefined
    if (g.current) g.current.visible = on
    if (stump.current) stump.current.visible = on && h!.root === 0
    if (leak.current) leak.current.visible = on
    if (pool.current) pool.current.visible = on
    if (!on) for (const m of strands.current) if (m) m.visible = false
    if (!on || !h || !g.current || !body.current) return
    if (h.root || Number.isNaN(s.ny)) s.ny = h.y   // the ground at its node (it stood there rooted)
    const t = clock.elapsedTime, D = champDims(c.current, h), S = D.height   // geometry is normalized (crown = 1): scale = its height
    // the goop borrows the ground under it, like every Hollow (the walker's wet env), and dims with the sky
    if (t >= s.next) { s.next = t + 0.5; const W = world.current, hex = borrowedGround(W.groundAt(h.nx, h.nz), greyStep(greyAt(h.nx, h.nz, W.nodes)))
      if (hex !== s.hex && !noBorrow()) { s.hex = hex; mat.envMap = stumpMat.envMap = pMat.envMap = sMat.envMap = sharedGoop(hex, true, 'skin').envMap } }
    mat.envMapIntensity = stumpMat.envMapIntensity = pMat.envMapIntensity = sMat.envMapIntensity = BORROW * borrowedSky(daylight(dayProgress()))
    // the pose: rooted in its column, or torn free (the body loose, the column left standing at the node)
    const pose = h.root ? 'rooted' : 'loose'
    if (pose !== s.pose) { if (s.pose === 'rooted' && pose === 'loose') s.tornAt = t; else if (pose === 'rooted') s.tornAt = -1
      s.pose = pose; body.current.geometry = championGeometry(CHAMP2_MODEL, pose) }
    // M357 ooze: THE POOL at its node, laid on the ground's own slope (built once per node), the rim creeping
    if (poolMesh.current && pool.current && (s.poolNode !== h.nodeId || !s.poolGeo)) {
      s.poolNode = h.nodeId; if (s.poolGeo) s.poolGeo.dispose()
      const base = heightAt ? heightAt(h.nx, h.nz) : s.ny, nx = h.nx, nz = h.nz
      s.poolGeo = heightAt ? poolGeometry((x, z) => (heightAt(nx + x * S, nz + z * S) - base) / S) : poolGeometry().clone()
      s.poolY = base; poolMesh.current.geometry = s.poolGeo
    }
    const e = 1 - Math.exp(-dt * 10), tl = tellOf(h), p = tl?.p ?? 0
    // lean: the tell draws it back, the act throws it forward (a 5 m body: half the old primitive's angles)
    const lean = h.tearing ? -0.08 * p : h.state === 'windup' ? (h.attack === 'slam' ? -0.18 * p : h.attack === 'lunge' ? -0.14 * p : -0.05 * p)
      : h.state === 'act' ? (h.attack === 'slam' ? 0.22 : h.attack === 'lunge' ? 0.3 : 0.06) : h.state === 'recover' ? 0.1 : 0
    s.lean += (lean - s.lean) * e
    // the volley: the grey GATHERS up the arms and into the crown through the tell, then is FLUNG (a pulse that falls away)
    const gather = h.state === 'windup' && h.attack === 'volley' ? p : 0
    if (h.state === 'act' && h.attack === 'volley') s.fling = 1
    s.fling = Math.max(0, s.fling - dt * 2.5)
    s.knock = Math.max(s.knock * Math.exp(-dt * 9), Math.min(1, h.hitFlash * 8))   // a hit shows in the body, never as a glow
    const shk = tremorM(h.rouseP ?? 0, !!h.tearing) / S   // champ2's rouse tremor, in the normalized frame
    Object.assign(s.drive, { t, shake: shk * 0.6, tear: h.tearing ? p : 0, gather, fling: s.fling })
    ;(mat.userData.setDrive as (d: typeof s.drive) => void)(s.drive)
    g.current.position.set(h.x + (shk ? Math.sin(t * 53) * shk * S * 0.4 : 0), h.y - h.sink * S * 1.05, h.z + (shk ? Math.cos(t * 47) * shk * S * 0.4 : 0))
    g.current.rotation.set(s.lean, h.yaw, Math.sin(t * 0.9) * 0.025, 'YXZ')
    g.current.scale.set(S * (1 + s.knock * 0.03), S * (1 - s.knock * 0.04), S * (1 + s.knock * 0.03))
    if (stump.current && h.root === 0) {   // the torn column stays where it stood, sagging, still fed
      stump.current.position.set(h.nx, s.ny - 0.05, h.nz); stump.current.scale.setScalar(S)
      Object.assign(s.sdrive, { t: t + 3, shake: 0, tear: 0, gather: 0, fling: 0 }); (stumpMat.userData.setDrive as (d: typeof s.sdrive) => void)(s.sdrive)
    }
    if (leak.current) leak.current.position.set(h.nx, s.ny + 0.03, h.nz)
    const since = s.tornAt < 0 ? -1 : t - s.tornAt
    s.pull += ((h.tearing ? p : 0) - s.pull) * e
    if (pool.current) { pool.current.position.set(h.nx, s.poolY - 0.01, h.nz); pool.current.scale.setScalar(S)
      ;(pMat.userData.setDrive as (d: { t: number; pull: number }) => void)({ t, pull: Math.max(s.pull, since >= 0 && since < 0.6 ? 1 - since / 0.6 : 0) }) }
    // the TEAR's strands: from the pool up into its lower body, thinning as it heaves; torn free they hold a beat, then snap back into the soup
    g.current.updateMatrixWorld()
    TEAR_STRANDS.forEach((sd, i) => {
      const m = strands.current[i]; if (!m) return
      const r = strandR(i, h.root ? (h.tearing ? p : 0) : 1, h.root ? -1 : since), span = h.root ? 1 : strandSpan(i, since)
      if (r <= 0 || span <= 0) { m.visible = false; return }
      const { a, b, d, up, q } = tmp
      a.set(h.nx + Math.cos(sd.a) * sd.r * S, s.poolY + poolHeight(sd.r, sd.a) * S * 0.8, h.nz + Math.sin(sd.a) * sd.r * S)
      b.set(sd.at[0], sd.at[1], sd.at[2]).applyMatrix4(g.current!.matrixWorld)
      d.subVectors(b, a); const len = d.length() * span; if (len < 0.01) { m.visible = false; return }
      q.setFromUnitVectors(up, d.normalize()); m.visible = true
      m.position.copy(a); m.quaternion.copy(q); m.scale.set(r * S, len, r * S)
    })
  })
  const stumpGeo = useMemo(() => championGeometry(CHAMP2_MODEL, 'stump'), [])
  return (
    <>
      <group ref={g} visible={false}><mesh ref={body} material={mat} frustumCulled={false} /></group>
      <group ref={stump} visible={false}><mesh geometry={stumpGeo} material={stumpMat} /></group>
      {/* the leak it is rooted in: the ground drained grey round the column (no glow, only absence) */}
      <group ref={leak} visible={false}>
        <mesh rotation-x={-Math.PI / 2}><circleGeometry args={[3.6, 32]} /><meshBasicMaterial color="#55585b" transparent opacity={0.45} depthWrite={false} /></mesh>
      </group>
      {/* M357 ooze: the pool it rises out of (no feet), and the strands the tear stretches and snaps */}
      <group ref={pool} visible={false}><mesh ref={poolMesh} material={pMat} frustumCulled={false} /></group>
      {TEAR_STRANDS.map((_, i) => <mesh key={i} ref={el => { strands.current[i] = el }} geometry={strandGeo} material={sMat} visible={false} frustumCulled={false} />)}
    </>
  )
}

/** the grey a volley flings (spit.fling, and M357 s3's lobbed globs spit.lob): heavy goop globs that stretch along their flight, in the Hollows' own surface */
function Flung({ c, world }: { c: React.MutableRefObject<Combat>; world: React.MutableRefObject<GoopWorld> }) {
  const m = useRef<THREE.InstancedMesh>(null)
  const mat = useMemo(() => sharedGoop(world.current.groundAt(0, 0) ?? GRASS, !noBorrow()), [world])
  const tmp = useMemo(() => ({ m4: new THREE.Matrix4(), p: new THREE.Vector3(), q: new THREE.Quaternion(), s: new THREE.Vector3(), up: new THREE.Vector3(0, 1, 0), v: new THREE.Vector3() }), [])
  useFrame(() => {
    const M = m.current; if (!M) return
    let n = 0
    for (const sp of c.current.spits) { if (!(sp.fling || sp.lob) || n >= 16) continue   // M357 s3's lobbed globs too (they leave the fling points: champ-moves.ts)
      const { m4, p, q, s, up, v } = tmp, sp2 = Math.hypot(sp.vx, sp.vy, sp.vz) || 1
      v.set(sp.vx / sp2, sp.vy / sp2, sp.vz / sp2); q.setFromUnitVectors(up, v)
      const f = sp.fling ?? [0, 0, 0], k = sp.fling ? Math.max(0, 1 - (3 - sp.life) / FLING_EASE) ** 2 : 0   // it leaves its fling point and eases onto its flight
      p.set(sp.x + f[0] * k, sp.y + f[1] * k, sp.z + f[2] * k); m4.compose(p, q, s.set(0.3, 0.3 + Math.min(0.5, sp2 * 0.03), 0.3)); M.setMatrixAt(n++, m4) }
    M.count = n; M.instanceMatrix.needsUpdate = true
  })
  return <instancedMesh ref={m} args={[undefined, mat, 16]} frustumCulled={false}><icosahedronGeometry args={[1, 1]} /></instancedMesh>
}
