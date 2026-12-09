'use client'
// BETA M384 s1: the carnival in Lingston, drawn (carnival.ts lays it out; ?carnival=1). Graybox-plus in look B (Garden Fair):
// the centre with its three tents, the gold-kerbed plots with lit corner lamps, hedges (pickets round the reserved event
// plots), planter stalls, the keeper camp, and the two rides turning slowly on their mana cells. Every still primitive is an
// instance (one draw per shape + one for the lit parts); each ride is its own small turning group; three textured tent signs.
// No solids yet (s2): a keeper walks through the canvas.
import { useEffect, useLayoutEffect, useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import * as THREE from 'three'
import { ATC, KEPT_GOLD, atcWorld } from './lingston'
import { carnivalParts, carnivalRides, carnivalTentsLocal, CARNIVAL_PLOTS, type CPart } from './carnival'
import type { FairWeek } from './fair-events'

const TINT: Record<string, string> = {
  earth: '#b59a74', path: '#a68a64', gold: KEPT_GOLD, hedge: '#5e7f45', wood: '#7a5636', canvas: '#ece3cc', awning: '#8fa678',
  stone: '#a49a88', crop: '#7fae58', board: '#4a3426', picket: '#d8cdb4', crate: '#8a6a46', tarp: '#a7b08c', seat: '#c9b48a', cord: '#cbb89a',
}
const LIT = new Set(['glow', 'cell'])
const colorOf = (m: string) => (m.startsWith('tint:') ? m.slice(5) : TINT[m] ?? '#999999')
const GEO = { box: new THREE.BoxGeometry(1, 1, 1), cyl: new THREE.CylinderGeometry(0.5, 0.5, 1, 16), cone: new THREE.ConeGeometry(0.5, 1, 16) }

/** what the carnival draws right now (the check reads it through window.__carnival) */
export const carnivalDrawn = { parts: 0, rides: 0, signs: 0, mounted: false, week: null as number | null, live: [] as string[] }

/** a list of parts as instanced meshes, positioned in the group's frame; `lift` = the ground under each part (frame-relative) */
function Parts({ parts, lift }: { parts: readonly CPart[]; lift: (p: CPart) => number }) {
  const groups = useMemo(() => {
    const by = new Map<string, CPart[]>()
    for (const p of parts) { const k = `${LIT.has(p.mat) ? 'lit' : 'lam'}:${p.shape}`; by.set(k, [...(by.get(k) ?? []), p]) }
    return [...by.entries()]
  }, [parts])
  const mats = useMemo(() => ({ lam: new THREE.MeshLambertMaterial({ flatShading: true }), lit: new THREE.MeshBasicMaterial({ color: '#ffffff', toneMapped: false }) }), [])
  useEffect(() => () => { mats.lam.dispose(); mats.lit.dispose() }, [mats])
  const refs = useRef<(THREE.InstancedMesh | null)[]>([])
  useLayoutEffect(() => {
    const o = new THREE.Object3D(), c = new THREE.Color()
    groups.forEach(([, list], gi) => {
      const m = refs.current[gi]; if (!m) return
      list.forEach((p, i) => {
        o.position.set(p.x, lift(p) + p.y, p.z); o.rotation.set(p.rx ?? 0, p.ry ?? 0, p.rz ?? 0); o.scale.set(p.sx, p.sy, p.sz); o.updateMatrix()
        m.setMatrixAt(i, o.matrix); m.setColorAt(i, c.set(p.mat === 'glow' ? '#ffd879' : p.mat === 'cell' ? '#8fe8ff' : colorOf(p.mat)))
      })
      m.instanceMatrix.needsUpdate = true; if (m.instanceColor) m.instanceColor.needsUpdate = true; m.computeBoundingSphere()
    })
  }, [groups, lift])
  return <>{groups.map(([k, list], gi) => {
    const [mat, shape] = k.split(':') as ['lit' | 'lam', keyof typeof GEO]
    return <instancedMesh key={k} ref={el => { refs.current[gi] = el }} args={[GEO[shape], mats[mat], list.length]} castShadow={mat === 'lam'} receiveShadow />
  })}</>
}

function signTexture(word: string) {
  const c = document.createElement('canvas'); c.width = 256; c.height = 96
  const g = c.getContext('2d')!
  g.fillStyle = '#3b2617'; g.fillRect(0, 0, 256, 96); g.strokeStyle = KEPT_GOLD; g.lineWidth = 5; g.strokeRect(6, 6, 244, 84)
  g.fillStyle = '#f1d08a'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = "700 46px Georgia, 'Times New Roman', serif"
  g.fillText(word.toUpperCase(), 128, 52)
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4
  return t
}
function TentSign({ word, x, y, z, yaw }: { word: string; x: number; y: number; z: number; yaw: number }) {
  const tex = useMemo(() => signTexture(word), [word])
  useEffect(() => () => tex.dispose(), [tex])
  return <mesh position={[x, y, z]} rotation-y={yaw} userData={{ carnivalSign: word }}><planeGeometry args={[2.6, 0.98]} /><meshBasicMaterial map={tex} toneMapped={false} side={THREE.DoubleSide} /></mesh>
}

export function CarnivalView({ ground, week }: { ground: (x: number, z: number) => number; /** M384 s2: this week's rotation (live event plots dressed) */ week?: FairWeek | null }) {
  const y0 = ground(ATC.x, ATC.z)
  const h = useMemo(() => (x: number, z: number) => { const w = atcWorld(x, z), y = ground(w.x, w.z); return Number.isFinite(y) ? y - y0 : 0 }, [ground, y0])
  const parts = useMemo(() => carnivalParts(week ?? undefined), [week])
  const rides = useMemo(() => carnivalRides(), [])
  const still = useMemo(() => [...parts, ...rides.flatMap(r => r.still)], [parts, rides])
  const lift = useMemo(() => (p: CPart) => h(p.x, p.z), [h])
  const zero = useMemo(() => () => 0, [])
  const tents = useMemo(() => carnivalTentsLocal(), [])
  const spin = useRef<(THREE.Group | null)[]>([])
  useFrame(() => { const t = performance.now() / 1000; rides.forEach((r, i) => { const g = spin.current[i]; if (g) g.rotation[r.axis] = t * r.spin }) })
  useEffect(() => {
    Object.assign(carnivalDrawn, { parts: still.length + rides.reduce((n, r) => n + r.turning.length, 0), rides: rides.length, signs: tents.length, mounted: true, week: week?.week ?? null, live: week ? week.live.map(l => l.plot) : [] })
    return () => { carnivalDrawn.mounted = false }
  }, [still, rides, tents, week])
  return (
    <group name="m384-carnival" userData={{ carnival: CARNIVAL_PLOTS.length }} position={[ATC.x, y0, ATC.z]} rotation-y={ATC.yaw}>
      <Parts parts={still} lift={lift} />
      {rides.map((r, i) => (
        <group key={r.plot} position={[r.x, h(r.x, r.z) + r.y, r.z]} userData={{ carnivalRide: r.ride }}>
          <group ref={el => { spin.current[i] = el }}><Parts parts={r.turning} lift={zero} /></group>
        </group>
      ))}
      {tents.map(t => <TentSign key={t.contest} word={t.label} x={t.door.x} y={h(t.door.x, t.door.z) + 3.7} z={t.door.z} yaw={t.yaw} />)}
    </group>
  )
}
