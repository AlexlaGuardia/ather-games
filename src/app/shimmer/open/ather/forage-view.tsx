'use client'
// BETA M241: the wild forage spots, drawn + picked. Rules + save in forage.ts. A wild moonberry bush is the moonberry-bush
// model (scenery.ts BUSHES, drawn by SceneryView: page.tsx adds the woodland ones as scenery pieces); this file draws what
// changes when it is picked: the blue berries on it. A Firewort spot is a small code-drawn clump of red-orange herb that shows
// a cut stub once picked. Blockout looks (Alex judges later).
import React, { useEffect, useMemo, useState, useSyncExternalStore } from 'react'
import { loadPicks, savePicks, pickSpot, isPicked, prunePicks, SUNFRUIT_BUSH_K, type ForageSpot, type Picks } from './forage'
import { getInv, setInv } from '../shared/bag'
import { give, itemDef } from '../shared/inventory'
import { hudSay } from '../shared/hud-say'
import { forageBagFull } from './lines-30a'   // SIGNED batch 11-30a T5
import type { Prop } from '../../world/builder-props'

// ── the store (one per keeper) ────────────────────────────────────────────────────────────────────────────────────────
let picks: Picks | null = null
const subs = new Set<() => void>()
const EMPTY: Picks = {}
function current(): Picks { if (!picks) picks = typeof window === 'undefined' ? EMPTY : prunePicks(loadPicks(), Date.now()); return picks }
export const getPicks = () => current()
export function setPicks(p: Picks) { if (p === current()) return; picks = p; savePicks(p); subs.forEach(f => f()) }
export const usePicks = () => useSyncExternalStore(f => { subs.add(f); return () => { subs.delete(f) } }, current, () => EMPTY)

/** E on a spot: pick it into the bag. Returns what went in (null = still growing back, or the bag is full). */
export function pickForage(s: ForageSpot, now = Date.now()): { id: string; n: number }[] | null {
  const r = pickSpot(current(), s, now)
  if (!r) return null
  let inv = getInv(); const got: { id: string; n: number }[] = []
  for (const g of r.give) { const x = give(inv, g.id, g.n); inv = x.inv; if (g.n - x.left > 0) got.push({ id: g.id, n: g.n - x.left }) }
  if (!got.length) { hudSay(forageBagFull(FORAGE_NAME[s.kind]), 'info', 3); return null }   // the spot stays unpicked
  setInv(inv); setPicks(r.picks)
  hudSay(got.map(g => `+${g.n} ${itemDef(g.id).name}`).join(' · '), 'item', 3)
  return got
}
/** the prompt over an unpicked spot (SIGNED batch 11-30a T6: kept as built) */
const FORAGE_NAME: Readonly<Record<ForageSpot['kind'], string>> = { moonberry: 'Moonberry', firewort: 'Firewort', sunfruit: 'Sunfruit', stonemelon: 'Stonemelon', nightbead: 'Nightbead', starbloom: 'Starbloom' }   // M112: + Nightbead (prompt placeholder, @lark); M366 s2: + Starbloom
export const foragePrompt = (s: ForageSpot) => `E · pick ${FORAGE_NAME[s.kind]}`
/** the woodland bushes as scenery pieces (the model draws them; never solid) */
export const bushProps = (spots: readonly ForageSpot[]): Prop[] =>
  spots.filter(s => (s.kind === 'moonberry' && s.id.startsWith('fm:')) || (s.kind === 'sunfruit' && s.id.startsWith('fu:')))   // M261: + wild sunfruit bushes
    .map(s => ({ id: s.id, k: s.kind === 'sunfruit' ? SUNFRUIT_BUSH_K : 'bush:moonberry-bush', x: s.x, z: s.z, q: (s.x * 7.3 + s.z * 3.1) % 4, s: 1 }) as Prop)

function useNow(ms: number) { const [n, setN] = useState(() => Date.now()); useEffect(() => { const t = setInterval(() => setN(Date.now()), ms); return () => clearInterval(t) }, [ms]); return n }
const BERRY: readonly (readonly [number, number, number])[] = [[0.32, 0.42, 0.22], [-0.28, 0.48, 0.25], [0.1, 0.58, -0.3], [-0.2, 0.35, -0.38], [0.4, 0.3, -0.12], [-0.42, 0.3, 0.02], [0.05, 0.62, 0.1]]
/** M261: the sunfruit bush's golden fruit (the bush model is 0.95 tall) */
const SUN: readonly (readonly [number, number, number])[] = [[0.3, 0.72, 0.18], [-0.26, 0.78, -0.12], [0.06, 0.88, -0.28], [-0.1, 0.66, 0.34]]
/** ★ M261: THE STONEMELON PATCH, code-built in the house style of the M241 bushes (flat-shaded primitives, Lambert, a soft
 *  emissive): a low mat of broad dusty leaves on the ground with a short vine, and the melon(s) sitting in it. Picked = the
 *  leaves stay, the melons are gone until it grows back. Placeholder look (Alex judges later). */
const MELON_LEAF: readonly (readonly [number, number, number])[] = [[0.42, 0.06, 0.1], [-0.36, 0.05, 0.28], [0.05, 0.07, -0.44], [-0.3, 0.06, -0.3], [0.28, 0.05, 0.42], [0.55, 0.04, -0.3]]
const MELONS: readonly (readonly [number, number, number, number])[] = [[0.05, 0.2, 0.02, 0.26], [-0.42, 0.14, -0.02, 0.18]]
function StonemelonPatch({ picked }: { picked: boolean }) {
  return (
    <group>
      {MELON_LEAF.map(([x, y, z], i) => <mesh key={i} position={[x, y, z]} rotation={[0, i * 1.1, 0]} scale={[1, 0.28, 0.8]}><sphereGeometry args={[0.24, 6, 4]} /><meshLambertMaterial color={i % 2 ? '#5d7a3e' : '#4c6a33'} emissive="#16220c" /></mesh>)}
      <mesh position={[0.1, 0.05, 0.12]} rotation={[0, 0.7, Math.PI / 2]}><cylinderGeometry args={[0.025, 0.025, 0.9, 5]} /><meshLambertMaterial color="#6b5a2a" /></mesh>
      {!picked && MELONS.map(([x, y, z, r], i) => (
        <group key={i} position={[x, y, z]} rotation={[0, i * 0.9, 0]}>
          <mesh scale={[1.15, 0.85, 1]}><icosahedronGeometry args={[r, 1]} /><meshLambertMaterial color="#76805c" emissive="#1e2416" flatShading /></mesh>
          <mesh scale={[1.17, 0.87, 0.5]}><icosahedronGeometry args={[r, 1]} /><meshLambertMaterial color="#959d78" emissive="#1e2416" flatShading /></mesh>
        </group>))}
    </group>)
}

/** ★ M112: THE NIGHTBEAD VINE, code-built in the house style of the stonemelon patch: low creeping vines (thin runners lying
 *  on the ground, small dark leaves along them) with clusters of little deep blue-purple gel sacs (cuisine.md:41). Picked = the
 *  vines stay, the beads are gone until it grows back. Placeholder look (Alex judges later). */
const VINE: readonly (readonly [number, number, number])[] = [[0.1, 0.0, 0.9], [-0.35, 1.2, 0.75], [0.25, 2.3, 0.8], [-0.15, 3.5, 0.7], [0.3, 4.6, 0.65]]   // [offset, yaw, length]
const VINE_LEAF: readonly (readonly [number, number, number])[] = [[0.38, 0.04, 0.08], [-0.3, 0.04, 0.3], [0.1, 0.04, -0.42], [-0.42, 0.03, -0.18], [0.3, 0.03, 0.38], [-0.05, 0.05, 0.5], [0.5, 0.03, -0.25], [-0.55, 0.03, 0.05]]
const BEADS: readonly (readonly [number, number, number])[] = [[0.3, 0.07, 0.12], [0.36, 0.06, 0.2], [0.26, 0.06, 0.2], [-0.28, 0.07, -0.2], [-0.22, 0.06, -0.12], [-0.34, 0.06, -0.12], [0.06, 0.07, 0.42], [0.12, 0.06, 0.36], [-0.02, 0.06, 0.36]]
function NightbeadPatch({ picked }: { picked: boolean }) {
  return (
    <group>
      {VINE.map(([o, yaw, len], i) => <mesh key={`v${i}`} position={[Math.cos(yaw) * o, 0.025, Math.sin(yaw) * o]} rotation={[0, yaw, Math.PI / 2]}><cylinderGeometry args={[0.018, 0.018, len, 4]} /><meshLambertMaterial color="#3f5a2c" /></mesh>)}
      {VINE_LEAF.map(([x, y, z], i) => <mesh key={`l${i}`} position={[x, y, z]} rotation={[0, i * 1.3, 0]} scale={[1, 0.25, 0.7]}><sphereGeometry args={[0.11, 5, 3]} /><meshLambertMaterial color={i % 2 ? '#2f4a26' : '#3b5830'} emissive="#0c160a" /></mesh>)}
      {!picked && BEADS.map(([x, y, z], i) => <mesh key={`b${i}`} position={[x, y, z]}><sphereGeometry args={[0.04, 6, 5]} /><meshLambertMaterial color={i % 3 ? '#3b2f7a' : '#26205a'} emissive="#1b1248" /></mesh>)}
    </group>)
}

/** ★ M366 s2: A WILD STARBLOOM (canon shimmer-skilling.md:398 'Luminescent flower that glows faintly'), code-built in the same
 *  house style: a few slim leaves and, unpicked, a five-petal pale-gold flower on a short stem with a soft emissive glow. Picked =
 *  the leaves stay, the flower is gone until it grows back. Placeholder look (Alex judges later). */
const SB_LEAF: readonly (readonly [number, number])[] = [[0.0, 0.5], [2.1, 0.45], [4.2, 0.55]]
function StarbloomFlower({ picked }: { picked: boolean }) {
  return (
    <group>
      {SB_LEAF.map(([yaw, len], i) => <mesh key={`l${i}`} position={[Math.cos(yaw) * len * 0.4, 0.05, Math.sin(yaw) * len * 0.4]} rotation={[0, -yaw, 0]} scale={[len, 0.12, 0.22]}><sphereGeometry args={[0.5, 6, 3]} /><meshLambertMaterial color="#4f7a3a" emissive="#10200a" /></mesh>)}
      {!picked && <>
        <mesh position={[0, 0.22, 0]}><cylinderGeometry args={[0.015, 0.02, 0.44, 4]} /><meshLambertMaterial color="#5a8a42" /></mesh>
        {[0, 1, 2, 3, 4].map(i => { const a = i * 1.2566
          return <mesh key={`p${i}`} position={[Math.cos(a) * 0.09, 0.45, Math.sin(a) * 0.09]} rotation={[0, -a, 0.5]} scale={[1, 0.25, 0.55]}><sphereGeometry args={[0.1, 6, 4]} /><meshLambertMaterial color="#fff2a8" emissive="#a8902a" /></mesh> })}
        <mesh position={[0, 0.47, 0]}><sphereGeometry args={[0.045, 6, 5]} /><meshBasicMaterial color="#fffbe0" /></mesh>
      </>}
    </group>)
}

/** Berries on the unpicked bushes, Firewort clumps (or stubs) — only the spots within `r` m of the keeper. */
export function ForageView({ spots, ground, focus, r = 70 }: { spots: readonly ForageSpot[]; ground: (x: number, z: number) => number; focus: React.MutableRefObject<{ x: number; z: number }>; r?: number }) {
  const p = usePicks(), now = useNow(5000), [tick, setTick] = useState(0)
  useEffect(() => { const t = setInterval(() => setTick(k => k + 1), 2000); return () => clearInterval(t) }, [])
  const near = useMemo(() => { const f = focus.current; return spots.filter(s => Math.abs(s.x - f.x) < r && Math.abs(s.z - f.z) < r) }, [spots, focus, r, tick])   // eslint-disable-line react-hooks/exhaustive-deps
  return (
    <group name="forage">
      {near.map(s => {
        const y = ground(s.x, s.z); if (!Number.isFinite(y)) return null
        const picked = isPicked(p, s.id, now)
        if (s.kind === 'stonemelon') return <group key={s.id} position={[s.x, y, s.z]} userData={{ forage: s.id, picked }}><StonemelonPatch picked={picked} /></group>   // M261
        if (s.kind === 'nightbead') return <group key={s.id} position={[s.x, y, s.z]} rotation={[0, (s.x * 1.7 + s.z) % 6.28, 0]} userData={{ forage: s.id, picked }}><NightbeadPatch picked={picked} /></group>   // M112
        if (s.kind === 'starbloom') return <group key={s.id} position={[s.x, y, s.z]} userData={{ forage: s.id, picked }}><StarbloomFlower picked={picked} /></group>   // M366 s2
        if (s.kind === 'sunfruit') return picked ? null : (   // M261: the golden fruit on a wild sunfruit bush
          <group key={s.id} position={[s.x, y, s.z]} userData={{ forage: s.id }}>
            {SUN.map(([x, yy, z], i) => <mesh key={i} position={[x, yy, z]}><sphereGeometry args={[0.09, 7, 6]} /><meshLambertMaterial color="#f0c94a" emissive="#8a5f10" /></mesh>)}
          </group>)
        if (s.kind === 'moonberry') return picked ? null : (
          <group key={s.id} position={[s.x, y, s.z]} userData={{ forage: s.id }}>
            {BERRY.map(([x, yy, z], i) => <mesh key={i} position={[x, yy, z]}><sphereGeometry args={[0.055, 6, 5]} /><meshLambertMaterial color="#4f7fe0" emissive="#1d3a8a" /></mesh>)}
          </group>)
        return (
          <group key={s.id} position={[s.x, y, s.z]} userData={{ forage: s.id, picked }}>
            {picked
              ? <mesh position={[0, 0.04, 0]}><cylinderGeometry args={[0.1, 0.12, 0.08, 6]} /><meshLambertMaterial color="#6b7a3a" /></mesh>
              : [0, 1, 2, 3, 4].map(i => { const a = i * 1.257, d = i ? 0.12 : 0, h = 0.35 + (i % 2) * 0.12
                return <mesh key={i} position={[Math.cos(a) * d, h / 2, Math.sin(a) * d]}><coneGeometry args={[0.06, h, 5]} /><meshLambertMaterial color={i % 2 ? '#e8552e' : '#c9401f'} emissive="#5a1a08" /></mesh> })}
          </group>)
      })}
    </group>
  )
}
