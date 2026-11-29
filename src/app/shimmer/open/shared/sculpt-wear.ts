'use client'
// BETA M301 s2 (Alex 11-29: "the torso with a shirt on over it"): the OWNER's dev skin. His keeper in the game wears the pieces
// he saved on the SCULPT BENCH (dev/keeper-body/sculpt-bench.tsx -> open/shared/sculpts.json) in place of the keeper's own torso
// (and scarf / belt, when he saved those). Everyone else is unchanged: the saved sculpts come from the owner-gated GET of
// /shimmer/save-sculpt, asked only after /api/owner says owner, so a player never even sees the 403.
// The bench's "Wear on my keeper" toggle (default on) is a device setting on his machine: WEAR_KEY.
// The fit onto the keeper's unit torso (TORSO_R wide, 0..1 tall, same transform for all three pieces) is sculpt.ts fitOf.
import { useEffect, useState } from 'react'
import * as THREE from 'three'
import { applyFit, applyOffsets, buildPiece, fitOf, parseSculpts, type SculptPiece } from './sculpt'
import { TORSO_R } from './keeper-bodies'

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
export type SculptWear = Partial<Record<SculptPiece, THREE.BufferGeometry>> & { torso: THREE.BufferGeometry }

/** saved offsets -> fitted geometries (null = no saved torso: nothing to wear). Pure apart from three: the unit test builds it. */
export function wearFrom(raw: unknown): SculptWear | null {
  const all = parseSculpts(raw)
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
    const s = all[pc]; if (!s || !s.offsets.length) continue
    const b = buildPiece(pc)
    out[pc] = geo(pc, applyOffsets(b.pos, s.offsets), b.index)
  }
  return out
}

let cache: Promise<SculptWear | null> | null = null
function loadWear(): Promise<SculptWear | null> {
  cache ??= fetch('/api/owner', { cache: 'no-store' })
    .then(r => (r.ok ? r.json() : { owner: false }) as Promise<{ owner?: boolean }>)
    .then(o => o.owner ? fetch('/shimmer/save-sculpt', { cache: 'no-store' }).then(r => r.ok ? r.json() : null) : null)
    .then(j => (j ? wearFrom(j.sculpts) : null))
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
