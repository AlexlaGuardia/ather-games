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
 * Math: open/shared/sculpt-brush.ts (unit test sculpt.test.ts). Prod check: scripts/m301-sculpt-check.mts.
 */

import { useCallback, useEffect, useMemo, useRef, useState, type ElementRef } from 'react'
import { Canvas, useThree } from '@react-three/fiber'
import { OrbitControls } from '@react-three/drei'
import * as THREE from 'three'
import { PILL_ID, applyOffsets, buildPill, offsetsOf, parseSculpts, type SculptPiece } from '../../open/shared/sculpt'
import { BRUSHES, RADIUS_MAX, RADIUS_MIN, STRENGTH_MAX, STRENGTH_MIN, SculptHistory, applyDab, areaNormal, type BrushKind, type V3 } from '../../open/shared/sculpt-brush'

const chip: React.CSSProperties = { background: '#211f2b', border: '1px solid #38344a', color: '#ddd6ea', padding: '5px 10px', borderRadius: 4, fontSize: 11, cursor: 'pointer' }
const label: React.CSSProperties = { fontSize: 10, letterSpacing: '0.06em', textTransform: 'uppercase', color: '#9a94a8' }
const HOME = { cam: [0, 0.35, 3.3] as V3, target: [0, 0, 0] as V3 }
const PIECE: SculptPiece = 'torso'

type Opts = { brush: BrushKind; radius: number; strength: number; mirror: boolean }
type Hit = { p: V3; n: V3; face: V3 }

/** the scene: the piece, the brush rings, the camera controls; strokes are read from the wrapper div in the capture phase */
function Sculptor({ geo, wrap, opts, onStroke, orbit, onDab }: {
  geo: THREE.BufferGeometry; wrap: React.RefObject<HTMLDivElement | null>; opts: React.RefObject<Opts>
  onStroke: () => void; orbit: React.RefObject<ElementRef<typeof OrbitControls> | null>; onDab: (h: Hit, kind: BrushKind, plane: { p: V3; n: V3 } | null) => void
}) {
  const { camera, gl } = useThree()
  const mesh = useRef<THREE.Mesh>(null)
  const ring = useRef<THREE.Mesh>(null), ghost = useRef<THREE.Mesh>(null)
  const ray = useMemo(() => new THREE.Raycaster(), [])

  const hitAt = useCallback((cx: number, cy: number): Hit | null => {
    const m = mesh.current; if (!m) return null
    const r = gl.domElement.getBoundingClientRect()
    ray.setFromCamera(new THREE.Vector2(((cx - r.left) / r.width) * 2 - 1, -((cy - r.top) / r.height) * 2 + 1), camera)
    const h = ray.intersectObject(m, false)[0]
    if (!h || !h.face) return null
    const p: V3 = [h.point.x, h.point.y, h.point.z], face: V3 = [h.face.normal.x, h.face.normal.y, h.face.normal.z]
    const pos = geo.attributes.position.array as Float32Array, nrm = geo.attributes.normal.array as Float32Array
    return { p, face, n: areaNormal(pos, nrm, geo.attributes.position.count, p, opts.current.radius, face) }
  }, [camera, gl, geo, ray, opts])

  const showRing = useCallback((h: Hit | null) => {
    const o = opts.current
    for (const [m, mirror] of [[ring.current, false], [ghost.current, true]] as const) {
      if (!m) continue
      const vis = !!h && (!mirror || (o.mirror && Math.abs(h.p[0]) > 1e-3))
      m.visible = vis
      if (!vis || !h) continue
      const p = mirror ? [-h.p[0], h.p[1], h.p[2]] : h.p, n = mirror ? [-h.n[0], h.n[1], h.n[2]] : h.n
      m.position.set(p[0] + n[0] * 0.003, p[1] + n[1] * 0.003, p[2] + n[2] * 0.003)
      m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, 1), new THREE.Vector3(n[0], n[1], n[2]))
      m.scale.setScalar(o.radius)
    }
  }, [opts])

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
    w.__sculptScreen = (p: V3) => {
      const v = new THREE.Vector3(...p).project(camera), r = gl.domElement.getBoundingClientRect()
      return [r.left + (v.x + 1) / 2 * r.width, r.top + (1 - v.y) / 2 * r.height]
    }
    return () => { up(); el.removeEventListener('pointerdown', down, true); el.removeEventListener('pointermove', hover); el.removeEventListener('pointerleave', leave) }
  }, [wrap, hitAt, onDab, onStroke, showRing, opts, camera, gl])

  return (
    <>
      <mesh ref={mesh} geometry={geo}>
        <meshStandardMaterial color="#c9a283" roughness={0.75} metalness={0} />
      </mesh>
      <mesh ref={ring} visible={false} renderOrder={2}><ringGeometry args={[0.94, 1, 48]} /><meshBasicMaterial color="#ffffff" transparent opacity={0.9} depthTest={false} side={THREE.DoubleSide} /></mesh>
      <mesh ref={ghost} visible={false} renderOrder={2}><ringGeometry args={[0.94, 1, 48]} /><meshBasicMaterial color="#9fd0ff" transparent opacity={0.6} depthTest={false} side={THREE.DoubleSide} /></mesh>
      <OrbitControls ref={orbit} makeDefault target={HOME.target} enablePan enableDamping={false} minDistance={0.5} maxDistance={9} zoomSpeed={0.8}
        mouseButtons={{ LEFT: THREE.MOUSE.ROTATE, MIDDLE: THREE.MOUSE.DOLLY, RIGHT: THREE.MOUSE.PAN }} />
    </>
  )
}

export function SculptBench({ onClose }: { onClose: () => void }) {
  const pill = useMemo(() => buildPill(), [])
  const geo = useMemo(() => {
    const g = new THREE.BufferGeometry()
    g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(pill.pos), 3))
    g.setIndex(new THREE.BufferAttribute(pill.index, 1))
    g.computeVertexNormals(); g.computeBoundingSphere()
    return g
  }, [pill])
  useEffect(() => () => geo.dispose(), [geo])
  const posArr = () => geo.attributes.position.array as Float32Array
  const hist = useRef(new SculptHistory(30))
  const savedPos = useRef<Float32Array>(new Float32Array(pill.pos))

  const [brush, setBrush] = useState<BrushKind>('pull')
  const [radius, setRadius] = useState(0.15)
  const [strength, setStrength] = useState(0.5)
  const [mirror, setMirror] = useState(true)
  const opts = useRef<Opts>({ brush, radius, strength, mirror }); opts.current = { brush, radius, strength, mirror }
  const [rev, setRev] = useState(0)   // re-render after a stroke / undo (undo buttons, dirty)
  const [loaded, setLoaded] = useState(false)
  const [status, setStatus] = useState('loading the saved sculpt...')
  const wrap = useRef<HTMLDivElement>(null)
  const orbit = useRef<ElementRef<typeof OrbitControls>>(null)

  const refresh = useCallback(() => {
    geo.attributes.position.needsUpdate = true
    geo.computeVertexNormals(); geo.computeBoundingSphere(); geo.computeBoundingBox()
  }, [geo])
  const setPos = useCallback((p: Float32Array) => { posArr().set(p); refresh(); setRev(r => r + 1) }, [refresh])   // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    fetch('/shimmer/save-sculpt', { cache: 'no-store' }).then(r => r.json()).then(j => {
      const s = parseSculpts(j.sculpts)[PIECE]
      const p = s ? applyOffsets(pill.pos, s.offsets) : new Float32Array(pill.pos)
      savedPos.current = new Float32Array(p); setPos(p); hist.current.clear()
      setStatus(s ? `loaded the saved torso (${s.offsets.length} vertices moved)` : 'a fresh pill: nothing saved yet')
      setLoaded(true)
    }).catch(e => { setStatus(`could not read the saved sculpt (${e}): a fresh pill`); setLoaded(true) })
  }, [pill, setPos])

  const onStroke = useCallback(() => { hist.current.push(posArr()); setRev(r => r + 1) }, [])   // eslint-disable-line react-hooks/exhaustive-deps
  const onDab = useCallback((h: Hit, kind: BrushKind, plane: { p: V3; n: V3 } | null) => {
    const o = opts.current
    applyDab(posArr(), pill, { kind, p: h.p, n: h.n, r: o.radius, s: o.strength, mirror: o.mirror, plane: plane ?? undefined })
    refresh(); setRev(r => r + 1)
  }, [pill, refresh])   // eslint-disable-line react-hooks/exhaustive-deps

  const undo = useCallback(() => { const p = hist.current.undo(posArr()); if (p) setPos(p) }, [setPos])   // eslint-disable-line react-hooks/exhaustive-deps
  const redo = useCallback(() => { const p = hist.current.redo(posArr()); if (p) setPos(p) }, [setPos])   // eslint-disable-line react-hooks/exhaustive-deps
  const resetPill = () => { hist.current.push(posArr()); setPos(new Float32Array(pill.pos)); setStatus('back to the pill (undo brings it back; save to keep it)') }
  const resetView = useCallback(() => {
    const o = orbit.current; if (!o) return
    o.object.position.set(...HOME.cam); o.target.set(...HOME.target); o.update()
  }, [])
  const dirty = useMemo(() => { const p = posArr(); for (let i = 0; i < p.length; i++) if (p[i] !== savedPos.current[i]) return true; return false }, [rev])   // eslint-disable-line react-hooks/exhaustive-deps

  const save = async () => {
    setStatus('saving...')
    try {
      const offsets = offsetsOf(posArr(), pill.pos)
      const body = offsets.length ? { piece: PIECE, base: PILL_ID, offsets } : { piece: PIECE, remove: true }
      const r = await fetch('/shimmer/save-sculpt', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) })
      const j = await r.json()
      if (!r.ok || !j.ok) throw new Error(j.error ?? `HTTP ${r.status}`)
      savedPos.current = new Float32Array(posArr()); setRev(x => x + 1)
      setStatus(offsets.length ? `saved the torso: ${j.moved} vertices moved` : 'saved: the torso is the plain pill')
    } catch (e) { setStatus(`save failed: ${e instanceof Error ? e.message : e}`) }
  }

  // keys: 1-4 brush, [ ] radius, - = strength, X mirror, ctrl+z undo, ctrl+shift+z / ctrl+y redo, Home reset view, Esc close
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
      else if (e.key === 'Home') resetView()
      else if (e.key === 'Escape') onClose()
    }
    window.addEventListener('keydown', k)
    return () => window.removeEventListener('keydown', k)
  }, [undo, redo, resetView, onClose])

  // read-only probe for scripts/m301-sculpt-check.mts
  useEffect(() => {
    const w = window as unknown as { __sculpt?: object }
    w.__sculpt = {
      count: pill.count,
      pos: () => Array.from(posArr()),
      base: () => Array.from(pill.pos),
      mirrorOf: (i: number) => pill.mirror[i],
      nbrs: (i: number) => Array.from(pill.nbr.slice(pill.nbrStart[i], pill.nbrStart[i + 1])),
      state: () => ({ ...opts.current, depth: hist.current.depth, loaded, dirty }),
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
          <Sculptor geo={geo} wrap={wrap} opts={opts} onStroke={onStroke} orbit={orbit} onDab={onDab} />
        </Canvas>
        <div style={{ position: 'absolute', left: 10, bottom: 8, fontSize: 10, color: '#a9a3b8', pointerEvents: 'none' }}>
          drag on the piece = sculpt · drag off it = orbit · right-drag = pan · wheel = zoom · shift = smooth
        </div>
      </div>
      <aside className="sc-side">
        <div style={{ display: 'flex', gap: 8, alignItems: 'center', marginBottom: 6 }}>
          <span className="gx-title" style={{ fontSize: 12, letterSpacing: '0.12em', textTransform: 'uppercase', color: '#c8b98a' }}>Sculpt: torso</span>
          <span style={{ flex: 1 }} />
          {btn('close', true, 'Back to the bench', onClose)}
        </div>
        <div data-sculpt-status style={{ fontSize: 11, color: status.startsWith('save failed') || status.startsWith('could not') ? '#e88' : '#9ac49a', minHeight: 16 }}>{status}{dirty ? ' · unsaved changes' : ''}</div>
        <h2 className="gx-label" style={{ ...label, letterSpacing: '0.14em', color: '#7f7a8c', margin: '10px 0 4px' }}>BRUSH</h2>
        <div style={{ display: 'flex', gap: 4, flexWrap: 'wrap' }}>
          {BRUSHES.map(b => <button key={b.id} data-sculpt-brush={b.id} data-on={brush === b.id ? '1' : '0'} onClick={() => setBrush(b.id)} style={{ ...chip, opacity: brush === b.id ? 1 : 0.5 }}>{b.label} <span style={{ opacity: 0.5 }}>{b.key}</span></button>)}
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
          {btn('mirror', mirror, mirror ? 'X mirror on' : 'X mirror off', () => setMirror(m => !m))}
          {btn('undo', true, 'Undo', undo, {}, !hist.current.canUndo)}
          {btn('redo', true, 'Redo', redo, {}, !hist.current.canRedo)}
          {btn('reset-view', true, 'Reset view', resetView)}
        </div>
        <div style={{ display: 'flex', gap: 4, flexWrap: 'wrap', marginTop: 10 }}>
          {btn('reset-pill', true, 'Reset to pill', resetPill)}
          {btn('save', dirty, 'Save', save, { background: dirty ? '#3c5a3a' : '#211f2b' }, !loaded || !dirty)}
        </div>
        <p style={{ fontSize: 10, color: '#6f6a7c', lineHeight: 1.5, marginTop: 12 }}>
          The pill keeps its {pill.count} vertices: brushes only move them, so the torso stays riggable. Save keeps the moved
          vertices as offsets (open/shared/sculpts.json). Keys: 1-4 brush · X mirror · ctrl+z undo · ctrl+shift+z redo · Home view.
        </p>
      </aside>
    </div>
  )
}
