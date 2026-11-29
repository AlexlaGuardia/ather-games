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
import { cleanEntry, defaultEntry, MOVE_SHARED, MOVE_STATUS, type MoveFxEntry, type MoveStatus } from '../../../open/shared/move-fx'
import { levelOf } from '../cost-meter'
import { benchMoves, GROUP_LABEL, type BenchGroup, type BenchMove } from './move-list'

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

function Stage() {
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
    m.position.set(0, 0.9, 6); return m
  }, [])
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
function FxDriver({ entry, clock, loop, low, gen, cost }: {
  entry: React.MutableRefObject<MoveFxEntry>; clock: React.MutableRefObject<AnimClock>; loop: React.MutableRefObject<boolean>
  low: boolean; gen: React.MutableRefObject<number>; cost: React.MutableRefObject<{ live: number; calls: number; tris: number }>
}) {
  const scene = useThree(s => s.scene), gl = useThree(s => s.gl)
  const pool = useMemo(() => new FxPool(low ? 'low' : 'high'), [low])
  useEffect(() => {
    scene.add(pool.points)
    return () => { scene.remove(pool.points); pool.points.geometry.dispose(); (pool.points.material as THREE.Material).dispose() }
  }, [pool, scene])
  useEffect(() => { gl.info.autoReset = false; return () => { gl.info.autoReset = true; delete (window as W).__fxNow } }, [gl])
  const fired = useRef({ id: 0, gen: -1, cycle: -1, pool: null as FxPool | null }), cycle = useRef(0), frame = useRef(0)
  useFrame((_, dt) => {
    const c = clock.current, e = entry.current, w = window as W
    if (c.playing) {
      c.t += Math.min(dt, 0.1) * c.rate
      if (c.t >= e.dur) { if (loop.current) { c.t %= e.dur; cycle.current++ } else { c.t = e.dur; c.playing = false } }
    }
    c.t = Math.min(e.dur, Math.max(0, c.t))
    const f = fired.current
    if (f.gen !== gen.current || f.cycle !== cycle.current || f.pool !== pool) {
      pool.kill(f.id)
      w.__fxNow = EPOCH
      const p = AT_POS[e.at]
      f.id = pool.emit(e.fx, { x: p[0], y: p[1], z: p[2], scale: e.scale, density: low ? LOW_DENSITY : 1 })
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
      {MOVE_SHARED.map(s => s.kind === 'num'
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

export default function MoveBench() {
  const moves = useMemo(() => benchMoves(), [])
  const [saved, setSaved] = useState<Record<string, MoveFxEntry>>({})
  const [loaded, setLoaded] = useState(false)
  const [sel, setSel] = useState<string>(() => moves.find(m => !m.unbuilt)?.key ?? moves[0]?.key ?? '')
  const [draft, setDraftState] = useState<MoveFxEntry>(() => { const m = moves.find(x => x.key === sel); return defaultEntry(sel, m?.tag ?? '') })
  const [filter, setFilter] = useState('')
  const [low, setLow] = useState(false)
  const [msg, setMsg] = useState('')
  const [loopOn, setLoopOn] = useState(true)
  const entry = useRef(draft), gen = useRef(0), loop = useRef(true)
  const clock = useRef<AnimClock>({ t: 0, playing: true, rate: 1 })
  const cost = useRef({ live: 0, calls: 0, tris: 0 })
  const fp = useRef<FpEye>({ pos: [0, EYE_STAND, 0], pitch: 0.12 })
  const orbit = useRef<Orbit>({ az: Math.PI / 2, el: 0.25, dist: 12, target: [0, 1, 3] })   // from the side: caster + target both in frame
  const [, bump] = useState(0)
  const setDraft = useCallback((d: MoveFxEntry) => { entry.current = d; gen.current++; setDraftState(d) }, [])

  useEffect(() => {
    fetch('/shimmer/save-moves', { cache: 'no-store' }).then(r => r.ok ? r.json() : Promise.reject(r.status))
      .then(j => { setSaved(j.moves ?? {}); setLoaded(true) }).catch(e => { setMsg(`could not load saves (${e})`); setLoaded(true) })
  }, [])
  const pick = useCallback((key: string, from = saved) => {
    const m = moves.find(x => x.key === key)
    setSel(key); setDraft(from[key] ? cleanEntry(from[key]) : defaultEntry(key, m?.tag ?? '')); clock.current.t = 0; clock.current.playing = true; setMsg('')
  }, [moves, saved, setDraft])
  useEffect(() => { if (loaded) pick(sel) }, [loaded])   // eslint-disable-line react-hooks/exhaustive-deps -- once, when the saves arrive

  const save = async () => {
    setMsg('saving...')
    const status: MoveStatus = draft.status === 'untuned' ? 'tuned' : draft.status
    try {
      const r = await fetch('/shimmer/save-moves', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ key: sel, entry: { ...draft, status } }) })
      const j = await r.json()
      if (!r.ok) throw new Error(j.error ?? r.status)
      setSaved(s => ({ ...s, [sel]: j.entry })); setDraft(cleanEntry(j.entry)); setMsg(`saved ${sel} -> ${j.file} (${j.live})`)
    } catch (e) { setMsg(`save failed: ${e instanceof Error ? e.message : e}`) }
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
  const shown = (m: BenchMove) => !f || m.name.toLowerCase().includes(f) || m.element.includes(f) || m.list.includes(f) || m.tag.includes(f)
  const cur = moves.find(m => m.key === sel)
  const status = (k: string): MoveStatus => saved[k]?.status ?? 'untuned'

  return (
    <div data-move-bench style={{ display: 'flex', flexWrap: 'wrap', gap: 10, color: '#ddd6ea', fontSize: 12 }}>
      <style>{'.mb-col{max-height:86dvh}@media (max-width:700px){.mb-col{max-height:30dvh;max-width:none!important}}'}</style>
      <aside data-collection className="mb-col" style={{ flex: '1 1 220px', maxWidth: 260, minWidth: 200, overflowY: 'auto', background: '#1a1922', border: '1px solid #2c2a38', borderRadius: 6, padding: 8 }}>
        <input data-knob="filter" placeholder="filter: name, element, species" value={filter} onChange={e => setFilter(e.target.value)} style={{ ...ui, width: '100%', padding: 4, boxSizing: 'border-box', marginBottom: 6 }} />
        {groups.map(g => {
          const list = moves.filter(m => m.group === g && shown(m))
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
            </div>)}
          </div>
        })}
      </aside>

      <main style={{ flex: '3 1 420px', minWidth: 300, display: 'flex', flexDirection: 'column', gap: 8 }}>
        <div style={{ display: 'flex', gap: 8, alignItems: 'baseline', flexWrap: 'wrap' }}>
          <b data-selected={sel} style={{ fontSize: 14 }}>{cur?.name ?? sel}</b>
          <span style={{ color: '#9a94a8', fontSize: 11 }}>{cur ? `${GROUP_LABEL[cur.group]} · ${cur.group === 'spirits' ? `${cur.list} · ${cur.element} · ${cur.tag}` : cur.tag}${cur.unbuilt ? ' · no sim shape yet' : ''}` : ''}</span>
        </div>
        <div style={{ height: 'min(56dvh, 520px)', minHeight: 320, borderRadius: 6, overflow: 'hidden', border: '1px solid #2c2a38' }}>
          <TwinView fp={fp} orbit={orbit}>
            <Stage />
            <FxDriver entry={entry} clock={clock} loop={loop} low={low} gen={gen} cost={cost} />
          </TwinView>
        </div>
        <Timeline clip={{ dur: draft.dur, loop: loopOn, tracks: {} }} tracks={[]} track="" sel={null} clock={clock}
          onClip={c => { loop.current = c.loop; setLoopOn(c.loop); if (c.dur !== draft.dur) setDraft({ ...draft, dur: Math.min(4, Math.max(0.3, c.dur)) }) }}
          onTrack={() => {}} onSel={() => {}} onTick={() => { if (clock.current.playing && clock.current.t >= draft.dur) clock.current.t = 0; bump(n => n + 1) }} />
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
          <label style={{ fontSize: 11 }}>status{' '}
            <select data-knob="status" style={ui} value={draft.status} onChange={e => setDraft({ ...draft, status: e.target.value as MoveStatus })}>
              {MOVE_STATUS.map(s => <option key={s}>{s}</option>)}</select></label>
        </div>
        <div data-msg style={{ fontSize: 10, color: '#9a94a8', minHeight: 12, wordBreak: 'break-all' }}>{msg}</div>
        <label style={{ fontSize: 11, color: '#9a94a8' }}>family (reset to){' '}
          <select data-knob="base" style={ui} value={draft.base} onChange={e => { const b = e.target.value; setDraft({ ...draft, base: b, fx: parsePreset(FX_PRESETS[b], FX_PRESETS[b]) as FxPreset }) }}>
            {Object.keys(FX_PRESETS).map(k => <option key={k}>{k}</option>)}</select></label>
        <label style={{ fontSize: 11, color: '#9a94a8' }}>note
          <input data-knob="note" value={draft.note} maxLength={200} onChange={e => setDraft({ ...draft, note: e.target.value })} style={{ ...ui, width: '100%', padding: 3, boxSizing: 'border-box' }} /></label>
        <label style={{ fontSize: 11, color: '#9a94a8' }}>sound slot (M298)
          <input data-knob="sound" value={draft.sound} placeholder="none yet" maxLength={80} onChange={e => setDraft({ ...draft, sound: e.target.value.replace(/[^A-Za-z0-9_./-]/g, '') })} style={{ ...ui, width: '100%', padding: 3, boxSizing: 'border-box' }} /></label>
        <Knobs d={draft} set={setDraft} />
      </aside>
    </div>
  )
}
