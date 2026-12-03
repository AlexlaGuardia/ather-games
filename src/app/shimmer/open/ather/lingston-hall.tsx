'use client'
// ── LINGSTON'S TRADE HALL, drawn (BETA M228 s1; canon world/gates.md › LINGSTON IS THE GRAND EXCHANGE). The old market square
// at the STAND-IN spot (lingston.ts › LINGSTON_STANDIN, until Alex places Lingston): stone paving, an open market hall (columns
// + roof, no walls) with the counter and its three Moglin attendants, the stopped clocktower (a placeholder: its hands never
// move), and three of the settlement kit's trade houses (settlement-lots.ts blueprints) on the square's edges. Their walls +
// the counter + the tower stand in the walker's solids (setSettlementBoxes, the same register the settlements use).
import { useEffect, useMemo, useRef } from 'react'
import * as THREE from 'three'
import { useFrame, useThree } from '@react-three/fiber'
import { MoglinModel, furOf } from '../shared/moglin-model'
import { BlueprintStack } from './blueprint-stack'
import { placeBlueprint } from './plot-blueprint'
import { tradeBuilding, setSettlementBoxes } from './settlement-lots'
import type { Box } from '../terrain-world'
import { STONE, hallParts } from './lingston-parts'   // M293 s5
import { mergeStatic, staticMaterial } from '../shared/static-merge'
import { LINGSTON, SQUARE_HALF, HALL, COUNTER, ATTENDANT_X, ATTENDANT_Z, DAIS, CLOCKTOWER, EXCHANGE_NAME, toWorld, frontageLots, ATC, KEPT_GOLD, BENJI_X, WEND_X, WEND_Z, atcWorld, keptLanterns, clockHands } from './lingston'
import { GreenDressing } from './green-view'   // M383 s1: the ATC's Green = a keeper's centre Green, gold-kerbed
import { BenjiModel } from '../shared/benji-model'   // M385 s2: Benji built as a keeper (his LOCKED look), replaces the M383 folk stand-in
import { WendModel } from '../shared/wend-model'   // M385 s3: Wend beside Benji at the counter (design-briefs/wend.md)
import { IDLE_COUNTER } from '../shared/npc-idle'   // M229 s2

const WOOD = '#6b4a30'   // M293 s5: STONE / STONE_DK / ROOF moved to lingston-parts.ts with the merged hall
/** M385 s3: Wend's life at the counter: small side steps only, so his paws stay on it and he never crowds Benji */
const WEND_IDLE = { ...IDLE_COUNTER, r: 0.18 }
/** the attendants' ids (nameless; only their fur tone hashes off these) */
export const ATTENDANT_IDS = ['lingston-attendant-0', 'lingston-attendant-1', 'lingston-attendant-2'] as const

function signTexture(name: string) {
  const c = document.createElement('canvas'); c.width = 512; c.height = 128
  const g = c.getContext('2d')!
  g.fillStyle = '#3b2617'; g.fillRect(0, 0, 512, 128)
  g.strokeStyle = '#c99a4b'; g.lineWidth = 6; g.strokeRect(8, 8, 496, 112)
  g.fillStyle = '#f1d08a'; g.textAlign = 'center'; g.textBaseline = 'middle'
  let px = 54
  do { g.font = `700 ${px}px Georgia, 'Times New Roman', serif`; px -= 2 } while (g.measureText(name.toUpperCase()).width > 460 && px > 20)
  g.fillText(name.toUpperCase(), 256, 68)
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4
  return t
}

/** a box in the square's frame → a world AABB that holds it (for the walker) */
function boxOf(lx: number, lz: number, w: number, d: number, y0: number, y1: number): Box {
  const pts = [[-w / 2, -d / 2], [w / 2, -d / 2], [-w / 2, d / 2], [w / 2, d / 2]].map(([u, v]) => toWorld(lx + u, lz + v))
  return { x0: Math.min(...pts.map(p => p.x)), x1: Math.max(...pts.map(p => p.x)), z0: Math.min(...pts.map(p => p.z)), z1: Math.max(...pts.map(p => p.z)), y0, y1 }
}

/** M383 s1: the clock RUNS (Magii 583a95c): two hands pivoting from the face's centre, turned each frame off the open world's day */
function ClockHands() {
  const hr = useRef<THREE.Group>(null), mn = useRef<THREE.Group>(null)
  useFrame(() => { const h = clockHands(Date.now()); if (hr.current) hr.current.rotation.z = -h.hour; if (mn.current) mn.current.rotation.z = -h.minute })
  return (
    <group userData={{ lingstonClock: true }}>
      <group ref={hr} position-z={0.02}><mesh position-y={0.32}><planeGeometry args={[0.12, 0.64]} /><meshBasicMaterial color="#2a2320" /></mesh></group>
      <group ref={mn} position-z={0.03}><mesh position-y={0.47}><planeGeometry args={[0.08, 0.94]} /><meshBasicMaterial color="#2a2320" /></mesh></group>
    </group>
  )
}

/** M383 s1: the ATC's 300 m edge, a lantern every KEPT_LANTERN_STEP m, lit at every hour (the purge-safe tell): 2 instanced draws */
function KeptLanterns({ ground }: { ground: (x: number, z: number) => number }) {
  const spots = useMemo(() => keptLanterns().map(p => { const w = atcWorld(p.x, p.z), y = ground(w.x, w.z); return { ...w, y: Number.isFinite(y) ? y : ground(ATC.x, ATC.z) } }), [ground])
  const meshes = useMemo(() => {
    const post = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.09, 0.13, 1.8, 6), new THREE.MeshLambertMaterial({ color: '#4a3424' }), spots.length)
    const glow = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(0.26, 0), new THREE.MeshBasicMaterial({ color: '#ffd879', toneMapped: false }), spots.length)
    const o = new THREE.Object3D()
    spots.forEach((p, k) => { o.position.set(p.x, p.y + 0.9, p.z); o.updateMatrix(); post.setMatrixAt(k, o.matrix); o.position.y = p.y + 1.95; o.updateMatrix(); glow.setMatrixAt(k, o.matrix) })
    post.instanceMatrix.needsUpdate = glow.instanceMatrix.needsUpdate = true
    post.frustumCulled = glow.frustumCulled = false
    return [post, glow]
  }, [spots])
  useEffect(() => () => meshes.forEach(m => { m.geometry.dispose(); (m.material as THREE.Material).dispose() }), [meshes])
  return <group userData={{ keptLanterns: spots.length }}>{meshes.map((m, k) => <primitive key={k} object={m} />)}</group>
}

/** M383 s1: Lingston's own fold landing, FRAMED (Magii 583a95c; wild fold-mouths stay bare spirals): the keeper Green's gate (two
 *  living trunks + its turning spiral, green-view.tsx) inside a gold ring, the same frame a keeper's gate wears (plot-scene FoldGate) */
function AtcGreen({ y }: { y: number }) {
  return (
    <group userData={{ atcGreen: true }}>
      <GreenDressing at={{ x: ATC.x, y, z: ATC.z, yaw: ATC.yaw }} kerb={KEPT_GOLD} />
      <group position={[ATC.x, y - 0.4, ATC.z]} rotation-y={ATC.yaw}>
        <mesh position-y={0.375}><cylinderGeometry args={[1.6, 1.8, 0.75, 12]} /><meshLambertMaterial color="#b9ab90" flatShading /></mesh>
        <mesh position-y={3.4}><torusGeometry args={[2.3, 0.22, 6, 24]} /><meshLambertMaterial color="#e7c766" emissive="#c79a2e" emissiveIntensity={0.6} flatShading /></mesh>
        <mesh position-y={3.4}><circleGeometry args={[2.1, 24]} /><meshBasicMaterial color="#f4e3b0" transparent opacity={0.35} side={THREE.DoubleSide} /></mesh>
      </group>
    </group>
  )
}

export function LingstonHall({ ground }: { ground: (x: number, z: number) => number }) {
  const y0 = ground(LINGSTON.x, LINGSTON.z)
  // the paving: 2.4 m flags, each laid at the land under it (the square is not levelled: it is old ground)
  const flags = useMemo(() => {
    const out: { x: number; y: number; z: number }[] = []
    for (let i = -SQUARE_HALF + 1.2; i < SQUARE_HALF; i += 2.4) for (let j = -SQUARE_HALF + 1.2; j < SQUARE_HALF; j += 2.4) {
      const w = toWorld(i, j); out.push({ x: i, z: j, y: ground(w.x, w.z) - y0 })
    }
    return out
  }, [ground, y0])
  const flagMesh = useMemo(() => {
    const m = new THREE.InstancedMesh(new THREE.BoxGeometry(2.3, 0.3, 2.3), new THREE.MeshLambertMaterial({ color: STONE }), flags.length)
    const o = new THREE.Object3D()
    flags.forEach((f, k) => { o.position.set(f.x, f.y + 0.02, f.z); o.rotation.set(0, (k % 3) * 0.02, 0); o.updateMatrix(); m.setMatrixAt(k, o.matrix) })
    m.instanceMatrix.needsUpdate = true; m.receiveShadow = true
    return m
  }, [flags])
  useEffect(() => () => { flagMesh.geometry.dispose(); (flagMesh.material as THREE.Material).dispose() }, [flagMesh])
  const hy = (lx: number, lz: number) => { const w = toWorld(lx, lz); return ground(w.x, w.z) - y0 }
  // the hall's roof sits over the highest corner, so no column is buried
  const roofY = Math.max(...[[-1, -1], [1, -1], [-1, 1], [1, 1]].map(([a, b]) => hy(HALL.x + (a * HALL.w) / 2, HALL.z + (b * HALL.d) / 2))) + HALL.h
  const cols = useMemo(() => {
    const out: [number, number][] = []
    for (let k = 0; k <= 6; k++) { const x = HALL.x - HALL.w / 2 + (k * HALL.w) / 6; out.push([x, HALL.z - HALL.d / 2], [x, HALL.z + HALL.d / 2]) }
    out.push([HALL.x - HALL.w / 2, HALL.z], [HALL.x + HALL.w / 2, HALL.z])
    return out
  }, [])
  const lots = useMemo(() => frontageLots(), [])
  const houses = useMemo(() => lots.map(l => ({ l, bp: tradeBuilding(l.profession), y: ground(l.x, l.z) })), [lots, ground])
  const sign = useMemo(() => signTexture(EXCHANGE_NAME), [])
  useEffect(() => () => sign.dispose(), [sign])
  const cy = hy(0, COUNTER.z), ty = hy(CLOCKTOWER.x, CLOCKTOWER.z)
  // M228 s2: the attendants' step, one level top over the highest ground under it (the square is old, not levelled)
  const daisY = Math.max(cy, ...ATTENDANT_X.map(x => hy(x, ATTENDANT_Z)), hy(-COUNTER.half, DAIS.z1), hy(COUNTER.half, DAIS.z1)) + DAIS.h
  // M293 s5: the hall + tower merged per material (lingston-parts.ts): 25 draws -> 2
  const hallMerged = useMemo(() => mergeStatic(hallParts({ cols: cols.map(([x, z]) => ({ x, z, b: hy(x, z) })), roofY, daisY, ty, hands: false })), [cols, roofY, daisY, ty])   // eslint-disable-line react-hooks/exhaustive-deps -- hy reads ground, y0 (roofY/daisY/ty move with it)
  useEffect(() => () => hallMerged.forEach(m => m.geo.dispose()), [hallMerged])
  const { camera, scene } = useThree()
  useEffect(() => {   // M228 s2 check probe (READ only): can the camera see each attendant's head + shoulders, or what blocks it
    const g = window as unknown as { __ather?: Record<string, unknown> }
    const HEAD = 0.65, SHOULDER = 0.42   // a chibi Moglin's head centre / shoulders above its feet (the one Moglin body, moglin-figure.ts)
    const sight = () => {
      const groups: THREE.Object3D[] = []; scene.traverse(o => { if (typeof o.userData?.attendant === 'number') groups.push(o) })
      const rc = new THREE.Raycaster(); rc.camera = camera
      const at = (grp: THREE.Object3D, y: number) => {
        const pt = grp.localToWorld(new THREE.Vector3(0, y, 0)), from = camera.position.clone(), d = pt.distanceTo(from)
        rc.set(from, pt.clone().sub(from).normalize()); rc.far = d - 0.02
        const hit = rc.intersectObjects(scene.children, true).find(h => {
          let o: THREE.Object3D | null = h.object; while (o) { if (o === grp || !o.visible) return false; o = o.parent } return true
        })
        const ndc = pt.clone().project(camera)
        return { clear: !hit, onScreen: Math.abs(ndc.x) <= 1 && Math.abs(ndc.y) <= 1 && ndc.z < 1, blocker: hit ? (hit.object.userData?.lingstonCounter ? 'counter' : hit.object.name || hit.object.type) : null }
      }
      return groups.map(grp => ({ i: grp.userData.attendant as number, head: at(grp, HEAD), shoulder: at(grp, SHOULDER) }))
    }
    // M383 s1 check probe (READ only): what of the ATC stands in the scene: the Green, the framed spiral, the lanterns, Benji, the clock's hands
    const atc = () => {
      let green = false, lanterns = 0, benji = false, kerb = 0, minute: number | null = null
      let bj: THREE.Object3D | null = null, wd: THREE.Object3D | null = null   // M385 s3: Wend beside Benji
      scene.traverse(o => {
        if (o.userData?.benji) bj = o
        if (o.userData?.wend) wd = o
        if (o.userData?.atcGreen) green = true
        if (typeof o.userData?.keptLanterns === 'number') lanterns = o.userData.keptLanterns
        if (o.userData?.benji) benji = true
        if (o.userData?.lingstonClock) minute = (o.children[1] as THREE.Object3D | undefined)?.rotation.z ?? null
        if (o.userData?.green && o.parent?.userData?.atcGreen) kerb = o.children.length
      })
      const wp = (wd as THREE.Object3D | null)?.localToWorld(new THREE.Vector3(0, 0.6, 0)), bp = (bj as THREE.Object3D | null)?.localToWorld(new THREE.Vector3(0, 0.6, 0))
      const ndc = wp?.clone().project(camera)
      const wend = wp ? { onScreen: !!ndc && Math.abs(ndc.x) <= 1 && Math.abs(ndc.y) <= 1 && ndc.z < 1, ndc: ndc ? [+ndc.x.toFixed(3), +ndc.y.toFixed(3)] : null, fromBenji: bp ? +wp.distanceTo(bp).toFixed(3) : null } : null
      return { green, kerb, lanterns, benji, minute, wend }
    }
    g.__ather = { ...(g.__ather ?? {}), lingstonSight: sight, lingstonAtc: atc }
    return () => { if (g.__ather?.lingstonSight === sight) { delete g.__ather!.lingstonSight; delete g.__ather!.lingstonAtc } }
  }, [camera, scene])
  useEffect(() => {   // the walker's solids: the kit houses' walls, the counter, the tower (never the open hall's floor)
    const boxes: Box[] = [
      ...houses.flatMap(h => placeBlueprint(h.bp, { x: h.l.x, z: h.l.z, yaw: h.l.yaw, y: h.y }).boxes),
      boxOf(0, COUNTER.z, COUNTER.half * 2, COUNTER.d, y0 + cy - 1, y0 + cy + COUNTER.h),
      boxOf(CLOCKTOWER.x, CLOCKTOWER.z, CLOCKTOWER.w, CLOCKTOWER.w, y0 + ty - 1, y0 + ty + CLOCKTOWER.h),
    ]
    setSettlementBoxes('lingston', boxes)
    return () => setSettlementBoxes('lingston', null)
  }, [houses, y0, cy, ty])
  return (
    <group userData={{ lingston: true }}>
      <group position={[LINGSTON.x, y0, LINGSTON.z]} rotation-y={LINGSTON.yaw}>
        <primitive object={flagMesh} />
        {/* the open hall (columns, beam, pitched roof), the dais and the clocktower: merged (M293 s5, lingston-parts.ts) */}
        {hallMerged.map(m => <mesh key={m.key} geometry={m.geo} material={staticMaterial(m.kind)} />)}
        <mesh position={[HALL.x, roofY + 1.2, HALL.z + HALL.d / 2 + 0.45]}><planeGeometry args={[4.6, 1.15]} /><meshBasicMaterial map={sign} toneMapped={false} /></mesh>
        {/* the counter, and the three attendants behind it facing the keeper's side */}
        <mesh position={[0, cy + COUNTER.h / 2 - 0.3, COUNTER.z]} castShadow userData={{ lingstonCounter: true }}><boxGeometry args={[COUNTER.half * 2, COUNTER.h + 0.6, COUNTER.d]} /><meshLambertMaterial color={WOOD} /></mesh>
        <mesh position={[0, cy + COUNTER.h + 0.05, COUNTER.z]} userData={{ lingstonCounter: true }}><boxGeometry args={[COUNTER.half * 2 + 0.3, 0.1, COUNTER.d + 0.3]} /><meshLambertMaterial color="#8a6a46" /></mesh>
        {ATTENDANT_X.map((x, i) => (
          <group key={i} position={[x, daisY, ATTENDANT_Z]} userData={{ attendant: i }}>
            <MoglinModel action="idle" garb="apron" tone={furOf(ATTENDANT_IDS[i])} seed={i * 3 + 1} idle={IDLE_COUNTER} />
          </group>
        ))}
        {/* M383 s1: BENJI at his counter (counter spot BENJI, lingston.ts). M385 s2: his keeper-built model (benji-model.tsx) */}
        <group position={[BENJI_X, daisY, ATTENDANT_Z]} userData={{ attendant: ATTENDANT_X.length, benji: true }}>
          <BenjiModel idle={IDLE_COUNTER} seed={7} />
        </group>
        {/* M385 s3: WEND beside him, paws on the counter (not a counter spot: E reaches Benji as before) */}
        <group position={[WEND_X, daisY, WEND_Z]} userData={{ wend: true }}>
          <WendModel idle={WEND_IDLE} seed={11} />
        </group>
        {/* M383 s1: the clock runs: its hands on the tower's face (the face itself is in the merged tower) */}
        <group position={[CLOCKTOWER.x, ty + CLOCKTOWER.h - 2, CLOCKTOWER.z + CLOCKTOWER.w / 2 + 0.03]}><ClockHands /></group>
      </group>
      {/* M383 s1: the ATC's Green (centre of the 300 m square) and the always-lit lanterns on its edge */}
      <AtcGreen y={ground(ATC.x, ATC.z)} />
      <KeptLanterns ground={ground} />
      {/* three trade houses from the settlement kit on the square's edges (world space: placeBlueprint lays them out) */}
      {houses.map(h => { const g = placeBlueprint(h.bp, { x: h.l.x, z: h.l.z, yaw: h.l.yaw, y: h.y }).group; return <BlueprintStack key={h.l.id} bp={h.bp} x={g.x} z={g.z} y={h.y} rotY={g.rotY} /> })}
    </group>
  )
}
