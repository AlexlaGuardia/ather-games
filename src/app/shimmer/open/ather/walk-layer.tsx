'use client'
// M351 s1: the guided walkthrough's lock for React (rules = walkthrough.ts, pure + tested). While a block runs, ONE capture
// listener on window sees every key and pointer input before the page, the pack and the canvas do: the step's one allowed input
// goes on (or is consumed when it only advances a line), everything else is swallowed. Esc ends the block. It draws the key card,
// Morel's line and the one glow; the page opens / closes the pack as it always does (I, J, the tab click land there).
import { useEffect, useRef, useState } from 'react'
import { H, hearthDisplay, hearthBody } from '../../ui/hearth'
import { decide, stepAfter, markWalkDone, walkDone, WALK_BLOCKS, type WalkBlockId, type WalkTarget, type WalkInput } from './walkthrough'
import { loadTut, saveTut } from './glade-tutorial'

const SEL: Record<WalkTarget, string> = {
  advance: '[data-walk-advance]',
  'journal-tab': '[data-pack-tab="journal"]',
  'quest-line': '[data-entry="first-steps"]',
}
const POINTER = ['pointerdown', 'pointerup', 'mousedown', 'mouseup', 'click', 'dblclick', 'contextmenu', 'wheel'] as const

/** `block` = the block the director owes now (null = none). `ready` = nothing else has the screen (no talk, panel, cutscene): the
 *  block starts only then. `onEnd` runs when it is over (done or Esc): the page closes the pack. */
export function WalkLayer({ block, ready, onEnd }: { block: WalkBlockId | null; ready: boolean; onEnd: (how: 'done' | 'esc') => void }) {
  const [step, setStep] = useState<number | null>(null)
  const stepRef = useRef<number | null>(null); stepRef.current = step
  const endRef = useRef(onEnd); endRef.current = onEnd
  const B = block ? WALK_BLOCKS[block] : null
  // start once the screen is free (Greg's send has closed)
  useEffect(() => { if (B && ready && stepRef.current === null && !walkDone(loadTut(), B.id)) { setStep(0); try { document.exitPointerLock?.() } catch { /* none */ } } }, [B, ready])
  useEffect(() => { if (!B) setStep(null) }, [B])
  // the lock
  useEffect(() => {
    if (!B || step === null) return
    const finish = (how: 'done' | 'esc') => { saveTut(markWalkDone(loadTut(), B.id)); setStep(null); endRef.current(how) }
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
      return s?.clicks.find(c => !!el.closest(SEL[c])) ?? null
    }
    const key = (e: KeyboardEvent) => apply({ kind: 'key', code: e.code }, e)
    const ptr = (e: Event) => {
      const hit = hitOf(e.target)
      if (e.type === 'click') { apply({ kind: 'click', hit }, e); return }
      if (!hit) { e.preventDefault(); e.stopImmediatePropagation() }   // a press on anything else never starts (no pointer lock, no swing)
    }
    window.addEventListener('keydown', key, true)
    POINTER.forEach(t => window.addEventListener(t, ptr, { capture: true, passive: false }))
    return () => { window.removeEventListener('keydown', key, true); POINTER.forEach(t => window.removeEventListener(t, ptr, true)) }
  }, [B, step])
  // the one glow
  const s = B && step !== null ? B.steps[step] : null
  useEffect(() => {
    if (!s?.glow) return
    const sel = SEL[s.glow]
    const lit = () => document.querySelectorAll(sel).forEach(el => el.setAttribute('data-walk-glow', ''))
    lit(); const id = setInterval(lit, 200)
    return () => { clearInterval(id); document.querySelectorAll('[data-walk-glow]').forEach(el => el.removeAttribute('data-walk-glow')) }
  }, [s?.glow])
  useEffect(() => {
    (window as unknown as { __walk?: unknown }).__walk = () => ({ block: B?.id ?? null, step: s?.id ?? null })
  })
  if (!B || !s) return null
  return (
    <div data-walk={B.id} data-walk-step={s.id} style={{ position: 'fixed', inset: 0, zIndex: 75, pointerEvents: 'none' }}>
      <style>{`@keyframes walkGlow{0%,100%{box-shadow:0 0 0 3px ${H.emberHi},0 0 14px 4px rgba(255,164,74,.75)}50%{box-shadow:0 0 0 3px ${H.emberHi},0 0 26px 10px rgba(255,164,74,.95)}}
        [data-walk-glow]{animation:walkGlow 1.2s ease-in-out infinite;border-radius:999px;position:relative;z-index:1}
        [data-entry][data-walk-glow]{border-radius:8px}`}</style>
      {s.card && (
        <div data-walk-card style={{ position: 'absolute', left: '50%', top: '42%', transform: 'translate(-50%,-50%)', background: H.paperHi, color: H.ink, borderRadius: 14,
          padding: '14px 22px', boxShadow: `0 0 0 2px ${H.ember}, 0 10px 30px rgba(0,0,0,.35)`, display: 'flex', alignItems: 'center', gap: 12, ...hearthDisplay, fontSize: 22, fontWeight: 700 }}>
          <span>{s.card}</span>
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
