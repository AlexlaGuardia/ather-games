'use client'

// REKINDLE — route coloured Ather to matching cores, keep colours PURE (two hues
// meeting muddy the flow), spend charge per rotation. The Aeterna network is home:
// each node is a dead machine that unlocks lore when lit. Plus a date-seeded Daily
// Machine and Endless free play (generated boards). Atari vector-glow on canvas.

import { useCallback, useEffect, useRef, useState } from 'react'
import ArcadeCabinet from '../_components/ArcadeCabinet'
import DailyLeaderboard from '../_components/DailyLeaderboard'
import DeskPhone from '../_components/DeskPhone'
import { StartButton, useStartKey } from '../_components/ArcadeStart'
import { dailyNumber } from '@/lib/arcade/daily'
import {
  TEMPLATES,
  type Level,
  type Cell,
  type Hue,
  type Solve,
  scramble,
  solveState,
  stars,
  openSides,
  turn,
  type Turn,
} from './lib/puzzle'
import { HUE, MIX, DARK, BG, BEAD } from './lib/palette'
import { NODES, loadProgress, recordClear, isCleared, type Progress } from './lib/world'
import { genTemplate, dailySeed, dailyKey, type Template } from './lib/generate'
import { WorldMap } from './components/WorldMap'
import { sfx } from './lib/sfx'
import { muddied } from '@/lib/arcade/sfx-cues'
import { useNoScroll } from '@/lib/arcade/useNoScroll'
import { screenMaxW, cabinetMaxW, canvasDpr } from '@/lib/arcade/fit'
import { fmtScore } from '@/lib/arcade/format'

const CELL = 64
const SIDE_DX = [0, 1, 0, -1]
const SIDE_DY = [-1, 0, 1, 0]

type Kind = 'node' | 'daily' | 'endless'

// per-node scramble seeds chosen so every machine is a real puzzle, never a
// near-solved freebie (par 8–14 clockwise-only; 4–8 since M464 counts a turn either
// way, with charge re-derived so a slipping player clears as often as before)
const NODE_SEEDS = [21, 297, 21, 108, 21]

const LONG_PRESS_MS = 420 // M464: touch hold that turns a tile counter-clockwise
const PRESS_SLOP = 12 // px a touch may drift and still count as a tap / hold

export default function RekindlePage() {
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const boardRef = useRef<Level | null>(null)
  const solveRef = useRef<Solve | null>(null)
  const doneRef = useRef(false)
  const flashRef = useRef(0)
  const seedRef = useRef(0)
  const resetRef = useRef(0)
  const endlessRef = useRef(1)

  const [view, setView] = useState<'title' | 'map' | 'play'>('title')
  // M494 s4: the quiet attract loop on the title screen only (yay row or ?take=, else nothing); leaving the title / a `start` stops it
  useEffect(() => (view === 'title' ? sfx.armLoop('attract') : undefined), [view])
  const [pick, setPick] = useState<'network' | 'daily' | 'endless'>('network') // title-screen mode chip
  const [progress, setProgress] = useState<Progress>({})
  const [dailyDone, setDailyDone] = useState(0) // stars on today's daily, 0 = not done
  const [tmpl, setTmpl] = useState<Template | null>(null)
  const [kind, setKind] = useState<Kind>('node')
  const [nodeId, setNodeId] = useState<number | null>(null)
  const [name, setName] = useState('')
  const [used, setUsed] = useState(0)
  const [charge, setCharge] = useState(0)
  const [par, setPar] = useState(0)
  const [won, setWon] = useState(false)
  const [failed, setFailed] = useState(false)
  const [earned, setEarned] = useState(0)
  const [muted, setMuted] = useState(false)

  useNoScroll() // pin to viewport on mobile — no page scroll / iOS bounce

  useEffect(() => {
    setProgress(loadProgress())
    setMuted(sfx.isMuted())
    try {
      setDailyDone(+(localStorage.getItem(`rekindle.daily.${dailyKey(new Date())}`) || 0))
    } catch { /* storage unavailable */ }
  }, [])

  const node = nodeId !== null ? NODES.find((n) => n.id === nodeId) : undefined

  const load = useCallback((template: Template, seed: number) => {
    seedRef.current = seed
    const b = scramble(template, seed)
    boardRef.current = b
    solveRef.current = solveState(b)
    doneRef.current = false
    flashRef.current = 0
    setTmpl(template)
    setName(template.name)
    setCharge(b.charge)
    setPar(b.par)
    setUsed(0)
    setWon(false)
    setFailed(false)
    setEarned(0)
  }, [])

  const openNode = useCallback((level: number) => {
    resetRef.current = 0
    const id = NODES.find((n) => n.level === level)?.id ?? level
    setKind('node')
    setNodeId(id)
    load(TEMPLATES[level], NODE_SEEDS[level] ?? ((level + 1) * 2654435761) >>> 0)
    setView('play')
  }, [load])

  const openDaily = useCallback(() => {
    const s = dailySeed(new Date())
    setKind('daily')
    setNodeId(null)
    load(genTemplate(5, 5, s, 'Daily Machine'), s)
    setView('play')
  }, [load])

  const openEndless = useCallback(() => {
    const s = ((endlessRef.current++ * 2654435761) ^ (boardRef.current ? seedRef.current : 1)) >>> 0
    setKind('endless')
    setNodeId(null)
    load(genTemplate(5, 5, s, 'Endless Machine'), s)
    setView('play')
  }, [load])

  // title START: the chosen mode (network = the level map; daily / endless jump straight into a machine)
  const begin = useCallback(() => {
    sfx.ensure()
    if (pick === 'daily') openDaily()
    else if (pick === 'endless') openEndless()
    else setView('map')
  }, [pick, openDaily, openEndless])
  useStartKey(begin, view === 'title') // Enter / Space on the title

  // ── render loop ────────────────────────────────────────────────────────────
  useEffect(() => {
    let raf = 0
    let last = 0
    const draw = (ts: number) => {
      raf = requestAnimationFrame(draw)
      const canvas = canvasRef.current
      const b = boardRef.current
      const sv = solveRef.current
      if (!canvas || !b || !sv) return
      const dt = last ? Math.min(0.05, (ts - last) / 1000) : 0
      last = ts
      if (flashRef.current > 0) flashRef.current = Math.max(0, flashRef.current - dt / 1.2)
      const dpr = canvasDpr(canvas.clientWidth, b.cols * CELL, typeof window !== 'undefined' ? window.devicePixelRatio || 1 : 1) // M473: crisp when the desktop cabinet scales the screen up
      const W = b.cols * CELL, H = b.rows * CELL
      if (canvas.width !== W * dpr || canvas.height !== H * dpr) {
        canvas.width = W * dpr
        canvas.height = H * dpr
      }
      const ctx = canvas.getContext('2d')!
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
      ctx.fillStyle = BG
      ctx.fillRect(0, 0, W, H)
      ctx.lineCap = 'round'
      ctx.lineJoin = 'round'
      const t = ts / 1000
      for (let r = 0; r < b.rows; r++)
        for (let c = 0; c < b.cols; c++) {
          if (b.grid[r][c].role === 'empty') continue
          drawCell(ctx, b.grid[r][c], r, c, sv, t)
        }
      if (flashRef.current > 0) {
        ctx.save()
        ctx.globalCompositeOperation = 'lighter'
        ctx.globalAlpha = flashRef.current * 0.5
        ctx.fillStyle = '#ffffff'
        ctx.fillRect(0, 0, W, H)
        ctx.restore()
      }
    }
    raf = requestAnimationFrame(draw)
    return () => cancelAnimationFrame(raf)
  }, [])

  // ── interaction ────────────────────────────────────────────────────────────
  // M464: click / tap turns a tile clockwise, right-click / long-press counter-clockwise
  const turnAt = useCallback(
    (clientX: number, clientY: number, dir: Turn) => {
      const b = boardRef.current
      const canvas = canvasRef.current
      if (!b || !canvas || doneRef.current) return
      sfx.ensure()
      const rect = canvas.getBoundingClientRect()
      const col = Math.floor(((clientX - rect.left) / rect.width) * b.cols)
      const row = Math.floor(((clientY - rect.top) / rect.height) * b.rows)
      const cell = b.grid[row]?.[col]
      if (!cell || cell.fixed || cell.role === 'empty') return

      turn(cell, dir)
      sfx.play('rotate')
      const before = solveRef.current
      const sv = solveState(b)
      solveRef.current = sv
      if (before && sv.coresLit.size > before.coresLit.size) sfx.play('connect')
      if (!sv.done && muddied(before?.hue.values() ?? null, sv.hue.values())) sfx.play('mud') // M494 s3: silent until its row is yay

      setUsed((u) => {
        const nextUsed = u + 1
        if (sv.done) {
          doneRef.current = true
          flashRef.current = 1
          const st = stars(nextUsed, b.par, b.charge)
          setEarned(st)
          if (kind === 'node' && nodeId !== null) {
            // M494 s3: a node's FIRST light unlocks its lore on the network; the unlock cue follows the complete chime (silent until yay)
            if (!isCleared(loadProgress(), nodeId)) window.setTimeout(() => sfx.play('unlock'), 700)
            setProgress(recordClear(nodeId, st))
          }
          else if (kind === 'daily') {
            try { localStorage.setItem(`rekindle.daily.${dailyKey(new Date())}`, String(st)) } catch {}
            setDailyDone(st)
          }
          sfx.play('rekindle')
          window.setTimeout(() => sfx.play('complete'), 180)
          setWon(true)
        } else if (nextUsed >= b.charge) {
          doneRef.current = true
          setFailed(true)
          sfx.play('no-charge') // M494 s3: silent until its row is yay
        }
        return nextUsed
      })
    },
    [kind, nodeId],
  )

  // mouse turns on press (left = cw, right = ccw). Touch / pen: a short tap turns cw on
  // release; a hold past LONG_PRESS_MS turns ccw at once and swallows the release, so a
  // long-press never also fires the cw tap. A drag off the press point cancels both.
  const pressRef = useRef<{ id: number; x: number; y: number; timer: number; fired: boolean } | null>(null)
  const clearPress = () => {
    if (pressRef.current) window.clearTimeout(pressRef.current.timer)
    pressRef.current = null
  }
  const onPointerDown = useCallback(
    (e: React.PointerEvent<HTMLCanvasElement>) => {
      if (e.pointerType === 'mouse') {
        if (e.button === 0) turnAt(e.clientX, e.clientY, 1)
        else if (e.button === 2) turnAt(e.clientX, e.clientY, -1)
        return
      }
      clearPress()
      const { clientX: x, clientY: y, pointerId: id } = e
      const press = { id, x, y, fired: false, timer: 0 }
      press.timer = window.setTimeout(() => {
        press.fired = true
        turnAt(x, y, -1)
      }, LONG_PRESS_MS)
      pressRef.current = press
    },
    [turnAt],
  )
  const onPointerUp = useCallback(
    (e: React.PointerEvent<HTMLCanvasElement>) => {
      const press = pressRef.current
      if (!press || press.id !== e.pointerId) return
      clearPress()
      if (!press.fired) turnAt(press.x, press.y, 1)
    },
    [turnAt],
  )
  const onPointerMove = useCallback((e: React.PointerEvent<HTMLCanvasElement>) => {
    const press = pressRef.current
    if (press && press.id === e.pointerId && Math.hypot(e.clientX - press.x, e.clientY - press.y) > PRESS_SLOP) clearPress()
  }, [])
  useEffect(() => clearPress, [])
  // check probe (scripts/m464-ccw-check.mts): a turnable tile's quarter-turns (null = fixed / none)
  useEffect(() => {
    ;(window as unknown as { __rekindle?: unknown }).__rekindle = { rot: (r: number, c: number) => { const x = boardRef.current?.grid[r]?.[c]; return x && !x.fixed ? x.rot : null } }
  }, [])

  const toMap = () => setView('map')
  const reset = () => load(tmpl!, (seedRef.current ^ (++resetRef.current * 40503)) >>> 0)
  const retry = () => load(tmpl!, seedRef.current)
  const toggleMute = () => {
    sfx.ensure()
    const m = !sfx.isMuted()
    sfx.setMuted(m)
    setMuted(m)
  }

  // Enter / Space on the end overlays: won -> next endless machine or back to the network; failed -> try again
  const after = useCallback(() => {
    if (failed) retry()
    else if (kind === 'endless') openEndless()
    else toMap()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [failed, kind, openEndless, tmpl])
  useEffect(() => {
    if (view !== 'play' || !(won || failed)) return
    const h = (e: KeyboardEvent) => {
      const el = e.target as HTMLElement | null
      if (el && (el.tagName === 'INPUT' || el.tagName === 'TEXTAREA' || el.tagName === 'BUTTON')) return // typing a board name / a focused button handles itself
      if (e.key === 'Enter' || e.key === ' ' || e.code === 'Space') { e.preventDefault(); after() }
    }
    window.addEventListener('keydown', h)
    return () => window.removeEventListener('keydown', h)
  }, [after, view, won, failed])

  const remaining = charge - used
  const low = remaining <= Math.max(1, charge - par)
  const aspect = `${tmpl?.cols ?? 5} / ${tmpl?.rows ?? 5}`

  const reward =
    kind === 'node'
      ? node?.lore
      : kind === 'daily'
        ? "Today's machine wakes. The network remembers the date. Come back tomorrow for the next."
        : 'Another machine, pulled whole from the dark. There is no end to them.'

  // ── TITLE VIEW ── (the shared cabinet ready screen: card art, title, one line, mode chips, START)
  if (view === 'title') {
    return (
      <ArcadeCabinet gameId="rekindle" accent="#37e6ff" wall={1} maxWidth={cabinetMaxW(CELL * 5, CELL * 5)}>
        <div className="w-full flex items-center justify-end mb-4" style={{ maxWidth: cabinetMaxW(CELL * 5, CELL * 5) }}>
          <button aria-label={muted ? 'turn sound on' : 'turn sound off'} onClick={toggleMute} className="text-[10px] tracking-[0.2em] uppercase text-[#37e6ff]/50 hover:text-[#37e6ff] font-mono w-10 text-right">
            {muted ? 'muted' : 'sound'}
          </button>
        </div>
        <div className="gx-chrome relative w-full" style={{ maxWidth: screenMaxW(CELL * 5, CELL * 5), aspectRatio: '1 / 1', ['--gx-accent' as string]: '#37e6ff' } as React.CSSProperties}>
          <div data-rk-title className="absolute inset-0 isolate overflow-hidden flex flex-col items-center justify-center gap-3 rounded-md text-center px-6">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src="/rekindle/card.webp" alt="" aria-hidden="true" className="absolute inset-0 -z-10 h-full w-full object-cover opacity-[0.6]" />
            <div className="absolute inset-0 -z-10 bg-[#04040a]/62" />
            <div className="gx-title text-[#37e6ff] text-2xl tracking-[0.3em] uppercase" style={{ textShadow: '0 0 18px #37e6ff' }}>Rekindle</div>
            <p className="text-[11px] leading-relaxed text-[#9fd6e0]/80 max-w-[260px]">
              the machines of Aeterna were left running. relight each one to wake the network.
            </p>
            <div className="gx-label flex items-center gap-1.5 mt-0.5 text-[10px]">
              {(['network', 'daily', 'endless'] as const).map((m) => (
                <button key={m} onClick={() => { if (m !== pick) { sfx.ensure(); sfx.play('select') } setPick(m) }}
                  className={`px-3 py-1.5 rounded-sm border transition-colors ${pick === m ? 'text-[#04040a] bg-[#37e6ff] border-[#37e6ff]' : 'text-[#37e6ff]/55 border-[#37e6ff]/25 hover:text-[#37e6ff]'}`}>
                  {m === 'daily' ? `daily #${dailyNumber()}` : m}
                </button>
              ))}
            </div>
            {pick === 'daily' && dailyDone > 0 && (
              <div className="text-[9px] font-mono tracking-wider -mt-1" style={{ color: '#ffd54a' }}>{'★'.repeat(dailyDone)} cleared today</div>
            )}
            <div className="mt-1"><StartButton accent="#37e6ff" onStart={begin} /></div>
          </div>
          <div className="pointer-events-none absolute inset-0 rounded-md rk-crt" />
        </div>
        <style jsx>{`
          .rk-crt {
            background:
              radial-gradient(ellipse at center, transparent 55%, rgba(0, 0, 0, 0.55) 100%),
              repeating-linear-gradient(0deg, rgba(0, 0, 0, 0) 0px, rgba(0, 0, 0, 0) 2px, rgba(0, 0, 0, 0.18) 3px, rgba(0, 0, 0, 0) 4px);
            mix-blend-mode: multiply;
          }
        `}</style>
      </ArcadeCabinet>
    )
  }

  // ── MAP VIEW ────────────────────────────────────────────────────────────────
  if (view === 'map') {
    return (
      <ArcadeCabinet gameId="rekindle" accent="#37e6ff" wall={1} maxWidth={cabinetMaxW(CELL * 5, CELL * 5)}>
        <div className="w-full flex items-center justify-between mb-6" style={{ maxWidth: cabinetMaxW(CELL * 5, CELL * 5) }}>
          <span aria-hidden className="w-10" />
          <div className="text-center">
            {/* M468: the title is the cabinet MARQUEE now (ArcadeCabinet) */}
            <div className="gx-label text-[9px] text-[#7fd8e6]/40 mt-0.5">the aeterna network</div>
          </div>
          <button aria-label={muted ? 'turn sound on' : 'turn sound off'} onClick={toggleMute} className="text-[10px] tracking-[0.2em] uppercase text-[#37e6ff]/50 hover:text-[#37e6ff] font-mono w-10 text-right">
            {muted ? 'muted' : 'sound'}
          </button>
        </div>

        <WorldMap progress={progress} onPlay={openNode} />

        {/* generated machines */}
        <div className="w-full grid grid-cols-2 gap-3 mt-6" style={{ maxWidth: cabinetMaxW(CELL * 5, CELL * 5) }}>
          <button
            onClick={openDaily}
            className="gx-card is-interactive gx-scan p-3 text-left"
            style={{ ['--gx-accent' as string]: '#ffb24a' } as React.CSSProperties}
          >
            <div className="gx-label text-[#ffb24a] text-[11px]">Daily Machine</div>
            <div className="text-[9px] text-[#7fd8e6]/45 font-mono mt-1">
              {dailyDone ? <span style={{ color: '#ffd54a' }}>{'★'.repeat(dailyDone)} cleared today</span> : 'a new one each day'}
            </div>
          </button>
          <button
            onClick={openEndless}
            className="gx-card is-interactive gx-scan p-3 text-left"
            style={{ ['--gx-accent' as string]: '#37e6ff' } as React.CSSProperties}
          >
            <div className="gx-label text-[#37e6ff] text-[11px]">Endless</div>
            <div className="text-[9px] text-[#7fd8e6]/45 font-mono mt-1">free play · fresh every time</div>
          </button>
        </div>

        <p className="mt-6 text-[10px] text-[#7fd8e6]/30 font-mono tracking-wider text-center max-w-[440px]">
          the machines of Aeterna were left running. relight each one to wake the network.
        </p>
      </ArcadeCabinet>
    )
  }

  // ── PLAY VIEW ───────────────────────────────────────────────────────────────
  return (
    <ArcadeCabinet gameId="rekindle" accent="#37e6ff" wall={1} maxWidth={cabinetMaxW(CELL * 5, CELL * 5)}>
      <div className="w-full flex items-center justify-between mb-4" style={{ maxWidth: cabinetMaxW(CELL * 5, CELL * 5) }}>
        <button onClick={toMap} className="gx-label text-[10px] text-[#37e6ff]/50 hover:text-[#37e6ff]">
          &#8592; network
        </button>
        <div className="text-center">
          <div className="gx-title text-[#37e6ff] text-sm tracking-[0.3em] uppercase" style={{ textShadow: '0 0 8px #37e6ff80' }}>{name}</div>
          <div className="gx-label text-[10px] text-[#7fd8e6]/40 mt-0.5 whitespace-nowrap">
            {kind === 'node' && nodeId !== null ? `node ${nodeId + 1}/${NODES.length}` : kind === 'daily' ? 'daily · ' + dailyKey(new Date()) : 'endless'}
          </div>
        </div>
        <button aria-label={muted ? 'turn sound on' : 'turn sound off'} onClick={toggleMute} className="text-[10px] tracking-[0.2em] uppercase text-[#37e6ff]/50 hover:text-[#37e6ff] font-mono w-10 text-right">
          {muted ? 'muted' : 'sound'}
        </button>
      </div>

      <div className="w-full mb-2 flex items-center gap-3" style={{ maxWidth: cabinetMaxW(CELL * 5, CELL * 5) }}>
        <span className="gx-label text-[9px] text-[#7fd8e6]/40">charge</span>
        <div className="flex-1 h-2 rounded-full bg-white/[0.05] overflow-hidden">
          <div className="h-full rounded-full transition-all duration-150" style={{ width: `${Math.max(0, (remaining / charge) * 100)}%`, background: low ? '#ff5d9e' : '#37e6ff', boxShadow: `0 0 10px ${low ? '#ff5d9e' : '#37e6ff'}` }} />
        </div>
        <span data-rk-charge className="text-[10px] font-mono tabular-nums text-[#7fd8e6]/60 whitespace-nowrap text-right">{fmtScore(remaining)} left · par {fmtScore(par)}</span>
      </div>

      <div className="gx-chrome relative w-full" style={{ maxWidth: screenMaxW(CELL * 5, CELL * 5), aspectRatio: aspect, ['--gx-accent' as string]: '#37e6ff' } as React.CSSProperties}>
        <canvas
          ref={canvasRef}
          onPointerDown={onPointerDown}
          onPointerUp={onPointerUp}
          onPointerMove={onPointerMove}
          onPointerCancel={clearPress}
          onContextMenu={(e) => e.preventDefault()}
          className="w-full h-full block touch-none select-none rounded-md cursor-pointer"
          style={{ WebkitTouchCallout: 'none' } as React.CSSProperties}
        />
        <div className="pointer-events-none absolute inset-0 rounded-md rk-crt" />

        {won && (
          <div className="absolute inset-0 overflow-y-auto bg-[#04040a]/70 rounded-md">
           <div className="min-h-full flex flex-col items-center justify-center gap-2.5 px-5 py-4 text-center">
            <div className="gx-title text-[#54ff9e] text-xl tracking-[0.35em] uppercase" style={{ textShadow: '0 0 16px #54ff9e' }}>Rekindled</div>
            <div className="text-lg tracking-[0.3em]" style={{ color: '#ffd54a', textShadow: '0 0 12px #ffd54a90' }}>
              {'★'.repeat(earned)}<span className="text-white/15">{'★'.repeat(3 - earned)}</span>
            </div>
            <div data-rk-turns className="text-[10px] font-mono tabular-nums text-[#7fd8e6]/60 -mt-1">{fmtScore(used)} turns · par {fmtScore(par)}</div>
            {reward && <p className="text-[11px] leading-relaxed text-[#9fd6e0]/80 italic max-w-[300px]">{reward}</p>}
            <div className="flex gap-2 mt-1">
              {kind === 'endless' && (
                <button onClick={openEndless} className="gx-label text-[11px] text-[#04040a] bg-[#37e6ff] hover:bg-[#7df0ff] px-4 py-2 rounded-[2px]" style={{ boxShadow: '0 0 16px #37e6ff80' }}>
                  new machine →
                </button>
              )}
              <button onClick={toMap} className="gx-label text-[11px] text-[#04040a] bg-[#54ff9e] hover:bg-[#7dffb8] px-5 py-2 rounded-[2px]" style={{ boxShadow: '0 0 18px #54ff9e80' }}>
                ← the network
              </button>
            </div>
            {/* daily score = charge left on the clear (the HUD's "N left"); the board keeps each player's best */}
            {kind === 'daily' && <DailyLeaderboard gameId="rekindle" accent="#37e6ff" score={remaining} className="mt-1.5" />}
           </div>
          </div>
        )}

        {failed && (
          <div className="absolute inset-0 flex flex-col items-center justify-center gap-3 bg-[#04040a]/70 rounded-md">
            <div className="gx-title text-[#ff5d9e] text-lg tracking-[0.3em] uppercase" style={{ textShadow: '0 0 14px #ff5d9e' }}>The dark wins</div>
            <div className="text-[10px] font-mono text-[#7fd8e6]/50">out of charge</div>
            <button onClick={retry} className="gx-label text-[11px] text-[#04040a] bg-[#ff5d9e] hover:bg-[#ff86b4] px-5 py-2 rounded-[2px] mt-1" style={{ boxShadow: '0 0 18px #ff5d9e80' }}>
              try again
            </button>
          </div>
        )}
      </div>

      <div className="w-full flex items-center justify-between gap-4 mt-4" style={{ maxWidth: cabinetMaxW(CELL * 5, CELL * 5) }}>
        <button onClick={reset} className="gx-label text-[10px] text-[#37e6ff]/45 hover:text-[#37e6ff]">reset</button>
        <p className="text-[10px] text-[#7fd8e6]/35 font-mono tracking-wider"><DeskPhone desk="click to turn · right-click to turn back · keep each colour pure" phone="tap to turn · hold to turn back · keep each colour pure" /></p>
      </div>

      <style jsx>{`
        .rk-crt {
          background:
            radial-gradient(ellipse at center, transparent 55%, rgba(0, 0, 0, 0.55) 100%),
            repeating-linear-gradient(0deg, rgba(0, 0, 0, 0) 0px, rgba(0, 0, 0, 0) 2px, rgba(0, 0, 0, 0.18) 3px, rgba(0, 0, 0, 0) 4px);
          animation: rk-flicker 4.5s infinite steps(60);
          mix-blend-mode: multiply;
        }
        @keyframes rk-flicker {
          0%, 97%, 100% { opacity: 1; }
          98% { opacity: 0.92; }
          99% { opacity: 0.97; }
        }
      `}</style>
    </ArcadeCabinet>
  )
}

// ── drawing ───────────────────────────────────────────────────────────────────
function drawCell(ctx: CanvasRenderingContext2D, cell: Cell, r: number, c: number, sv: Solve, t: number) {
  const cx = c * CELL + CELL / 2
  const cy = r * CELL + CELL / 2
  const open = openSides(cell)
  const key = `${r},${c}`
  const powered = sv.powered.has(key)
  const h = sv.hue.get(key)
  const pulse = 0.75 + 0.25 * Math.sin(t * 3 + (r + c) * 0.6)

  const wireColor =
    cell.role === 'source' ? HUE[cell.hue!] : powered ? (h === 'mixed' ? MIX : HUE[h as Hue]) : DARK
  const glow = powered || cell.role === 'source'

  for (let d = 0; d < 4; d++) {
    if (!(open & (1 << d))) continue
    const ex = cx + (SIDE_DX[d] * CELL) / 2
    const ey = cy + (SIDE_DY[d] * CELL) / 2
    if (glow) {
      ctx.strokeStyle = wireColor
      ctx.globalAlpha = 0.2 * pulse
      ctx.lineWidth = 11
      ctx.shadowBlur = 0
      seg(ctx, cx, cy, ex, ey)
    }
    ctx.globalAlpha = 1
    ctx.strokeStyle = wireColor
    ctx.lineWidth = glow ? 3.2 : 2.4
    ctx.shadowBlur = glow ? 12 : 0
    ctx.shadowColor = wireColor
    seg(ctx, cx, cy, ex, ey)
    if (powered && h !== 'mixed' && cell.role !== 'source') {
      const ph = (t * 0.6 + (r * 3 + c) * 0.17) % 1
      ctx.globalAlpha = 1 - ph
      ctx.fillStyle = BEAD
      ctx.shadowBlur = 8
      ctx.shadowColor = BEAD
      dot(ctx, cx + (ex - cx) * ph, cy + (ey - cy) * ph, 2.6)
    }
  }
  ctx.globalAlpha = 1
  ctx.shadowBlur = 0

  if (cell.role === 'wire') {
    ctx.fillStyle = wireColor
    ctx.shadowBlur = glow ? 8 : 0
    ctx.shadowColor = wireColor
    dot(ctx, cx, cy, powered ? 3.4 : 2.6)
  } else if (cell.role === 'source') {
    ctx.fillStyle = HUE[cell.hue!]
    ctx.shadowBlur = 16
    ctx.shadowColor = HUE[cell.hue!]
    diamond(ctx, cx, cy, 9 * (0.9 + 0.1 * pulse))
  } else if (cell.role === 'core') {
    const want = HUE[cell.hue!]
    const litCore = sv.coresLit.has(key)
    ctx.strokeStyle = want
    ctx.lineWidth = litCore ? 3 : 2
    ctx.globalAlpha = litCore ? 1 : 0.4
    ctx.shadowBlur = litCore ? 16 * pulse : 0
    ctx.shadowColor = want
    ring(ctx, cx, cy, litCore ? 11 + pulse * 1.6 : 10)
    if (litCore) {
      ctx.fillStyle = want
      ctx.globalAlpha = 0.18 * pulse
      dot(ctx, cx, cy, 9)
    }
    ctx.globalAlpha = 1
  }
  ctx.shadowBlur = 0
}

function seg(ctx: CanvasRenderingContext2D, x0: number, y0: number, x1: number, y1: number) {
  ctx.beginPath(); ctx.moveTo(x0, y0); ctx.lineTo(x1, y1); ctx.stroke()
}
function dot(ctx: CanvasRenderingContext2D, x: number, y: number, r: number) {
  ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fill()
}
function ring(ctx: CanvasRenderingContext2D, x: number, y: number, r: number) {
  ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.stroke()
}
function diamond(ctx: CanvasRenderingContext2D, x: number, y: number, r: number) {
  ctx.beginPath(); ctx.moveTo(x, y - r); ctx.lineTo(x + r, y); ctx.lineTo(x, y + r); ctx.lineTo(x - r, y); ctx.closePath(); ctx.fill()
}
