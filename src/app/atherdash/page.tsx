'use client'

// ATHERDASH — Phase 1, the core game. A spark of Ather dashes down four elemental
// lanes; gates rush in tuned to one element — its lane is the open door, the rest
// are wall. Be in the matching lane when the gate reaches you. Read-ahead under
// swap pressure. Sim + projection live in lib/atherdash.ts; this is render + input.

import { useCallback, useEffect, useRef, useState } from 'react'
import {
  makeWorld,
  start,
  swap,
  jump,
  tick,
  persp,
  screenX,
  screenY,
  laneNearX,
  swipeDir,
  loadHiScore,
  saveHiScore,
  HORIZON_Y,
  LANES,
  SPARK_Y,
  JUMP_DUR,
  JUMP_H,
  PIT_DEPTH_Z,
  ELEMENTS,
  VW,
  VH,
  WALL_FILL,
  WALL_EDGE,
  PIT_LIP,
  type World,
} from './lib/atherdash'
import { sfx } from './lib/sfx'
import { isNewBest } from '@/lib/arcade/sfx-takes'
import ArcadeCabinet from '../_components/ArcadeCabinet'
import AttractSky from './AttractSky'
import ArcadeControls from '../_components/ArcadeControls'
import DeskPhone from '../_components/DeskPhone'
import { StartButton, useStartKey } from '../_components/ArcadeStart'
import { dailySeed, loadDailyBest, saveDailyBest, dailyShare, copyShare } from '@/lib/arcade/daily'
import { DailyNo } from '@/lib/arcade/DailyNo'
import { screenMaxW, deckMaxW, cabinetMaxW, canvasDpr } from '@/lib/arcade/fit'
import { glowMode, glowCacheSize, glowStats, haloSeg, haloRect, haloDot, haloRing, haloText, backingDpr, BACKING_MAX_DPR } from './lib/glow'
import DailyLeaderboard from '../_components/DailyLeaderboard'
import { fetchDailyBoard, type LbEntry } from '@/lib/arcade/leaderboard'
import { fmtScore } from '@/lib/arcade/format'

const BG = '#04040a'
const ATHER = '#37e6ff'
const HOT = '#e8feff'
const WALL_H = 74 // wall height in near-pixels (scaled by perspective)

type Phase = 'ready' | 'playing' | 'over'

// transient visual juice — lives in a ref, aged by timestamp (no React re-render)
interface Ring { x: number; y: number; t0: number; color: string }
interface Mote { x: number; y: number; vx: number; vy: number; t0: number; color: string }
interface Pop { x: number; y: number; t0: number; color: string }
// door = the gate you hit (its open lane flashes so a crash teaches); pops = '+1' at the spark
interface Fx { rings: Ring[]; motes: Mote[]; pops: Pop[]; popCount: number; shakeT0: number; door: { lane: number; t0: number } | null }
const freshFx = (): Fx => ({ rings: [], motes: [], pops: [], popCount: 0, shakeT0: -1, door: null })
const reducedMotion = () => typeof window !== 'undefined' && !!window.matchMedia?.('(prefers-reduced-motion: reduce)').matches

export default function AtherdashPage() {
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const worldRef = useRef<World | null>(null)
  const lastLaneRef = useRef<number>(-1)
  const fxRef = useRef<Fx>(freshFx())

  const [phase, setPhase] = useState<Phase>('ready')
  // M494 s4: the quiet attract loop on the title screen only (yay row or ?take=, else nothing); leaving the title / a `start` stops it
  useEffect(() => (phase === 'ready' ? sfx.armLoop('attract') : undefined), [phase])
  const [score, setScore] = useState(0)
  const [best, setBest] = useState(0)
  const [muted, setMuted] = useState(false)
  const [cause, setCause] = useState<'wall' | 'pit'>('wall')
  const [mode, setMode] = useState<'endless' | 'daily'>('endless')
  const modeRef = useRef(mode); modeRef.current = mode
  const [dailyBest, setDailyBest] = useState(0)
  const [shared, setShared] = useState(false)
  const [paused, setPaused] = useState(false) // Esc / P, or the window losing focus mid-run
  const pausedRef = useRef(false); pausedRef.current = paused
  const [openDoor, setOpenDoor] = useState(-1) // lane of the gate that took you (-1 = a pit / none)
  const overAtRef = useRef(0)
  const [leader, setLeader] = useState<{ number: number; top: LbEntry } | null>(null)

  const boot = useCallback(() => {
    // daily mode = one seeded course a day, the same for everyone; endless = random.
    worldRef.current = makeWorld(modeRef.current === 'daily' ? dailySeed() : (Date.now() >>> 0))
    lastLaneRef.current = worldRef.current.lane
    fxRef.current = freshFx()
    setScore(0)
    setShared(false)
    setPaused(false)
    setOpenDoor(-1)
    setPhase('ready')
  }, [])

  useEffect(() => {
    boot()
    setBest(loadHiScore())
    setDailyBest(loadDailyBest('atherdash'))
    setMuted(sfx.isMuted())
  }, [boot])

  // the ready card shows today's Daily leader (both modes): refetch each time we're back at ready
  useEffect(() => {
    if (phase !== 'ready') return
    let live = true
    fetchDailyBoard('atherdash').then((b) => {
      if (live) setLeader(b && b.top.length ? { number: b.number, top: b.top[0] } : null)
    })
    return () => { live = false }
  }, [phase])

  const pickMode = (m: 'endless' | 'daily') => {
    if (m === modeRef.current) return
    sfx.ensure(); sfx.play('select') // M494 s3: the title's mode chip; silent until its row is yay
    modeRef.current = m // sync so boot's re-seed reads the new mode immediately
    setMode(m)
    boot()
  }
  const onShare = async () => {
    if (await copyShare(dailyShare('Atherdash', score))) {
      setShared(true)
      window.setTimeout(() => setShared(false), 1800)
    }
  }

  // ── sim + render loop ─────────────────────────────────────────────────────────
  useEffect(() => {
    // M483 A/B switches (read before the canvas's first getContext): ?glow=legacy = the old shadowBlur glows,
    // ?gpu2d=1 = a GPU-rastered 2d canvas; ?glowprobe=1 exposes window.__adGlowProbe (the look-identity check)
    const qs = new URLSearchParams(window.location.search)
    glowMode.legacy = qs.get('glow') === 'legacy'
    glowMode.soft = qs.get('gpu2d') !== '1'
    backingCap = qs.get('dprcap') === 'off' ? Infinity : BACKING_MAX_DPR
    if (qs.get('glowprobe') === '1') (window as unknown as { __adGlowProbe: typeof glowProbe }).__adGlowProbe = glowProbe
    let raf = 0
    let last = 0
    const draw = (ts: number) => {
      raf = requestAnimationFrame(draw)
      const canvas = canvasRef.current
      const w = worldRef.current
      if (!canvas || !w) return
      const dt = last ? Math.min(0.05, (ts - last) / 1000) : 0
      last = ts
      const t = ts / 1000
      const fx = fxRef.current
      const rm = reducedMotion()
      if (w.state === 'playing' && pausedRef.current) {
        // paused: the world holds still (no tick), the frame still draws
      } else if (w.state === 'playing') {
        const ev = tick(w, dt)
        // lane-swap whoosh — target lane changed since last frame
        if (w.lane !== lastLaneRef.current) {
          sfx.play('swap')
          lastLaneRef.current = w.lane
        }
        if (ev.pass) {
          setScore(w.score)
          sfx.play('pass')
          // threaded the gate: a ring + a little fountain of motes in its element colour
          const lane = Math.round(w.x)
          const col = ELEMENTS[Math.max(0, Math.min(LANES - 1, lane))].light
          const sx = laneNearX(w.x)
          fx.rings.push({ x: sx, y: SPARK_Y, t0: t, color: col })
          fx.pops.push({ x: sx, y: SPARK_Y - 30, t0: t, color: col }); fx.popCount++
          for (let i = 0; i < 7; i++) {
            const a = -Math.PI / 2 + (Math.random() - 0.5) * 1.7
            const sp = 90 + Math.random() * 120
            fx.motes.push({ x: sx, y: SPARK_Y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, t0: t, color: col })
          }
        }
        if (ev.jumpClear) {
          setScore(w.score)
          sfx.play('pass')
          // cleared the gap: a cyan ring + an upward fan of Ather motes at the spark
          const sx = laneNearX(w.x)
          fx.rings.push({ x: sx, y: SPARK_Y, t0: t, color: '#7df0ff' })
          fx.pops.push({ x: sx, y: SPARK_Y - 30, t0: t, color: '#aef6ff' }); fx.popCount++
          for (let i = 0; i < 7; i++) {
            const a = -Math.PI / 2 + (Math.random() - 0.5) * 1.4
            const sp = 90 + Math.random() * 120
            fx.motes.push({ x: sx, y: SPARK_Y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, t0: t, color: '#aef6ff' })
          }
        }
        if (ev.crash || ev.fell) {
          sfx.play(ev.fell ? 'fall' : 'crash')
          window.setTimeout(() => sfx.play('over'), 220)
          if (!rm) fx.shakeT0 = t
          if (ev.crash) fx.door = { lane: ev.crashLane, t0: t }
          const sx = laneNearX(w.x)
          const col = ev.fell ? PIT_LIP : '#ff5d6c'
          const moteCol = '#ff8a96'
          fx.rings.push({ x: sx, y: SPARK_Y, t0: t, color: col })
          for (let i = 0; i < 12; i++) {
            const a = Math.random() * Math.PI * 2
            const sp = 70 + Math.random() * 150
            fx.motes.push({ x: sx, y: SPARK_Y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, t0: t, color: moteCol })
          }
          const prevBest = modeRef.current === 'daily' ? loadDailyBest('atherdash') : loadHiScore()
          if (modeRef.current === 'daily') setDailyBest(saveDailyBest('atherdash', w.score))
          else setBest(saveHiScore(w.score))
          if (isNewBest(w.score, prevBest)) window.setTimeout(() => sfx.play('best'), 620) // M494 s3: silent until its row is yay
          setCause(ev.fell ? 'pit' : 'wall')
          setOpenDoor(ev.crash ? ev.crashLane : -1)
          overAtRef.current = performance.now()
          setPhase('over')
        }
      } else {
        tick(w, dt) // keeps the road scrolling on the ready screen
      }
      render(canvas, w, ts, fx, rm)
      // probes for the prod check (cheap: only when they change)
      const d = w.dist.toFixed(3)
      if (canvas.dataset.dist !== d) canvas.dataset.dist = d
      if (canvas.dataset.pops !== String(fx.popCount)) canvas.dataset.pops = String(fx.popCount)
      if (canvas.dataset.lane !== String(w.lane)) canvas.dataset.lane = String(w.lane)
      if (canvas.dataset.air !== (w.air > 0 ? '1' : '0')) canvas.dataset.air = w.air > 0 ? '1' : '0'
    }
    raf = requestAnimationFrame(draw)
    return () => cancelAnimationFrame(raf)
  }, [])

  const launch = useCallback(() => {
    const w = worldRef.current
    if (!w || w.state !== 'ready') return
    sfx.ensure() // unlock audio inside the user gesture
    sfx.play('start') // M494 s3: silent until its row is yay
    lastLaneRef.current = w.lane
    start(w)
    setPhase('playing')
  }, [])
  useStartKey(launch, phase === 'ready') // Enter / Space begins the run from the title screen

  // over screen: Enter / Space = dash again (not a held hop key, not while typing a name)
  useEffect(() => {
    if (phase !== 'over') return
    const h = (e: KeyboardEvent) => {
      if (e.key !== 'Enter' && e.key !== ' ' && e.code !== 'Space') return
      if (e.repeat || performance.now() - overAtRef.current < 350) return
      const tag = (e.target as HTMLElement | null)?.tagName
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'BUTTON') return
      e.preventDefault()
      boot()
    }
    window.addEventListener('keydown', h)
    return () => window.removeEventListener('keydown', h)
  }, [phase, boot])

  // pause: Esc / P toggles mid-run; losing focus (blur / hidden tab) pauses on its own
  useEffect(() => {
    if (phase !== 'playing') return
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== 'Escape' && e.key !== 'p' && e.key !== 'P') return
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
  }, [phase])

  const doJump = useCallback(() => {
    const w = worldRef.current
    if (!w || w.state !== 'playing' || w.air > 0 || pausedRef.current) return
    jump(w)
    sfx.play('jump')
  }, [])

  const toggleMute = () => {
    sfx.ensure()
    const m = !sfx.isMuted()
    sfx.setMuted(m)
    setMuted(m)
  }

  // keyboard: ←/→ or A/D swap · ↑/W/Space jump. START (Enter/Space) launches the
  // run — see useStartKey below — so movement keys only act once we're playing.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const w = worldRef.current
      if (!w || w.state !== 'playing' || pausedRef.current) return
      const left = e.key === 'ArrowLeft' || e.key === 'a' || e.key === 'A'
      const right = e.key === 'ArrowRight' || e.key === 'd' || e.key === 'D'
      const up = e.key === 'ArrowUp' || e.key === 'w' || e.key === 'W' || e.key === ' '
      if (!left && !right && !up) return
      e.preventDefault()
      if (up) doJump()
      else swap(w, left ? -1 : +1)
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [doJump])

  // the cabinet deck: LEFT / RIGHT slide lanes, JUMP hops. The run is launched by
  // START (the ready-screen button), so these act only once we're playing — the
  // first press is a move, never a launch.
  const deckPress = useCallback((id: string) => {
    const w = worldRef.current
    if (!w || w.state !== 'playing' || pausedRef.current) return
    if (id === 'jump') doJump()
    else swap(w, id === 'left' ? -1 : +1)
  }, [doJump])

  // phone swipe on the play area (DESIGN.md: swipe L/R, not tap; swipe up = hop, as the deck's
  // HOP). Touch / pen only, so a desktop mouse never steers by dragging; one action per stroke,
  // fired the moment the drag crosses the threshold (a swipe answers before the finger lifts).
  const swipeRef = useRef<{ id: number; x: number; y: number; done: boolean } | null>(null)
  const onSwipeDown = useCallback((e: React.PointerEvent<HTMLCanvasElement>) => {
    if (e.pointerType === 'mouse') return
    swipeRef.current = { id: e.pointerId, x: e.clientX, y: e.clientY, done: false }
  }, [])
  const onSwipeMove = useCallback((e: React.PointerEvent<HTMLCanvasElement>) => {
    const s = swipeRef.current
    if (!s || s.done || s.id !== e.pointerId) return
    const a = swipeDir(e.clientX - s.x, e.clientY - s.y)
    if (!a) return
    s.done = true
    deckPress(a === 'up' ? 'jump' : a)
  }, [deckPress])
  const onSwipeEnd = useCallback(() => { swipeRef.current = null }, [])

  return (
    <ArcadeCabinet gameId="atherdash" accent="#37e6ff" wall={1} maxWidth={cabinetMaxW(VW, VH)}>
      {/* header strip under the cabinet marquee (M468: the title lives on the marquee now) */}
        <div className="w-full flex items-center justify-between mb-3 pb-2.5 border-b border-[#d4a843]/15">
          <span aria-hidden className="w-10" />
          <div className="text-center">
            <div className="gx-label text-[9px] text-[#d4a843]/45 mt-0.5">match the gate · hop the gap</div>
          </div>
          <button aria-label={muted ? 'turn sound on' : 'turn sound off'} onClick={toggleMute} className="text-[10px] tracking-[0.2em] uppercase text-[#37e6ff]/50 hover:text-[#37e6ff] font-mono w-10 text-right">
            {muted ? 'muted' : 'sound'}
          </button>
        </div>

      <div className="gx-chrome relative w-full" style={{ maxWidth: screenMaxW(VW, VH), aspectRatio: `${VW} / ${VH}`, ['--gx-accent' as string]: '#37e6ff' } as React.CSSProperties}>
        <canvas
          ref={canvasRef}
          className="w-full h-full block touch-none rounded-md"
          onPointerDown={onSwipeDown}
          onPointerMove={onSwipeMove}
          onPointerUp={onSwipeEnd}
          onPointerCancel={onSwipeEnd}
          data-door-mana={ELEMENTS[3].light}
          data-wall-edge={WALL_EDGE}
          data-pit-lip={PIT_LIP}
        />
        <div className="pointer-events-none absolute inset-0 rounded-md atherdash-crt" />

        {phase === 'playing' && (
          <div className="pointer-events-none absolute top-5 inset-x-0 text-center gx-value font-mono text-[#e8feff] text-4xl" style={{ textShadow: '0 0 14px #37e6ff90' }}>
            {fmtScore(score)}
          </div>
        )}

        {phase === 'playing' && paused && (
          <div data-pause className="absolute inset-0 flex flex-col items-center justify-center gap-3 rounded-md bg-[#04040a]/72 text-center">
            <div className="gx-title text-[#37e6ff] text-lg tracking-[0.3em] uppercase" style={{ textShadow: '0 0 14px #37e6ff' }}>paused</div>
            <button data-pause-resume autoFocus onClick={() => setPaused(false)} className="gx-label text-[11px] text-[#04040a] bg-[#37e6ff] hover:bg-[#7df0ff] px-5 py-2 rounded-[2px]" style={{ boxShadow: '0 0 18px #37e6ff80' }}>
              resume
            </button>
            <span className="text-[9px] font-mono tracking-[0.18em] uppercase text-[#37e6ff]/50">Esc · P</span>
          </div>
        )}

        {phase === 'ready' && (
          <div className="pointer-events-none absolute inset-0 isolate overflow-hidden flex flex-col items-center justify-center gap-3 rounded-md text-center px-6">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src="/atherdash/card.webp" alt="" aria-hidden="true" className="absolute inset-0 -z-10 h-full w-full object-cover opacity-[0.5]" />
            <div className="absolute inset-0 -z-10 bg-[#04040a]/62 rounded-md" />
            <AttractSky />
            <div className="gx-title text-[#37e6ff] text-2xl tracking-[0.3em] uppercase" style={{ textShadow: '0 0 18px #37e6ff' }}>Atherdash</div>
            <p className="text-[11px] leading-relaxed text-[#9fd6e0]/85 max-w-[270px]">
              <DeskPhone desk="gates rush in, each tuned to an element. slide to the matching lane before it reaches you. the wrong lane is a wall. press Space to hop the gaps." phone="gates rush in, each tuned to an element. slide to the matching lane before it reaches you. the wrong lane is a wall. tap Hop to clear the gaps." />
            </p>
            <div className="flex items-center justify-center gap-3 flex-wrap max-w-[280px] mt-0.5">
              {ELEMENTS.map((el) => (
                <span key={el.id} className="inline-flex items-center gap-1.5 gx-label text-[10px]" style={{ color: el.light }}>
                  <span className="inline-block w-2.5 h-2.5 rounded-full" style={{ background: el.base, boxShadow: `0 0 8px ${el.base}` }} />
                  {el.name}
                </span>
              ))}
            </div>
            <div className="gx-label pointer-events-auto flex items-center gap-1.5 mt-0.5 text-[10px]">
              {(['endless', 'daily'] as const).map((m) => (
                <button
                  key={m}
                  onClick={() => pickMode(m)}
                  className={`px-3 py-1.5 rounded-sm border transition-colors ${mode === m ? 'text-[#04040a] bg-[#37e6ff] border-[#37e6ff]' : 'text-[#37e6ff]/55 border-[#37e6ff]/25 hover:text-[#37e6ff]'}`}
                >
                  {m === 'daily' ? <>daily #<DailyNo /></> : m}
                </button>
              ))}
            </div>
            {mode === 'daily' && (
              <div className="text-[9px] font-mono text-[#7fd8e6]/45 tracking-wider -mt-1">same course for everyone today</div>
            )}
            <div className="flex flex-col items-center gap-0.5 text-[10px] font-mono tracking-wider">
              <span data-ready-best className="text-[#e8feff]/80">best {fmtScore(mode === 'daily' ? dailyBest : best)}</span>
              {leader && (
                <span data-ready-leader className="text-[#7fd8e6]/60">
                  daily board · #{leader.number} · 1. <span className="text-[#37e6ff]">{leader.top.name}</span> {fmtScore(leader.top.score)}
                </span>
              )}
            </div>
            <div className="mt-1">
              <StartButton accent={ATHER} onStart={launch} hint={<DeskPhone desk="or press Enter · then hop" phone="then slide and hop" />} />
            </div>
          </div>
        )}

        {phase === 'over' && (
          <div className="absolute inset-0 overflow-y-auto bg-[#04040a]/78 rounded-md atherdash-over">
           <div className="min-h-full flex flex-col items-center justify-center gap-2.5 text-center px-6 py-4">
            <div className="gx-title text-[#c86bff] text-lg tracking-[0.3em] uppercase" style={{ textShadow: '0 0 14px #c86bff' }}>{cause === 'pit' ? 'the gap takes you' : 'the wall takes you'}</div>
            {cause === 'wall' && openDoor >= 0 && (
              <div data-open-door={ELEMENTS[openDoor].name} className="inline-flex items-center gap-1.5 gx-label text-[11px] -mt-1" style={{ color: ELEMENTS[openDoor].light }}>
                <span className="inline-block w-2.5 h-2.5 rounded-full" style={{ background: ELEMENTS[openDoor].base, boxShadow: `0 0 8px ${ELEMENTS[openDoor].base}` }} />
                {ELEMENTS[openDoor].name}
              </div>
            )}
            <div className="gx-value font-mono text-[#e8feff] text-4xl leading-none" style={{ textShadow: '0 0 12px #37e6ff80' }}>{fmtScore(score)}</div>
            <div className="text-[10px] font-mono text-[#7fd8e6]/55 tracking-wider">
              {mode === 'daily'
                ? <>daily #<DailyNo /> · best {fmtScore(dailyBest)}{score >= dailyBest && score > 0 ? ' ✦ today’s best' : ''}</>
                : <>cleared · best {fmtScore(best)}{score >= best && score > 0 ? ' ✦ new best' : ''}</>}
            </div>
            <div className="flex items-center gap-2 mt-1">
              <button onClick={boot} className="gx-label text-[11px] text-[#04040a] bg-[#37e6ff] hover:bg-[#7df0ff] px-5 py-2 rounded-[2px]" style={{ boxShadow: '0 0 18px #37e6ff80' }}>
                dash again →
              </button>
              {mode === 'daily' && (
                <button onClick={onShare} className="gx-label text-[11px] text-[#37e6ff] border border-[#37e6ff]/40 hover:border-[#37e6ff] px-5 py-2 rounded-[2px] transition-colors">
                  {shared ? 'copied ✓' : 'share'}
                </button>
              )}
            </div>
            {mode === 'daily' && <DailyLeaderboard gameId="atherdash" accent="#37e6ff" score={score} className="mt-1.5" />}
           </div>
          </div>
        )}
      </div>

      {/* the cabinet control deck — slide the lanes, hop the gaps (screen stays a clean display) */}
      <ArcadeControls
        accent="#37e6ff"
        maxWidth={deckMaxW}
        buttons={[
          // M485: no `· key` suffix: with a keyLegend the deck only shows on touch (desktop gets the key plate)
          { id: 'left', label: 'Left', glyph: '◀', size: 'md' },
          { id: 'jump', label: 'Hop', glyph: '⤴', size: 'lg' },
          { id: 'right', label: 'Right', glyph: '▶', size: 'md' },
        ]}
        onPress={deckPress}
        hint="slide to the matching lane · hop the gaps"
        keyLegend={[{ keys: '← →', label: 'lane' }, { keys: 'Space', label: 'hop' }]}
      />

      <style jsx>{`
        .atherdash-crt {
          background:
            radial-gradient(ellipse at center, transparent 58%, rgba(0, 0, 0, 0.5) 100%),
            repeating-linear-gradient(0deg, rgba(0, 0, 0, 0) 0px, rgba(0, 0, 0, 0) 2px, rgba(0, 0, 0, 0.16) 3px, rgba(0, 0, 0, 0) 4px);
          animation: atherdash-flicker 4.5s infinite steps(60);
          /* M483 s2: no mix-blend-mode. Multiply by a black-alpha layer = plain black-alpha over (c*(1-a) both ways), and the
             blend forced a backdrop readback each frame: 30 fps at 1920 on UHD 630, 59.9 with normal compositing (edesk A/B) */
        }
        .atherdash-over {
          animation: atherdash-over-in 0.25s ease-out 0.45s both; /* hold so the open door's flash reads first */
        }
        @keyframes atherdash-over-in {
          from { opacity: 0; }
          to { opacity: 1; }
        }
        @media (prefers-reduced-motion: reduce) {
          .atherdash-over { animation: none; }
          .atherdash-crt { animation: none; }
        }
        @keyframes atherdash-flicker {
          0%, 97%, 100% { opacity: 1; }
          98% { opacity: 0.93; }
          99% { opacity: 0.97; }
        }
      `}</style>
    </ArcadeCabinet>
  )
}

// ── rendering ───────────────────────────────────────────────────────────────────
function render(canvas: HTMLCanvasElement, w: World, ts: number, fx: Fx, rm: boolean, dprOverride?: number) {
  // M476: crisp when the desktop cabinet scales the screen up; M483 s2: capped at 600x900 backing (CSS scales past it) for 60 fps
  const dpr = dprOverride ?? backingDpr(canvasDpr(canvas.clientWidth, VW, typeof window !== 'undefined' ? window.devicePixelRatio || 1 : 1), backingCap)
  if (canvas.width !== VW * dpr || canvas.height !== VH * dpr) {
    canvas.width = VW * dpr
    canvas.height = VH * dpr
  }
  // perf sweep 12-06 (UHD 630, real D3D): ~20 shadowBlur glows a frame on a GPU-rastered canvas held this game at 30 fps;
  // the same frame in software raster (willReadFrequently) runs 60 with the same pixels. Must be the canvas's first getContext.
  // M483: the glows are now cached sprites (lib/glow.ts), no shadowBlur in the frame; glowMode.soft picks the raster.
  const ctx = canvas.getContext('2d', glowMode.soft ? { willReadFrequently: true } : undefined)!
  DPR = dpr
  const t = ts / 1000
  // crash shake — a quick decaying jitter of the whole scene
  let shx = 0, shy = 0
  if (fx.shakeT0 >= 0) {
    const age = t - fx.shakeT0
    if (age < 0.4) {
      const amp = 9 * (1 - age / 0.4)
      shx = Math.sin(age * 90) * amp
      shy = Math.cos(age * 78) * amp * 0.6
    } else {
      fx.shakeT0 = -1
    }
  }
  ctx.setTransform(dpr, 0, 0, dpr, shx * dpr, shy * dpr)
  ctx.lineCap = 'round'
  ctx.lineJoin = 'round'

  // static layer (backdrop, lane washes, horizon, dividers): baked once per dpr, one blit a frame (M483)
  if (glowMode.legacy) drawStatic(ctx)
  else ctx.drawImage(staticLayer(dpr), -14, -14, VW + 28, VH + 28)
  // ground dashes streaming z→0 down each lane centre — element-coloured = identity + speed
  for (let lane = 0; lane < LANES; lane++) {
    const col = ELEMENTS[lane].light
    for (const z of w.dashes) {
      const z2 = Math.max(0, z - 0.05)
      const p = persp(z)
      ctx.strokeStyle = col
      ctx.globalAlpha = 0.12 + 0.5 * p
      ctx.lineWidth = 1 + 3.5 * p
      gSeg(ctx, screenX(lane, z), screenY(z), screenX(lane, z2), screenY(z2), 7 * p, ELEMENTS[lane].base)
    }
  }
  ctx.globalAlpha = 1

  // pitfalls — full-width gaps the floor drops out of. Draw far first. The void band
  // sits on the plane (gates overlay it); danger lips glow so the hop reads early.
  const pits = [...w.pits].sort((a, b) => b.z - a.z)
  for (const p of pits) {
    const nz = Math.max(0, p.z)
    const fz = Math.min(1, p.z + PIT_DEPTH_Z)
    const nearP = persp(nz)
    const fade = p.z < 0 ? Math.max(0, 1 + p.z / 0.06) : 1
    const lN = screenX(-0.5, nz), rN = screenX(LANES - 0.5, nz)
    const lF = screenX(-0.5, fz), rF = screenX(LANES - 0.5, fz)
    const yN = screenY(nz), yF = screenY(fz)
    // the void
    ctx.globalAlpha = 0.96 * fade
    ctx.fillStyle = '#020108'
    ctx.beginPath()
    ctx.moveTo(lN, yN); ctx.lineTo(rN, yN); ctx.lineTo(rF, yF); ctx.lineTo(lF, yF)
    ctx.closePath(); ctx.fill()
    // glowing danger lips (near + far edge)
    ctx.globalAlpha = (0.5 + 0.45 * nearP) * fade
    ctx.strokeStyle = PIT_LIP
    ctx.lineWidth = 1 + 2.4 * nearP
    gSeg(ctx, lF, yF, rF, yF, 12 * nearP, PIT_LIP)
    gSeg(ctx, lN, yN, rN, yN, 12 * nearP, PIT_LIP)
  }
  ctx.globalAlpha = 1

  // gates — far first so nearer overlay. Open lane = glowing element portal; rest = wall.
  const gates = [...w.gates].sort((a, b) => b.z - a.z)
  for (const g of gates) {
    const p = persp(g.z)
    const cy = screenY(g.z)
    const barH = WALL_H * p
    const fade = g.z < 0 ? Math.max(0, 1 + g.z / 0.06) : 1 // soften as it exits past camera
    for (let i = 0; i < LANES; i++) {
      const lx = screenX(i - 0.5, g.z)
      const rx = screenX(i + 0.5, g.z)
      if (i === g.lane) {
        // open portal in the matching lane: a lit doorway with a slow glow pulse (the only
        // coloured thing on a gate; walls are neutral void). The door you crashed through flashes.
        const el = ELEMENTS[i]
        const hit = g.resolved && !g.passed && fx.door !== null
        const pulse = rm ? 0.5 : 0.5 + 0.5 * Math.sin(t * 5 + g.z * 9)
        let flash = 0
        if (hit) {
          const age = t - fx.door!.t0
          flash = rm ? 1 : age < 1.2 ? 0.5 + 0.5 * Math.abs(Math.cos(age * 12)) : 1
        }
        ctx.globalAlpha = Math.min(1, (0.2 + 0.26 * p + 0.1 * pulse * p + 0.4 * flash)) * fade
        ctx.fillStyle = el.base
        ctx.fillRect(lx, cy - barH, rx - lx, barH)
        // inner light: a brighter core so the door reads as an opening, not a panel
        ctx.globalAlpha = (0.1 + 0.16 * p * pulse + 0.35 * flash) * fade
        ctx.fillStyle = el.light
        ctx.fillRect(lx + (rx - lx) * 0.22, cy - barH * 0.86, (rx - lx) * 0.56, barH * 0.86)
        if (hit) {
          ctx.globalAlpha = flash
          ctx.strokeStyle = HOT
          ctx.lineWidth = 2 + 2 * p
          gRect(ctx, lx - 2, cy - barH - 2, rx - lx + 4, barH + 4, 20, el.light)
        }
        ctx.globalAlpha = (0.6 + 0.4 * p) * fade
        ctx.strokeStyle = el.light
        ctx.lineWidth = 1 + 2.4 * p
        const db = (14 + 8 * pulse) * p
        // posts + lintel (a doorway)
        gSeg(ctx, lx + 1, cy, lx + 1, cy - barH, db, el.base)
        gSeg(ctx, rx - 1, cy, rx - 1, cy - barH, db, el.base)
        gSeg(ctx, lx + 1, cy - barH, rx - 1, cy - barH, db, el.base)
      } else {
        // wall — the Dying. dark panel, neutral void edge (no hue: never mistaken for a door)
        ctx.globalAlpha = 0.86 * fade
        ctx.fillStyle = WALL_FILL
        ctx.fillRect(lx, cy - barH, rx - lx, barH)
        ctx.globalAlpha = (0.4 + 0.35 * p) * fade
        ctx.strokeStyle = WALL_EDGE
        ctx.lineWidth = 1 + 1.4 * p
        gRect(ctx, lx + 0.5, cy - barH, rx - lx - 1, barH, 8 * p, WALL_EDGE)
      }
    }
  }
  ctx.globalAlpha = 1

  // gate-pass + crash bursts: expanding rings (age over ~0.45s)
  for (let i = fx.rings.length - 1; i >= 0; i--) {
    const r = fx.rings[i]
    const age = t - r.t0
    if (age > 0.45) { fx.rings.splice(i, 1); continue }
    const k = age / 0.45
    ctx.globalAlpha = (1 - k) * 0.8
    ctx.strokeStyle = r.color
    ctx.lineWidth = 2.5 * (1 - k) + 0.5
    gRing(ctx, r.x, r.y, 6 + k * 46, 14 * (1 - k), r.color)
  }
  ctx.globalAlpha = 1
  // score pops: a small '+1' at the spark, rising + fading (reduced motion: no rise)
  for (let i = fx.pops.length - 1; i >= 0; i--) {
    const pp = fx.pops[i]
    const age = t - pp.t0
    if (age > 0.6) { fx.pops.splice(i, 1); continue }
    const k = age / 0.6
    ctx.globalAlpha = 1 - k * k
    ctx.fillStyle = pp.color
    ctx.font = POP_FONT(15)
    ctx.textAlign = 'center'
    gText(ctx, '+1', pp.x, pp.y - (rm ? 0 : 26 * k), 15, 8, pp.color)
  }
  ctx.globalAlpha = 1

  // motes (gravity-less drift, fade over ~0.55s)
  for (let i = fx.motes.length - 1; i >= 0; i--) {
    const m = fx.motes[i]
    const age = t - m.t0
    if (age > 0.55) { fx.motes.splice(i, 1); continue }
    ctx.globalAlpha = (1 - age / 0.55) * 0.85
    ctx.fillStyle = m.color
    gDot(ctx, m.x + m.vx * age, m.y + m.vy * age, 2.2 * (1 - age / 0.55) + 0.5, 6, m.color)
  }
  ctx.globalAlpha = 1

  // the spark — x follows the (lerping) lane; y lifts on a hop arc. Ather, neutral.
  const sx = laneNearX(w.x)
  const airK = w.air > 0 ? 1 - w.air / JUMP_DUR : -1 // hop progress 0→1, or -1 grounded
  const lift = airK >= 0 ? Math.sin(airK * Math.PI) * JUMP_H : 0
  const sy = SPARK_Y - lift

  // ground shadow — shrinks + fades as the spark rises (reads the hop height)
  const shadowK = 1 - lift / JUMP_H
  ctx.globalAlpha = 0.34 * shadowK
  ctx.fillStyle = '#000'
  ctx.beginPath()
  ctx.ellipse(sx, SPARK_Y + 3, 11 * (0.5 + 0.5 * shadowK), 4 * (0.5 + 0.5 * shadowK), 0, 0, Math.PI * 2)
  ctx.fill()
  ctx.globalAlpha = 1

  // swap smear — while mid-lerp, a horizontal streak trailing the motion
  const swapV = w.lane - w.x
  if (Math.abs(swapV) > 0.02) {
    const dir = Math.sign(swapV)
    for (let i = 1; i <= 4; i++) {
      ctx.globalAlpha = 0.14 * (1 - i / 5)
      ctx.fillStyle = ATHER
      gDot(ctx, sx - dir * i * 8, sy, 9 * (1 - i / 6), 7, ATHER)
    }
    ctx.globalAlpha = 1
  }
  for (let i = 1; i <= 5; i++) {
    ctx.globalAlpha = 0.1 * (1 - i / 6)
    ctx.fillStyle = ATHER
    gDot(ctx, sx, sy + i * 9, 10 * (1 - i / 7), 8, ATHER)
  }
  ctx.globalAlpha = 1
  const pulse = 1 + Math.sin(t * 9) * 0.08
  ctx.fillStyle = HOT
  gDot(ctx, sx, sy, 9 * pulse, 22, ATHER)
  ctx.fillStyle = ATHER
  ctx.globalAlpha = 0.5
  gDot(ctx, sx, sy, 14 * pulse, 22, ATHER) // the outer disc kept the spark's 22 glow too
  ctx.globalAlpha = 1
}

// M483 look-identity probe: the same seeded world + fx rendered with the legacy shadowBlur glows and with the
// cached sprites, into two fresh canvases; returns per-frame mean abs diff (0-255, RGB) and both frames as PNGs.
function glowProbe(opts: { seed?: number; steps?: number; dpr?: number; ready?: boolean; crash?: boolean; soak?: boolean; png?: boolean } = {}) {
  const dpr = opts.dpr ?? 1, steps = opts.steps ?? 120
  const w = makeWorld(opts.seed ?? 20261206)
  if (!opts.ready) start(w)
  // soak: draw every step (sprites path) and count bakes, so a cache that rebakes all run long shows up
  const soak = opts.soak ? document.createElement('canvas') : null
  const bakes0 = glowStats.bakes
  for (let i = 0; i < steps; i++) {
    if (soak) render(soak, w, 5000 + i * (1000 / 60), freshFx(), false, dpr)
    // an autopilot that survives (so frames hold several gates + pits): sit in the next gate's open lane, hop pits.
    // crash = true lets the last frame be the crash (the hit-door flash).
    const g = w.gates.find((x) => !x.resolved)
    if (g && !(opts.crash && i > steps - 40)) { w.lane = g.lane; w.x = g.lane }
    if (w.pits.some((x) => !x.resolved && x.z < 0.08) && w.air <= 0) jump(w)
    tick(w, 1 / 60)
  }
  const ts = 5000 + steps * (1000 / 60), t = ts / 1000
  const fx = (): Fx => {
    const f = freshFx()
    f.rings.push({ x: 180, y: SPARK_Y, t0: t - 0.15, color: ELEMENTS[1].light })
    f.pops.push({ x: 180, y: SPARK_Y - 30, t0: t - 0.2, color: ELEMENTS[2].light })
    for (let i = 0; i < 7; i++) f.motes.push({ x: 180, y: SPARK_Y, vx: (i - 3) * 40, vy: -120 + i * 9, t0: t - 0.2, color: '#aef6ff' })
    f.door = { lane: 0, t0: t - 0.3 }
    return f
  }
  const shot = (legacy: boolean, off = false) => {
    const c = document.createElement('canvas')
    const keep = { ...glowMode }
    glowMode.legacy = legacy
    glowMode.off = off
    render(c, w, ts, fx(), false, dpr) // render reads the world, never writes it
    Object.assign(glowMode, keep)
    return c
  }
  const a = shot(true), b = shot(false), o = shot(false, true)
  const px = (c: HTMLCanvasElement) => c.getContext('2d')!.getImageData(0, 0, c.width, c.height).data
  const da = px(a)
  const diff = (db: Uint8ClampedArray) => {
    let sum = 0, big = 0, max = 0
    for (let i = 0; i < da.length; i += 4) {
      const d = (Math.abs(da[i] - db[i]) + Math.abs(da[i + 1] - db[i + 1]) + Math.abs(da[i + 2] - db[i + 2])) / 3
      sum += d
      if (d > max) max = d
      if (d > 24) big++
    }
    return { mad: sum / (da.length / 4), bigPct: (100 * big) / (da.length / 4), max }
  }
  const sp = diff(px(b)), off = diff(px(o))
  return { cache: glowCacheSize(), bakes: glowStats.bakes - bakes0, w: a.width, h: a.height, gates: w.gates.length, pits: w.pits.length, state: w.state, mad: sp.mad, bigPct: sp.bigPct, maxD: sp.max, madNoGlow: off.mad,
    legacy: opts.png ? a.toDataURL('image/png') : '', sprites: opts.png ? b.toDataURL('image/png') : '' }
}

// the frame's static layer: everything drawn before the dashes; nothing in it moves (crash shake moves the whole canvas)
function drawStatic(ctx: CanvasRenderingContext2D) {
  // backdrop: dark field with a soft depth gradient (deepest at the horizon)
  const grad = ctx.createLinearGradient(0, HORIZON_Y, 0, VH)
  grad.addColorStop(0, '#070417')
  grad.addColorStop(1, BG)
  ctx.fillStyle = grad
  ctx.fillRect(-14, -14, VW + 28, VH + 28) // oversized so crash-shake leaves no edge smear
  ctx.fillStyle = BG
  ctx.fillRect(-14, -14, VW + 28, HORIZON_Y + 14) // pure-black sky → the plane reads as a floor

  // faint element wash down each lane corridor (teaches lane = element at rest)
  for (let i = 0; i < LANES; i++) {
    ctx.fillStyle = ELEMENTS[i].base
    ctx.globalAlpha = 0.06
    ctx.beginPath()
    ctx.moveTo(screenX(i - 0.5, 1), screenY(1))
    ctx.lineTo(screenX(i - 0.5, 0), screenY(0))
    ctx.lineTo(screenX(i + 0.5, 0), screenY(0))
    ctx.lineTo(screenX(i + 0.5, 1), screenY(1))
    ctx.closePath()
    ctx.fill()
  }
  ctx.globalAlpha = 1

  // horizon glow line
  ctx.strokeStyle = ATHER
  ctx.globalAlpha = 0.32
  ctx.lineWidth = 1.5
  gSeg(ctx, 0, HORIZON_Y, VW, HORIZON_Y, 14, ATHER)
  ctx.globalAlpha = 1

  // lane dividers converging to the vanish point
  for (let b = 0; b <= LANES; b++) {
    const laneF = b - 0.5
    ctx.strokeStyle = ATHER
    ctx.globalAlpha = 0.2
    ctx.lineWidth = 1.1
    gSeg(ctx, screenX(laneF, 1), screenY(1), screenX(laneF, 0), screenY(0), 7, ATHER)
  }
  ctx.globalAlpha = 1

}
let staticCache: { key: string; c: HTMLCanvasElement } | null = null
function staticLayer(dpr: number): HTMLCanvasElement {
  const key = `${dpr}|${glowMode.soft}`
  if (staticCache && staticCache.key === key) return staticCache.c
  const c = document.createElement('canvas')
  c.width = Math.round((VW + 28) * dpr)
  c.height = Math.round((VH + 28) * dpr)
  const g = c.getContext('2d', glowMode.soft ? { willReadFrequently: true } : undefined)!
  g.setTransform(dpr, 0, 0, dpr, 14 * dpr, 14 * dpr) // logical (-14,-14) = the layer's corner, as the oversized fills expect
  g.lineCap = 'round'
  g.lineJoin = 'round'
  drawStatic(g)
  staticCache = { key, c }
  return c
}

// ── glow ops (M483): legacy = the old per-op shadowBlur; default = a cached glow sprite, then the shape with no shadow
let DPR = 1
let backingCap = BACKING_MAX_DPR // M483 s2: ?dprcap=off lifts it (perf A/B only)
const POP_FONT = (px: number) => `bold ${px}px ui-monospace, monospace`
function gSeg(ctx: CanvasRenderingContext2D, x0: number, y0: number, x1: number, y1: number, blur: number, color: string) {
  if (glowMode.legacy) { ctx.shadowBlur = blur; ctx.shadowColor = color; seg(ctx, x0, y0, x1, y1); ctx.shadowBlur = 0; return }
  haloSeg(ctx, DPR, x0, y0, x1, y1, ctx.lineWidth, blur, color, ctx.strokeStyle as string)
  seg(ctx, x0, y0, x1, y1)
}
function gRect(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, blur: number, color: string) {
  if (glowMode.legacy) { ctx.shadowBlur = blur; ctx.shadowColor = color; ctx.strokeRect(x, y, w, h); ctx.shadowBlur = 0; return }
  haloRect(ctx, DPR, x, y, w, h, ctx.lineWidth, blur, color, ctx.strokeStyle as string)
  ctx.strokeRect(x, y, w, h)
}
function gDot(ctx: CanvasRenderingContext2D, x: number, y: number, r: number, blur: number, color: string) {
  if (glowMode.legacy) { ctx.shadowBlur = blur; ctx.shadowColor = color; dot(ctx, x, y, r); ctx.shadowBlur = 0; return }
  haloDot(ctx, DPR, x, y, r, blur, color, ctx.fillStyle as string)
  dot(ctx, x, y, r)
}
function gRing(ctx: CanvasRenderingContext2D, x: number, y: number, r: number, blur: number, color: string) {
  const ring = () => { ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.stroke() }
  if (glowMode.legacy) { ctx.shadowBlur = blur; ctx.shadowColor = color; ring(); ctx.shadowBlur = 0; return }
  haloRing(ctx, DPR, x, y, r, ctx.lineWidth, blur, color, ctx.strokeStyle as string)
  ring()
}
function gText(ctx: CanvasRenderingContext2D, text: string, x: number, y: number, px: number, blur: number, color: string) {
  if (glowMode.legacy) { ctx.shadowBlur = blur; ctx.shadowColor = color; ctx.fillText(text, x, y); ctx.shadowBlur = 0; return }
  haloText(ctx, DPR, text, x, y, px, POP_FONT, blur, color, ctx.fillStyle as string)
  ctx.fillText(text, x, y)
}

function seg(ctx: CanvasRenderingContext2D, x0: number, y0: number, x1: number, y1: number) {
  ctx.beginPath(); ctx.moveTo(x0, y0); ctx.lineTo(x1, y1); ctx.stroke()
}
function dot(ctx: CanvasRenderingContext2D, x: number, y: number, r: number) {
  ctx.beginPath(); ctx.arc(x, y, Math.max(0.5, r), 0, Math.PI * 2); ctx.fill()
}
