'use client'
// ── M535 s3: Hollis's shopfront, drawn (layout + why: hollis-shop.ts). The sign = the business kit's name board on two timber posts,
// the counter = a gauge, a coil and a pair of gears on his register desk. Dead grey + brass, no lights. Mounted by DoorFolk only
// while Hollis himself is drawn (so it follows his door: hidden with him, culled with him).
import { useEffect, useMemo } from 'react'
import { setBangClear } from '../shared/quest-bang'
import { Board } from '../business/business-dress'
import { doorByKey } from '../business/doors'
import { foundationCached, nyxPadsOn } from '../../world/nyx-foundations'
import { nyxClearOn } from '../../world/nyx-clear'
import type { Region } from '../region'
import { HOLLIS_DOOR } from './door-folk'
import { HOLLIS_SIGN_TEXT, SIGN_W, STEP_W, STEP_D, hollisShopOn, hollisShopAtDoor, signCorners, signClearOf, type HollisShopLayout, type V3 } from './hollis-shop'

const POST = '#5a3d26', IRON = '#55534e', GREY = '#7d7b76', BRASS = '#b08a46', COPPER = '#a0603a', FACE = '#e8dfc8', INK = '#2a221b'

const Lam = ({ c }: { c: string }) => <meshLambertMaterial color={c} flatShading />

/** a pressure gauge on a squat iron foot: brass rim, pale face, one needle (its face to the street) */
function Gauge() {
  return (
    <group>
      <mesh position={[0, 0.05, 0]}><boxGeometry args={[0.16, 0.1, 0.12]} /><Lam c={IRON} /></mesh>
      <mesh position={[0, 0.24, 0]} rotation-x={Math.PI / 2}><cylinderGeometry args={[0.15, 0.15, 0.08, 18]} /><Lam c={BRASS} /></mesh>
      <mesh position={[0, 0.24, 0.041]}><circleGeometry args={[0.125, 18]} /><meshLambertMaterial color={FACE} /></mesh>
      <mesh position={[0.03, 0.27, 0.045]} rotation-z={-0.8}><boxGeometry args={[0.016, 0.11, 0.004]} /><meshBasicMaterial color={INK} /></mesh>
      <mesh position={[0.15, 0.24, 0]} rotation-z={Math.PI / 2}><cylinderGeometry args={[0.025, 0.025, 0.08, 8]} /><Lam c={BRASS} /></mesh>
    </group>
  )
}

/** a wound coil: copper turns round an iron core, standing on end */
function Coil() {
  return (
    <group>
      <mesh position={[0, 0.17, 0]}><cylinderGeometry args={[0.045, 0.045, 0.34, 10]} /><Lam c={IRON} /></mesh>
      {[0.06, 0.12, 0.18, 0.24, 0.3].map(y => (
        <mesh key={y} position={[0, y, 0]} rotation-x={Math.PI / 2}><torusGeometry args={[0.085, 0.024, 6, 16]} /><Lam c={COPPER} /></mesh>
      ))}
    </group>
  )
}

/** one toothed gear lying flat (r = pitch radius) */
function Gear({ r, at, turn = 0 }: { r: number; at: V3; turn?: number }) {
  const n = Math.max(8, Math.round(r * 60))
  return (
    <group position={at} rotation-y={turn}>
      <mesh><cylinderGeometry args={[r, r, 0.05, 20]} /><Lam c={GREY} /></mesh>
      <mesh position={[0, 0.03, 0]}><cylinderGeometry args={[r * 0.3, r * 0.3, 0.02, 10]} /><Lam c={BRASS} /></mesh>
      {Array.from({ length: n }, (_, i) => { const a = (i / n) * Math.PI * 2
        return <mesh key={i} position={[Math.cos(a) * (r + 0.02), 0, Math.sin(a) * (r + 0.02)]} rotation-y={-a}><boxGeometry args={[0.05, 0.05, 0.035]} /><Lam c={GREY} /></mesh> })}
    </group>
  )
}

function Part({ kind }: { kind: HollisShopLayout['parts'][number]['kind'] }) {
  if (kind === 'gauge') return <Gauge />
  if (kind === 'coil') return <Coil />
  return <group><Gear r={0.16} at={[0, 0.025, 0]} /><Gear r={0.1} at={[0.27, 0.025, 0.02]} turn={0.3} /><Gear r={0.08} at={[0.06, 0.075, -0.02]} turn={0.7} /></group>
}

export function HollisShop({ R }: { R: Region }) {
  const lay = useMemo(() => {
    const d = doorByKey(R, HOLLIS_DOOR)
    if (!d) return null
    const f = nyxClearOn() && nyxPadsOn() ? foundationCached(d, R.heightAt) : null
    return (f && hollisShopOn(f)) || hollisShopAtDoor(d)
  }, [R])
  // M535 s7 (Alex look 12-11): the act-4 '!' over Hollis rides over this board's top (its frame's top edge), never on its words
  useEffect(() => {
    if (!lay) return
    setBangClear(HOLLIS_DOOR, signClearOf(lay.sign))
    return () => setBangClear(HOLLIS_DOOR, null)
  }, [lay])
  if (typeof window !== 'undefined') (window as unknown as { __hollisShop?: unknown }).__hollisShop = lay ? { text: HOLLIS_SIGN_TEXT, sign: lay.sign.at, signCorners: signCorners(lay.sign), parts: lay.parts.map(p => p.kind), counter: lay.counter, stand: lay.stand?.at ?? null } : null
  if (!lay) return null
  return (
    <group>
      <group position={lay.sign.at} rotation-y={lay.sign.rotY}>
        <mesh position={[0, 0, -0.03]}><boxGeometry args={[SIGN_W + 0.16, SIGN_W * 0.3125 + 0.16, 0.05]} /><Lam c={POST} /></mesh>
        <Board text={HOLLIS_SIGN_TEXT} at={[0, 0, 0]} w={SIGN_W} />
      </group>
      {lay.posts.map((p, i) => (
        <mesh key={i} position={[p.at[0], p.at[1] + p.h / 2, p.at[2]]} rotation-y={lay.sign.rotY}><boxGeometry args={[0.14, p.h, 0.14]} /><Lam c={POST} /></mesh>
      ))}
      {lay.step && (   /* M535 s4: the low wooden step he stands on behind the counter (his casing rests on the counter top) */
        <mesh position={[lay.step.at[0], lay.step.at[1] + lay.step.h / 2 - 0.05, lay.step.at[2]]} rotation-y={lay.sign.rotY}><boxGeometry args={[STEP_W, lay.step.h + 0.1, STEP_D]} /><Lam c={POST} /></mesh>
      )}
      {lay.parts.map(p => (
        <group key={p.kind} position={p.at} rotation-y={lay.sign.rotY}><Part kind={p.kind} /></group>
      ))}
    </group>
  )
}
