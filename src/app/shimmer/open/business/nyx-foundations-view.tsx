'use client'
// ── M448 s5: NYX FOUNDATIONS, drawn (world/nyx-foundations.ts lays them out). For the lit stand-in doors MarketView dresses right
// now: the pad (a graybox slab, its skirt down to the ground), the ramp up to it where the pad had to rise, the register desk /
// the bar counter + its back shelf / the small office. The pads are the walker's ground and the desks + office are solid
// (foot-extras.ts). The door step and E are MarketView's, unchanged.
import { useEffect, useMemo } from 'react'
import { setFootExtra } from '../foot-extras'
import type { OBox } from '../foot-solids'
import type { Region } from '../region'
import type { Door } from './doors'
import { foundationCached, padBox, padGround, type Foundation } from '../../world/nyx-foundations'

// the cozy side's kit colours (continent/station-hall.tsx: the hall's stone, floor, counter, roof)
const STONE = '#b8ab94', STONE_DARK = '#8f8472', COUNTER = '#7a5636', SHELF = '#6b4a36', OFFICE = '#c9b99c', ROOF = '#6b4a36'

function BoxMesh({ b, color }: { b: OBox; color: string }) {
  return (
    <mesh position={[b.cx, (b.y0 + b.y1) / 2, b.cz]} rotation-y={Math.atan2(-b.uz, b.ux)}>
      <boxGeometry args={[b.hu * 2, b.y1 - b.y0, b.hv * 2]} />
      <meshLambertMaterial color={color} flatShading />
    </mesh>
  )
}

function Ramp({ f }: { f: Foundation }) {
  const rise = f.top - f.rampTo, len = Math.hypot(f.ramp, rise), v = f.v1 + f.ramp / 2, u = (f.u0 + f.u1) / 2
  const x = f.x + f.ex * u + f.fx * v, z = f.z + f.ez * u + f.fz * v
  // local x along e, local z along f (rotation.y = atan2(-ez, ex)); tilt about local x so the street (+z) end comes down (R_x(+a) takes +z to (0, -sin a, cos a))
  return (
    <group position={[x, (f.top + f.rampTo) / 2 - 0.15, z]} rotation-y={Math.atan2(-f.ez, f.ex)}>
      <mesh rotation-x={Math.atan2(rise, f.ramp)}>
        <boxGeometry args={[f.u1 - f.u0, 0.3, len]} />
        <meshLambertMaterial color={STONE_DARK} flatShading />
      </mesh>
    </group>
  )
}

function Pad({ f }: { f: Foundation }) {
  const roof: OBox | null = f.office ? { ...f.solids[0], hu: f.solids[0].hu + 0.4, hv: f.solids[0].hv + 0.4, y0: f.top + 3.2, y1: f.top + 3.5 } : null
  return (
    <group>
      <BoxMesh b={padBox(f)} color={STONE} />
      {f.ramp > 0 && <Ramp f={f} />}
      {f.kind === 'office'
        ? <><BoxMesh b={{ ...f.solids[0], y1: f.top + 3.2 }} color={OFFICE} />{roof && <BoxMesh b={roof} color={ROOF} />}</>
        : f.solids.map((s, i) => <BoxMesh key={i} b={s} color={i ? SHELF : COUNTER} />)}
    </group>
  )
}

export function NyxFoundations({ R, doors }: { R: Region; doors: readonly Door[] }) {
  const pads = useMemo(() => doors.map(d => foundationCached(d, R.heightAt)).filter((f): f is Foundation => !!f), [R, doors])
  useEffect(() => {
    const boxes = pads.flatMap(f => f.solids)
    setFootExtra('nyx-pads', {
      ground: (x, z) => { let g = -Infinity; for (const f of pads) { const h = padGround(f, x, z); if (h > g) g = h } return g },
      boxes: () => boxes,
      carBoxes: () => boxes,
    })
    ;(window as unknown as { __nyxPads?: unknown }).__nyxPads = () => pads.map(f => ({ kind: f.kind, at: f.at, top: f.top, foot: f.foot, ramp: f.ramp, x: f.x, z: f.z, ex: f.ex, ez: f.ez, fx: f.fx, fz: f.fz, u0: f.u0, u1: f.u1, v0: f.v0, v1: f.v1 }))
    return () => setFootExtra('nyx-pads', null)
  }, [pads])
  return <group>{pads.map(f => <Pad key={`${f.x},${f.z}`} f={f} />)}</group>
}
