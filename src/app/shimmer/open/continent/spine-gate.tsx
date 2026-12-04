'use client'
// ── ACT 4 OF THE SPINE: THE RUNE HOLD GATE (BETA M402 s4). Ruling (athernyx af389ff): the Rune Hold gate is the square's Ather gate,
// a travelers' shortcut between towns; the KEEPER'S BLOOD opens it, into the Moonwell Glade (why Greg is surprised, T11).
// Drawn only for a keeper on the spine (?spine=1) from act 4 (shared/spine.ts gateOpens). On foot within GATE_REACH of the
// square's gate spot (the s3 'rune-gate' marker spot): the prompt; E = through: /shimmer/open/ather?spinegate=1 (the Ather page
// lands the keeper in the Glade, records glade:arrive, and Greg's T11 opens). Off the spine nothing here mounts.
// GRAYBOX: no gate model on the square yet (the marker's '!' stands on it); the ring below is Jin's stand-in for Alex's call.
import { useEffect, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import type * as THREE from 'three'
import { gateOpens } from '../shared/spine'
import { getSpine } from '../shared/spine-store'
import { GATE_PROMPT } from '../shared/spine-gate-lines'
/** the E-prompt row while the keeper stands in the gate (continent/page.tsx prompts) */
export const GATE_E = `E · ${GATE_PROMPT}`

/** how near (m) the gate's spot E works */
export const GATE_REACH = 6
export const GATE_URL = '/shimmer/open/ather?spinegate=1'

export function SpineGate({ at, groundY, focus, enabled, onReach }: { at: { x: number; z: number }; groundY: number; focus: React.RefObject<THREE.Vector3>; enabled: boolean; onReach?: (near: boolean) => void }) {
  const onReachRef = useRef(onReach); onReachRef.current = onReach
  const enabledRef = useRef(enabled); enabledRef.current = enabled
  const near = useRef(false)
  const step = () => {
    if (!gateOpens(getSpine())) return
    window.location.href = GATE_URL
  }
  useEffect(() => {
    const k = (e: KeyboardEvent) => { if (e.code === 'KeyE' && !e.repeat && enabledRef.current && near.current) step() }
    window.addEventListener('keydown', k); return () => window.removeEventListener('keydown', k)
  }, [])
  useEffect(() => {   // probe for scripted checks (scripts/m402-s4-gate-check.mts): READ only
    const w = window as unknown as { __spineGate?: unknown }
    w.__spineGate = { at: () => ({ ...at, y: groundY }), near: () => near.current, reach: GATE_REACH }
    return () => { delete w.__spineGate }
  }, [at, groundY])
  useFrame(() => {
    const c = focus.current
    const n = !!c && enabledRef.current && gateOpens(getSpine()) && Math.hypot(c.x - at.x, c.z - at.z) <= GATE_REACH
    // M402 s8: the prompt is the page's E-prompt row while in reach (it was an 8 s caption: it faded while the keeper stood there)
    if (n !== near.current) { near.current = n; onReachRef.current?.(n) }
  })
  return (
    <mesh position={[at.x, groundY + 0.05, at.z]} rotation={[-Math.PI / 2, 0, 0]}>
      <ringGeometry args={[GATE_REACH - 0.6, GATE_REACH, 48]} />
      <meshBasicMaterial color="#9fe6c8" transparent opacity={0.55} toneMapped={false} />
    </mesh>
  )
}
