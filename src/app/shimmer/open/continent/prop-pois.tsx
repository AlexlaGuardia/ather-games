'use client'
// ── BETA M335 s1: PROPS AS POI ON THE NYX CONTINENT. A placed piece with a role (world/prop-roles.ts: s1 = a cash register with its shop)
// is an E point, run the way the published zones' doors are (nyx-zones.tsx: the crosshair's capsule, the 'E · <name>' message line on
// reach, E on the window's keydown). E hands the role's deed to the page (`zone:<shop>` = that storefront's ShopPanel); walking off
// closes it again. Draws nothing: the piece itself is the placed scenery (SceneryView).
import { useEffect, useMemo, useRef } from 'react'
import { useFrame, useThree } from '@react-three/fiber'
import * as THREE from 'three'
import { aimPick } from '../shared/aim-pick'
import { hudSay } from '../shared/game-hud'
import { propPois, poiPrompt, type PropPoi } from '../../world/prop-roles'
import type { PlacedProp } from '../ather/scenery'

const dirV = new THREE.Vector3()
/** the open panel closes when you walk this far from the piece (the zones' WALK_OFF) */
const WALK_OFF = 8

export function PropPois({ items, enabled, open, onOpen, onReach, onWalkOff }: {
  /** the placed pieces, stood on the ground (sceneryPlaced) */
  items: readonly PlacedProp[]
  /** on foot and no menu over the world (MarketView's own gate) */
  enabled: boolean
  /** the page's open deed: the one this opened closes when you walk off */
  open: string | null
  onOpen: (deed: string) => void
  onReach?: (u: PropPoi | null) => void
  onWalkOff?: () => void
}) {
  const { camera } = useThree()
  const pois = useMemo<(PropPoi & { y: number })[]>(() => { const y = new Map(items.map(p => [p.id, p.y]))
    return propPois(items).flatMap(p => { const g = y.get(p.id); return g !== undefined && Number.isFinite(g) ? [{ ...p, y: g }] : [] }) }, [items])
  type Poi = PropPoi & { y: number }
  const reach = useRef<Poi | null>(null)
  const opened = useRef<{ p: Poi; deed: string } | null>(null)
  const enabledRef = useRef(enabled); enabledRef.current = enabled
  const openRef = useRef(open); openRef.current = open
  useEffect(() => {
    const k = (e: KeyboardEvent) => {
      const p = reach.current
      if (e.code !== 'KeyE' || e.repeat || !enabledRef.current || !p) return
      opened.current = { p, deed: p.open }; onOpen(p.open)
    }
    window.addEventListener('keydown', k); return () => window.removeEventListener('keydown', k)
  }, [onOpen])
  // probe for scripted checks (scripts/m335-register-check.mts): the E points and the one in reach
  useEffect(() => {
    const w = window as unknown as { __propPois?: unknown }
    w.__propPois = { pois: () => pois, reach: () => reach.current }
    return () => { delete w.__propPois }
  }, [pois])
  useFrame(() => {
    const c = camera.position, o = opened.current
    if (o && Math.hypot(c.x - o.p.x, c.z - o.p.z) > WALK_OFF) { opened.current = null; if (openRef.current === o.deed) onWalkOff?.() }
    let hit: Poi | null = null
    if (enabledRef.current && pois.length) {
      const cands = pois.flatMap(p => (Math.abs(c.y - 1.6 - p.y) < 2.5 ? [{ x: p.x, z: p.z, y0: p.y - 0.2, y1: p.y + 1.5 * p.s, r: 0.75 * p.s, item: p }] : []))
      const v = camera.getWorldDirection(dirV)
      hit = aimPick(cands, c, { x: v.x, y: v.y, z: v.z })
    }
    if (hit !== reach.current) {
      reach.current = hit
      onReach?.(hit)
      if (hit) hudSay(poiPrompt(hit), 'item')
    }
  })
  return null
}
