'use client'
// M351 s1: the guided walkthrough's lock for React (rules = walkthrough.ts, pure + tested). While a block runs, ONE capture
// listener on window sees every key and pointer input before the page, the pack and the canvas do: the step's one allowed input
// goes on (or is consumed when it only advances a line), everything else is swallowed, Esc included (Alex 12-01: keep the lock). It draws the key card,
// Morel's line and the one glow; the page opens / closes the pack as it always does (I, J, the tab click land there).
import { useEffect, useRef, useState, useSyncExternalStore } from 'react'
import { H, hearthDisplay, hearthBody } from '../../ui/hearth'
import { cardText, decide, stepAfter, walkGate, walkSettled, markWalkDone, walkDone, WALK_BLOCKS, type WalkBlockId, type WalkTarget, type WalkInput } from './walkthrough'
import { loadTut, saveTut } from './glade-tutorial'
import { getKeymap, keyFor, keyName } from '../shared/keymap'
import { MOREL_BUBBLE_AT } from '../shared/morel-bubble'
import { CapText } from '../shared/key-caps'
import { SKIN_FULL_EVENT } from '../shared/use-skin-charge'

const SEL: Record<WalkTarget, (o: { skill?: string | null }) => string> = {
  advance: () => '[data-walk-advance]',
  'journal-tab': () => '[data-pack-tab="journal"]',
  'quest-line': () => '[data-entry="first-steps"]',
  'tool-dial': () => '[data-dial-btn="forestry"]',   // the pruner's dial (Bonn's gift; M194's hint lights the same one)
  'skill-row': o => (o.skill ? `[data-skill="${o.skill}"]` : '[data-skill]'),
  'hollow-legend': () => '[data-legend-state="hollow"]',
}
// M351 s2: the step up now, for the page (no 'Click to play' under a lock) and game-hud (W6 takes M194's prompt line)
let nowStep: string | null = null
const subs = new Set<() => void>()
const setNow = (s: string | null) => { if (s !== nowStep) { nowStep = s; subs.forEach(f => f()) } }
export const useWalkStep = () => useSyncExternalStore(f => { subs.add(f); return () => { subs.delete(f) } }, () => nowStep, () => null)
const POINTER = ['pointerdown', 'pointerup', 'mousedown', 'mouseup', 'click', 'dblclick', 'contextmenu', 'wheel'] as const

/** `block` = the block the director owes now (null = none). `ready` = nothing else has the screen (no talk, panel, cutscene): the
 *  block starts only then. `calm` = no fight on (walkthrough.ts walkCalm, M351 s3): a block never starts in a fight, and one that is
 *  running when a fight starts lets go at once (NOT saved done: it starts again from its first step once the fight is over).
 *  `onEnd` runs when it is over (done or Esc) or let go for a fight ('fight'): the page closes the pack. */
export function WalkLayer({ block, ready, calm = true, onEnd, skill = null }: { block: WalkBlockId | null; ready: boolean; calm?: boolean; onEnd: (how: 'done' | 'esc' | 'fight', id: WalkBlockId) => void; skill?: string | null }) {
  const [step, setStep] = useState<number | null>(null)
  const stepRef = useRef<number | null>(null); stepRef.current = step
  const endRef = useRef(onEnd); endRef.current = onEnd
  const skillRef = useRef(skill); skillRef.current = skill
  const B = block ? WALK_BLOCKS[block] : null
  // M554 s7: and has stayed free for the block's settleS (W6: Bonn's send reads first). `settled` flips after that wait (a timer)
  const [freeAt, setFreeAt] = useState<number | null>(null), [, bump] = useState(0)
  useEffect(() => { setFreeAt(ready ? performance.now() : null) }, [ready])
  useEffect(() => { const ms = (B?.settleS ?? 0) * 1000; if (!B || freeAt === null || !ms) return; const id = setTimeout(() => bump(n => n + 1), ms + 50); return () => clearTimeout(id) }, [B, freeAt])
  const settled = !!B && walkSettled(B, freeAt === null ? null : (performance.now() - freeAt) / 1000)
  // start once the screen is free (Greg's send has closed)
  useEffect(() => { if (B && walkGate({ owed: true, running: stepRef.current !== null, ready: ready && settled, calm, pauses: !!B.pausesFight }) === 'start' && !walkDone(loadTut(), B.id)) { setStep(0); try { document.exitPointerLock?.() } catch { /* none */ } } }, [B, ready, calm, settled])
  // M351 s3: a fight starts under a running block = the lock lets go now (the keeper must be able to move and fight)
  useEffect(() => { if (B && walkGate({ owed: true, running: stepRef.current !== null, ready, calm, pauses: !!B.pausesFight }) === 'drop') { stepRef.current = null; setStep(null); endRef.current('fight', B.id) } }, [B, calm, ready])
  useEffect(() => { if (!B) setStep(null) }, [B])
  // the lock
  useEffect(() => {
    if (!B || step === null) return
    const finish = (how: 'done' | 'esc') => { saveTut(markWalkDone(loadTut(), B.id)); setStep(null); endRef.current(how, B.id) }
    const apply = (input: WalkInput, e: Event) => {
      const i = stepRef.current; if (i === null) return
      const v = decide(B, i, input)
      if (!v.pass) { e.preventDefault(); e.stopImmediatePropagation() }
      if (v.to === 'block') return
      const nx = stepAfter(B, i, v)
      stepRef.current = nx
      if (nx === null) setTimeout(() => finish(v.to === 'end' ? 'esc' : 'done'), 0)   // after the input lands (the quest click)
      else setStep(nx)
    }
    const hitOf = (t: EventTarget | null): WalkTarget | null => {
      const el = t instanceof Element ? t : null; if (!el) return null
      const s = B.steps[stepRef.current ?? 0]
      return s?.clicks.find(c => !!el.closest(SEL[c]({ skill: skillRef.current }))) ?? null
    }
    const key = (e: KeyboardEvent) => apply({ kind: 'key', code: e.code }, e)
    const ptr = (e: Event) => {
      const hit = hitOf(e.target)
      if (e.type === 'click') { apply({ kind: 'click', hit }, e); return }
      if (!hit) { e.preventDefault(); e.stopImmediatePropagation() }   // a press on anything else never starts (no pointer lock, no swing)
    }
    // M351 (Alex 12-02): a step may complete on a game event, not a key (F1 = the skin reaches FULL, use-skin-charge.ts)
    const full = (e: Event) => apply({ kind: 'event', name: 'skin-full' }, e)
    window.addEventListener('keydown', key, true)
    window.addEventListener(SKIN_FULL_EVENT, full)
    POINTER.forEach(t => window.addEventListener(t, ptr, { capture: true, passive: false }))
    return () => { window.removeEventListener('keydown', key, true); window.removeEventListener(SKIN_FULL_EVENT, full); POINTER.forEach(t => window.removeEventListener(t, ptr, true)) }
  }, [B, step])
  // the one glow
  const s = B && step !== null ? B.steps[step] : null
  useEffect(() => {
    if (!s?.glow) return
    const sel = SEL[s.glow]({ skill: skillRef.current })
    const lit = () => document.querySelectorAll(sel).forEach(el => el.setAttribute('data-walk-glow', ''))
    lit(); const id = setInterval(lit, 200)
    return () => { clearInterval(id); document.querySelectorAll('[data-walk-glow]').forEach(el => el.removeAttribute('data-walk-glow')) }
  }, [s?.glow, skill])
  useEffect(() => {
    (window as unknown as { __walk?: unknown }).__walk = () => ({ block: B?.id ?? null, step: s?.id ?? null, owed: block, calm,
      // the step's own way on (checks complete a block with it, never Esc: Alex 12-01 kept the lock)
      need: s ? { key: s.keys[0] ?? null, click: s.clicks[0] ? SEL[s.clicks[0]]({ skill: skillRef.current }) : null, hold: s.passKeys?.[0] ?? null, event: s.events?.[0] ?? null } : null })
    setNow(s?.id ?? null)
  })
  useEffect(() => () => setNow(null), [])
  if (!B || !s) return null
  return (
    <div data-walk={B.id} data-walk-step={s.id} style={{ position: 'fixed', inset: 0, zIndex: 75, pointerEvents: 'none' }}>
      <style>{`@keyframes walkGlow{0%,100%{box-shadow:0 0 0 3px ${H.emberHi},0 0 18px 6px rgba(255,164,74,.85)}50%{box-shadow:0 0 0 4px ${H.emberHi},0 0 34px 14px rgba(255,180,90,1)}}
        [data-walk-glow]{animation:walkGlow 1.1s ease-in-out infinite;border-radius:999px;position:relative;z-index:1}
        [data-pack-tab][data-walk-glow]{opacity:1 !important;transform:scale(1.45);transition:none !important;background:${H.paperHi} !important}
        [data-entry][data-walk-glow],[data-skill][data-walk-glow],[data-legend-state][data-walk-glow]{border-radius:8px}`}</style>
      {s.card && (
        <div data-walk-card style={{ position: 'absolute', right: MOREL_BUBBLE_AT.right, bottom: `calc(${MOREL_BUBBLE_AT.bottom} + 64px)`,   /* just above Morel's ammo counter (Alex 12-01) */ background: H.paperHi, color: H.ink, borderRadius: 14,
          padding: '14px 22px', boxShadow: `0 0 0 2px ${H.ember}, 0 10px 30px rgba(0,0,0,.35)`, display: 'flex', alignItems: 'center', gap: 12, ...hearthDisplay, fontSize: 22, fontWeight: 700 }}>
          <span><CapText text={cardText(s.card, keyName(keyFor(getKeymap(), s.cardKey ?? '')))} /></span>{/* M552 N6: quoted key = a cap; M553: no text between the span and this comment (it rendered 3 spaces) */}
        </div>
      )}
      {s.line && (
        <div data-walk-advance={s.clicks.includes('advance') ? '' : undefined} style={{ position: 'absolute', left: '50%', bottom: 18, transform: 'translateX(-50%)', width: 'min(560px, calc(100vw - 32px))',
          background: H.paperHi, color: H.ink, borderRadius: 12, padding: '12px 16px', boxShadow: `0 0 0 1.5px ${H.rule}, 0 8px 24px rgba(0,0,0,.3)`, pointerEvents: 'auto', cursor: 'pointer' }}>
          <div data-walk-speaker style={{ ...hearthDisplay, fontSize: 13, fontWeight: 700, color: H.ember }}>{s.speaker}</div>
          <div data-walk-line style={{ ...hearthBody, fontSize: 15.5, marginTop: 2 }}>{s.line}</div>
          {s.clicks.includes('advance') && <div style={{ textAlign: 'right', fontSize: 12, color: H.inkSoft }}>E ›</div>}
        </div>
      )}
    </div>
  )
}
