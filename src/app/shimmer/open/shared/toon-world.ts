// ── BETA M286 s3: ONE MATERIAL STYLE, the try-out (a look call, owner-only, default OFF) ─────────────────────────────────────
// The world's lit materials are mixed (Lambert / Standard / Phong / Toon), so things react to the same light differently. The
// proposal is to converge on Toon (the folk / Moglin 3-step folkRamp). This module swaps, at runtime, every lit Lambert /
// Standard / Phong material in a scene for a MeshToonMaterial on the shared ramp, so Alex can judge the look before anything
// is rebuilt by hand. Nothing here runs unless the owner opens the page with ?toon=1 (toon-world-view.ts).
// What a swap keeps: colour, map, vertex colours (the M286 s2 baked AO lives there), instance colours (automatic), emissive +
// its intensity + map (the living glow), opacity / transparency / side / alpha test / depth flags / fog, flat shading, normal
// and bump maps, userData (the ground tag the sun shadow reads), and the source's shader patch (onBeforeCompile +
// customProgramCacheKey: every patch in /shimmer/open hooks chunks the toon shader shares: common, begin_vertex,
// project_vertex, color_fragment, emissivemap_fragment, beginnormal_vertex).
// What is never swapped: Toon (spirits, folk, Moglin figures: already the style), Basic / Shader / Points / Line materials
// (unlit or own shader), and water (userData.water: its own shading), plus anything tagged userData.toonKeep.
// Code that holds the SOURCE material and animates it (a glow pulse, a fade) keeps working: syncToon copies the moving
// fields across every frame while the flag is on.
import * as THREE from 'three'

export type LitSource = THREE.MeshLambertMaterial | THREE.MeshStandardMaterial | THREE.MeshPhongMaterial
const PROTO_OBC = THREE.Material.prototype.onBeforeCompile
const PROTO_KEY = THREE.Material.prototype.customProgramCacheKey

/** the URL ask: ?toon=1 (the view still gates it on the owner) */
export function toonAsked(search: string): boolean {
  try { return new URLSearchParams(search).get('toon') === '1' } catch { return false }
}

/** true for a material the try-out swaps */
export function toonSwappable(m: THREE.Material | null | undefined): m is LitSource {
  if (!m) return false
  const a = m as THREE.MeshLambertMaterial & { isMeshStandardMaterial?: boolean; isMeshPhongMaterial?: boolean }
  if (!(a.isMeshLambertMaterial || a.isMeshStandardMaterial || a.isMeshPhongMaterial)) return false
  if (m.userData?.water || m.userData?.toonKeep) return false
  return true
}

/** the toon twin of a lit material (fields copied once; syncToon keeps the moving ones in step) */
export function makeToon(src: LitSource, ramp: THREE.Texture): THREE.MeshToonMaterial {
  const s = src as THREE.MeshLambertMaterial & Partial<THREE.MeshStandardMaterial>
  const t = new THREE.MeshToonMaterial({ gradientMap: ramp })
  t.name = src.name ? `${src.name}~toon` : 'toon'
  t.color.copy(s.color); t.map = s.map ?? null; t.vertexColors = s.vertexColors
  t.emissive.copy(s.emissive); t.emissiveIntensity = s.emissiveIntensity; t.emissiveMap = s.emissiveMap ?? null
  t.alphaMap = s.alphaMap ?? null; t.aoMap = s.aoMap ?? null; t.aoMapIntensity = s.aoMapIntensity ?? 1
  t.lightMap = s.lightMap ?? null; t.lightMapIntensity = s.lightMapIntensity ?? 1
  t.normalMap = s.normalMap ?? null; if (s.normalScale) t.normalScale.copy(s.normalScale)
  t.bumpMap = s.bumpMap ?? null; t.bumpScale = s.bumpScale ?? 1
  t.displacementMap = s.displacementMap ?? null; t.displacementScale = s.displacementScale ?? 1; t.displacementBias = s.displacementBias ?? 0
  t.wireframe = s.wireframe; t.fog = s.fog
  ;(t as unknown as { flatShading: boolean }).flatShading = !!(s as { flatShading?: boolean }).flatShading
  t.transparent = src.transparent; t.opacity = src.opacity; t.alphaTest = src.alphaTest; t.side = src.side; t.shadowSide = src.shadowSide
  t.depthWrite = src.depthWrite; t.depthTest = src.depthTest; t.colorWrite = src.colorWrite; t.blending = src.blending
  t.polygonOffset = src.polygonOffset; t.polygonOffsetFactor = src.polygonOffsetFactor; t.polygonOffsetUnits = src.polygonOffsetUnits
  t.toneMapped = src.toneMapped; t.visible = src.visible; t.alphaToCoverage = src.alphaToCoverage; t.dithering = src.dithering
  t.premultipliedAlpha = src.premultipliedAlpha; t.clippingPlanes = src.clippingPlanes; t.clipShadows = src.clipShadows
  t.userData = { ...src.userData, toonOf: src.uuid }
  if (src.onBeforeCompile !== PROTO_OBC) {
    t.onBeforeCompile = src.onBeforeCompile
    // a patched program needs its own cache key; prefixed so the toon program never collides with the lit one
    if (src.customProgramCacheKey !== PROTO_KEY) { const k = src.customProgramCacheKey.bind(src); t.customProgramCacheKey = () => `toon:${k()}` }
  }
  return t
}

/** what syncToon last saw on a source: only a CHANGE on the source is copied, so code that animates the twin itself (through
 *  mesh.material) is not overwritten every frame */
export interface SeenSrc { color: THREE.Color; emissive: THREE.Color; ei: number; op: number; vis: boolean; map: THREE.Texture | null; tr: boolean }
export function seenOf(src: LitSource): SeenSrc {
  const s = src as THREE.MeshLambertMaterial
  return { color: s.color.clone(), emissive: s.emissive.clone(), ei: s.emissiveIntensity, op: src.opacity, vis: src.visible, map: s.map ?? null, tr: src.transparent }
}
/** copy the fields code animates on the source (glow pulses, fades, tints) onto its twin, when the source moved; cheap enough every frame */
export function syncToon(src: LitSource, t: THREE.MeshToonMaterial, seen: SeenSrc): void {
  const s = src as THREE.MeshLambertMaterial
  if (!seen.color.equals(s.color)) { seen.color.copy(s.color); t.color.copy(s.color) }
  if (!seen.emissive.equals(s.emissive)) { seen.emissive.copy(s.emissive); t.emissive.copy(s.emissive) }
  if (seen.ei !== s.emissiveIntensity) { seen.ei = s.emissiveIntensity; t.emissiveIntensity = s.emissiveIntensity }
  if (seen.op !== src.opacity) { seen.op = src.opacity; t.opacity = src.opacity }
  if (seen.vis !== src.visible) { seen.vis = src.visible; t.visible = src.visible }
  if (seen.map !== (s.map ?? null)) { seen.map = s.map ?? null; t.map = seen.map; t.needsUpdate = true }
  if (seen.tr !== src.transparent) { seen.tr = src.transparent; t.transparent = src.transparent; t.needsUpdate = true }
}

export interface ToonState {
  ramp: THREE.Texture
  twins: Map<LitSource, THREE.MeshToonMaterial>
  seen: Map<LitSource, SeenSrc>
  /** per mesh, the source materials it carried (so a re-assigned material is noticed and the probe can count) */
  meshes: WeakSet<THREE.Mesh>
}
export function newToonState(ramp: THREE.Texture): ToonState { return { ramp, twins: new Map(), seen: new Map(), meshes: new WeakSet() } }

function twinOf(st: ToonState, src: LitSource): THREE.MeshToonMaterial {
  let t = st.twins.get(src)
  if (!t) {
    const made = makeToon(src, st.ramp); t = made
    st.twins.set(src, made); st.seen.set(src, seenOf(src))
    // the source's owner disposes it on unmount: the twin goes with it
    const gone = () => { src.removeEventListener('dispose', gone); st.twins.delete(src); st.seen.delete(src); made.dispose() }
    src.addEventListener('dispose', gone)
  }
  return t
}

/** walk the scene and put every swappable material's twin in its place; returns how many slots changed this pass */
export function swapScene(root: THREE.Object3D, st: ToonState): number {
  let n = 0
  root.traverse(o => {
    const mesh = o as THREE.Mesh
    if (!mesh.isMesh || (o as unknown as THREE.Points).isPoints || (o as unknown as THREE.Line).isLine) return
    const m = mesh.material
    if (Array.isArray(m)) {
      let hit = false
      const next = m.map(x => { if (toonSwappable(x)) { hit = true; return twinOf(st, x) } return x })
      if (hit) { mesh.material = next; n++ }
    } else if (toonSwappable(m)) { mesh.material = twinOf(st, m); n++ }
    st.meshes.add(mesh)
  })
  return n
}

/** one frame: keep every twin in step with its (possibly animated) source */
export function syncAll(st: ToonState): void { for (const [s, t] of st.twins) { const v = st.seen.get(s); if (v) syncToon(s, t, v) } }

/** counts for the probe: twins by source kind */
export function toonKinds(st: ToonState): Record<string, number> {
  const out: Record<string, number> = {}
  for (const s of st.twins.keys()) { const k = s.type; out[k] = (out[k] ?? 0) + 1 }
  return out
}
