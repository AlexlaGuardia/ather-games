'use client'

// GRAVITAR — slingshot a spark of Ather through the Orrery's gravity. Rotate + thrust, but the
// wells pull you the whole time; round them to reach the dim cores (each relights you: score +
// fuel). Crash into a world and the run ends; the void-wall just turns you back. Vector-glow,
// the whole arena in view so you can read the field. Core sim in lib/gravitar.ts.

import { useCallback, useEffect, useRef, useState } from 'react'
import { useNoScroll } from '@/lib/arcade/useNoScroll'
import { screenMaxW, cabinetMaxW, deckMaxW, canvasDpr } from '@/lib/arcade/fit'
import ArcadeCabinet from '../_components/ArcadeCabinet'
import ArcadeControls from '../_components/ArcadeControls'
import DeskPhone from '../_components/DeskPhone'
import DailyLeaderboard from '../_components/DailyLeaderboard'
import { dailySeed, loadDailyBest, saveDailyBest, dailyShare, copyShare } from '@/lib/arcade/daily'
import { DailyNo } from '@/lib/arcade/DailyNo'
import { settleRunBest } from '@/lib/arcade/endless-best' // M495: only an endless run raises the endless best
import { fetchDailyBoard, type LbEntry } from '@/lib/arcade/leaderboard'
import {
  makeWorld, tick, loadBest, saveBest, predict, shieldCost, mapPrint,
  ARENA_R, CORE_R, START_GRACE,
  type World,
} from './lib/gravitar'
import { sfx } from './lib/sfx'
import { GRAVITAR_SHIELD_LIT, gravitarShieldDown } from '@/lib/arcade/lines-1207a' // lark 12-07a §2a (signed)
import { isNewBest } from '@/lib/arcade/sfx-takes'
import { fellTo } from '@/lib/arcade/sfx-cues'
import { fmtScore } from '@/lib/arcade/format'

const LOW_FUEL = 22 // the fuel bar turns pink here; M494 s3 fuel-low cue fires on crossing it

// the nearest world's centre, for the checks' dive driver (seeded layouts no longer keep a world at the origin)
function nearWell(w: World): string {
  let bx = 0, by = 0, bd = Infinity
  for (const b of w.bodies) { const d = Math.hypot(b.x - w.ship.x, b.y - w.ship.y) - b.r; if (d < bd) { bd = d; bx = b.x; by = b.y } }
  return `${Math.round(bx)},${Math.round(by)}`
}

const ATHER = '#37e6ff'
const HOT = '#e8feff'
const CORE_COL = '#ffd24a'
const WELL = '#8a6bff'
const VOID_EDGE = '#c86bff'
// M479: the square screen's native size for the shared cabinet fit (the old column was a fixed 440 px square). The sim
// draws in CSS px from the canvas's own size, so this only sizes the frame and the crisp backing store.
const VW = 440, VH = 440

export default function GravitarPage() {
  useNoScroll()
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const worldRef = useRef<World | null>(null)
  const inputRef = useRef({ left: false, right: false, thrust: false })
  const startedRef = useRef(false)
  const trailRef = useRef<number[]>([])
  const lastT = useRef(0)
  const pausedRef = useRef(false)
  const pathRef = useRef(true) // M465: the ~2 s coast-path predictor (T toggles it; in-memory only)
  const flashRef = useRef(0) // ts of the last shield bounce (render flash)
  const overAtRef = useRef(0) // performance.now() when the run ended (Enter/thrust restart guard)

  const [started, setStarted] = useState(false)
  const [over, setOver] = useState(false)
  // M494 s4: the quiet attract loop on the title (before the first run) only (yay row or ?take=, else nothing); `start` stops it
  useEffect(() => (!started && !over ? sfx.armLoop('attract') : undefined), [started, over])
  const [score, setScore] = useState(0)
  const [fuel, setFuel] = useState(100)
  const [best, setBest] = useState(0)
  const [muted, setMuted] = useState(false)
  const [paused, setPaused] = useState(false) // M465: Esc / P, or the window losing focus mid-run
  pausedRef.current = paused
  const [shield, setShield] = useState(true)
  const [recharge, setRecharge] = useState('')
  // M465 s4 Daily: daily = the same system for everyone today (dailySeed); endless = a fresh system each run
  const [mode, setMode] = useState<'endless' | 'daily'>('endless')
  const modeRef = useRef(mode); modeRef.current = mode
  const [dailyBest, setDailyBest] = useState(0)
  const [shared, setShared] = useState(false)
  const [leader, setLeader] = useState<{ number: number; top: LbEntry } | null>(null) // today's daily #1, for the title card
  const mapRef = useRef('') // the field's fingerprint at boot (scripts/m465-gravitar-check.mts reads it)

  const boot = useCallback(() => {
    const b = loadBest()
    const seed = modeRef.current === 'daily' ? dailySeed() : (Date.now() & 0xffffff) || 1
    worldRef.current = makeWorld(seed, b)
    mapRef.current = mapPrint(worldRef.current)
    setDailyBest(loadDailyBest('gravitar')); setShared(false)
    trailRef.current = []
    startedRef.current = false
    inputRef.current = { left: false, right: false, thrust: false }
    setStarted(false); setOver(false); setScore(0); setFuel(100); setBest(b); setPaused(false); setShield(true); setRecharge('')
  }, [])

  useEffect(() => { boot() }, [boot])

  // rAF: integrate the sim with held input, then render
  useEffect(() => {
    let raf = 0
    const loop = (ts: number) => {
      const w = worldRef.current
      const dt = lastT.current ? Math.min(0.033, (ts - lastT.current) / 1000) : 0.016
      lastT.current = ts
      if (w) {
        if (startedRef.current && !w.over && !pausedRef.current) {
          const inp = inputRef.current
          const hadShield = w.shield, fuel0 = w.ship.fuel
          const ev = tick(w, dt, { rotate: (inp.right ? 1 : 0) - (inp.left ? 1 : 0), thrust: inp.thrust })
          if (w.ship.thrusting) sfx.play('thrust')
          if (ev.collected) { sfx.play('collect'); setScore(w.score) }
          if (!ev.crashed && fellTo(fuel0, w.ship.fuel, LOW_FUEL)) sfx.play('fuel-low') // M494 s3: silent until its row is yay
          if (ev.stepped) sfx.play('well') // M465 s3 challenge step: a new world drifts in (or the cores move out)
          if ((ev.lost || ev.shielded) && !w.over) sfx.play('bounce')
          if (ev.shielded && hadShield !== w.shield) flashRef.current = ts
          if (hadShield !== w.shield || ev.collected) { setShield(w.shield); setRecharge(w.shield ? '' : `${w.recharge}/${shieldCost(w)}`) }
          if (ev.crashed) {
            // M494 s3: the end screen's over + (a beaten best) best cues; both silent until their rows are yay
            const prevBest = modeRef.current === 'daily' ? loadDailyBest('gravitar') : w.best
            window.setTimeout(() => sfx.play('over'), 220)
            if (isNewBest(w.score, prevBest)) window.setTimeout(() => sfx.play('best'), 620)
          }
          if (ev.crashed) { sfx.play('crash'); overAtRef.current = performance.now(); setOver(true); const rb = settleRunBest(modeRef.current, 'gravitar', w.score, { load: loadBest, save: (s) => { if (s >= loadBest()) saveBest(s) } }); setBest(rb.best); if (rb.daily !== null) setDailyBest(rb.daily) }
          setFuel(w.ship.fuel)
          // trail
          trailRef.current.push(w.ship.x, w.ship.y)
          if (trailRef.current.length > 80) trailRef.current.splice(0, trailRef.current.length - 80)
        }
        const pathN = render(canvasRef.current, w, trailRef.current, ts, pathRef.current, flashRef.current)
        const cv = canvasRef.current // readable state for the checks (scripts/m465-gravitar-check.mts)
        if (cv) { cv.dataset.layout = String(w.layout); cv.dataset.step = String(w.step); cv.dataset.wells = String(w.bodies.length); cv.dataset.near = nearWell(w); cv.dataset.t = w.t.toFixed(2); cv.dataset.path = String(pathN); cv.dataset.ship = `${Math.round(w.ship.x)},${Math.round(w.ship.y)},${w.ship.angle.toFixed(2)}`; cv.dataset.mode = modeRef.current; cv.dataset.map = mapRef.current }
      }
      raf = requestAnimationFrame(loop)
    }
    raf = requestAnimationFrame(loop)
    return () => cancelAnimationFrame(raf)
  }, [])

  const begin = useCallback(() => {
    sfx.ensure()
    if (!startedRef.current) { startedRef.current = true; setStarted(true); sfx.play('start') } // M494 s3: silent until yay
  }, [])
  // fly again: a fresh system and straight into flight (the start grace covers the first seconds)
  const restart = useCallback(() => { sfx.ensure(); boot(); startedRef.current = true; setStarted(true); sfx.play('start') }, [boot])
  const pickMode = useCallback((m: 'endless' | 'daily') => {
    if (m === modeRef.current) return
    sfx.ensure(); sfx.play('select') // M494 s3: the title's mode chip; silent until its row is yay
    modeRef.current = m; setMode(m); boot()
  }, [boot])
  const doShare = async () => {
    if (await copyShare(dailyShare('Gravitar', score))) { setShared(true); setTimeout(() => setShared(false), 1600) }
  }
  // the daily title card names today's leader (read-only board fetch; refreshes on each return to the title)
  useEffect(() => {
    if (started || over || mode !== 'daily') return
    let on = true
    fetchDailyBoard('gravitar').then((b) => { if (on) setLeader(b && b.top?.length ? { number: b.number, top: b.top[0] } : null) }).catch(() => {})
    return () => { on = false }
  }, [started, over, mode])
  const toggleMute = useCallback(() => { sfx.ensure(); const m = !sfx.isMuted(); sfx.setMuted(m); setMuted(m) }, [])

  // M465 pause: Esc / P toggles a live run; the window losing focus (blur / hidden tab) pauses it
  const live = started && !over
  useEffect(() => {
    if (!live) return
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== 'Escape' && e.key !== 'p' && e.key !== 'P') return
      if (e.repeat) return
      e.preventDefault()
      setPaused((v) => !v)
    }
    const hold = () => setPaused(true)
    const onVis = () => { if (document.visibilityState === 'hidden') hold() }
    window.addEventListener('keydown', onKey)
    window.addEventListener('blur', hold)
    document.addEventListener('visibilitychange', onVis)
    return () => {
      window.removeEventListener('keydown', onKey)
      window.removeEventListener('blur', hold)
      document.removeEventListener('visibilitychange', onVis)
    }
  }, [live])
  // pausing lets go of every held key, so the spark does not resume mid-burn
  useEffect(() => { if (paused) inputRef.current = { left: false, right: false, thrust: false } }, [paused])
  // M = mute, R = restart, T = path on/off (any time); on the over card Enter / Space / thrust = fly again (350 ms guard)
  useEffect(() => {
    const h = (e: KeyboardEvent) => {
      if (e.repeat || e.ctrlKey || e.metaKey || e.altKey) return
      const tag = (e.target as HTMLElement | null)?.tagName
      if (tag === 'INPUT' || tag === 'TEXTAREA') return
      const k = e.key
      if (k === 'm' || k === 'M') { toggleMute(); return }
      if (k === 'r' || k === 'R') { restart(); return }
      if (k === 't' || k === 'T') { pathRef.current = !pathRef.current; return }
      if (over && (k === 'Enter' || k === ' ' || k === 'ArrowUp' || k === 'w' || k === 'W')) {
        if (tag === 'BUTTON' && k !== 'ArrowUp' && k !== 'w' && k !== 'W') return // the focused button handles its own Enter / Space
        if (performance.now() - overAtRef.current < 350) return
        e.preventDefault()
        restart()
      }
    }
    window.addEventListener('keydown', h)
    return () => window.removeEventListener('keydown', h)
  }, [over, restart, toggleMute])

  // keyboard
  useEffect(() => {
    const set = (e: KeyboardEvent, v: boolean) => {
      if (v && pausedRef.current) return
      const tag = (e.target as HTMLElement | null)?.tagName
      if (v && (tag === 'INPUT' || tag === 'TEXTAREA')) return // typing a daily-board name is not flying
      const k = e.key
      if (k === 'ArrowLeft' || k === 'a' || k === 'A') { inputRef.current.left = v; if (v) begin() }
      else if (k === 'ArrowRight' || k === 'd' || k === 'D') { inputRef.current.right = v; if (v) begin() }
      else if (k === 'ArrowUp' || k === 'w' || k === 'W' || k === ' ') { inputRef.current.thrust = v; if (v) begin(); e.preventDefault() }
      else return
    }
    const kd = (e: KeyboardEvent) => set(e, true)
    const ku = (e: KeyboardEvent) => set(e, false)
    window.addEventListener('keydown', kd); window.addEventListener('keyup', ku)
    return () => { window.removeEventListener('keydown', kd); window.removeEventListener('keyup', ku) }
  }, [begin])

  // M465: a mouse button held anywhere on the field (or on the start card) burns; letting go anywhere stops it
  useEffect(() => {
    const up = () => { inputRef.current.thrust = false }
    window.addEventListener('pointerup', up)
    window.addEventListener('pointercancel', up)
    return () => { window.removeEventListener('pointerup', up); window.removeEventListener('pointercancel', up) }
  }, [])

  const hold = (key: 'left' | 'right' | 'thrust') => ({
    onPointerDown: (e: React.PointerEvent) => { e.preventDefault(); if (pausedRef.current) return; begin(); inputRef.current[key] = true },
    onPointerUp: (e: React.PointerEvent) => { e.preventDefault(); inputRef.current[key] = false },
    onPointerLeave: () => { inputRef.current[key] = false },
    onPointerCancel: () => { inputRef.current[key] = false },
  })

  // M479: the cabinet deck (phone) drives the same held input as the old touch row
  const deckPress = useCallback((id: string) => {
    if (id !== 'left' && id !== 'right' && id !== 'thrust') return
    if (pausedRef.current) return
    begin(); inputRef.current[id] = true
  }, [begin])
  const deckRelease = useCallback((id: string) => {
    if (id === 'left' || id === 'right' || id === 'thrust') inputRef.current[id] = false
  }, [])

  const lowFuel = fuel <= LOW_FUEL

  return (
    <ArcadeCabinet gameId="gravitar" wall={1} maxWidth={cabinetMaxW(VW, VH)}>
      {/* M479: the shared cabinet; the title is the MARQUEE now, the way back is SiteNav */}
      <div className="w-full flex items-center justify-between mb-1.5" style={{ maxWidth: cabinetMaxW(VW, VH) }}>
        <span aria-hidden className="w-10" />
        <div className="text-center">
          <div className="text-[9px] text-[#7fd8e6]/40 font-mono tracking-[0.2em] uppercase mt-0.5">round the wells</div>
        </div>
        <button aria-label={muted ? 'turn sound on' : 'turn sound off'} onClick={toggleMute} data-gv-mute={muted ? '1' : '0'} className="text-[10px] tracking-[0.2em] uppercase text-[#37e6ff]/50 hover:text-[#37e6ff] font-mono w-10 text-right">{muted ? 'muted' : 'sound'}</button>
      </div>

      <div className="w-full mb-1.5 flex items-center gap-3 font-mono" style={{ maxWidth: cabinetMaxW(VW, VH) }}>
        <span className="text-[9px] tracking-[0.2em] uppercase text-[#7fd8e6]/40">cores</span>
        <span className="text-[#e8feff] text-lg tabular-nums leading-none" style={{ textShadow: '0 0 8px #37e6ff70' }}>{fmtScore(score)}</span>
        <span className="text-[9px] tracking-[0.2em] uppercase text-[#7fd8e6]/30 ml-1">best {fmtScore(best)}</span>
        <span data-gv-shield={shield ? '1' : '0'} className="text-[9px] tracking-[0.2em] uppercase ml-1" style={{ color: shield ? ATHER : '#7fd8e6', opacity: shield ? 0.85 : 0.35, textShadow: shield ? '0 0 6px #37e6ff' : 'none' }}>
          {shield ? GRAVITAR_SHIELD_LIT : gravitarShieldDown(recharge)}
        </span>
      </div>
      <div className="w-full mb-1.5 flex items-center gap-3 font-mono" style={{ maxWidth: cabinetMaxW(VW, VH) }}>
        <span className="text-[9px] tracking-[0.2em] uppercase text-[#7fd8e6]/40">fuel</span>
        <div className="flex-1 h-2 rounded-full bg-white/[0.05] overflow-hidden">
          <div data-gv-fuel={fuel.toFixed(1)} className="h-full rounded-full transition-all duration-100" style={{ width: `${fuel}%`, background: lowFuel ? '#ff5d9e' : '#ffd24a', boxShadow: `0 0 10px ${lowFuel ? '#ff5d9e' : '#ffd24a'}` }} />
        </div>
      </div>

      {/* M479 s2: at phone width the square screen is WIDTH-bound by the housing padding (328 px at 390), so on a narrow
          viewport it bleeds to the housing border (-mx-3.5): 328 -> 356 px, play area 32.7% -> ~38.5% of 390x844. */}
      <div className="gx-chrome relative w-full max-[519px]:-mx-3.5 max-[519px]:w-[calc(100%+1.75rem)]" style={{ maxWidth: screenMaxW(VW, VH), aspectRatio: `${VW} / ${VH}`, ['--gx-accent' as string]: ATHER } as React.CSSProperties}>
        <canvas ref={canvasRef} {...hold('thrust')} onPointerLeave={undefined} className="w-full h-full block touch-none rounded-md" />
        <div className="pointer-events-none absolute inset-0 rounded-md gv-crt" />

        {!started && !over && (
          <div data-gv-start {...hold('thrust')} onPointerLeave={undefined} className="absolute inset-0 flex flex-col items-center justify-center gap-3 bg-[#04040a]/45 rounded-md text-center px-6">
            <div className="font-mono text-[#37e6ff] text-2xl tracking-[0.3em] uppercase" style={{ textShadow: '0 0 18px #37e6ff' }}>Gravitar</div>
            <p className="text-[11px] leading-relaxed text-[#9fd6e0]/80 max-w-[290px]">
              gravity never lets go. turn and burn to round the wells and gather the cores. each one relights your fuel. touch a world and you&apos;re done. the edge only turns you back.
            </p>
            <div className="font-mono text-[11px] text-[#7fd8e6]/60 tracking-[0.15em]"><DeskPhone desk={<>◄ ► turn · ▲ thrust &nbsp;·&nbsp; arrows / WASD</>} phone="◄ ► turn · ▲ thrust" /></div>
            {/* M465 s4: endless / daily (a press here picks the mode; it must not start the run like the rest of the card) */}
            <div className="flex gap-1.5 text-[10px] font-mono tracking-wider">
              {(['endless', 'daily'] as const).map((m) => (
                <button key={m} type="button" data-gv-mode={m} onPointerDown={(e) => e.stopPropagation()} onClick={() => pickMode(m)}
                  className="px-3 py-1.5 rounded-sm border transition-colors"
                  style={mode === m ? { color: '#04040a', background: ATHER, borderColor: ATHER } : { color: `${ATHER}8c`, borderColor: `${ATHER}40` }}>
                  {m === 'daily' ? <>daily #<DailyNo /></> : m}
                </button>
              ))}
            </div>
            {mode === 'daily' && <div className="text-[9px] font-mono text-[#7fd8e6]/45 tracking-wider -mt-1">the same wells for everyone today</div>}
            {mode === 'daily' && dailyBest > 0 && <div className="text-[10px] font-mono text-[#7fd8e6]/50 tracking-wider">today&apos;s best <span className="text-[#e8feff] tabular-nums">{fmtScore(dailyBest)}</span></div>}
            {mode === 'daily' && leader && (
              <div data-leader className="text-[10px] font-mono text-[#7fd8e6]/50 tracking-wider">daily board · #{leader.number} · 1. <span style={{ color: ATHER }}>{leader.top.name}</span> <span className="text-[#e8feff] tabular-nums">{fmtScore(leader.top.score)}</span></div>
            )}
            <button type="button" data-gv-fly className="font-mono text-[12px] tracking-[0.25em] uppercase text-[#04040a] bg-[#37e6ff] hover:bg-[#7df0ff] px-6 py-2.5 rounded-sm mt-1" style={{ boxShadow: '0 0 18px #37e6ff80' }}>thrust to fly</button>
            <div className="font-mono text-[9px] text-[#7fd8e6]/45 tracking-[0.18em] uppercase">hold to burn · Esc pause · T path</div>
          </div>
        )}

        {live && paused && (
          <div data-pause className="absolute inset-0 flex flex-col items-center justify-center gap-3 rounded-md bg-[#04040a]/72 text-center">
            <div className="font-mono text-lg tracking-[0.3em] uppercase text-[#37e6ff]" style={{ textShadow: '0 0 14px #37e6ff' }}>paused</div>
            <button data-pause-resume autoFocus onClick={() => setPaused(false)} className="font-mono text-[11px] tracking-[0.25em] uppercase text-[#04040a] bg-[#37e6ff] hover:bg-[#7df0ff] px-5 py-2 rounded-sm" style={{ boxShadow: '0 0 18px #37e6ff80' }}>
              resume
            </button>
            <span className="text-[9px] font-mono tracking-[0.18em] uppercase text-[#37e6ff]/50">Esc · P</span>
          </div>
        )}

        {over && (
          <div data-gv-over className="absolute inset-0 overflow-y-auto bg-[#04040a]/78 rounded-md">
           <div className="min-h-full flex flex-col items-center justify-center gap-2.5 text-center px-6 py-4">
            <div className="font-mono text-[#c86bff] text-lg tracking-[0.3em] uppercase" style={{ textShadow: '0 0 14px #c86bff' }}>Dashed on the rocks</div>
            <div className="font-mono text-[#e8feff] text-3xl tabular-nums leading-none" style={{ textShadow: '0 0 12px #37e6ff80' }}>{fmtScore(score)}</div>
            {mode === 'daily'
              ? <div className="text-[10px] font-mono tracking-wider" style={{ color: ATHER }}>daily #<DailyNo /> · today&apos;s best {fmtScore(dailyBest)}{score >= dailyBest && score > 0 ? ' ✦' : ''}</div>
              : <div className="text-[10px] font-mono text-[#7fd8e6]/50 tracking-wider">best {fmtScore(best)}{score >= best && score > 0 ? ' ✦ new best' : ''}</div>}
            <button onClick={restart} className="font-mono text-[11px] tracking-[0.25em] uppercase text-[#04040a] bg-[#37e6ff] hover:bg-[#7df0ff] px-6 py-2 rounded-sm mt-1" style={{ boxShadow: '0 0 18px #37e6ff80' }}>fly again →</button>
            {mode === 'daily' && (
              <button onClick={doShare} className="font-mono text-[10px] tracking-wider px-4 py-1.5 rounded-sm border transition-colors" style={{ color: ATHER, borderColor: `${ATHER}55` }}>
                {shared ? 'copied ✓' : 'share result'}
              </button>
            )}
            {mode === 'daily' && <DailyLeaderboard gameId="gravitar" accent={ATHER} score={score} className="mt-1.5" />}
           </div>
          </div>
        )}
      </div>

      {/* M479: the cabinet deck on a phone; on a desktop (mouse) the keybind plate instead */}
      <ArcadeControls
        accent={ATHER}
        maxWidth={deckMaxW}
        buttons={[
          { id: 'left', label: 'Left', glyph: '◄', hint: '←', size: 'md' },
          { id: 'thrust', label: 'Thrust', glyph: '▲', hint: '↑', size: 'lg' },
          { id: 'right', label: 'Right', glyph: '►', hint: '→', size: 'md' },
        ]}
        onPress={deckPress}
        onRelease={deckRelease}
        hint="round the wells · gather the light"
        keyLegend={[{ keys: '← →', label: 'turn' }, { keys: '↑ / Space', label: 'thrust' }, { keys: 'Esc', label: 'pause' }, { keys: 'T', label: 'path' }]}
      />

      <style jsx>{`
        .gv-crt {
          background:
            radial-gradient(ellipse at center, transparent 60%, rgba(0,0,0,0.5) 100%),
            repeating-linear-gradient(0deg, rgba(0,0,0,0) 0px, rgba(0,0,0,0) 2px, rgba(0,0,0,0.12) 3px, rgba(0,0,0,0) 4px);
          animation: gv-flicker 5s infinite steps(60); mix-blend-mode: multiply;
        }
        @keyframes gv-flicker { 0%,97%,100% { opacity: 1; } 98% { opacity: 0.95; } 99% { opacity: 0.98; } }
      `}</style>
    </ArcadeCabinet>
  )
}

function render(canvas: HTMLCanvasElement | null, w: World, trail: number[], ts: number, showPath: boolean, flashAt: number): number {
  if (!canvas) return 0
  let pathN = 0
  const cw = canvas.clientWidth || VW, ch = canvas.clientHeight || VH
  // M479: crisp when the desktop cabinet scales the square up (phones: exactly the old min(2, dpr))
  const dpr = canvasDpr(cw, VW, typeof window !== 'undefined' ? window.devicePixelRatio || 1 : 1)
  const bw = Math.round(cw * dpr), bh = Math.round(ch * dpr)
  if (canvas.width !== bw || canvas.height !== bh) { canvas.width = bw; canvas.height = bh }
  const ctx = canvas.getContext('2d')!
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
  const t = ts / 1000
  const pulse = 0.5 + 0.5 * Math.sin(t * 3)

  ctx.fillStyle = '#04040a'
  ctx.fillRect(0, 0, cw, ch)

  // whole arena fits with a small margin; ship + cores get a min screen size for visibility
  const scale = cw / (ARENA_R * 2 * 1.06)
  const X = (wx: number) => cw / 2 + wx * scale
  const Y = (wy: number) => ch / 2 + wy * scale

  // void ring
  ctx.strokeStyle = VOID_EDGE; ctx.globalAlpha = 0.5; ctx.lineWidth = 1.5
  ctx.beginPath(); ctx.arc(cw / 2, ch / 2, ARENA_R * scale, 0, Math.PI * 2); ctx.stroke(); ctx.globalAlpha = 1

  // gravity wells
  for (const b of w.bodies) {
    const gr = b.grow ?? 1 // M465 s3: a challenge-step well drifts in (grows + brightens over WELL_FADE)
    if (gr <= 0) continue
    ctx.globalAlpha = 0.35 + 0.65 * gr
    const x = X(b.x), y = Y(b.y), r = Math.max(0.5, b.r * gr * scale)
    const g = ctx.createRadialGradient(x, y, r * 0.2, x, y, r * 2.4)
    g.addColorStop(0, '#1a1430'); g.addColorStop(0.5, WELL + '40'); g.addColorStop(1, 'transparent')
    ctx.fillStyle = g; ctx.beginPath(); ctx.arc(x, y, r * 2.4, 0, Math.PI * 2); ctx.fill()
    ctx.fillStyle = '#0a0814'; ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fill()
    ctx.strokeStyle = WELL; ctx.lineWidth = 1.5; ctx.shadowColor = WELL; ctx.shadowBlur = 10
    ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.stroke(); ctx.shadowBlur = 0
    ctx.globalAlpha = 1
  }

  // cores
  for (const c of w.cores) {
    const x = X(c.x), y = Y(c.y), r = Math.max(5, CORE_R * scale)
    ctx.fillStyle = CORE_COL; ctx.globalAlpha = 0.6 + 0.4 * pulse
    ctx.shadowColor = CORE_COL; ctx.shadowBlur = 12
    ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fill()
    ctx.shadowBlur = 0; ctx.globalAlpha = 1
  }

  // ship trail
  if (trail.length >= 4) {
    ctx.strokeStyle = ATHER; ctx.lineWidth = 1.5; ctx.lineCap = 'round'
    for (let i = 2; i < trail.length; i += 2) {
      ctx.globalAlpha = 0.04 + 0.16 * (i / trail.length)
      ctx.beginPath(); ctx.moveTo(X(trail[i - 2]), Y(trail[i - 1])); ctx.lineTo(X(trail[i]), Y(trail[i + 1])); ctx.stroke()
    }
    ctx.globalAlpha = 1
  }

  // M465 coast path: where gravity takes the spark in ~2 s with no input; faint dots, pink where it meets a world
  const s = w.ship
  if (showPath && s.alive && !w.over) {
    const { pts, hit } = predict(w, 2, 1 / 30)
    pathN = pts.length
    for (let i = 1; i < pts.length; i += 2) {
      const f = 1 - i / pts.length
      ctx.globalAlpha = 0.08 + 0.32 * f
      ctx.fillStyle = hit >= 0 && i > pts.length - 9 ? '#ff5d9e' : ATHER
      ctx.beginPath(); ctx.arc(X(pts[i].x), Y(pts[i].y), 1.4, 0, Math.PI * 2); ctx.fill()
    }
    if (hit >= 0 && pts.length) {
      const e = pts[pts.length - 1]
      ctx.globalAlpha = 0.75; ctx.strokeStyle = '#ff5d9e'; ctx.lineWidth = 1.5
      ctx.beginPath(); ctx.moveTo(X(e.x) - 4, Y(e.y) - 4); ctx.lineTo(X(e.x) + 4, Y(e.y) + 4); ctx.moveTo(X(e.x) + 4, Y(e.y) - 4); ctx.lineTo(X(e.x) - 4, Y(e.y) + 4); ctx.stroke()
    }
    ctx.globalAlpha = 1
  }

  // the ship — fixed screen size for visibility, oriented to angle; thrust flame
  if (s.alive) {
    const sx = X(s.x), sy = Y(s.y), a = s.angle, R = 9
    // M465 shield ring (steady while lit, quick blink through the start grace) + a burst when it takes a hit
    const graceOn = w.t <= START_GRACE
    if (w.shield || graceOn) {
      ctx.strokeStyle = ATHER; ctx.lineWidth = 1
      ctx.globalAlpha = graceOn ? 0.25 + 0.35 * (0.5 + 0.5 * Math.sin(t * 14)) : 0.22 + 0.12 * pulse
      ctx.beginPath(); ctx.arc(sx, sy, R + 5, 0, Math.PI * 2); ctx.stroke(); ctx.globalAlpha = 1
    }
    const since = (ts - flashAt) / 1000
    if (flashAt && since < 0.45) {
      ctx.strokeStyle = HOT; ctx.lineWidth = 2; ctx.globalAlpha = 1 - since / 0.45
      ctx.shadowColor = ATHER; ctx.shadowBlur = 14
      ctx.beginPath(); ctx.arc(sx, sy, R + 5 + since * 60, 0, Math.PI * 2); ctx.stroke()
      ctx.shadowBlur = 0; ctx.globalAlpha = 1
    }
    if (s.thrusting) {
      const fl = R * (1.4 + 0.5 * Math.random())
      ctx.strokeStyle = '#ffb86b'; ctx.lineWidth = 2; ctx.globalAlpha = 0.85
      ctx.shadowColor = '#ffb86b'; ctx.shadowBlur = 8
      ctx.beginPath(); ctx.moveTo(sx - Math.cos(a) * R, sy - Math.sin(a) * R)
      ctx.lineTo(sx - Math.cos(a) * (R + fl), sy - Math.sin(a) * (R + fl)); ctx.stroke()
      ctx.shadowBlur = 0; ctx.globalAlpha = 1
    }
    ctx.fillStyle = HOT; ctx.strokeStyle = ATHER; ctx.lineWidth = 1.5
    ctx.shadowColor = ATHER; ctx.shadowBlur = 12
    ctx.beginPath()
    ctx.moveTo(sx + Math.cos(a) * R, sy + Math.sin(a) * R)
    ctx.lineTo(sx + Math.cos(a + 2.5) * R * 0.8, sy + Math.sin(a + 2.5) * R * 0.8)
    ctx.lineTo(sx + Math.cos(a - 2.5) * R * 0.8, sy + Math.sin(a - 2.5) * R * 0.8)
    ctx.closePath(); ctx.fill(); ctx.stroke(); ctx.shadowBlur = 0
  }
  return pathN
}
