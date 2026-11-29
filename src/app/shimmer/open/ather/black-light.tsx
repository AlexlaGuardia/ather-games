'use client'
// ── THE BLACK LIGHT (BETA M235 s2, Alex 11-27: "from the garden a player could see a black light erupt in the far distance") ──────
// Canon (Magii 15b0e8a, ather-story §2.1): a lost zone's grey matter venting as it falls into the cloud. A pillar of black light
// stands over the lost zone; when that is farther than the camera can draw (or the keeper is home in the garden, which has no
// Wilds coordinates), it stands on the horizon in the zone's direction instead. Jin's first look: a black core with a violet bruise
// round it, unfogged, so it reads against sky.
// ★ M278 (Alex 11-29: "the black light that shines up should only be a temporary thing that shows up as it happens and then fades
// out just leaving the empty void"): ONE SHOT per lost zone. It erupts the first time the keeper is in the game after the fall
// (live = at the fall; offline = their first look back, if that is within PILLAR_MS of the fall), rises over BEAM.riseS, holds
// BEAM.holdS, fades over BEAM.fadeS, and is never drawn again for that zone: the page stamps the play in the zone's Lost record
// (spread-map `beam`), so a reload or a revisit shows only the void.
import { useEffect, useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import { AdditiveBlending, Color, DoubleSide, type Group, type Mesh, type MeshBasicMaterial } from 'three'
import { GAME_DAY_MS } from './nodes'

/** how long after the fall the beam may still erupt (one game day): a keeper away longer never sees it, only the void */
export const PILLAR_MS = GAME_DAY_MS
/** ★ M278 dials (seconds): the eruption, the hold at full height, the fade to nothing */
export const BEAM = { riseS: 1.5, holdS: 1, fadeS: 4 }
export const BEAM_MS = (BEAM.riseS + BEAM.holdS + BEAM.fadeS) * 1000
const smooth01 = (t: number) => { const c = Math.max(0, Math.min(1, t)); return c * c * (3 - 2 * c) }
/** the beam `t` seconds after it erupted: rise 0..1 (its height), fade 1..0 (its opacity); fade 0 = over for good */
export function beamAt(t: number): { rise: number; fade: number } {
  const rise = smooth01(t / BEAM.riseS)
  const f = (t - BEAM.riseS - BEAM.holdS) / BEAM.fadeS
  return { rise, fade: t < 0 ? 0 : f <= 0 ? 1 : 1 - smooth01(f) }
}
/** which lost zone's beam to draw now: the newest fall within PILLAR_MS whose beam has not played, or is still playing (stamped
 *  under BEAM_MS ago, e.g. a reload mid-fade). null = nothing to draw (every lost zone shows only its void). PURE. */
export function pickPillar(lost: Readonly<Record<string, { at: number; beam?: number }>>, where: (id: string) => { x: number; z: number } | null, now: number):
  { id: string; x: number; z: number; at: number; beam: number | null } | null {
  let b: { id: string; x: number; z: number; at: number; beam: number | null } | null = null
  for (const [id, l] of Object.entries(lost)) {
    if (now - l.at >= PILLAR_MS) continue
    if (l.beam !== undefined && now - l.beam >= BEAM_MS) continue
    const n = where(id); if (!n) continue
    if (!b || l.at > b.at) b = { id, x: n.x, z: n.z, at: l.at, beam: l.beam ?? null }
  }
  return b
}
/** the farthest it is drawn (the camera's far is 900) */
export const PILLAR_HORIZON = 820
const H = 1400

/** where the pillar stands this frame: over the zone if near enough, else on the horizon along the bearing */
export function pillarSpot(keeper: { x: number; z: number }, bearing: { x: number; z: number }, dist: number): { x: number; z: number; far: boolean } {
  const L = Math.hypot(bearing.x, bearing.z) || 1, d = Math.min(dist, PILLAR_HORIZON)
  return { x: keeper.x + (bearing.x / L) * d, z: keeper.z + (bearing.z / L) * d, far: dist > PILLAR_HORIZON }
}

export function BlackLight({ at, home, start, onPlay, keeper, now }: {
  /** the lost zone's centre (Wilds world coords) */
  at: { x: number; z: number }
  /** set in the garden: the bearing is taken from this Wilds point (the Glade's waymark) and the pillar always stands on the horizon */
  home: { x: number; z: number } | null
  /** when the beam erupted (on the `now` clock), or null = it erupts now: onPlay is called once to stamp it */
  start: number | null
  onPlay: (at: number) => void
  keeper: { readonly current: { x: number; z: number } }
  now: () => number
}) {
  const g = useRef<Group>(null), core = useRef<Mesh>(null), halo = useRef<Mesh>(null)
  const t0 = useRef<number | null>(start)
  const haloCol = useMemo(() => new Color('#3a1452'), [])
  useEffect(() => { if (t0.current === null) { t0.current = now(); onPlay(t0.current) } }, [])   // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => () => { if (typeof window !== 'undefined') delete (window as unknown as { __blackLight?: unknown }).__blackLight }, [])
  useFrame(() => {
    const G = g.current; if (!G) return
    const k = keeper.current
    const from = home ?? k, b = { x: at.x - from.x, z: at.z - from.z }
    const s = pillarSpot(k, b, home ? Infinity : Math.hypot(b.x, b.z))
    G.position.set(s.x, -200, s.z)
    const t = (now() - (t0.current ?? now())) / 1000, { rise, fade } = beamAt(t)
    G.scale.set(1, Math.max(0.02, rise), 1)
    const w = s.far ? 1.6 : 1   // on the horizon it reads a touch wider
    core.current?.scale.set(w, 1, w); halo.current?.scale.set(w * (1 + 0.08 * Math.sin(t * 2.1)), 1, w)
    ;(core.current?.material as MeshBasicMaterial | undefined)?.setValues({ opacity: 0.95 * fade })
    ;(halo.current?.material as MeshBasicMaterial | undefined)?.setValues({ opacity: 0.42 * fade })
    G.visible = fade > 0.01
    if (typeof window !== 'undefined') (window as unknown as { __blackLight?: unknown }).__blackLight = { on: G.visible, x: s.x, z: s.z, far: s.far, rise, fade, t, home: !!home }
  })
  return (
    <group ref={g} renderOrder={5}>
      <mesh ref={halo} position={[0, H / 2, 0]} frustumCulled={false}>
        <cylinderGeometry args={[26, 40, H, 24, 1, true]} />
        <meshBasicMaterial color={haloCol} transparent opacity={0.42} fog={false} depthWrite={false} side={DoubleSide} blending={AdditiveBlending} />
      </mesh>
      <mesh ref={core} position={[0, H / 2, 0]} frustumCulled={false}>
        <cylinderGeometry args={[11, 18, H, 20, 1, true]} />
        <meshBasicMaterial color="#020005" transparent opacity={0.95} fog={false} depthWrite={false} side={DoubleSide} />
      </mesh>
    </group>
  )
}
