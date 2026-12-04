'use client'
// BETA M404 s1: the Glade pads, drawn + their panel (rules: glade-teach-pads.ts). Only with the spine flag (?spine=1); page.tsx
// adds each pad to the Glade's E candidates ({ kind: 'gpad' }) and opens GladePadPanel. Code-drawn filler (a low slab + the
// station's bench in its colour), Alex's look call. Probe window.__gladePads (read: spots/used; the check presses E for real).
// M404 s2: a pad with a station (visit-station.ts VISIT_KIND) opens the REAL bench panel (workshop.tsx BenchPanel) on a
// VISITING station: its own one-room Works, saved with the pads, never the plot. The teacher stands at the bottom of the screen
// with the teach line, hands the first recipe's inputs once (bag.ts give), and says the done line on the first real craft.
import { useEffect, useMemo, useRef, useState, useSyncExternalStore } from 'react'
import { keeperKey } from '@/lib/keeper-local'
import { HearthFrame, HearthButton, H } from '../../ui/hearth'
import { ROOMS, type Works } from './rooms'
import { PADS_KEY, PAD_W, PAD_D, STICK_SCRIPT, padLine, PAD_LINES, padOf, padSays, padUsed, parsePads, usePad, type PadId, type PadSpot, type PadsSave } from './glade-teach-pads'
import { yarrowGiveStick } from './use-rinquest'
import { BenchPanel, StationHostCtx, type StationHost } from './workshop'
import { VISIT_KIND, handStarter, visitRoom, visitStation, visitTick, visitWorks } from './visit-station'
import { getInv, setInv } from '../shared/bag'
import { itemDef, type Stack } from '../shared/inventory'

const TINT: Record<PadId, string> = { woodwork: '#b0884f', stone: '#a9a090', rinn: '#5aa9c8', hearth: '#d9774a', herb: '#6fae4f', smith: '#77726c' }
const WHO: Record<string, string> = { hazel: 'Hazel', sax: 'Sax', yarrow: 'Yarrow', fennel: 'Fennel', tess: 'Tess', mallow: 'Mallow', otto: 'Otto' }

export function loadPads(): PadsSave { try { return parsePads(JSON.parse(localStorage.getItem(keeperKey(PADS_KEY)) ?? 'null')) } catch { return parsePads(null) } }
function savePads(s: PadsSave) { try { localStorage.setItem(keeperKey(PADS_KEY), JSON.stringify(s)) } catch { /* private window */ } }

/** the pads on the ground (12 meshes, the Glade only) */
export function GladeTeachPads({ pads, ground }: { pads: readonly PadSpot[]; ground: (x: number, z: number) => number }) {
  useEffect(() => {
    const g = window as unknown as { __gladePads?: unknown }
    g.__gladePads = { spots: () => pads.map(p => ({ ...p })), used: () => loadPads().used }
  }, [pads])
  return <group>{pads.map(p => { const y = ground(p.x, p.z), h = Number.isFinite(y) ? y : 0
    return (
      <group key={p.pad} position={[p.x, h, p.z]} rotation={[0, p.yaw, 0]}>
        <mesh position={[0, 0.06, 0]} receiveShadow><boxGeometry args={[PAD_W, 0.14, PAD_D]} /><meshStandardMaterial color="#d8c9a6" roughness={0.9} /></mesh>
        <mesh position={[0, 0.5, 0]} castShadow><boxGeometry args={[1.2, 0.72, 0.6]} /><meshStandardMaterial color={TINT[p.pad]} roughness={0.8} /></mesh>
      </group>) })}</group>
}

/** the visiting station's host: a one-room Works of its own (subscribable), saved into the pads save on every write */
function useVisitHost(pad: PadId, onMade: () => void): StationHost | null {
  const made = useRef(onMade); made.current = onMade
  return useMemo(() => {
    const kind = VISIT_KIND[pad]; if (!kind) return null
    let w: Works = visitWorks(visitRoom(kind, loadPads().st?.[pad]))
    const subs = new Set<() => void>()
    const subscribe = (f: () => void) => { subs.add(f); return () => { subs.delete(f) } }
    const set = (n: Works) => { w = n; const s = loadPads(); savePads({ ...s, st: { ...(s.st ?? {}), [pad]: visitStation(w, kind) } }); subs.forEach(f => f()) }
    return {
      get: () => w, set, visiting: true, made: () => made.current(),
      use: function useVisitWorks() { return useSyncExternalStore(subscribe, () => w, () => w) },
      tick: () => { const t = visitTick(w, kind, Date.now()); if (t.works !== w) set(t.works); if (t.made.length) made.current() },
    }
  }, [pad])
}
const gaveLine = (who: string, gave: readonly Stack[]) => `${who} hands you ${gave.map(g => `${g.n} ${itemDef(g.id).name}`).join(' and ')}.`   // plain label, @lark

/** E at a pad. A pad with a station: the real bench (visiting) + the teacher's line under it; the first real craft = the done
 *  line (the Rinn pad's = Yarrow's worn rinstick too). The Herb pad (no visiting farm yet): the s1 lesson panel. */
export function GladePadPanel({ pad, onClose }: { pad: PadId; onClose: () => void }) {
  return VISIT_KIND[pad] ? <GladePadBench pad={pad} onClose={onClose} /> : <GladePadLesson pad={pad} onClose={onClose} />
}
function GladePadBench({ pad, onClose }: { pad: PadId; onClose: () => void }) {
  const p = padOf(pad), kind = VISIT_KIND[pad]!
  const [s, setS] = useState(loadPads)
  const [extra, setExtra] = useState<string[]>([])
  const [gift, setGift] = useState('')
  const host = useVisitHost(pad, () => {
    const cur = loadPads(), r = usePad(cur, pad); if (!r.fresh) return
    savePads(r.s); setS(r.s)
    if (pad === 'rinn' && yarrowGiveStick()) setExtra(STICK_SCRIPT.slice(1).map(id => id))
  })!
  useEffect(() => {   // the teacher's starter hand, once
    const cur = loadPads(), st = cur.st?.[pad]?.store ?? []
    const h = handStarter(getInv(), pad, cur.handed ?? [], id => st.reduce((a, x) => a + (x.id === id ? x.n : 0), 0))
    if (!h.gave.length) return
    setInv(h.inv); const nx = { ...cur, handed: [...(cur.handed ?? []), pad] }; savePads(nx); setS(nx)
    setGift(gaveLine(padSays(cur, pad).who ?? '', h.gave))
  }, [pad])
  // the keeper works the visiting focus while the panel is open: run it each half second (the plot's stationTick never sees it;
  // the bench's own tick only fires when a run's bar fills, so without this a focus would never START a run)
  useEffect(() => { const t = setInterval(() => host.tick(), 500); return () => clearInterval(t) }, [host])
  const say = padSays(s, pad)
  return (
    <StationHostCtx.Provider value={host}>
      <BenchPanel room={visitRoom(kind)} onClose={onClose} />
      <div data-gpad={pad} data-gpad-used={padUsed(s, pad) ? '1' : '0'} data-gpad-visit={kind}
        style={{ position: 'fixed', left: '50%', bottom: 14, transform: 'translateX(-50%)', zIndex: 70, maxWidth: 620, width: 'calc(100vw - 40px)', pointerEvents: 'none',
          background: 'rgba(255,248,232,.96)', borderRadius: 12, boxShadow: '0 4px 18px rgba(0,0,0,.28)', padding: '10px 16px', color: H.ink, fontSize: 14 }}>
        <p data-gpad-line style={{ margin: 0, lineHeight: 1.45 }}><b>{say.who}:</b> {say.text}</p>
        {gift && <p data-gpad-gift style={{ margin: '6px 0 0', fontSize: 12.5, color: H.inkSoft, fontStyle: 'italic' }}>{gift}</p>}
        {extra.map(id => { const l = PAD_LINES[id]; return <p key={id} data-gpad-extra={id} style={{ margin: '6px 0 0', lineHeight: 1.45, ...(l.who ? {} : { fontStyle: 'italic', color: H.inkSoft }) }}>{l.who ? <><b>{l.who}:</b> {l.text}</> : l.text}</p> })}
      </div>
    </StationHostCtx.Provider>
  )
}

/** the s1 lesson panel (the Herb pad until a visiting farm lands): the teacher's signed line, the station's blurb, and Use */
function GladePadLesson({ pad, onClose }: { pad: PadId; onClose: () => void }) {
  const p = padOf(pad), def = ROOMS[p.room]
  const [s, setS] = useState(loadPads)
  const [extra, setExtra] = useState<string[]>([])
  const say = padSays(s, pad)
  const use = () => {
    const r = usePad(s, pad); if (r.fresh) { savePads(r.s); setS(r.s) }
    if (pad === 'rinn' && yarrowGiveStick()) setExtra(STICK_SCRIPT.slice(1).map(id => id))
  }
  return (
    <HearthFrame title={def.name} maxWidth={440} onClose={onClose} fixed dataPanel="gpad">
      <div data-gpad={pad} data-gpad-used={padUsed(s, pad) ? '1' : '0'}>
        <p style={{ margin: '2px 0 6px', fontSize: 12, color: H.inkSoft }}>{p.teachers.map(t => WHO[t]).join(' and ')}</p>
        <p data-gpad-line style={{ margin: '0 0 10px', lineHeight: 1.45 }}><b>{say.who}:</b> {say.text}</p>
        {extra.map(id => { const l = PAD_LINES[id]; return <p key={id} data-gpad-extra={id} style={{ margin: '0 0 8px', lineHeight: 1.45, ...(l.who ? {} : { fontStyle: 'italic', color: H.inkSoft }) }}>{l.who ? <><b>{l.who}:</b> {l.text}</> : l.text}</p> })}
        <p style={{ margin: '0 0 14px', fontSize: 12.5, color: H.inkSoft }}>{def.blurb}</p>
        <div style={{ display: 'flex', gap: 10, justifyContent: 'flex-end' }}>
          <HearthButton onClick={onClose}>Close</HearthButton>
          <span data-act="gpad-use"><HearthButton primary onClick={use}>Use the pad</HearthButton></span>
        </div>
      </div>
    </HearthFrame>
  )
}
export const gpadPrompt = (pad: PadId) => `E · ${ROOMS[padOf(pad).room].name}`
export { padLine }
