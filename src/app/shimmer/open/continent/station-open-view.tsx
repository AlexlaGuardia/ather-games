'use client'
// ── THE GAME OPENING, the scene (BETA M432): drives station-open.ts each frame inside the Canvas. Puts the keeper at the
// course's spawn once the load has seated her, draws Veyra beside them (FolkModel, talking), then walking back in through the
// side door to her counter, and hands the page the line + card to show (StationOpenHud). The counter's own Veyra (DoorFolk)
// is hidden while this one is out. Ends, and sets the spine's intro, as she turns for the door; a check can read __open.
import { useEffect, useMemo, useRef, useState } from 'react'
import { useFrame, useThree } from '@react-three/fiber'
import * as THREE from 'three'
import { FolkModel, folkLook } from '../shared/folk-model'
import { getSpine, putSpine, setSpineSpot } from '../shared/spine-store'
import { setGemTalk } from '../shared/morel'   // BETA M521
import { heardIntro } from '../shared/spine'
import { usePadKind } from '../shared/pad-bridge'
import { load as loadBindings } from '@/lib/input/bindings'
import { hintFor } from '@/lib/input/hints'
import { VEYRA_NAME } from '../shared/veyra-lines'
import { MOREL_NAME, moveCardKeys, MOVE_CARD_PAD, LOOK_CARD_KEY, LOOK_CARD_PAD, MENU_CARD, menuCardPad, gloveCardKey, gloveCardPad } from '../shared/station-open-lines'
import { freshOpen, stepOpen, OPEN_LINE, cardOf, walking, introHeard, talking, held, capParts, walkPathST, alongPath, besideSpawn, repeaterOut, gloveCardOn, calmAfter, morelSpeaks, type OpenState, type OpenCard, type Speaker } from './station-open'
import { CAST_KEY, castMoves } from '../shared/casting'
import { getLoadout } from '../shared/loadout'
import { getKeymap, keyFor, keyName } from '../shared/keymap'
import { toW, SIDE_T, COUNTER_W, VEYRA_ST, type HallFrame } from './station-cut'

export interface OpenUi { step: string; who: Speaker | null; line: string | null; card: OpenCard | null }
const WALK_MS = 1.35   // her walk speed (m/s)
/** M432 s5 F1/F9: the opening is on and still has a line to say (the course's start gate waits; the page holds its place toasts
 *  and car prompts). Set by the live scene each frame; false once she walks, or with no opening mounted. */
let talkLive = false
export const openingTalks = () => talkLive
/** M432 s6 (12-09a (c)): Veyra has handed the Repeater over (open-repeater on): the course puts it in hand + its HUD line up */
let handLive = false
export const openingHandedRepeater = () => handLive

export function StationOpening({ spawn, F, ground, focus, place, seated, onUi, onDone, menu }: {
  spawn: { x: number; z: number; yaw: number }; F: HallFrame; ground: (x: number, z: number) => number
  focus: React.MutableRefObject<THREE.Vector3>; place: (x: number, z: number, yaw: number) => void; seated: () => boolean
  onUi: (u: OpenUi | null) => void; /** she is home behind the counter (or the intro was heard some other way first) */ onDone: () => void
  /** M432 s5 F3: the Options panel (or another menu) is open: the next line waits */ menu?: boolean }) {
  const camera = useThree(s => s.camera)
  // s6 ruling (b): the X card only for a keeper whose glove holds a cast (the birth kit writes the picked ultimate on it)
  const st = useRef<OpenState>(freshOpen(gloveCardOn(castMoves(getLoadout(), null).signature)))
  const placed = useRef(false), oKey = useRef(false), xKey = useRef(false), last = useRef<{ x: number; z: number; yaw: number } | null>(null), walked = useRef(0)
  const fig = useRef<THREE.Group>(null)
  const [act, setAct] = useState<'talk' | 'walk' | 'idle'>('talk')
  const sig = useRef('')
  const start = useMemo(() => besideSpawn(spawn), [spawn])
  const path = useMemo<[number, number][]>(() => [[start.x, start.z], ...walkPathST(F.w, SIDE_T, COUNTER_W, VEYRA_ST).map(([s, t]) => toW(F, s, t))], [F, start])
  const dir = useMemo(() => new THREE.Vector3(), [])
  useEffect(() => {
    const k = (e: KeyboardEvent) => { if (e.code === 'KeyO') oKey.current = true; if (e.code === CAST_KEY.signature) xKey.current = true }   // the keymap layer re-dispatches a rebound key as KeyX; the pad's RB + LB too
    window.addEventListener('keydown', k)
    ;(window as unknown as { __open?: unknown }).__open = { state: () => ({ ...st.current }), veyra: () => fig.current && { x: fig.current.position.x, z: fig.current.position.z }, path: () => path, spawn: () => spawn,
      // M521 s3: Veyra's 0.7 x 1.8 m box as the camera sees it, in NDC (|x|,|y| <= 1 = in frame); null before she is drawn
      screen: () => { const f = fig.current; if (!f) return null; camera.updateMatrixWorld()
        const v = new THREE.Vector3(); let x0 = Infinity, x1 = -Infinity, y0 = Infinity, y1 = -Infinity, behind = false
        for (const dx of [-0.35, 0.35]) for (const dz of [-0.35, 0.35]) for (const dy of [0, 1.8]) { v.set(f.position.x + dx, f.position.y + dy, f.position.z + dz).project(camera); if (v.z > 1) behind = true; x0 = Math.min(x0, v.x); x1 = Math.max(x1, v.x); y0 = Math.min(y0, v.y); y1 = Math.max(y1, v.y) }
        return { x0, x1, y0, y1, behind } } }
    talkLive = true
    return () => { window.removeEventListener('keydown', k); onUi(null); setGemTalk(false); setSpineSpot('veyra', null); talkLive = false; handLive = false }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [path, spawn])
  const menuRef = useRef(false); menuRef.current = !!menu
  useFrame((_, raw) => {
    const dt = Math.min(raw, 0.25)   // real time (a slow frame still ages a line), a hitch capped
    talkLive = talking(st.current)
    if (!placed.current) {   // the load seats her first (an ?at= arrival / a reload on foot), then the opening stands her here
      if (!seated()) return
      place(spawn.x, spawn.z, spawn.yaw); placed.current = true; last.current = null; return
    }
    const p = focus.current
    camera.getWorldDirection(dir); const yaw = Math.atan2(-dir.x, -dir.z)
    const l = last.current
    const moved = l ? Math.hypot(p.x - l.x, p.z - l.z) : 0
    let turn = l ? yaw - l.yaw : 0; turn = Math.atan2(Math.sin(turn), Math.cos(turn))
    last.current = { x: p.x, z: p.z, yaw }
    const was = st.current
    if (!walking(was) && getSpine()?.intro) { onUi(null); onDone(); return }   // the counter's fallback talk heard the course first
    // her walk (from exit-3 on)
    let home = false
    if (walking(was)) { walked.current += dt * WALK_MS; const a = alongPath(path, walked.current); home = a.end
      if (fig.current) { fig.current.position.set(a.x, ground(a.x, a.z), a.z); fig.current.rotation.y = a.end ? Math.atan2(toW(F, 0, 0)[0] - a.x, toW(F, 0, 0)[1] - a.z) : a.yaw } }
    else if (fig.current) { fig.current.position.set(start.x, ground(start.x, start.z), start.z); fig.current.rotation.y = Math.atan2(p.x - start.x, p.z - start.z) }
    const s = stepOpen(was, { dt, raw, moved, turn, o: oKey.current, x: xKey.current, home, menu: menuRef.current })   // M516: raw = the settle's steady test
    oKey.current = false; xKey.current = false
    // M516: the opening's own record of the settle's release (a probe for the check, not player-facing): real s waited + the steady run at the release frame
    if (was.settle && !s.settle && s.step === 'open-1') (window as unknown as { __openRelease?: unknown }).__openRelease = { waited: was.settle.waited + raw, calm: calmAfter(was.settle.calm, raw) }
    handLive = repeaterOut(s)
    st.current = s
    if (introHeard(s) && !introHeard(was)) { const sp = getSpine(); if (sp) putSpine(heardIntro(sp)) }
    if (fig.current) setSpineSpot('veyra', { zone: 'continent', x: fig.current.position.x, z: fig.current.position.z })
    const want = s.step === 'done' ? 'idle' : s.step === 'walk' || (s.step === 'exit-3' && walked.current > 0.3) ? 'walk' : 'talk'
    if (want !== act) setAct(want)
    const ln = OPEN_LINE[s.step] ?? null, card = cardOf(s.step, !!s.glove)
    const hide = held(s)   // F3/F9: the settle, a menu open, the beat after it: no line, no card
    const k = `${s.step}|${hide}`
    talkLive = talking(s)
    if (s.step === 'done') { onUi(null); onDone(); return }
    setGemTalk(morelSpeaks(s.step, hide))   // M521 (12-09b (d)): the gem lit while Morel's line is up
    if (k !== sig.current) { sig.current = k; onUi(s.step === 'walk' || hide ? null : { step: s.step, who: ln?.who ?? null, line: ln?.line ?? null, card }) }
  })
  return (
    <group ref={fig} position={[start.x, ground(start.x, start.z), start.z]}>
      <FolkModel look={folkLook('veyra')} action={act} seed={7} />
    </group>
  )
}

/** the opening's caption + card, over the game (outside the Canvas). The card names the active device's controls. */
export function StationOpenHud({ ui }: { ui: OpenUi | null }) {
  const pad = usePadKind()
  if (!ui) return null
  const m = loadBindings(), key = (id: Parameters<typeof hintFor>[1], d: string) => hintFor(m, id, 'key') ?? d
  const card = ui.card === 'move' ? (pad ? MOVE_CARD_PAD : moveCardKeys(key('move.forward', 'W'), key('move.left', 'A'), key('move.back', 'S'), key('move.right', 'D')))
    : ui.card === 'look' ? (pad ? LOOK_CARD_PAD : LOOK_CARD_KEY) : ui.card === 'menu' ? (pad ? menuCardPad(pad) : MENU_CARD)
    : ui.card === 'glove' ? (pad ? gloveCardPad(pad) : gloveCardKey(keyName(keyFor(getKeymap(), CAST_KEY.signature)))) : null
  return (
    <div data-open={ui.step} style={{ position: 'absolute', left: 0, right: 0, bottom: 120, display: 'grid', justifyItems: 'center', gap: 10, pointerEvents: 'none', zIndex: 30 }}>
      {card && <div data-open-card={ui.card} data-open-card-text={card} style={{ padding: '8px 16px', borderRadius: 10, background: 'rgba(243,227,195,.94)', color: '#2a2118', font: '700 16px system-ui', boxShadow: '0 4px 18px rgba(0,0,0,.35)' }}>
        {/* M432 s5 F14: each quoted control is a key cap (the signed text, quotes and all, is data-open-card-text) */}
        {capParts(card).map((q, i) => (q.cap
          ? <kbd key={i} data-cap style={{ display: 'inline-block', minWidth: 26, margin: '0 2px', padding: '1px 7px', borderRadius: 5, background: '#fffaf0', border: '1px solid #8a7458', borderBottomWidth: 3, font: '700 15px system-ui', textAlign: 'center' }}>{q.text}</kbd>
          : <span key={i}>{q.text}</span>))}
      </div>}
      {ui.line && <div data-open-line={ui.who ?? ''} style={{ maxWidth: 640, padding: '10px 18px', borderRadius: 10, background: 'rgba(20,22,26,.8)', color: '#f3e3c3', font: '500 17px system-ui', textAlign: 'center' }}>
        <b data-open-speaker style={{ color: ui.who === 'morel' ? '#9fd8c8' : '#f0b878', marginRight: 8 }}>{ui.who === 'morel' ? MOREL_NAME : VEYRA_NAME}</b><span data-open-text>{ui.line}</span>
      </div>}
    </div>
  )
}
