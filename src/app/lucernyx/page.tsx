'use client'

// LUCERNYX — the lantern Ancient who keeps the light. A turn-based board of rekindling:
// slide your light diagonally, JUMP an adjacent grey into the empty square beyond and it
// flips to your colour and stays put (you convert material, you never take it). Multi-jump
// flips an arc — the light punches through a line and rekindles every grey it passes. Run a
// piece to the far home rank and it lights a torch + ascends; first to 3 torches wins. The
// Silt warms as you win. You are light (bottom); the Dying (grey) answers. Sim in lib/lucernyx.ts.

import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import ArcadeCabinet from '../_components/ArcadeCabinet'
import { StartButton, useStartKey } from '../_components/ArcadeStart'
import { mulberry32 } from '@/lib/arcade/rng'
import { useNoScroll } from '@/lib/arcade/useNoScroll'
import { screenMaxW, cabinetMaxW } from '@/lib/arcade/fit'
import {
  makeBoard, legalMoves, apply, aiMove, countPieces,
  COLS, ROWS, TORCHES_TO_WIN, idx, rowOf, colOf, homeRank, isDark,
  loadWins, recordResult,
  type Board, type Move, type Owner,
} from './lib/lucernyx'
import { sfx } from './lib/sfx'
import { fmtScore } from '@/lib/arcade/format'

const ATHER = '#37e6ff'
const HOT = '#e8feff'
const GREY = '#7c8696'
const GREY_CORE = '#b9c2cf'
const VIOLET = '#c86bff'
const WARM = '#ffb86b'

const HOP_MS = 150 // a single jump hop
const SLIDE_MS = 190 // a simple slide
const ASCEND_MS = 340 // the torch float-up

interface Anim {
  from: number
  steps: number[] // landing squares in order
  converts: number[] // converts[k] is the grey jumped on hop k (empty for a slide)
  torch: boolean
  owner: Owner
  t0: number
  hopMs: number
  hopsTime: number
  dur: number
}

// static drifting embers (seeded; positions in 0..1 of the board)
const EMBERS = (() => {
  const r = mulberry32(7)
  return Array.from({ length: 24 }, () => ({ x: r(), y: r(), s: 0.6 + r() * 1.6, sp: 0.01 + r() * 0.03, p: r() * 6.28 }))
})()

export default function LucernyxPage() {
  useNoScroll()
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const [board, setBoard] = useState<Board>(() => makeBoard())
  const [sel, setSel] = useState<number | null>(null)
  const [animActive, setAnimActive] = useState(false)
  const [muted, setMuted] = useState(false)
  const [flash, setFlash] = useState<Owner | null>(null)
  // M477: the shared cabinet ready screen (card art, title, one line, START + Enter, best = boards won)
  const [titled, setTitled] = useState(true)
  // M494 s4b: the quiet attract loop on the title card (before the first lantern / Start) only (yay row or ?take=, else nothing); `start` stops it
  useEffect(() => (titled ? sfx.armLoop('attract') : undefined), [titled])
  const [wins, setWins] = useState(0)
  useEffect(() => { setWins(loadWins()) }, [])

  const animRef = useRef<Anim | null>(null)
  const pulseRef = useRef<{ sqs: number[]; t0: number; owner: Owner } | null>(null) // Rekindle Pulse flare FX
  const startMoveRef = useRef<(pre: Board, m: Move) => void>(() => {})
  const boardRef = useRef(board); boardRef.current = board
  const selRef = useRef(sel); selRef.current = sel
  const seedRef = useRef(1)
  const timers = useRef<number[]>([])
  const after = (ms: number, fn: () => void) => { timers.current.push(window.setTimeout(fn, ms)) }
  const clearTimers = () => { timers.current.forEach(clearTimeout); timers.current = [] }

  // moves from the selected square, best per destination + the greys they'd rekindle
  const { targets, hints } = useMemo(() => {
    const targets = new Map<number, Move>()
    const hints = new Set<number>()
    if (sel !== null && board.turn === 'light' && !board.over) {
      for (const m of legalMoves(board, 'light').filter((x) => x.from === sel)) {
        const prev = targets.get(m.to)
        if (!prev || m.converts.length > prev.converts.length) targets.set(m.to, m)
        for (const s of m.converts) hints.add(s)
      }
    }
    return { targets, hints }
  }, [board, sel])
  const targetsRef = useRef(targets); targetsRef.current = targets
  const hintsRef = useRef(hints); hintsRef.current = hints

  const newGame = useCallback(() => {
    clearTimers(); animRef.current = null
    const fresh = makeBoard(); boardRef.current = fresh // sync (see finishMove)
    setAnimActive(false); setFlash(null); setSel(null); setBoard(fresh)
  }, [])

  const finishMove = useCallback((pre: Board, m: Move) => {
    animRef.current = null
    setAnimActive(false)
    const next = apply(pre, m)
    if (next.pulse && next.pulse.length) { pulseRef.current = { sqs: next.pulse, t0: performance.now(), owner: pre.turn }; sfx.play('pulse') }
    boardRef.current = next // SYNC source of truth for the input guard — setBoard only
    //   updates boardRef on the next render, leaving a window where a queued tap reads
    //   the stale pre-move board (still 'your turn') and applies a move to it, erasing
    //   the move you just made (piece home, jump never converts) but using the turn.
    if (m.torch) { setFlash(pre.turn); after(700, () => setFlash(null)) }
    setBoard(next)
    if (next.over) {
      setWins(recordResult(next.winner))
      after(140, () => sfx.play(next.winner === 'grey' ? 'lose' : 'win'))
    } else if (next.turn === 'grey') {
      after(340, () => {
        const mv = aiMove(next, mulberry32((seedRef.current++ * 2654435761) >>> 0))
        if (mv) startMoveRef.current(next, mv)
      })
    }
  }, [])

  const startMove = useCallback((pre: Board, m: Move) => {
    const isJump = m.converts.length > 0
    const hopMs = isJump ? HOP_MS : SLIDE_MS
    const hopsTime = m.path.length * hopMs
    const dur = hopsTime + (m.torch ? ASCEND_MS : 0)
    animRef.current = { from: m.from, steps: m.path, converts: m.converts, torch: m.torch, owner: pre.turn, t0: performance.now(), hopMs, hopsTime, dur }
    setAnimActive(true); setSel(null)
    sfx.ensure()
    // M494 s2: dying / arc / pulse / start have no synth (silent today); each plays its row's take once Alex votes it yay
    if (pre.turn === 'grey') sfx.play('dying')
    if (m.converts.length > 1) sfx.play('arc')
    if (!isJump) sfx.play('slide')
    else m.converts.forEach((_, k) => after((k + 0.5) * hopMs, () => sfx.play('convert')))
    if (m.torch) after(hopsTime, () => sfx.play('torch'))
    after(dur, () => finishMove(pre, m))
  }, [finishMove])
  startMoveRef.current = startMove

  const onClick = useCallback((e: React.PointerEvent<HTMLCanvasElement>) => {
    // guard on the REFS, not React state: a fast double-fire (mobile/remote can emit
    // two pointer events for one tap) slips past the laggy state and starts a second
    // move from the same pre-board.
    if (animRef.current || boardRef.current.over || boardRef.current.turn !== 'light') return
    const b = boardRef.current
    const rect = e.currentTarget.getBoundingClientRect()
    const cell = rect.width / COLS // square cells (canvas aspect is COLS:ROWS)
    const c = Math.floor((e.clientX - rect.left) / cell)
    const r = Math.floor((e.clientY - rect.top) / cell)
    if (r < 0 || r >= ROWS || c < 0 || c >= COLS) return
    const sq = idx(r, c)
    const from = selRef.current
    if (from !== null) {
      // best move (most converts) from the selected square to the tapped one,
      // resolved against the LIVE board so a stale tap can't apply a wrong move
      let mv: Move | null = null
      for (const m of legalMoves(b, 'light')) {
        if (m.from === from && m.to === sq && (!mv || m.converts.length > mv.converts.length)) mv = m
      }
      if (mv) { startMove(b, mv); return }
    }
    const nextSel = b.cells[sq] === 'light' ? (from === sq ? null : sq) : null
    if (nextSel !== null) { sfx.ensure(); sfx.play('select') } // M494 s2b: picking a lantern (no title menu here); silent until yay
    selRef.current = nextSel // sync so a fast select→move tap is reliable
    setSel(nextSel)
  }, [startMove])

  useEffect(() => () => clearTimers(), [])

  // single persistent render loop — reads refs so animation runs between React renders
  useEffect(() => {
    let raf = 0
    const draw = (ts: number) => {
      const cv = canvasRef.current
      raf = requestAnimationFrame(draw) // re-arm FIRST: one bad frame must not freeze the board for the session (M495 s2)
      if (cv) render(cv, boardRef.current, selRef.current, targetsRef.current, hintsRef.current, animRef.current, pulseRef.current, ts)
    }
    raf = requestAnimationFrame(draw)
    return () => cancelAnimationFrame(raf)
  }, [])

  const lt = board.torches.light, gt = board.torches.grey
  const lp = countPieces(board, 'light'), gp = countPieces(board, 'grey')
  const turnLabel = board.over ? 'the board sleeps' : animActive ? '…' : board.turn === 'light' ? 'your move' : 'the Dying stirs'
  const toggleMute = () => { sfx.ensure(); const m = !sfx.isMuted(); sfx.setMuted(m); setMuted(m) }
  const begin = useCallback(() => { sfx.ensure(); sfx.play('start'); setTitled(false) }, [])
  useStartKey(begin, titled) // Enter / Space on the title

  return (
    <ArcadeCabinet gameId="lucernyx" wall={1} maxWidth={cabinetMaxW(440, 440 * ROWS / COLS)}>
      <div className="w-full flex items-center justify-between mb-3" style={{ maxWidth: cabinetMaxW(440, 440 * ROWS / COLS) }}>
        <span aria-hidden className="w-16" />
        <div className="text-center">
          {/* M462: the title is the cabinet MARQUEE now (ArcadeCabinet) */}
          <div className="gx-label text-[9px] text-[#7fd8e6]/40 mt-0.5">keeper of the light</div>
        </div>
        <div className="flex items-center gap-2 w-16 justify-end">
          <button aria-label={muted ? 'turn sound on' : 'turn sound off'} onClick={toggleMute} className="text-[10px] tracking-[0.2em] uppercase text-[#37e6ff]/50 hover:text-[#37e6ff] font-mono">{muted ? 'muted' : 'sound'}</button>
          <button onClick={newGame} className="text-[10px] tracking-[0.2em] uppercase text-[#37e6ff]/50 hover:text-[#37e6ff] font-mono">new</button>
        </div>
      </div>

      <div className="w-full mb-2 flex items-center justify-between font-mono text-[10px]" style={{ maxWidth: cabinetMaxW(440, 440 * ROWS / COLS) }}>
        <Torches who="light" n={lt} pieces={lp} active={board.turn === 'light' && !board.over} flash={flash === 'light'} />
        <span className="gx-label text-[#7fd8e6]/45">{turnLabel}</span>
        <Torches who="grey" n={gt} pieces={gp} active={board.turn === 'grey' && !board.over} flash={flash === 'grey'} />
      </div>

      <div className="gx-chrome relative w-full" style={{ maxWidth: screenMaxW(440, 440 * ROWS / COLS), aspectRatio: `${COLS} / ${ROWS}`, ['--gx-accent' as string]: '#37e6ff' } as React.CSSProperties}>
        <canvas ref={canvasRef} onPointerDown={onClick} className="w-full h-full block touch-none rounded-md cursor-pointer" />
        <div className="pointer-events-none absolute inset-0 rounded-md lx-crt" />

        {titled && (
          <div data-lx-title className="absolute inset-0 isolate overflow-hidden flex flex-col items-center justify-center gap-3 rounded-md text-center px-6">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src="/lucernyx/card.webp" alt="" aria-hidden="true" className="absolute inset-0 -z-10 h-full w-full object-cover opacity-[0.6]" />
            <div className="absolute inset-0 -z-10 bg-[#04040a]/62" />
            <div className="gx-title text-2xl tracking-[0.3em] uppercase" style={{ color: ATHER, textShadow: `0 0 18px ${ATHER}` }}>Lucernyx</div>
            <p className="text-[11px] leading-relaxed text-[#9fd6e0]/80 max-w-[260px]">rekindle the grey, don&apos;t slay it</p>
            <div className="mt-1"><StartButton accent={WARM} onStart={begin} /></div>
            <div data-lx-best className="gx-label text-[10px] font-mono text-[#7fd8e6]/55 tracking-wider">best <span className="text-[#e8feff] tabular-nums">{fmtScore(wins)}</span> {wins === 1 ? 'win' : 'wins'}</div>
          </div>
        )}

        {board.over && (
          <div className="absolute inset-0 flex flex-col items-center justify-center gap-2.5 bg-[#04040a]/78 rounded-md text-center px-6">
            <div className="gx-title text-lg tracking-[0.3em] uppercase" style={{ color: board.winner === 'grey' ? VIOLET : ATHER, textShadow: `0 0 14px ${board.winner === 'grey' ? VIOLET : ATHER}` }}>
              {board.winner === 'light' ? 'The light holds' : board.winner === 'grey' ? 'The grey takes the field' : 'A held breath'}
            </div>
            <p className="text-[11px] leading-relaxed text-[#9fd6e0]/80 italic max-w-[280px]">
              {board.winner === 'light' ? 'Three torches lit. The Silt remembers warmth.'
                : board.winner === 'grey' ? 'The dark drank the lanterns. Kindle again.'
                : 'Neither could light the third. The board sleeps.'}
            </p>
            <button onClick={newGame} className="gx-label text-[11px] text-[#04040a] bg-[#37e6ff] hover:bg-[#7df0ff] px-6 py-2 rounded-[2px] mt-1" style={{ boxShadow: '0 0 18px #37e6ff80' }}>kindle again →</button>
          </div>
        )}
      </div>

      <div className="w-full flex items-center justify-center mt-4" style={{ maxWidth: cabinetMaxW(440, 440 * ROWS / COLS) }}>
        <p className="text-[10px] text-[#7fd8e6]/35 font-mono tracking-wider">slide · jump to rekindle · 3 torches wins</p>
      </div>

      <style jsx>{`
        .lx-crt {
          background:
            radial-gradient(ellipse at center, transparent 62%, rgba(0,0,0,0.45) 100%),
            repeating-linear-gradient(0deg, rgba(0,0,0,0) 0px, rgba(0,0,0,0) 2px, rgba(0,0,0,0.11) 3px, rgba(0,0,0,0) 4px);
          animation: lx-flicker 5s infinite steps(60);
          mix-blend-mode: multiply;
        }
        @keyframes lx-flicker { 0%,97%,100% { opacity: 1; } 98% { opacity: 0.95; } 99% { opacity: 0.98; } }
      `}</style>
    </ArcadeCabinet>
  )
}

function Torches({ who, n, pieces, active, flash }: { who: 'light' | 'grey'; n: number; pieces: number; active: boolean; flash: boolean }) {
  const lit = who === 'light' ? ATHER : VIOLET
  const pips = Array.from({ length: TORCHES_TO_WIN }).map((_, i) => {
    const on = i < n
    const newest = flash && i === n - 1
    return (
      <span key={i} className="w-2.5 h-2.5 rounded-full transition-all" style={{
        background: on ? lit : 'transparent',
        border: `1px solid ${lit}${on ? '' : '55'}`,
        boxShadow: on ? `0 0 ${newest ? 14 : 7}px ${lit}` : 'none',
        transform: newest ? 'scale(1.4)' : 'scale(1)',
      }} />
    )
  })
  return (
    <div className={`flex items-center gap-1.5 ${active ? '' : 'opacity-55'}`}>
      {who === 'grey' && <span className="text-[#7fd8e6]/35 tabular-nums">×{pieces}</span>}
      <div className="flex gap-1">{pips}</div>
      {who === 'light' && <span className="text-[#7fd8e6]/35 tabular-nums">×{pieces}</span>}
    </div>
  )
}

const easeInOut = (x: number) => (x < 0.5 ? 2 * x * x : 1 - Math.pow(-2 * x + 2, 2) / 2)

function render(
  canvas: HTMLCanvasElement, b: Board, sel: number | null,
  targets: Map<number, Move>, hints: Set<number>, anim: Anim | null,
  pulseFx: { sqs: number[]; t0: number; owner: Owner } | null, ts: number,
) {
  const dpr = Math.min(2, typeof window !== 'undefined' ? window.devicePixelRatio || 1 : 1)
  const cw = canvas.clientWidth || 440
  const ch = canvas.clientHeight || 440
  if (canvas.width !== cw * dpr || canvas.height !== ch * dpr) { canvas.width = cw * dpr; canvas.height = ch * dpr }
  const ctx = canvas.getContext('2d')!
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
  const cell = cw / COLS // square cells; canvas aspect is COLS:ROWS so ch === cell*ROWS
  const t = ts / 1000
  const pulse = 0.5 + 0.5 * Math.sin(t * 3)

  const warm = b.torches.light / TORCHES_TO_WIN // the Silt warms as the light wins
  const chill = b.torches.grey / TORCHES_TO_WIN

  // ── backdrop: the dark Silt, warming with the light's torches ──────────────
  ctx.fillStyle = '#04040a'
  ctx.fillRect(0, 0, cw, ch)
  const glow = ctx.createRadialGradient(cw / 2, ch / 2, cell, cw / 2, ch / 2, cw * 0.8)
  glow.addColorStop(0, WARM + hex2(0.06 + 0.36 * warm))
  glow.addColorStop(1, 'transparent')
  ctx.fillStyle = glow
  ctx.fillRect(0, 0, cw, ch)
  if (chill > 0) { // the dark gaining ground — a cold violet creep from the edges
    const v = ctx.createRadialGradient(cw / 2, ch / 2, cw * 0.35, cw / 2, ch / 2, cw * 0.72)
    v.addColorStop(0, 'transparent')
    v.addColorStop(1, VIOLET + hex2(0.22 * chill))
    ctx.fillStyle = v
    ctx.fillRect(0, 0, cw, ch)
  }
  // drifting embers (more, brighter, as warmth rises)
  for (const e of EMBERS) {
    const ey = (e.y - ((t * e.sp) % 1) + 1) % 1
    const x = e.x * cw, y = ey * ch
    ctx.globalAlpha = (0.04 + 0.3 * warm) * (0.5 + 0.5 * Math.sin(t * 1.4 + e.p))
    ctx.fillStyle = WARM
    ctx.beginPath(); ctx.arc(x, y, e.s, 0, Math.PI * 2); ctx.fill()
  }
  ctx.globalAlpha = 1

  // ── squares (slightly translucent so the warmth + embers bleed through) ────
  for (let r = 0; r < ROWS; r++) {
    for (let c = 0; c < COLS; c++) {
      const x = c * cell, y = r * cell
      ctx.fillStyle = isDark(r, c) ? 'rgba(12,16,24,0.80)' : 'rgba(7,7,16,0.86)'
      ctx.fillRect(x, y, cell, cell)
      if (isDark(r, c) && (r === homeRank('light') || r === homeRank('grey'))) {
        ctx.fillStyle = (r === homeRank('light') ? '#37e6ff' : '#c86bff') + '14'
        ctx.fillRect(x, y, cell, cell)
      }
    }
  }
  ctx.strokeStyle = 'rgba(55,230,255,0.06)'
  ctx.lineWidth = 1
  for (let i = 0; i <= COLS; i++) { ctx.beginPath(); ctx.moveTo(i * cell, 0); ctx.lineTo(i * cell, ch); ctx.stroke() }
  for (let i = 0; i <= ROWS; i++) { ctx.beginPath(); ctx.moveTo(0, i * cell); ctx.lineTo(cw, i * cell); ctx.stroke() }

  const cx = (i: number) => colOf(i) * cell + cell / 2
  const cy = (i: number) => rowOf(i) * cell + cell / 2
  const R = cell * 0.34

  // selection + move affordances (hidden while a move animates)
  if (!anim) {
    if (sel !== null) {
      ctx.strokeStyle = ATHER; ctx.lineWidth = 2
      ctx.shadowColor = ATHER; ctx.shadowBlur = 12
      ctx.strokeRect(colOf(sel) * cell + 3, rowOf(sel) * cell + 3, cell - 6, cell - 6)
      ctx.shadowBlur = 0
    }
    for (const s of hints) {
      ctx.strokeStyle = VIOLET; ctx.lineWidth = 1.5; ctx.globalAlpha = 0.45 + 0.4 * pulse
      ctx.beginPath(); ctx.arc(cx(s), cy(s), R + 5, 0, Math.PI * 2); ctx.stroke()
      ctx.globalAlpha = 1
    }
  }

  // ── flip progress + mover position during an animation ─────────────────────
  const flipped = new Set<number>()
  let moverPos: { x: number; y: number; alpha: number } | null = null
  if (anim) {
    const el = Math.max(0, ts - anim.t0) // M495 s2: a frame stamped before the move began (ts < t0) read hop -1 -> NaN -> the loop died
    // a grey converts as the hop passes its midpoint
    for (let k = 0; k < anim.converts.length; k++) {
      if (el >= (k + 0.5) * anim.hopMs) flipped.add(anim.converts[k])
    }
    if (el < anim.hopsTime) {
      const hop = Math.min(anim.steps.length - 1, Math.floor(el / anim.hopMs))
      const segStart = hop === 0 ? anim.from : anim.steps[hop - 1]
      const segEnd = anim.steps[hop]
      const fr = easeInOut((el - hop * anim.hopMs) / anim.hopMs)
      const x = cx(segStart) + (cx(segEnd) - cx(segStart)) * fr
      let y = cy(segStart) + (cy(segEnd) - cy(segStart)) * fr
      if (anim.converts.length > 0) y -= Math.sin(fr * Math.PI) * cell * 0.3 // hop arc on jumps
      moverPos = { x, y, alpha: 1 }
    } else if (anim.torch) {
      // torch ascend: float up + fade from the final square
      const ap = Math.min(1, (el - anim.hopsTime) / ASCEND_MS)
      const last = anim.steps[anim.steps.length - 1]
      moverPos = { x: cx(last), y: cy(last) - ap * cell * 0.9, alpha: 1 - ap }
    } else {
      // a NON-torch move whose finishMove timer hasn't fired yet (a slow/throttled
      // frame — e.g. mobile-over-remote): hold the piece on its landing square at
      // full alpha. The old code fell into the torch-ascend fade here and faded the
      // piece to nothing until the board committed — THE "disappearing act".
      const last = anim.steps[anim.steps.length - 1]
      moverPos = { x: cx(last), y: cy(last), alpha: 1 }
    }
  }

  // ── pieces ─────────────────────────────────────────────────────────────────
  for (let i = 0; i < b.cells.length; i++) {
    let o = b.cells[i]
    if (!o) continue
    if (anim && i === anim.from) continue // the mover is drawn separately
    if (flipped.has(i)) o = anim!.owner // rekindled mid-animation
    drawPiece(ctx, cx(i), cy(i), R, o, 1)
  }
  if (moverPos) {
    // a bright streak trailing the rekindling light
    if (anim && anim.converts.length > 0) {
      ctx.strokeStyle = HOT; ctx.globalAlpha = 0.25 * moverPos.alpha; ctx.lineWidth = R
      ctx.lineCap = 'round'
      ctx.beginPath(); ctx.moveTo(cx(anim.from), cy(anim.from)); ctx.lineTo(moverPos.x, moverPos.y); ctx.stroke()
      ctx.globalAlpha = 1
    }
    drawPiece(ctx, moverPos.x, moverPos.y, R * (1 + 0.12 * (anim?.converts.length ? 1 : 0)), anim!.owner, moverPos.alpha)
  }

  // ── the REKINDLE PULSE flare — expanding light-rings on each rekindled square ──
  if (pulseFx) {
    const el = ts - pulseFx.t0
    const PULSE_MS = 720
    if (el < PULSE_MS) {
      const k = el / PULSE_MS
      // colour the flare by who lit it: cyan when YOU rekindle, violet when the Dying
      // flares and takes your pieces — so the conversion reads as a deliberate moment.
      const grey = pulseFx.owner === 'grey'
      const edge = grey ? '#e7c0ff' : HOT
      const halo = grey ? VIOLET : ATHER
      for (const sq of pulseFx.sqs) {
        ctx.shadowColor = halo
        for (const ring of [0, 0.28]) { // a double ring reads bigger / more eventful
          const kk = k - ring
          if (kk < 0 || kk > 1) continue
          ctx.strokeStyle = edge
          ctx.globalAlpha = (1 - kk) * 0.85
          ctx.lineWidth = 2.6 * (1 - kk) + 0.6
          ctx.shadowBlur = 20 * (1 - kk)
          ctx.beginPath(); ctx.arc(cx(sq), cy(sq), R + kk * cell * 1.15, 0, Math.PI * 2); ctx.stroke()
        }
      }
      ctx.globalAlpha = 1; ctx.shadowBlur = 0
    }
  }

  // move-target dots (hidden during anim)
  if (!anim) {
    for (const [sq, m] of targets) {
      const conv = m.converts.length > 0
      ctx.fillStyle = conv ? VIOLET : ATHER
      ctx.globalAlpha = 0.55 + 0.45 * pulse
      ctx.shadowColor = conv ? VIOLET : ATHER; ctx.shadowBlur = 10
      ctx.beginPath(); ctx.arc(cx(sq), cy(sq), conv ? 7 : 5.5, 0, Math.PI * 2); ctx.fill()
      ctx.shadowBlur = 0; ctx.globalAlpha = 1
    }
  }
}

function drawPiece(ctx: CanvasRenderingContext2D, x: number, y: number, R: number, o: Owner, alpha: number) {
  ctx.globalAlpha = alpha
  if (o === 'light') {
    ctx.shadowColor = ATHER; ctx.shadowBlur = 16
    const g = ctx.createRadialGradient(x, y, 1, x, y, R)
    g.addColorStop(0, HOT); g.addColorStop(0.55, ATHER); g.addColorStop(1, '#0e6c84')
    ctx.fillStyle = g
    ctx.beginPath(); ctx.arc(x, y, R, 0, Math.PI * 2); ctx.fill()
    ctx.shadowBlur = 0
  } else {
    ctx.shadowColor = GREY; ctx.shadowBlur = 7
    ctx.fillStyle = '#12151c'
    ctx.beginPath(); ctx.arc(x, y, R, 0, Math.PI * 2); ctx.fill()
    ctx.shadowBlur = 0
    ctx.strokeStyle = GREY; ctx.lineWidth = 2
    ctx.beginPath(); ctx.arc(x, y, R, 0, Math.PI * 2); ctx.stroke()
    ctx.fillStyle = GREY_CORE
    ctx.beginPath(); ctx.arc(x, y, R * 0.3, 0, Math.PI * 2); ctx.fill()
  }
  ctx.globalAlpha = 1
}

// 0..1 alpha → 2-digit hex suffix for a #rrggbb color
function hex2(a: number): string {
  return Math.max(0, Math.min(255, Math.round(a * 255))).toString(16).padStart(2, '0')
}
