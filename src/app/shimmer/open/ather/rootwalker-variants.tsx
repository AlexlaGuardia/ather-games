'use client'
// ── BETA M131 s2b: the Rootwalker VARIANTS, GRAYBOX (?rootwalkers=1) ─────────────────────────────────────────────────────────────
// Plain primitives until the assets lane's models land (its sheet: VINE = C-style body with leafy vines + a trellis piece, ROLLER =
// a bramble ball + seed pods). Look only: the sim is rootwalkers.ts (stepVine, the roller's curl / roll / burst).
//   VINE   an earth trunk wound in vine, a broken trellis on its back; while linked a green vine runs from it to the keeper's feet
//          (pulses as it drains).
//   ROLLER standing: a bramble ball on short root legs. Curling (the creak): the legs draw in, it hunches into the ball. Rolling: one
//          ball, turning over as it goes. Burst (a roll that hit): seeds scatter out of it.
import { useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import * as THREE from 'three'
import type { Combat } from './combat'
import { ROOT } from './rootwalkers'

const EARTH = '#5b4a36', ROOTC = '#3f3122', VINEC = '#4f7a3a', LEAF = '#6f9a48', TRELLIS = '#9a8566', BRAMBLE = '#4a3a26', SEED = '#c9b27a'
let geos: Record<'trunk' | 'leg' | 'coil' | 'leaf' | 'slat' | 'ball' | 'thorn' | 'link' | 'seed', THREE.BufferGeometry> | null = null
const G = () => geos ??= {
  trunk: new THREE.DodecahedronGeometry(0.55, 0),
  leg: new THREE.CylinderGeometry(0.12, 0.2, 0.8, 6),
  coil: new THREE.TorusGeometry(0.5, 0.06, 4, 10),
  leaf: new THREE.TetrahedronGeometry(0.16, 0),
  slat: new THREE.BoxGeometry(0.06, 0.9, 0.06),
  ball: new THREE.IcosahedronGeometry(0.62, 0),
  thorn: new THREE.ConeGeometry(0.06, 0.32, 4),
  link: (() => { const g = new THREE.CylinderGeometry(0.05, 0.05, 1, 5); g.translate(0, 0.5, 0); g.rotateX(Math.PI / 2); return g })(),   // unit length along +z
  seed: new THREE.SphereGeometry(0.07, 4, 3),
}
let mats: Record<'earth' | 'root' | 'vine' | 'leaf' | 'trellis' | 'bramble' | 'seed', THREE.MeshStandardMaterial> | null = null
const M = () => mats ??= {
  earth: new THREE.MeshStandardMaterial({ color: EARTH, roughness: 0.95, flatShading: true }),
  root: new THREE.MeshStandardMaterial({ color: ROOTC, roughness: 0.9, flatShading: true }),
  vine: new THREE.MeshStandardMaterial({ color: VINEC, roughness: 0.8, flatShading: true }),
  leaf: new THREE.MeshStandardMaterial({ color: LEAF, roughness: 0.8, flatShading: true }),
  trellis: new THREE.MeshStandardMaterial({ color: TRELLIS, roughness: 0.9, flatShading: true }),
  bramble: new THREE.MeshStandardMaterial({ color: BRAMBLE, roughness: 0.95, flatShading: true }),
  seed: new THREE.MeshStandardMaterial({ color: SEED, roughness: 0.7, flatShading: true }),
}
const LEAVES: [number, number, number][] = [[0.45, 1.3, 0.2], [-0.4, 1.0, 0.3], [0.2, 1.6, -0.3], [-0.3, 1.45, -0.25], [0.5, 0.85, -0.1]]
const THORNS: [number, number, number][] = Array.from({ length: 10 }, (_, i) => { const a = i * 2.39996, y = 1 - (i + 0.5) / 5; const r = Math.sqrt(1 - y * y); return [Math.cos(a) * r, y, Math.sin(a) * r] })

export function VineBody({ c, id }: { c: React.MutableRefObject<Combat>; id: number }) {
  const g = useRef<THREE.Group>(null), body = useRef<THREE.Group>(null), link = useRef<THREE.Mesh>(null)
  const linkMat = useMemo(() => new THREE.MeshBasicMaterial({ color: LEAF, transparent: true, opacity: 0.8, depthWrite: false }), [])
  const geo = G(), mat = M()
  useFrame(({ clock }) => {
    const h = c.current.hollows.find(k => k.id === id); if (!h || !g.current || !body.current) return
    g.current.position.set(h.x, h.y, h.z); body.current.rotation.y = h.yaw
    const t = clock.elapsedTime + id * 0.7, walk = h.state === 'wander' || h.state === 'chase' ? 1 : 0
    body.current.position.y = Math.abs(Math.sin(t * 2.2)) * 0.05 * walk
    body.current.rotation.z = Math.sin(t * 1.1) * 0.07 * walk
    const m = h.root, L = link.current
    if (L) {
      L.visible = !!m?.link && m.lx !== undefined
      if (L.visible) {   // from its chest to the keeper's middle, in the group's (unrotated) frame
        const fx = m!.lx! - h.x, fy = (m!.ly ?? h.y) + 0.8 - (h.y + 1.3), fz = m!.lz! - h.z, len = Math.hypot(fx, fy, fz) || 1
        L.position.set(0, 1.3, 0); L.scale.set(1, 1, len); L.lookAt(m!.lx!, (m!.ly ?? h.y) + 0.8, m!.lz!)
        linkMat.opacity = 0.55 + 0.35 * Math.abs(Math.sin(t * 4))
      }
    }
  })
  const s = ROOT.scale
  return (
    <group ref={g}>
      <mesh ref={link} geometry={geo.link} material={linkMat} visible={false} dispose={null} />
      <group ref={body} scale={s}>
        <mesh geometry={geo.trunk} material={mat.earth} position={[0, 1.05, 0]} scale={[0.9, 1.2, 0.8]} dispose={null} />
        <mesh geometry={geo.leg} material={mat.root} position={[-0.24, 0.4, 0]} rotation={[0, 0, 0.12]} dispose={null} />
        <mesh geometry={geo.leg} material={mat.root} position={[0.24, 0.4, 0]} rotation={[0, 0, -0.12]} dispose={null} />
        <mesh geometry={geo.coil} material={mat.vine} position={[0, 0.95, 0]} rotation={[Math.PI / 2 + 0.25, 0, 0]} dispose={null} />
        <mesh geometry={geo.coil} material={mat.vine} position={[0, 1.35, 0]} rotation={[Math.PI / 2 - 0.3, 0.2, 0]} scale={0.85} dispose={null} />
        {LEAVES.map((p, i) => <mesh key={i} geometry={geo.leaf} material={mat.leaf} position={p} rotation={[i, i * 2, 0]} dispose={null} />)}
        <group position={[0, 1.2, -0.5]} rotation={[0.15, 0, 0.1]}>
          <mesh geometry={geo.slat} material={mat.trellis} position={[-0.22, 0, 0]} dispose={null} />
          <mesh geometry={geo.slat} material={mat.trellis} position={[0.22, 0, 0]} dispose={null} />
          <mesh geometry={geo.slat} material={mat.trellis} position={[0, 0.1, 0]} rotation={[0, 0, Math.PI / 2]} scale={[1, 0.6, 1]} dispose={null} />
          <mesh geometry={geo.slat} material={mat.trellis} position={[0, -0.25, 0]} rotation={[0, 0, Math.PI / 2]} scale={[1, 0.6, 1]} dispose={null} />
        </group>
      </group>
    </group>
  )
}

export function RollerBody({ c, id }: { c: React.MutableRefObject<Combat>; id: number }) {
  const g = useRef<THREE.Group>(null), body = useRef<THREE.Group>(null), ball = useRef<THREE.Group>(null), legs = useRef<THREE.Group>(null), seeds = useRef<THREE.Group>(null)
  const st = useRef({ spin: 0, was: '', burstAt: -1e9 }).current
  const geo = G(), mat = M()
  useFrame(({ clock }, dt) => {
    const C = c.current, h = C.hollows.find(k => k.id === id); if (!h || !g.current || !body.current || !ball.current || !legs.current) return
    g.current.position.set(h.x, h.y, h.z); body.current.rotation.y = h.yaw
    const now = C.clock ?? 0, m = h.root, t = clock.elapsedTime + id * 0.7
    const curling = h.state === 'windup' && m?.act === 'roll', rolling = h.state === 'charge' && m?.act === 'roll'
    // a burst = a roll that ended in a hit (its next roll is a whole rally period off; a miss is only `again` off)
    if (st.was === 'charge' && h.state === 'recover' && (m?.rollAt ?? 0) - now > ROOT.roller.again + 1) st.burstAt = clock.elapsedTime
    st.was = h.state
    const p = curling ? 1 - Math.max(0, h.t) / ROOT.roller.curl : rolling ? 1 : 0
    legs.current.scale.y = Math.max(0.05, 1 - p); legs.current.visible = p < 0.95
    ball.current.position.y = 1.0 - 0.38 * p + (curling ? Math.sin(t * 40) * 0.02 : 0)   // the creak: a shiver as it curls
    ball.current.scale.setScalar(1 + 0.2 * p)
    if (rolling) st.spin += (ROOT.roller.speed / 0.75) * dt
    ball.current.rotation.x = st.spin
    const walk = h.state === 'wander' || h.state === 'chase' ? 1 : 0
    body.current.position.y = Math.abs(Math.sin(t * 2.6)) * 0.05 * walk
    if (seeds.current) {   // the seed scatter: 0.9 s of seeds flung out and falling
      const a = clock.elapsedTime - st.burstAt, on = a >= 0 && a < 0.9
      seeds.current.visible = on
      if (on) seeds.current.children.forEach((s, i) => { const ang = i * 2.39996, v = 3 + (i % 3); s.position.set(Math.cos(ang) * v * a, 0.9 + 3.5 * a - 6 * a * a, Math.sin(ang) * v * a) })
    }
  })
  const s = ROOT.scale
  return (
    <group ref={g}>
      <group ref={seeds} visible={false}>{Array.from({ length: 12 }, (_, i) => <mesh key={i} geometry={geo.seed} material={mat.seed} dispose={null} />)}</group>
      <group ref={body} scale={s}>
        <group ref={legs}>
          <mesh geometry={geo.leg} material={mat.root} position={[-0.22, 0.3, 0]} rotation={[0, 0, 0.2]} scale={[1, 0.75, 1]} dispose={null} />
          <mesh geometry={geo.leg} material={mat.root} position={[0.22, 0.3, 0]} rotation={[0, 0, -0.2]} scale={[1, 0.75, 1]} dispose={null} />
        </group>
        <group ref={ball} position={[0, 1.0, 0]}>
          <mesh geometry={geo.ball} material={mat.bramble} dispose={null} />
          {THORNS.map((d, i) => <mesh key={i} geometry={geo.thorn} material={i % 4 ? mat.root : mat.seed} position={[d[0] * 0.62, d[1] * 0.62, d[2] * 0.62]}
            quaternion={new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), new THREE.Vector3(...d))} dispose={null} />)}
        </group>
      </group>
    </group>
  )
}
