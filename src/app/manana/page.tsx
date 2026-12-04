'use client'

// MANA'NANA — match-3 with blooming specials. Match 4 → Surge (line), 5 → Prism
// (colour wipe), 7 → Ather Star (cross). Detonate by matching or swapping. Score
// milestones earn moves; cascades ramp an ather-heat multiplier. Glossy CSS gems.

import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import SiteNav from '../_components/SiteNav'
import DailyLeaderboard from '../_components/DailyLeaderboard'
import { mulberry32, type Rng } from '@/lib/arcade/rng'
import { dailySeed, dailyNumber, loadDailyBest, saveDailyBest, dailyShare, copyShare } from '@/lib/arcade/daily'
import { useNoScroll } from '@/lib/arcade/useNoScroll'
import {
  W, H, idx, xy, areAdjacent, reshuffle, swapped, swapMakesMatch, swapDetonation,
  resolve, anyMove, isPuff, seedPuffs, spreadPuffs, countPuffs,
  isCollared, seedCollars, atherSurge, type Cell, type Kind, type ResolveStep,
} from './lib/match3'
import { sfx, type ManaSfx } from './lib/sfx'
import { vo, type VoTrigger } from './lib/vo'
import { music } from './lib/music'
import Home from './Home'
import Roadmap from './Roadmap'
import ZoneBackdrop from './ZoneBackdrop'
import { boardZone, zoneOverride } from './lib/zones'
import { RuneMark } from './runes'
import { PIECES, orbBackground } from './pieces'
import { SpecialMark, iconOfKind, SPECIAL_CSS } from './specials'
import { showcaseSpecials, wantsSpecialsShowcase } from './lib/look'
import { LEVELS, levelAt, trackStep, goalMet, goalProgress, goalLabel } from './lib/quests'
import { START_MOVES, MOVES_PER_MILESTONE, milestoneTarget, findMove, hintsOn, HINT_IDLE_MS, popupSize, LABELS, emptyRunStats, addMove, fromBest, keyAction, type RunStats } from './lib/feel'
import { SpeakerIcon } from './icons'

// shared view-enter animation (home / roadmap / board all fade+rise in on switch)
const VIEW_ANIM = '@keyframes manana-viewin{from{opacity:0;transform:translateY(10px) scale(.984)}to{opacity:1;transform:none}}'

const PUFF_SEED = 3 // cloud-puffs seeded at board start; they spread if ignored
const ATHER_MAX = 48 // orbs to clear to charge one Ather Surge (forges 3 specials)
const ATHER_FORGE = 3 // specials the surge forges
const QUEST_BEST_KEY = 'manana.quest.best' // { [level id]: best score } (Story BEST is per level, not the Endless best)
const loadQuestBest = (): Record<string, number> => { try { return JSON.parse(localStorage.getItem(QUEST_BEST_KEY) ?? '{}') ?? {} } catch { return {} } }
const saveQuestBest = (id: number, v: number) => { const m = loadQuestBest(); if (v > (m[id] ?? 0)) { m[id] = v; localStorage.setItem(QUEST_BEST_KEY, JSON.stringify(m)) } }

// the six orbs (canon element runes) live in ./pieces since M416 s4 (the home orb cluster draws them too)

// board padding + gap (px). Phone portrait trims both so the orbs fill the width (M416 #13).
const boardGeom = (compact: boolean) => (compact ? { pad: 6, gap: 4 } : { pad: 10, gap: 6 })
const COMPACT_MAX_W = 640 // below this width = the phone layout (Surge bar under the board)
const SURGE_SIDE_W = 64 // desktop: the Surge bar's column beside the board (bar + gap)
const SURGE_BELOW_H = 46 // phone: the Surge bar's row under the board
const DESK_MIN_W = 1024 // at/above this width = the desktop layout (M416 s3 #5)
const DESK_BOARD_MAX = 640 // desktop board cap (px)

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms))

// Cloud-puff blocker — CSS stub in Shimmer's canon cloud palette (warm pale
// lavender/mauve, see tiles.ts T34), not cold grey. Swap for a painted Aseprite
// cloud sprite later (same path as the orbs). Not interactive.
function PuffCell({ pop }: { pop: boolean }) {
  const lump = (s: React.CSSProperties): React.CSSProperties => ({ position: 'absolute', borderRadius: '9999px', ...s })
  return (
    <span
      className={`absolute inset-0 flex items-center justify-center pointer-events-none ${pop ? 'manana-pop' : ''}`}
      aria-hidden
    >
      <span className="relative" style={{ width: '82%', height: '64%', filter: 'drop-shadow(0 2px 4px rgba(34,34,54,0.45))' }}>
        <span style={lump({ left: '-2%', bottom: '2%', width: '46%', height: '72%', background: '#dcc7da' })} />
        <span style={lump({ right: '-2%', bottom: '2%', width: '46%', height: '72%', background: '#dcc7da' })} />
        <span style={lump({ left: '14%', top: '-14%', width: '42%', height: '84%', background: '#efe0f4' })} />
        <span style={lump({ left: '40%', top: '-6%', width: '46%', height: '80%', background: '#e7d3ea' })} />
        <span style={lump({ left: '6%', bottom: '-4%', width: '88%', height: '66%', background: '#cdb4cb' })} />
        <span style={lump({ left: '24%', top: '4%', width: '34%', height: '38%', background: 'rgba(255,255,255,0.6)', filter: 'blur(2px)' })} />
      </span>
    </span>
  )
}
// detonation effects (clean arcade): beams for surge/star, a ring for prism,
// a soft flash for star, and colour motes off every cleared cell.
type FxSpec =
  | { t: 'beamH'; y: number; ox: number; color: string }
  | { t: 'beamV'; x: number; oy: number; color: string }
  | { t: 'ring'; x: number; y: number; color: string }
  | { t: 'flash' }
  | { t: 'mote'; x: number; y: number; dx: number; dy: number; color: string; delay?: number }
  | { t: 'score'; x: number; y: number; text: string; size: number }
type Fx = FxSpec & { id: number }

const RAINBOW = 'conic-gradient(from 210deg, #f0a526, #e8554e, #9b5ad2, #37a3e6, #48b56f, #f0a526)'

function bigSound(fired: Kind[]): ManaSfx | null {
  if (fired.includes('star') || fired.includes('burst')) return 'star'
  if (fired.includes('prism')) return 'prism'
  if (fired.some((k) => k === 'surgeH' || k === 'surgeV')) return 'surge'
  return null
}

// a big floating word when you forge a special or land a combo — teaches the roster.
const SPECIAL_NAME: Partial<Record<Kind, string>> = { surgeH: 'SURGE', surgeV: 'SURGE', prism: 'PRISM', star: 'STAR', burst: 'BURST' }
const specialRank = (k: Kind): number => (k === 'burst' || k === 'star' ? 3 : k === 'prism' ? 2 : k === 'surgeH' || k === 'surgeV' ? 1 : 0)
function calloutFor(step: ResolveStep): string | null {
  if (step.spawned.length) {
    const best = step.spawned.map((s) => s.kind).sort((a, b) => specialRank(b) - specialRank(a))[0]
    return `${SPECIAL_NAME[best] ?? 'SPECIAL'}!`
  }
  if (step.fired.length >= 2) return 'COMBO!' // several specials detonating together
  return null
}

// which commentator beat (if any) a cascade step deserves. The VoBank throttles
// on top of this, so it's fine to return a tier often — most get swallowed sparse.
const VO_LOW_MOVES = 3
function voTierFor(step: ResolveStep, cascade: number): VoTrigger | null {
  const topSpawn = step.spawned.length ? Math.max(...step.spawned.map((s) => specialRank(s.kind))) : 0
  const hasBigFire = step.fired.some((k) => k === 'star' || k === 'burst' || k === 'prism')
  if (topSpawn >= 2 || hasBigFire || step.fired.length >= 3) return 'big'      // prism/star forged, big detonation, or a 3+ combo
  if (topSpawn === 1 || step.fired.length >= 2) return 'impressive'            // a surge forged, or a 2-combo
  if (step.spawned.length || cascade >= 2) return 'nice'                       // any special, or a deep (3rd+) cascade
  return null
}

export default function MananaPage() {
  const [board, setBoardState] = useState<Cell[]>([])
  const [score, setScore] = useState(0)
  const [best, setBest] = useState(0)
  const [moves, setMovesState] = useState(START_MOVES)
  const [milestones, setMilestones] = useState(0)
  const [selected, setSelected] = useState<number | null>(null)
  const [popping, setPopping] = useState<Map<number, number>>(new Map()) // cell index -> ripple delay (ms)
  const [heat, setHeat] = useState(1)
  const [reward, setReward] = useState(0)
  const [callout, setCallout] = useState<{ text: string; key: number } | null>(null)
  const calloutNonce = useRef(0)
  const [atherCharge, setAtherCharge] = useState(0) // 0..ATHER_MAX; full = surge ready
  const atherChargeRef = useRef(0)
  const [busy, setBusy] = useState(false)
  const [over, setOver] = useState(false)
  const [touchUi, setTouchUi] = useState(false) // last pointer anywhere was touch (before any input: a coarse pointer) -> 'Tap to Surge'
  useEffect(() => {
    setTouchUi(window.matchMedia?.('(pointer: coarse)').matches ?? false)
    const on = (e: PointerEvent) => setTouchUi(e.pointerType === 'touch')
    window.addEventListener('pointerdown', on, true)
    return () => window.removeEventListener('pointerdown', on, true)
  }, [])
  const [mousePtr, setMousePtr] = useState(false) // last board pointer was a mouse -> hover lift on
  const [paused, setPaused] = useState(false) // Esc pause menu (M416 s5 #8): blocks board input
  const pausedRef = useRef(false); pausedRef.current = paused
  const [runStats, setRunStats] = useState<RunStats>(emptyRunStats()) // end-screen stats (M416 s5 #11)
  const runStatsRef = useRef<RunStats>(emptyRunStats())
  const runGenRef = useRef(0) // bumped on restart / home: an in-flight cascade from the old run stops applying
  const [mode, setMode] = useState<'endless' | 'daily' | 'quests'>('endless')
  const modeRef = useRef(mode); modeRef.current = mode
  const [level, setLevel] = useState(0) // quest ladder index
  const levelRef = useRef(0)
  const [questGot, setQuestGot] = useState(0) // progress toward the current goal
  const questGotRef = useRef(0)
  const [hint, setHint] = useState<[number, number] | null>(null) // idle hint: one valid swap wobbles
  const [compact, setCompact] = useState(false) // phone portrait: tighter board padding + HUD
  const [desk, setDesk] = useState(false) // >= DESK_MIN_W: left HUD panel, board, right Surge + legend panel (M416 #5)
  const [questBest, setQuestBest] = useState<Record<string, number>>({})
  const boardElRef = useRef<HTMLDivElement>(null) // the board square, for the Star/Prism shake
  const surgeAnnouncedRef = useRef(false) // the first-fill 'ready' callout fires once per run
  const [dailyBest, setDailyBest] = useState(0)
  const [view, setView] = useState<'home' | 'roadmap' | 'board'>('home') // home = front door
  const [boardBloom, setBoardBloom] = useState(false) // board entered from a pitstop → bloom, else gentle
  const [winFlash, setWinFlash] = useState(false) // level-cleared celebration beat before the trail hop
  const advancedFromRef = useRef<number | null>(null) // just-cleared level, for the roadmap token-hop
  const [shared, setShared] = useState(false)
  const [muted, setMuted] = useState(false)
  const [mounted, setMounted] = useState(false)
  const [boardPx, setBoardPx] = useState<number | null>(null)
  const [zonePin, setZonePin] = useState<number | null>(null) // ?zone=<id> shot hook (M416 s6)
  useEffect(() => { setZonePin(zoneOverride(location.search)) }, [])
  const [fx, setFx] = useState<Fx[]>([])
  const fxIdRef = useRef(0)
  const cellRefs = useRef<(HTMLSpanElement | null)[]>([]) // per-cell gem spans, for the gravity animation
  const fallDataRef = useRef<number[]>([]) // last step's per-cell fall distances
  const [fallTick, setFallTick] = useState(0) // bumped after each apply to fire the gravity pass

  useNoScroll() // pin to viewport on mobile — no page scroll / iOS bounce

  // gravity pass — after a settle, slide each gem down from where it fell (WAAPI so it
  // replays every cascade step; graceful/floaty ease + a soft landing settle, gentle
  // centre-out column stagger). Runs pre-paint so gems never flash at their end spot.
  useLayoutEffect(() => {
    if (!fallTick) return
    const fall = fallDataRef.current
    const bp = boardPx ?? 0
    if (!bp) return
    const { pad, gap } = boardGeom(compact)
    const pitch = (bp - 2 * pad - 7 * gap) / 8 + gap // one row of travel in px (cell + gap)
    for (let i = 0; i < fall.length; i++) {
      const d = fall[i]
      if (!d) continue
      const el = cellRefs.current[i]
      if (!el?.animate) continue
      const dropPx = d * pitch
      const settle = Math.min(6, dropPx * 0.06)
      const stagger = Math.round(Math.abs((i % W) - (W - 1) / 2) * 15) // centre columns land first
      el.animate(
        [
          { transform: `translateY(${-dropPx}px)`, easing: 'cubic-bezier(.37,0,.63,1)' }, // ease-in gravity
          { transform: 'translateY(0)', offset: 0.72, easing: 'cubic-bezier(.34,1.4,.5,1)' },
          { transform: `translateY(${-settle}px)`, offset: 0.85 }, // gentle rebound
          { transform: 'translateY(0)' }, // rest
        ],
        { duration: 300 + d * 40, delay: stagger, easing: 'linear', fill: 'backwards' },
      )
    }
  }, [fallTick, boardPx, compact])

  // clear the special/combo callout after it flashes
  useEffect(() => {
    if (!callout) return
    const t = setTimeout(() => setCallout(null), 850)
    return () => clearTimeout(t)
  }, [callout])

  const boardWrapRef = useRef<HTMLDivElement>(null)
  const boardRef = useRef<Cell[]>([])
  const showcaseRef = useRef(false) // this Endless run opened with ?look=specials: no best saved
  const movesRef = useRef(START_MOVES)
  const scoreRef = useRef(0)
  const milestonesRef = useRef(0)
  const lowWarnedRef = useRef(false) // commentator's "running low" line fires once per crossing
  const rngRef = useRef<Rng>(mulberry32(1))
  const dragRef = useRef<{ i: number; x: number; y: number } | null>(null)

  const apply = (b: Cell[]) => {
    boardRef.current = b
    setBoardState(b)
  }

  const newGame = () => {
    // daily = the same board + luck sequence for everyone today; endless = random.
    rngRef.current = mulberry32(modeRef.current === 'daily' ? dailySeed() : ((Date.now() & 0xffffffff) >>> 0))
    const b0 = seedPuffs(reshuffle(rngRef.current), rngRef.current, PUFF_SEED)
    // ?look=specials (Endless only): one of each special on the opening board, for look checks/shots;
    // that run never saves a best (M416 s4)
    showcaseRef.current = modeRef.current === 'endless' && wantsSpecialsShowcase(window.location.search)
    apply(showcaseRef.current ? showcaseSpecials(b0) : b0)
    setShared(false)
    scoreRef.current = 0
    setScore(0)
    movesRef.current = START_MOVES
    setMovesState(START_MOVES)
    milestonesRef.current = 0
    setMilestones(0)
    atherChargeRef.current = 0
    setAtherCharge(0)
    surgeAnnouncedRef.current = false
    setSelected(null)
    setPopping(new Map())
    setHeat(1)
    setReward(0)
    setOver(false)
    setBusy(false)
    runGenRef.current += 1; setPaused(false)
    runStatsRef.current = emptyRunStats(); setRunStats(runStatsRef.current)
    lowWarnedRef.current = false
    music.start()
    vo.reset(); vo.play('start')
  }

  useEffect(() => {
    rngRef.current = mulberry32((Date.now() & 0xffffffff) >>> 0)
    setBest(Number(localStorage.getItem('manana.best') ?? 0))
    setDailyBest(loadDailyBest('manana'))
    setQuestBest(loadQuestBest())
    setMuted(sfx.isMuted())
    vo.setMuted(sfx.isMuted()); void vo.ensure() // one mute toggle governs both; warm the clips
    music.setMuted(sfx.isMuted()); void music.ensure() // decode the bed ahead of the first gesture
    vo.setOnSpeak(() => music.duck()) // a spoken line dips the music, then it swells back
    apply(seedPuffs(reshuffle(rngRef.current), rngRef.current, PUFF_SEED))
    setMounted(true)
    // tear the audio down when you leave the game — the music bed + any VO line
    // shouldn't follow you to the Room or another game (each game owns its own sound).
    return () => { music.stop(); vo.stop() }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  // every view switch starts unscrolled (M416 s4 bug: Alex's phone showed Story level 2's board shifted
  // right after clearing level 1). The three views share ONE root node (React reuses the .gx-chrome div),
  // so a sideways offset picked up on the trail or during the win fanfare would carry into the next board.
  useLayoutEffect(() => {
    if (window.scrollX || window.scrollY) window.scrollTo(0, 0)
    document.querySelectorAll<HTMLElement>('.gx-chrome').forEach((el) => { if (el.scrollLeft) el.scrollLeft = 0; if (el.scrollTop) el.scrollTop = 0 })
  }, [view])

  // size the board to the largest square that fits its slot (width AND height) —
  // pure-CSS aspect/cqmin can't read a flex-grown height reliably, so measure it.
  useEffect(() => {
    const el = boardWrapRef.current
    if (!el) return
    const update = () => {
      const r = el.getBoundingClientRect()
      // available height from the wrapper's top to the viewport bottom, minus footer room.
      // (measuring r.height would feed back — the board inflates its own wrapper.)
      const phone = window.innerWidth < COMPACT_MAX_W
      const wide = window.innerWidth >= DESK_MIN_W // desktop: side panels, Surge in the right one
      setCompact(phone)
      setDesk(wide)
      const avail = window.innerHeight - r.top - (wide ? 24 : 52) - (phone ? SURGE_BELOW_H : 0)
      const s = wide
        ? Math.floor(Math.min(r.width, avail, DESK_BOARD_MAX))
        : Math.floor(Math.min(r.width - (phone ? 0 : SURGE_SIDE_W), avail))
      if (s > 80) setBoardPx(s)
    }
    update()
    const ro = new ResizeObserver(update)
    ro.observe(el)
    // `avail` is height-driven, but the wrapper is width-capped (max-w-560) — shrinking the
    // window HEIGHT alone never changes the wrapper's box, so the ResizeObserver wouldn't
    // fire and the board kept a size from a taller viewport, clipping its bottom rows under
    // useNoScroll. Recompute on viewport resize too (visualViewport catches the mobile URL bar).
    window.addEventListener('resize', update)
    window.visualViewport?.addEventListener('resize', update)
    return () => {
      ro.disconnect()
      window.removeEventListener('resize', update)
      window.visualViewport?.removeEventListener('resize', update)
    }
    // `view` matters: the board (boardWrapRef) only mounts on the 'board' view. Keyed on
    // [mounted] alone, this ran once on the 'home' front door with a null ref, bailed, and
    // never re-ran on entering a game — so boardPx stayed null and the board fell back to
    // width:100% (a width-square that overflows short viewports). Re-run when view flips.
  }, [mounted, view, desk])

  // iOS locks to the board: React touch handlers are passive, so kill the page's
  // rubber-band scroll/bounce with a real non-passive listener on the board.
  useEffect(() => {
    const el = boardWrapRef.current
    if (!el) return
    const block = (e: TouchEvent) => e.preventDefault()
    el.addEventListener('touchmove', block, { passive: false })
    return () => el.removeEventListener('touchmove', block)
  }, [mounted])

  // start (or restart) a quest level: its own board seed, move budget, puff count.
  const startLevel = (i: number) => {
    const clamped = Math.max(0, Math.min(LEVELS.length - 1, i))
    const lv = LEVELS[clamped]
    levelRef.current = clamped
    setLevel(clamped)
    localStorage.setItem('manana.quest.level', String(clamped))
    rngRef.current = mulberry32((Date.now() & 0xffffffff) >>> 0)
    let b0 = seedPuffs(reshuffle(rngRef.current), rngRef.current, lv.puffs)
    if (lv.collars) b0 = seedCollars(b0, rngRef.current, lv.collars)
    apply(b0)
    scoreRef.current = 0; setScore(0)
    movesRef.current = lv.moves; setMovesState(lv.moves)
    questGotRef.current = 0; setQuestGot(0)
    milestonesRef.current = 0; setMilestones(0)
    atherChargeRef.current = 0; setAtherCharge(0); surgeAnnouncedRef.current = false
    setSelected(null); setPopping(new Map()); setHeat(1); setReward(0)
    setOver(false); setBusy(false)
    runGenRef.current += 1; setPaused(false)
    runStatsRef.current = emptyRunStats(); setRunStats(runStatsRef.current)
    lowWarnedRef.current = false
    music.start()
    vo.reset(); vo.play('start')
  }

  // the current goal was met — clear the level and remember the next one.
  // quest cleared → advance progress and return to the trail; the piece hops forward there.
  const win = () => {
    sfx.play('reward')
    vo.play('big')
    const clearedIdx = levelRef.current
    saveQuestBest(levelAt(clearedIdx).id, scoreRef.current); setQuestBest(loadQuestBest())
    advancedFromRef.current = clearedIdx
    const progress = clearedIdx + 1 // may reach LEVELS.length = whole ladder walked
    localStorage.setItem('manana.quest.level', String(Math.min(progress, LEVELS.length - 1)))
    // celebrate on the board first, THEN hop to the trail — the level-cleared payoff.
    setBusy(true) // hold input through the fanfare
    fireWinCelebration()
    setWinFlash(true)
    setTimeout(() => { sfx.play('bloom') }, 620) // a second swell as the banner lands
    setTimeout(() => {
      setWinFlash(false)
      levelRef.current = progress
      setLevel(progress)
      setBusy(false)
      setView('roadmap')
    }, 1500)
  }

  const endGame = () => {
    setOver(true); setPaused(false)
    sfx.play('over')
    vo.play('over')
    if (modeRef.current === 'daily') {
      setDailyBest(saveDailyBest('manana', scoreRef.current))
    } else if (modeRef.current === 'quests') {
      saveQuestBest(levelAt(levelRef.current).id, scoreRef.current); setQuestBest(loadQuestBest())
    } else if (modeRef.current === 'endless' && !showcaseRef.current && scoreRef.current > best) {
      setBest(scoreRef.current)
      localStorage.setItem('manana.best', String(scoreRef.current))
    }
  }

  // quests: check the goal (win) before the out-of-moves loss.
  const settle = () => {
    if (modeRef.current === 'quests') {
      if (goalMet(questGotRef.current, levelAt(levelRef.current).goal, scoreRef.current)) return win()
      if (movesRef.current <= 0) endGame() // ran out before the goal — lose the level
      return
    }
    if (movesRef.current <= 0) endGame()
  }

  // ---- view navigation (home ↔ roadmap ↔ board) ----
  const goHome = () => { runGenRef.current += 1; setPaused(false); setBusy(false); setOver(false); setView('home') }
  const openStory = () => {
    modeRef.current = 'quests'; setMode('quests'); sfx.ensure(); music.start()
    advancedFromRef.current = null
    const prog = Number(localStorage.getItem('manana.quest.level') ?? 0)
    levelRef.current = prog; setLevel(prog)
    setOver(false); setView('roadmap')
  }
  const playLevel = (i: number) => {
    modeRef.current = 'quests'; setMode('quests')
    startLevel(i)
    setBoardBloom(true) // launched from a pitstop — bloom the board in
    setView('board')
  }
  const startCasual = (m: 'endless' | 'daily') => {
    modeRef.current = m; setMode(m); sfx.ensure(); music.start()
    newGame()
    setBoardBloom(false)
    setView('board')
  }

  const onShare = async () => {
    if (await copyShare(dailyShare("Mana'nana", scoreRef.current))) {
      setShared(true)
      window.setTimeout(() => setShared(false), 1800)
    }
  }

  const awardMilestones = () => {
    if (modeRef.current === 'quests') return // quests have a fixed move budget
    let awarded = 0
    while (scoreRef.current >= milestoneTarget(milestonesRef.current)) {
      milestonesRef.current += 1
      movesRef.current += MOVES_PER_MILESTONE
      awarded += MOVES_PER_MILESTONE
    }
    if (awarded) {
      setMilestones(milestonesRef.current)
      setMovesState(movesRef.current)
      sfx.play('reward')
      vo.play('milestone')
      if (movesRef.current > VO_LOW_MOVES) lowWarnedRef.current = false // moves climbed — let the low line re-arm
      setReward(awarded)
      setTimeout(() => setReward(0), 1300)
    }
  }

  // spend one move; the commentator murmurs a gentle warning as the budget runs thin (once per crossing).
  const spendMove = () => {
    movesRef.current -= 1
    setMovesState(movesRef.current)
    if (movesRef.current <= VO_LOW_MOVES && movesRef.current > 0 && !lowWarnedRef.current) {
      lowWarnedRef.current = true
      vo.play('low_moves')
    }
  }

  // cell-center geometry inside the board (pad + gap from boardGeom: 10/6 desktop, 6/4 phone)
  const cellCenter = (n: number, bp: number) => {
    const { pad, gap } = boardGeom(compact)
    const cell = (bp - 2 * pad - 7 * gap) / 8
    return pad + n * (cell + gap) + cell / 2
  }

  // radial ripple: cells nearest the match's centre pop first, the clear washes outward.
  // returns cell-index -> delay(ms), shared by the gem-pop and the burst FX so they ripple together.
  const RIPPLE_STEP = 18 // ms per cell of distance from centre
  const RIPPLE_MAX = 70 // cap so a big cascade still clears inside the pop budget
  const rippleDelays = (matched: number[]): Map<number, number> => {
    const m = new Map<number, number>()
    if (!matched.length) return m
    let cx = 0, cy = 0
    for (const i of matched) { const p = xy(i); cx += p.x; cy += p.y }
    cx /= matched.length; cy /= matched.length
    for (const i of matched) {
      const p = xy(i)
      const d = Math.hypot(p.x - cx, p.y - cy)
      m.set(i, Math.min(RIPPLE_MAX, Math.round(d * RIPPLE_STEP)))
    }
    return m
  }

  const spawnFx = (items: FxSpec[], ttl: number) => {
    if (!items.length) return
    const tagged = items.map((f) => ({ ...f, id: fxIdRef.current++ } as Fx))
    setFx((cur) => [...cur, ...tagged])
    const ids = new Set(tagged.map((f) => f.id))
    setTimeout(() => setFx((cur) => cur.filter((f) => !ids.has(f.id))), ttl)
  }

  // turn a resolve step into beams / ring / flash / motes
  const fireEffects = (step: { matched: number[]; blasts: { i: number; kind: Kind; color: number }[]; spawned: { i: number }[] }) => {
    const bp = boardPx
    if (!bp) return
    const items: FxSpec[] = []
    let flash = false
    for (const bl of step.blasts) {
      const { x, y } = xy(bl.i)
      const col = PIECES[bl.color]?.base ?? '#ffd884'
      if (bl.kind === 'surgeH') items.push({ t: 'beamH', y: cellCenter(y, bp), ox: cellCenter(x, bp), color: col })
      else if (bl.kind === 'surgeV') items.push({ t: 'beamV', x: cellCenter(x, bp), oy: cellCenter(y, bp), color: col })
      else if (bl.kind === 'star') { items.push({ t: 'beamH', y: cellCenter(y, bp), ox: cellCenter(x, bp), color: col }, { t: 'beamV', x: cellCenter(x, bp), oy: cellCenter(y, bp), color: col }); flash = true }
      else if (bl.kind === 'prism') items.push({ t: 'ring', x: cellCenter(x, bp), y: cellCenter(y, bp), color: col })
      else if (bl.kind === 'burst') { items.push({ t: 'ring', x: cellCenter(x, bp), y: cellCenter(y, bp), color: col }); flash = true }
    }
    if (flash) items.push({ t: 'flash' })
    // a few colour motes off each cleared orb, rippling out from the match centre.
    // the "burst" itself is the gem's own scale-pop (free transform) — no per-orb
    // FX nodes, which is what choked the compositor on deep cascades.
    const spawned = new Set(step.spawned.map((s) => s.i))
    const delays = rippleDelays(step.matched)
    let motes = 0
    for (const i of step.matched) {
      if (motes >= 20 || spawned.has(i)) continue
      const c = boardRef.current[i]
      const col = c && c.color >= 0 ? PIECES[c.color]?.base ?? '#ffd884' : '#e7d3ea'
      const cx = cellCenter(xy(i).x, bp), cy = cellCenter(xy(i).y, bp)
      const delay = delays.get(i) ?? 0
      const n = 3
      for (let k = 0; k < n; k++) {
        const a = (Math.PI * 2 * k) / n + Math.random() * 0.8
        const r = 15 + Math.random() * 15
        items.push({ t: 'mote', x: cx, y: cy, dx: Math.cos(a) * r, dy: Math.sin(a) * r, color: col, delay })
      }
      motes++
    }
    spawnFx(items, 560)
  }

  // floating "+N" at the match centre — bigger with heat (M416 #7)
  const scorePopup = (matched: number[], gained: number, mult: number) => {
    const bp = boardPx
    if (!bp || !matched.length || gained <= 0) return
    let sx = 0, sy = 0
    for (const i of matched) { const p = xy(i); sx += cellCenter(p.x, bp); sy += cellCenter(p.y, bp) }
    spawnFx([{ t: 'score', x: sx / matched.length, y: sy / matched.length, text: `+${gained.toLocaleString()}`, size: popupSize(gained, mult) }], 900)
  }
  // a small board shake on a Star / Burst / Prism detonation
  const shakeBoard = () => {
    const el = boardElRef.current
    if (!el?.animate) return
    el.animate(
      [{ transform: 'translate(0,0)' }, { transform: 'translate(-4px,2px)' }, { transform: 'translate(4px,-2px)' }, { transform: 'translate(-3px,-1px)' }, { transform: 'translate(2px,1px)' }, { transform: 'translate(0,0)' }],
      { duration: 280, easing: 'ease-out' },
    )
  }

  // level-cleared fanfare — a burst wave rolling out from the board's centre + a
  // big gold ring + a full flash. Pure garnish, reuses the detonation FX layer.
  const fireWinCelebration = () => {
    const bp = boardPx
    if (!bp) return
    const items: FxSpec[] = []
    const cx = bp / 2, cy = bp / 2
    // a gold mote fountain from the centre + one big ring + a flash. Cheap + grand,
    // and one-shot at the level break so it never competes with cascade FX.
    for (let k = 0; k < 30; k++) {
      const a = (Math.PI * 2 * k) / 30
      const r = 55 + Math.random() * 95
      items.push({ t: 'mote', x: cx, y: cy, dx: Math.cos(a) * r, dy: Math.sin(a) * r, color: '#ffd884', delay: Math.round(Math.random() * 140) })
    }
    items.push({ t: 'ring', x: cx, y: cy, color: '#ffd884' }, { t: 'flash' })
    spawnFx(items, 1500)
  }

  const runResolve = async (start: Cell[], opts: { swapAt?: number; forced?: Set<number> }) => {
    const gen = runGenRef.current
    const { steps, puffs } = resolve(start, rngRef.current, opts)
    runStatsRef.current = addMove(runStatsRef.current, steps); setRunStats(runStatsRef.current)
    for (let s = 0; s < steps.length; s++) {
      const step = steps[s]
      setPopping(rippleDelays(step.matched))
      fireEffects(step)
      setHeat(step.mult)
      if (step.spawned.length) sfx.play('bloom')
      const big = bigSound(step.fired)
      if (big) sfx.play(big)
      else sfx.play(s === 0 ? 'pop' : 'combo')
      await sleep(270) // hold for the ripple pop before the board falls (tight = less sluggish)
      if (gen !== runGenRef.current) return // restarted / left mid-cascade
      scoreRef.current += step.gained
      setScore(scoreRef.current)
      scorePopup(step.matched, step.gained, step.mult)
      if (step.fired.some((k) => k === 'star' || k === 'burst' || k === 'prism')) shakeBoard()
      awardMilestones()
      const call = calloutFor(step)
      if (call) { calloutNonce.current += 1; setCallout({ text: call, key: calloutNonce.current }) }
      const voTier = voTierFor(step, s)
      if (voTier) vo.play(voTier)
      if (step.freed) sfx.play('reward') // a collar snapped
      // charge the Ather Surge by orbs cleared this cascade (caps when full)
      if (atherChargeRef.current < ATHER_MAX) {
        atherChargeRef.current = Math.min(ATHER_MAX, atherChargeRef.current + step.colorCounts.reduce((a, c) => a + c, 0))
        setAtherCharge(atherChargeRef.current)
        if (atherChargeRef.current >= ATHER_MAX && !surgeAnnouncedRef.current) {
          surgeAnnouncedRef.current = true // first fill of the run: one callout
          calloutNonce.current += 1; setCallout({ text: LABELS.surgeFirstReady, key: calloutNonce.current })
        }
      }
      if (modeRef.current === 'quests') {
        questGotRef.current = trackStep(questGotRef.current, levelAt(levelRef.current).goal, step)
        setQuestGot(questGotRef.current)
      }
      apply(step.fallen)
      setPopping(new Map())
      fallDataRef.current = step.fall
      setFallTick((t) => t + 1) // fires the gravity pass in useLayoutEffect
      const maxFall = step.fall.reduce((m, d) => (d > m ? d : m), 0)
      await sleep(maxFall > 0 ? Math.min(700, 360 + maxFall * 44) : 140) // savour the fall before the next link
      if (gen !== runGenRef.current) return
    }
    setHeat(1)
    // the spread rule: clear no puff this move and the cloud creeps one cell.
    if (puffs === 0 && countPuffs(boardRef.current) > 0) {
      const spread = spreadPuffs(boardRef.current, rngRef.current)
      if (spread !== boardRef.current) {
        sfx.play('bad')
        apply(spread)
        await sleep(180)
      }
    }
    if (!anyMove(boardRef.current)) {
      sfx.play('shuffle')
      vo.play('shuffle')
      await sleep(220)
      apply(seedPuffs(reshuffle(rngRef.current), rngRef.current, PUFF_SEED))
    }
  }

  const trySwap = async (a: number, c: number) => {
    music.start() // first gem tap also gets the bed going (idempotent)
    const gen = runGenRef.current
    const before = boardRef.current
    const det = swapDetonation(before, a, c, rngRef.current)
    if (det) {
      sfx.ensure(); sfx.play('swap'); setBusy(true)
      apply(det.board)
      spendMove()
      await sleep(120)
      if (gen !== runGenRef.current) return
      await runResolve(det.board, { forced: det.forced })
      if (gen !== runGenRef.current) return
      setBusy(false)
      settle()
    } else if (swapMakesMatch(before, a, c)) {
      sfx.ensure(); sfx.play('swap'); setBusy(true)
      const nb = swapped(before, a, c)
      apply(nb)
      spendMove()
      await sleep(120)
      if (gen !== runGenRef.current) return
      await runResolve(nb, { swapAt: c })
      if (gen !== runGenRef.current) return
      setBusy(false)
      settle()
    } else {
      sfx.ensure(); sfx.play('bad'); setBusy(true)
      apply(swapped(before, a, c))
      await sleep(165)
      if (gen !== runGenRef.current) return
      apply(before)
      setBusy(false)
    }
  }

  // ATHER SURGE — spend a full charge to forge random specials onto the board (no move cost).
  const fireAtherSurge = async () => {
    if (busy || over || pausedRef.current || atherChargeRef.current < ATHER_MAX) return
    sfx.ensure(); setBusy(true)
    atherChargeRef.current = 0; setAtherCharge(0)
    calloutNonce.current += 1; setCallout({ text: LABELS.surgeCallout, key: calloutNonce.current })
    sfx.play('bloom')
    vo.play('big')
    const surged = atherSurge(boardRef.current, rngRef.current, ATHER_FORGE)
    apply(surged)
    setSelected(null)
    await sleep(260)
    setBusy(false)
  }

  const onPiece = (i: number) => {
    if (busy || over || paused || isPuff(boardRef.current[i]) || isCollared(boardRef.current[i])) return
    if (selected === null) { sfx.ensure(); setSelected(i) }
    else if (selected === i) setSelected(null)
    else if (areAdjacent(selected, i)) { const a = selected; setSelected(null); trySwap(a, i) }
    else setSelected(i)
  }

  const DRAG_THRESH = 14
  const onDown = (i: number, e: React.PointerEvent) => {
    if (busy || over || paused) return
    sfx.ensure()
    dragRef.current = { i, x: e.clientX, y: e.clientY }
  }
  const onMove = (e: React.PointerEvent) => {
    const d = dragRef.current
    if (!d || busy || over || paused) return
    if (isCollared(boardRef.current[d.i])) { dragRef.current = null; return } // can't drag a locked orb
    const dx = e.clientX - d.x
    const dy = e.clientY - d.y
    if (Math.hypot(dx, dy) < DRAG_THRESH) return
    const { x, y } = xy(d.i)
    let target = -1
    if (Math.abs(dx) > Math.abs(dy)) target = dx > 0 ? (x < W - 1 ? idx(x + 1, y) : -1) : (x > 0 ? idx(x - 1, y) : -1)
    else target = dy > 0 ? (y < H - 1 ? idx(x, y + 1) : -1) : (y > 0 ? idx(x, y - 1) : -1)
    dragRef.current = null
    if (target >= 0 && !isPuff(boardRef.current[target]) && !isCollared(boardRef.current[target])) { setSelected(null); trySwap(d.i, target) }
  }
  const onUp = () => {
    const d = dragRef.current
    dragRef.current = null
    if (d && !busy && !over && !paused) onPiece(d.i)
  }

  // idle hint (M416 #1): after HINT_IDLE_MS with the board still, wobble one valid swap.
  // Any board change / selection / busy beat clears it and restarts the clock. Off in Daily.
  useEffect(() => {
    setHint(null)
    if (view !== 'board' || busy || over || paused || selected !== null || !hintsOn(mode) || winFlash) return
    const t = setTimeout(() => setHint(findMove(boardRef.current)), HINT_IDLE_MS)
    return () => clearTimeout(t)
  }, [board, busy, over, paused, selected, view, mode, winFlash])

  // desktop keys (M416 s5 #8): Esc pause menu, R restart, M mute, Space fires a ready Ather Surge.
  // keyAction (feel.ts) decides; a ref keeps the listener on the latest closure. Paused / over: Space is
  // left to the focused button so it acts once, never twice.
  const keyRef = useRef<(e: KeyboardEvent) => void>(() => {})
  keyRef.current = (e: KeyboardEvent) => {
    const t = e.target as HTMLElement | null
    if (t && (t.tagName === 'INPUT' || t.tagName === 'TEXTAREA')) return
    const act = keyAction(e, { paused, over })
    if (!act) return
    if (act === 'surge') { e.preventDefault(); void fireAtherSurge() }
    else if (act === 'pause') { if (!winFlash) { setSelected(null); dragRef.current = null; setPaused((v) => !v) } }
    else if (act === 'restart') { if (!winFlash) restartRun() }
    else if (act === 'mute') toggleMuteRef.current()
  }
  const toggleMuteRef = useRef<() => void>(() => {})
  const restartRun = () => { sfx.ensure(); sfx.play('shuffle'); if (modeRef.current === 'quests') startLevel(levelRef.current); else newGame() }
  useEffect(() => {
    if (view !== 'board') return
    const onKey = (e: KeyboardEvent) => keyRef.current(e)
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [view])

  if (!mounted) return <div className="min-h-screen bg-[#0d0a14]" />

  const prevAt = milestones > 0 ? milestoneTarget(milestones - 1) : 0
  const nextAt = milestoneTarget(milestones)
  const barPct = Math.max(0, Math.min(100, ((score - prevAt) / (nextAt - prevAt)) * 100))

  // quest HUD
  const lvl = levelAt(level)
  const questProg = goalProgress(questGot, lvl.goal, score)
  const questBarPct = Math.min(100, (questProg / lvl.goal.target) * 100)

  const toggleMute = () => { sfx.ensure(); const m = !muted; sfx.setMuted(m); vo.setMuted(m); music.setMuted(m); setMuted(m); if (!m) sfx.play('swap') }
  toggleMuteRef.current = toggleMute

  if (view === 'home') return (
    <div className="gx-chrome relative overflow-hidden" style={{ touchAction: 'manipulation', overscrollBehavior: 'none' }}>
      <style>{VIEW_ANIM}</style>
      <SiteNav gameId="manana" wall={1} soundOn={!muted} onToggleSound={toggleMute} />
      <div style={{ height: '100svh', animation: 'manana-viewin .3s ease-out' }}>
        <Home best={best} dailyBest={dailyBest}
          onStory={openStory} onEndless={() => startCasual('endless')} onDaily={() => startCasual('daily')} />
      </div>
    </div>
  )
  if (view === 'roadmap') return (
    <div className="gx-chrome relative overflow-hidden" style={{ touchAction: 'manipulation', overscrollBehavior: 'none' }}>
      <style>{VIEW_ANIM}</style>
      <SiteNav gameId="manana" wall={1} gameHome={goHome} homeLabel="Mana'nana Home" soundOn={!muted} onToggleSound={toggleMute} />
      <div style={{ height: '100svh', animation: 'manana-viewin .3s ease-out' }}>
        <Roadmap current={level} advancedFrom={advancedFromRef.current} onPlay={playLevel} onHome={goHome} />
      </div>
    </div>
  )

  const hudHeader = (<>
        <header className={desk ? 'flex items-center justify-between mb-5' : 'flex items-center justify-between mb-2 sm:mb-4 pr-[3.75rem] pl-1.5 sm:pl-0'}>
          <div>
            <h1 className="text-xl sm:text-2xl font-bold tracking-tight" style={{ color: '#ffd884' }}>Mana&apos;nana</h1>
            <p className="hidden sm:block text-[11px] text-slate-400/70 mt-0.5">match · bloom · detonate</p>
          </div>
          <div className="flex items-center gap-3">
            <button
              onClick={toggleMute}
              data-mute={muted ? '1' : '0'}
              title={muted ? 'sound off' : 'sound on'}
              aria-label={muted ? 'Unmute' : 'Mute'}
              className="text-lg text-slate-500 hover:text-amber-300 transition-colors"
            ><SpeakerIcon muted={muted} size={20} /></button>          </div>
        </header>
  </>)
  const hudStats = (<>
        <div data-hud-grid className={desk ? 'grid grid-cols-1 gap-2 mb-4 text-center' : 'grid grid-cols-3 gap-1.5 sm:gap-2 mb-2 text-center'}>
          {[
            { k: 'SCORE', v: score, c: '#ffd884' },
            { k: 'MOVES', v: moves, c: moves <= 4 ? '#f9a8a2' : '#a6d8f7' },
            mode === 'quests'
              ? { k: LABELS.storyBest, v: questBest[lvl.id] ?? 0, c: '#a4e7bb' }
              : { k: 'BEST', v: mode === 'daily' ? dailyBest : best, c: '#a4e7bb' },
          ].map((s) => (
            <div key={s.k} data-hud={s.k} className="rounded-xl bg-white/[0.04] border border-white/[0.06] py-1 sm:py-2">
              <div className="gx-label text-[9px] text-slate-500">{s.k}</div>
              <div className={`${desk ? 'text-3xl' : 'text-lg'} font-bold tabular-nums`} style={{ color: s.c }}>{s.v.toLocaleString()}</div>
            </div>
          ))}
        </div>
  </>)
  const hudGoal = (<>
        {/* quests → goal tracker · endless/daily → milestone (+moves) bar */}
        {mode === 'quests' ? (
          <div className="mb-3">
            <div className="flex justify-between items-baseline text-[10px] mb-1">
              <span className="text-amber-200 font-semibold tracking-wide">Lv {lvl.id} · {lvl.name}</span>
              <span className="text-slate-300 tabular-nums">{questProg}/{lvl.goal.target}</span>
            </div>
            <div className="h-1.5 rounded-full bg-white/[0.06] overflow-hidden">
              <div className="h-full rounded-full transition-all duration-300" style={{ width: `${questBarPct}%`, background: 'linear-gradient(90deg,#a4e7bb,#ffd884)' }} />
            </div>
            <div className="text-[8px] text-slate-500 mt-1 tracking-wider text-center uppercase">{goalLabel(lvl.goal)}</div>
            {lvl.tip && <div data-level-tip className="text-[10px] text-slate-300/80 mt-1 text-center">{lvl.tip}</div>}
          </div>
        ) : (
          <div className="mb-2 sm:mb-3" data-bonus-bar title={LABELS.barName} aria-label={LABELS.barName}>
            <div className="h-1.5 rounded-full bg-white/[0.06] overflow-hidden">
              <div className="h-full rounded-full transition-all duration-300" style={{ width: `${barPct}%`, background: 'linear-gradient(90deg,#a4e7bb,#ffd884)' }} />
            </div>
            <div className="flex justify-between text-[10px] text-slate-400 mt-1 tracking-wider tabular-nums">
              <span data-bar-name>{LABELS.barName}</span>
              <span data-bonus-target={nextAt}>{LABELS.bonusBar(MOVES_PER_MILESTONE, nextAt)}</span>
            </div>
          </div>
        )}
  </>)
  // end-screen run stats (M416 s5 #11)
  const statsEl = (
    <div data-run-stats className="mb-4 grid grid-cols-3 gap-2 w-full max-w-[340px]">
      {[
        { k: 'cascade', l: LABELS.statCascade, v: runStats.biggestCascade },
        { k: 'specials', l: LABELS.statSpecials, v: runStats.specialsForged },
        { k: 'puffs', l: LABELS.statPuffs, v: runStats.puffsCleared },
      ].map((st) => (
        <div key={st.k} data-stat={st.k} className="rounded-xl bg-white/[0.06] border border-white/[0.08] px-1 py-2">
          <div className="text-xl font-bold tabular-nums text-white">{st.v.toLocaleString()}</div>
          <div className="text-[10px] leading-tight text-slate-400">{st.l}</div>
        </div>
      ))}
    </div>
  )
  const boardEl = (<>
        <div ref={boardElRef} data-board className="relative rounded-2xl bg-black/30 border border-white/[0.06] shadow-2xl shadow-black/40" style={{ padding: boardGeom(compact).pad, ...(boardPx ? { width: boardPx, height: boardPx } : { width: '100%' }) }}>
          {/* heat multiplier */}
          {heat > 1 && (
            <div className="absolute -top-3 left-1/2 -translate-x-1/2 z-20 px-3 py-0.5 rounded-full text-[11px] font-bold tracking-wider text-[#1a1228]" style={{ background: 'linear-gradient(180deg,#ffe09a,#f0a526)' }}>
              ✦ {LABELS.heat(heat)}
            </div>
          )}
          {reward > 0 && (
            <div className="pointer-events-none absolute inset-x-0 bottom-[18%] z-30 flex justify-center">
              <span data-moves-callout className="manana-callout text-2xl sm:text-3xl font-black tracking-wider text-emerald-200" style={{ textShadow: '0 0 14px #34d399, 0 2px 6px rgba(0,0,0,0.7)', animationDuration: '1.3s' }}>
                {LABELS.bonusCallout(reward)}
              </span>
            </div>
          )}

          {/* special / combo callout — names what you just forged */}
          {callout && (
            <div key={callout.key} className="pointer-events-none absolute inset-0 z-30 flex items-center justify-center">
              <span className="manana-callout text-3xl sm:text-4xl font-black italic tracking-wider" style={{ color: '#fff', textShadow: '0 0 16px #ffd884, 0 0 4px #ffb020, 0 2px 6px rgba(0,0,0,0.7)' }}>
                {callout.text}
              </span>
            </div>
          )}

          {/* level-cleared banner — the payoff beat before the trail hop */}
          {winFlash && (
            <div className="pointer-events-none absolute inset-0 z-40 flex flex-col items-center justify-center gap-1">
              <div className="manana-winkicker text-[11px] font-bold uppercase tracking-[0.35em] text-emerald-300" style={{ textShadow: '0 0 10px rgba(52,211,153,.6)' }}>Level Cleared</div>
              <div className="manana-winbanner text-3xl sm:text-4xl font-black tracking-wide text-white" style={{ textShadow: '0 0 22px #ffd884, 0 0 6px #ffb020, 0 2px 8px rgba(0,0,0,0.75)' }}>✦ {lvl.name} ✦</div>
            </div>
          )}

          {/* detonation effects layer — never eats clicks */}
          {boardPx && fx.length > 0 && (() => {
            const { pad, gap } = boardGeom(compact)
            const cell = (boardPx - 2 * pad - 7 * gap) / 8
            const beamT = cell * 0.78
            return (
              <div className="absolute inset-0 z-20 pointer-events-none overflow-hidden rounded-2xl">
                {fx.map((f) => {
                  if (f.t === 'beamH') return <span key={f.id} className="manana-beamH" style={{ top: f.y, height: beamT, transformOrigin: `${f.ox - 8}px center`, ['--c' as string]: f.color } as React.CSSProperties} />
                  if (f.t === 'beamV') return <span key={f.id} className="manana-beamV" style={{ left: f.x, width: beamT, transformOrigin: `center ${f.oy - 8}px`, ['--c' as string]: f.color } as React.CSSProperties} />
                  if (f.t === 'ring') return <span key={f.id} className="manana-ring" style={{ left: f.x, top: f.y, width: boardPx * 1.1, height: boardPx * 1.1, ['--c' as string]: f.color } as React.CSSProperties} />
                  if (f.t === 'flash') return <span key={f.id} className="manana-flash" />
                  if (f.t === 'score') return <span key={f.id} data-score-popup className="manana-score" style={{ left: f.x, top: f.y, fontSize: f.size }}>{f.text}</span>
                  return <span key={f.id} className="manana-mote" style={{ left: f.x, top: f.y, animationDelay: `${f.delay ?? 0}ms`, ['--c' as string]: f.color, ['--dx' as string]: `${f.dx}px`, ['--dy' as string]: `${f.dy}px` } as React.CSSProperties} />
                })}
              </div>
            )
          })()}

          <div
            className="grid"
            data-live={!busy && !over && !paused ? '1' : undefined}
            data-mouse={mousePtr ? '1' : undefined}
            style={{ gridTemplateColumns: `repeat(${W}, 1fr)`, gap: boardGeom(compact).gap, touchAction: 'none' }}
            onPointerMove={(e) => { const m = e.pointerType === 'mouse'; if (m !== mousePtr) setMousePtr(m); onMove(e) }}
            onPointerUp={onUp}
            onPointerLeave={() => { dragRef.current = null }}
          >
            {board.map((cell, i) => {
              const isPop = popping.has(i)
              if (isPuff(cell)) {
                return (
                  <div key={i} className="relative aspect-square rounded-full flex items-center justify-center" aria-label="Cloud-puff">
                    <PuffCell pop={isPop} />
                  </div>
                )
              }
              const p = PIECES[cell.color] ?? PIECES[0]
              const isSel = selected === i
              const isHint = !!hint && (hint[0] === i || hint[1] === i)
              const k = cell.kind
              const bg = k === 'prism' ? RAINBOW : orbBackground(p)
              const icon = iconOfKind(k)
              return (
                <button
                  key={i}
                  onPointerDown={(e) => onDown(i, e)}
                  className={`relative aspect-square rounded-full ${isHint ? 'manana-hint' : ''}`}
                  style={{ touchAction: 'none' }}
                  aria-label={p.name}
                  data-kind={k !== 'none' ? k : undefined}
                  data-hint={isHint ? '1' : undefined}
                >
                  <span
                    ref={(el) => { cellRefs.current[i] = el }}
                    className={`manana-gem absolute inset-0 rounded-full flex items-center justify-center ${isPop ? 'manana-pop' : ''} ${k !== 'none' ? 'manana-charged' : ''}`}
                    style={{
                      background: bg,
                      boxShadow: isSel
                        ? '0 0 0 3px #ffffffcc, 0 4px 10px rgba(0,0,0,0.5)'
                        : k !== 'none'
                          ? `inset 0 -3px 6px ${p.edge}88, 0 0 10px ${p.light}cc, 0 3px 6px rgba(0,0,0,0.35)`
                          : `inset 0 -3px 6px ${p.edge}88, 0 3px 6px rgba(0,0,0,0.35)`,
                      transform: isSel ? 'scale(1.08)' : undefined,
                      ...(isPop ? { ['--pd' as string]: `${popping.get(i) ?? 0}ms` } : {}),
                    } as React.CSSProperties}
                  >
                    <span className="absolute rounded-full" style={{ top: '14%', left: '20%', width: '32%', height: '24%', background: 'rgba(255,255,255,0.55)', filter: 'blur(2px)' }} />
                    {/* special = a living mark (M416 s4 #6) UNDER the colour rune, so the colour still reads */}
                    {icon && <SpecialMark icon={icon} vertical={k === 'surgeV'} light={k === 'prism' ? '#ffffff' : p.light} ink={k === 'prism' ? '#ffffff' : p.mark} />}
                    <span data-rune={p.rune} className="relative flex items-center justify-center"><RuneMark rune={p.rune} color={k === 'prism' ? 'rgba(255,255,255,0.95)' : p.mark} /></span>
                    {/* collar — a gold band locking the orb (canon: free the spirit) */}
                    {isCollared(cell) && (
                      <>
                        <span className="absolute inset-0 rounded-full bg-black/40" />
                        <span className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 w-[92%] h-[30%] rounded-full border-2 border-[#e7c878] bg-[#2a2114]/70" style={{ boxShadow: '0 0 6px #e7c87899, inset 0 0 4px #00000088' }} />
                        <span className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 w-[14%] h-[14%] rounded-full bg-[#e7c878] shadow-[0_0_4px_#e7c878]" />
                      </>
                    )}
                  </span>
                </button>
              )
            })}
          </div>

          {over && (
            <div className="absolute inset-0 z-30 overflow-y-auto rounded-2xl bg-black/70 backdrop-blur-sm">
             <div className="min-h-full flex flex-col items-center justify-center py-4 px-4 text-center">
              {mode === 'quests' ? (
                <>
                  <div className="gx-label text-amber-200 text-sm mb-1">OUT OF MOVES</div>
                  <div className="text-3xl font-bold text-white mb-1 tabular-nums">{score.toLocaleString()}</div>
                  <div className="text-[11px] text-slate-400 mb-4">Lv {lvl.id} · {goalLabel(lvl.goal)} · {questProg}/{lvl.goal.target}</div>
                  {statsEl}
                  <div className="flex items-center gap-2">
                    <button
                      onClick={() => { sfx.ensure(); sfx.play('shuffle'); startLevel(level) }}
                      className="px-5 py-2 rounded-full text-sm font-semibold tracking-wide text-[#1a1228]"
                      style={{ background: 'linear-gradient(180deg,#ffe09a,#f0a526)' }}
                    >Retry level</button>
                    <button
                      onClick={() => { sfx.ensure(); sfx.play('shuffle'); advancedFromRef.current = null; setOver(false); setView('roadmap') }}
                      className="px-5 py-2 rounded-full text-sm font-semibold tracking-wide text-amber-200 border border-amber-300/40"
                    >To the trail ‹</button>
                  </div>
                </>
              ) : (
                <>
                  <div className="gx-label text-amber-200 text-sm mb-1">OUT OF MOVES</div>
                  <div className="text-3xl font-bold text-white mb-1 tabular-nums">{score.toLocaleString()}</div>
                  <div className="text-[11px] text-slate-400 mb-4">
                    {mode === 'daily'
                      ? `daily #${dailyNumber()} · ${score >= dailyBest ? 'today’s best!' : `best ${dailyBest.toLocaleString()}`}`
                      : (score >= best ? 'a new best!' : `best ${best.toLocaleString()}`)}
                  </div>
                  {(() => { const gap = fromBest(score, mode === 'daily' ? dailyBest : best); return gap !== null && (
                    <div data-from-best={gap} className="-mt-3 mb-3 text-[12px] font-semibold text-amber-200/90">{LABELS.fromBest(gap)}</div>) })()}
                  {statsEl}
                  <div className="flex items-center gap-2">
                    <button
                      onClick={() => { sfx.ensure(); sfx.play('shuffle'); newGame() }}
                      className="px-5 py-2 rounded-full text-sm font-semibold tracking-wide text-[#1a1228]"
                      style={{ background: 'linear-gradient(180deg,#ffe09a,#f0a526)' }}
                    >Play again</button>
                    {mode === 'daily' && (
                      <button onClick={onShare} className="px-5 py-2 rounded-full text-sm font-semibold tracking-wide text-amber-200 border border-amber-300/40 hover:border-amber-300 transition-colors">
                        {shared ? 'copied ✓' : 'share'}
                      </button>
                    )}
                    <button onClick={goHome} className="px-5 py-2 rounded-full text-sm font-semibold tracking-wide text-slate-300 border border-white/20">Home ‹</button>
                  </div>
                  {mode === 'daily' && <DailyLeaderboard gameId="manana" accent="#f0a526" score={score} className="mt-3" />}
                </>
              )}
             </div>
            </div>
          )}

          {/* pause menu (M416 s5 #8): Esc opens/closes; board input is blocked while it is up */}
          {paused && !over && (
            <div data-pause className="absolute inset-0 z-40 flex flex-col items-center justify-center gap-3 rounded-2xl bg-black/70 backdrop-blur-sm">
              <div className="gx-label text-amber-200 text-sm mb-1">{LABELS.pauseTitle}</div>
              <button autoFocus data-pause-act="resume" onClick={() => setPaused(false)}
                className="w-44 px-5 py-2 rounded-full text-sm font-semibold tracking-wide text-[#1a1228]"
                style={{ background: 'linear-gradient(180deg,#ffe09a,#f0a526)' }}>{LABELS.pauseResume}</button>
              <button data-pause-act="restart" onClick={restartRun}
                className="w-44 px-5 py-2 rounded-full text-sm font-semibold tracking-wide text-amber-200 border border-amber-300/40 hover:border-amber-300 transition-colors">{LABELS.pauseRestart}</button>
              <button data-pause-act="home" onClick={goHome}
                className="w-44 px-5 py-2 rounded-full text-sm font-semibold tracking-wide text-slate-300 border border-white/20 hover:border-white/50 transition-colors">{LABELS.pauseHome}</button>
              {desk && <div className="mt-2 text-[11px] text-slate-400">{LABELS.keysHint}</div>}
            </div>
          )}
        </div>
  </>)
  const surgeBar = (<>
        {/* ATHER SURGE (M416 #3): a labelled charge bar beside the board (under it on a phone).
            Click / tap / Space fires it when full. 'Ather' names the Surge only (#4). */}
        {(() => {
          const pct = Math.round((atherCharge / ATHER_MAX) * 100)
          const ready = atherCharge >= ATHER_MAX
          const status = ready ? (touchUi ? LABELS.surgeReadyTap : LABELS.surgeReady) : LABELS.surgeCharging(pct)
          const fill = 'linear-gradient(90deg,#ffd884,#f0a526)'
          return (
            <button
              data-surge-bar data-surge-ready={ready ? '1' : '0'}
              onClick={fireAtherSurge}
              disabled={!ready || busy}
              aria-label={`${LABELS.surgeName} · ${status}`}
              className={`relative shrink-0 overflow-hidden rounded-xl border transition-all ${ready ? 'border-amber-300/80 cursor-pointer manana-charged' : 'border-white/[0.08] cursor-default'}`}
              style={desk
                ? { width: '100%', height: 76, background: 'rgba(0,0,0,0.3)', boxShadow: ready ? '0 0 16px #ffd884aa' : undefined }
                : compact
                ? { width: boardPx ?? '100%', height: SURGE_BELOW_H - 8, background: 'rgba(0,0,0,0.3)', boxShadow: ready ? '0 0 14px #ffd884aa' : undefined }
                : { width: SURGE_SIDE_W - 12, height: boardPx ?? 320, background: 'rgba(0,0,0,0.3)', boxShadow: ready ? '0 0 16px #ffd884aa' : undefined }}
            >
              <span className="absolute transition-all duration-300" style={compact || desk
                ? { left: 0, top: 0, bottom: 0, width: `${pct}%`, background: fill, opacity: ready ? 1 : 0.55 }
                : { left: 0, right: 0, bottom: 0, height: `${pct}%`, background: fill.replace('90deg', '0deg'), opacity: ready ? 1 : 0.55 }} />
              <span className={`relative z-10 flex items-center justify-center font-bold tracking-wider ${desk ? 'flex-col gap-1' : 'gap-2'} ${ready ? 'text-[#1a1228]' : 'text-amber-100'}`}
                style={desk
                  ? { height: '100%', fontSize: 14 }
                  : compact
                  ? { height: '100%', fontSize: 12 }
                  : { height: '100%', fontSize: 12, writingMode: 'vertical-rl', transform: 'rotate(180deg)' }}>
                <span className="uppercase">{LABELS.surgeName}</span>
                <span className="font-semibold opacity-80 normal-case">{status}</span>
              </span>
            </button>
          )
        })()}
  </>)
  // desktop (>= DESK_MIN_W): the specials legend lives in the right panel (replaces the 10 px footer line)
  const legend = (
    <div data-legend className="rounded-xl bg-white/[0.04] border border-white/[0.06] p-4">
      <div className="gx-label text-[11px] text-slate-400 mb-3">{LABELS.legendTitle}</div>
      <ul className="flex flex-col gap-2.5 text-[13px] text-slate-300">
        {LABELS.legend.map((it) => (
          <li key={it.text} className="flex items-center gap-3">
            <span className="relative inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-full overflow-hidden" style={{ background: 'radial-gradient(circle at 35% 30%,#ffe6a8,#c9892c)' }}>
              {(it.icon === 'surge' || it.icon === 'prism' || it.icon === 'star') && <SpecialMark icon={it.icon} light="#ffe6a8" />}
              {it.icon === 'drag' && <span className="text-[#5a3d10] text-[13px] font-black leading-none">⇄</span>}
              {it.icon === 'combo' && <span className="text-[#5a3d10] text-[12px] font-black leading-none">++</span>}
            </span>
            <span>{it.text}</span>
          </li>
        ))}
      </ul>
    </div>
  )

  return (
    <div className="gx-chrome relative min-h-[100svh] overflow-hidden text-slate-200 font-sans" style={{ touchAction: 'manipulation', overscrollBehavior: 'none', animation: boardBloom ? 'manana-bloom .42s cubic-bezier(.2,.7,.3,1.25)' : 'manana-viewin .32s ease-out', ['--gx-accent' as string]: '#ffd884' } as React.CSSProperties}>
      <ZoneBackdrop zone={zonePin ?? boardZone(mode, { level, targetsHit: milestones, day: dailyNumber() })} />
      {/* full-bleed board (its own zone backdrop, M416 s6) — deliberately NOT a cabinet; just
          the room tie so back lands facing the Arcade arch. */}
      <SiteNav gameId="manana" wall={1} gameHome={goHome} homeLabel="Mana'nana Home" soundOn={!muted} onToggleSound={toggleMute} />
      <style>{`
        @keyframes manana-viewin { from{opacity:0;transform:translateY(10px) scale(.984)} to{opacity:1;transform:none} }
        @keyframes manana-bloom { from{opacity:0;transform:scale(.8)} 60%{opacity:1} to{opacity:1;transform:none} }
        @keyframes manana-pop { 0%{transform:scale(1);filter:brightness(1)} 32%{transform:scale(1.4);filter:brightness(1.9)} 100%{transform:scale(0);opacity:0;filter:brightness(1.4)} }
        @keyframes manana-drop { 0%{transform:translateY(-14px) scale(0.9);opacity:0.2} 100%{transform:translateY(0) scale(1);opacity:1} }
        @keyframes manana-charged { 0%,100%{ filter:brightness(1) } 50%{ filter:brightness(1.4) } }
        .manana-gem{ transition: transform .12s ease, box-shadow .12s ease; animation: manana-drop .18s ease; }
        .manana-pop{ animation: manana-pop .24s ease var(--pd,0s) forwards !important; }
        .manana-charged{ animation: manana-charged 1.1s ease-in-out infinite; }
        ${SPECIAL_CSS}
        /* desktop hover lift (M416 s5 #8): only on a live board, only while a MOUSE is the pointer
           (data-mouse, from pointerType; a touch tap never leaves a sticky lift) */
        [data-live][data-mouse] > button:hover > .manana-gem:not(.manana-pop){ transform: translateY(-3px) scale(1.07); filter: brightness(1.12); }
        [data-live][data-mouse] > button{ cursor: pointer; }

        /* --- special-piece detonations (clean arcade) --- */
        @keyframes manana-beamH { 0%{opacity:0;transform:translateY(-50%) scaleX(0)} 22%{opacity:1;transform:translateY(-50%) scaleX(1)} 65%{opacity:0.8} 100%{opacity:0;transform:translateY(-50%) scaleX(1)} }
        @keyframes manana-beamV { 0%{opacity:0;transform:translateX(-50%) scaleY(0)} 22%{opacity:1;transform:translateX(-50%) scaleY(1)} 65%{opacity:0.8} 100%{opacity:0;transform:translateX(-50%) scaleY(1)} }
        @keyframes manana-ring { 0%{opacity:0.9;transform:translate(-50%,-50%) scale(0.12)} 100%{opacity:0;transform:translate(-50%,-50%) scale(1)} }
        @keyframes manana-flash { 0%{opacity:0} 18%{opacity:0.45} 100%{opacity:0} }
        @keyframes manana-mote { 0%{opacity:1;transform:translate(-50%,-50%)} 100%{opacity:0;transform:translate(calc(-50% + var(--dx)),calc(-50% + var(--dy)))} }
        .manana-beamH{ position:absolute; left:8px; right:8px; border-radius:9999px; mix-blend-mode:screen;
          background:linear-gradient(180deg,transparent,var(--c),#fff 50%,var(--c),transparent); box-shadow:0 0 16px var(--c);
          animation:manana-beamH .42s ease-out forwards; }
        .manana-beamV{ position:absolute; top:8px; bottom:8px; border-radius:9999px; mix-blend-mode:screen;
          background:linear-gradient(90deg,transparent,var(--c),#fff 50%,var(--c),transparent); box-shadow:0 0 16px var(--c);
          animation:manana-beamV .42s ease-out forwards; }
        .manana-ring{ position:absolute; border-radius:9999px; border:3px solid var(--c); box-shadow:0 0 22px var(--c),inset 0 0 18px var(--c); mix-blend-mode:screen;
          animation:manana-ring .52s ease-out forwards; }
        .manana-flash{ position:absolute; inset:0; border-radius:1rem; background:radial-gradient(circle,#fff,rgba(255,255,255,0.15)); mix-blend-mode:screen;
          animation:manana-flash .3s ease-out forwards; }
        .manana-mote{ position:absolute; width:7px; height:7px; border-radius:9999px; background:var(--c); box-shadow:0 0 8px var(--c); mix-blend-mode:screen;
          animation:manana-mote .5s ease-out forwards; }
        @keyframes manana-callout{ 0%{ transform:scale(.5); opacity:0 } 18%{ transform:scale(1.12); opacity:1 } 70%{ transform:scale(1); opacity:1 } 100%{ transform:scale(1.04); opacity:0 } }
        .manana-callout{ animation:manana-callout .85s ease-out forwards; }
        @keyframes manana-hint{ 0%,100%{ transform:rotate(0) scale(1) } 20%{ transform:rotate(-9deg) scale(1.06) } 40%{ transform:rotate(8deg) scale(1.06) } 60%{ transform:rotate(-5deg) scale(1.03) } 80%{ transform:rotate(0) scale(1) } }
        .manana-hint{ animation: manana-hint 1.1s ease-in-out infinite; z-index:5 }
        @keyframes manana-score{ 0%{ opacity:0; transform:translate(-50%,-30%) scale(.6) } 18%{ opacity:1; transform:translate(-50%,-60%) scale(1.1) } 70%{ opacity:1 } 100%{ opacity:0; transform:translate(-50%,-140%) scale(1) } }
        .manana-score{ position:absolute; font-weight:900; color:#fff; white-space:nowrap; text-shadow:0 0 10px #ffd884, 0 2px 4px rgba(0,0,0,.8); animation:manana-score .9s ease-out forwards; }
        @keyframes manana-winbanner{ 0%{ transform:scale(.4) rotate(-4deg); opacity:0 } 24%{ transform:scale(1.14) rotate(1deg); opacity:1 } 44%{ transform:scale(1) rotate(0) } 82%{ transform:scale(1); opacity:1 } 100%{ transform:scale(1.06); opacity:0 } }
        .manana-winbanner{ animation:manana-winbanner 1.5s cubic-bezier(.3,1.3,.4,1) forwards; }
        @keyframes manana-winkicker{ 0%,12%{ opacity:0; transform:translateY(6px) } 30%{ opacity:1; transform:none } 82%{ opacity:1 } 100%{ opacity:0 } }
        .manana-winkicker{ animation:manana-winkicker 1.5s ease-out forwards; }
      `}</style>

      {desk ? (
      <div data-desk-layout className="relative z-10 mx-auto flex h-[100svh] max-w-[1200px] gap-6 px-4 py-6">
        <aside data-panel="left" className="flex w-[240px] shrink-0 flex-col">
          {hudHeader}
          {hudStats}
          {hudGoal}
          <div data-keys-hint className="mt-auto text-[11px] leading-relaxed text-slate-500">{LABELS.keysHint}</div>
        </aside>
        <div ref={boardWrapRef} className="flex min-w-0 flex-1 items-center justify-center">
          {boardEl}
        </div>
        <aside data-panel="right" className="flex w-[240px] shrink-0 flex-col gap-4 pt-14">
          {surgeBar}
          {legend}
        </aside>
      </div>
      ) : (
      <div className="relative z-10 max-w-[620px] mx-auto px-1.5 sm:px-4 py-3 sm:py-6 min-h-[100svh] flex flex-col">
        {hudHeader}

        {hudStats}

        {hudGoal}


        {/* board fits the leftover height — the whole 8x8 stays on screen, no scroll.
            100cqmin = the smaller of the wrapper's w/h, so the square never overflows either axis */}
        <div ref={boardWrapRef} className="flex-1 min-h-0 flex flex-col sm:flex-row items-center justify-center gap-2 sm:gap-3 w-full">
        {boardEl}
        {surgeBar}
        </div>

        <footer className="mt-3 shrink-0 text-center text-[10px] text-slate-600">
          {LABELS.specialsLine}
        </footer>
      </div>
      )}
    </div>
  )
}
