'use client'

/**
 * THE HANDS TUNER — place the open world's first-person hands in each key pose (Alex 11-17: "in the dev tools can you
 * make me a tool to control the position of the hands in a few key positions").
 *
 * The scene is the game's own lens: fov 75 at the keeper's eye (EYE_STAND), the same two gloves the open world draws
 * (open/shared/open-hands.tsx), posed by the same function (open/shared/fp-hands-pose.ts) from a synthetic input per
 * preview. Every slider writes the LIVE tune (FP) and saves it to this browser (`open:hands-tune.v1`, a device key), so
 * the open world on this browser uses it at once. "Copy values" puts the numbers on the clipboard: paste them to Jin and
 * they become the shipped defaults (FP_DEFAULTS) for everyone.
 *
 * ⚠ The HUD is not drawn here. The marks at the bottom right show roughly where the mana orb and the Q/X chips sit at
 * 1100×700, so a glove can be kept clear of them.
 */

import { useEffect, useRef, useState } from 'react'
import { Canvas, useFrame } from '@react-three/fiber'
import { OpenHands, type OpenHandsApi } from '../../open/shared/open-hands'
import { HeldRod, resetRodGrip } from '../../open/shared/held-rod'
import { ACTIONS, ACTION_IDS, ACTION_DEFAULTS, MELEE_POOL, EASES, POSE_FIELDS, loadActions, setAction, resetAction, exportAction, sampleAction, actionDuration, keyStart, type ActionKey, type Ease, type HandAction } from '../../open/shared/fp-actions'
import { FP, FP_DEFAULTS, fpLive, rotWord, eulerQ, setFpTune, resetFpTune, loadFpTune, type FpTune, type FpInput, type Quat } from '../../open/shared/fp-hands-pose'
import { EYE_STAND } from '../../open/shared/locomotion'
import { HeldItem } from '../../open/ather/held-item'

type Preview = 'rest' | 'run' | 'jump' | 'cast' | 'hold' | 'hidden' | 'actions'
// M562 s3: the s2 'Rinstick' preview tab is gone (its sliders duplicated the 11-22 Grip in Actions); ?preview=rod opens Actions
const PREVIEWS: { id: Preview; label: string }[] = [
  { id: 'rest', label: 'Rest' }, { id: 'run', label: 'Run' }, { id: 'jump', label: 'Jump' }, { id: 'cast', label: 'Cast' }, { id: 'hold', label: 'Hold' }, { id: 'hidden', label: 'Hidden' }, { id: 'actions', label: 'Actions' },
]
/** M562 s4 (Alex 12-12: "the tilt is more of a flat turn.. the roll is a virticle flip.. and we are still missing the horizontal
 *  roll"): a rotation knob is LABELLED BY WHAT IT DOES on screen, measured from the glove's attitude as it stands (fp-hands-pose
 *  rotWord: flip = nose up and down, turn = a flat turn, roll = side to side), never by its key's name. `rot` = which Euler
 *  angle (XYZ) of its group's attitude the knob is. */
type Knob = { k: keyof FpTune; label: string; min: number; max: number; step: number; rot?: 'x' | 'y' | 'z' }
const ROD_KEY0 = () => { const k = ACTIONS['rinstick.cast']?.keys[0]; return k ? eulerQ(k.pitch, k.yaw, k.roll) : undefined }
/** each rotating group's attitude [x, y, z] (+ the parent it hangs in), as the game composes it */
const ATTITUDE: Partial<Record<GroupId, () => { e: [number, number, number]; parent?: Quat }>> = {
  rest: () => ({ e: [FP.PITCH, FP.REST_YAW, FP.ROLL] }),
  jump: () => ({ e: [FP.PITCH + FP.JUMP_PITCH, FP.REST_YAW, FP.ROLL - 0.35] }),
  cast: () => ({ e: [FP.PITCH + FP.CAST_PITCH, FP.REST_YAW, FP.ROLL - 0.8] }),
  hold: () => ({ e: [FP.HOLD_PITCH, FP.HOLD_YAW, FP.HOLD_ROLL] }),
  // the rod rides the mitt: read in the rinstick cast's first key (the grip), the way it sits as the cast starts
  rod: () => ({ e: [FP.ROD_TILT, FP.ROD_TURN, FP.ROD_ROLL], parent: ROD_KEY0() }),
}
const knobLabel = (g: GroupId, n: Knob) => { const at = n.rot && ATTITUDE[g]?.(); return at ? rotWord(at.e[0], at.e[1], at.e[2], n.rot!, at.parent) : n.label }
type GroupId = 'rest' | 'fingers' | 'run' | 'stride' | 'jump' | 'cast' | 'hold' | 'item' | 'rod' | 'grip'
const GROUPS: Record<GroupId, { title: string; note: string; knobs: Knob[] }> = {
  rest: { title: 'Rest', note: 'both hands, mirrored', knobs: [
    { k: 'X', label: 'apart', min: 0.05, max: 0.5, step: 0.005 },
    { k: 'REST_Y', label: 'height', min: -0.6, max: -0.1, step: 0.005 },
    { k: 'Z', label: 'distance', min: -0.9, max: -0.3, step: 0.005 },
    { k: 'PITCH', label: 'tilt', min: -3.1, max: 3.1, step: 0.01, rot: 'x' },
    { k: 'ROLL', label: 'roll (cuffs out)', min: -3.1, max: 3.1, step: 0.01, rot: 'z' },
    { k: 'REST_YAW', label: 'roll', min: -3.1, max: 3.1, step: 0.01, rot: 'y' },   // M562 s4: the side-to-side roll Rest lacked
    { k: 'SCALE', label: 'size', min: 0.5, max: 2, step: 0.01 },
  ] },
  // M562 s2 (Alex 12-11 eve): one open/close per finger, both mitts (the modelled hand's joints, hand-model curledPose)
  fingers: { title: 'Fingers', note: '- open · + closed, both hands', knobs: [
    { k: 'CURL_INDEX', label: 'index', min: -1, max: 1, step: 0.01 },
    { k: 'CURL_MIDDLE', label: 'middle', min: -1, max: 1, step: 0.01 },
    { k: 'CURL_FLIPPER', label: 'ring + pinky', min: -1, max: 1, step: 0.01 },
    { k: 'CURL_THUMB', label: 'thumb', min: -1, max: 1, step: 0.01 },
  ] },
  run: { title: 'Run', note: 'they take turns dropping out of view', knobs: [
    { k: 'DROP_Y', label: 'drop', min: 0, max: 0.8, step: 0.005 },
    { k: 'SWING_Z', label: 'forward', min: 0, max: 0.15, step: 0.005 },
  ] },
  stride: { title: 'Stride', note: 'how often each hand drops', knobs: [
    { k: 'STRIDE_M', label: 'stride (m)', min: 1, max: 10, step: 0.05 },
  ] },
  jump: { title: 'Jump', note: 'both up, the right higher', knobs: [
    { k: 'JUMP_Y_R', label: 'right up', min: 0, max: 0.4, step: 0.005 },
    { k: 'JUMP_Y_L', label: 'left up', min: 0, max: 0.4, step: 0.005 },
    { k: 'JUMP_SPREAD', label: 'spread', min: -0.1, max: 0.2, step: 0.005 },
    { k: 'JUMP_PITCH', label: 'tilt', min: -1, max: 1.5, step: 0.01, rot: 'x' },
  ] },
  cast: { title: 'Cast', note: 'the glove raised to aim', knobs: [
    { k: 'CAST_X', label: 'x', min: -0.2, max: 0.5, step: 0.005 },
    { k: 'CAST_Y', label: 'height', min: -0.5, max: 0, step: 0.005 },
    { k: 'CAST_PITCH', label: 'tilt', min: -1, max: 1.5, step: 0.01, rot: 'x' },
  ] },
  hold: { title: 'Hold', note: 'the right mitt turned to present a hotbar item', knobs: [
    { k: 'HOLD_X', label: 'x', min: -0.2, max: 0.5, step: 0.005 },
    { k: 'HOLD_Y', label: 'height', min: -0.6, max: 0, step: 0.005 },
    { k: 'HOLD_Z', label: 'distance', min: -0.9, max: -0.3, step: 0.005 },
    { k: 'HOLD_PITCH', label: 'tilt', min: -Math.PI, max: Math.PI, step: 0.01, rot: 'x' },
    { k: 'HOLD_ROLL', label: 'roll (turn)', min: -Math.PI, max: Math.PI, step: 0.01, rot: 'z' },
    { k: 'HOLD_YAW', label: 'twist', min: -Math.PI, max: Math.PI, step: 0.01, rot: 'y' },
  ] },
  item: { title: 'Held item', note: 'floating over the mitt', knobs: [
    { k: 'ITEM_UP', label: 'float up', min: -0.1, max: 0.6, step: 0.005 },
    { k: 'ITEM_FWD', label: 'toward eye', min: -0.15, max: 0.15, step: 0.005 },
    { k: 'ITEM_SIZE', label: 'size', min: 0.3, max: 3, step: 0.01 },
    { k: 'ITEM_TILT', label: 'tip to eye', min: -1, max: 1.5, step: 0.01 },
    { k: 'ITEM_SPIN', label: 'spin (rad/s)', min: 0, max: 4, step: 0.05 },
    { k: 'ITEM_BOB', label: 'bob', min: 0, max: 0.03, step: 0.001 },
  ] },
  // M82 (Alex 11-22) THE GRIP + M562 s2: where the rinstick sits in the right mitt (mitt-local; the rod rides the hand, so every
  // action key only moves the hand). ONE copy, shown with the rinstick action (s3); saves into the one tune (ROD_* = held-rod ROD)
  rod: { title: 'Rinstick grip', note: 'the rod in the right mitt; the hand stays', knobs: [
    { k: 'ROD_X', label: 'across', min: -0.3, max: 0.3, step: 0.002 },
    { k: 'ROD_Y', label: 'along', min: -0.3, max: 0.3, step: 0.002 },
    { k: 'ROD_Z', label: 'out', min: -0.3, max: 0.3, step: 0.002 },
    { k: 'ROD_TILT', label: 'tilt', min: -Math.PI, max: Math.PI, step: 0.01, rot: 'x' },
    { k: 'ROD_TURN', label: 'turn', min: -Math.PI, max: Math.PI, step: 0.01, rot: 'y' },
    { k: 'ROD_ROLL', label: 'roll', min: -Math.PI, max: Math.PI, step: 0.01, rot: 'z' },
    { k: 'ROD_LEN', label: 'length', min: 0.2, max: 0.8, step: 0.005 },
  ] },
  // M562 s4 (Alex 12-12: the curls "only when gripping"): the right mitt's fingers round the rod; the Fingers set stays the open hand
  grip: { title: 'Grip fingers', note: 'the right mitt round the rod; - open · + closed', knobs: [
    { k: 'GRIP_CURL_INDEX', label: 'index', min: -1, max: 1, step: 0.01 },
    { k: 'GRIP_CURL_MIDDLE', label: 'middle', min: -1, max: 1, step: 0.01 },
    { k: 'GRIP_CURL_FLIPPER', label: 'ring + pinky', min: -1, max: 1, step: 0.01 },
    { k: 'GRIP_CURL_THUMB', label: 'thumb', min: -1, max: 1, step: 0.01 },
  ] },
}
/** M562 s3 (Alex 12-12: "the sliders displayed should be 1. a default set of sliders to control the hands in that tabs action..
 *  2. a set of sliders specific to that action/tab"): per tab, (1) PLACE = where the hands sit in that action, (2) OWN = what
 *  only that action has. Only the active tab's groups render; a slider never switches the tab. Actions builds its PLACE (the
 *  key pose) in ActionsPanel; its OWN groups (the rinstick grip, rinstick actions only + the fingers) are listed here. */
const TAB_GROUPS: Record<Preview, { place: GroupId[]; own: GroupId[] }> = {
  rest: { place: ['rest'], own: ['fingers'] },
  run: { place: ['run'], own: ['stride'] },
  jump: { place: ['jump'], own: [] },
  cast: { place: ['cast'], own: [] },
  hold: { place: ['hold'], own: ['item', 'fingers'] },
  hidden: { place: [], own: [] },
  actions: { place: [], own: ['rod', 'grip', 'fingers'] },
}
/** M562 s4: ONE label column width for every slider row (was 72 px on the Actions key rows, 92 px elsewhere) */
const LABEL_COL = 92
const setHead: React.CSSProperties = { display: 'block', fontSize: 9, letterSpacing: '0.12em', textTransform: 'uppercase', color: '#6f6a7c', margin: '10px 0 4px' }
/** one group of tune sliders. Moving one writes the live tune (and saves it); it never changes the tab (M562 s3). */
function TuneGroup({ id, onChange }: { id: GroupId; onChange: () => void }) {
  const g = GROUPS[id]
  return (
    <section data-group={id} style={{ marginBottom: 12 }}>
      <span className="gx-label" style={{ fontSize: 10, letterSpacing: '0.14em', textTransform: 'uppercase', color: '#c8b98a' }}>{g.title}</span>
      <span style={{ fontSize: 10, color: '#8b8598', marginLeft: 6 }}>{g.note}</span>
      {g.knobs.map(n => (
        <label key={n.k} style={{ display: 'grid', gridTemplateColumns: `${LABEL_COL}px 1fr 46px`, gap: 6, alignItems: 'center', fontSize: 11, marginTop: 4 }}>
          <span data-label={n.k} style={{ color: '#b5afc2' }}>{knobLabel(id, n)}</span>
          <input type="range" data-knob={n.k} min={n.min} max={n.max} step={n.step} value={FP[n.k]}
            onChange={e => { setFpTune({ [n.k]: Number(e.target.value) }); onChange() }} />
          <span style={{ fontVariantNumeric: 'tabular-nums', textAlign: 'right', color: FP[n.k] === FP_DEFAULTS[n.k] ? '#8b8598' : '#e8b04a' }}>{FP[n.k].toFixed(3)}</span>
        </label>
      ))}
    </section>
  )
}
/** Things to hold in the Hold preview: a piece, a Keepstone, a potion, a dish. */
const SAMPLES: { id: string; label: string }[] = [
  { id: 'goldwood_stool', label: 'Stool' }, { id: 'iron_lantern', label: 'Lantern' }, { id: 'keepstone_violet', label: 'Keepstone' }, { id: 'starlight_tincture', label: 'Tincture' },
]
const chip: React.CSSProperties = { background: '#211f2b', border: '1px solid #38344a', color: '#ddd6ea', padding: '5px 10px', borderRadius: 4, fontSize: 11, cursor: 'pointer' }

/** M82: the action clock the Driver runs and the scrub bar reads (a ref, not state: it ticks every frame) */
interface Clock { id: string; t: number; playing: boolean; scrub: HTMLInputElement | null; readout: HTMLSpanElement | null; /** M562 s4: the Hold blend slider; on 'free' it follows the live turn */ blend: HTMLInputElement | null }

/** Feeds the hands a synthetic input for the preview, every frame. Cast holds mid-raise; Run runs at full speed. Actions plays
 *  the picked action as a loop (the right mitt only, like the game will). */
function Driver({ api, preview, paused, holdW, clock }: { api: React.RefObject<OpenHandsApi | null>; preview: Preview; paused: boolean; holdW: number | null; clock: React.RefObject<Clock> }) {
  useFrame((_, dt) => {
    const now = performance.now(), c = clock.current
    let actionR: FpInput['actionR']
    if (preview === 'actions') {
      const a = ACTIONS[c.id], dur = actionDuration(a)
      if (c.playing && dur > 0) c.t = (c.t + dt * 1000) % dur
      actionR = { ...sampleAction(a, c.t), w: 1 }
      if (c.scrub) { c.scrub.max = String(dur); c.scrub.value = String(c.t) }
      if (c.readout) c.readout.textContent = `${Math.round(c.t)} / ${Math.round(dur)} ms`
    }
    const input: FpInput = {
      now, speed: preview === 'run' ? FP.RUN_SPEED : 0, airborne: preview === 'jump', hidden: preview === 'hidden',
      castAt: preview === 'cast' ? now - FP.CAST_MS * 0.4 : -Infinity, working: false, holding: preview === 'hold', ...(preview === 'hold' && holdW !== null ? { holdW } : {}),
      ...(actionR ? { actionR } : {}),
    }
    // a paused or scrubbed action still has to LAND on the frame asked for: the mitt eases there at full step.
    // M562 s4: Actions has ONE pause (its own Play/Pause); the global Pause is not shown there and does not freeze its easing
    api.current?.step(input, preview === 'actions' ? (c.playing ? dt : 0.1) : paused ? 0 : dt)
    // M562 s4: on 'free' the Hold blend slider shows where the turn really is (it read 1.00 before, whatever the mitt did)
    if (c.blend) c.blend.value = String(holdW ?? fpLive.hold)
    api.current?.seat(preview === 'cast' ? 1 : 0)
  })
  return null
}

export default function HandsTuner() {
  const api = useRef<OpenHandsApi>(null)
  const [preview, setPreview] = useState<Preview>('rest')
  // ?preview=<tab> (11-21 hold strip, M82 actions); M562 s3: the s2 ?preview=rod opens Actions (the rinstick cast is its first action)
  useEffect(() => { const v = new URLSearchParams(window.location.search).get('preview'); if (v === 'rod') setPreview('actions'); else if (PREVIEWS.some(p => p.id === v)) setPreview(v as Preview) }, [])
  const [paused, setPaused] = useState(false)
  const [, bump] = useState(0)
  const [copied, setCopied] = useState(false)
  const [sample, setSample] = useState(SAMPLES[0].id)
  // the Hold blend scrub (11-21): null = the mitt turns on its own; 0..1 pins the rest->hold turn there (?hold=0.5 seeds it)
  const [holdW, setHoldW] = useState<number | null>(null)
  useEffect(() => { const v = new URLSearchParams(window.location.search).get('hold'); if (v !== null && Number.isFinite(+v)) setHoldW(Math.max(0, Math.min(1, +v))) }, [])
  useEffect(() => { loadFpTune(); loadActions(); bump(n => n + 1) }, [])
  const clock = useRef<Clock>({ id: ACTION_IDS[0], t: 0, playing: true, scrub: null, readout: null, blend: null })
  // M562 s4: Reset to defaults asks first (in the page), it wipes every tab's sliders
  const [confirmReset, setConfirmReset] = useState(false)
  // dev page only: the live Hold turn, so a check can read the blend slider against it
  useEffect(() => { (window as unknown as { __fpLive?: unknown }).__fpLive = fpLive }, [])
  const values = () => JSON.stringify(Object.fromEntries(Object.keys(FP_DEFAULTS).map(k => [k, FP[k as keyof FpTune]])))

  return (
    <div style={{ height: '100dvh', display: 'flex', background: '#14131a' }}>
      {/* M562 (Alex 12-11: Actions opened a second column that didn't fit and couldn't be resized): ONE column, fixed width
          (flexShrink 0), and Actions is a tab INSIDE it; the 3D view takes the rest (minWidth 0, so the canvas never props it open) */}
      <aside style={{ width: 300, flexShrink: 0, overflowY: 'auto', padding: '10px 12px', borderRight: '1px solid #2c2a38', color: '#ddd6ea' }}>
        <h1 className="gx-title" style={{ margin: 0, fontSize: 14, letterSpacing: '0.14em', textTransform: 'uppercase', color: '#e8e3d8' }}>The Hands Tuner</h1>
        <p style={{ margin: '4px 0 10px', fontSize: 11, color: '#9a94a8', lineHeight: 1.5 }}>
          The game&apos;s lens and gloves. Sliders save to this browser and the open world uses them at once. Copy values and paste them to Jin to make them the default.
        </p>
        <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', marginBottom: 10 }}>
          {PREVIEWS.map(p => <button key={p.id} data-preview={p.id} aria-pressed={preview === p.id} onClick={() => setPreview(p.id)} style={{ ...chip, opacity: preview === p.id ? 1 : 0.45 }}>{p.label}</button>)}
          {preview !== 'actions' && <button data-act="pause-all" onClick={() => setPaused(!paused)} style={{ ...chip, opacity: paused ? 1 : 0.45 }}>{paused ? 'Paused' : 'Pause'}</button>}
        </div>
        {/* M562 s3: ONLY the active tab's sliders: (1) where the hands sit in this action, (2) what only this action has */}
        <div data-tab={preview}>
        {preview === 'actions' ? <ActionsPanel clock={clock} onTune={() => bump(n => n + 1)} /> : <>
          {TAB_GROUPS[preview].place.length > 0 && <span data-set="place" style={setHead}>Where the hands sit</span>}
          {TAB_GROUPS[preview].place.map(id => <TuneGroup key={id} id={id} onChange={() => bump(n => n + 1)} />)}
          {preview === 'hold' && <div style={{ marginBottom: 12 }}>
            <label style={{ display: 'grid', gridTemplateColumns: `${LABEL_COL}px 1fr 46px`, gap: 6, alignItems: 'center', fontSize: 11 }}>
              <span style={{ color: '#b5afc2' }}>hold blend</span>
              <input type="range" data-knob="hold-blend" min={0} max={1} step={0.01} defaultValue={holdW ?? 0} ref={el => { clock.current.blend = el }} onChange={e => setHoldW(Number(e.target.value))} />
              <span style={{ fontVariantNumeric: 'tabular-nums', textAlign: 'right', color: holdW === null ? '#8b8598' : '#e8b04a' }}>{holdW === null ? 'free' : holdW.toFixed(2)}</span>
            </label>
            <div style={{ display: 'flex', gap: 6, marginTop: 6, flexWrap: 'wrap' }}>
              <button style={{ ...chip, opacity: holdW === null ? 1 : 0.45 }} data-act="hold-free" onClick={() => setHoldW(null)}>Free turn</button>
              <button style={chip} data-act="hold-reset-rot" title="tilt / roll / twist back to the rest pose's, so the turn starts from a natural base"
                onClick={() => { setFpTune({ HOLD_PITCH: FP.PITCH, HOLD_ROLL: FP.ROLL, HOLD_YAW: 0 }); bump(n => n + 1) }}>Reset hold rotation</button>
            </div>
          </div>}
          {TAB_GROUPS[preview].own.length > 0 && <span data-set="own" style={setHead}>This action only</span>}
          {preview === 'hold' && <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', marginBottom: 10 }}>
            {SAMPLES.map(x => <button key={x.id} data-sample={x.id} onClick={() => setSample(x.id)} style={{ ...chip, opacity: sample === x.id ? 1 : 0.45 }}>{x.label}</button>)}
          </div>}
          {TAB_GROUPS[preview].own.map(id => <TuneGroup key={id} id={id} onChange={() => bump(n => n + 1)} />)}
          {preview === 'hidden' && <p style={{ fontSize: 11, color: '#8b8598', margin: '0 0 12px' }}>Both hands lowered out of view (a panel or the gun is out). Nothing to set here.</p>}
        </>}
        </div>
        {/* the WHOLE tune (every tab's numbers, the rinstick grip included), on every tab */}
        <div style={{ display: 'flex', gap: 6, marginTop: 14, borderTop: '1px solid #2c2a38', paddingTop: 8 }}>
          <button style={chip} data-act="copy-values" onClick={() => { void navigator.clipboard?.writeText(values()).then(() => { setCopied(true); setTimeout(() => setCopied(false), 1500) }) }}>{copied ? 'Copied' : 'Copy values'}</button>
          <button style={{ ...chip, opacity: confirmReset ? 0.45 : 1 }} data-act="reset-values" onClick={() => setConfirmReset(true)}>Reset to defaults</button>
        </div>
        {confirmReset && <div data-reset-confirm style={{ marginTop: 8, padding: '8px 10px', border: '1px solid #e8b04a', borderRadius: 4, background: '#211f2b', fontSize: 11 }}>
          <div style={{ color: '#e8e3d8', marginBottom: 6 }}>Reset every tab&apos;s sliders to the defaults? Action keys are kept.</div>
          <div style={{ display: 'flex', gap: 6 }}>
            <button style={{ ...chip, borderColor: '#e8b04a', color: '#e8b04a' }} data-act="reset-confirm" onClick={() => { resetFpTune(); setConfirmReset(false); bump(n => n + 1) }}>Reset all</button>
            <button style={chip} data-act="reset-cancel" onClick={() => setConfirmReset(false)}>Cancel</button>
          </div>
        </div>}
        <pre data-values style={{ marginTop: 8, fontSize: 9, whiteSpace: 'pre-wrap', wordBreak: 'break-all', color: '#8b8598' }}>{values()}</pre>
      </aside>
      <div style={{ flex: 1, minWidth: 0, position: 'relative' }}>
        <Canvas camera={{ position: [0, EYE_STAND, 0], fov: 75, near: 0.05, far: 500 }} onCreated={({ camera }) => camera.lookAt(0, EYE_STAND, -10)}>
          <color attach="background" args={['#cfe3ef']} />
          <hemisphereLight args={['#cfe3ef', '#7d9455', 0.9]} />
          <directionalLight position={[3, 6, 4]} intensity={1.1} />
          <mesh rotation={[-Math.PI / 2, 0, 0]}><planeGeometry args={[400, 400]} /><meshStandardMaterial color="#86a35a" roughness={1} /></mesh>
          {[-6, -3, 3, 6].map(x => <mesh key={x} position={[x, 0.75, -12]}><boxGeometry args={[0.3, 1.5, 0.3]} /><meshStandardMaterial color="#8a6a3c" /></mesh>)}
          <OpenHands ref={api} held={preview === 'actions' ? <ActionProp clock={clock} /> : <HeldItem id={preview === 'hold' ? sample : null} />} />
          <Driver api={api} preview={preview} paused={paused} holdW={holdW} clock={clock} />
        </Canvas>
        {/* where the HUD's mana orb + Q/X chips sit at 1100x700 (bottom right), so a glove can stay clear of them */}
        <div style={{ position: 'absolute', right: 56, bottom: 24, width: 136, height: 136, borderRadius: '50%', border: '1px dashed rgba(60,40,90,0.6)', pointerEvents: 'none' }} />
        <div style={{ position: 'absolute', right: 262, bottom: 22, width: 240, height: 34, border: '1px dashed rgba(60,40,90,0.6)', borderRadius: 6, pointerEvents: 'none' }} />
        <div style={{ position: 'absolute', left: '50%', top: '50%', width: 4, height: 4, margin: -2, borderRadius: 2, background: 'rgba(255,255,255,0.85)', boxShadow: '0 0 0 1px rgba(0,0,0,0.35)', pointerEvents: 'none' }} />
      </div>
    </div>
  )
}

/** M82: the rinstick in the mitt while its action plays, the same prop the game draws */
function ActionProp({ clock }: { clock: React.RefObject<Clock> }) {
  const [item, setItem] = useState(ACTIONS[clock.current.id].item)
  useFrame(() => { const it = ACTIONS[clock.current.id].item; if (it !== item) setItem(it) })
  return item === 'rinstick' ? <HeldRod /> : null   // the game's own rod (open/shared/held-rod.tsx)
}

const KEY_KNOBS: { k: (typeof POSE_FIELDS)[number] | 'ms' | 'hold'; label: string; min: number; max: number; step: number; rot?: 'x' | 'y' | 'z' }[] = [
  { k: 'x', label: 'x', min: -0.3, max: 0.6, step: 0.005 },
  { k: 'y', label: 'height', min: -0.7, max: 0.1, step: 0.005 },
  { k: 'z', label: 'distance', min: -1, max: -0.2, step: 0.005 },
  // M562 s4: labelled by what each does to THIS key's attitude (eulerQ(pitch, yaw, roll)), see knobLabel
  { k: 'pitch', label: 'tilt', min: -Math.PI, max: Math.PI, step: 0.01, rot: 'x' },
  { k: 'roll', label: 'roll', min: -Math.PI, max: Math.PI, step: 0.01, rot: 'z' },
  { k: 'yaw', label: 'twist', min: -Math.PI, max: Math.PI, step: 0.01, rot: 'y' },
  { k: 'ms', label: 'move (ms)', min: 0, max: 1500, step: 10 },
  { k: 'hold', label: 'hold (ms)', min: 0, max: 1500, step: 10 },
]

/** M82: build an action as a loop of key poses: pick one, add / reorder / delete keys, play, step, scrub, export. Every edit
 *  saves the draft to this browser (fp-actions ACTIONS_KEY), so a reload keeps it. */
function ActionsPanel({ clock, onTune }: { clock: React.RefObject<Clock>; onTune: () => void }) {
  const [id, setId] = useState(clock.current.id)
  const [sel, setSel] = useState(0)
  const [playing, setPlaying] = useState(clock.current.playing)
  const [copied, setCopied] = useState(false)
  const [, bump] = useState(0)
  const a = ACTIONS[id], k = a.keys[Math.min(sel, a.keys.length - 1)]
  // M562 s4: a key value off its shipped default reads amber, like the tune sliders (a key the defaults don't have is all off)
  const dk = ACTION_DEFAULTS[id]?.keys[Math.min(sel, a.keys.length - 1)] as ActionKey | undefined
  const play = (on: boolean) => { clock.current.playing = on; setPlaying(on) }
  /** stop on key i, just as it is reached (so the mitt shows that pose) */
  const showKey = (i: number, act: HandAction = ACTIONS[id]) => { setSel(i); play(false); clock.current.t = keyStart(act, i) + act.keys[i].ms }
  const save = (next: HandAction, focus = sel) => { setAction(next); bump(n => n + 1); showKey(Math.max(0, Math.min(focus, next.keys.length - 1)), ACTIONS[id]) }
  const editKey = (patch: Partial<ActionKey>) => save({ ...a, keys: a.keys.map((x, i) => i === sel ? { ...x, ...patch } : x) })
  const move = (d: -1 | 1) => { const j = sel + d; if (j < 0 || j >= a.keys.length) return; const ks = [...a.keys]; [ks[sel], ks[j]] = [ks[j], ks[sel]]; save({ ...a, keys: ks }, j) }
  const add = () => { const ks = [...a.keys]; ks.splice(sel + 1, 0, { ...k }); save({ ...a, keys: ks }, sel + 1) }
  const del = () => { if (a.keys.length <= 1) return; save({ ...a, keys: a.keys.filter((_, i) => i !== sel) }, sel - 1) }
  const pick = (next: string) => { clock.current.id = next; clock.current.t = 0; setId(next); setSel(0); play(true) }

  return (
    <section data-actions style={{ borderTop: '1px solid #2c2a38', paddingTop: 8 }}>
      <span className="gx-label" style={{ fontSize: 10, letterSpacing: '0.14em', textTransform: 'uppercase', color: '#e8b04a' }}>Actions</span>
      <span style={{ fontSize: 10, color: '#8b8598', marginLeft: 6 }}>the right mitt, a loop of poses</span>
      <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', margin: '8px 0' }}>
        {ACTION_IDS.map(x => <button key={x} data-action={x} onClick={() => pick(x)} style={{ ...chip, opacity: id === x ? 1 : 0.45 }}>{ACTIONS[x].label}</button>)}
      </div>
      {/* M562 s4: the game throws a random punch from the pool (fp-actions MELEE_POOL); this tab edits a copy of punch 1, which
          plays as one more punch in this browser (swingPool). Said on the panel rather than hidden. */}
      {a.item === 'melee' && <p data-pool-note style={{ fontSize: 10, color: '#c8b98a', margin: '0 0 8px', lineHeight: 1.5 }}>
        This edits a copy of punch 1 of {MELEE_POOL.length}. The game throws one of the {MELEE_POOL.length} at random; once you edit it, your copy joins them as punch {MELEE_POOL.length + 1} (this browser only).
      </p>}
      <div style={{ display: 'flex', gap: 6, alignItems: 'center', marginBottom: 6 }}>
        <button data-act="play" style={{ ...chip, opacity: playing ? 1 : 0.6 }} onClick={() => play(!playing)}>{playing ? 'Pause' : 'Play'}</button>
        <button data-act="step" style={chip} title="to the next key" onClick={() => showKey((sel + 1) % a.keys.length)}>Step</button>
        <span ref={el => { clock.current.readout = el }} data-readout style={{ fontSize: 10, color: '#8b8598', fontVariantNumeric: 'tabular-nums' }} />
      </div>
      <input ref={el => { clock.current.scrub = el }} data-knob="scrub" type="range" min={0} step={1} defaultValue={0} style={{ width: '100%' }}
        onChange={e => { play(false); clock.current.t = Number(e.target.value) }} />
      <div style={{ display: 'flex', gap: 4, flexWrap: 'wrap', margin: '8px 0' }}>
        {a.keys.map((_, i) => <button key={i} data-key={i} onClick={() => showKey(i)} style={{ ...chip, padding: '4px 8px', opacity: i === sel ? 1 : 0.45 }}>{i + 1}</button>)}
      </div>
      <div style={{ display: 'flex', gap: 4, flexWrap: 'wrap', marginBottom: 8 }}>
        <button data-act="add" style={chip} title="copy this key in after it" onClick={add}>+ Key</button>
        <button data-act="up" style={chip} onClick={() => move(-1)}>◀</button>
        <button data-act="down" style={chip} onClick={() => move(1)}>▶</button>
        <button data-act="del" style={{ ...chip, opacity: a.keys.length > 1 ? 1 : 0.35 }} onClick={del}>Delete</button>
      </div>
      {/* M562 s3 (1): where the hand sits in this action = the picked key's pose */}
      <span data-set="place" style={setHead}>Where the hands sit</span>
      <span className="gx-label" style={{ fontSize: 10, letterSpacing: '0.14em', textTransform: 'uppercase', color: '#c8b98a' }}>Key {Math.min(sel, a.keys.length - 1) + 1}</span>
      {KEY_KNOBS.map(n => (
        <label key={n.k} style={{ display: 'grid', gridTemplateColumns: `${LABEL_COL}px 1fr 46px`, gap: 6, alignItems: 'center', fontSize: 11, marginTop: 4 }}>
          <span data-label={n.k} style={{ color: '#b5afc2' }}>{n.rot ? rotWord(k.pitch, k.yaw, k.roll, n.rot) : n.label}</span>
          <input type="range" data-keyknob={n.k} min={n.min} max={n.max} step={n.step} value={k[n.k]} onChange={e => editKey({ [n.k]: Number(e.target.value) })} />
          <span data-keyval={n.k} style={{ fontVariantNumeric: 'tabular-nums', textAlign: 'right', color: dk && dk[n.k] === k[n.k] ? '#8b8598' : '#e8b04a' }}>{n.k === 'ms' || n.k === 'hold' ? k[n.k] : k[n.k].toFixed(3)}</span>
        </label>
      ))}
      <label style={{ display: 'grid', gridTemplateColumns: `${LABEL_COL}px 1fr`, gap: 6, alignItems: 'center', fontSize: 11, marginTop: 6 }}>
        <span style={{ color: '#b5afc2' }}>ease in</span>
        <select data-keyknob="ease" value={k.ease} onChange={e => editKey({ ease: e.target.value as Ease })} style={{ background: '#211f2b', color: '#ddd6ea', border: '1px solid #38344a', fontSize: 11 }}>
          {EASES.map(x => <option key={x} value={x}>{x}</option>)}
        </select>
      </label>
      <div style={{ display: 'flex', gap: 6, marginTop: 10 }}>
        <button style={chip} data-act="export" onClick={() => { void navigator.clipboard?.writeText(exportAction(a)).then(() => { setCopied(true); setTimeout(() => setCopied(false), 1500) }) }}>{copied ? 'Copied' : 'Copy action'}</button>
        <button style={chip} data-act="reset" onClick={() => { resetAction(id); bump(n => n + 1); showKey(0, ACTIONS[id]) }}>Reset action</button>
      </div>
      <pre data-export style={{ marginTop: 8, fontSize: 9, whiteSpace: 'pre-wrap', wordBreak: 'break-all', color: '#8b8598' }}>{exportAction(a)}</pre>
      {/* M562 s3 (2): what only this action has. The rinstick grip is the ONE copy of the rod's sliders (M82 11-22 Grip + the s2
          ROD_* keys were two views onto the same numbers); it shows for a rinstick action only. The fingers close round it. */}
      <span data-set="own" style={setHead}>This action only</span>
      {TAB_GROUPS.actions.own.filter(g => (g !== 'rod' && g !== 'grip') || a.item === 'rinstick').map(g => <TuneGroup key={g} id={g} onChange={() => { bump(n => n + 1); onTune() }} />)}
      {a.item === 'rinstick' && <button style={chip} data-act="grip-reset" onClick={() => { resetRodGrip(); bump(n => n + 1); onTune() }}>Reset grip</button>}
    </section>
  )
}
