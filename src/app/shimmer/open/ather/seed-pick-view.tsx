'use client'
// M282 s3: GREG'S SEED BAG, the pick panel (SIGNED script athernyx CANON/game/shimmer-quest-glade-tutorial-m282.md › greg.seeds:
// title + prompt are its two UI strings, word for word). Six Mana Seeds (seed-pick.ts drawSeedBag) lie at random on the planning
// table's top, up close, in 3D; tap one (on the table or its tile) and confirm.
// ★ PLACEHOLDER ART: no Mana Seed models exist yet. Each seed is ONE code-built mesh (a plump gold teardrop + a soft glow), the
//   same gold for every seed (canon: a seed hints its species, never its element; only its icon carries the tell), with a faint
//   per-species warmth so six side by side do not read as one. A later model pass swaps ManaSeedMesh for real models.
import { useEffect, useMemo, useRef, useState } from 'react'
import { Canvas, useFrame, useThree } from '@react-three/fiber'
import * as THREE from 'three'
import { HearthFrame, HearthButton } from '../../ui/hearth'
import { line } from './glade-tutorial-lines'
import { SEED_NAME, seedIcon } from './seed-items'
import type { SeedSpot } from './seed-pick'
import type { Species } from '../../spirits/spirit'

/** SIGNED (Alex 11-29, Magii #20195): the confirm button, greg.seeds.ui.confirm, read from the generated canon lines. */
export const SEED_PICK_CONFIRM = line('greg.seeds.ui.confirm')
/** A faint warmth per seed (all stay gold): hue shift in degrees off the base gold. Placeholder, for the model pass. */
const WARMTH: Readonly<Record<Species, number>> = { fox: -6, axolotl: 8, 'water-bear': 4, turtle: -2, owl: 2, frog: 10, firefly: 0, rabbit: -4, hummingbird: 6, bat: -8 }
const WOOD = '#8f6038', SHEET = '#5aa9ff'
const TOP_Y = 0.06   // the slab's top, the scene's ground (the table is drawn from its top down)

function seedColor(s: Species): THREE.Color { const c = new THREE.Color('#f2c14e'); const hsl = { h: 0, s: 0, l: 0 }; c.getHSL(hsl); return c.setHSL(hsl.h + (WARMTH[s] ?? 0) / 360, hsl.s, hsl.l) }

/** ONE Mana Seed, code-built: a teardrop (lathe), a soft glow shell; lifts and turns when picked. */
function ManaSeedMesh({ spot, picked, onPick }: { spot: SeedSpot; picked: boolean; onPick: () => void }) {
  const g = useRef<THREE.Group>(null)
  const geo = useMemo(() => {
    const pts: THREE.Vector2[] = []
    for (let i = 0; i <= 16; i++) { const t = i / 16, a = t * Math.PI; pts.push(new THREE.Vector2(Math.sin(a) * 0.055 * (1 - 0.55 * t * t), -Math.cos(a) * 0.075 + 0.075)) }
    return new THREE.LatheGeometry(pts, 18)
  }, [])
  const col = useMemo(() => seedColor(spot.species), [spot.species])
  useFrame(({ clock }) => {
    const o = g.current; if (!o) return
    const t = clock.getElapsedTime(), lift = picked ? 0.05 + Math.sin(t * 3) * 0.012 : 0
    o.position.y += (TOP_Y + lift - o.position.y) * 0.2
    o.rotation.y = spot.yaw + (picked ? t * 1.2 : 0)
    o.scale.setScalar(o.scale.x + ((picked ? 1.35 : 1) - o.scale.x) * 0.2)
  })
  return (
    <group ref={g} position={[spot.x, TOP_Y, spot.z]} onClick={e => { e.stopPropagation(); onPick() }} userData={{ manaSeed: spot.species }}>
      <mesh geometry={geo} rotation-z={0.5} position-y={0.04} userData={{ manaSeed: spot.species }}>
        <meshStandardMaterial color={col} emissive={col} emissiveIntensity={picked ? 0.75 : 0.4} roughness={0.35} metalness={0.1} />
      </mesh>
      <mesh position-y={0.06}><sphereGeometry args={[picked ? 0.13 : 0.1, 14, 10]} /><meshBasicMaterial color={col} transparent opacity={picked ? 0.22 : 0.12} depthWrite={false} /></mesh>
      {/* a bigger invisible hit so a phone finger lands */}
      <mesh position-y={0.05} visible={false}><sphereGeometry args={[0.15, 8, 6]} /></mesh>
    </group>
  )
}

/** The planning table's top, seen up close (the same wood + ghost-blue plan sheet as workshop.tsx's table). */
function TableTop() {
  return (
    <group>
      <mesh position-y={0}><boxGeometry args={[2.2, 0.12, 1.3]} /><meshLambertMaterial color={WOOD} /></mesh>
      <mesh position-y={0.061} rotation-x={-Math.PI / 2}><planeGeometry args={[1.95, 1.05]} /><meshBasicMaterial color={SHEET} transparent opacity={0.16} /></mesh>
    </group>
  )
}

/** Writes how many seeds the scene really holds onto the wrapper (the prod check reads it: 6 = all drawn in 3D). */
function DrawnCount({ host }: { host: React.RefObject<HTMLDivElement | null> }) {
  const scene = useThree(s => s.scene)
  useFrame(() => {
    const el = host.current; if (!el) return
    const seen = new Set<string>(); scene.traverse(o => { if (o instanceof THREE.Mesh && o.userData.manaSeed) seen.add(o.userData.manaSeed) })
    const v = String(seen.size); if (el.dataset.drawn !== v) el.dataset.drawn = v
  })
  return null
}

export function SeedPickPanel({ bag, onPick, onClose }: { bag: readonly SeedSpot[]; onPick: (s: SeedSpot) => void; onClose: () => void }) {
  const [sel, setSel] = useState<number | null>(null)
  const host = useRef<HTMLDivElement>(null)
  useEffect(() => { setSel(null) }, [bag])
  return (
    <HearthFrame title={line('greg.seeds.ui.title')} maxWidth={520} onClose={onClose} fixed dataPanel="seed-pick">
      <div className="flex flex-col gap-2">
        <p className="text-[13px] font-semibold text-center pt-3" data-seed-prompt>{line('greg.seeds.ui.prompt')}</p>
        <div ref={host} data-seed-table data-seeds={bag.map(b => b.species).join(',')} data-drawn="0"
             style={{ width: '100%', height: 210, borderRadius: 12, overflow: 'hidden', background: 'radial-gradient(circle at 50% 40%, #3b3020, #17130d 75%)' }}>
          <Canvas dpr={[1, 1.5]} gl={{ antialias: true }} camera={{ position: [0, 1.55, 1.15], fov: 44 }}
                  onCreated={({ camera }) => camera.lookAt(0, 0, 0.02)}>
            <ambientLight intensity={0.75} />
            <directionalLight position={[1.2, 2.5, 1.5]} intensity={1.3} />
            <pointLight position={[0, 0.6, 0]} intensity={0.6} color="#ffe2a0" />
            <TableTop />
            {bag.map((s, i) => <ManaSeedMesh key={s.species} spot={s} picked={sel === i} onPick={() => setSel(i)} />)}
            <DrawnCount host={host} />
          </Canvas>
        </div>
        <div className="grid grid-cols-6 gap-1">
          {bag.map((s, i) => (
            <button key={s.species} data-seed={s.species} onClick={() => setSel(i)} title={SEED_NAME}
                    className="flex flex-col items-center gap-0.5 rounded-[10px] pt-1 pb-0.5 transition-all"
                    style={{ background: sel === i ? 'rgba(200,100,42,.13)' : 'transparent', boxShadow: sel === i ? 'inset 0 0 0 2px #c8642a' : undefined }}>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={seedIcon(s.seed)} alt="" width={36} height={36} draggable={false} />
              <span className="text-[11px] leading-[12px] text-center font-semibold">{SEED_NAME}</span>
            </button>
          ))}
        </div>
        <div className="flex justify-center pt-1" data-seed-confirm>
          <HearthButton primary disabled={sel === null} onClick={() => { if (sel !== null) onPick(bag[sel]) }}>{SEED_PICK_CONFIRM}</HearthButton>
        </div>
      </div>
    </HearthFrame>
  )
}
