'use client'
// BETA M301 s2 (Alex 11-29: "the torso with a shirt on over it"): the OWNER's dev skin. His keeper in the game wears the pieces
// he saved on the SCULPT BENCH (dev/keeper-body/sculpt-bench.tsx -> open/shared/sculpts.json) in place of the keeper's own torso
// (and scarf / belt, when he saved those). Everyone else is unchanged: the saved sculpts come from the owner-gated GET of
// /shimmer/save-sculpt, asked only after /api/owner says owner, so a player never even sees the 403.
// The bench's "Wear on my keeper" toggle (default on) is a device setting on his machine: WEAR_KEY.
// The fit onto the keeper's unit torso (TORSO_R wide, 0..1 tall, same transform for torso / scarf / belt) is sculpt.ts fitOf.
// M301 s3: saved SHOES = one shape in the foot's unit space (sculpt.ts shoeToFoot), worn on BOTH feet (the right through an X
// mirror) in place of the keeper's own feet, riding each foot group like the part it replaces (so the walk / run clips move them).
// M301 s4: scarf / belt / shoes are BLOBS placed by their saved TRANSFORM (sculpt.ts applyXf: local offsets -> placed), then the same
// fit (scarf / belt: the torso fit; shoes: shoeToFoot), so he wears exactly what the bench shows.
// ?sculptcheck=1 on the page = the checks' path: the keeper wears the zz-check-<piece> saves instead of his (never his keys).
import { useEffect, useState } from 'react'
import * as THREE from 'three'
import { CHECK_PREFIX, applyFit, applyOffsets, applyXf, buildPiece, fitOf, parseSculpts, shoeToFoot, xfOf, type SavedPiece, type SculptKey, type SculptPiece } from './sculpt'
import { TORSO_R } from './keeper-bodies'
import { fromStored, parseBaked, srcOf, type BakeMesh } from './sculpt-bake'

export const WEAR_KEY = 'open:sculpt-wear.v1'
const WEAR_EVENT = 'ather:sculpt-wear'
export function readWear(): boolean {
  try { return localStorage.getItem(WEAR_KEY) !== '0' } catch { return true }
}
export function writeWear(on: boolean) {
  try { localStorage.setItem(WEAR_KEY, on ? '1' : '0') } catch { /* private window: the toggle lasts the page */ }
  try { window.dispatchEvent(new CustomEvent(WEAR_EVENT, { detail: on })) } catch { /* no window */ }
}

/** the geometries a keeper wears: unit-torso space (the keeper's torso put() scales them by the dials) */
export type SculptWear = Partial<Record<SculptPiece, THREE.BufferGeometry>> & { torso: THREE.BufferGeometry
  /** M302: the FAR set (worn beyond sculpt-bake.ts FAR_M) and which pieces are baked (absent = all dense) */
  far?: SculptWear; baked?: SculptPiece[] }

/** saved offsets -> fitted geometries (null = no saved torso: nothing to wear). Pure apart from three: the unit test builds it.
 *  `prefix` = CHECK_PREFIX reads the checks' zz-check-<piece> saves instead (the ?sculptcheck=1 path). */
export function wearFrom(raw: unknown, prefix = ''): SculptWear | null {
  const parsed = parseSculpts(raw)
  const all: Partial<Record<SculptPiece, SavedPiece>> = {}
  for (const pc of ['torso', 'scarf', 'belt', 'shoes'] as const) { const s = parsed[`${prefix}${pc}` as SculptKey]; if (s) all[pc] = s }
  const t = all.torso
  if (!t || !t.offsets.length) return null
  const base = buildPiece('torso'), torsoPos = applyOffsets(base.pos, t.offsets), fit = fitOf(torsoPos, TORSO_R)
  const geo = (pc: SculptPiece, pos: Float32Array, index: Uint32Array) => {
    const g = new THREE.BufferGeometry()
    g.setAttribute('position', new THREE.BufferAttribute(applyFit(pos, fit), 3))
    g.setIndex(new THREE.BufferAttribute(index, 1))
    g.computeVertexNormals(); g.computeBoundingSphere()
    g.name = `sculpt-${pc}`
    return g
  }
  const out: SculptWear = { torso: geo('torso', torsoPos, base.index) }
  for (const pc of ['scarf', 'belt'] as const) {
    const s = all[pc]; if (!s) continue   // saved = worn (a carve, a transform, or both)
    const b = buildPiece(pc)
    out[pc] = geo(pc, applyXf(applyOffsets(b.pos, s.offsets), xfOf(pc, s)), b.index)
  }
  const sh = all.shoes
  if (sh) {   // the shoe's own fixed map onto the foot (not the torso fit)
    const b = buildPiece('shoes'), g = new THREE.BufferGeometry()
    g.setAttribute('position', new THREE.BufferAttribute(shoeToFoot(applyXf(applyOffsets(b.pos, sh.offsets), xfOf('shoes', sh))), 3))
    g.setIndex(new THREE.BufferAttribute(b.index, 1))
    g.computeVertexNormals(); g.computeBoundingSphere()
    g.name = 'sculpt-shoes'
    out.shoes = g
  }
  return out
}

/** BETA M302: the BAKED wear: each piece with a current bake (its src = the dense save's fingerprint) wears the baked NEAR mesh, and
 *  the far set wears the baked FAR mesh; a piece without one (or re-sculpted since its bake) stays dense in both. null = the bake
 *  toggle is off or nothing is baked (the dense wear stands). The baked meshes are in the piece's LOCAL space: the same transform +
 *  torso fit as the dense piece apply, so they sit exactly where the dense ones do. */
export function wearBaked(raw: unknown, bakedRaw: unknown, prefix = ''): SculptWear | null {
  const bk = parseBaked(bakedRaw), dense = wearFrom(raw, prefix)
  if (!bk.use || !dense) return null
  const parsed = parseSculpts(raw)
  const t = parsed[`${prefix}torso` as SculptKey]!
  const fit = fitOf(applyOffsets(buildPiece('torso').pos, t.offsets), TORSO_R)
  const near: SculptWear = { ...dense }, far: SculptWear = { ...dense }, baked: SculptPiece[] = []
  const geo = (pc: SculptPiece, m: BakeMesh, s: SavedPiece, lod: string) => {
    const g = new THREE.BufferGeometry()
    const placed = pc === 'torso' ? m.pos : applyXf(m.pos, xfOf(pc, s))
    g.setAttribute('position', new THREE.BufferAttribute(applyFit(placed, fit), 3))
    g.setIndex(new THREE.BufferAttribute(m.index, 1))
    g.computeVertexNormals(); g.computeBoundingSphere()
    g.name = `baked-${lod}-${pc}`
    return g
  }
  for (const pc of ['torso', 'scarf', 'belt'] as const) {
    const key = `${prefix}${pc}`, s = parsed[key as SculptKey], b = bk.pieces[key]
    if (!s || !b || b.src !== srcOf(s)) continue
    near[pc] = geo(pc, fromStored(b.near), s, 'near'); far[pc] = geo(pc, fromStored(b.far), s, 'far'); baked.push(pc)
  }
  if (!baked.length) return null
  far.baked = baked
  return { ...near, far, baked }
}

const checkMode = () => { try { return new URLSearchParams(window.location.search).get('sculptcheck') === '1' } catch { return false } }
let cache: Promise<SculptWear | null> | null = null
function loadWear(): Promise<SculptWear | null> {
  cache ??= fetch('/api/owner', { cache: 'no-store' })
    .then(r => (r.ok ? r.json() : { owner: false }) as Promise<{ owner?: boolean }>)
    .then(o => o.owner ? Promise.all([
      fetch('/shimmer/save-sculpt', { cache: 'no-store' }).then(r => r.ok ? r.json() : null),
      fetch('/shimmer/save-sculpt-baked', { cache: 'no-store' }).then(r => r.ok ? r.json() : null).catch(() => null),   // M302
    ]) : ([null, null] as [unknown, unknown]))
    .then(([j, bj]: [any, any]) => {   // eslint-disable-line @typescript-eslint/no-explicit-any
      if (!j) return null
      const pre = checkMode() ? CHECK_PREFIX : ''
      return (bj && wearBaked(j.sculpts, bj.baked, pre)) || wearFrom(j.sculpts, pre)
    })
    .catch(() => { cache = null; return null })
  return cache
}

/** the owner's worn sculpt (null for everyone else, or with the toggle off) */
export function useSculptWear(): SculptWear | null {
  const [w, setW] = useState<SculptWear | null>(null)
  const [on, setOn] = useState(false)
  useEffect(() => {
    setOn(readWear())
    const f = (e: Event) => setOn(!!(e as CustomEvent).detail)
    const st = (e: StorageEvent) => { if (e.key === WEAR_KEY) setOn(readWear()) }
    window.addEventListener(WEAR_EVENT, f); window.addEventListener('storage', st)
    return () => { window.removeEventListener(WEAR_EVENT, f); window.removeEventListener('storage', st) }
  }, [])
  useEffect(() => {
    if (!on) return
    let alive = true
    void loadWear().then(v => { if (alive) setW(v) })
    return () => { alive = false }
  }, [on])
  return on ? w : null
}
