'use client'

/**
 * THE KEEPER BODY BENCH (Alex 11-17; proportion sliders BETA M103, Alex 11-23).
 *
 * PROPORTIONS (the default view): the keeper that ships (open/shared/keeper-figure.ts) for each of its 6 models, Frame
 * (Small / Medium / Large) x Torso (Broad / Curved), with a slider per dial (open/shared/keeper-proportions.ts): the SIZE of
 * each part and the SPACING between them. Save writes open/shared/keeper-proportions.json through the owner-gated
 * /shimmer/save-keeper-proportions; the game, the creator and the Character doll all build from that file, LIVE AT THE NEXT
 * DEPLOY (the bench itself reads the file live, so save + reload shows the saved shape at once). Floating limbs stay
 * (Alex 11-23), so "arms" and "legs" are hand / foot size + placement and how high the torso floats.
 *
 * KEEPER OPTIONS (BETA M300, Alex 11-29 "nail char creation down"): the creator's own list (keeper-look.ts CREATOR_ROWS),
 * the same rows in the same order as the in-game creator: Size + Gender pick the model (6 = 3 sizes x male / female), Hair,
 * Eyes, Mouth, Scarf, Belt + the colours dress the figure here (a preview: not saved; a keeper picks them in the creator).
 * The M116c / M216 try-on pickers (head, face set, bench mouths, torso shapes) are retired from the bench with the creator's
 * own rows; bench-looks.ts keeps the builder and the data/keeper-bench.json parser (the route stays, nothing writes it now).
 *
 * DOLL VS RAYMAN: the 11-17 placeholder comparison, kept behind its tab (doll-vs-rayman.tsx).
 */

import { useCallback, useEffect, useMemo, useRef, useState, type ElementRef } from 'react'
import { Canvas, useFrame } from '@react-three/fiber'
import type * as THREE from 'three'
import { OrbitControls } from '@react-three/drei'
import { KeeperFigure } from '../../open/shared/keeper-figure-view'
import { poseKeeper } from '../../open/shared/keeper-figure'
import { CREATOR_COLOURS, CREATOR_ROWS, DEFAULT_LOOK, OPT, creatorValue, pickCreator, type CreatorId, type Look, type LookKey } from '../../open/shared/keeper-look'
import { DIALS, DEFAULT_PROPORTIONS, MODELS, MODEL_LABEL, parseFile, type DialKey, type Proportions } from '../../open/shared/keeper-proportions'
import { DollVsRayman } from './doll-vs-rayman'
import { EYE_STAND } from '../../open/shared/locomotion'
import { benchKeeper, type BenchLook } from './bench-looks'
import { SculptBench } from './sculpt-bench'

const chip: React.CSSProperties = { background: '#211f2b', border: '1px solid #38344a', color: '#ddd6ea', padding: '5px 10px', borderRadius: 4, fontSize: 11, cursor: 'pointer' }
const BACKDROPS = [
  { id: 'day', label: 'Daylight', sky: '#cfe3ef', ground: '#7d9455' },
  { id: 'void', label: 'Neutral grey', sky: '#8a8a8a', ground: '#6e6e6e' },
]
const fmt = (d: typeof DIALS[number], v: number) => d.kind === 'spacing' && d.key !== 'legs' ? `${v >= 0 ? '+' : ''}${v.toFixed(3)}` : v.toFixed(2)
const same = (a: Proportions, b: Proportions) => DIALS.every(d => a[d.key] === b[d.key])
/** M225: the dials that shape the head (one group on the bench, in this order) */
const FACE_KEYS: readonly DialKey[] = ['headW', 'headH', 'jaw', 'chin', 'eye', 'eyeGap', 'eyeLift', 'mouthLift', 'ear', 'hairSize', 'hairY', 'hairZ', 'neck']
const FACE_SET = new Set<string>(FACE_KEYS)

/** the bench's own figure: the shipped builder + the try-on options (benchKeeper); turns and floats like KeeperFigure */
function BenchFigure({ look, shape, bench, spin }: { look: Look; shape: Proportions; bench: BenchLook; spin: number }) {
  const body = useMemo(() => benchKeeper(look, shape, bench), [look, shape, bench])
  useEffect(() => () => { body.group.clear() }, [body])
  const host = useRef<THREE.Group>(null), t = useRef(0)
  useFrame((_, dt) => { t.current += Math.min(dt, 0.1); if (host.current && spin) host.current.rotation.y += dt * spin; poseKeeper(body, t.current, 0) })
  // M225 read-only probe (scripts/m225-bench-check.mts): the figure's own turn, to prove it holds still unless asked
  useEffect(() => { (window as unknown as { __benchYaw?: () => number }).__benchYaw = () => host.current?.rotation.y ?? 0 }, [])
  return <group ref={host}><primitive object={body.group} /></group>
}
/** a short fingerprint of a built figure, so a check can see an option change the model (meshes, mouth meshes, torso shape) */
function figureSig(k: ReturnType<typeof benchKeeper>) {
  let meshes = 0, mouth = 0, mv = 0
  k.group.traverse(o => {
    if (!(o as THREE.Mesh).isMesh) return
    meshes++; if (!o.userData.mouth) return
    mouth++
    const pos = (o as THREE.Mesh).geometry.attributes.position   // the mouth's own shape, so two 1-mesh mouths still differ
    for (let i = 0; i < pos.count; i++) mv += Math.abs(pos.getX(i) * o.scale.x) + Math.abs(pos.getY(i) * o.scale.y) * 1.7
    mv += Math.abs(o.position.x) * 3 + Math.abs(o.position.y) * 5 + o.rotation.z
  })
  const torso = (k.group.getObjectByName('body')!.children[0] as THREE.Mesh).geometry.attributes.position
  let tz = 0; for (let i = 0; i < torso.count; i++) tz += Math.abs(torso.getZ(i)) + torso.getX(i) * 0.37
  // M216 s2b: the whole body group in world space (torso shape, scarf shape, belt + pouch + loop), so a scarf / belt pick or a
  // Belt / Belt height slider shows on the sig
  k.group.updateMatrixWorld(true)
  const wv = new (k.group.position.constructor as typeof THREE.Vector3)()
  k.group.getObjectByName('body')!.traverse(o => {
    const m = o as THREE.Mesh; if (!m.isMesh) return
    const pos = m.geometry.attributes.position
    for (let i = 0; i < pos.count; i += 2) { wv.fromBufferAttribute(pos as THREE.BufferAttribute, i).applyMatrix4(m.matrixWorld); tz += wv.x * 0.13 + wv.y * 0.29 + Math.abs(wv.z) * 0.41 }
  })
  // M216: the head's own build (geometry shape + every face part's place and size), so a check sees a chin / eye dial land
  let hv = 0
  k.group.getObjectByName('head')!.traverse(o => {
    if (o.name === 'hair') hv += o.position.z * 37 + o.position.y * 41 + o.scale.x * 43   // M225: the Hair size / height / forward dials
    const m = o as THREE.Mesh; if (!m.isMesh) return
    const pos = m.geometry.attributes.position
    for (let i = 0; i < pos.count; i += 3) hv += Math.abs(pos.getX(i)) + Math.abs(pos.getY(i)) * 1.3 + Math.abs(pos.getZ(i)) * 0.7
    hv += Math.abs(o.position.x) * 11 + o.position.y * 13 + o.position.z * 7 + o.scale.x * 5 + o.scale.y * 3
    if (o.parent && o.parent.name.startsWith('eye-')) hv += Math.abs(o.parent.position.x) * 17 + o.parent.position.y * 19
    if (o.parent && o.parent.name === 'mouth') hv += o.parent.position.y * 23 + o.parent.position.z * 3   // M216 s2a: a cartoon head's mouth group
  })
  // M216: every named part's place + size (head group scale, torso mesh scale, hands, feet), so each slider shows on the sig
  let pv = 0
  for (const [i, n] of ['head', 'body', 'hand-l', 'hand-r', 'foot-l', 'foot-r'].entries()) {
    const o = k.group.getObjectByName(n)!
    pv += (i + 1) * (o.position.x * 3 + o.position.y * 5 + o.position.z * 7 + o.scale.x * 11 + o.scale.y * 13)
    o.children.forEach((m, j) => { pv += (i + 1) * (j + 1) * (m.position.y * 29 + m.position.x * 31 + m.scale.x * 17 + m.scale.y * 19 + m.scale.z * 23) })   // the scarf rides in body
  }
  return `${meshes}|${mouth}|${mv.toFixed(4)}|${tz.toFixed(3)}|${k.height.toFixed(3)}|${hv.toFixed(4)}|${pv.toFixed(5)}`
}

export default function KeeperBodyBench() {
  const [tab, setTab] = useState<'proportions' | 'doll'>('proportions')
  return (
    <div style={{ height: '100dvh', display: 'flex', flexDirection: 'column', background: '#14131a' }}>
      <nav style={{ display: 'flex', gap: 8, padding: '8px 14px', borderBottom: '1px solid #2c2a38', alignItems: 'center', flexWrap: 'wrap' }}>
        <h1 className="gx-title" style={{ margin: '0 10px 0 0', fontSize: 14, letterSpacing: '0.14em', textTransform: 'uppercase', color: '#e8e3d8' }}>The Keeper Body Bench</h1>
        <button data-tab="proportions" onClick={() => setTab('proportions')} style={{ ...chip, opacity: tab === 'proportions' ? 1 : 0.45 }}>Proportions</button>
        <button data-tab="doll" onClick={() => setTab('doll')} style={{ ...chip, opacity: tab === 'doll' ? 1 : 0.45 }}>Doll vs Rayman (11-17)</button>
      </nav>
      <div style={{ flex: 1, minHeight: 0 }}>{tab === 'proportions' ? <ProportionsBench /> : <DollVsRayman />}</div>
    </div>
  )
}

function ProportionsBench() {
  const [model, setModel] = useState(MODELS[2])   // medium-broad: the default keeper
  const [savedAll, setSavedAll] = useState<Record<string, Proportions> | null>(null)
  const [edits, setEdits] = useState<Record<string, Proportions>>({})
  const [eye, setEye] = useState(false)   // ?eye=1: camera + orbit target at a keeper's eye (dev-eye.test)
  useEffect(() => setEye(new URLSearchParams(window.location.search).get('eye') === '1'), [])
  const [spin, setSpin] = useState(false)   // M225 (Alex 11-27): still by default; drag orbits, the wheel zooms
  const orbit = useRef<ElementRef<typeof OrbitControls>>(null)
  useEffect(() => { (window as unknown as { __benchOrbit?: () => number[] }).__benchOrbit = () => { const o = orbit.current; return o ? [o.getAzimuthalAngle(), o.getPolarAngle(), o.getDistance()] : [] } }, [])
  // M225 read-only probe: where the edited figure's crown + feet land on the canvas (NDC y, -1..1 = on screen)
  useEffect(() => { (window as unknown as { __benchFrame?: (h: number, x: number) => number[] }).__benchFrame = (h, x) => { const c = orbit.current?.object; if (!c) return []; c.updateMatrixWorld(); const v = c.position.clone().set(x, h, 0).project(c), f = c.position.clone().set(x, 0, 0).project(c); return [v.y, f.y, v.x, f.x] } }, [])
  const [compare, setCompare] = useState(true)
  // M300: the creator rows' picks (preview only). Eyes start Round: the eye-size dial reads best on whites + pupils
  const [picks, setPicks] = useState<Look>(() => ({ ...DEFAULT_LOOK, eyes: 2 }))
  const [bd, setBd] = useState(BACKDROPS[0])
  const [status, setStatus] = useState('loading the saved file...')
  // M301: the sculpt bench (a full-screen view over this one; ?sculpt=1 opens it at load)
  const [sculpt, setSculpt] = useState(false)
  useEffect(() => setSculpt(new URLSearchParams(window.location.search).get('sculpt') === '1'), [])

  useEffect(() => {
    fetch('/shimmer/save-keeper-proportions', { cache: 'no-store' }).then(r => r.json())
      .then(j => { setSavedAll(parseFile(j.models)); setStatus('') })
      .catch(e => { setSavedAll(parseFile({})); setStatus(`could not read the file (${e}): showing today's body`) })
  }, [])

  const saved = savedAll?.[model] ?? DEFAULT_PROPORTIONS
  const cur = edits[model] ?? saved
  const dialsDirty = !same(cur, saved)
  const dirty = dialsDirty
  const set = useCallback((k: DialKey, v: number) => setEdits(e => ({ ...e, [model]: { ...(e[model] ?? saved), [k]: v } })), [model, saved])
  const [fi, ti] = model.split('-')
  const look: Look = useMemo(() => ({ ...picks, frame: ['small', 'medium', 'large'].indexOf(fi), torso: ['broad', 'curved'].indexOf(ti) }), [picks, fi, ti])
  // the shipped build of that look (no try-on laid over it: the bench shows what the creator makes)
  const bench: BenchLook = useMemo(() => ({ face: look.face, mouth: 0, torso: look.torso, head: look.head, scarf: look.scarfStyle, belt: look.belt }), [look])
  /** a creator row: Size + Gender choose the model (its dials are what the sliders edit), the rest dress the preview */
  const pickRow = (id: CreatorId, i: number) => {
    if (id === 'size') setModel(`${['small', 'medium', 'large'][i]}-${ti}`)
    else if (id === 'gender') setModel(`${fi}-${i ? 'curved' : 'broad'}`)
    else setPicks(l => pickCreator(l, id, i))
  }
  const pickColour = (k: LookKey, i: number) => setPicks(l => ({ ...l, [k]: i }))
  const metrics = useMemo(() => { const k = benchKeeper(look, cur, bench); const m = { height: k.height, headY: k.headY, sig: figureSig(k) }; k.group.clear(); return m }, [look, cur, bench])

  const save = async () => {
    setStatus('saving...')
    try {
      if (dialsDirty) {
        const r = await fetch('/shimmer/save-keeper-proportions', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ model, dials: cur }) })
        const j = await r.json()
        if (!r.ok || !j.ok) throw new Error(j.error ?? `HTTP ${r.status}`)
        setSavedAll(a => ({ ...(a ?? {}), [model]: j.dials }))
        setEdits(e => { const n = { ...e }; delete n[model]; return n })
      }
      setStatus(`saved ${MODEL_LABEL(model)}. Dials in the game at the next deploy.`)
    } catch (e) { setStatus(`save failed: ${e instanceof Error ? e.message : e}`) }
  }

  // M300: the creator's rows, the creator's order (CREATOR_ROWS); data-pick ids are `<row id>-<index>`
  const optChip = (key: string, on: boolean, label: string, onClick: () => void) =>
    <button key={key} data-pick={key} data-on={on ? '1' : '0'} onClick={onClick} style={{ ...chip, padding: '3px 7px', opacity: on ? 1 : 0.45 }}>{label}</button>
  const swatches = (k: LookKey, label: string) => (
    <div key={k} data-bench-colour={k} style={{ padding: '2px 0 3px' }}>
      <span className="gx-label" style={{ fontSize: 9, letterSpacing: '0.06em', textTransform: 'uppercase', color: '#7f7a8c' }}>{label}</span>
      <div style={{ display: 'flex', gap: 4, flexWrap: 'wrap', marginTop: 3 }}>
        {OPT[k].map((c, i) => <button key={i} data-pick={`${k}-${i}`} data-on={look[k] === i ? '1' : '0'} onClick={() => pickColour(k, i)} title={c}
          style={{ width: 18, height: 18, borderRadius: 9, background: c, cursor: 'pointer', border: look[k] === i ? '2px solid #e8d49a' : '1px solid #38344a' }} />)}
      </div>
    </div>
  )
  const optRow = (r: typeof CREATOR_ROWS[number]) => (
    <div key={r.id} data-picker={r.id} style={{ padding: '3px 0' }}>
      <span className="gx-label" style={{ fontSize: 10, letterSpacing: '0.06em', textTransform: 'uppercase', color: '#9a94a8' }}>{r.label}</span>
      <div style={{ display: 'flex', gap: 4, flexWrap: 'wrap', marginTop: 3 }}>
        {r.opts.map((o, i) => optChip(`${r.id}-${i}`, creatorValue(look, r.id) === i, o, () => pickRow(r.id, i)))}
      </div>
      {r.colour && swatches(r.colour.key, r.colour.label)}
    </div>
  )

  const row = (d: typeof DIALS[number]) => (
    <div key={d.key} style={{ display: 'grid', gridTemplateColumns: '108px 1fr 52px 22px', gap: 6, alignItems: 'center', padding: '3px 0' }} title={d.note}>
      <span className="gx-label" style={{ fontSize: 10, letterSpacing: '0.06em', textTransform: 'uppercase', color: cur[d.key] !== d.def ? '#e8d49a' : '#9a94a8' }}>{d.label}</span>
      <input data-dial={d.key} type="range" min={d.min} max={d.max} step={d.step} value={cur[d.key]} onChange={e => set(d.key, Number(e.target.value))} style={{ width: '100%' }} />
      <span data-dial-value={d.key} style={{ fontVariantNumeric: 'tabular-nums', fontSize: 11, color: '#ddd6ea', textAlign: 'right' }}>{fmt(d, cur[d.key])}</span>
      <button data-reset={d.key} onClick={() => set(d.key, d.def)} disabled={cur[d.key] === d.def} title="reset to today's body"
        style={{ ...chip, padding: '1px 4px', opacity: cur[d.key] === d.def ? 0.25 : 1 }}>↺</button>
    </div>
  )

  return (
    <div className="kb-wrap">
      {/* M225: the canvas fills the window beside the sliders, which scroll on their own (before: a row-wrap stretched the canvas
          to the slider column's height, ~1200 px, so a desk window showed only the head and the face sliders sat far below) */}
      <style>{`.kb-wrap{height:100%;display:flex;overflow:hidden}.kb-view{flex:1 1 auto;min-width:0;min-height:0;display:flex;flex-direction:column}
.kb-canvas{flex:1;min-height:300px;position:relative}.kb-side{flex:0 0 380px;min-height:0;overflow:auto;border-left:1px solid #2c2a38;padding:10px 14px}
@media (max-width:820px){.kb-wrap{flex-direction:column;overflow:auto}.kb-view{flex:0 0 auto}.kb-canvas{flex:0 0 auto;height:58vh}.kb-side{flex:0 0 auto;overflow:visible;border-left:0;border-top:1px solid #2c2a38}}`}</style>
      <div className="kb-view">
        <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', padding: '8px 12px' }}>
          {MODELS.map(m => (
            <button key={m} data-model={m} onClick={() => setModel(m)} style={{ ...chip, opacity: model === m ? 1 : 0.45 }}>
              {MODEL_LABEL(m)}{edits[m] && savedAll && !same(edits[m], savedAll[m]) ? ' •' : ''}
            </button>
          ))}
        </div>
        <div className="kb-canvas" data-bench-canvas>
          <Canvas key={eye ? 'eye' : 'orbit'} camera={{ position: [0, eye ? EYE_STAND : 1.0, 3.2], fov: 40 }}>
            <color attach="background" args={[bd.sky]} />
            <hemisphereLight args={[bd.sky, bd.ground, 0.9]} />
            <directionalLight position={[3, 6, 4]} intensity={1.2} />
            <directionalLight position={[-2, 2, 5]} intensity={0.35} />
            <mesh rotation={[-Math.PI / 2, 0, 0]}><planeGeometry args={[40, 40]} /><meshStandardMaterial color={bd.ground} roughness={1} /></mesh>
            <group position={[compare ? 0.42 : 0, 0, 0]}><BenchFigure look={look} shape={cur} bench={bench} spin={spin ? 0.5 : 0} /></group>
            {compare && <group position={[-0.62, 0, 0]}><KeeperFigure look={look} shape={DEFAULT_PROPORTIONS} spin={spin ? 0.5 : 0} /></group>}
            <OrbitControls ref={orbit} target={[0, eye ? EYE_STAND : 0.75, 0]} maxPolarAngle={Math.PI / 2 - 0.02} minDistance={0.8} maxDistance={8} enablePan={false} />
          </Canvas>
          {compare && <div style={{ position: 'absolute', left: 12, bottom: 8, fontSize: 10, color: '#2c2a38', background: '#ffffffaa', padding: '2px 6px', borderRadius: 3 }}>left: today · right: your edit</div>}
        </div>
        <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', padding: '8px 12px', borderTop: '1px solid #2c2a38' }}>
          <button data-act="spin" onClick={() => setSpin(!spin)} style={{ ...chip, opacity: spin ? 1 : 0.45 }}>{spin ? 'Turntable on' : 'Turntable off (drag to turn, wheel to zoom)'}</button>
          <button data-act="compare" onClick={() => setCompare(!compare)} style={{ ...chip, opacity: compare ? 1 : 0.45 }}>Beside today</button>
          {BACKDROPS.map(b => <button key={b.id} onClick={() => setBd(b)} style={{ ...chip, opacity: bd.id === b.id ? 1 : 0.4 }}>{b.label}</button>)}
          <span data-metrics style={{ fontSize: 10, color: '#8b8598', alignSelf: 'center', fontVariantNumeric: 'tabular-nums' }} data-head-y={metrics.headY.toFixed(4)} data-height={metrics.height.toFixed(4)} data-sig={metrics.sig}>
            height {metrics.height.toFixed(2)} m · head at {metrics.headY.toFixed(2)} m
          </span>
        </div>
      </div>
      <aside className="kb-side">
        <div style={{ display: 'flex', gap: 8, alignItems: 'center', marginBottom: 6 }}>
          <span className="gx-title" style={{ fontSize: 12, letterSpacing: '0.12em', textTransform: 'uppercase', color: '#c8b98a' }}>{MODEL_LABEL(model)}</span>
          <span style={{ flex: 1 }} />
          <button data-act="reset-model" onClick={() => setEdits(e => ({ ...e, [model]: { ...DEFAULT_PROPORTIONS } }))} style={chip} title="every dial back to today's body (save to keep it)">Reset all</button>
          <button data-act="save" onClick={save} disabled={!dirty || !savedAll} style={{ ...chip, background: dirty ? '#3c5a3a' : '#211f2b', opacity: dirty ? 1 : 0.4 }}>Save</button>
        </div>
        <div data-status style={{ fontSize: 11, color: status.startsWith('save failed') || status.startsWith('could not') ? '#e88' : '#9ac49a', minHeight: 16 }}>{status || (dirty ? 'unsaved changes' : '')}</div>
        {/* M300: the creator's list, one source with the in-game creator (keeper-look.ts CREATOR_ROWS) */}
        <h2 className="gx-label" style={{ fontSize: 10, letterSpacing: '0.14em', color: '#7f7a8c', margin: '10px 0 2px' }}>KEEPER OPTIONS (THE CREATOR'S LIST)</h2>
        <div data-bench-options>
          {CREATOR_ROWS.map(optRow)}
          {CREATOR_COLOURS.map(c => swatches(c.key, c.label))}
        </div>
        {/* M301 (Alex 11-29): sculpt a body piece from a pill on an enlarged view; s1 = the torso */}
        <h2 className="gx-label" style={{ fontSize: 10, letterSpacing: '0.14em', color: '#7f7a8c', margin: '10px 0 2px' }}>SCULPT BENCH</h2>
        <div style={{ display: 'flex', gap: 6, alignItems: 'center', padding: '3px 0' }}>
          <button data-act="sculpt" onClick={() => setSculpt(true)} style={chip}>Sculpt the torso</button>
          <span style={{ fontSize: 10, color: '#6f6a7c' }}>push, pull, smooth, flatten a pill</span>
        </div>
        {/* M225 (Alex 11-27 "tune the eyes and hair so they fit nicely"): the head, face + hair dials together, then the body */}
        <h2 className="gx-label" style={{ fontSize: 10, letterSpacing: '0.14em', color: '#7f7a8c', margin: '10px 0 2px' }}>HEAD, FACE + HAIR</h2>
        {FACE_KEYS.map(k => row(DIALS.find(d => d.key === k)!))}
        <h2 className="gx-label" style={{ fontSize: 10, letterSpacing: '0.14em', color: '#7f7a8c', margin: '12px 0 2px' }}>BODY SIZE</h2>
        {DIALS.filter(d => d.kind === 'size' && !FACE_SET.has(d.key)).map(row)}
        <h2 className="gx-label" style={{ fontSize: 10, letterSpacing: '0.14em', color: '#7f7a8c', margin: '12px 0 2px' }}>BODY SPACING</h2>
        {DIALS.filter(d => d.kind === 'spacing' && !FACE_SET.has(d.key)).map(row)}
        <p style={{ fontSize: 10, color: '#6f6a7c', lineHeight: 1.5, marginTop: 12 }}>
          Floating limbs: no neck or limb segments, so arms = hand size + where the hands float, legs = foot size + how high the
          torso floats above them. A save is in the game at the next deploy.
        </p>
      </aside>
      {sculpt && <SculptBench onClose={() => setSculpt(false)} />}
    </div>
  )
}
