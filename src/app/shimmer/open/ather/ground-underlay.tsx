'use client'
// BETA M193 BACKSTOP (12-06). Three crack hunts found the garden ground exact on the box's software renderer, yet Alex's GPU
// (Intel UHD 630, ANGLE D3D11, MSAA) shows pale sky-blue dashed lines across the grass at mid-distance and grazing angles: a
// sub-pixel rasteriser pinhole along a shared edge lets the ray through, and what lies behind the ground there is the cloud
// sea 56 m down, fogged to the horizon colour = pale sky blue. So instead of a fourth hunt the ground gets a BACKSTOP: a copy
// of its walkable top, dropped UNDERLAY_DROP below it, grass-toned. A ray through any seam at a grazing angle travels on
// metres under the surface before it reaches the underlay, so it lands on the underlay's solid interior, never on the
// underlay's own (coincident) seam. One mesh per ground mesh (the own island, the meadow, each mate's island): a lone
// garden adds ONE draw. A runtime layer: the sculpt / plot heights are never written.
import { useEffect, useMemo } from 'react'
import * as THREE from 'three'
import { P } from './palette'
import { SEAM_DEBUG, SEAM_MAGENTA } from '../shared/seam-debug'

/** metres under the surface: deep enough that depth precision at 100 m never z-fights it (~2 mm there), shallow enough that
 *  a grazing ray through a seam meets it within a few metres, still inside the same patch of meadow. */
export const UNDERLAY_DROP = 0.12
/** a face counts as walkable top (not an edge skirt hanging into the cloud) when |normal.y| is at least this */
export const TOP_MIN_NY = 0.3

/** The underlay of a ground geometry: every top triangle (skirts dropped), lowered by `drop`, one colour, normals up. Reads
 *  the FINAL geometry (after a place bake or a builder lift), so it follows whatever the ground is. */
export function underlayGeometry(src: THREE.BufferGeometry, drop = UNDERLAY_DROP): THREE.BufferGeometry {
  const p = src.getAttribute('position') as THREE.BufferAttribute, idx = src.getIndex()
  const n = idx ? idx.count : p.count, at = (k: number) => (idx ? idx.getX(k) : k)
  const out: number[] = []
  for (let t = 0; t + 2 < n; t += 3) {
    const a = at(t), b = at(t + 1), c = at(t + 2)
    const ax = p.getX(a), ay = p.getY(a), az = p.getZ(a), bx = p.getX(b), by = p.getY(b), bz = p.getZ(b), cx = p.getX(c), cy = p.getY(c), cz = p.getZ(c)
    const e1x = bx - ax, e1y = by - ay, e1z = bz - az, e2x = cx - ax, e2y = cy - ay, e2z = cz - az
    const nx = e1y * e2z - e1z * e2y, ny = e1z * e2x - e1x * e2z, nz = e1x * e2y - e1y * e2x, len = Math.hypot(nx, ny, nz)
    if (len === 0 || Math.abs(ny) / len < TOP_MIN_NY) continue
    out.push(ax, ay - drop, az, bx, by - drop, bz, cx, cy - drop, cz)
  }
  const g = new THREE.BufferGeometry()
  g.setAttribute('position', new THREE.Float32BufferAttribute(out, 3))
  g.computeVertexNormals(); g.computeBoundingSphere()
  return g
}

// one material for every underlay, built once (the render-audit rule). Lambert so it darkens with the hour like the grass;
// DoubleSide so a ray that meets it from below (past a crest) still stops on it. Debug: flat magenta, unlit.
let MAT: THREE.Material | null = null
function underlayMaterial(): THREE.Material {
  if (!MAT) MAT = SEAM_DEBUG ? new THREE.MeshBasicMaterial({ color: SEAM_MAGENTA, side: THREE.DoubleSide, fog: false })
    : new THREE.MeshLambertMaterial({ color: new THREE.Color(P.grass).multiplyScalar(0.92), side: THREE.DoubleSide })
  return MAT
}
const UNDERLAY_TAG = { groundUnderlay: true }   // the M193 check reads the meshes tagged so
const noRay = () => {}                           // never a raycast hit: the ground above is the ground

/** BETA M492 off switch: `?underlay=0` drops every underlay (the white-screen hunt's A/B). Default stays on. */
export function underlayOn(search = typeof location === 'undefined' ? '' : location.search): boolean {
  return new URLSearchParams(search).get('underlay') !== '0'
}
const UNDERLAY_ON = underlayOn()

export function GroundUnderlay({ of }: { of: THREE.BufferGeometry }) {
  const geo = useMemo(() => (UNDERLAY_ON ? underlayGeometry(of) : null), [of])
  useEffect(() => () => geo?.dispose(), [geo])
  if (!geo) return null
  return <mesh geometry={geo} material={underlayMaterial()} userData={UNDERLAY_TAG} raycast={noRay} />
}
