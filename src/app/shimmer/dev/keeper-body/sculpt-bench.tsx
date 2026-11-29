'use client'

/**
 * THE SCULPT BENCH (BETA M301 s1, Alex 11-29): sculpt a body piece from a simple pill, like sculpting the maps, on an enlarged
 * piece you orbit / pan / zoom around. s1 = ONE piece, the TORSO; fitting it onto the keeper rig is a later slice.
 *
 * Brushes (Alex): PULL / PUSH move the surface out / in ALONG THE SURFACE YOU CLICK (the area normal under the brush, not
 * world-up), SMOOTH evens it, FLATTEN levels it to the surface where the stroke began. Radius + strength like the terrain tools
 * ([ ] and - =), smooth falloff, X-MIRROR on by default, undo / redo (30 strokes). Shift held = smooth.
 * Mouse: left-drag ON the piece sculpts, left-drag off it orbits, right-drag pans, the wheel zooms. Touch: one finger on the piece
 * sculpts, off it orbits; two fingers pan + pinch zoom.
 *
 * The piece keeps the pill's vertices (open/shared/sculpt.ts: fixed topology), so Save writes per-vertex OFFSETS to
 * open/shared/sculpts.json through the owner-gated /shimmer/save-sculpt, and the same offsets can later be a morph target.
 *
 * M301 s2 (Alex 11-29): THREE PIECES. Torso (the pill), SCARF (a band at the top) and BELT (a band at the waist), each its own
 * fixed topology. The ACTIVE PIECE takes the brushes; the others are LOCKED: drawn, never raycast (a click passes through a
 * locked piece to the active one), never handed to a dab (sculpt.ts dabActive). Undo, mirror, save + reload are per piece; a
 * band never saved starts CONFORMED to the sculpted torso (sculpt.ts conformBand; "Fit to torso" redoes it). "Wear on my
 * keeper" = the owner's keeper in the game wears the saved pieces (open/shared/sculpt-wear.ts; this machine only).
 * ?sculptcheck=1 = the checks' mode: every piece reads + saves its zz-check-<piece> key, never his.
 *
 * M301 s3 (Alex 11-29): SHOES, a mirrored PAIR at the feet. ONE shape (sculpt.ts buildShoe, the LEFT shoe) drawn twice: the right
 * shoe is the same geometry through an X mirror, so a stroke on EITHER shoe (the hit is taken into the shoe's own space) moves the
 * one shape and both follow; it saves once ('shoes'). Same lock rule, own tint, undo, save. "Fit to feet" maps the sculpted shoe's
 * box back onto the base box (the foot's cover; the faint ellipsoid inside each shoe is the keeper's foot). VIEW: Torso / Feet
 * (V toggles; picking Shoes frames the feet). Key F = Shoes.
 *
 * M301 s4 (Alex 11-29 17:00: "a pill way bigger than the scarf ... I could position with sliders and then sculpt down"): Scarf,
 * Belt and Shoes start as BIG BLOBS (sculpt.ts buildBlob: fixed-topology capsules on their side) placed by a TRANSFORM (sliders:
 * move xyz, size xyz, yaw / pitch / roll; saved with the piece). The carve lives in the piece's LOCAL space (the geometry), the
 * transform is the group's matrix (sculpt.ts xfMatrix), so moving / sizing / turning after carving keeps every carved vertex.
 * A dab runs in the placed space (round brush whatever the scale) and is written back into local space, touched vertices only.
 * "Hug torso" (key 5, scarf / belt) shrink-wraps the blob onto the torso. "See-through" shows the torso inside the blob.
 * Math: open/shared/sculpt-brush.ts (unit test sculpt.test.ts). Prod check: scripts/m301-sculpt-check.mts.
 */

import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState, type ElementRef } from 'react'
import { Canvas, useThree } from '@react-three/fiber'
import { OrbitControls } from '@react-three/drei'
import * as THREE from 'three'
import { CHECK_PREFIX, DEFAULT_XF, SCULPT_PIECES, SHOE, SHOE_FOOT, XF_LIMITS, applyOffsets, applyXf, baseIdOf, buildPiece, dabActive, offsetsOf, parseSculpts, sameXf, torsoRadiusGrid, unapplyXfAt, xfMatrix, xfOf, xfRotation, type Pill, type SculptKey, type SculptPiece, type Xform } from '../../open/shared/sculpt'
import { readWear, writeWear } from '../../open/shared/sculpt-wear'
import { SculptBakePanel } from './sculpt-bake-panel'   // BETA M302
import { BRUSHES, RADIUS_MAX, RADIUS_MIN, STRENGTH_MAX, STRENGTH_MIN, SculptHistory, applyDab, areaNormal, vertexNormals, type BrushKind, type V3 } from '../../open/shared/sculpt-brush'

const chip: React.CSSProperties = { background: '#211f2b', border: '1px solid #38344a', color: '#ddd6ea', padding: '5px 10px', borderRadius: 4, fontSize: 11, cursor: 'pointer' }
const label: React.CSSProperties = { fontSize: 10, letterSpacing: '0.06em', textTransform: 'uppercase', color: '#9a94a8' }
const HOME = { cam: [0, 0.35, 3.3] as V3, target: [0, 0, 0] as V3 }
/** M301 s3: where the shoe pair stands on the bench (the left shoe at +X like the keeper's 'foot-l'; the right = its X mirror) */
const SHOE_AT: V3 = [0.3, -1.36, 0.04]
/** the camera presets: the torso (home) and the feet */
const VIEWS = { torso: HOME, feet: { cam: [0, SHOE_AT[1] + 0.8, 2.05] as V3, target: [0, SHOE_AT[1], 0] as V3 } } as const
type View = keyof typeof VIEWS
/** each piece's tint, so they read apart */
const TINT: Record<SculptPiece, string> = { torso: '#c9a283', scarf: '#b4574c', belt: '#6e5a3c', shoes: '#4f6a86' }
const LABEL: Record<SculptPiece, string> = { torso: 'Torso', scarf: 'Scarf', belt: 'Belt', shoes: 'Shoes' }
/** the keeper's foot inside a shoe, in the shoe's space (the unit sphere through sculpt.ts shoeToFoot backwards) */
const FOOT_IN_SHOE = { y: -SHOE.hy + (2 * SHOE.hy) / (SHOE_FOOT.top + 1), s: [SHOE.hx / SHOE_FOOT.x, (2 * SHOE.hy) / (SHOE_FOOT.top + 1), SHOE.hz / SHOE_FOOT.z] as V3 }
const noRay = () => {}
type Geos = Record<SculptPiece, THREE.BufferGeometry>
type Xfs = Record<SculptPiece, Xform>
/** M301 s4: a piece's transform group (the matrix IS sculpt.ts xfMatrix, so the bench draws exactly what the game wears) */
function XfGroup({ xf, children }: { xf: Xform; children: React.ReactNode }) {
  const g = useRef<THREE.Group>(null)
  useLayoutEffect(() => { const o = g.current; if (!o) return; o.matrixAutoUpdate = false; o.matrix.fromArray(xfMatrix(xf)); o.matrixWorldNeedsUpdate = true; o.updateMatrixWorld(true) }, [xf])
  return <group ref={g}>{children}</group>
}
const XF_ROWS = [
  { k: 'p', i: 0, label: 'Position X', min: -XF_LIMITS.p, max: XF_LIMITS.p, step: 0.005 }, { k: 'p', i: 1, label: 'Position Y', min: -XF_LIMITS.p, max: XF_LIMITS.p, step: 0.005 }, { k: 'p', i: 2, label: 'Position Z', min: -XF_LIMITS.p, max: XF_LIMITS.p, step: 0.005 },
  { k: 's', i: 0, label: 'Size X', min: 0.1, max: 3, step: 0.01 }, { k: 's', i: 1, label: 'Size Y', min: 0.1, max: 3, step: 0.01 }, { k: 's', i: 2, label: 'Size Z', min: 0.1, max: 3, step: 0.01 },
  { k: 'r', i: 0, label: 'Yaw', min: -180, max: 180, step: 1 }, { k: 'r', i: 1, label: 'Pitch', min: -180, max: 180, step: 1 }, { k: 'r', i: 2, label: 'Roll', min: -180, max: 180, step: 1 },
] as const

type Opts = { brush: BrushKind; radius: number; strength: number; mirror: boolean }
/** p / n / face = in the PIECE's own space (what the brush moves); pw / nw = the world (the rings). Identity for torso / scarf /
 *  belt; a shoe's hit is taken into the shoe's space (the right shoe's through its mirror). */
type Hit = { p: V3; n: V3; face: V3; pw: V3; nw: V3 }

/** the scene: the piece, the brush rings, the camera controls; strokes are read from the wrapper div in the capture phase */
function Sculptor({ geos, pills, xfs, seeThrough, active, wrap, opts, onStroke, orbit, onDab }: {
  geos: Geos; pills: Record<SculptPiece, Pill>; xfs: Xfs; seeThrough: boolean; active: SculptPiece; wrap: React.RefObject<HTMLDivElement | null>; opts: React.RefObject<Opts>
  onStroke: () => void; orbit: React.RefObject<ElementRef<typeof OrbitControls> | null>; onDab: (h: Hit, kind: BrushKind, plane: { p: V3; n: V3 } | null) => void
}) {
  const { camera, gl } = useThree()
  const meshes = useRef<Partial<Record<SculptPiece, THREE.Mesh | null>>>({})
  const shoeR = useRef<THREE.Mesh | null>(null)   // M301 s3: the right shoe (the same geometry, mirrored)
  const geo = geos[active]
  const ring = useRef<THREE.Mesh>(null), ghost = useRef<THREE.Mesh>(null)
  const ray = useMemo(() => new THREE.Raycaster(), [])

  const hitAt = useCallback((cx: number, cy: number): Hit | null => {
    const m = meshes.current[active]; if (!m) return null   // ONLY the active piece is raycast: a locked piece is passed through
    const targets = active === 'shoes' && shoeR.current ? [m, shoeR.current] : [m]
    const r = gl.domElement.getBoundingClientRect()
    ray.setFromCamera(new THREE.Vector2(((cx - r.left) / r.width) * 2 - 1, -((cy - r.top) / r.height) * 2 + 1), camera)
    const h = ray.intersectObjects(targets, false)[0]
    if (!h || !h.face) return null
    // M301 s4: into the PLACED space (the placement group's: the world for torso / scarf / belt, the left shoe's for either shoe):
    // mesh (local, the carve) < transform group (sliders) < placement group
    const place = h.object.parent!.parent!, inv = place.matrixWorld.clone().invert()
    const lp = h.point.clone().applyMatrix4(inv)
    const fw = h.face.normal.clone().applyMatrix3(new THREE.Matrix3().getNormalMatrix(h.object.matrixWorld)).normalize().transformDirection(inv)
    const p: V3 = [lp.x, lp.y, lp.z], face: V3 = [fw.x, fw.y, fw.z]
    const pl = pills[active], F = applyXf(geo.attributes.position.array as Float32Array, xfs[active])
    const n = areaNormal(F, vertexNormals(F, pl.index, pl.count), pl.count, p, opts.current.radius, face)
    const nw = new THREE.Vector3(...n).transformDirection(place.matrixWorld)
    return { p, face, n, pw: [h.point.x, h.point.y, h.point.z], nw: [nw.x, nw.y, nw.z] }
  }, [camera, gl, geo, ray, opts, active, pills, xfs])

  const showRing = useCallback((h: Hit | null) => {
    const o = opts.current
    for (const [m, mirror] of [[ring.current, false], [ghost.current, true]] as const) {
      if (!m) continue
      // the ghost = where the mirror lands: the X mirror on a body piece, the OTHER shoe on the pair (always)
      const vis = !!h && (!mirror || ((o.mirror || active === 'shoes') && Math.abs(h.pw[0]) > 1e-3))
      m.visible = vis
      if (!vis || !h) continue
      const p = mirror ? [-h.pw[0], h.pw[1], h.pw[2]] : h.pw, n = mirror ? [-h.nw[0], h.nw[1], h.nw[2]] : h.nw
      m.position.set(p[0] + n[0] * 0.003, p[1] + n[1] * 0.003, p[2] + n[2] * 0.003)
      m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, 1), new THREE.Vector3(n[0], n[1], n[2]))
      m.scale.setScalar(o.radius)
    }
  }, [opts, active])

  useEffect(() => {
    const el = wrap.current; if (!el) return
    let stroke: { plane: { p: V3; n: V3 }; last: V3; kind: BrushKind } | null = null
    const kindOf = (e: PointerEvent) => (e.shiftKey ? 'smooth' : opts.current.brush) as BrushKind
    const down = (e: PointerEvent) => {
      if (e.button !== 0 || !e.isPrimary) return
      const h = hitAt(e.clientX, e.clientY)
      if (!h) return   // off the piece: let the orbit controls have it
      e.stopPropagation(); e.preventDefault()
      onStroke()
      stroke = { plane: { p: h.p, n: h.n }, last: h.p, kind: kindOf(e) }
      onDab(h, stroke.kind, stroke.plane)
      showRing(hitAt(e.clientX, e.clientY))
      window.addEventListener('pointermove', move, true)
      window.addEventListener('pointerup', up, true)
      window.addEventListener('pointercancel', up, true)
    }
    const move = (e: PointerEvent) => {
      if (!stroke) return
      e.stopPropagation()
      const h = hitAt(e.clientX, e.clientY)
      showRing(h)
      if (!h) return
      const d = Math.hypot(h.p[0] - stroke.last[0], h.p[1] - stroke.last[1], h.p[2] - stroke.last[2])
      if (d < opts.current.radius * 0.25) return   // dab spacing: a quarter radius, so speed does not change the depth
      stroke.last = h.p
      onDab(h, stroke.kind, stroke.plane)
    }
    const up = () => {
      stroke = null
      window.removeEventListener('pointermove', move, true)
      window.removeEventListener('pointerup', up, true)
      window.removeEventListener('pointercancel', up, true)
    }
    const hover = (e: PointerEvent) => { if (!stroke && e.pointerType === 'mouse') showRing(hitAt(e.clientX, e.clientY)) }
    const leave = () => { if (!stroke) showRing(null) }
    el.addEventListener('pointerdown', down, true)
    el.addEventListener('pointermove', hover)
    el.addEventListener('pointerleave', leave)
    const w = window as unknown as { __sculptHit?: (x: number, y: number) => Hit | null; __sculptScreen?: (p: V3) => [number, number] }
    w.__sculptHit = hitAt
    // M301 s3: the pair as drawn: one geometry under both shoes, the right one through a mirror (det < 0)
    ;(w as { __sculptShoes?: () => object }).__sculptShoes = () => {
      const l = meshes.current.shoes, r = shoeR.current
      return { both: !!l && !!r, shared: !!l && !!r && l.geometry === r.geometry, detL: l ? Math.sign(l.matrixWorld.determinant()) : 0, detR: r ? Math.sign(r.matrixWorld.determinant()) : 0 }
    }
    w.__sculptScreen = (p: V3) => {
      const v = new THREE.Vector3(...p).project(camera), r = gl.domElement.getBoundingClientRect()
      return [r.left + (v.x + 1) / 2 * r.width, r.top + (1 - v.y) / 2 * r.height]
    }
    return () => { up(); el.removeEventListener('pointerdown', down, true); el.removeEventListener('pointermove', hover); el.removeEventListener('pointerleave', leave) }
  }, [wrap, hitAt, onDab, onStroke, showRing, opts, camera, gl])

  return (
    <>
      {SCULPT_PIECES.filter(pc => pc !== 'shoes').map(pc => (
        <group key={pc}><XfGroup xf={xfs[pc]}>
          <mesh ref={m => { meshes.current[pc] = m }} geometry={geos[pc]} userData={{ piece: pc, locked: pc !== active }}>
            <meshStandardMaterial color={TINT[pc]} roughness={0.75} metalness={0} transparent={pc !== active || seeThrough} opacity={pc === active ? (seeThrough ? 0.5 : 1) : 0.8} depthWrite={pc === active && !seeThrough} />
          </mesh>
        </XfGroup></group>
      ))}
      {([1, -1] as const).map(s => (   // M301 s3: the pair = one geometry twice, the right through an X mirror (double-sided so it raycasts)
        <group key={s} position={[s * SHOE_AT[0], SHOE_AT[1], SHOE_AT[2]]} scale={[s, 1, 1]}>
          <XfGroup xf={xfs.shoes}>
            <mesh ref={m => { if (s > 0) meshes.current.shoes = m; else shoeR.current = m }} geometry={geos.shoes} userData={{ piece: 'shoes', side: s > 0 ? 'left' : 'right', locked: active !== 'shoes' }}>
              <meshStandardMaterial color={TINT.shoes} roughness={0.75} metalness={0} side={THREE.DoubleSide} transparent={active !== 'shoes' || seeThrough} opacity={active === 'shoes' ? (seeThrough ? 0.5 : 1) : 0.8} />
            </mesh>
          </XfGroup>
          {active === 'shoes' && <mesh raycast={noRay} position={[0, FOOT_IN_SHOE.y, 0]} scale={FOOT_IN_SHOE.s}>
            <sphereGeometry args={[1, 16, 10]} /><meshBasicMaterial color="#e6dcc8" wireframe transparent opacity={0.22} depthTest={false} />
          </mesh>}
        </group>
      ))}
      <mesh ref={ring} visible={false} renderOrder={2}><ringGeometry args={[0.94, 1, 48]} /><meshBasicMaterial color="#ffffff" transparent opacity={0.9} depthTest={false} side={THREE.DoubleSide} /></mesh>
      <mesh ref={ghost} visible={false} renderOrder={2}><ringGeometry args={[0.94, 1, 48]} /><meshBasicMaterial color="#9fd0ff" transparent opacity={0.6} depthTest={false} side={THREE.DoubleSide} /></mesh>
      <OrbitControls ref={orbit} makeDefault target={HOME.target} enablePan enableDamping={false} minDistance={0.5} maxDistance={9} zoomSpeed={0.8}
        mouseButtons={{ LEFT: THREE.MOUSE.ROTATE, MIDDLE: THREE.MOUSE.DOLLY, RIGHT: THREE.MOUSE.PAN }} />
    </>
  )
}

export function SculptBench({ onClose }: { onClose: () => void }) {
  const pills = useMemo(() => Object.fromEntries(SCULPT_PIECES.map(pc => [pc, buildPiece(pc)])) as Record<SculptPiece, Pill>, [])
  const geos = useMemo(() => Object.fromEntries(SCULPT_PIECES.map(pc => {
    const g = new THREE.BufferGeometry(), pl = pills[pc]
    g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(pl.pos), 3))
    g.setIndex(new THREE.BufferAttribute(pl.index, 1))
    g.computeVertexNormals(); g.computeBoundingSphere()
    return [pc, g]
  })) as Geos, [pills])
  useEffect(() => () => { for (const g of Object.values(geos)) g.dispose() }, [geos])
  const [active, setActive] = useState<SculptPiece>('torso')
  const activeRef = useRef(active); activeRef.current = active
  const pill = pills[active]
  const posOf = (pc: SculptPiece) => geos[pc].attributes.position.array as Float32Array
  const posArr = () => posOf(activeRef.current)
  const hists = useRef(Object.fromEntries(SCULPT_PIECES.map(pc => [pc, new SculptHistory(30)])) as Record<SculptPiece, SculptHistory>)
  const hist = { current: hists.current[active] }
  const savedPos = useRef(Object.fromEntries(SCULPT_PIECES.map(pc => [pc, new Float32Array(pills[pc].pos)])) as Record<SculptPiece, Float32Array>)
  // the checks' mode: every piece on its zz-check- key (Alex's own keys are never read for editing nor written)
  const check = useMemo(() => typeof window !== 'undefined' && new URLSearchParams(window.location.search).get('sculptcheck') === '1', [])
  const keyOf = useCallback((pc: SculptPiece) => (check ? `${CHECK_PREFIX}${pc}` : pc) as SculptKey, [check])

  const [brush, setBrush] = useState<BrushKind>('pull')
  const [radius, setRadius] = useState(0.15)
  const [strength, setStrength] = useState(0.5)
  const [mirror, setMirror] = useState(true)
  const [wear, setWear] = useState(true)
  useEffect(() => setWear(readWear()), [])
  const opts = useRef<Opts>({ brush, radius, strength, mirror }); opts.current = { brush, radius, strength, mirror }
  const [rev, setRev] = useState(0)   // re-render after a stroke / undo (undo buttons, dirty)
  const [loaded, setLoaded] = useState(false)
  const [status, setStatus] = useState('loading the saved sculpt...')
  const wrap = useRef<HTMLDivElement>(null)
  const orbit = useRef<ElementRef<typeof OrbitControls>>(null)

  const refreshOf = useCallback((pc: SculptPiece) => {
    const g = geos[pc]
    g.attributes.position.needsUpdate = true
    g.computeVertexNormals(); g.computeBoundingSphere(); g.computeBoundingBox()
  }, [geos])
  const torsoVer = useRef(0)   // bumps whenever the torso changes (the Hug grid is rebuilt from it)
  const setPosOf = useCallback((pc: SculptPiece, p: Float32Array) => { posOf(pc).set(p); refreshOf(pc); if (pc === 'torso') torsoVer.current++; setRev(r => r + 1) }, [refreshOf])   // eslint-disable-line react-hooks/exhaustive-deps
  /** an unsaved piece's start: its base (the pill; a blob for scarf / belt / shoes, placed by DEFAULT_XF) */
  const startOf = (pc: SculptPiece) => new Float32Array(pills[pc].pos)
  // M301 s4: each piece's transform (torso: identity, no sliders); the saved one for dirty
  const [xfs, setXfs] = useState<Xfs>(() => ({ ...DEFAULT_XF }))
  const xfsRef = useRef(xfs); xfsRef.current = xfs
  const savedXf = useRef<Xfs>({ ...DEFAULT_XF })
  const setXfOf = useCallback((pc: SculptPiece, xf: Xform) => { if (pc !== 'torso') setXfs(x => ({ ...x, [pc]: xf })) }, [])
  const [seeThrough, setSeeThrough] = useState(false)
  const hugGrid = useRef<{ ver: number; at: (a: number, y: number) => number | null } | null>(null)
  const hugSurface = () => {
    if (!hugGrid.current || hugGrid.current.ver !== torsoVer.current) hugGrid.current = { ver: torsoVer.current, at: torsoRadiusGrid(posOf('torso'), pills.torso.index).at }
    return hugGrid.current.at
  }

  useEffect(() => {
    fetch('/shimmer/save-sculpt', { cache: 'no-store' }).then(r => r.json()).then(j => {
      const all = parseSculpts(j.sculpts), said: string[] = []
      for (const pc of SCULPT_PIECES) {   // torso first: an unsaved band conforms to the loaded torso
        const s = all[keyOf(pc)]
        const p = s ? applyOffsets(pills[pc].pos, s.offsets) : startOf(pc)
        savedPos.current[pc] = s ? new Float32Array(p) : new Float32Array(pills[pc].pos)
        const xf = xfOf(pc, s); savedXf.current[pc] = xf; setXfOf(pc, xf)
        setPosOf(pc, p); hists.current[pc].clear()
        said.push(s ? `${LABEL[pc].toLowerCase()} ${s.offsets.length}` : `${LABEL[pc].toLowerCase()} new`)
      }
      setStatus(`loaded: ${said.join(' · ')}${check ? ' (check keys)' : ''}`)
      setLoaded(true)
    }).catch(e => { setStatus(`could not read the saved sculpt (${e}): fresh pieces`); setLoaded(true) })
  }, [pills, setPosOf, setXfOf, keyOf, check])   // eslint-disable-line react-hooks/exhaustive-deps

  const onStroke = useCallback(() => { hists.current[activeRef.current].push(posArr()); setRev(r => r + 1) }, [])   // eslint-disable-line react-hooks/exhaustive-deps
  const onDab = useCallback((h: Hit, kind: BrushKind, plane: { p: V3; n: V3 } | null) => {
    const o = opts.current, pc = activeRef.current
    // ★ the lock rule: the dab is handed the ACTIVE piece's vertices only
    // (the shoes: no X mirror inside a shoe, its pair IS the mirror: the right shoe draws the same vertices mirrored)
    // M301 s4: the dab runs in the PLACED space (h.p / h.n are there: a round brush whatever the size sliders say) and is written
    // back into the piece's LOCAL space, only the vertices it moved (the rest keep their exact bits)
    if (kind === 'hug' && (pc === 'torso' || pc === 'shoes')) return
    const xf = xfsRef.current[pc], surface = kind === 'hug' ? hugSurface() : undefined
    dabActive<Float32Array>({ [pc]: posOf(pc) } as Partial<Record<SculptPiece, Float32Array>>, pc, L => {
      const F = applyXf(L, xf), before = new Float32Array(F)
      const moved = applyDab(F, pills[pc], { kind, p: h.p, n: h.n, r: o.radius, s: o.strength, mirror: pc === 'shoes' ? false : o.mirror, plane: plane ?? undefined, surface })
      const R = xfRotation(xf)
      for (let i = 0; i < F.length; i += 3) {
        if (F[i] === before[i] && F[i + 1] === before[i + 1] && F[i + 2] === before[i + 2]) continue
        const v = unapplyXfAt(R, xf, F[i], F[i + 1], F[i + 2]); L[i] = v[0]; L[i + 1] = v[1]; L[i + 2] = v[2]
      }
      return moved
    })
    if (pc === 'torso') torsoVer.current++
    refreshOf(pc); setRev(r => r + 1)
  }, [pills, refreshOf])   // eslint-disable-line react-hooks/exhaustive-deps

  const undo = useCallback(() => { const pc = activeRef.current, p = hists.current[pc].undo(posOf(pc)); if (p) setPosOf(pc, p) }, [setPosOf])   // eslint-disable-line react-hooks/exhaustive-deps
  const redo = useCallback(() => { const pc = activeRef.current, p = hists.current[pc].redo(posOf(pc)); if (p) setPosOf(pc, p) }, [setPosOf])   // eslint-disable-line react-hooks/exhaustive-deps
  const resetPill = () => { hist.current.push(posArr()); setPosOf(active, new Float32Array(pill.pos)); setStatus(`${LABEL[active].toLowerCase()} back to its ${active === 'torso' ? 'pill' : 'blob'} (undo brings it back; save to keep it)`) }
  const resetXf = () => { setXfOf(active, DEFAULT_XF[active]); setStatus(`${LABEL[active].toLowerCase()} transform reset (the carve is kept)`) }
  const nudgeXf = (k: 'p' | 's' | 'r', i: number, v: number) => {
    const cur = xfsRef.current[activeRef.current], nx: Xform = { p: [...cur.p], s: [...cur.s], r: [...cur.r] }
    nx[k][i] = v; setXfOf(activeRef.current, nx)
  }
  const [view, setViewState] = useState<View>('torso')
  const setView = useCallback((v: View) => {
    setViewState(v)
    const o = orbit.current; if (!o) return
    o.object.position.set(...VIEWS[v].cam); o.target.set(...VIEWS[v].target); o.update()
  }, [])
  const viewRef = useRef<View>(view); viewRef.current = view
  const resetView = useCallback(() => setView(activeRef.current === 'shoes' ? 'feet' : 'torso'), [setView])
  // picking Shoes frames the feet; leaving Shoes frames the torso again
  const lastPiece = useRef<SculptPiece>(active)
  useEffect(() => {
    if (active === 'shoes' && lastPiece.current !== 'shoes') setView('feet')
    else if (active !== 'shoes' && lastPiece.current === 'shoes') setView('torso')
    lastPiece.current = active
  }, [active, setView])
  const dirtyOf = (pc: SculptPiece) => { if (!sameXf(xfs[pc], savedXf.current[pc])) return true; const p = posOf(pc), q = savedPos.current[pc]; for (let i = 0; i < p.length; i++) if (p[i] !== q[i]) return true; return false }
  const dirty = useMemo(() => dirtyOf(active), [rev, active, xfs])   // eslint-disable-line react-hooks/exhaustive-deps

  const save = async () => {
    const pc = active, name = LABEL[pc].toLowerCase()
    setStatus(`saving the ${name}...`)
    try {
      const offsets = offsetsOf(posOf(pc), pills[pc].pos), xf = xfs[pc]
      const keepIt = offsets.length || (pc !== 'torso' && !sameXf(xf, DEFAULT_XF[pc]))
      const body = keepIt ? { piece: keyOf(pc), base: baseIdOf(pc), offsets, ...(pc !== 'torso' ? { xf } : {}) } : { piece: keyOf(pc), remove: true }
      const r = await fetch('/shimmer/save-sculpt', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) })
      const j = await r.json()
      if (!r.ok || !j.ok) throw new Error(j.error ?? `HTTP ${r.status}`)
      savedPos.current[pc] = new Float32Array(posOf(pc)); savedXf.current[pc] = j.sculpt?.xf ?? xf; setRev(x => x + 1)
      setStatus(keepIt ? `saved the ${name}: ${j.moved} vertices moved${pc !== 'torso' ? ' + its transform' : ''}` : `saved: the ${name} is its plain base`)
    } catch (e) { setStatus(`save failed: ${e instanceof Error ? e.message : e}`) }
  }
  const toggleWear = () => { const v = !wear; setWear(v); writeWear(v) }

  // keys: 1-5 brush, [ ] radius, - = strength, X mirror, T/S/B/F piece (F = shoes), V view torso/feet, ctrl+z undo, ctrl+shift+z / ctrl+y redo, Home reset view, Esc close
  useEffect(() => {
    const k = (e: KeyboardEvent) => {
      if ((e.target as HTMLElement)?.tagName === 'INPUT' && (e.target as HTMLInputElement).type !== 'range') return
      const mod = e.ctrlKey || e.metaKey
      if (mod && e.key.toLowerCase() === 'z') { e.preventDefault(); if (e.shiftKey) redo(); else undo() }
      else if (mod && e.key.toLowerCase() === 'y') { e.preventDefault(); redo() }
      else if (mod) return
      else if (BRUSHES.some(b => b.key === e.key)) setBrush(BRUSHES.find(b => b.key === e.key)!.id)
      else if (e.key === '[') setRadius(r => Math.max(RADIUS_MIN, +(r - 0.02).toFixed(2)))
      else if (e.key === ']') setRadius(r => Math.min(RADIUS_MAX, +(r + 0.02).toFixed(2)))
      else if (e.key === '-') setStrength(s => Math.max(STRENGTH_MIN, +(s - 0.05).toFixed(2)))
      else if (e.key === '=' || e.key === '+') setStrength(s => Math.min(STRENGTH_MAX, +(s + 0.05).toFixed(2)))
      else if (e.key.toLowerCase() === 'x') setMirror(m => !m)
      else if (e.key.toLowerCase() === 't') setActive('torso')
      else if (e.key.toLowerCase() === 's') setActive('scarf')
      else if (e.key.toLowerCase() === 'b') setActive('belt')
      else if (e.key.toLowerCase() === 'f') setActive('shoes')
      else if (e.key.toLowerCase() === 'v') setView(viewRef.current === 'feet' ? 'torso' : 'feet')
      else if (e.key === 'Home') resetView()
      else if (e.key === 'Escape') onClose()
    }
    window.addEventListener('keydown', k)
    return () => window.removeEventListener('keydown', k)
  }, [undo, redo, resetView, setView, onClose])

  // read-only probe for scripts/m301-sculpt-check.mts + m301s2-pieces-check.mts (count / pos / base = the ACTIVE piece)
  useEffect(() => {
    const w = window as unknown as { __sculpt?: object }
    w.__sculpt = {
      count: pill.count,
      piece: () => activeRef.current,
      pos: () => Array.from(posArr()),
      posOf: (pc: SculptPiece) => Array.from(posOf(pc)),
      base: () => Array.from(pills[activeRef.current].pos),
      // M301 s4: the transform (local positions = posOf; placedOf = what the scene shows, in the placement space)
      xfOf: (pc: SculptPiece) => xfsRef.current[pc],
      setXf: (pc: SculptPiece, xf: Xform) => setXfOf(pc, xf),
      placedOf: (pc: SculptPiece) => Array.from(applyXf(posOf(pc), xfsRef.current[pc])),
      worldMatrixOf: (pc: SculptPiece) => xfMatrix(xfsRef.current[pc]),
      baseOf: (pc: SculptPiece) => Array.from(pills[pc].pos),
      mirrorOf: (i: number) => pills[activeRef.current].mirror[i],
      nbrs: (i: number) => { const pl = pills[activeRef.current]; return Array.from(pl.nbr.slice(pl.nbrStart[i], pl.nbrStart[i + 1])) },
      state: () => ({ ...opts.current, view: viewRef.current, piece: activeRef.current, depth: hists.current[activeRef.current].depth, depths: Object.fromEntries(SCULPT_PIECES.map(pc => [pc, hists.current[pc].depth])), loaded, dirty, wear, check }),
      view: () => viewRef.current,
      shoeAt: SHOE_AT,
      cam: () => { const o = orbit.current; return o ? [...o.object.position.toArray(), ...o.target.toArray()] : [] },
    }
  })

  const btn = (key: string, on: boolean, text: string, onClick: () => void, extra: React.CSSProperties = {}, disabled = false) =>
    <button key={key} data-sculpt={key} data-on={on ? '1' : '0'} onClick={onClick} disabled={disabled} style={{ ...chip, opacity: disabled ? 0.3 : on ? 1 : 0.55, ...extra }}>{text}</button>

  return (
    <div data-sculpt-bench className="sc-wrap" style={{ position: 'fixed', inset: 0, zIndex: 60, background: '#14131a', display: 'flex' }}>
      <style>{`.sc-view{flex:1 1 auto;min-width:0;position:relative}.sc-side{flex:0 0 320px;overflow:auto;border-left:1px solid #2c2a38;padding:10px 14px}
@media (max-width:820px){.sc-wrap{flex-direction:column;overflow:auto}.sc-view{flex:0 0 auto;height:58vh}.sc-side{flex:0 0 auto;overflow:visible;border-left:0;border-top:1px solid #2c2a38}}`}</style>
      <div className="sc-view" ref={wrap} data-sculpt-canvas style={{ touchAction: 'none' }}>
        <Canvas camera={{ position: HOME.cam, fov: 40, near: 0.02, far: 50 }}>
          <color attach="background" args={['#2a2833']} />
          <hemisphereLight args={['#e8e4f0', '#4a4552', 0.85]} />
          <directionalLight position={[2.5, 4, 3.5]} intensity={1.35} />
          <directionalLight position={[-3, 1, -2]} intensity={0.45} />
          <Sculptor geos={geos} pills={pills} xfs={xfs} seeThrough={seeThrough} active={active} wrap={wrap} opts={opts} onStroke={onStroke} orbit={orbit} onDab={onDab} />
        </Canvas>
        <div style={{ position: 'absolute', left: 10, bottom: 8, fontSize: 10, color: '#a9a3b8', pointerEvents: 'none' }}>
          drag on the piece = sculpt · drag off it = orbit · right-drag = pan · wheel = zoom · shift = smooth
        </div>
      </div>
      <aside className="sc-side">
        <div style={{ display: 'flex', gap: 8, alignItems: 'center', marginBottom: 6 }}>
          <span className="gx-title" style={{ fontSize: 12, letterSpacing: '0.12em', textTransform: 'uppercase', color: '#c8b98a' }}>Sculpt: {LABEL[active].toLowerCase()}</span>
          <span style={{ flex: 1 }} />
          {btn('close', true, 'Back to the bench', onClose)}
        </div>
        <div data-sculpt-status style={{ fontSize: 11, color: status.startsWith('save failed') || status.startsWith('could not') ? '#e88' : '#9ac49a', minHeight: 16 }}>{status}{dirty ? ' · unsaved changes' : ''}</div>
        <h2 className="gx-label" style={{ ...label, letterSpacing: '0.14em', color: '#7f7a8c', margin: '10px 0 4px' }}>PIECE</h2>
        <div style={{ display: 'flex', gap: 4, flexWrap: 'wrap' }}>
          {SCULPT_PIECES.map(pc => <button key={pc} data-sculpt-piece={pc} data-on={active === pc ? '1' : '0'} onClick={() => setActive(pc)}
            style={{ ...chip, opacity: active === pc ? 1 : 0.5, borderColor: active === pc ? TINT[pc] : '#38344a' }}><span style={{ display: 'inline-block', width: 8, height: 8, borderRadius: 4, background: TINT[pc], marginRight: 5 }} />{LABEL[pc]}{dirtyOf(pc) ? ' *' : ''}</button>)}
        </div>
        <h2 className="gx-label" style={{ ...label, letterSpacing: '0.14em', color: '#7f7a8c', margin: '10px 0 4px' }}>VIEW</h2>
        <div style={{ display: 'flex', gap: 4, flexWrap: 'wrap' }}>
          {(['torso', 'feet'] as const).map(v => <button key={v} data-sculpt-view={v} data-on={view === v ? '1' : '0'} onClick={() => setView(v)} style={{ ...chip, opacity: view === v ? 1 : 0.5 }}>{v === 'torso' ? 'Torso' : 'Feet'}</button>)}
        </div>
        <h2 className="gx-label" style={{ ...label, letterSpacing: '0.14em', color: '#7f7a8c', margin: '10px 0 4px' }}>BRUSH</h2>
        <div style={{ display: 'flex', gap: 4, flexWrap: 'wrap' }}>
          {BRUSHES.map(b => { const off = b.id === 'hug' && (active === 'torso' || active === 'shoes'); return <button key={b.id} data-sculpt-brush={b.id} data-on={brush === b.id ? '1' : '0'} disabled={off} onClick={() => setBrush(b.id)} style={{ ...chip, opacity: off ? 0.25 : brush === b.id ? 1 : 0.5 }}>{b.label} <span style={{ opacity: 0.5 }}>{b.key}</span></button> })}
        </div>
        <label style={{ display: 'flex', flexDirection: 'column', gap: 3, marginTop: 10 }}>
          <span style={label}>Radius <span style={{ color: '#ddd6ea', fontVariantNumeric: 'tabular-nums' }}>{radius.toFixed(2)} m</span> <span style={{ opacity: 0.5 }}>[ ]</span></span>
          <input data-sculpt-radius type="range" min={RADIUS_MIN} max={RADIUS_MAX} step={0.01} value={radius} onChange={e => setRadius(+e.target.value)} />
        </label>
        <label style={{ display: 'flex', flexDirection: 'column', gap: 3, marginTop: 6 }}>
          <span style={label}>Strength <span style={{ color: '#ddd6ea', fontVariantNumeric: 'tabular-nums' }}>{strength.toFixed(2)}</span> <span style={{ opacity: 0.5 }}>- =</span></span>
          <input data-sculpt-strength type="range" min={STRENGTH_MIN} max={STRENGTH_MAX} step={0.01} value={strength} onChange={e => setStrength(+e.target.value)} />
        </label>
        <div style={{ display: 'flex', gap: 4, flexWrap: 'wrap', marginTop: 10 }}>
          {active === 'shoes'
            ? btn('mirror', true, 'Pair: one shape, both feet', () => {}, { opacity: 0.85, cursor: 'default' }, true)
            : btn('mirror', mirror, mirror ? 'X mirror on' : 'X mirror off', () => setMirror(m => !m))}
          {btn('undo', true, 'Undo', undo, {}, !hist.current.canUndo)}
          {btn('redo', true, 'Redo', redo, {}, !hist.current.canRedo)}
          {btn('reset-view', true, 'Reset view', resetView)}
        </div>
        <div style={{ display: 'flex', gap: 4, flexWrap: 'wrap', marginTop: 10 }}>
          {btn('reset-pill', true, active === 'torso' ? 'Reset to pill' : 'Reset to blob', resetPill)}
          {active !== 'torso' && btn('reset-xf', true, 'Reset transform', resetXf)}
          {btn('see-through', seeThrough, seeThrough ? 'See-through: on' : 'See-through: off', () => setSeeThrough(v => !v))}
          {btn('save', dirty, `Save ${LABEL[active].toLowerCase()}`, save, { background: dirty ? '#3c5a3a' : '#211f2b' }, !loaded || !dirty)}
        </div>
        {active !== 'torso' && <>
          <h2 className="gx-label" style={{ ...label, letterSpacing: '0.14em', color: '#7f7a8c', margin: '12px 0 2px' }}>TRANSFORM</h2>
          {XF_ROWS.map(row => { const v = xfs[active][row.k][row.i]; return (
            <label key={`${row.k}${row.i}`} style={{ display: 'flex', alignItems: 'center', gap: 6, marginTop: 2 }}>
              <span style={{ ...label, flex: '0 0 74px' }}>{row.label}</span>
              <input data-sculpt-xf={`${row.k}${row.i}`} type="range" min={row.min} max={row.max} step={row.step} value={v} onChange={e => nudgeXf(row.k, row.i, +e.target.value)} style={{ flex: 1, minWidth: 0 }} />
              <span style={{ flex: '0 0 40px', textAlign: 'right', fontSize: 10, color: '#ddd6ea', fontVariantNumeric: 'tabular-nums' }}>{row.k === 'r' ? `${Math.round(v)}°` : v.toFixed(2)}</span>
            </label>) })}
        </>}
        <div style={{ display: 'flex', gap: 4, flexWrap: 'wrap', marginTop: 10 }}>
          {btn('wear', wear, wear ? 'Wear on my keeper: on' : 'Wear on my keeper: off', toggleWear)}
        </div>
        <p style={{ fontSize: 10, color: '#6f6a7c', lineHeight: 1.5, marginTop: 12 }}>
          Brushes move only the active piece; the others are locked (a click passes through them). Each piece keeps its {pill.count}
          {' '}vertices, so it stays riggable, and saves on its own (open/shared/sculpts.json). Wear on my keeper: your keeper in the
          game wears the saved pieces (this machine). Keys: 1-5 brush · T S B F piece · V view · X mirror · ctrl+z undo · ctrl+shift+z redo · Home view.
        </p>
        <SculptBakePanel />   {/* BETA M302: bake the saved pieces down to game versions */}
      </aside>
    </div>
  )
}
