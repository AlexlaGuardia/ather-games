'use client'

// DEWDROP — a wild Dewbear loose in the collar-Moglins' burrow-warren. Hoover the dewdrops,
// dodge the four Moglins (Burr/Bramble/Nettle/Hemlock), grab a wildbloom to snap their collars
// and send them deflating home. Clear the warren to win. Canon: CANON/game/dewbear-maze.md.
// Touch joystick / WASD / arrows. Phosphor-glow maze. Sim in lib/dewdrop.ts.

import { useCallback, useEffect, useRef, useState } from 'react'
import ArcadeCabinet from '../_components/ArcadeCabinet'
import ArcadeControls from '../_components/ArcadeControls'
import DeskPhone from '../_components/DeskPhone'
import { fmtScore } from '@/lib/arcade/format'
import { useNoScroll } from '@/lib/arcade/useNoScroll'
import { screenMaxW, deckMaxW, cabinetMaxW, DPAD_RESERVE, canvasDpr } from '@/lib/arcade/fit'
import { dailySeed, loadDailyBest, saveDailyBest, dailyShare, copyShare } from '@/lib/arcade/daily'
import { DailyNo } from '@/lib/arcade/DailyNo'
import { settleRunBest } from '@/lib/arcade/endless-best' // M495: only an endless run raises the endless best
import DailyLeaderboard from '../_components/DailyLeaderboard'
import { fetchDailyBoard, type LbEntry } from '@/lib/arcade/leaderboard'
import { StartButton, useStartKey } from '../_components/ArcadeStart'
import {
  makeWorld,
  nextLevel,
  MAZES,
  steer,
  tick,
  loadBest,
  saveBest,
  COLS,
  ROWS,
  START_LIVES,
  RESPAWN_HOLD,
  LEVEL_HOLD,
  CORNER_TOL,
  MOGLIN_COLOR,
  DEWBEAR_COLOR,
  type World,
  type Ghost,
  type Dir,
} from './lib/dewdrop'
import { sfx } from './lib/sfx'
import { DEWDROP_LEVEL_LABEL, dewdropLevelBanner } from '@/lib/arcade/lines-1207a' // lark 12-07a §1 (signed)
import { isNewBest } from '@/lib/arcade/sfx-takes'
import { wearingOff, isCombo } from '@/lib/arcade/sfx-cues'

const BLOOM_ENDING = 1.5 // M494 s3b: seconds of wildbloom left when the bloom-ending cue fires (the Moglins are about to recover)

const TILE = 26 // bigger cells (smaller 15×17 grid still fills ~390px wide on a phone)
const VW = COLS * TILE // 15 × 26 = 390
const VH = ROWS * TILE // 17 × 26 = 442
const BG = '#05060f'
const WALL = '#1b3a5e' // burrow wall (dim phosphor blue)
const WALL_GLOW = '#2f6fa8'
const DEW = '#cdeff7' // dewdrop
const BLOOM = '#7fffc0' // wildbloom (wild Ather = green-cyan)
const FRIGHT = '#5b6fd8' // a deflated Moglin (worried pale blue)
const ACCENT = '#37d4e6'
const JOY_R = 56
const CAUGHT = '#ff5d6e' // the life-lost beat (a catch flash; no Moglin owns it)
const reducedMotion = () => typeof window !== 'undefined' && !!window.matchMedia?.('(prefers-reduced-motion: reduce)').matches

type Phase = 'ready' | 'playing' | 'dead' | 'won'

// keyboard → cardinal. Held keys are tracked in press order (most-recent wins) instead of summed
// into a vector, so a perpendicular turn while holding a key registers instead of losing a tie.
const KEY_DIR: Record<string, Dir> = {
  arrowleft: 'left', a: 'left', arrowright: 'right', d: 'right',
  arrowup: 'up', w: 'up', arrowdown: 'down', s: 'down',
}

export default function DewdropPage() {
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const worldRef = useRef<World | null>(null)
  const seedRef = useRef(1)
  // M467 s2: the deck D-pad direction currently HELD (null = released); the screen stays a neutral display.
  const deck = useRef<Dir | null>(null)
  // a press that is released before the next frame still counts for one frame (= one tile), so a quick tap moves
  const tapDir = useRef<Dir | null>(null)
  // kept inert so the canvas render's floating-stick block stays hidden (steering is the deck now).
  const joy = useRef({ active: false, baseX: 0, baseY: 0, curX: 0, curY: 0, pid: -1 })
  // held direction keys in press order, most-recent LAST (last-key-wins, like a real stick).
  // Summing keys into a vector made two held keys a permanent tie that horizontal always won,
  // so ↑/↓ were eaten while a ←/→ was held — turns felt impossible. This fixes that.
  const heldDirs = useRef<Dir[]>([])
  const syncT = useRef(0)

  const [phase, setPhase] = useState<Phase>('ready')
  // M494 s4c: the quiet attract loop on the title (ready card) only (yay row or ?take=, else nothing); a `start` stops it
  useEffect(() => (phase === 'ready' ? sfx.armLoop('attract') : undefined), [phase])
  const [score, setScore] = useState(0)
  const [lives, setLives] = useState(START_LIVES)
  const [best, setBest] = useState(0)
  const [newBest, setNewBest] = useState(false)
  const [muted, setMuted] = useState(false)
  const [mode, setMode] = useState<'endless' | 'daily'>('endless')
  const modeRef = useRef(mode); modeRef.current = mode
  const [dailyBest, setDailyBest] = useState(0)
  const [shared, setShared] = useState(false)
  const [paused, setPaused] = useState(false) // Esc / P, or the window losing focus mid-run
  const pausedRef = useRef(false); pausedRef.current = paused
  const [leader, setLeader] = useState<{ number: number; top: LbEntry } | null>(null)
  const overAtRef = useRef(0) // when the over card appeared (Enter restart waits 350 ms)
  // M478: the respawn hold is the life-lost beat (canvas flash/fade at the caught spot + a lives pip dropping)
  const [holding, setHolding] = useState(false)
  const holdingRef = useRef(false)
  // M467 s3: levels. Clearing a warren loads the next (score + lives carry); the HUD shows the level
  const [level, setLevel] = useState(1)

  useNoScroll()

  const boot = useCallback(() => {
    // daily = the same warren for everyone today (deterministic seed); endless = fresh each run.
    let seed: number
    if (modeRef.current === 'daily') seed = dailySeed()
    else { seedRef.current = (seedRef.current * 1103515245 + 12345) >>> 0; seed = seedRef.current ^ (Date.now() >>> 0) }
    worldRef.current = makeWorld(seed)
    deck.current = null
    tapDir.current = null
    heldDirs.current.length = 0
    setScore(0); setLives(START_LIVES); setLevel(1); setNewBest(false); setShared(false); setPaused(false)
    holdingRef.current = false; setHolding(false)
    setPhase('ready')
  }, [])

  useEffect(() => {
    seedRef.current = Date.now() >>> 0
    boot()
    setMuted(sfx.isMuted())
    setBest(loadBest())
    setDailyBest(loadDailyBest('dewdrop'))
  }, [boot])

  // the ready card shows today's Daily leader (both modes): refetch each time we're back at ready
  useEffect(() => {
    if (phase !== 'ready') return
    let live = true
    fetchDailyBoard('dewdrop').then((b) => {
      if (live) setLeader(b && b.top.length ? { number: b.number, top: b.top[0] } : null)
    })
    return () => { live = false }
  }, [phase])

  const pickMode = (m: 'endless' | 'daily') => {
    if (m === modeRef.current) return
    sfx.ensure(); sfx.play('select') // M494 s3b: the title's mode chip; silent until its row is yay
    modeRef.current = m
    setMode(m)
    boot()
  }

  const doShare = async () => {
    if (await copyShare(dailyShare('Dewdrop', score))) {
      setShared(true)
      setTimeout(() => setShared(false), 1600)
    }
  }

  useEffect(() => {
    const arr = heldDirs.current
    const down = (e: KeyboardEvent) => {
      const d = KEY_DIR[e.key.toLowerCase()]
      if (!d || e.repeat) return // ignore key-repeat so an older held key can't steal "most recent"
      e.preventDefault()
      const i = arr.indexOf(d); if (i >= 0) arr.splice(i, 1)
      arr.push(d) // freshest press wins; direction only STEERS now — START owns launching the run
      tapDir.current = d
    }
    const up = (e: KeyboardEvent) => {
      const d = KEY_DIR[e.key.toLowerCase()]
      if (!d) return
      const i = arr.indexOf(d); if (i >= 0) arr.splice(i, 1)
    }
    // keys released while the window is unfocused never send keyup: drop every hold on blur
    const drop = () => { arr.length = 0; deck.current = null; tapDir.current = null }
    window.addEventListener('keydown', down)
    window.addEventListener('keyup', up)
    window.addEventListener('blur', drop)
    return () => { window.removeEventListener('keydown', down); window.removeEventListener('keyup', up); window.removeEventListener('blur', drop) }
  }, [])

  // M467 s2: FULL control, no auto-run. Each frame the sim gets the direction held RIGHT NOW: the last
  // key pressed that is still down, else the held D-pad direction, else a tap from this frame, else
  // nothing (the Dewbear finishes its tile and stands still).
  const applyHeading = () => {
    const w = worldRef.current
    if (!w) return
    const arr = heldDirs.current
    steer(w, arr.length ? arr[arr.length - 1] : deck.current ?? tapDir.current)
    tapDir.current = null
  }

  // probe for the prod check (m467-dewdrop-check): where the Dewbear is + the cornering tolerance
  useEffect(() => {
    ;(window as unknown as { __dewdrop?: unknown }).__dewdrop = {
      pos: () => { const w = worldRef.current; return w ? { x: w.px, y: w.py, dir: w.dir, held: w.held, state: w.state, hold: w.holdT, level: w.level } : null },
      tol: CORNER_TOL,
      // M467 s3 (m467-s3-levels-check): the whole board for the scripted bot + the warrens for the level-1 pin
      state: () => { const w = worldRef.current; return w ? { grid: w.grid.slice(), px: w.px, py: w.py, dir: w.dir, frightT: w.frightT, level: w.level, motesLeft: w.motesLeft, lives: w.lives, score: w.score, holdT: w.holdT, state: w.state, tune: w.tune, ghosts: w.ghosts.map((g) => ({ x: g.x, y: g.y, mode: g.mode })) } : null },
      mazes: MAZES.map((m) => m.join('/')),
    }
  }, [])

  // ── render + sim loop ─────────────────────────────────────────────────────────
  useEffect(() => {
    let raf = 0
    let last = 0
    const draw = (ts: number) => {
      raf = requestAnimationFrame(draw)
      const canvas = canvasRef.current
      const w = worldRef.current
      if (!canvas || !w) return
      const dt = last ? Math.min(0.05, (ts - last) / 1000) : 0
      last = ts

      if (w.state === 'playing' && pausedRef.current) {
        // paused: the warren holds still (no tick), the frame still draws
      } else if (w.state === 'playing') {
        applyHeading()
        const fright0 = w.frightT
        const ev = tick(w, dt)
        if (ev.bloom) sfx.play('bloom')
        else if (ev.mote) sfx.play('drop')
        if (ev.eatGhost) sfx.play('pop')
        // M494 s3b: the 2nd+ Moglin of one bloom (combo) and the bloom's last seconds (bloom-ending); silent until their rows are yay
        if (isCombo(!!ev.eatGhost, w.combo)) sfx.play('combo')
        if (!ev.death && wearingOff(fright0, w.frightT, BLOOM_ENDING)) sfx.play('bloom-ending')
        if (ev.death) { sfx.play('caught'); setLives(w.lives) }
        if (ev.won) { sfx.play('won'); nextLevel(w); setLevel(w.level); setScore(w.score) } // M467 s3: the next warren
        if ((w.state as string) === 'dead') {
          // M494 s3b: the end screen's over + (a beaten best) best cues; both silent until their rows are yay
          const prevBest = modeRef.current === 'daily' ? loadDailyBest('dewdrop') : loadBest()
          window.setTimeout(() => sfx.play('over'), 420)
          if (isNewBest(w.score, prevBest)) window.setTimeout(() => sfx.play('best'), 900)
          const rb = settleRunBest(modeRef.current, 'dewdrop', w.score, { load: loadBest, save: saveBest })
          setBest(rb.best); setNewBest(rb.isBest)
          if (rb.daily !== null) setDailyBest(rb.daily)
          setScore(w.score)
          overAtRef.current = performance.now()
          setPhase((w.state as string) === 'won' ? 'won' : 'dead')
        }
        syncT.current += dt
        if (syncT.current >= 0.1) { syncT.current = 0; setScore(w.score) }
      }
      const h = w.state === 'playing' && w.holdT > 0 && !!w.caughtAt // a lost life's hold (a level's hold has no caught spot)
      if (h !== holdingRef.current) { holdingRef.current = h; setHolding(h) }
      const rm = reducedMotion()
      const hold = h ? (rm ? 'static' : 'motion') : '0'
      if (canvas.dataset.hold !== hold) canvas.dataset.hold = hold // probe for the prod check
      render(canvas, w, ts, joy.current, rm)
    }
    raf = requestAnimationFrame(draw)
    return () => cancelAnimationFrame(raf)
  }, [phase])

  // START owns launching the run (flip ready → playing WITHOUT committing a heading — the bear waits
  // at spawn so you can read the board; your first direction then steers). Decoupled from movement.
  const start = useCallback(() => {
    const w = worldRef.current
    if (!w || w.state !== 'ready') return
    sfx.ensure()
    sfx.play('start') // M494 s3b: silent until its row is yay
    tapDir.current = null // a direction pressed on the ready card does not leak into the first frame
    w.state = 'playing'
    setPhase('playing')
  }, [])
  useStartKey(start, phase === 'ready') // Enter / Space also start

  // ── input ── the cabinet deck D-pad (screen is a neutral display) ──
  // M467 s2: HOLD a direction to move, let go to stop (Alex 12-06: no auto-run). A held turn is buffered
  // until the next opening, and one pressed just past a junction still takes it (sim CORNER_TOL).
  const deckDir = useCallback((id: string) => {
    sfx.ensure()
    if (id !== 'up' && id !== 'down' && id !== 'left' && id !== 'right') return
    deck.current = id // direction only STEERS; START launches (tap the START button)
    tapDir.current = id
  }, [])
  const deckUp = useCallback((id: string) => {
    if (deck.current === id) deck.current = null
  }, [])

  const restart = useCallback(() => { sfx.ensure(); boot() }, [boot])

  // over card: Enter / Space = back to the burrow (not while typing a board name)
  useEffect(() => {
    if (phase !== 'dead' && phase !== 'won') return
    const h = (e: KeyboardEvent) => {
      if (e.key !== 'Enter' && e.key !== ' ' && e.code !== 'Space') return
      if (e.repeat || performance.now() - overAtRef.current < 350) return
      const tag = (e.target as HTMLElement | null)?.tagName
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'BUTTON') return
      e.preventDefault()
      restart()
    }
    window.addEventListener('keydown', h)
    return () => window.removeEventListener('keydown', h)
  }, [phase, restart])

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
  const toggleMute = () => { sfx.ensure(); const m = !sfx.isMuted(); sfx.setMuted(m); setMuted(m) }

  return (
    <ArcadeCabinet gameId="dewdrop" wall={1} maxWidth={cabinetMaxW(VW, VH, DPAD_RESERVE)}>
      <div className="w-full flex items-center justify-between mb-3" style={{ maxWidth: cabinetMaxW(VW, VH, DPAD_RESERVE) }}>
        <span aria-hidden className="w-10" />
        <div className="text-center">
          {/* M462: the title is the cabinet MARQUEE now (ArcadeCabinet) */}
          <div className="gx-label text-[9px] text-[#7fd8e6]/40 mt-0.5">gobble the dew · dodge the collar</div>
        </div>
        <button aria-label={muted ? 'turn sound on' : 'turn sound off'} onClick={toggleMute} className="text-[10px] tracking-[0.2em] uppercase text-[#37e6ff]/50 hover:text-[#37e6ff] font-mono w-10 text-right">{muted ? 'muted' : 'sound'}</button>
      </div>

      {/* score + lives */}
      <div className="w-full mb-2 flex items-center gap-3 font-mono" style={{ maxWidth: cabinetMaxW(VW, VH, DPAD_RESERVE) }}>
        <span className="gx-label text-[10px]" style={{ color: ACCENT }}>dew</span>
        <span data-score className="gx-label text-[10px] text-[#e8feff] tabular-nums">{fmtScore(score)}</span>
        <span data-level className="gx-label text-[10px] tabular-nums ml-3" style={{ color: ACCENT }}>{DEWDROP_LEVEL_LABEL} <span className="text-[#e8feff]">{level}</span></span>
        <span data-lives className="gx-label text-[10px] tracking-wider ml-auto flex items-center gap-1">
          {Array.from({ length: Math.max(0, lives) }).map((_, i) => (
            <span key={i} className="inline-block w-2.5 h-2.5 rounded-full" style={{ background: DEWBEAR_COLOR, boxShadow: `0 0 6px ${DEWBEAR_COLOR}` }} />
          ))}
          {holding && (
            // the life just lost: drops and fades over the hold; reduced motion = a static hollow pip
            <span data-life-lost className="dd-life-lost inline-block w-2.5 h-2.5 rounded-full" style={{ borderColor: DEWBEAR_COLOR, ['--dd-hold' as string]: `${RESPAWN_HOLD}s` } as React.CSSProperties} />
          )}
        </span>
      </div>

      <div className="gx-chrome relative w-full" style={{ maxWidth: screenMaxW(VW, VH, DPAD_RESERVE), aspectRatio: `${VW} / ${VH}`, ['--gx-accent' as string]: ACCENT } as React.CSSProperties}>
        <canvas
          ref={canvasRef}
          className="w-full h-full block touch-none rounded-md"
        />

        {phase === 'playing' && paused && (
          <div data-pause className="absolute inset-0 flex flex-col items-center justify-center gap-3 rounded-md bg-[#05060f]/72 text-center">
            <div className="gx-title text-lg tracking-[0.3em] uppercase" style={{ color: ACCENT, textShadow: `0 0 14px ${ACCENT}` }}>paused</div>
            <button data-pause-resume autoFocus onClick={() => setPaused(false)} className="gx-label text-[11px] text-[#05060f] hover:brightness-110 px-5 py-2 rounded-[2px]" style={{ background: ACCENT, boxShadow: `0 0 18px ${ACCENT}80` }}>
              resume
            </button>
            <span className="text-[9px] font-mono tracking-[0.18em] uppercase" style={{ color: `${ACCENT}80` }}>Esc · P</span>
          </div>
        )}

        {phase === 'ready' && (
          <div className="pointer-events-none absolute inset-0 isolate overflow-hidden flex flex-col items-center justify-center gap-3 rounded-md text-center px-6">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src="/dewdrop/card.webp" alt="" aria-hidden="true" className="absolute inset-0 -z-10 h-full w-full object-cover opacity-[0.45]" />
            <div className="absolute inset-0 -z-10 bg-[#05060f]/70" />
            <div className="gx-title text-2xl tracking-[0.3em] uppercase" style={{ color: ACCENT, textShadow: `0 0 18px ${ACCENT}` }}>Dewdrop</div>
            <p className="text-[11px] leading-relaxed text-[#9fd6e0]/80 max-w-[280px]">
              a wild Dewbear in the Moglins&apos; burrow. gobble the dewdrops, slip the four collar-Moglins. grab a wildbloom and their collars snap. they deflate and flee, so chase them down. clear the warren.
            </p>
            <div className="pointer-events-auto flex gap-1.5 text-[10px] font-mono tracking-wider">
              {(['endless', 'daily'] as const).map((m) => (
                <button key={m} onClick={() => pickMode(m)}
                  className={`px-3 py-1.5 rounded-sm border transition-colors ${mode === m ? 'text-[#05060f] bg-[#37d4e6] border-[#37d4e6]' : 'text-[#37d4e6]/55 border-[#37d4e6]/25 hover:text-[#37d4e6]'}`}>
                  {m === 'daily' ? <>daily #<DailyNo /></> : m}
                </button>
              ))}
            </div>
            {mode === 'daily' && <div className="text-[9px] font-mono text-[#7fd8e6]/45 tracking-wider -mt-1">the same warren for everyone today</div>}
            <div className="flex flex-col items-center gap-0.5 text-[10px] font-mono tracking-wider">
              <span data-ready-best className="text-[#e8feff]/80">best {fmtScore(mode === 'daily' ? dailyBest : best)}</span>
              {leader && (
                <span data-ready-leader className="text-[#7fd8e6]/60">
                  daily board · #{leader.number} · 1. <span style={{ color: ACCENT }}>{leader.top.name}</span> {fmtScore(leader.top.score)}
                </span>
              )}
            </div>
            <div className="mt-1"><StartButton accent={ACCENT} onStart={start} hint={<DeskPhone desk="or press Enter · then hold W A S D to roam" phone="then hold the pad to roam" />} /></div>
          </div>
        )}

        {(phase === 'dead' || phase === 'won') && (
          <div className="absolute inset-0 overflow-y-auto bg-[#05060f]/78 rounded-md">
           <div className="min-h-full flex flex-col items-center justify-center gap-2 text-center px-6 py-4">
            <div className="gx-title text-lg tracking-[0.3em] uppercase" style={{ color: phase === 'won' ? BLOOM : '#e89a6b', textShadow: `0 0 14px ${phase === 'won' ? BLOOM : '#e89a6b'}` }}>
              {phase === 'won' ? 'Warren Cleared' : 'Collared'}
            </div>
            <div className="gx-value font-mono text-[#e8feff] text-3xl leading-none tabular-nums" style={{ textShadow: `0 0 12px ${ACCENT}80` }}>{fmtScore(score)}</div>
            {mode === 'daily'
              ? <div className="gx-label text-[10px] font-mono tracking-wider" style={{ color: ACCENT }}>daily #<DailyNo /> · today&apos;s best {fmtScore(dailyBest)}{score >= dailyBest && score > 0 ? ' ✦' : ''}</div>
              : newBest
                ? <div className="gx-label text-[10px] font-mono tracking-wider" style={{ color: ACCENT }}>✦ new best</div>
                : best > 0 && <div className="gx-label text-[10px] font-mono text-[#7fd8e6]/45 tracking-wider">best {fmtScore(best)}</div>}
            <p className="text-[10px] leading-relaxed text-[#9fd6e0]/70 max-w-[250px] italic mt-0.5">
              {phase === 'won' ? 'every dewdrop gathered, every collar snapped. the warren is quiet.' : 'a collar finds your neck. wriggle free and try the warren again.'}
            </p>
            <button onClick={restart} className="gx-label text-[11px] text-[#05060f] hover:brightness-110 px-5 py-2 rounded-[2px] mt-1" style={{ background: ACCENT, boxShadow: `0 0 18px ${ACCENT}80` }}>back to the burrow →</button>
            {mode === 'daily' && (
              <button onClick={doShare} className="gx-label text-[10px] tracking-wider px-4 py-1.5 rounded-[2px] border transition-colors" style={{ color: ACCENT, borderColor: `${ACCENT}55` }}>
                {shared ? 'copied ✓' : 'share result'}
              </button>
            )}
            {mode === 'daily' && <DailyLeaderboard gameId="dewdrop" accent={ACCENT} score={score} className="mt-1.5" />}
           </div>
          </div>
        )}
      </div>

      {/* the cabinet control deck — a 4-way D-pad (tap to turn; screen stays a clean display) */}
      <ArcadeControls
        accent={ACCENT}
        maxWidth={deckMaxW}
        dpad
        onPress={deckDir}
        onRelease={deckUp}
        hint="hold the pad to move · grab a wildbloom · clear the dew"
        keyLegend={[{ keys: 'W A S D', label: 'move' }]}
      />
      <style jsx>{`
        .dd-life-lost {
          border: 1.5px solid;
          animation: dd-life-drop var(--dd-hold) ease-in forwards;
        }
        @keyframes dd-life-drop {
          0% { transform: translateY(0) scale(1); opacity: 1; background: #ff5d6e; }
          25% { transform: translateY(0) scale(1.35); opacity: 1; background: #ff5d6e; }
          100% { transform: translateY(12px) scale(0.4); opacity: 0; background: transparent; }
        }
        @media (prefers-reduced-motion: reduce) {
          .dd-life-lost { animation: none; opacity: 0.7; background: transparent; }
        }
      `}</style>
    </ArcadeCabinet>
  )
}

interface Joy { active: boolean; baseX: number; baseY: number; curX: number; curY: number; pid: number }
const sx = (tx: number) => (tx + 0.5) * TILE
const sy = (tyy: number) => (tyy + 0.5) * TILE

// ── rendering ───────────────────────────────────────────────────────────────────
function render(canvas: HTMLCanvasElement, w: World, ts: number, joy: Joy, rm: boolean) {
  const dpr = canvasDpr(canvas.clientWidth, VW, typeof window !== 'undefined' ? window.devicePixelRatio || 1 : 1) // M473: crisp when the desktop cabinet scales the screen up
  if (canvas.width !== VW * dpr || canvas.height !== VH * dpr) {
    canvas.width = VW * dpr
    canvas.height = VH * dpr
  }
  const ctx = canvas.getContext('2d')!
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
  const t = ts / 1000
  ctx.fillStyle = BG
  ctx.fillRect(0, 0, VW, VH)

  // ── burrow walls (phosphor-glow rounded blocks) ───────────────────────────────
  ctx.fillStyle = WALL
  ctx.shadowBlur = 6
  ctx.shadowColor = WALL_GLOW
  for (let y = 0; y < ROWS; y++) {
    for (let x = 0; x < COLS; x++) {
      if (w.grid[y][x] !== '#') continue
      roundRect(ctx, x * TILE + 2, y * TILE + 2, TILE - 4, TILE - 4, 5)
      ctx.fill()
    }
  }
  ctx.shadowBlur = 0

  // ── dewdrops + wildblooms ─────────────────────────────────────────────────────
  for (let y = 0; y < ROWS; y++) {
    for (let x = 0; x < COLS; x++) {
      const c = w.grid[y][x]
      if (c === '.') {
        ctx.fillStyle = DEW
        dot(ctx, sx(x), sy(y), 2)
      } else if (c === 'o') {
        const p = 0.6 + 0.4 * Math.sin(t * 5 + x + y)
        ctx.fillStyle = BLOOM
        ctx.shadowBlur = 12; ctx.shadowColor = BLOOM
        dot(ctx, sx(x), sy(y), 4 + p * 2)
        ctx.shadowBlur = 0
      }
    }
  }

  // ── the four Moglins ──────────────────────────────────────────────────────────
  for (const g of w.ghosts) drawMoglin(ctx, g, w, t)

  // ── the life-lost beat (M478): during the respawn hold the caught spot marks where it happened ──
  const k = w.holdT > 0 ? 1 - w.holdT / RESPAWN_HOLD : 1 // 0 → 1 across the hold
  if (w.holdT > 0 && w.caughtAt) drawCaught(ctx, w.caughtAt, k, rm)
  if (w.holdT > 0 && !w.caughtAt) drawLevelUp(ctx, w.level, w.holdT / LEVEL_HOLD) // M467 s3: a fresh warren's beat

  // ── the Dewbear (round, chomping toward its heading); blinks back in through the hold ──
  if (w.holdT > 0 && !rm) ctx.globalAlpha = Math.floor(k * 12) % 2 ? 0.25 : 1
  drawDewbear(ctx, w, t)
  ctx.globalAlpha = 1

  // ── fright timer pip + touch joystick ─────────────────────────────────────────
  if (w.frightT > 0) {
    ctx.fillStyle = BLOOM
    ctx.globalAlpha = 0.7
    ctx.fillRect(4, VH - 6, (VW - 8) * Math.min(1, w.frightT / w.tune.fright), 3)
    ctx.globalAlpha = 1
  }
  if (joy.active) {
    let dx = joy.curX - joy.baseX, dy = joy.curY - joy.baseY
    const d = Math.hypot(dx, dy)
    if (d > JOY_R) { dx = (dx / d) * JOY_R; dy = (dy / d) * JOY_R }
    ctx.globalAlpha = 0.12; ctx.fillStyle = DEWBEAR_COLOR; dot(ctx, joy.baseX, joy.baseY, JOY_R)
    ctx.globalAlpha = 0.4; ctx.strokeStyle = DEWBEAR_COLOR; ctx.lineWidth = 2; ring(ctx, joy.baseX, joy.baseY, JOY_R)
    ctx.globalAlpha = 0.8; ctx.fillStyle = DEWBEAR_COLOR; dot(ctx, joy.baseX + dx, joy.baseY + dy, 15)
    ctx.globalAlpha = 1
  }
}

// a lost life: a red flash on the warren, then the Dewbear's ghost shrinks and fades at the caught
// spot inside a widening ring; reduced motion = one static dashed ring there for the whole hold.
function drawCaught(ctx: CanvasRenderingContext2D, at: [number, number], k: number, rm: boolean) {
  const x = sx(at[0]), y = sy(at[1])
  const r = TILE * 0.42
  ctx.save()
  if (rm) {
    ctx.globalAlpha = 0.85
    ctx.strokeStyle = CAUGHT
    ctx.lineWidth = 2
    ctx.setLineDash([4, 3])
    ring(ctx, x, y, r * 1.5)
    ctx.restore()
    return
  }
  if (k < 0.2) {
    ctx.globalAlpha = 0.22 * (1 - k / 0.2)
    ctx.fillStyle = CAUGHT
    ctx.fillRect(0, 0, VW, VH)
  }
  ctx.globalAlpha = Math.max(0, 1 - k)
  ctx.fillStyle = DEWBEAR_COLOR
  ctx.shadowBlur = 14; ctx.shadowColor = DEWBEAR_COLOR
  dot(ctx, x, y, Math.max(0.5, r * (1 - k)))
  ctx.shadowBlur = 0
  ctx.strokeStyle = CAUGHT
  ctx.lineWidth = 2.5
  ring(ctx, x, y, r * (1 + 1.8 * k))
  ctx.restore()
}

// M467 s3: the level number over the new warren while it holds still (fades out over the hold)
function drawLevelUp(ctx: CanvasRenderingContext2D, level: number, left: number) {
  ctx.save()
  ctx.globalAlpha = Math.min(1, left * 2)
  ctx.fillStyle = 'rgba(5,6,15,0.72)'
  ctx.fillRect(0, VH / 2 - 26, VW, 52)
  ctx.font = 'bold 22px ui-monospace, monospace'
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle'
  ctx.fillStyle = ACCENT; ctx.shadowBlur = 14; ctx.shadowColor = ACCENT
  ctx.fillText(dewdropLevelBanner(level), VW / 2, VH / 2) // lark 12-07a §1 (signed)
  ctx.restore()
}

function drawDewbear(ctx: CanvasRenderingContext2D, w: World, t: number) {
  const x = sx(w.px), y = sy(w.py)
  const r = TILE * 0.42
  const ang = w.dir === 'up' ? -Math.PI / 2 : w.dir === 'down' ? Math.PI / 2 : w.dir === 'left' ? Math.PI : 0
  ctx.fillStyle = DEWBEAR_COLOR
  ctx.shadowBlur = 12; ctx.shadowColor = DEWBEAR_COLOR
  if (w.dir && w.state === 'playing') {
    // a chomping mouth wedge (pac-style), opening toward the heading
    const mouth = (0.18 + 0.18 * Math.abs(Math.sin(t * 12))) * Math.PI
    ctx.beginPath()
    ctx.moveTo(x, y)
    ctx.arc(x, y, r, ang + mouth, ang - mouth + Math.PI * 2)
    ctx.closePath()
    ctx.fill()
  } else {
    dot(ctx, x, y, r)
  }
  ctx.shadowBlur = 0
  // a tiny eye (dewbear's ugly-cute face), offset perpendicular to the heading
  const ex = x + Math.cos(ang - Math.PI / 2) * r * 0.4
  const ey = y + Math.sin(ang - Math.PI / 2) * r * 0.4 - 2
  ctx.fillStyle = '#0b1622'
  dot(ctx, ex, ey, 1.6)
}

function drawMoglin(ctx: CanvasRenderingContext2D, g: Ghost, w: World, t: number) {
  const x = sx(g.x), y = sy(g.y)
  const r = TILE * 0.42
  const deflated = g.mode === 'frightened'
  const eyesOnly = g.mode === 'eaten'
  if (eyesOnly) {
    // just the collar scurrying home for a fresh spirit
    ctx.fillStyle = '#cfe'
    dot(ctx, x - 3, y, 2); dot(ctx, x + 3, y, 2)
    return
  }
  const body = deflated ? FRIGHT : MOGLIN_COLOR[g.moglin]
  ctx.fillStyle = body
  ctx.shadowBlur = deflated ? 6 : 8
  ctx.shadowColor = body
  // a rounded teddy hump: dome top + a little skirt
  ctx.beginPath()
  ctx.arc(x, y - 1, r, Math.PI, 0)
  ctx.lineTo(x + r, y + r * 0.8)
  // wavy bottom (3 humps) — deflated wobbles more
  const hump = deflated ? 3 : 2
  for (let i = 0; i < 3; i++) ctx.arc(x + r - (i + 0.5) * (2 * r / 3), y + r * 0.8, r / 3, 0, Math.PI, true)
  ctx.lineTo(x - r, y - 1)
  ctx.closePath()
  ctx.fill()
  ctx.shadowBlur = 0
  // round ears
  ctx.fillStyle = body
  dot(ctx, x - r * 0.7, y - r * 0.9, r * 0.28)
  dot(ctx, x + r * 0.7, y - r * 0.9, r * 0.28)
  // Hemlock wears a little top hat (the collector-baron tell)
  if (g.moglin === 'hemlock' && !deflated) {
    ctx.fillStyle = '#15110d'
    ctx.fillRect(x - r * 0.7, y - r * 1.05, r * 1.4, 2)
    ctx.fillRect(x - r * 0.4, y - r * 1.7, r * 0.8, r * 0.7)
  }
  // eyes — worried when deflated
  ctx.fillStyle = deflated ? '#dfe' : '#0b1622'
  const eo = deflated ? 0 : dirEyeOffset(g.dir)
  dot(ctx, x - r * 0.34 + eo, y - r * 0.2, deflated ? 1.4 : 2)
  dot(ctx, x + r * 0.34 + eo, y - r * 0.2, deflated ? 1.4 : 2)
  void w; void t
}

function dirEyeOffset(d: Ghost['dir']): number {
  return d === 'left' ? -1.5 : d === 'right' ? 1.5 : 0
}

function roundRect(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) {
  ctx.beginPath()
  ctx.moveTo(x + r, y)
  ctx.arcTo(x + w, y, x + w, y + h, r)
  ctx.arcTo(x + w, y + h, x, y + h, r)
  ctx.arcTo(x, y + h, x, y, r)
  ctx.arcTo(x, y, x + w, y, r)
  ctx.closePath()
}
function ring(ctx: CanvasRenderingContext2D, x: number, y: number, r: number) {
  ctx.beginPath(); ctx.arc(x, y, Math.max(0.5, r), 0, Math.PI * 2); ctx.stroke()
}
function dot(ctx: CanvasRenderingContext2D, x: number, y: number, r: number) {
  ctx.beginPath(); ctx.arc(x, y, Math.max(0.5, r), 0, Math.PI * 2); ctx.fill()
}
