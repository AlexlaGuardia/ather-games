'use client'
// M544 s6a: the life game's portrait touch HUD (plan §5) over the screen, behind ?lives=1 on a touch screen.
// Floating stick on the left 60% (thumb down = centre), 72 px boost bottom-right, Loop chip top-right.
// The Return chip (bottom-left, from 60 s) stays page.tsx's own row, rendered AFTER this so it sits on top.
import { useEffect, useRef, useState } from 'react'
import { inStickZone, stickRead, STICK_R, BOOST_PX, STICK_FRAC, steerHintDue, markSteerHint, STEER_HINT_TEXT, STEER_HINT_S } from './lib/touch-hud'
import { line } from './lib/lines'

type Props = {
  loopOn: boolean
  onSteer: (heading: number) => void
  onBoost: (on: boolean) => void
  onLoop: () => void
}

export default function TouchHud({ loopOn, onSteer, onBoost, onLoop }: Props) {
  const zoneRef = useRef<HTMLDivElement>(null)
  const stickRef = useRef<{ id: number; ox: number; oy: number } | null>(null)
  const [knob, setKnob] = useState<{ ox: number; oy: number; kx: number; ky: number } | null>(null)
  // s6b: the first-run 'drag to steer' hint (signed lark 12-12b): until the first real steer or STEER_HINT_S, once per device
  const [hint, setHint] = useState(false)
  const hintRef = useRef(false); hintRef.current = hint
  useEffect(() => {
    const ls = (() => { try { return window.localStorage } catch { return null } })()
    if (!steerHintDue(ls)) return
    setHint(true)
    const t = window.setTimeout(() => { markSteerHint(ls); setHint(false) }, STEER_HINT_S * 1000)
    return () => window.clearTimeout(t)
  }, [])
  const hinted = () => { if (!hintRef.current) return; try { markSteerHint(window.localStorage) } catch { /* unavailable */ } setHint(false) }

  const local = (e: React.PointerEvent) => {
    const r = (zoneRef.current?.parentElement ?? e.currentTarget).getBoundingClientRect()
    return { x: e.clientX - r.left, y: e.clientY - r.top, w: r.width }
  }
  const down = (e: React.PointerEvent<HTMLDivElement>) => {
    const { x, y, w } = local(e)
    if (stickRef.current || !inStickZone(x, w)) return
    e.preventDefault()
    e.currentTarget.setPointerCapture(e.pointerId)
    stickRef.current = { id: e.pointerId, ox: x, oy: y }
    setKnob({ ox: x, oy: y, kx: 0, ky: 0 })
  }
  const move = (e: React.PointerEvent<HTMLDivElement>) => {
    const s = stickRef.current
    if (!s || s.id !== e.pointerId) return
    const { x, y } = local(e)
    const r = stickRead(s.ox, s.oy, x, y)
    setKnob({ ox: s.ox, oy: s.oy, kx: r.kx, ky: r.ky })
    if (r.heading !== null) { onSteer(r.heading); hinted() }
  }
  const up = (e: React.PointerEvent<HTMLDivElement>) => {
    if (stickRef.current?.id !== e.pointerId) return
    stickRef.current = null
    setKnob(null) // the serpent keeps its last heading (glides), as the deck stick does
  }

  return (
    <div data-vx-touch className="absolute inset-0 rounded-md">
      <div ref={zoneRef} data-vx-stick-zone aria-label="steer" className="absolute left-0 top-0 h-full touch-none" style={{ width: `${STICK_FRAC * 100}%` }}
        onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={up}>
        {knob && (
          <>
            <span data-vx-stick-base aria-hidden="true" className="pointer-events-none absolute rounded-full border border-[#37e6ff]/35 bg-[#04040a]/25"
              style={{ left: knob.ox - STICK_R, top: knob.oy - STICK_R, width: STICK_R * 2, height: STICK_R * 2 }} />
            <span data-vx-stick-knob aria-hidden="true" className="pointer-events-none absolute rounded-full bg-[#37e6ff]/55"
              style={{ left: knob.ox + knob.kx - 16, top: knob.oy + knob.ky - 16, width: 32, height: 32, boxShadow: '0 0 12px #37e6ff80' }} />
          </>
        )}
        {hint && !knob && (
          <span data-vx-steer-hint className="pointer-events-none absolute left-1/2 top-[58%] -translate-x-1/2 -translate-y-1/2 whitespace-nowrap font-mono text-[12px] text-[#e8feff]/85 bg-[#04040a]/60 border border-[#37e6ff]/30 px-3 py-1 rounded-sm"
            style={{ textShadow: '0 0 6px #37e6ff' }}>{STEER_HINT_TEXT}</span>
        )}
      </div>
      <button data-vx-loop={loopOn ? 'on' : 'off'} aria-pressed={loopOn} onClick={onLoop}
        className={`absolute right-2 top-2 gx-label !normal-case text-[12px] px-4 py-2 rounded-[2px] border font-mono ${loopOn ? 'text-[#04040a] bg-[#37e6ff] border-[#37e6ff]' : 'text-[#37e6ff] bg-[#04040a]/70 border-[#37e6ff]/45'}`}>
        {line('voranyx.life.loop')}
      </button>
      <button data-vx-tboost aria-label="boost"
        className="absolute right-3 bottom-3 rounded-full touch-none select-none flex items-center justify-center font-mono text-[11px] text-[#e8feff] border-2 border-[#37e6ff]/70 bg-[#37e6ff]/20 active:bg-[#37e6ff]/50"
        style={{ width: BOOST_PX, height: BOOST_PX, boxShadow: '0 0 14px #37e6ff60' }}
        onPointerDown={(e) => { e.preventDefault(); e.currentTarget.setPointerCapture(e.pointerId); onBoost(true) }}
        onPointerUp={() => onBoost(false)} onPointerCancel={() => onBoost(false)} onContextMenu={(e) => e.preventDefault()}>
        boost
      </button>
    </div>
  )
}
