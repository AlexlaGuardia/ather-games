'use client'
// BETA M292 s1 (sprites, 2026-11-29): THE MOVE WORKBENCH. Spec: /root/cortex/watch/packets/2026-11-29-fx-pool-move-workbench.md §3.
// Left = the COLLECTION (move-list.ts: Tacticals / Signatures / Spirit movelists) with a status pill each (untuned / tuned / locked);
// main = M296's TWIN VIEW (one Canvas, two scissor panels: the caster's first-person lens + a third-person orbit) and its TIMELINE
// (play, loop, 0.25x, scrub); right = SLIDERS GENERATED from fx-pool-core FX_PARAMS + move-fx MOVE_SHARED (no hand-made slider);
// a COST METER (live particles from the pool, draw calls from renderer.info over both panels) + a low-quality preview toggle;
// SAVE = /shimmer/save-moves -> open/shared/move-fx.json, which the game reads at the next deploy.
// The FX is the game's own pool (shared/fx-pool.ts). The bench pins window.__fxNow = EPOCH + timeline t, and (re)fires the burst
// at EPOCH, so scrubbing or 0.25x drives the particles in both panels exactly (the shader is a pure function of the clock).
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { useFrame, useThree } from '@react-three/fiber'
import * as THREE from 'three'
import { TwinView, onLayer, ONLY_ORBIT, type FpEye, type Orbit } from '../anim/twin-view'
import { Timeline, type AnimClock } from '../anim/timeline'
import { EYE_STAND } from '../../../open/shared/locomotion'
import { FxPool } from '../../../open/shared/fx-pool'
import { FX_PARAMS, FX_PRESETS, FX_CAP, parsePreset, type FxPreset } from '../../../open/shared/fx-pool-core'
import { baseKeyOf, cleanEntry, copySettings, defaultEntry, moveArea, puffLineOf, shapeRadius, MOVE_SHARED, MOVE_STATUS, variantKeyFor, type MoveFxEntry, type MoveStatus,
  AREA_SECS, MOVE_TARGETING, areaSecsOf, atFor, clipLength, codeAreaSecs, isPlacedKeeper, previewSchedule, targetingFor, targetingOf, type MoveTargeting,
  WALL_SHAPES, LINE_LEN, LINE_WIDTH, codeWallShape, lineOf, lineLenOf, lineWidthOf, wallShapeOf, type WallShape,
  LINE_HEIGHT, lineHeightOf, solidLineOf, DASH_DIST, DASH_SPEED, isDashKeeper, dashOf, BOLT_SPEED, isBoltKeeper, boltSpeedOf, benchTravel, STICK_SECS, STICK_DPS, BREAK_SECS, isStickKeeper, stickOf, VOLLEY_N, VOLLEY_SPREAD, VOLLEY_TURN, isVolleyKeeper, volleyOf } from '../../../open/shared/move-fx'
import { GRAPPLE_REACH, GRAPPLE_PULL, GRAPPLE_LAUNCH } from '../../../open/shared/grapple'   // M440
import { grappleOf, isGrappleMove } from '../../../open/shared/move-fx'
import { bubbleOf, isBubbleMove } from '../../../open/shared/move-fx'   // M451
import { BUBBLE_SECS, BUBBLE_HP, BUBBLE_RANGE } from '../../../open/shared/bubble'
import { lineAngleAcross, wallLineScale, wallLineSpots } from '../../../open/shared/wall-line'   // M428 s2: a LINE wall's preview
import { cleanShape, inDome, shapeKindsFor, SHAPE_DEFAULTS, SHAPE_PARAMS, type MoveShape, type ShapeKind } from '../../../open/shared/move-shape-core'
import { ShapeLayer } from '../../../open/shared/move-shape'
import { flashAt, HIT_FEEL, MOVE_HIT_PARAMS, shakeAt, StopClocks, type HitFeel } from '../../../open/shared/hit-feel'
import { levelOf } from '../cost-meter'
import { benchMoves, benchElements, GROUP_LABEL, moveInfo, shelfOf, SHELF_LABEL, SHELVES, soundOptions, type BenchGroup, type BenchMove } from './move-list'

const EPOCH = 1000
/** where the burst plays: the caster's right hand (caster at the origin facing +Z) or on the target dummy */
const AT_POS = { hand: [0.28, EYE_STAND - 0.35, 0.5], target: [0, 1.0, 6] } as const
/** the cost meter's particle budget for ONE move: a quarter of the low tier's whole pool (FX_CAP.low), so four casts at once
 *  still fit a low-quality machine. A choice, flagged as one. */
export const MOVE_PARTICLE_BUDGET = FX_CAP.low / 4
/** low-quality preview: the pool at its low tier + half density (what a remote player's cast would run at) */
const LOW_DENSITY = 0.5

const PILL: Record<MoveStatus, string> = { untuned: '#5c5868', tuned: '#c08a2e', locked: '#3f8f5a' }
const ui: React.CSSProperties = { background: '#211f2b', border: '1px solid #38344a', color: '#ddd6ea', fontSize: 11, borderRadius: 4 }
const chip: React.CSSProperties = { ...ui, padding: '4px 9px', cursor: 'pointer' }

type W = Window & { __fxNow?: number; __moveBench?: Record<string, unknown> }

/** s2 HIT FEEL preview: the hit lands on the dummy at HIT_AT s into the clip (a bench marker, not a move timing) */
export const HIT_AT = 0.1
function Stage({ target: tRef }: { target?: React.MutableRefObject<THREE.Mesh | null> }) {
  // the caster (seen only in the orbit panel: the game hides your own body in first person) + a target dummy + ground
  const caster = useMemo(() => {
    const g = new THREE.Group()
    const body = new THREE.Mesh(new THREE.CapsuleGeometry(0.28, EYE_STAND - 0.7, 4, 12), new THREE.MeshStandardMaterial({ color: '#6d6a8a', roughness: 0.8 }))
    body.position.y = EYE_STAND / 2 + 0.05
    const nose = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.08, 0.2), new THREE.MeshStandardMaterial({ color: '#e8b04a' }))
    nose.position.set(0, EYE_STAND, 0.3)
    g.add(body, nose); onLayer(g, ONLY_ORBIT); return g
  }, [])
  const target = useMemo(() => {
    const m = new THREE.Mesh(new THREE.CapsuleGeometry(0.32, 1.1, 4, 12), new THREE.MeshStandardMaterial({ color: '#8a5c5c', roughness: 0.9 }))
    m.position.set(0, 0.9, 6); if (tRef) tRef.current = m; return m
  }, [tRef])
  return (
    <>
      <hemisphereLight args={['#dfe9f5', '#4a4636', 1.1]} />
      <directionalLight position={[4, 8, 3]} intensity={1.2} />
      <mesh rotation-x={-Math.PI / 2}><planeGeometry args={[40, 40]} /><meshStandardMaterial color="#6f8a5a" roughness={1} /></mesh>
      <gridHelper args={[40, 40, '#55704a', '#5f7a52']} position-y={0.005} />
      <primitive object={caster} />
      <primitive object={target} />
    </>
  )
}

/** fires + pins the move's burst; reads the cost (live particles, draw calls over both panels) */
/** M426: what the top section picked (targeting + the clip it plays over), read by the drivers each frame */
export interface BenchPlan { targeting: MoveTargeting; secs: number; clip: number; travel?: number
  /** M428 s2: a LOCATION move whose wall is a LINE: { len, w }, laid across the caster's facing at the ground spot; null = a disc */
  line?: { len: number; w: number } | null
  /** M435: that line saved SOLID: it stands as an upright slab `h` m tall (the game's cover); null = not solid */
  solid?: { len: number; w: number; h: number } | null }
/** M428 s2: the bench caster faces +Z, so a line wall lies across it (along x) at the ground spot, as runCast lays it in the game */
const BENCH_LINE_ANG = lineAngleAcross(0, 1)
const lerp3 = (a: readonly number[], b: readonly number[], k: number) => [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k, a[2] + (b[2] - a[2]) * k]
/** M426: where each preview burst stands: a LOCATION on the ground at the target spot, SELF round the caster's chest, a PROJECTILE
 *  k of the way from the casting hand to the target dummy */
/** M442: the bench bolt's path, hand to dummy (m) */
const HAND_TO_TARGET = Math.hypot(AT_POS.target[0] - AT_POS.hand[0], AT_POS.target[1] - AT_POS.hand[1], AT_POS.target[2] - AT_POS.hand[2])
const GROUND_SPOT = [AT_POS.target[0], 0.1, AT_POS.target[2]] as const, CASTER_SPOT = [0, 1.0, 0] as const
const emitPos = (at: 'ground' | 'caster' | 'path', k: number) => at === 'ground' ? [...GROUND_SPOT] : at === 'caster' ? [...CASTER_SPOT] : lerp3(AT_POS.hand, AT_POS.target, k)

function FxDriver({ entry, plan, clock, loop, low, gen, cost }: {
  entry: React.MutableRefObject<MoveFxEntry>; plan: React.MutableRefObject<BenchPlan>; clock: React.MutableRefObject<AnimClock>; loop: React.MutableRefObject<boolean>
  low: boolean; gen: React.MutableRefObject<number>; cost: React.MutableRefObject<{ live: number; calls: number; tris: number }>
}) {
  const scene = useThree(s => s.scene), gl = useThree(s => s.gl)
  const pool = useMemo(() => new FxPool(low ? 'low' : 'high'), [low])
  useEffect(() => {
    scene.add(pool.points)
    return () => { scene.remove(pool.points); pool.points.geometry.dispose(); (pool.points.material as THREE.Material).dispose() }
  }, [pool, scene])
  useEffect(() => { gl.info.autoReset = false; return () => { gl.info.autoReset = true; delete (window as W).__fxNow } }, [gl])
  const fired = useRef({ ids: [] as number[], gen: -1, cycle: -1, pool: null as FxPool | null }), cycle = useRef(0), frame = useRef(0)
  // M428 s2: the line wall's footprint on the bench floor (a flat strip along the line), shown while a LINE location move plays
  const strip = useMemo(() => {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ color: '#ff9a50', transparent: true, opacity: 0.35, depthWrite: false, side: THREE.DoubleSide }))
    m.rotation.set(-Math.PI / 2, 0, -BENCH_LINE_ANG); m.position.set(GROUND_SPOT[0], 0.03, GROUND_SPOT[2]); m.visible = false; return m
  }, [])
  useEffect(() => { scene.add(strip); return () => { scene.remove(strip); strip.geometry.dispose(); (strip.material as THREE.Material).dispose() } }, [scene, strip])
  // M435: a SOLID line's body: an upright slab along the line, in the move's colour, as the game draws it (combat-layer FieldDiscs)
  const slab = useMemo(() => {
    const m = new THREE.Mesh(new THREE.BoxGeometry(1, 1, 1), new THREE.MeshLambertMaterial({ color: '#ff9a50', transparent: true, opacity: 0.95 }))
    m.rotation.set(0, -BENCH_LINE_ANG, 0); m.visible = false; return m
  }, [])
  useEffect(() => { scene.add(slab); return () => { scene.remove(slab); slab.geometry.dispose(); (slab.material as THREE.Material).dispose() } }, [scene, slab])
  useFrame((_, dt) => {
    const c = clock.current, e = entry.current, w = window as W, pl = plan.current, len = pl.clip
    if (c.playing) {
      c.t += Math.min(dt, 0.1) * c.rate
      if (c.t >= len) { if (loop.current) { c.t %= len; cycle.current++ } else { c.t = len; c.playing = false } }
    }
    c.t = Math.min(len, Math.max(0, c.t))
    const f = fired.current
    if (f.gen !== gen.current || f.cycle !== cycle.current || f.pool !== pool) {
      for (const id of f.ids) pool.kill(id)
      // M426: the whole clip's bursts, each born at its own clip second (the pool's clock is pinned, so a scrub replays it exactly)
      const sched = previewSchedule(pl.targeting, len, e.fx.life[1], pl.travel)   // M442: a keeper bolt crosses at its own Speed
      const L = pl.targeting === 'location' && pl.line ? { ang: BENCH_LINE_ANG, ...pl.line } : null
      const spots = L ? wallLineSpots(GROUND_SPOT[0], GROUND_SPOT[2], L) : null
      f.ids = sched.flatMap(s => {
        w.__fxNow = EPOCH + s.t
        const p = emitPos(s.at, s.k), d = (low ? LOW_DENSITY : 1) * s.density
        // M428 s2: a LINE wall lays the look end to end along the line, each burst fitted to its width (as move-fx-view does in the game)
        if (spots && L && s.at === 'ground') { const sc = wallLineScale(e.fx.spread[1], e.fx.floor, e.scale, L.w)
          return spots.map(q => pool.emit(e.fx, { x: q.x, y: p[1], z: q.z, scale: sc, sizeScale: e.scale * 0.08, density: d * Math.min(1, 4 / spots.length + 0.25) })) }
        return [pool.emit(e.fx, { x: p[0], y: p[1], z: p[2], scale: e.scale, density: d })]
      })
      strip.visible = !!L; if (L) strip.scale.set(L.len, L.w, 1)
      const S = L ? pl.solid : null
      slab.visible = !!S
      if (S) { slab.scale.set(S.len, S.h, S.w); slab.position.set(GROUND_SPOT[0], S.h / 2, GROUND_SPOT[2])
        const mat = slab.material as THREE.MeshLambertMaterial; mat.color.set(e.fx.color[0]); mat.emissive.set(e.fx.color[0]); mat.emissiveIntensity = 0.25 }
      const a = sched[0], z = sched[sched.length - 1]
      w.__moveBench = { ...w.__moveBench, plan: { targeting: pl.targeting, secs: pl.secs, clip: len, emits: sched.length, first: a && emitPos(a.at, a.k), last: z && emitPos(z.at, z.k), lastT: z?.t ?? 0,
        line: L ? { ...L, spots: spots!.length, ends: [spots![0], spots![spots!.length - 1]] } : null, solid: L && pl.solid ? { ...pl.solid } : null } }
      f.gen = gen.current; f.cycle = cycle.current; f.pool = pool
    }
    w.__fxNow = EPOCH + c.t
    pool.points.visible = true   // a scrub back must bring dead particles back (the pool hides itself past its last death)
  }, 0)
  useFrame(() => {   // after the twin view's two renders (priority 1)
    const i = gl.info.render
    cost.current.calls = i.calls; cost.current.tris = i.triangles
    if (++frame.current % 6 === 0) cost.current.live = pool.live()
    gl.info.reset()
    const w = window as W
    w.__moveBench = { ...w.__moveBench, live: cost.current.live, calls: cost.current.calls, t: clock.current.t, rate: clock.current.rate, fxNow: w.__fxNow, count: entry.current.fx.count, cap: pool.ring.cap, tier: pool.tier, frames: frame.current }
  }, 2)
  return null
}

/** M409: plays the entry's SHAPE layer (ring / dome) on the bench floor, fired at EPOCH like the burst so the timeline scrubs it.
 *  A ring 'after beam' lands on the target dummy; otherwise it (and a dome) sits under where the burst plays. The dummy turns
 *  see-through while a live dome holds it and not the caster (a preview of the keeper hide, Hush's rule; cast.ts owns the real one). */
function ShapeDriver({ entry, sel, clock, gen, target }: {
  entry: React.MutableRefObject<MoveFxEntry>; sel: React.MutableRefObject<string>; clock: React.MutableRefObject<AnimClock>
  gen: React.MutableRefObject<number>; target: React.MutableRefObject<THREE.Mesh | null>
}) {
  const scene = useThree(s => s.scene)
  const layer = useMemo(() => new ShapeLayer(), [])
  useEffect(() => { layer.addTo(scene); return () => layer.dispose() }, [layer, scene])
  const fired = useRef({ gen: -1, t: -1 })
  useFrame(() => {
    const e = entry.current, sh = e.shape, f = fired.current, t = clock.current.t, w = window as W
    if (f.gen !== gen.current || t < f.t) {   // a knob changed, or the clock went back (loop / scrub): re-fire at EPOCH
      layer.stop()
      if (sh) {
        const p = sh.kind === 'ring' && sh.afterBeam ? AT_POS.target : AT_POS[e.at]
        const PL = puffLineOf(sel.current, e)   // M443: puff + Line = the cloud along the line wall, across the caster (as the game lays it)
        layer.play(sh, p[0], 0, p[2], shapeRadius(sel.current, sh), EPOCH, PL ? { ang: BENCH_LINE_ANG, ...PL } : null)
      }
      f.gen = gen.current
    }
    f.t = t
    if (sh) layer.wake()
    let hidden = false
    const m = target.current
    if (sh?.kind === 'dome') {
      const p = AT_POS[e.at], r = shapeRadius(sel.current, sh)
      const d = { x: p[0], z: p[2], radius: r }
      hidden = t >= 0 && t <= sh.duration && inDome(d, AT_POS.target[0], AT_POS.target[2]) && !inDome(d, 0, 0)
    }
    if (m) { const mat = m.material as THREE.MeshStandardMaterial; if (!mat.transparent) { mat.transparent = true; mat.needsUpdate = true } mat.opacity = hidden ? 0.25 : 1 }
    w.__moveBench = { ...w.__moveBench, shape: sh ? { kind: sh.kind, radius: shapeRadius(sel.current, sh), area: moveArea(sel.current), hidden, ring: layer.ring.visible, dome: layer.dome.visible, puffs: layer.dome.count, puff: sh.kind === 'dome' ? layer.puffNow : null } : null }
  }, 0)
  return null
}

/** s2: plays the move's HIT FEEL on the dummy, driven by the timeline (so 0.25x and scrubbing show it exactly): the dummy's
 *  sway HOLDS through the hit-stop, it flashes, and the panels shake by the same screen px the game shakes (hit-feel.ts). */
function HitPreview({ feel, clock, target, shakeEl }: {
  feel: React.MutableRefObject<Readonly<HitFeel>>; clock: React.MutableRefObject<AnimClock>; target: React.MutableRefObject<THREE.Mesh | null>
  shakeEl: React.MutableRefObject<HTMLDivElement | null>
}) {
  const o = useMemo(() => ({ x: 0, y: 0 }), [])
  useFrame(() => {
    const f = feel.current, t = clock.current.t, ms = (t - HIT_AT) * 1000
    // the dummy's pose clock: a StopClocks replay of one stop at HIT_AT (pure: the same t = the same pose, scrub-safe)
    const sc = new StopClocks(); sc.stop(1, HIT_AT, f.stopMs / 1000)
    const pose = t >= HIT_AT ? sc.time(1, t) : t, stopped = sc.stopped(1, t)
    const m = target.current
    if (m) {
      m.rotation.z = Math.sin(pose * 7) * 0.12 * (t >= HIT_AT ? 1 : 0.3)
      const k = flashAt(ms, f.flashMs, f.flash), mat = m.material as THREE.MeshStandardMaterial
      mat.emissive.setRGB(0.9 * k, 0.92 * k, k)
    }
    shakeAt(ms, f.shakeMs, f.shakePx, f.shakeHz, o)
    if (shakeEl.current) shakeEl.current.style.transform = o.x || o.y ? `translate(${o.x.toFixed(2)}px,${o.y.toFixed(2)}px)` : ''
    const w = window as W
    w.__moveBench = { ...w.__moveBench, hit: { t, stopped, pose, shakeX: o.x, shakeY: o.y, flash: flashAt(ms, f.flashMs, f.flash), stopMs: f.stopMs, shakePx: f.shakePx } }
  }, 1)
  return null
}

function Slider({ label, min, max, step, value, onChange, k }: { label: string; min: number; max: number; step: number; value: number; onChange: (v: number) => void; k: string }) {
  return (
    <label style={{ display: 'grid', gridTemplateColumns: '1fr 44px', gap: 4, alignItems: 'center', fontSize: 11 }}>
      <span style={{ gridColumn: '1 / 3', color: '#9a94a8' }}>{label}</span>
      <input data-knob={k} type="range" min={min} max={max} step={step} value={value} onChange={ev => onChange(Number(ev.target.value))} />
      <span style={{ fontVariantNumeric: 'tabular-nums', textAlign: 'right' }}>{Number(value.toFixed(3))}</span>
    </label>
  )
}

/** every knob of FX_PARAMS + MOVE_SHARED, generated from the declarations */
function Knobs({ d, set }: { d: MoveFxEntry; set: (d: MoveFxEntry) => void }) {
  const fx = d.fx as unknown as Record<string, unknown>
  const setFx = (k: string, v: unknown) => set({ ...d, fx: parsePreset({ ...d.fx, [k]: v }, d.fx) })
  return (
    <div style={{ display: 'grid', gap: 6 }}>
      {(MOVE_SHARED.filter(s => s.key !== 'at') as typeof MOVE_SHARED).map(s => s.kind === 'num'
        ? <Slider key={s.key} k={s.key} label={s.label} min={s.min} max={s.max} step={s.step} value={d[s.key]} onChange={v => set({ ...d, [s.key]: v })} />
        : <label key={s.key} style={{ fontSize: 11, color: '#9a94a8' }}>{s.label}{' '}
          <select data-knob={s.key} style={ui} value={d.at} onChange={ev => set({ ...d, at: ev.target.value as MoveFxEntry['at'] })}>{s.options.map(o => <option key={o}>{o}</option>)}</select></label>)}
      <div style={{ borderTop: '1px solid #2c2a38', margin: '2px 0' }} />
      {FX_PARAMS.map(s => {
        const v = fx[s.key]
        if (s.kind === 'num' || s.kind === 'int') return <Slider key={s.key} k={s.key} label={s.label} min={s.min} max={s.max} step={s.step} value={v as number} onChange={x => setFx(s.key, x)} />
        if (s.kind === 'range' || s.kind === 'pair') {
          const [a, b] = v as [number, number], names = s.kind === 'range' ? ['min', 'max'] : ['birth', 'death']
          return <div key={s.key} style={{ display: 'grid', gap: 2 }}>
            <Slider k={`${s.key}.0`} label={`${s.label} · ${names[0]}`} min={s.min} max={s.max} step={s.step} value={a} onChange={x => setFx(s.key, s.kind === 'range' ? [Math.min(x, b), b] : [x, b])} />
            <Slider k={`${s.key}.1`} label={`${s.label} · ${names[1]}`} min={s.min} max={s.max} step={s.step} value={b} onChange={x => setFx(s.key, s.kind === 'range' ? [a, Math.max(x, a)] : [a, x])} />
          </div>
        }
        if (s.kind === 'colors') {
          const [a, b] = v as [string, string]
          return <label key={s.key} style={{ fontSize: 11, color: '#9a94a8', display: 'flex', gap: 6, alignItems: 'center' }}>{s.label}
            <input data-knob="color.0" type="color" value={a} onChange={ev => setFx(s.key, [ev.target.value, b])} />
            <input data-knob="color.1" type="color" value={b} onChange={ev => setFx(s.key, [a, ev.target.value])} /></label>
        }
        return <label key={s.key} style={{ fontSize: 11, color: '#9a94a8' }}>{s.label}{' '}
          <select data-knob={s.key} style={ui} value={v as string} onChange={ev => setFx(s.key, ev.target.value)}>{(('options' in s ? s.options : undefined) ?? []).map((o: string) => <option key={o}>{o}</option>)}</select></label>
      })}
    </div>
  )
}

/** s2: the per-move HIT FEEL group, generated from hit-feel.ts MOVE_HIT_PARAMS. Off = the move's hits use the global table. */
function HitKnobs({ d, set }: { d: MoveFxEntry; set: (d: MoveFxEntry) => void }) {
  const h = d.hit
  return (
    <div data-hit-group style={{ display: 'grid', gap: 6 }}>
      <label style={{ fontSize: 11, display: 'flex', gap: 6, alignItems: 'center', color: '#e8b04a' }}>
        <input data-knob="hit.on" type="checkbox" checked={!!h} onChange={e => { const n = { ...d }; if (e.target.checked) n.hit = { ...HIT_FEEL }; else delete n.hit; set(n) }} />
        hit feel: this move's own {h ? '' : '(off: the global table)'}</label>
      {h && MOVE_HIT_PARAMS.map(p => <Slider key={p.key} k={`hit.${p.key}`} label={p.key === 'flash' ? 'flash strength (0 = off)' : p.label} min={p.min} max={p.max} step={p.step} value={h[p.key]}
        onChange={v => set({ ...d, hit: { ...h, [p.key]: v } })} />)}
    </div>
  )
}

/** M409: the SHAPE layer group, generated from move-shape-core SHAPE_PARAMS. none = the move plays its particles only (as before).
 *  On a move with an engine AREA its radius shows locked to that number (a ring = the hit area, a keeper cloud = its zone, cast.ts openAreaRadius). */
function ShapeKnobs({ d, set, area, moveKey }: { d: MoveFxEntry; set: (d: MoveFxEntry) => void; area: number | null; moveKey: string }) {
  const sh = d.shape, o = sh as unknown as Record<string, unknown> | undefined
  const setKind = (k: string) => { const n = { ...d }; if (k === 'ring' || k === 'dome') n.shape = { ...SHAPE_DEFAULTS[k as ShapeKind] }; else delete n.shape; set(n) }
  const setK = (k: string, v: unknown) => set({ ...d, shape: cleanShape({ ...sh, [k]: v }, moveKey) as MoveShape })
  return (
    <div data-shape-group style={{ display: 'grid', gap: 6 }}>
      <label style={{ fontSize: 11, color: '#e8b04a' }}>shape layer{' '}
        <select data-knob="shape.kind" style={ui} value={sh?.kind ?? ''} onChange={e => setKind(e.target.value)}>
          <option value="">none (particles only)</option>{shapeKindsFor(moveKey).map(k => <option key={k} value={k}>{k === 'ring' ? 'shockwave ring' : 'cloud dome'}</option>)}</select></label>
      {sh?.kind === 'dome' && puffLineOf(moveKey, d) && <div data-puff-line style={{ fontSize: 11, color: '#9a94a8' }}>puffs laid along the Line ({lineOf(moveKey, d)!.len} m)</div>}
      {sh && o && SHAPE_PARAMS[sh.kind].map(p => {
        if (p.kind === 'color') return <label key={p.key} style={{ fontSize: 11, color: '#9a94a8', display: 'flex', gap: 6, alignItems: 'center' }}>{p.label}
          <input data-knob="shape.color" type="color" value={sh.color} onChange={e => setK('color', e.target.value)} /></label>
        if (p.kind === 'bool') return <label key={p.key} style={{ fontSize: 11, color: '#9a94a8', display: 'flex', gap: 6, alignItems: 'center' }}>
          <input data-knob={`shape.${p.key}`} type="checkbox" checked={!!o[p.key]} onChange={e => setK(p.key, e.target.checked)} />{p.label}</label>
        if (p.key === 'radius' && area !== null) return <div key={p.key} data-shape-area={area} style={{ fontSize: 11, color: '#9a94a8' }}>
          radius <b style={{ color: '#ddd6ea' }}>{area} m</b>: locked to this move&apos;s {sh.kind === 'dome' ? 'zone' : 'hit area'}</div>
        return <Slider key={p.key} k={`shape.${p.key}`} label={p.label} min={p.min} max={p.max} step={p.step} value={o[p.key] as number} onChange={v => setK(p.key, v)} />
      })}
    </div>
  )
}

const TARGET_LABEL: Record<MoveTargeting, string> = { location: 'Location', projectile: 'Projectile', self: 'Self' }
const SHAPE_LABEL: Record<WallShape, string> = { disc: 'Disc', line: 'Line' }
/** M428 s2 (Alex 12-05: "Firewall is a LINE"): a LOCATION move's wall SHAPE: a Disc, or a Line across the caster's aim with its
 *  Length and Width. Saved on the move (wallShape, lineLen, lineWidth); unsaved = the move's own (cast.ts `line`, areaSize long). */
function WallShapeKnobs({ moveKey, draft, set }: { moveKey: string; draft: MoveFxEntry; set: (d: MoveFxEntry) => void }) {
  const shape = wallShapeOf(moveKey, draft), own = codeWallShape(moveKey), len = lineLenOf(moveKey, draft), wid = lineWidthOf(draft)
  const hgt = lineHeightOf(draft), keeper = baseKeyOf(moveKey).startsWith('keeper:')
  const lab: React.CSSProperties = { fontSize: 11, color: '#e8b04a', display: 'flex', gap: 6, alignItems: 'center' }
  return (
    <div data-wall-shape={shape} style={{ display: 'flex', gap: 12, alignItems: 'center', flexWrap: 'wrap' }}>
      <div style={{ display: 'flex', gap: 4, alignItems: 'center' }}>
        <span style={{ fontSize: 11, color: '#e8b04a', marginRight: 2 }}>Shape</span>
        {WALL_SHAPES.map(k => <button key={k} data-shape-pick={k} data-on={k === shape ? 1 : 0} onClick={() => set({ ...draft, wallShape: k })}
          style={{ ...chip, background: k === shape ? '#3a3156' : '#211f2b', borderColor: k === shape ? '#a08ae0' : '#38344a', fontWeight: k === shape ? 600 : 400 }}>
          {SHAPE_LABEL[k]}{k === own ? ' ·' : ''}</button>)}
      </div>
      {shape === 'line' && <>
        <label style={lab}>Length
          <input data-knob="lineLen" type="range" min={LINE_LEN.min} max={LINE_LEN.max} step={LINE_LEN.step} value={len} onChange={e => set({ ...draft, wallShape: 'line', lineLen: Number(e.target.value) })} />
          <b style={{ color: '#ddd6ea', fontVariantNumeric: 'tabular-nums', minWidth: 34 }}>{len} m</b></label>
        <label style={lab}>Width
          <input data-knob="lineWidth" type="range" min={LINE_WIDTH.min} max={LINE_WIDTH.max} step={LINE_WIDTH.step} value={wid} onChange={e => set({ ...draft, wallShape: 'line', lineWidth: Number(e.target.value) })} />
          <b style={{ color: '#ddd6ea', fontVariantNumeric: 'tabular-nums', minWidth: 34 }}>{wid} m</b></label>
        {/* M435 (Alex 12-05, Stonewall: "instant cover"): the line's Height, and Solid = it stands as cover for its Duration */}
        <label style={lab}>Height
          <input data-knob="lineHeight" type="range" min={LINE_HEIGHT.min} max={LINE_HEIGHT.max} step={LINE_HEIGHT.step} value={hgt} onChange={e => set({ ...draft, wallShape: 'line', lineHeight: Number(e.target.value) })} />
          <b style={{ color: '#ddd6ea', fontVariantNumeric: 'tabular-nums', minWidth: 34 }}>{hgt} m</b></label>
        {keeper && <label style={lab} title="Stands as cover for its Duration."><input data-knob="lineSolid" type="checkbox" checked={!!draft.lineSolid}
          onChange={e => { const d: MoveFxEntry = { ...draft, wallShape: 'line' }; if (e.target.checked) d.lineSolid = true; else delete d.lineSolid; set(d) }} />Solid</label>}
      </>}
    </div>
  )
}
/** M441 (Alex 12-05, Pressure Lance "shoots the player forward like a lance"): a keeper DASH move's Distance and Speed. Saved on the
 *  move (dashDist, dashSpeed); the game runs them in place of cast.ts's (benchCastSpec). Unsaved = the move's own. */
function DashKnobs({ moveKey, draft, set }: { moveKey: string; draft: MoveFxEntry; set: (d: MoveFxEntry) => void }) {
  const d = dashOf(moveKey, draft), own = dashOf(moveKey, null)
  const lab: React.CSSProperties = { fontSize: 11, color: '#e8b04a', display: 'flex', gap: 6, alignItems: 'center' }
  return (
    <div data-dash-knobs style={{ display: 'flex', gap: 12, alignItems: 'center', flexWrap: 'wrap' }}>
      <label style={lab}>Distance
        <input data-knob="dashDist" type="range" min={DASH_DIST.min} max={DASH_DIST.max} step={DASH_DIST.step} value={d.dist} onChange={e => set({ ...draft, dashDist: Number(e.target.value) })} />
        <b style={{ color: '#ddd6ea', fontVariantNumeric: 'tabular-nums', minWidth: 34 }}>{d.dist} m</b></label>
      <label style={lab}>Speed
        <input data-knob="dashSpeed" type="range" min={DASH_SPEED.min} max={DASH_SPEED.max} step={DASH_SPEED.step} value={d.speed} onChange={e => set({ ...draft, dashSpeed: Number(e.target.value) })} />
        <b style={{ color: '#ddd6ea', fontVariantNumeric: 'tabular-nums', minWidth: 34 }}>{d.speed} m/s</b></label>
      {(draft.dashDist !== undefined || draft.dashSpeed !== undefined) && <button data-act="dash-reset" style={{ ...chip, padding: '1px 6px', fontSize: 10 }}
        onClick={() => { const n = { ...draft }; delete n.dashDist; delete n.dashSpeed; set(n) }}>reset</button>}
      <span style={{ fontSize: 10, color: '#8d86a0' }}>move&apos;s own: {own.dist} m at {own.speed} m/s · the game uses these</span>
    </div>
  )
}
/** BETA M442 (Alex 12-05, "make it so i can tune the speed of projectiles"): a keeper PROJECTILE move's bolt Speed. Saved on the move
 *  (boltSpeed); the game flies the bolt at it (benchCastSpec, combat-casts stepBolts) and the preview crosses at it. Reach stays the move's own. */
function BoltKnobs({ moveKey, draft, set }: { moveKey: string; draft: MoveFxEntry; set: (d: MoveFxEntry) => void }) {
  const v = boltSpeedOf(moveKey, draft), own = boltSpeedOf(moveKey, null)
  const lab: React.CSSProperties = { fontSize: 11, color: '#e8b04a', display: 'flex', gap: 6, alignItems: 'center' }
  return (
    <div data-bolt-knobs style={{ display: 'flex', gap: 12, alignItems: 'center', flexWrap: 'wrap' }}>
      <label style={lab}>Speed
        <input data-knob="boltSpeed" type="range" min={BOLT_SPEED.min} max={BOLT_SPEED.max} step={BOLT_SPEED.step} value={v} onChange={e => set({ ...draft, boltSpeed: Number(e.target.value) })} />
        <b style={{ color: '#ddd6ea', fontVariantNumeric: 'tabular-nums', minWidth: 34 }}>{v} m/s</b></label>
      {draft.boltSpeed !== undefined && <button data-act="bolt-reset" style={{ ...chip, padding: '1px 6px', fontSize: 10 }}
        onClick={() => { const n = { ...draft }; delete n.boltSpeed; set(n) }}>reset</button>}
      <span style={{ fontSize: 10, color: '#8d86a0' }}>move&apos;s own: {own} m/s · the game uses this · reach stays the move&apos;s own</span>
    </div>
  )
}
/** BETA M453 (Flame Barrage, "a burning flock"): a VOLLEY move's Bolts, its Fan (degrees edge to edge) and each bolt's homing Turn
 *  (degrees a second). Saved on the move (volleyN, volleySpread, volleyTurn); the game runs them (benchCastSpec, open/ather/volley.ts). */
function VolleyKnobs({ moveKey, draft, set }: { moveKey: string; draft: MoveFxEntry; set: (d: MoveFxEntry) => void }) {
  const v = volleyOf(moveKey, draft), own = volleyOf(moveKey, null)
  const lab: React.CSSProperties = { fontSize: 11, color: '#e8b04a', display: 'flex', gap: 6, alignItems: 'center' }
  const val: React.CSSProperties = { color: '#ddd6ea', fontVariantNumeric: 'tabular-nums', minWidth: 40 }
  return (
    <div data-volley-knobs style={{ display: 'flex', gap: 12, alignItems: 'center', flexWrap: 'wrap' }}>
      <label style={lab}>Bolts
        <input data-knob="volleyN" type="range" min={VOLLEY_N.min} max={VOLLEY_N.max} step={VOLLEY_N.step} value={v.n} onChange={e => set({ ...draft, volleyN: Number(e.target.value) })} />
        <b style={val}>{v.n}</b></label>
      <label style={lab}>Fan width
        <input data-knob="volleySpread" type="range" min={VOLLEY_SPREAD.min} max={VOLLEY_SPREAD.max} step={VOLLEY_SPREAD.step} value={v.spread} onChange={e => set({ ...draft, volleySpread: Number(e.target.value) })} />
        <b style={val}>{v.spread}° wide</b></label>
      <label style={lab}>Turn rate
        <input data-knob="volleyTurn" type="range" min={VOLLEY_TURN.min} max={VOLLEY_TURN.max} step={VOLLEY_TURN.step} value={v.turn} onChange={e => set({ ...draft, volleyTurn: Number(e.target.value) })} />
        <b style={val}>{v.turn}°/s</b></label>
      {(draft.volleyN !== undefined || draft.volleySpread !== undefined || draft.volleyTurn !== undefined) && <button data-act="volley-reset" style={{ ...chip, padding: '1px 6px', fontSize: 10 }}
        onClick={() => { const n = { ...draft }; delete n.volleyN; delete n.volleySpread; delete n.volleyTurn; set(n) }}>reset</button>}
      <span style={{ fontSize: 10, color: '#8d86a0' }}>move&apos;s own: {own.n} bolts, {own.spread}° fan, {own.turn}°/s turn · the game uses these</span>
    </div>
  )
}
/** BETA M449 (Alex 12-05, Meltbore = the defence breaker): a STICKING move's Stick time on a body, its Burn (damage a second while stuck)
 *  and the Bore time that breaks a SOLID wall it sticks to. Saved on the move (stickSecs, stickDps, breakSecs); the game runs them
 *  (benchCastSpec `stick`, combat-casts stepSticks). Unsaved = the code's (STICK_CODE). */
function StickKnobs({ draft, set }: { draft: MoveFxEntry; set: (d: MoveFxEntry) => void }) {
  const v = stickOf(draft), own = stickOf(null)
  const lab: React.CSSProperties = { fontSize: 11, color: '#e8b04a', display: 'flex', gap: 6, alignItems: 'center' }
  const val: React.CSSProperties = { color: '#ddd6ea', fontVariantNumeric: 'tabular-nums', minWidth: 40 }
  return (
    <div data-stick-knobs style={{ display: 'flex', gap: 12, alignItems: 'center', flexWrap: 'wrap' }}>
      <label style={lab}>Stick time
        <input data-knob="stickSecs" type="range" min={STICK_SECS.min} max={STICK_SECS.max} step={STICK_SECS.step} value={v.secs} onChange={e => set({ ...draft, stickSecs: Number(e.target.value) })} />
        <b style={val}>{v.secs} s</b></label>
      <label style={lab}>Burn damage
        <input data-knob="stickDps" type="range" min={STICK_DPS.min} max={STICK_DPS.max} step={STICK_DPS.step} value={v.dps} onChange={e => set({ ...draft, stickDps: Number(e.target.value) })} />
        <b style={val}>{v.dps} dmg/s</b></label>
      <label style={lab}>Wall break time
        <input data-knob="breakSecs" type="range" min={BREAK_SECS.min} max={BREAK_SECS.max} step={BREAK_SECS.step} value={v.breakSecs} onChange={e => set({ ...draft, breakSecs: Number(e.target.value) })} />
        <b style={val}>{v.breakSecs} s</b></label>
      {(draft.stickSecs !== undefined || draft.stickDps !== undefined || draft.breakSecs !== undefined) && <button data-act="stick-reset" style={{ ...chip, padding: '1px 6px', fontSize: 10 }}
        onClick={() => { const n = { ...draft }; delete n.stickSecs; delete n.stickDps; delete n.breakSecs; set(n) }}>reset</button>}
      <span style={{ fontSize: 10, color: '#8d86a0' }}>move&apos;s own: {own.secs} s, {own.dps} damage/s, a solid wall breaks in {own.breakSecs} s · the game uses these</span>
    </div>
  )
}
/** BETA M451 (Alex 12-05, Threshold = an instant bubble): the bubble's Duration, its Skin HP and the Range a mate may stand at. Saved on
 *  the move (bubbleSecs, bubbleHp, bubbleRange); the game throws the bubble with them (benchCastSpec, shared/bubble.ts). Unsaved = the code's. */
function BubbleKnobs({ moveKey, draft, set }: { moveKey: string; draft: MoveFxEntry; set: (d: MoveFxEntry) => void }) {
  const b = bubbleOf(moveKey, draft), own = bubbleOf(moveKey, null)
  const lab: React.CSSProperties = { fontSize: 11, color: '#e8b04a', display: 'flex', gap: 6, alignItems: 'center' }
  const val: React.CSSProperties = { color: '#ddd6ea', fontVariantNumeric: 'tabular-nums', minWidth: 40 }
  return (
    <div data-bubble-knobs style={{ display: 'flex', gap: 12, alignItems: 'center', flexWrap: 'wrap' }}>
      <label style={lab}>Bubble duration
        <input data-knob="bubbleSecs" type="range" min={BUBBLE_SECS.min} max={BUBBLE_SECS.max} step={BUBBLE_SECS.step} value={b.secs} onChange={e => set({ ...draft, bubbleSecs: Number(e.target.value) })} />
        <b style={val}>{b.secs} s</b></label>
      <label style={lab}>Skin HP
        <input data-knob="bubbleHp" type="range" min={BUBBLE_HP.min} max={BUBBLE_HP.max} step={BUBBLE_HP.step} value={b.hp} onChange={e => set({ ...draft, bubbleHp: Number(e.target.value) })} />
        <b style={val}>{b.hp}</b></label>
      <label style={lab}>Range
        <input data-knob="bubbleRange" type="range" min={BUBBLE_RANGE.min} max={BUBBLE_RANGE.max} step={BUBBLE_RANGE.step} value={b.range} onChange={e => set({ ...draft, bubbleRange: Number(e.target.value) })} />
        <b style={val}>{b.range} m</b></label>
      {(draft.bubbleSecs !== undefined || draft.bubbleHp !== undefined || draft.bubbleRange !== undefined) && <button data-act="bubble-reset" style={{ ...chip, padding: '1px 6px', fontSize: 10 }}
        onClick={() => { const n = { ...draft }; delete n.bubbleSecs; delete n.bubbleHp; delete n.bubbleRange; set(n) }}>reset</button>}
      <span style={{ fontSize: 10, color: '#8d86a0' }}>move&apos;s own: {own.secs} s, {own.hp} HP, {own.range} m · the game uses these</span>
    </div>
  )
}
/** BETA M440 (Alex 12-05, Tidal Arms = a grappling hook): the line's Reach, its Pull speed and the Launch at the end. Saved on the
 *  move (grappleReach, grapplePull, grappleLaunch); the game reels with them (shared/grapple.ts). Unsaved = the code's. */
function GrappleKnobs({ draft, set }: { draft: MoveFxEntry; set: (d: MoveFxEntry) => void }) {
  const g = grappleOf(draft), own = grappleOf(null)
  const lab: React.CSSProperties = { fontSize: 11, color: '#e8b04a', display: 'flex', gap: 6, alignItems: 'center' }
  const val: React.CSSProperties = { color: '#ddd6ea', fontVariantNumeric: 'tabular-nums', minWidth: 44 }
  return (
    <div data-grapple-knobs style={{ display: 'flex', gap: 12, alignItems: 'center', flexWrap: 'wrap' }}>
      <label style={lab}>Reach
        <input data-knob="grappleReach" type="range" min={GRAPPLE_REACH.min} max={GRAPPLE_REACH.max} step={GRAPPLE_REACH.step} value={g.reach} onChange={e => set({ ...draft, grappleReach: Number(e.target.value) })} />
        <b style={val}>{g.reach} m</b></label>
      <label style={lab}>Pull speed
        <input data-knob="grapplePull" type="range" min={GRAPPLE_PULL.min} max={GRAPPLE_PULL.max} step={GRAPPLE_PULL.step} value={g.pull} onChange={e => set({ ...draft, grapplePull: Number(e.target.value) })} />
        <b style={val}>{g.pull} m/s</b></label>
      <label style={lab}>End launch
        <input data-knob="grappleLaunch" type="range" min={GRAPPLE_LAUNCH.min} max={GRAPPLE_LAUNCH.max} step={GRAPPLE_LAUNCH.step} value={g.launch} onChange={e => set({ ...draft, grappleLaunch: Number(e.target.value) })} />
        <b style={val}>{g.launch} m/s</b></label>
      {(draft.grappleReach !== undefined || draft.grapplePull !== undefined || draft.grappleLaunch !== undefined) && <button data-act="grapple-reset" style={{ ...chip, padding: '1px 6px', fontSize: 10 }}
        onClick={() => { const n = { ...draft }; delete n.grappleReach; delete n.grapplePull; delete n.grappleLaunch; set(n) }}>reset</button>}
      <span style={{ fontSize: 10, color: '#8d86a0' }}>move&apos;s own: {own.reach} m, {own.pull} m/s, {own.launch} m/s up · the game uses these</span>
    </div>
  )
}
const TARGET_HINT: Record<MoveTargeting, string> = { location: 'placed on the ground at a spot', projectile: 'travels from caster to target', self: 'on and around the caster' }
/** M426 (Alex 12-04: "SELECTING what I'm fine-tuning is missing"): the TOP of the bench. Pick the move's particle FAMILY and its
 *  TARGETING first (that sets where the preview spawns and how it travels), then the DURATION a location / self effect stays;
 *  the sliders below shape that. Saved on the move (targeting, areaSecs). Damage is not here (balance testing / the sim). */
function MoveSetup({ moveKey, draft, set, targeting, secs, tag }: { moveKey: string; draft: MoveFxEntry; set: (d: MoveFxEntry) => void; targeting: MoveTargeting; secs: number; tag: string }) {
  const own = targetingFor(moveKey, tag), placed = isPlacedKeeper(moveKey), code = codeAreaSecs(moveKey)
  const pickT = (t: MoveTargeting) => { const n = { ...draft, targeting: t, at: atFor(t) }; set(n) }
  const live = targeting === 'location' ? placed && !isBubbleMove(moveKey) : false   // M451: a bubble's time is its own knob (BubbleKnobs)
  return (
    <section data-move-setup style={{ flex: '1 1 100%', display: 'flex', flexWrap: 'wrap', gap: 14, alignItems: 'center', background: '#1a1922', border: '1px solid #3a3156', borderRadius: 6, padding: '8px 10px' }}>
      <label style={{ fontSize: 11, color: '#e8b04a', display: 'flex', gap: 6, alignItems: 'center' }}>Family
        <select data-knob="base" style={{ ...ui, padding: '3px 4px' }} value={draft.base} onChange={e => { const b = e.target.value; set({ ...draft, base: b, fx: parsePreset(FX_PRESETS[b], FX_PRESETS[b]) as FxPreset }) }}>
          {Object.keys(FX_PRESETS).map(k => <option key={k}>{k}</option>)}</select></label>
      <div style={{ display: 'flex', gap: 4, alignItems: 'center' }}>
        <span style={{ fontSize: 11, color: '#e8b04a', marginRight: 2 }}>Targeting</span>
        {MOVE_TARGETING.map(t => <button key={t} data-targeting={t} data-on={t === targeting ? 1 : 0} title={TARGET_HINT[t]} onClick={() => pickT(t)}
          style={{ ...chip, background: t === targeting ? '#3a3156' : '#211f2b', borderColor: t === targeting ? '#a08ae0' : '#38344a', fontWeight: t === targeting ? 600 : 400 }}>
          {TARGET_LABEL[t]}{t === own ? ' ·' : ''}</button>)}
      </div>
      {targeting === 'projectile'
        ? <span data-duration="none" style={{ fontSize: 11, color: '#9a94a8' }}>Duration: none (it travels from caster to target)</span>
        : <label data-duration={secs} style={{ fontSize: 11, color: '#e8b04a', display: 'flex', gap: 6, alignItems: 'center' }}>Duration
          <input data-knob="areaSecs" type="range" min={AREA_SECS.min} max={AREA_SECS.max} step={AREA_SECS.step} value={secs} onChange={e => set({ ...draft, areaSecs: Number(e.target.value) })} />
          <b style={{ color: '#ddd6ea', fontVariantNumeric: 'tabular-nums', minWidth: 34 }}>{secs} s</b>
          {draft.areaSecs !== undefined && <button data-act="duration-reset" style={{ ...chip, padding: '1px 6px', fontSize: 10 }} onClick={() => { const n = { ...draft }; delete n.areaSecs; set(n) }}>reset</button>}</label>}
      {targeting === 'location' && <WallShapeKnobs moveKey={moveKey} draft={draft} set={set} />}
      {isGrappleMove(moveKey) && <GrappleKnobs draft={draft} set={set} />}
      {isBubbleMove(moveKey) && <BubbleKnobs moveKey={moveKey} draft={draft} set={set} />}
      {isDashKeeper(moveKey) && <DashKnobs moveKey={moveKey} draft={draft} set={set} />}
      {isBoltKeeper(moveKey) && <BoltKnobs moveKey={moveKey} draft={draft} set={set} />}
      {isStickKeeper(moveKey) && <StickKnobs draft={draft} set={set} />}
      {isVolleyKeeper(moveKey) && <VolleyKnobs moveKey={moveKey} draft={draft} set={set} />}
      <span data-setup-note data-game-reads={live ? 1 : 0} style={{ fontSize: 10, color: '#8d86a0', flex: '1 1 220px' }}>
        {TARGET_HINT[targeting]} · move&apos;s own: {TARGET_LABEL[own]}{placed ? ` · game default ${code} s` : ''}
        {targeting === 'projectile' ? '' : live ? ' · the game uses this duration' : ' · preview only: the game does not place this move'}</span>
    </section>
  )
}

export default function MoveBench() {
  const moves = useMemo(() => benchMoves(), [])
  const [saved, setSaved] = useState<Record<string, MoveFxEntry>>({})
  const [loaded, setLoaded] = useState(false)
  const [sel, setSel] = useState<string>(() => moves.find(m => !m.unbuilt)?.key ?? moves[0]?.key ?? '')
  const [draft, setDraftState] = useState<MoveFxEntry>(() => { const m = moves.find(x => x.key === sel); return defaultEntry(sel, m?.tag ?? '') })
  const [filter, setFilter] = useState('')
  const [el, setEl] = useState('')   // s2: element chip ('' = all)
  const [copyFrom, setCopyFrom] = useState('')
  const sounds = useMemo(() => soundOptions(), [])
  const targetRef = useRef<THREE.Mesh | null>(null), shakeEl = useRef<HTMLDivElement | null>(null)
  const feel = useRef<Readonly<HitFeel>>(HIT_FEEL)
  const [low, setLow] = useState(false)
  const [msg, setMsg] = useState('')
  const [loopOn, setLoopOn] = useState(true)
  const entry = useRef(draft), gen = useRef(0), loop = useRef(true), selRef = useRef(sel)
  selRef.current = sel
  // M426: the top section's picks (saved on the entry, else the move's own from the game's data)
  const tag = moves.find(m => m.key === baseKeyOf(sel))?.tag ?? ''
  const targeting = targetingOf(sel, draft, tag), secs = areaSecsOf(sel, draft), clip = clipLength(targeting, draft, secs)
  const plan = useRef<BenchPlan>({ targeting, secs, clip })
  plan.current = { targeting, secs, clip, travel: benchTravel(sel, draft, HAND_TO_TARGET), line: targeting === 'location' ? lineOf(sel, draft) : null, solid: targeting === 'location' ? solidLineOf(sel, draft) : null }
  const clock = useRef<AnimClock>({ t: 0, playing: true, rate: 1 })
  const cost = useRef({ live: 0, calls: 0, tris: 0 })
  const fp = useRef<FpEye>({ pos: [0, EYE_STAND, 0], pitch: 0.12 })
  const orbit = useRef<Orbit>({ az: Math.PI / 2, el: 0.25, dist: 12, target: [0, 1, 3] })   // from the side: caster + target both in frame
  const [, bump] = useState(0)
  const setDraft = useCallback((d: MoveFxEntry) => { entry.current = d; feel.current = d.hit ?? HIT_FEEL; gen.current++; setDraftState(d) }, [])

  useEffect(() => {
    fetch('/shimmer/save-moves', { cache: 'no-store' }).then(r => r.ok ? r.json() : Promise.reject(r.status))
      .then(j => { setSaved(j.moves ?? {}); setLoaded(true) }).catch(e => { setMsg(`could not load saves (${e})`); setLoaded(true) })
  }, [])
  const pick = useCallback((key: string, from = saved) => {
    const m = moves.find(x => x.key === baseKeyOf(key))
    setSel(key); setDraft(from[key] ? cleanEntry(from[key]) : defaultEntry(key, m?.tag ?? '')); clock.current.t = 0; clock.current.playing = true; setMsg('')
  }, [moves, saved, setDraft])
  useEffect(() => { if (loaded) pick(sel) }, [loaded])   // eslint-disable-line react-hooks/exhaustive-deps -- once, when the saves arrive

  const post = async (key: string, body: Record<string, unknown>) => {
    const r = await fetch('/shimmer/save-moves', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ key, ...body }) })
    const j = await r.json()
    if (!r.ok) throw new Error(j.error ?? r.status)
    return j
  }
  const save = async () => {
    setMsg('saving...')
    const status: MoveStatus = draft.status === 'untuned' ? 'tuned' : draft.status
    try {
      const j = await post(sel, { entry: { ...draft, status } })
      setSaved(s => ({ ...s, [sel]: j.entry })); setDraft(cleanEntry(j.entry)); setMsg(`saved ${sel} -> ${j.file} (${sel.includes('~') ? 'a variant: bench only' : j.live})`)
    } catch (e) { setMsg(`save failed: ${e instanceof Error ? e.message : e}`) }
  }
  /** s2: the current draft saved as a NEW variant of this move (`<key>~n`), then opened */
  const duplicate = async () => {
    const vk = variantKeyFor(sel, saved); if (!vk) { setMsg('no free variant slot'); return }
    setMsg('saving variant...')
    try {
      const j = await post(vk, { entry: { ...draft, status: draft.status === 'untuned' ? 'tuned' : draft.status } })
      const next = { ...saved, [vk]: j.entry }; setSaved(next); pick(vk, next); setMsg(`saved variant ${vk} (bench only: copy it onto the move to play it in the game)`)
    } catch (e) { setMsg(`variant failed: ${e instanceof Error ? e.message : e}`) }
  }
  const removeVariant = async () => {
    if (!sel.includes('~')) return
    try { await post(sel, { remove: true }); const next = { ...saved }; delete next[sel]; setSaved(next); pick(baseKeyOf(sel), next); setMsg(`removed ${sel}`) }
    catch (e) { setMsg(`remove failed: ${e instanceof Error ? e.message : e}`) }
  }

  // the meter, written to the DOM 4x a second (not a react render per frame)
  const meter = useRef<HTMLDivElement>(null)
  useEffect(() => {
    const id = setInterval(() => {
      const el = meter.current; if (!el) return
      const c = cost.current, lv = levelOf(c.live / MOVE_PARTICLE_BUDGET)
      el.dataset.level = lv
      el.innerHTML = `<b style="color:${lv === 'red' ? '#e05a4a' : lv === 'amber' ? '#e8b04a' : '#6fcf7f'}">${c.live}</b> live particles / ${MOVE_PARTICLE_BUDGET} budget · ${c.calls} draw calls (both panels) · ${(c.tris / 1000).toFixed(1)}k tris`
    }, 250)
    return () => clearInterval(id)
  }, [])

  const groups: BenchGroup[] = ['tacticals', 'signatures', 'spirits']
  const f = filter.trim().toLowerCase()
  const shown = (m: BenchMove) => (!el || m.element === el) && (!f || m.name.toLowerCase().includes(f) || m.element.includes(f) || m.list.includes(f) || m.tag.includes(f))
  const elements = useMemo(() => benchElements(moves), [moves])
  const variantsOf = (k: string) => Object.keys(saved).filter(v => v !== k && baseKeyOf(v) === k).sort()
  const cur = moves.find(m => m.key === baseKeyOf(sel))
  const status = (k: string): MoveStatus => saved[k]?.status ?? 'untuned'

  return (
    <div data-move-bench style={{ display: 'flex', flexWrap: 'wrap', gap: 10, color: '#ddd6ea', fontSize: 12 }}>
      <style>{'.mb-col{max-height:86dvh}@media (max-width:700px){.mb-col{max-height:30dvh;max-width:none!important}}'}</style>
      <MoveSetup moveKey={sel} draft={draft} set={setDraft} targeting={targeting} secs={secs} tag={tag} />
      <aside data-collection className="mb-col" style={{ flex: '1 1 220px', maxWidth: 260, minWidth: 200, overflowY: 'auto', background: '#1a1922', border: '1px solid #2c2a38', borderRadius: 6, padding: 8 }}>
        <input data-knob="filter" placeholder="filter: name, element, species" value={filter} onChange={e => setFilter(e.target.value)} style={{ ...ui, width: '100%', padding: 4, boxSizing: 'border-box', marginBottom: 6 }} />
        <div data-chips style={{ display: 'flex', flexWrap: 'wrap', gap: 3, marginBottom: 4 }}>
          {['', ...elements].map(x => <button key={x || 'all'} data-chip={x || 'all'} onClick={() => setEl(x)} style={{ ...chip, padding: '2px 6px', fontSize: 10, background: el === x ? '#3a3156' : '#211f2b', borderColor: el === x ? '#6a5aa0' : '#38344a' }}>{x || 'all'}</button>)}
        </div>
        {SHELVES.map(sh => {
          const inShelf = moves.filter(m => shelfOf(m) === sh && shown(m))
          return <div key={sh} data-shelf={sh} data-shelf-count={inShelf.length}>
            <div style={{ fontSize: 11, letterSpacing: '0.16em', textTransform: 'uppercase', color: sh === 'in-game' ? '#6fcf7f' : '#8d86a0', margin: '10px 0 2px', paddingBottom: 2, borderBottom: '1px solid #2c2a38' }}>{SHELF_LABEL[sh]} ({inShelf.length})</div>
            {groups.map(g => {
              const list = inShelf.filter(m => m.group === g)
              if (!list.length) return null
              return <div key={g} data-group={g}>
                <div style={{ fontSize: 10, letterSpacing: '0.14em', textTransform: 'uppercase', color: '#e8b04a', margin: '8px 0 4px' }}>{GROUP_LABEL[g]} ({list.length})</div>
                {list.map((m, i) => <div key={m.key}>
                  {g === 'spirits' && m.list !== list[i - 1]?.list ? <div style={{ fontSize: 10, color: '#8d86a0', margin: '4px 0 2px' }}>{m.list}</div> : null}
                  <button data-move={m.key} onClick={() => pick(m.key)} style={{ display: 'flex', width: '100%', gap: 6, alignItems: 'center', textAlign: 'left', padding: '3px 5px', marginBottom: 2, borderRadius: 4, cursor: 'pointer',
                    background: m.key === sel ? '#2c2840' : 'transparent', border: '1px solid ' + (m.key === sel ? '#5a5080' : 'transparent'), color: m.unbuilt ? '#7d778c' : '#ddd6ea', fontSize: 11 }}>
                    <span style={{ flex: 1 }}>{m.name}</span>
                    <span style={{ fontSize: 9, color: '#8d86a0' }}>{g === 'spirits' ? m.element : m.tag}</span>
                    <span data-pill={status(m.key)} style={{ fontSize: 9, padding: '1px 5px', borderRadius: 8, background: PILL[status(m.key)], color: '#fff' }}>{status(m.key)}</span>
                  </button>
                  {variantsOf(m.key).map(v => <button key={v} data-move={v} data-variant-of={m.key} onClick={() => pick(v)} style={{ display: 'flex', width: 'calc(100% - 12px)', marginLeft: 12, gap: 6, padding: '2px 5px', marginBottom: 2, borderRadius: 4, cursor: 'pointer', fontSize: 10, textAlign: 'left',
                    background: v === sel ? '#2c2840' : 'transparent', border: '1px solid ' + (v === sel ? '#5a5080' : 'transparent'), color: '#b8b0c8' }}><span style={{ flex: 1 }}>{m.name} · variant {v.split('~')[1]}</span></button>)}
                </div>)}
              </div>
            })}
          </div>
        })}
      </aside>

      <main style={{ flex: '3 1 420px', minWidth: 300, display: 'flex', flexDirection: 'column', gap: 8 }}>
        <div style={{ display: 'flex', gap: 8, alignItems: 'baseline', flexWrap: 'wrap' }}>
          <b data-selected={sel} style={{ fontSize: 14 }}>{cur?.name ?? sel}{sel.includes('~') ? ` · variant ${sel.split('~')[1]}` : ''}</b>
          <span style={{ color: '#9a94a8', fontSize: 11 }}>{cur ? `${GROUP_LABEL[cur.group]} · ${cur.group === 'spirits' ? `${cur.list} · ${cur.element} · ${cur.tag}` : cur.tag}${cur.unbuilt ? ' · no sim shape yet' : ''}` : ''}</span>
        </div>
        <div style={{ height: 'min(56dvh, 520px)', minHeight: 320, borderRadius: 6, overflow: 'hidden', border: '1px solid #2c2a38' }}>
          <div ref={shakeEl} data-shake style={{ width: '100%', height: '100%' }}>
            <TwinView fp={fp} orbit={orbit}>
              <Stage target={targetRef} />
              <FxDriver entry={entry} plan={plan} clock={clock} loop={loop} low={low} gen={gen} cost={cost} />
              <ShapeDriver entry={entry} sel={selRef} clock={clock} gen={gen} target={targetRef} />
              <HitPreview feel={feel} clock={clock} target={targetRef} shakeEl={shakeEl} />
            </TwinView>
          </div>
        </div>
        <Timeline clip={{ dur: clip, loop: loopOn, tracks: {} }} tracks={[]} track="" sel={null} clock={clock}
          onClip={c => { loop.current = c.loop; setLoopOn(c.loop); if (c.dur !== clip) setDraft(targeting === 'projectile' ? { ...draft, dur: Math.min(4, Math.max(0.3, c.dur)) } : { ...draft, areaSecs: Math.min(AREA_SECS.max, Math.max(AREA_SECS.min, c.dur)) }) }}
          onTrack={() => {}} onSel={() => {}} onTick={() => { if (clock.current.playing && clock.current.t >= clip) clock.current.t = 0; bump(n => n + 1) }} />
        {(i => <div data-move-info={i?.desc ? 'desc' : 'none'} style={{ background: '#1a1922', border: '1px solid #2c2a38', borderRadius: 6, padding: '6px 8px', fontSize: 11, lineHeight: 1.45 }}>
          <div data-move-desc style={{ color: i?.desc ? '#ddd6ea' : '#8d86a0', fontStyle: i?.desc ? 'normal' : 'italic' }}>{i?.desc ?? 'No description yet'}</div>
          {i && <div style={{ display: 'flex', flexWrap: 'wrap', gap: '2px 10px', marginTop: 4, color: '#9a94a8' }}>{i.facts.map(([k, v]) => <span key={k}><span style={{ color: '#7d778c' }}>{k}</span> {v}</span>)}</div>}
        </div>)(moveInfo(sel))}
        <div style={{ display: 'flex', gap: 10, alignItems: 'center', flexWrap: 'wrap', fontSize: 11 }}>
          <div ref={meter} data-cost style={{ fontVariantNumeric: 'tabular-nums' }} />
          <label style={{ display: 'flex', gap: 4, alignItems: 'center', marginLeft: 'auto' }}>
            <input data-knob="low" type="checkbox" checked={low} onChange={e => { setLow(e.target.checked); gen.current++ }} /> low-quality preview</label>
        </div>
      </main>

      <aside data-sliders style={{ flex: '1 1 240px', maxWidth: 300, minWidth: 220, maxHeight: '86dvh', overflowY: 'auto', background: '#1a1922', border: '1px solid #2c2a38', borderRadius: 6, padding: 8, display: 'grid', gap: 8, alignContent: 'start' }}>
        <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', alignItems: 'center' }}>
          <button data-act="save" style={{ ...chip, background: '#3a3156', borderColor: '#6a5aa0' }} onClick={save}>Save</button>
          <button data-act="revert" style={chip} onClick={() => pick(sel)}>Revert</button>
          <button data-act="variant" style={chip} onClick={duplicate} title="save these settings as a new variant of this move">Duplicate as variant</button>
          {sel.includes('~') && <button data-act="remove-variant" style={chip} onClick={removeVariant}>Remove variant</button>}
          <label style={{ fontSize: 11 }}>status{' '}
            <select data-knob="status" style={ui} value={draft.status} onChange={e => setDraft({ ...draft, status: e.target.value as MoveStatus })}>
              {MOVE_STATUS.map(s => <option key={s}>{s}</option>)}</select></label>
        </div>
        <div data-msg style={{ fontSize: 10, color: '#9a94a8', minHeight: 12, wordBreak: 'break-all' }}>{msg}</div>
        <label style={{ fontSize: 11, color: '#9a94a8' }}>note
          <input data-knob="note" value={draft.note} maxLength={200} onChange={e => setDraft({ ...draft, note: e.target.value })} style={{ ...ui, width: '100%', padding: 3, boxSizing: 'border-box' }} /></label>
        <label style={{ fontSize: 11, color: '#9a94a8', display: 'flex', gap: 4, alignItems: 'center', flexWrap: 'wrap' }}>copy settings from{' '}
          <select data-knob="copy-from" style={{ ...ui, maxWidth: 150 }} value={copyFrom} onChange={e => setCopyFrom(e.target.value)}>
            <option value="">(a saved move)</option>
            {Object.keys(saved).filter(k => k !== sel).sort().map(k => <option key={k} value={k}>{(moves.find(m => m.key === baseKeyOf(k))?.name ?? k) + (k.includes('~') ? ` · variant ${k.split('~')[1]}` : '')}</option>)}</select>
          <button data-act="copy" style={chip} disabled={!copyFrom || !saved[copyFrom]} onClick={() => { setDraft(copySettings(saved[copyFrom], draft, sel)); setMsg(`copied ${copyFrom}'s settings (not saved yet)`) }}>Copy</button></label>
        <label style={{ fontSize: 11, color: '#9a94a8' }}>sound slot (M298, sounds.json)
          <select data-knob="sound" style={{ ...ui, width: '100%' }} value={draft.sound} onChange={e => setDraft({ ...draft, sound: e.target.value })}>
            <option value="">none yet</option>
            {draft.sound && !sounds.some(o => o.id === draft.sound) ? <option value={draft.sound}>{draft.sound} (not in sounds.json)</option> : null}
            {sounds.filter(o => o.id.startsWith(`move-${baseKeyOf(sel).split(':')[1]}-`)).map(o => <option key={o.id} value={o.id}>{o.id}{o.status === 'needed' ? ' (needed)' : ''}</option>)}
            <option disabled>──────────</option>
            {sounds.filter(o => !o.id.startsWith(`move-${baseKeyOf(sel).split(':')[1]}-`)).map(o => <option key={o.id} value={o.id}>{o.id}{o.status === 'needed' ? ' (needed)' : ''}</option>)}
          </select>
          {(s => s ? <span data-sound-status={s.status} style={{ fontSize: 10, color: s.status === 'needed' ? '#e8b04a' : '#6fcf7f' }}>{s.status === 'needed' ? 'needed: no recording yet (M298)' : s.status}</span> : null)(sounds.find(o => o.id === draft.sound))}</label>
        <HitKnobs d={draft} set={setDraft} />
        <div style={{ borderTop: '1px solid #2c2a38', margin: '2px 0' }} /><ShapeKnobs d={draft} set={setDraft} area={moveArea(sel)} moveKey={sel} />
        <div style={{ borderTop: '1px solid #2c2a38', margin: '2px 0' }} />
        <Knobs d={draft} set={setDraft} />
      </aside>
    </div>
  )
}
