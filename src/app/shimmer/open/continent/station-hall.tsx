'use client'
// ── THE TRAVELERS STATION, WALK-IN (BETA M423): the hall cut into the hill (station-cut.ts lays the cut + the layout) ──
// Draws the hall (floor, walls with the front door gap and a side door onto the course strip, a roof with a skylight slot,
// the counter), the stone retaining walls along the cut, and registers them with the walker (foot-extras.ts) and the
// courser. E at the counter talks to Veyra (the page's openDoor('front:station'), the same door the street step opens).
import { useEffect, useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import { setFootExtra } from '../foot-extras'
import type { OBox } from '../foot-solids'
import { hudSay } from '../shared/game-hud'
import { hallBoxes, hallGround, atCounter, toW, HALL_H, HALL_WALL, type StationCut } from './station-cut'
import { courseOBoxes } from './station-course'
import { COUNTER_PROMPT } from '../shared/station-course-lines'

/** M432 s6: the keeper stands at Veyra's counter this frame (the hall is drawn before the street doors, so MarketView reads it the
 *  same frame and keeps the Station's own front door from saying 'Travelers Station · E to go in' over the counter's prompt) */
let counterLive = false
export const atVeyraCounter = () => counterLive

const STONE = '#b8ab94', STONE_DARK = '#8f8472', FLOOR = '#9c8466', ROOF = '#6b4a36', COUNTER = '#7a5636', CUT_WALL = '#a39883'

function BoxMesh({ b, color }: { b: OBox; color: string }) {
  return (
    <mesh position={[b.cx, (b.y0 + b.y1) / 2, b.cz]} rotation-y={Math.atan2(-b.uz, b.ux)}>
      <boxGeometry args={[b.hu * 2, b.y1 - b.y0, b.hv * 2]} />
      <meshLambertMaterial color={color} flatShading />
    </mesh>
  )
}

export function StationHall({ cut, enabled, onOpen, onReach, hurdles, focus }: {
  cut: StationCut
  /** the walker (feet) on foot, the courser otherwise */
  focus: React.MutableRefObject<{ x: number; y: number; z: number }>
  /** on foot and no menu over the world */
  enabled: boolean
  onOpen: (key: string) => void
  /** the counter in reach changed (the page's E chip) */
  onReach?: (label: string | null) => void
  /** act 1: the course's hurdle stands (and blocks) */
  hurdles: boolean
}) {
  const F = cut.frame
  const boxes = useMemo(() => hallBoxes(F), [F])
  const hurdle = useMemo(() => (hurdles ? courseOBoxes(cut.course, () => F.level) : []), [hurdles, cut.course, F.level])
  useEffect(() => {
    const solid = [...boxes, ...cut.walls, ...hurdle], car = [...boxes, ...cut.walls]
    setFootExtra('station-hall', { ground: hallGround(F), boxes: () => solid, carGround: hallGround(F), carBoxes: () => car })
    return () => setFootExtra('station-hall', null)
  }, [F, boxes, cut.walls, hurdle])
  // the roof: two slabs either side of a skylight slot along the hall (the hall is lit by the sky, no lamp to pay for)
  const roof = useMemo(() => {
    const y = F.floor + HALL_H, hw = F.w / 2 + 0.4, hd = F.d / 2 + 0.4, slot = 1.2
    const half = (hd - slot / 2) / 2
    return [-1, 1].map(sg => { const [cx, cz] = toW(F, 0, sg * (slot / 2 + half)); return { cx, cz, ux: F.ax, uz: F.az, vx: -F.fx, vz: -F.fz, hu: hw, hv: half, y0: y, y1: y + 0.35 } as OBox })
  }, [F])
  const floor = useMemo<OBox>(() => ({ cx: F.x, cz: F.z, ux: F.ax, uz: F.az, vx: -F.fx, vz: -F.fz, hu: F.w / 2 - HALL_WALL / 2, hv: F.d / 2 - HALL_WALL / 2, y0: F.level - 0.6, y1: F.floor }), [F])

  // E at the counter (the keeper on foot inside the hall, in front of it)
  const reach = useRef(false)
  const enabledRef = useRef(enabled); enabledRef.current = enabled
  useEffect(() => {
    const k = (e: KeyboardEvent) => { if (e.code === 'KeyE' && !e.repeat && enabledRef.current && reach.current) onOpen('front:station') }
    window.addEventListener('keydown', k); return () => window.removeEventListener('keydown', k)
  }, [onOpen])
  useEffect(() => () => { onReach?.(null); counterLive = false }, [onReach])
  useFrame(() => {
    const p = focus.current   // the walker's feet (the camera may sit on a rig)
    const r = enabledRef.current && Math.abs(p.y - F.floor) < 1.5 && atCounter(F, p.x, p.z)
    counterLive = r
    if (r !== reach.current) {
      reach.current = r
      onReach?.(r ? 'talk' : null)
      if (r) hudSay(COUNTER_PROMPT, 'item')   // M432 s6: lark 12-09a (g) SIGNED
    }
  })
  useEffect(() => { (window as unknown as { __hall?: unknown }).__hall = { frame: () => F, walls: () => cut.walls.length, moved: () => cut.moved, reach: () => reach.current, dbg: () => ({ at: { ...focus.current }, enabled: enabledRef.current, counter: atCounter(F, focus.current.x, focus.current.z) }) } }, [F, cut, focus])

  return (
    <group>
      <BoxMesh b={floor} color={FLOOR} />
      {boxes.slice(0, -1).map((b, i) => <BoxMesh key={`w${i}`} b={b} color={STONE} />)}
      <BoxMesh b={boxes[boxes.length - 1]} color={COUNTER} />
      {roof.map((b, i) => <BoxMesh key={`r${i}`} b={b} color={ROOF} />)}
      {cut.walls.map((b, i) => <BoxMesh key={`c${i}`} b={b} color={i % 3 ? CUT_WALL : STONE_DARK} />)}
    </group>
  )
}
