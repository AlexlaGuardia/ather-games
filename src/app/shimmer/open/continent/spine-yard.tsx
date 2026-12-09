'use client'
// ── ACT 2 OF THE SPINE: KAEL'S SHIPYARD, live (BETA M402 s2). Rules: shared/spine.ts (arriveYard / readNote / inspectShip,
// advance(s, 2)); words: shared/spine-yard-lines.ts (lark 12-03i, SIGNED). Drawn only for a keeper on the spine (?spine=1) in act 2.
//   T5  walk into Kael's yard (he is away): the scene + 'Nobody home.' and the mailbox is filled through M405's API
//       (mailbox-store.ts › deliverMail, idempotent per key): Kael's Charred Rifle, the Courser keys, Kael's note.
//   T6  at the box: the signed prompt; first open: the scene. Taking the rifle makes it OWNED (loadout), the keys go to the bag.
//   T7  the note taken = it opens (SpineNote, DOM); closing it = read: the keeper knows Kael is gone, the ship is outlined.
//   T8  E at the ship: the scene + 'It's not going anywhere like this.' -> act 3, the marker on Veyra.
// The quest marker rides the s1 hook (setSpineSpot 'mailbox' / 'ship'); the quest line rides the page's objective (TradeHud).
// GRAYBOX: the ship's outline is a lit box edge round her blockout (Jin's guess for Alex's call).
import { useEffect, useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import * as THREE from 'three'
import type { Region } from '../region'
import { shipyardSites, KAEL_SHIPYARD } from '../business/shipyards'
import { plotToWorld, plotToLocal, plotRotY, PLOT, SHIP } from '../business/shipyard-plots'
import { HearthFrame, HearthButton, H } from '../../ui/hearth'
import { hudSay } from '../shared/game-hud'
import { sayShowing } from '../shared/hud-say'
import { escForOptions, spendEsc } from '../options'   // BETA M521
import { arriveYard, readNote, inspectShip, advance, sceneFor } from '../shared/spine'
import { getSpine, putSpine, setSpineSpot, spineKeeperName, useSpine } from '../shared/spine-store'
import { deliverMail, getMail, useMail } from '../shared/mailbox-store'
import { mailboxSpot, MAIL_REACH } from './mailbox'
import { yardMailFor } from './station-courser'
import { T6_SCENE_NO_KEYS } from '../shared/act2-courser-lines'
import { hasCourserKeys } from './spine-courser'
import { YARD_MAIL, MAIL_KEYS, MAIL_NOTE, T5_SCENE, T5_NARRATION, T6_PROMPT, T6_SCENE, T6_NOTE, T7_NOTE, T7_SIGN, T7_DESC, T7_QUEST,
  T8_PROMPT, T8_SCENE, T8_NARRATION, T8_QUEST } from '../shared/spine-yard-lines'

const scene = (t: string) => hudSay(sceneFor(t, spineKeeperName()), 'caption')
/** T5's one narrator box (the signed scene + narration, the keeper's name in) */
const t5Box = () => `${sceneFor(T5_SCENE, spineKeeperName())} ${T5_NARRATION}`
/** fill the box (idempotent per key: a re-run never doubles the rifle) */
const fillBox = () => { for (const d of yardMailFor(YARD_MAIL, MAIL_KEYS, hasCourserKeys())) deliverMail(d) }   // M522: keys handed at the Station = none in the box

/** Kael's yard: where it stands and where his ship lies in it */
export function kaelYard(R: Region) {
  const s = shipyardSites(R).find(q => q.key === KAEL_SHIPYARD); if (!s) return null
  const f = s.plot.frame, sp = s.plot.pieces.find(q => q.kind === 'ship') ?? null
  return { frame: f, floor: s.plot.floor, ry: plotRotY(f), ship: sp ? { ...plotToWorld(f, sp.lx, sp.lz), lx: sp.lx, lz: sp.lz } : null }
}

export function SpineYard({ R, focus, enabled, mailOpen }: { R: Region; focus: React.RefObject<THREE.Vector3>; enabled: boolean; mailOpen: boolean }) {
  const spine = useSpine(), on = spine?.act === 2
  const yard = useMemo(() => kaelYard(R), [R])
  const box = useMemo(() => mailboxSpot(R), [R])
  const enabledRef = useRef(enabled); enabledRef.current = enabled
  const at = useRef({ box: false, ship: false })
  // the marker's spots (the s1 hook): the box until the note is read, then the ship
  useEffect(() => {
    setSpineSpot('mailbox', box ? { zone: 'continent', x: box.x, z: box.z } : null)
    setSpineSpot('ship', yard?.ship ? { zone: 'continent', x: yard.ship.x, z: yard.ship.z } : null)
    return () => { setSpineSpot('mailbox', null); setSpineSpot('ship', null) }
  }, [box, yard])
  // a reload after T5: the box is filled again (idempotent: nothing doubles)
  useEffect(() => { if (on && spine?.arrived) fillBox() }, [on, spine?.arrived])
  // T6's scene, at the first open while Kael's post waits
  const sawBox = useRef(false)
  useEffect(() => {
    if (!mailOpen || sawBox.current) return
    const s = getSpine()
    if (s?.act === 2 && s.arrived && getMail().box.some(m => m.key.startsWith('spine:'))) { sawBox.current = true; scene(hasCourserKeys() ? T6_SCENE_NO_KEYS : T6_SCENE) }   // M522: the keys came at the Station
  }, [mailOpen])
  const inspect = () => {
    const s = getSpine(); if (!s || s.act !== 2 || !s.noteRead || s.inspected) return
    scene(T8_SCENE); hudSay(T8_NARRATION, 'caption')
    putSpine(advance(inspectShip(s), 2))
    hudSay(T8_QUEST, 'caption')
  }
  useEffect(() => {
    const k = (e: KeyboardEvent) => {
      if (e.code !== 'KeyE' || e.repeat || !enabledRef.current || !at.current.ship || document.querySelector('[data-panel="kael-note"]')) return
      inspect()
    }
    window.addEventListener('keydown', k); return () => window.removeEventListener('keydown', k)
  }, [])
  useEffect(() => {   // probe for scripted checks (scripts/m402-s2-yard-check.mts): READ only, plus the E it would take
    const w = window as unknown as { __spineYard?: unknown }
    w.__spineYard = { yard: () => yard && { x: yard.frame.x, z: yard.frame.z, floor: yard.floor, ship: yard.ship }, at: () => ({ ...at.current }), stand: () => {
      if (!yard?.ship) return null
      const p = plotToWorld(yard.frame, yard.ship.lx + SHIP.w / 2 + 1.5, yard.ship.lz); return { ...p, y: yard.floor }
    } }
    return () => { delete w.__spineYard }
  }, [yard])
  useFrame(() => {
    const s = getSpine(), c = focus.current
    if (!s || s.act !== 2 || !yard || !c) { at.current.box = at.current.ship = false; return }
    const l = plotToLocal(yard.frame, c.x, c.z), inYard = Math.abs(l.lx) < PLOT / 2 && Math.abs(l.lz) < PLOT / 2 && c.y > yard.floor - 1
    if (!s.arrived && inYard) {   // T5
      putSpine(arriveYard(s)); fillBox()
      // M521 (lark 12-09b (c), signed): ONE narrator box with the signed T5 text in order; the quest rides the tracker only
      hudSay(t5Box(), 'caption', 10)
      return
    }
    // T6: the signed prompt at the box while Kael's post waits
    // M521 s2 (lark 12-09b (c): the yard shows ONE narrator box): a box reached while T5 is still up waits for T5 to clear
    //   (the prompt rises the frame T5 clears, if the keeper is still there)
    const nb = !!box && s.arrived && !s.noteRead && Math.hypot(c.x - box.x, c.z - box.z) < MAIL_REACH && Math.abs(c.y - box.y) < 1.2
      && !sayShowing(t5Box())
    if (nb !== at.current.box) { at.current.box = nb; if (nb && getMail().box.some(m => m.key.startsWith('spine:'))) hudSay(T6_PROMPT, 'caption') }
    // T8: the outlined ship, E in reach once the note is read
    let ns = false
    if (yard.ship && s.noteRead && !s.inspected) ns = Math.abs(l.lx - yard.ship.lx) < SHIP.w / 2 + 3 && Math.abs(l.lz - yard.ship.lz) < SHIP.d / 2 + 3 && inYard
    if (ns !== at.current.ship) { at.current.ship = ns; if (ns) hudSay(`E · ${T8_PROMPT}`, 'item') }
  })
  if (!on || !yard?.ship || !spine?.noteRead || spine.inspected) return null
  // the outline: lit box edges round her blockout (SHIP: w across, d along, h tall on her struts)
  return (
    <group position={[yard.ship.x, yard.floor, yard.ship.z]} rotation={[0, yard.ry, 0]}>
      <lineSegments position={[0, (SHIP.h + SHIP.lift) / 2 + 0.2, 0]}>
        <edgesGeometry args={[new THREE.BoxGeometry(SHIP.w + 0.8, SHIP.h + SHIP.lift + 0.4, SHIP.d + 0.8)]} />
        <lineBasicMaterial color="#ffd36a" toneMapped={false} />
      </lineSegments>
    </group>
  )
}

/** T7: Kael's note, opened the moment it is taken from the box; closing it is reading it (DOM; the page mounts it) */
/** is Kael's note up? (act 2, at the yard, taken from the box, not read yet) */
export const noteOpen = (spine: { act: number; arrived: boolean; noteRead: boolean } | null | undefined, kept: readonly { key: string }[]): boolean =>
  !!spine && spine.act === 2 && spine.arrived && !spine.noteRead && kept.some(m => m.key === MAIL_NOTE)
/** M522 s2: the page's menu lock counts the note as a panel: it opens as the mailbox closes, and the mailbox's close RELOCKED the
 *  pointer, so a mouse click on Close went to the locked canvas, never the button (prod 12-09, m402-spine-walk T7) */
export function useSpineNoteOpen(): boolean { const spine = useSpine(), mail = useMail(); return noteOpen(spine, mail.kept) }

export function SpineNote({ onShow }: { onShow?: () => void }) {
  const open = useSpineNoteOpen()
  const shown = useRef(false)
  useEffect(() => { if (open && !shown.current) { shown.current = true; onShow?.() } }, [open, onShow])
  const close = () => { const s = getSpine(); if (!s) return; putSpine(readNote(s)); hudSay(T7_QUEST, 'caption') }
  useEffect(() => {   // M521 (walk 2 N4): Esc closes the note (the top panel), and only the note: Options stays shut
    if (!open) return
    const k = (e: KeyboardEvent) => { if (e.code !== 'Escape' || e.repeat || escForOptions(e)) return; spendEsc(e); close() }
    window.addEventListener('keydown', k); return () => window.removeEventListener('keydown', k)
  }, [open])   // eslint-disable-line react-hooks/exhaustive-deps
  if (!open) return null
  // M521 (N10): bodyClass pads the body: the top line sat under the title plaque, the sign-off on the right edge
  return (
    <HearthFrame title={T6_NOTE} maxWidth={440} onClose={close} fixed dataPanel="kael-note" bodyClass="px-5 pt-7 pb-2"
      footer={<span data-note-close><HearthButton primary onClick={close}>Close</HearthButton></span>}>
      <p className="mb-3 text-[12px] italic" style={{ color: H.inkSoft }}>{T7_DESC}</p>
      <div data-note-body className="grid gap-3 text-[15px] leading-snug" style={{ color: H.ink, fontFamily: 'Georgia, serif' }}>
        {T7_NOTE.map((p, i) => <p key={i}>{p}</p>)}
        <p className="text-right">{T7_SIGN}</p>
      </div>
    </HearthFrame>
  )
}
