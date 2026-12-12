'use client'

// VORANYX — the Silt arena. You're a worm of Ather-light: steer toward your pointer,
// graze dross + seeds to grow (first seed paints you), gather motes to BOOST, and
// keep your head off everyone's body while the void ring closes in. Stop eating and
// you sublimate back to the blank thread. Vector-glow, camera-followed, world-space
// deep (no fixed backdrop — it pans). Core sim lives in lib/voranyx.ts.

import { useCallback, useEffect, useRef, useState } from 'react'
import ArcadeCabinet from '../_components/ArcadeCabinet'
import DeskPhone from '../_components/DeskPhone'
import { StartButton, useStartKey } from '../_components/ArcadeStart'
import { mulberry32 } from '@/lib/arcade/rng'
import { useNoScroll } from '@/lib/arcade/useNoScroll'
import { screenMaxW, deckMaxW, cabinetMaxW, SIDE_MIN_W } from '@/lib/arcade/fit'
// Alex 12-07 ("the bar on the left of the screen taking up too much space"): the screen is SQUARE (was 3:4) so the field
// takes the width the side panel gave back, and the panel is narrow (its rows wrap; see the style block at the bottom).
// The silt draws to whatever size the canvas is (camera-follow), so only the view widens.
const VX_W = 480, VX_H = 480
const VX_PANEL_W = 176 // was the shared 236; the key plate's widest row (W A S D / mouse + steer) still fits
import {
  makeWorld,
  player,
  steer,
  cursorHeading,
  keysHeading,
  setBoost,
  tick,
  score,
  length,
  afkHeading,
  AFK_TIME,
  zoomTarget,
  easeZoom,
  viewZoom,
  loadBest,
  saveBest,
  bodyRadius,
  FALL_TIME,
  FLARE_TIME,
  SWALLOW_BULGE,
  segCount,
  BOOST_MAX,
  magnetReach,
  advanceWave,
  type World,
  type Wyrm,
  type Element,
  type LifeDive,
} from './lib/voranyx'
// M544 s3: the life game on desktop behind ?lives=1 (named serpents, Return banks, a fall writes the memorial)
import { MemorialCardView } from './LifeHall'
import HomeScreen from './HomeScreen' // M544 home: the amber den replaces the s3 hall's look
import WheelScreen from './WheelScreen' // M544 s4
import { load as loadLives, save as saveLives, hatch as hatchLife, endRunReturn, endRunFall, type Account, type MemorialCard } from './lib/lives'
import { diveOf, newRun, feed, returnShown, returnIn, startSink, sinkDone, sinkProgress, resultOf, runPips, runSeconds, causeOf, type LifeRun } from './lib/life-run'
import { buy as buyNode, coilId, shedId } from './lib/wheel'
import { countdownLine, line, skinRegrowLine } from './lib/lines'
import { sfx } from './lib/sfx'
import { isNewBest, ringNear } from '@/lib/arcade/sfx-takes'
import { ELEM_COLOR, BLANK, HOT, SKELETON, SKINS, DEFAULT_SKIN, elementColor, skinById, markingFor, type Marking, type Skin } from './lib/serpent'
import { drawSerpent } from './lib/serpent-draw'
import { lifeLook, type LifeLook } from './lib/stage-looks'
import { drawSilt } from './lib/silt-draw'
import { drawCavernsFloor, drawAncient, lastCaverns, cavernsContrast, HEAD_ANG as ANCIENT_HEAD_ANG } from './lib/caverns-draw' // M544 caverns: the life game's arena look
import { stage as siltStage, type Arch } from './lib/silt'
import { drawLookSheet } from './lib/stage-sheet'
import { sizeTier } from './lib/size-tiers'
import { drawTierSheet, tierProbe } from './lib/tier-sheet'
import { SKIN_TIERS, loadTop, loadSkin, saveSkin, isUnlocked, recordPeak, loadStreak, recordRunDay } from './lib/progress'
import { dailySeed, loadDailyBest, saveDailyBest, dailyShare, copyShare } from '@/lib/arcade/daily'
import { DailyNo } from '@/lib/arcade/DailyNo'
import DailyLeaderboard from '../_components/DailyLeaderboard'
import ArcadeControls from '../_components/ArcadeControls'
import TouchHud from './TouchHud'
import { touchHudOn, TOUCH_ZOOM, PORTRAIT_H, fillScreenH } from './lib/touch-hud'
import { fmtScore } from '@/lib/arcade/format'

const ATHER = '#37e6ff'
const VOID_WARN = 520 // world units from the void edge at which the cue starts
const OVER_DELAY_MS = 700 // the game-over overlay holds while your body dissolves
const VOID_EDGE = '#c86bff'
const MAGNET_COL = '#ff5cc8' // magnet power-up (pull)
const STASIS_COL = '#ffe08a' // stasis / "infinity" power-up (no drain)
// what the last frame drew, per serpent (the prod probe reads it: head kind, first-node marking, skin)
const TIER_OFF = { off: false, drop: [] as string[] } // M556 s1: the probe's A/B switch (the fps read with and without the tiers); s2: drop single features (core, trail, stack, sheen, halo) for a per-feature fps read
const PROBE_HOLD = { on: false } // M556 s2: the probe holds the sim still (the draw runs on) so a big-rival fps scene stays alive while read
const DRAWN: { id: number; isPlayer: boolean; head: string; marking: Marking; skin: string; beads: number; stage?: number; pair?: string | null; pairLevel?: number; grown?: number; feats?: string[] }[] = []

// world-space ambient drift specks (parallax with the camera)
const SPECKS = (() => {
  const r = mulberry32(0x511)
  return Array.from({ length: 300 }, () => ({ x: (r() - 0.5) * 6800, y: (r() - 0.5) * 6800, s: 0.5 + r() * 1.3, p: r() * 6.28 }))
})()

function taunt(mass: number): string {
  if (mass < 26) return 'Back to the blank thread. The Silt barely felt you pass.'
  if (mass < 60) return 'A fair length. The dross will remember the shape of you.'
  if (mass < 120) return 'You grew bold down there in the dark.'
  return 'A leviathan of the Silt. Something old finally looked up.'
}

export default function VoranyxPage() {
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const worldRef = useRef<World | null>(null)
  const seedRef = useRef(1)
  const startedRef = useRef(false)
  const overRef = useRef(false)
  const camRef = useRef({ x: 0, y: 0 })
  const syncT = useRef(0)
  const powT = useRef({ magnet: 0, stasis: 0 }) // M494 s2: a pickup = its timer jumping up
  const ringRef = useRef(false) // M494 s2b: inside the void ring's edge band now
  const keysRef = useRef<Set<string>>(new Set()) // WASD / arrows held right now (desktop)
  const skinRef = useRef<Skin>(SKINS[DEFAULT_SKIN]) // your serpent's skin (data on the one skeleton)
  const probedRef = useRef(false) // a prod-check hook touched this run: it never saves a best
  // M427 s4 AFK: a 5-min serpentine-loop autopilot (t0 = world time it began, base = heading then); null = off
  const afkRef = useRef<{ t0: number; base: number } | null>(null)
  // M427 s4 zoom: the player's own camera zoom (client-only), eased toward its target, on top of the growth zoom
  const zoomRef = useRef({ user: 1, target: 1 })

  const [started, setStarted] = useState(false)
  const [over, setOver] = useState(false)
  // M494 s4b: the quiet attract loop on the title (before the first run) only (yay row or ?take=, else nothing); `start` stops it
  useEffect(() => (!started && !over ? sfx.armLoop('attract') : undefined), [started, over])
  const [len, setLen] = useState(0) // live length
  const [peak, setPeak] = useState(0) // the score: the peak length this run (M427 s4)
  const [afk, setAfk] = useState(false)
  // M471 s2: Esc / P (or the window losing focus, unless AFK is on) pauses a live run
  const [paused, setPaused] = useState(false)
  const pausedRef = useRef(false); pausedRef.current = paused
  const overAtRef = useRef(0) // when the Scattered card showed (a held key must not skip it)
  const [best, setBest] = useState(0)
  const [boostPct, setBoostPct] = useState(100)
  const [muted, setMuted] = useState(false)
  const [mode, setMode] = useState<'endless' | 'daily'>('endless')
  const modeRef = useRef(mode); modeRef.current = mode
  const [dailyBest, setDailyBest] = useState(0)
  const [shared, setShared] = useState(false)
  // M427 s5: skin unlocks by peak length + the daily streak (device store, beside the best)
  const [top, setTop] = useState(0)
  const [skinId, setSkinId] = useState<string>(DEFAULT_SKIN)
  const [streak, setStreak] = useState(0)
  const [opened, setOpened] = useState<string[]>([])
  const previewRef = useRef(false) // ?skin= preview: shows that skin, never saves a pick
  // M544 s3 life game (?lives=1 only; off = the arcade exactly as before)
  const livesRef = useRef(false)
  const [lives, setLives] = useState(false)
  const [acct, setAcct] = useState<Account | null>(null)
  const acctRef = useRef<Account | null>(null); acctRef.current = acct
  const [wheelSlot, setWheelSlot] = useState<number | null>(null) // M544 s4: the wheel screen open for this slot
  const lifeRunRef = useRef<LifeRun | null>(null)
  const lifeLookRef = useRef<LifeLook | null>(null) // M544 s4c: the diving life's shed look (fixed for the run)
  const [lifeHud, setLifeHud] = useState({ ret: false, sink: 0, pips: 0, retIn: 60 })
  // M557: the spare skin chip (none = not bought / not grown yet) + the `skin grown` toast
  const [skinHud, setSkinHud] = useState<{ st: 'none' | 'up' | 'torn' | 'regrow'; n: number; toast: boolean }>({ st: 'none', n: 0, toast: false })
  const spareRef = useRef<{ tornAt: number; toastTo: number; other: number | null; flareAt?: number }>({ tornAt: -1, toastTo: -1, other: null })
  // M544 s6a: the portrait touch HUD (?lives=1 on a touch screen: coarse pointer, a touch seen, or ?touch=1)
  const [touchUi, setTouchUi] = useState(false)
  const touchUiRef = useRef(false); touchUiRef.current = touchUi
  const [fillH, setFillH] = useState<number | null>(null) // s6b: the portrait screen's height, grown to fill the phone
  const [lifePeak, setLifePeak] = useState(0) // s3b: the life's peak over every run, so the HUD peak matches the card
  const [card, setCard] = useState<MemorialCard | null>(null)

  useNoScroll()

  const boot = useCallback((dive?: LifeDive) => {
    let seed: number
    if (modeRef.current === 'daily') seed = dailySeed()
    else { seedRef.current = (seedRef.current * 1103515245 + 12345) >>> 0; seed = seedRef.current ^ (Date.now() >>> 0) }
    const w = makeWorld(seed, 6, dive)
    worldRef.current = w
    probedRef.current = false
    ringRef.current = false
    afkRef.current = null
    setAfk(false)
    setPaused(false); pausedRef.current = false
    const p = player(w)!
    camRef.current = { x: p.x, y: p.y }
    overRef.current = false
    setOver(false)
    setShared(false)
    setOpened([])
    setLen(length(w))
    setPeak(score(w))
  }, [])

  // ── M544 s3 life game (?lives=1) ───────────────────────────────────────────
  // back to the hall: the run is over (a return banked, or the memorial card was read)
  const toHall = useCallback(() => {
    lifeRunRef.current = null; lifeLookRef.current = null
    startedRef.current = false; setStarted(false)
    setCard(null); setLifeHud({ ret: false, sink: 0, pips: 0, retIn: 60 })
    boot()
  }, [boot])
  // the sink ran out: the serpent lives, the run's points + seeds are banked
  const finishReturn = useCallback((r: LifeRun, t: number) => {
    lifeRunRef.current = null
    overRef.current = true // the sim stops this frame
    const a0 = acctRef.current
    if (a0) {
      const a1 = endRunReturn(a0, r.slot, resultOf(r, t))
      try { saveLives(localStorage, a1) } catch { /* storage unavailable */ }
      acctRef.current = a1; setAcct(a1)
    }
    toHall()
  }, [toHall])
  const tryReturn = useCallback(() => {
    const w = worldRef.current, r = lifeRunRef.current
    if (!w || !r || overRef.current || pausedRef.current || !returnShown(r, w.t)) return
    afkRef.current = null; setAfk(false)
    setBoost(w, false)
    lifeRunRef.current = startSink(r, w.t)
    setLifeHud((h) => ({ ...h, ret: false }))
  }, [])
  const onHatch = useCallback((slot: number, name: string, niche: Element) => {
    const a0 = acctRef.current
    if (!a0) return false
    const h = hatchLife(a0, slot, name, niche, Date.now())
    if (!h.ok) return false
    try { saveLives(localStorage, h.a) } catch { /* storage unavailable */ }
    acctRef.current = h.a; setAcct(h.a)
    return true
  }, [])
  // M544 s4: buy one wheel level for a slot's serpent (the rules live in lib/wheel.ts), saved at once
  const onBuyNode = useCallback((slot: number, id: string) => {
    const a0 = acctRef.current, l = a0?.slots[slot]
    if (!a0 || !l) return
    const b = buyNode(l.wheel, id)
    if (!b.ok) return
    const slots = a0.slots.slice(); slots[slot] = { ...l, wheel: b.w }
    const a1 = { ...a0, slots }
    try { saveLives(localStorage, a1) } catch { /* storage unavailable */ }
    acctRef.current = a1; setAcct(a1)
  }, [])
  const dive = useCallback((slot: number) => {
    const life = acctRef.current?.slots[slot]
    if (!life || startedRef.current) return
    sfx.ensure(); sfx.play('start')
    boot(diveOf(life))
    const w = worldRef.current!
    lifeRunRef.current = newRun(slot, w.t, player(w)!.mass)
    lifeLookRef.current = lifeLook(life.wheel) // s4c: the look the last shed left (junctions bought since show at the next one)
    setLifeHud({ ret: false, sink: 0, pips: 0, retIn: 60 }); setLifePeak(life.peak)
    setSkinHud({ st: 'none', n: 0, toast: false }); spareRef.current = { tornAt: -1, toastTo: -1, other: null }
    if (touchUiRef.current) zoomRef.current = { user: TOUCH_ZOOM, target: TOUCH_ZOOM } // s6a: eased out ~15% on the phone
    startedRef.current = true; setStarted(true)
  }, [boot])

  const pickMode = (m: 'endless' | 'daily') => {
    if (m === modeRef.current) return
    sfx.ensure(); sfx.play('select') // M494 s2b: silent until its row is yay
    modeRef.current = m
    setMode(m)
    boot()
  }
  const onShare = async () => {
    if (await copyShare(dailyShare('Voranyx', peak))) {
      setShared(true)
      window.setTimeout(() => setShared(false), 1800)
    }
  }

  useEffect(() => {
    seedRef.current = Date.now() >>> 0
    if (new URLSearchParams(window.location.search).get('lives') === '1') {
      livesRef.current = true; setLives(true)
      try { setAcct(loadLives(localStorage)) } catch { /* storage unavailable */ }
    }
    boot()
    setMuted(sfx.isMuted())
    setBest(loadBest())
    setDailyBest(loadDailyBest('voranyx'))
    setTop(loadTop(localStorage))
    setStreak(loadStreak(localStorage))
    if (!previewRef.current) { const id = loadSkin(localStorage); skinRef.current = SKINS[id]; setSkinId(id) }
  }, [boot])
  // M544 s6a: the touch HUD shows on a touch screen in the life game only (the arcade + desktop keep the deck + mouse)
  useEffect(() => {
    if (!lives) return
    const forced = new URLSearchParams(window.location.search).get('touch') === '1'
    const coarse = typeof window.matchMedia === 'function' && window.matchMedia('(pointer: coarse)').matches
    if (touchHudOn(true, coarse, false, forced)) { setTouchUi(true); return }
    const seen = (e: PointerEvent) => { if (e.pointerType === 'touch') setTouchUi(touchHudOn(true, coarse, true, forced)) }
    window.addEventListener('pointerdown', seen, true)
    return () => window.removeEventListener('pointerdown', seen, true)
  }, [lives])
  // s6b: on the touch HUD the screen fills the phone's height (the housing is centred: grow until the gap = FILL_GAP)
  useEffect(() => {
    if (!(touchUi && lives)) { setFillH(null); return }
    const fit = () => {
      const sc = document.querySelector('[data-vx-screen]') as HTMLElement | null
      const ho = sc?.closest('[data-ac-housing]') as HTMLElement | null
      if (!sc || !ho) return
      const s = sc.getBoundingClientRect(), h = ho.getBoundingClientRect()
      const want = fillScreenH(window.innerHeight, h.height, s.height, s.width)
      setFillH((cur) => (cur !== null && Math.abs(cur - want) < 2 ? cur : want))
    }
    fit()
    const raf = requestAnimationFrame(fit)
    window.addEventListener('resize', fit)
    return () => { cancelAnimationFrame(raf); window.removeEventListener('resize', fit) }
  }, [touchUi, lives, started])
  const pickSkin = (id: string) => {
    if (!isUnlocked(id, top) || !saveSkin(localStorage, id as keyof typeof SKINS)) return
    skinRef.current = skinById(id); setSkinId(id); previewRef.current = false
    sfx.ensure(); sfx.play('select') // M494 s2b
  }

  // ── render + sim loop ────────────────────────────────────────────────────────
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

      if (startedRef.current && !overRef.current && !pausedRef.current && !PROBE_HOLD.on) {
        // keyboard steer is sampled per frame (a held key keeps pulling the heading around, like the
        // stick held at its rim); the cursor and the stick steer on their own events. Last input wins.
        const kh = keysHeading(keysRef.current)
        if (kh !== null) steer(w, kh)
        const afkNow = afkRef.current, pa = player(w)
        if (afkNow && pa) {
          if (w.t - afkNow.t0 >= AFK_TIME) { afkRef.current = null; setAfk(false) }
          else steer(w, afkHeading(w.t - afkNow.t0, afkNow.base, pa.x, pa.y, w.radius))
        }
        const ev = tick(w, dt)
        const lr0 = lifeRunRef.current
        if (lr0) {
          const lr = feed(lr0, ev, player(w)?.mass ?? 0)
          lifeRunRef.current = lr
          if (lr.sinkAt !== null) setBoost(w, false) // the sink: boost off, steering live, still hittable
          if (!ev.died && sinkDone(lr, w.t)) finishReturn(lr, w.t)
        }
        if (ev.ate) sfx.play('eat')
        if (ev.seed) sfx.play('seed')
        if (ev.killed) sfx.play('kill')
        // M557/M558: the skin tears with a flare (the bright burst cue) / grows (the toast)
        if (ev.skin === 'torn') { sfx.play('kill'); spareRef.current.toastTo = -1; setSkinHud((h) => (h.toast ? { ...h, toast: false } : h)); spareRef.current.tornAt = w.t; spareRef.current.other = player(w)?.ghost ?? null; spareRef.current.flareAt = w.flares?.at(-1)?.t0 }
        if (ev.skin === 'grown') spareRef.current.toastTo = w.t + 2
        if (ev.died) {
          sfx.play('death')
          overRef.current = true // the sim stops now; the overlay waits for the body to dissolve
          afkRef.current = null; setAfk(false)
          let newBest = false // M494 s2b: the end card's `best` cue (silent until its row is yay); a probed run never saves, never bests
          const fallen = lifeRunRef.current
          if (fallen) {
            // M544 s3: hardcore. The run's points die with it; the life goes to the memorial hall, its sheds to the legacy
            lifeRunRef.current = null
            const a0 = acctRef.current
            if (a0) {
              const a1 = endRunFall(a0, fallen.slot, resultOf(fallen, w.t), causeOf(ev.cause), Date.now())
              try { saveLives(localStorage, a1) } catch { /* storage unavailable */ }
              acctRef.current = a1; setAcct(a1); setCard(a1.memorial[0] ?? null)
            }
          } else if (probedRef.current) { /* a probed run never saves */ }
          else if (modeRef.current === 'daily') { newBest = isNewBest(score(w), loadDailyBest('voranyx')); setDailyBest(saveDailyBest('voranyx', score(w))) }
          else { newBest = isNewBest(score(w), loadBest()); setBest(saveBest(score(w))) }
          // every finished run counts toward skins + the streak (cosmetic, this device only)
          if (!fallen) try {
            const r = recordPeak(localStorage, score(w)); setTop(r.top); setOpened(r.opened)
            setStreak(recordRunDay(localStorage))
          } catch { /* storage unavailable */ }
          setLen(length(w)); setPeak(score(w))
          const dead = w
          window.setTimeout(() => { if (worldRef.current === dead) { overAtRef.current = performance.now(); setOver(true); if (newBest) sfx.play('best') } }, OVER_DELAY_MS)
        }
        const p = player(w)
        if (p && p.surging) sfx.play('boost')
        // M494 s2b: the void ring closing on you (entering the edge band; silent until its row is yay)
        if (p && !overRef.current) { const [fire, near] = ringNear(Math.hypot(p.x, p.y), w.radius, ringRef.current); ringRef.current = near; if (fire) sfx.play('ring') }
        // M494 s2: magnet / stasis pickups have no synth (silent today); each plays its row's take once Alex votes it yay
        if (p) { if (p.magnetT > powT.current.magnet) sfx.play('magnet'); if (p.stasisT > powT.current.stasis) sfx.play('stasis'); powT.current = { magnet: p.magnetT, stasis: p.stasisT } }
        syncT.current += dt
        if (syncT.current >= 0.1) {
          syncT.current = 0; setLen(length(w)); setPeak(score(w)); if (p) setBoostPct((p.boost / BOOST_MAX) * 100)
          const lr = lifeRunRef.current, life = lr && acctRef.current?.slots[lr.slot]
          if (lr && life) setLifeHud({ ret: returnShown(lr, w.t), sink: sinkProgress(lr, w.t), pips: runPips(lr, life), retIn: returnIn(lr, w.t) })
          if (w.skinOwned && p) {
            const sk = spareRef.current, toast = w.t < sk.toastTo
            if (p.skin) setSkinHud({ st: 'up', n: 0, toast })
            else if (w.skinRegrowAt != null) setSkinHud({ st: w.t - sk.tornAt < 1.2 ? 'torn' : 'regrow', n: Math.max(1, Math.ceil(w.skinRegrowAt - w.t)), toast })
            else setSkinHud({ st: 'none', n: 0, toast })
          }
        }
      }

      const zr = zoomRef.current
      zr.user = easeZoom(zr.user, zr.target, dt)
      const afkLeft = afkRef.current ? Math.max(0, AFK_TIME - (w.t - afkRef.current.t0)) : null
      const lrs = lifeRunRef.current
      render(canvas, w, ts, camRef.current, startedRef.current && !overRef.current, skinRef.current, zr.user, afkLeft, lrs ? sinkProgress(lrs, w.t) : 0, lrs ? lifeLookRef.current : null, livesRef.current)
    }
    raf = requestAnimationFrame(draw)
    // read-only probe for the prod turn check (M427 s2): the player's heading + eased turn rate
    ;(window as unknown as { __vxTurn?: () => unknown }).__vxTurn = () => {
      const w = worldRef.current, p = w && player(w)
      return p ? { a: p.angle, v: p.angVel, t: w!.t } : null
    }
    // read-only probes for the M427 s4 prod check: the AFK autopilot + the eased camera zoom
    const ro = window as unknown as Record<string, unknown>
    ro.__vxAfk = () => { const w = worldRef.current, a = afkRef.current; return { on: !!a, left: a && w ? AFK_TIME - (w.t - a.t0) : 0 } }
    ro.__vxZoom = () => { const w = worldRef.current, p = w && player(w); const z = zoomRef.current; return { user: z.user, target: z.target, view: viewZoom(p?.mass, z.user) } }
    // M427 s5: what the device store holds now (top peak, picked skin, streak today) + the skin you wear
    ro.__vxProgress = () => ({ top: loadTop(localStorage), skin: loadSkin(localStorage), wearing: skinRef.current.id, streak: loadStreak(localStorage), streakRaw: localStorage.getItem('voranyx.streak') })
    ro.__vxScore = () => { const w = worldRef.current, p = w && player(w); return p ? { length: Math.round(p.mass), peak: Math.round(p.peak) } : null }
    // M427 s3: ?skin=<id> previews a skin on your serpent (skins are data; unlocks are a later slice).
    // ?probe=1 arms the prod check's hooks; a probed run never saves a best.
    const q = new URLSearchParams(window.location.search)
    if (q.get('skin')) { previewRef.current = true; skinRef.current = skinById(q.get('skin')); setSkinId(skinRef.current.id) }
    if (q.get('probe') === '1') {
      const hook = window as unknown as Record<string, unknown>
      // what the last frame drew: head kind + first-node marking + skin per serpent
      hook.__vxLook = () => {
        const w = worldRef.current, p = w && player(w)
        return { drawn: DRAWN.map((d) => ({ ...d })), element: p?.element ?? null, expect: markingFor(p?.element ?? null), mass: p ? Math.round(p.mass) : 0 }
      }
      // M544 s4c: the stage-look sheet (4 elements x 5 stages + the 4 pairs) drawn off the game, as a data URL
      hook.__vxLookSheet = (w = 1600) => {
        const c = document.createElement('canvas')
        drawLookSheet(c, w)
        return c.toDataURL('image/jpeg', 0.9)
      }
      // M556 s1: the size tiers: the sheet (the same serpent at each length, play zoom) + a fixed-pose draw per mass
      hook.__vxTierSheet = (masses?: number[]) => { const c = document.createElement('canvas'); const feats = drawTierSheet(c, masses); return { url: c.toDataURL('image/jpeg', 0.9), feats } }
      hook.__vxTierProbe = (mass: number) => tierProbe(mass)
      // a life's size cap (wheel.ts sizeCap: 300..5000), null = none: the probe grows a life past it to read any tier
      hook.__vxCap = (cap: number | null) => { const w = worldRef.current; if (!w || modeRef.current === 'daily') return false; probedRef.current = true; w.cap = cap ?? undefined; return true }
      hook.__vxTierOff = (off: boolean) => { TIER_OFF.off = !!off; return TIER_OFF.off }
      hook.__vxTierDrop = (keys: string[]) => { TIER_OFF.drop = Array.isArray(keys) ? keys.filter((k) => ['core', 'trail', 'stack', 'sheen', 'glow', 'halo'].includes(k)) : []; return TIER_OFF.drop }
      hook.__vxHold = (on: boolean) => { if (modeRef.current === 'daily') return false; probedRef.current = true; PROBE_HOLD.on = !!on; return PROBE_HOLD.on }
      // n rivals at this length, coiled round you in view (the fps read with several big worms on screen)
      hook.__vxBigRivals = (n: number, mass: number) => {
        const w = worldRef.current, p = w && player(w)
        if (!w || !p || modeRef.current === 'daily') return 0
        probedRef.current = true
        const os = w.wyrms.filter((x) => !x.isPlayer && x.alive).slice(0, n)
        // concentric rings on the side AWAY from your own coil (__vxGiant curls you to +90 deg), 200 apart: no head
        // starts on a body, so the read is of big worms alive on screen
        const cx = p.x - Math.cos(p.angle + Math.PI / 2) * 1150, cy = p.y - Math.sin(p.angle + Math.PI / 2) * 1150
        os.forEach((o, k) => {
          o.mass = o.grown = mass; o.swallows = []
          const R = 300 + k * 200, a0 = p.angle + Math.PI / 2 + 0.5 + k * 0.4, L = segCount(mass)
          const tr: number[] = []
          for (let i = 0; i < L; i++) { const a = a0 - (i * 6) / R; tr.push(cx + Math.cos(a) * R, cy + Math.sin(a) * R) }
          o.trail = tr; o.x = tr[0]; o.y = tr[1]; o.angle = o.target = a0 + Math.PI / 2
        })
        return os.length
      }
      // a seed of this element right in front of your head (the real eat path paints you)
      hook.__vxSeed = (element: Element) => {
        const w = worldRef.current, p = w && player(w)
        if (!w || !p || modeRef.current === 'daily') return false // never on the shared daily board
        probedRef.current = true
        for (const k of [12, 24, 36]) w.food.push({ x: p.x + Math.cos(p.angle) * k, y: p.y + Math.sin(p.angle) * k, kind: 'seed', element })
        return true
      }
      // a giant: mass + a coiled body laid behind the head, stasis so it holds while the fps is read
      // M427 s4: set your length (a shrink after a peak), and end the run (your head past the void ring)
      hook.__vxMass = (mass: number) => {
        const w = worldRef.current, p = w && player(w)
        if (!w || !p || modeRef.current === 'daily') return false
        probedRef.current = true
        p.mass = p.grown = mass; p.swallows = []
        return true
      }
      // M494 s2b: your head just inside the void ring's edge band (the `ring` cue), alive
      // M544 caverns: what the last frame drew of the arena look (null = the arcade floor), + the floor's contrast table
      hook.__vxCaverns = () => (livesRef.current && lifeRunRef.current ? lastCaverns : null)
      hook.__vxCavernsContrast = (z: number) => cavernsContrast(z)
      hook.__vxNearAncient = (back = 0, da = 0.05) => { // your head inside the rim beside the Ancient's head (its eye peeks); back = units further in, da = radians round the rim from its head
        const w = worldRef.current, p = w && player(w)
        if (!w || !p || modeRef.current === 'daily') return false
        probedRef.current = true
        const a = ANCIENT_HEAD_ANG + da, r = w.radius - 200 - back
        p.x = r * Math.cos(a); p.y = r * Math.sin(a); p.angle = a - Math.PI / 2 - 0.5; p.stasisT = 60
        p.trail = Array.from({ length: p.trail.length }, (_, i) => i % 2 === 0 ? p.x - Math.cos(p.angle) * 6 * (i >> 1) : p.y - Math.sin(p.angle) * 6 * (i >> 1))
        camRef.current = { x: p.x, y: p.y }
        return true
      }
      hook.__vxRadius = (r: number) => { const w = worldRef.current; if (!w || modeRef.current === 'daily') return false; probedRef.current = true; w.radius = r; return true }
      hook.__vxEdge = () => {
        const w = worldRef.current, p = w && player(w)
        if (!w || !p || modeRef.current === 'daily') return false
        probedRef.current = true
        p.x = (w.radius - 150) * Math.cos(p.angle); p.y = (w.radius - 150) * Math.sin(p.angle)
        return true
      }
      hook.__vxKill = () => {
        const w = worldRef.current, p = w && player(w)
        if (!w || !p || modeRef.current === 'daily') return false
        probedRef.current = true
        p.x = (w.radius + 50) * Math.cos(p.angle); p.y = (w.radius + 50) * Math.sin(p.angle)
        return true
      }
      // M544 s3b: a rival's body laid across your head (the next tick is a `rival` fall, not the edge)
      // M557 s2: ahead = u in front of your head to lay it (0 = through the head; a few u ahead = a real head-on approach, so
      // the bump's contact normal is the body's, not a degenerate one along it)
      hook.__vxRival = (ahead = 0) => {
        const w = worldRef.current, p = w && player(w), o = w?.wyrms.find((x) => !x.isPlayer && x.alive)
        if (!w || !p || !o || modeRef.current === 'daily') return false
        probedRef.current = true
        const nx = -Math.sin(p.angle), ny = Math.cos(p.angle) // across your heading, its head well to one side
        const ax = Math.cos(p.angle) * ahead, ay = Math.sin(p.angle) * ahead
        o.trail = Array.from({ length: 60 }, (_, i) => { const k = (i >> 1) - 8; return i % 2 === 0 ? p.x + ax + nx * 6 * k : p.y + ay + ny * 6 * k })
        o.x = o.trail[0]; o.y = o.trail[1]
        return true
      }
      // M557/M558: the spare skin state + the last bump (distance from your head to the body you struck, and whether it lives)
      hook.__vxSkin = () => {
        const w = worldRef.current, p = w && player(w)
        if (!w || !p) return null
        const o = w.wyrms.find((x) => x.id === spareRef.current.other)
        let sep = -1
        if (o) { sep = Infinity; for (let i = 10; i < o.trail.length; i += 2) sep = Math.min(sep, Math.hypot(o.trail[i] - p.x, o.trail[i + 1] - p.y)) }
        // s2: the nearest point of your whole body to its whole body (the after-shot waits until the two read apart on screen)
        let gap = -1
        if (o) { gap = Infinity; for (let i = 0; i < p.trail.length; i += 4) for (let j = 0; j < o.trail.length; j += 4) gap = Math.min(gap, Math.hypot(o.trail[j] - p.trail[i], o.trail[j + 1] - p.trail[i + 1])) }
        return { owned: !!w.skinOwned, up: !!p.skin, regrowIn: w.skinRegrowAt == null ? null : w.skinRegrowAt - w.t, t: w.t, alive: p.alive, flares: w.flares?.length ?? 0,
          other: spareRef.current.other, otherAlive: o ? o.alive : null, flareAt: spareRef.current.flareAt ?? null, tornAt: spareRef.current.tornAt, sep, gap, reach: o ? bodyRadius(o.grown) + bodyRadius(p.grown) * 0.8 : null }
      }
      // a skin flare at your head, render only (the look sheet's flare frame: a torn skin's flare lasts 0.6 s)
      hook.__vxFlare = () => { const w = worldRef.current, p = w && player(w); if (!w || !p) return false; (w.flares ??= []).push({ x: p.x, y: p.y, element: p.element, t0: w.t }); return true }
      // pull the regrow in to n s from now (the check reads the countdown, then watches it grow back without waiting 30 s)
      hook.__vxSkinSoon = (n: number) => { const w = worldRef.current; if (!w || w.skinRegrowAt == null) return false; probedRef.current = true; w.skinRegrowAt = w.t + n; return true }
      // M544 s3 life game: the store + the live run; push the run clock ahead (the return chip at 60 s); give a life sheds
      hook.__vxLife = () => {
        const w = worldRef.current, r = lifeRunRef.current
        let stored: Account | null = null
        try { stored = loadLives(localStorage) } catch { /* none */ }
        const p = w && player(w)
        return { lives: livesRef.current, stored, run: r && w ? { slot: r.slot, t: runSeconds(r, w.t), intake: r.intake, sinking: r.sinkAt !== null, ret: returnShown(r, w.t) } : null,
          // s6a: the touch HUD's reads (the heading the stick set, boost held, loop on, paused, zoom)
          ctl: { touch: touchUiRef.current, target: p ? p.target : null, boosting: p ? !!p.boosting : false, afk: !!afkRef.current, paused: pausedRef.current, zoom: zoomRef.current.user } }
      }
      // steer for the centre (a headless check has no hand on the stick: the spawn heading would coast into the edge)
      hook.__vxHome = () => {
        const w = worldRef.current, p = w && player(w)
        if (!w || !p || modeRef.current === 'daily') return false
        probedRef.current = true
        if (Math.hypot(p.x, p.y) > 300) steer(w, Math.atan2(-p.y, -p.x))
        return true
      }
      hook.__vxRunAhead = (sec: number) => {
        const r = lifeRunRef.current
        if (!r) return false
        probedRef.current = true
        lifeRunRef.current = { ...r, t0: r.t0 - sec }
        return true
      }
      hook.__vxLifeShed = (slot: number, n: number, coil = 0) => {
        const a = acctRef.current, l = a?.slots[slot]
        if (!a || !l || lifeRunRef.current) return false
        let wh = { ...l.wheel, points: l.wheel.points + 999 }
        for (let s = 1; s <= n; s++) for (let k = 0; k < 3; k++) { const b = buyNode(wh, shedId(wh.niche, s)); if (!b.ok) return b.why; wh = b.w }
        for (let c = 0; c < coil; c++) { const b = buyNode(wh, coilId(wh.niche, c < 3 ? 1 : 2)); if (!b.ok) return b.why; wh = b.w } // s5: coil levels
        wh = { ...wh, points: l.wheel.points }
        const slots = a.slots.slice(); slots[slot] = { ...l, wheel: wh }
        const a1 = { ...a, slots }
        saveLives(localStorage, a1); acctRef.current = a1; setAcct(a1)
        return true
      }
      // M544 s4: set a life's unspent points / legacy / lifetime seeds (the wheel check buys with them through the UI)
      // M559: the dive's forage multipliers (wheel §2b) as the live world holds them, + the player's magnet reach
      hook.__vxForage = () => { const w = worldRef.current, p = w && player(w); return w && p ? { forage: w.forage ?? null, reach: magnetReach(w, p) } : null }
      hook.__vxLifeGrant = (slot: number, g: { points?: number; legacy?: number; seeds?: Partial<Record<Element, number>> }) => {
        const a = acctRef.current, l = a?.slots[slot]
        if (!a || !l || lifeRunRef.current) return false
        const wh = { ...l.wheel, points: g.points ?? l.wheel.points, legacy: g.legacy ?? l.wheel.legacy, ateSeeds: { ...l.wheel.ateSeeds, ...(g.seeds ?? {}) } }
        const slots = a.slots.slice(); slots[slot] = { ...l, wheel: wh }
        const a1 = { ...a, slots }
        saveLives(localStorage, a1); acctRef.current = a1; setAcct(a1)
        return true
      }
      // M544 s5: the solo Silt. What is laid + who acted; stage an archetype's trigger; a hard turn (stasis); your head on a
      // sleeping giant / into a grey patch
      hook.__vxSilt = () => {
        const w = worldRef.current, p = w && player(w)
        if (!w?.silt) return null
        const arch: Record<string, number> = {}
        for (const s of w.wyrms) if (!s.isPlayer && s.alive && s.arch) arch[s.arch] = (arch[s.arch] ?? 0) + 1
        const inGrey = !!p && w.silt.grey.some((g) => Math.hypot(p.x - g.x, p.y - g.y) < g.r)
        return { grey: w.silt.grey.length, giants: w.silt.giants.length, acts: { ...w.silt.acts }, arch, coil: w.coil ?? 0, mass: p?.mass ?? 0, alive: !!p?.alive, inGrey, youStruck: !!w.silt.youStruck, t: w.t }
      }
      hook.__vxStage = (arch: Arch | 'fall') => { const w = worldRef.current; if (!w) return null; probedRef.current = true; return siltStage(w, arch) }
      hook.__vxTurnTest = () => {
        const w = worldRef.current, p = w && player(w)
        if (!w || !p) return false
        probedRef.current = true
        p.stasisT = 60; p.target = p.angle + 2.4
        return true
      }
      hook.__vxOnGiant = (off = 0) => { // off > 0: alive beside the coil, heading along it (a look shot)
        const w = worldRef.current, p = w && player(w), g = w?.silt?.giants[0]
        if (!w || !p || !g) return false
        probedRef.current = true
        const a = Math.atan2(g.trail[41] - g.cy, g.trail[40] - g.cx)
        p.x = g.trail[40] + Math.cos(a) * off; p.y = g.trail[41] + Math.sin(a) * off; p.trail = [p.x, p.y]
        if (off) { p.angle = p.target = a + Math.PI / 2; p.angVel = 0; p.stasisT = 30 }
        camRef.current = { x: p.x, y: p.y }
        return true
      }
      hook.__vxIntoGrey = () => {
        const w = worldRef.current, p = w && player(w), g = w?.silt?.grey[0]
        if (!w || !p || !g) return false
        probedRef.current = true
        p.x = g.x - g.r * 0.9; p.y = g.y; p.trail = [p.x, p.y]; p.angle = p.target = 0; p.angVel = 0; p.stasisT = 0
        camRef.current = { x: p.x, y: p.y }
        return true
      }
      hook.__vxGiant = (mass: number) => {
        const w = worldRef.current, p = w && player(w)
        if (!w || !p || modeRef.current === 'daily') return false // never on the shared daily board
        probedRef.current = true
        p.mass = p.grown = mass
        p.stasisT = 60
        p.swallows = []
        const pts = segCount(mass)
        const R = Math.min(1400, w.radius * 0.45)
        // a circle through the head, tangent to the heading, curling one way: the body coils behind you
        const cxw = p.x + Math.cos(p.angle + Math.PI / 2) * R, cyw = p.y + Math.sin(p.angle + Math.PI / 2) * R
        const a0 = Math.atan2(p.y - cyw, p.x - cxw)
        const tr: number[] = [p.x, p.y]
        for (let i = 1; i < pts; i++) {
          const rr = R * (1 - 0.35 * (i / pts)) // spiral in a little so the coil never lies on itself
          const a = a0 - (i * 6) / R
          tr.push(cxw + Math.cos(a) * rr, cyw + Math.sin(a) * rr)
        }
        p.trail = tr
        return true
      }
    }
    return () => cancelAnimationFrame(raf)
  }, [])

  // START owns launching the run (flip started WITHOUT committing a heading — the worm coasts on its
  // spawn heading so you can read the silt; your first stick input then steers). Decoupled from movement.
  const start = useCallback(() => {
    if (startedRef.current || overRef.current || livesRef.current) return // the life game launches from a slot's dive
    sfx.ensure(); sfx.play('start') // M494 s2: silent until its row is yay
    startedRef.current = true
    setStarted(true)
  }, [])
  useStartKey(start, !started && !over) // Enter / Space also start

  // DECK steering: the cabinet stick gives a -1..1 vector; steer the worm toward it past a deadzone.
  // Releasing the stick leaves the last heading (the worm keeps gliding). Steers only once launched.
  // M427 s4 AFK: F (or the header's afk button) starts a 5-min serpentine loop; any steer/boost/key ends it.
  // Zoom does not end it (it only moves the camera). The worm stays live: it eats, burns and can die.
  const endAfk = useCallback(() => { if (afkRef.current) { afkRef.current = null; setAfk(false) } }, [])
  const toggleAfk = useCallback(() => {
    const w = worldRef.current, p = w && player(w)
    if (afkRef.current) { endAfk(); return }
    if (!startedRef.current || overRef.current || pausedRef.current || !w || !p || !p.alive) return
    setBoost(w, false)
    afkRef.current = { t0: w.t, base: p.angle }
    setAfk(true)
  }, [endAfk])

  const deckStick = useCallback((x: number, y: number) => {
    if (!startedRef.current || overRef.current || pausedRef.current) return
    if (Math.hypot(x, y) > 0.2 && worldRef.current) { endAfk(); steer(worldRef.current, Math.atan2(y, x)) }
  }, [endAfk])

  // dedicated boost (touch thumb + Space) — acts only once launched
  const boostOn = useCallback(() => { if (!startedRef.current || overRef.current || pausedRef.current || lifeRunRef.current?.sinkAt != null) return; endAfk(); if (worldRef.current) setBoost(worldRef.current, true) }, [endAfk])
  const boostOff = useCallback(() => { if (worldRef.current) setBoost(worldRef.current, false) }, [])
  // M544 s6a: the floating stick's heading (screen = world axes) and the 72 px thumb button
  const touchSteer = useCallback((h: number) => {
    if (!startedRef.current || overRef.current || pausedRef.current || !worldRef.current) return
    endAfk(); steer(worldRef.current, h)
  }, [endAfk])
  const touchBoost = useCallback((on: boolean) => { if (on) boostOn(); else boostOff() }, [boostOn, boostOff])
  const zoomBy = useCallback((deltaY: number) => { const z = zoomRef.current; z.target = zoomTarget(z.target, deltaY) }, [])
  useEffect(() => {
    const kd = (e: KeyboardEvent) => {
      if (e.key === 'Escape' || e.key === 'p' || e.key === 'P') return // the pause keys (their own listener); they never end AFK
      if (e.code === 'Space') { e.preventDefault(); boostOn(); return }
      const k = e.key.toLowerCase()
      if (k === 'f') { if (!e.repeat) toggleAfk(); return }
      if (k === 'r' && livesRef.current) { if (!e.repeat) tryReturn(); return }
      if (k === '=' || k === '+') { zoomBy(-100); return }
      if (k === '-' || k === '_') { zoomBy(100); return }
      endAfk()
      if (k.startsWith('arrow')) e.preventDefault() // arrows would scroll the page under the cabinet
      keysRef.current.add(k)
    }
    const ku = (e: KeyboardEvent) => { if (e.code === 'Space') boostOff(); else keysRef.current.delete(e.key.toLowerCase()) }
    const blur = () => keysRef.current.clear() // a key released in another window never sends keyup here
    window.addEventListener('keydown', kd); window.addEventListener('keyup', ku); window.addEventListener('blur', blur)
    return () => { window.removeEventListener('keydown', kd); window.removeEventListener('keyup', ku); window.removeEventListener('blur', blur) }
  }, [boostOn, boostOff, toggleAfk, zoomBy, endAfk, tryReturn])
  // wheel zoom on the screen (non-passive: the page must not scroll under it)
  useEffect(() => {
    const c = canvasRef.current
    if (!c) return
    const wh = (e: WheelEvent) => { e.preventDefault(); zoomBy(e.deltaMode === 1 ? e.deltaY * 33 : e.deltaY) }
    c.addEventListener('wheel', wh, { passive: false })
    return () => c.removeEventListener('wheel', wh)
  }, [zoomBy])

  // CURSOR steering (desktop): the worm chases the mouse, measured from its HEAD on screen (the camera
  // eases, so the head is near centre, not at it). Mouse only — a phone steers from the deck stick, and
  // a thumb on the screen must not fight it. Holding the button boosts, like Space.
  const onCanvasMove = useCallback((e: React.PointerEvent<HTMLCanvasElement>) => {
    if (e.pointerType !== 'mouse' || !startedRef.current || overRef.current || pausedRef.current) return
    const w = worldRef.current, p = w && player(w)
    if (!w || !p) return
    if (Math.abs(e.movementX) + Math.abs(e.movementY) > 0) endAfk()
    const r = e.currentTarget.getBoundingClientRect()
    const zoom = viewZoom(p.mass, zoomRef.current.user), cam = camRef.current
    const head = { x: (p.x - cam.x) * zoom + r.width / 2, y: (p.y - cam.y) * zoom + r.height / 2 }
    const h = cursorHeading(head, { x: e.clientX - r.left, y: e.clientY - r.top })
    if (h !== null) steer(w, h)
  }, [endAfk])
  const onCanvasDown = useCallback((e: React.PointerEvent<HTMLCanvasElement>) => {
    if (e.pointerType !== 'mouse') return
    e.preventDefault()
    onCanvasMove(e)
    boostOn()
  }, [onCanvasMove, boostOn])
  const onCanvasUp = useCallback((e: React.PointerEvent<HTMLCanvasElement>) => { if (e.pointerType === 'mouse') boostOff() }, [boostOff])

  const restart = useCallback(() => { sfx.ensure(); if (livesRef.current) toHall(); else boot() }, [boot, toHall])

  // M471 s2 pause: Esc / P toggles a live run; the window losing focus (blur / hidden tab) pauses it,
  // EXCEPT while AFK is on (AFK is the walk-away mode: it keeps looping when you leave the window).
  // Esc / P pause AFK too (the sim holds, so the AFK clock holds) and resume it where it was.
  const live = started && !over
  useEffect(() => {
    if (!live) return
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== 'Escape' && e.key !== 'p' && e.key !== 'P') return
      if (e.repeat) return
      e.preventDefault()
      setPaused((v) => !v)
    }
    const hold = () => { if (!afkRef.current) setPaused(true) }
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
  // pausing lets go of boost + held keys, so the worm does not resume mid-surge
  useEffect(() => {
    if (!paused) return
    keysRef.current.clear()
    if (worldRef.current) setBoost(worldRef.current, false)
  }, [paused])
  // M471 s2: the Scattered card takes Enter / Space = dive again (not a held key, not while a button has focus)
  useEffect(() => {
    if (!over) return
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
  }, [over, restart])
  const toggleMute = () => { sfx.ensure(); const m = !sfx.isMuted(); sfx.setMuted(m); setMuted(m) }

  const lowBoost = boostPct <= 18

  return (
    <ArcadeCabinet gameId="voranyx" wall={1} maxWidth={cabinetMaxW(VX_W, VX_H)} panelW={VX_PANEL_W}>
      {/* M468: tighter chrome gaps so the housing fits a 1280x800 window; the screen keeps its M462 size */}
      <div className="w-full flex items-center justify-between mb-1.5" style={{ maxWidth: cabinetMaxW(VX_W, VX_H) }}>
        {/* M427 s4: AFK toggle (phone + desktop; F on a keyboard) — a header button, so the deck keeps one button */}
        <button aria-label="AFK" onClick={toggleAfk} className={`text-[10px] tracking-[0.2em] uppercase font-mono w-10 text-left ${afk ? 'text-[#37e6ff]' : 'text-[#37e6ff]/50 hover:text-[#37e6ff]'}`}>afk</button>
        <div data-vx-sub className="text-center">
          {/* M462: the title is the cabinet MARQUEE now (ArcadeCabinet) */}
          <div className="gx-label text-[9px] text-[#7fd8e6]/40 mt-0.5">worms of the silt</div>
        </div>
        <button aria-label={muted ? 'turn sound on' : 'turn sound off'} onClick={toggleMute} className="text-[10px] tracking-[0.2em] uppercase text-[#37e6ff]/50 hover:text-[#37e6ff] font-mono w-10 text-right">{muted ? 'muted' : 'sound'}</button>
      </div>

      {/* s3b: the hall has no run, so no stale length row (flag off: always shown) */}
      {!(lives && !started) && <div data-vx-score className="w-full mb-1 flex items-center gap-x-3 gap-y-1 font-mono" style={{ maxWidth: cabinetMaxW(VX_W, VX_H) }}>
        <span className="gx-label text-[9px] text-[#7fd8e6]/40">length</span>
        <span className="gx-value text-[#e8feff] text-lg leading-none" style={{ textShadow: '0 0 8px #37e6ff70' }}>{fmtScore(len)}</span>
        <span data-vx-peak className="gx-label text-[9px] text-[#7fd8e6]/40 ml-1">peak {fmtScore(lives ? Math.max(lifePeak, peak) : peak)}</span>
        {lives
          ? <span data-vx-pips={lifeHud.pips} title={line('voranyx.help.points')} className="flex items-center gap-1 ml-1 cursor-help"><span data-vx-pips-label className="gx-label !normal-case text-[9px] text-[#7fd8e6]/40">{line('voranyx.ui.points')}</span>{Array.from({ length: 5 }, (_, i) => <span key={i} aria-hidden="true" className="inline-block w-2 h-2 rotate-45" style={{ background: i < lifeHud.pips ? ATHER : 'transparent', border: `1px solid ${ATHER}`, boxShadow: i < lifeHud.pips ? `0 0 6px ${ATHER}` : 'none' }} />)}</span>
          : <span className="gx-label text-[9px] text-[#7fd8e6]/30 ml-1">best {fmtScore(best)}</span>}
        <div data-vx-boost className="flex-1 flex items-center gap-2 ml-auto max-w-[170px]">
          <div className="flex-1 h-2 rounded-full bg-white/[0.05] overflow-hidden">
            <div className="h-full rounded-full transition-all duration-100" style={{ width: `${boostPct}%`, background: lowBoost ? '#ff5d9e' : '#37e6ff', boxShadow: `0 0 10px ${lowBoost ? '#ff5d9e' : '#37e6ff'}` }} />
          </div>
          <span className="gx-label text-[9px] text-[#7fd8e6]/40">boost</span>
        </div>
      </div>}

      {/* s6a: on the touch HUD the screen is portrait (the deck is gone, its height goes to the screen) */}
      <div data-vx-screen className="gx-chrome relative w-full" style={{ maxWidth: touchUi && lives ? screenMaxW(VX_W, VX_H * PORTRAIT_H, 120) : screenMaxW(VX_W, VX_H), aspectRatio: touchUi && lives ? `${VX_W} / ${VX_H * PORTRAIT_H}` : `${VX_W} / ${VX_H}`, ...(touchUi && lives && fillH ? { height: fillH } : {}), ['--gx-accent' as string]: '#37e6ff' } as React.CSSProperties}>
        <canvas
          ref={canvasRef}
          className="w-full h-full block rounded-md touch-none cursor-crosshair"
          onPointerMove={onCanvasMove}
          onPointerDown={onCanvasDown}
          onPointerUp={onCanvasUp}
          onPointerLeave={onCanvasUp}
        />
        <div className="pointer-events-none absolute inset-0 rounded-md vx-crt" />

        {!started && lives && acct && <HomeScreen acct={acct} onHatch={onHatch} onDive={dive} onWheel={setWheelSlot} />}
        {!started && lives && acct && wheelSlot !== null && acct.slots[wheelSlot] && (
          <WheelScreen name={acct.slots[wheelSlot]!.name} w={acct.slots[wheelSlot]!.wheel} onBuy={(id) => onBuyNode(wheelSlot, id)} onBack={() => setWheelSlot(null)} />
        )}

        {live && lives && touchUi && !paused && <TouchHud loopOn={afk} onSteer={touchSteer} onBoost={touchBoost} onLoop={toggleAfk} />}
        {live && lives && lifeHud.sink === 0 && !paused && (
          <div data-vx-return-row className="absolute left-2 bottom-2 flex items-center gap-2">
            {lifeHud.ret
              ? <button data-vx-return onClick={tryReturn} className="gx-label !normal-case text-[11px] text-[#04040a] bg-[#37e6ff] hover:bg-[#7df0ff] px-4 py-1.5 rounded-[2px]" style={{ boxShadow: '0 0 14px #37e6ff80' }}>
                  {line('voranyx.life.return')}{!touchUi && <> <span className="opacity-60 font-mono">R</span></>}
                </button>
              : <span data-vx-return-wait={lifeHud.retIn} title={line('voranyx.help.return')} className="gx-label !normal-case text-[11px] text-[#37e6ff]/45 border border-[#37e6ff]/25 bg-[#04040a]/70 px-4 py-1.5 rounded-[2px] font-mono cursor-help">
                  {countdownLine(lifeHud.retIn)}
                </span>}
            <span data-vx-banks={lifeHud.pips} title={line('voranyx.help.points')} className="flex items-center gap-1 font-mono text-[10px] text-[#9fd6e0]/75 bg-[#04040a]/70 px-1.5 py-0.5 rounded-sm">
              {line('voranyx.ui.banks')} {lifeHud.pips}
              <span aria-hidden="true" className="inline-block w-2 h-2 rotate-45" style={{ background: ATHER, boxShadow: `0 0 6px ${ATHER}` }} />
            </span>
            {skinHud.st !== 'none' && (
              <span data-vx-skin={skinHud.st} className="font-mono text-[10px] px-1.5 py-0.5 rounded-sm bg-[#04040a]/70 border"
                style={{ color: skinHud.st === 'up' ? '#fff1d8' : skinHud.st === 'torn' ? '#ffb080' : '#9fd6e0b0', borderColor: skinHud.st === 'up' ? `${elementColor(worldRef.current?.niche ?? null)}aa` : '#ffffff22' }}>
                {skinHud.st === 'up' ? line('voranyx.hud.skin.ready') : skinHud.st === 'torn' ? line('voranyx.hud.skin.torn') : skinRegrowLine(skinHud.n)}
              </span>
            )}
          </div>
        )}
        {live && lives && skinHud.toast && (
          <div data-vx-skin-toast className="pointer-events-none absolute left-1/2 top-3 -translate-x-1/2 font-mono text-[12px] text-[#fff1d8] bg-[#04040a]/75 px-3 py-1 rounded-sm" style={{ textShadow: '0 0 8px #37e6ff' }}>
            {line('voranyx.hud.skin.early')}
          </div>
        )}
        {live && lives && lifeHud.sink > 0 && (
          <div data-vx-sink className="pointer-events-none absolute left-2 bottom-2 flex flex-col gap-1">
            <span data-vx-sink-label className="font-mono text-[10px] text-[#9fd6e0]/80">{line('voranyx.ui.sink')}</span>
            <div className="w-28 h-2 rounded-full bg-white/[0.08] overflow-hidden">
              <div className="h-full bg-[#37e6ff]" style={{ width: `${lifeHud.sink * 100}%`, boxShadow: '0 0 8px #37e6ff' }} />
            </div>
          </div>
        )}

        {!started && !lives && (
          <div className="pointer-events-none absolute inset-0 isolate overflow-hidden flex flex-col items-center justify-center gap-3 rounded-md text-center px-6">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src="/voranyx/card.webp" alt="" aria-hidden="true" className="absolute inset-0 -z-10 h-full w-full object-cover opacity-[0.6]" />
            <div className="absolute inset-0 -z-10 bg-[#04040a]/62" />
            <div className="gx-title text-[#37e6ff] text-2xl tracking-[0.3em] uppercase" style={{ textShadow: '0 0 18px #37e6ff' }}>Voranyx</div>
            <p className="text-[11px] leading-relaxed text-[#9fd6e0]/80 max-w-[290px]">
              <DeskPhone desk="steer with the mouse or W A S D. graze the dross, swallow a seed to take its colour, gather motes to boost. keep eating or you fade. never put your head into another worm." phone="drag the stick to steer. graze the dross, swallow a seed to take its colour, gather motes to boost. keep eating or you fade. never put your head into another worm." />
            </p>
            {/* the finds, in the glyphs the silt draws them with — learn them here, read them out there */}
            <div className="flex flex-wrap justify-center items-center gap-x-3 gap-y-1 text-[9px] font-mono tracking-wider text-[#9fd6e0]/70 -mt-1 max-w-[300px]">
              <span className="flex items-center gap-1 whitespace-nowrap"><Glyph kind="seed" /> seed · colour</span>
              <span className="flex items-center gap-1 whitespace-nowrap"><Glyph kind="mote" /> mote · boost</span>
              <span className="flex items-center gap-1 whitespace-nowrap"><Glyph kind="magnet" /> magnet · pulls</span>
              <span className="flex items-center gap-1 whitespace-nowrap"><Glyph kind="stasis" /> stasis · no fade</span>
            </div>
            <div className="gx-label pointer-events-auto flex items-center gap-1.5 mt-0.5 text-[10px]">
              {(['endless', 'daily'] as const).map((m) => (
                <button key={m} onClick={() => pickMode(m)}
                  className={`px-3 py-1.5 rounded-sm border transition-colors ${mode === m ? 'text-[#04040a] bg-[#37e6ff] border-[#37e6ff]' : 'text-[#37e6ff]/55 border-[#37e6ff]/25 hover:text-[#37e6ff]'}`}>
                  {m === 'daily' ? <>daily #<DailyNo /></> : m}
                </button>
              ))}
            </div>
            {mode === 'daily' && <div className="text-[9px] font-mono text-[#7fd8e6]/45 tracking-wider -mt-1">same silt for everyone today</div>}
            {/* M427 s5: skins open by peak length; a locked one shows the length it needs */}
            <div data-vx-skins className="gx-label pointer-events-auto flex items-center gap-1.5 text-[9px]">
              {SKIN_TIERS.map((t) => {
                const open = top >= t.need, on = skinId === t.id
                return (
                  <button key={t.id} data-skin={t.id} data-locked={open ? '0' : '1'} disabled={!open} onClick={() => pickSkin(t.id)}
                    title={open ? t.id : `reach length ${fmtScore(t.need)}`}
                    className={`px-2 py-1 rounded-sm border transition-colors ${on ? 'text-[#04040a] bg-[#37e6ff] border-[#37e6ff]' : open ? 'text-[#37e6ff]/70 border-[#37e6ff]/30 hover:text-[#37e6ff]' : 'text-[#7fd8e6]/30 border-[#7fd8e6]/15 cursor-not-allowed'}`}>
                    {open ? SKINS[t.id].name : `locked · ${fmtScore(t.need)}`}
                  </button>
                )
              })}
            </div>
            {streak > 0 && <div data-vx-streak className="text-[9px] font-mono text-[#7fd8e6]/55 tracking-wider -mt-1">streak {fmtScore(streak)} {streak === 1 ? 'day' : 'days'}</div>}
            <div className="mt-1"><StartButton accent={ATHER} onStart={start} hint={<DeskPhone desk="or press Enter · then steer" phone="then steer to dive" />} /></div>
          </div>
        )}

        {live && paused && (
          <div data-pause className="absolute inset-0 flex flex-col items-center justify-center gap-3 rounded-md bg-[#04040a]/72 text-center">
            <div className="gx-title text-lg tracking-[0.3em] uppercase text-[#37e6ff]" style={{ textShadow: '0 0 14px #37e6ff' }}>paused</div>
            <button data-pause-resume autoFocus onClick={() => setPaused(false)} className="gx-label text-[11px] text-[#04040a] bg-[#37e6ff] hover:bg-[#7df0ff] px-5 py-2 rounded-[2px]" style={{ boxShadow: '0 0 18px #37e6ff80' }}>
              resume
            </button>
            <span className="text-[9px] font-mono tracking-[0.18em] uppercase text-[#37e6ff]/50">Esc · P</span>
          </div>
        )}

        {over && lives && (
          <div data-vx-fell className="absolute inset-0 z-10 overflow-y-auto bg-[#04040a]/92 rounded-md">
            <div className="min-h-full flex flex-col items-center justify-center gap-3 px-6 py-4">
              {card && <div className="w-full max-w-[340px]"><MemorialCardView c={card} fresh /></div>}
              <button data-vx-hall-back onClick={toHall} className="gx-label !normal-case text-[12px] text-[#04040a] bg-[#37e6ff] hover:bg-[#7df0ff] px-5 py-1.5 rounded-[2px]" style={{ boxShadow: '0 0 18px #37e6ff80' }}>{line('voranyx.ui.back')} →</button>
            </div>
          </div>
        )}

        {over && !lives && (
          <div className="absolute inset-0 overflow-y-auto bg-[#04040a]/75 rounded-md">
           <div className="min-h-full flex flex-col items-center justify-center gap-2.5 text-center px-6 py-4">
            <div className="gx-title text-[#c86bff] text-lg tracking-[0.3em] uppercase" style={{ textShadow: '0 0 14px #c86bff' }}>Scattered</div>
            <div className="gx-label text-[9px] text-[#7fd8e6]/45 -mb-1">peak length</div>
            <div className="gx-value font-mono text-[#e8feff] text-3xl leading-none" style={{ textShadow: '0 0 12px #37e6ff80' }}>{fmtScore(peak)}</div>
            {len !== peak && <div className="text-[10px] font-mono text-[#7fd8e6]/50 tracking-wider -mt-1">final {len}</div>}
            <p className="text-[11px] leading-relaxed text-[#9fd6e0]/80 italic max-w-[280px]">{taunt(peak)}</p>
            <div className="text-[10px] font-mono text-[#7fd8e6]/50 tracking-wider">
              {mode === 'daily'
                ? <>daily #<DailyNo /> · best {fmtScore(dailyBest)}{peak >= dailyBest && peak > 0 ? ' ✦ today’s best' : ''}</>
                : <>best {fmtScore(best)}{peak >= best && peak > 0 ? ' ✦ new best' : ''}</>}
            </div>
            {opened.length > 0 && <div data-vx-opened className="text-[10px] font-mono text-[#f0c860] tracking-wider">skin unlocked: {opened.map((id) => SKINS[id as keyof typeof SKINS].name).join(', ')}</div>}
            {streak > 0 && <div data-vx-streak className="text-[10px] font-mono text-[#7fd8e6]/50 tracking-wider -mt-1">streak {fmtScore(streak)} {streak === 1 ? 'day' : 'days'}</div>}
            <div className="flex items-center gap-2 mt-1">
              <button onClick={restart} className="gx-label text-[11px] text-[#04040a] bg-[#37e6ff] hover:bg-[#7df0ff] px-5 py-2 rounded-[2px]" style={{ boxShadow: '0 0 18px #37e6ff80' }}>dive again →</button>
              {mode === 'daily' && (
                <button onClick={onShare} className="gx-label text-[11px] text-[#37e6ff] border border-[#37e6ff]/40 hover:border-[#37e6ff] px-5 py-2 rounded-[2px] transition-colors">{shared ? 'copied ✓' : 'share'}</button>
              )}
            </div>
            {mode === 'daily' && <DailyLeaderboard gameId="voranyx" accent="#37e6ff" score={peak} className="mt-1.5" />}
           </div>
          </div>
        )}
      </div>

      {/* the cabinet control deck — steer stick + a BOOST button (screen stays a clean display); s3b: not in the hall */}
      {!(lives && !started) && !(lives && touchUi) && <ArcadeControls
        accent="#37e6ff"
        maxWidth={deckMaxW}
        stick
        onStick={deckStick}
        buttons={[{ id: 'boost', label: 'Boost', glyph: '»', hint: 'space', size: 'lg' }]}
        onPress={boostOn}
        onRelease={boostOff}
        hint="drag the stick to steer · hold boost to surge"
        keyLegend={[{ keys: 'W A S D / mouse', label: 'steer' }, { keys: 'Space / click', label: 'boost' }, { keys: 'F', label: 'afk 5 min' }, { keys: 'Esc / P', label: 'pause' }, { keys: 'wheel / + -', label: 'zoom' }, ...(lives ? [{ keys: 'R', label: line('voranyx.ui.key.return') }] : [])]}
      />}


      <style jsx>{`
        .vx-crt {
          background:
            radial-gradient(ellipse at center, transparent 60%, rgba(0,0,0,0.5) 100%),
            repeating-linear-gradient(0deg, rgba(0,0,0,0) 0px, rgba(0,0,0,0) 2px, rgba(0,0,0,0.13) 3px, rgba(0,0,0,0) 4px);
          animation: vx-flicker 5s infinite steps(60);
          mix-blend-mode: multiply;
        }
        @keyframes vx-flicker { 0%,97%,100% { opacity: 1; } 98% { opacity: 0.94; } 99% { opacity: 0.98; } }
        /* the narrow desktop side panel (ArcadeCabinet's side media block): the subtitle goes (the panel's tagline says it),
           the score row wraps and the boost bar takes its own full-width line */
        @media (hover: hover) and (pointer: fine) and (min-width: ${SIDE_MIN_W}px) {
          [data-vx-sub] { display: none; }
          [data-vx-score] { flex-wrap: wrap; }
          [data-vx-boost] { flex-basis: 100%; max-width: none; margin-left: 0; }
        }
      `}</style>
    </ArcadeCabinet>
  )
}

// ── rendering ───────────────────────────────────────────────────────────────────
function render(canvas: HTMLCanvasElement, w: World, ts: number, cam: { x: number; y: number }, live: boolean, playerSkin: Skin, userZoom: number, afkLeft: number | null, sink = 0, playerLook: LifeLook | null = null, caverns = false) {
  const dpr = Math.min(2, typeof window !== 'undefined' ? window.devicePixelRatio || 1 : 1)
  const cw = canvas.clientWidth || 440
  const ch = canvas.clientHeight || 587
  if (canvas.width !== cw * dpr || canvas.height !== ch * dpr) {
    canvas.width = cw * dpr
    canvas.height = ch * dpr
  }
  const ctx = canvas.getContext('2d')!
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
  ctx.fillStyle = '#04040a'
  ctx.fillRect(0, 0, cw, ch)
  ctx.lineCap = 'round'
  ctx.lineJoin = 'round'
  const t = ts / 1000

  const p = player(w)
  // camera eases toward the player head
  if (p) {
    cam.x += (p.x - cam.x) * (live ? 0.12 : 1)
    cam.y += (p.y - cam.y) * (live ? 0.12 : 1)
  }
  // zoom out harder as you grow so a mid-game worm sees room ahead of it (was 0.95 - mass*0.0019,
  // which barely backed off — 0.855 at mass 50). Steeper slope + lower floor: ~0.74 at mass 50,
  // floors at 0.5 (whole closing ring in view) from ~mass 96 up.
  // M427 s4: x the player's own eased zoom (wheel / + -), client-only
  const zoom = viewZoom(p?.mass, userZoom)
  const toX = (wx: number) => (wx - cam.x) * zoom + cw / 2
  const toY = (wy: number) => (wy - cam.y) * zoom + ch / 2

  if (caverns) {
    // M544 caverns (?lives=1): the Voranyx Caverns floor (take C, pre-rendered tiles) + the sleeping Ancient as the rim
    drawCavernsFloor(ctx, toX(0), toY(0), zoom, cw, ch, w.radius)
    drawAncient(ctx, w.radius, toX, toY, zoom, t, cw, ch, cam, p ? { x: p.x, y: p.y } : null)
  } else {
    // ambient specks (world-space; only those near view)
    for (const s of SPECKS) {
      const sx = toX(s.x), sy = toY(s.y)
      if (sx < -10 || sx > cw + 10 || sy < -10 || sy > ch + 10) continue
      ctx.globalAlpha = 0.08 + 0.1 * (0.5 + 0.5 * Math.sin(t * 1.1 + s.p))
      ctx.fillStyle = '#7b6fa6'
      dot(ctx, sx, sy, s.s)
    }
    ctx.globalAlpha = 1

    // the void ring — the Silt's edge, closing in
    const cx = toX(0), cy = toY(0), rr = w.radius * zoom
    ctx.strokeStyle = VOID_EDGE
    ctx.globalAlpha = 0.55
    ctx.lineWidth = 2.5
    ctx.shadowBlur = 18
    ctx.shadowColor = VOID_EDGE
    ctx.beginPath(); ctx.arc(cx, cy, rr, 0, Math.PI * 2); ctx.stroke()
    // darken beyond the ring
    ctx.globalAlpha = 1
    ctx.shadowBlur = 0
    ctx.save()
    ctx.beginPath(); ctx.rect(0, 0, cw, ch); ctx.arc(cx, cy, rr, 0, Math.PI * 2, true)
    ctx.fillStyle = 'rgba(10,4,18,0.66)'
    ctx.fill('evenodd')
    ctx.restore()
  }
  if (w.silt) drawSilt(ctx, w.silt, toX, toY, zoom, t, cw, ch) // M544 s5: grey patches + sleeping giants (life game only)

  const bw0 = 40 // cull margin for the fallen
  // food
  for (const f of w.food) {
    const fx = toX(f.x), fy = toY(f.y)
    if (fx < -8 || fx > cw + 8 || fy < -8 || fy > ch + 8) continue
    if (f.kind === 'seed') {
      const c = f.element ? ELEM_COLOR[f.element] : BLANK
      ctx.fillStyle = c; ctx.shadowBlur = 10; ctx.shadowColor = c
      diamond(ctx, fx, fy, 4 + 0.6 * Math.sin(t * 4 + f.x))
    } else if (f.kind === 'mote') {
      // a mote is a spark: four points, slowly turning — it reads as ENERGY, not as a fat dross
      ctx.fillStyle = ATHER; ctx.shadowBlur = 9; ctx.shadowColor = ATHER
      spark(ctx, fx, fy, 3.6 + 0.5 * Math.sin(t * 6 + f.y), t * 0.9 + f.x)
    } else if (f.kind === 'magnet' || f.kind === 'stasis') {
      // rare power-ups — the glyph says WHAT it does (horseshoe pulls, ∞ never drains), the ring says RARE
      const col = f.kind === 'magnet' ? MAGNET_COL : STASIS_COL
      const p = 0.5 + 0.5 * Math.sin(t * 5 + f.x)
      ctx.shadowBlur = 14; ctx.shadowColor = col
      if (f.kind === 'magnet') magnet(ctx, fx, fy, 6.5, col)
      else infinity(ctx, fx, fy, 7, col)
      ctx.strokeStyle = col; ctx.globalAlpha = 0.35 + 0.35 * p; ctx.lineWidth = 1.2
      ctx.beginPath(); ctx.arc(fx, fy, 10 + p * 3, 0, Math.PI * 2); ctx.stroke(); ctx.globalAlpha = 1
    } else {
      ctx.fillStyle = '#9fb6c8'; ctx.shadowBlur = 5; ctx.shadowColor = '#9fb6c8'
      dot(ctx, fx, fy, 1.7)
    }
  }
  ctx.globalAlpha = 1; ctx.shadowBlur = 0

  // the fallen — a white flash, then the body scatters into the spill it left (wall-clock aged, so
  // the player's own death still plays out under a frozen sim)
  for (const f of w.fallen) {
    if (f._ts === undefined) f._ts = ts
    const k = (ts - f._ts) / 1000 / FALL_TIME
    if (k >= 1 || f.trail.length < 4) continue
    const col = elementColor(f.element)
    const br = bodyRadius(f.grown)
    const pts = slitherPoints({ trail: f.trail, dist: 0, boosting: false, boost: 0, swallows: [] }, br, zoom, toX, toY, cw, ch)
    const flash = k < 0.18
    ctx.fillStyle = flash ? HOT : col
    ctx.shadowBlur = flash ? 22 : 10; ctx.shadowColor = flash ? HOT : col
    ctx.globalAlpha = flash ? 1 : 0.9 * (1 - k)
    const scatter = k * k * br * 3 // beads drift apart as the body lets go
    for (let i = 0; i < pts.length; i += 3) {
      const j = Math.sin(i * 12.9898) * 43758.5453
      const jit = j - Math.floor(j) - 0.5
      const x = pts[i] + jit * scatter, y = pts[i + 1] + (Math.cos(j) * 0.5) * scatter
      if (x < -bw0 || x > cw + bw0 || y < -bw0 || y > ch + bw0) continue
      dot(ctx, x, y, pts[i + 2] * (flash ? 1.15 : 1 - 0.6 * k))
    }
  }
  ctx.globalAlpha = 1; ctx.shadowBlur = 0

  // wyrms: every serpent (you + every rival) on the ONE crested skeleton (M427 s3), skinned by data
  DRAWN.length = 0
  for (const s of w.wyrms) {
    if (!s.alive || s.trail.length < 4) continue
    const br = bodyRadius(s.grown) // world units — what the swallow has landed, not what you scored
    const pts = slitherPoints(s, br, zoom, toX, toY, cw, ch)
    const look = s.isPlayer ? playerLook : null // M544 s4c: a life wears its shed look (the stage IS its skin)
    const skin = s.isPlayer && !look ? playerSkin : SKINS[DEFAULT_SKIN]
    if (s.isPlayer && sink > 0) ctx.filter = `opacity(${1 - 0.7 * sink})` // M544 s3: the return sink fades you down (still hittable); drawSerpent sets its own alphas
    const size0 = caverns && !TIER_OFF.off ? sizeTier(s.grown) : null // M556 s1: the size tiers (1k/2k/3k+) on every serpent in the life game
    const size = size0 && TIER_OFF.drop.length ? { ...size0, ...Object.fromEntries(TIER_OFF.drop.map((k) => [k, 0])) } : size0
    const feats: string[] = []
    if (s.skin) drawSpareSkinRim(ctx, pts, elementColor(s.element), t) // M557 s2: the spare skin's rim, an own-colour glow outline under the body
    const marking = drawSerpent(ctx, { pts, angle: s.angle, element: s.element, skin, isPlayer: s.isPlayer, hot: s.surging, t, cw, ch, look, ...(size ? { size, feats } : {}), ...(caverns && !TIER_OFF.off && !TIER_OFF.drop.includes('halo') ? { softHalo: true } : {}) }) // M556 s5: the soft-edged halo rides the tier switch (the fps A/B counts it)
    if (s.skin) drawSpareSkin(ctx, pts, elementColor(s.element), t) // M557: the spare skin, a thin shed-layer over the body
    DRAWN.push({ id: s.id, isPlayer: s.isPlayer, head: SKELETON.head, marking, skin: skin.id, beads: pts.length / 3, ...(look ? { stage: look.stage, pair: look.pair, pairLevel: look.pairLevel } : {}), ...(caverns ? { grown: Math.round(s.grown), feats } : {}) })
    if (s.isPlayer && sink > 0) ctx.filter = 'none'
  }
  ctx.globalAlpha = 1; ctx.shadowBlur = 0

  // M558 (s2: a burst, not a ring): a torn skin flares: a hot core in its own colour, thick rays thrown out, the shed-layer
  // flying off in curled flecks. Wall-clock aged
  for (const f of w.flares ?? []) {
    if (f._ts === undefined) f._ts = ts
    const k = (ts - f._ts) / 1000 / FLARE_TIME
    if (k >= 1) continue
    const fx = toX(f.x), fy = toY(f.y), col = elementColor(f.element), e = 1 - (1 - k) ** 2, zs = Math.max(0.8, zoom)
    const R = (22 + 46 * e) * zs, fade = 1 - k
    ctx.save()
    ctx.globalCompositeOperation = 'lighter'
    const g = ctx.createRadialGradient(fx, fy, 0, fx, fy, R)
    g.addColorStop(0, HOT); g.addColorStop(0.25, col); g.addColorStop(1, 'rgba(0,0,0,0)')
    ctx.globalAlpha = 0.95 * fade; ctx.fillStyle = g
    ctx.beginPath(); ctx.arc(fx, fy, R, 0, Math.PI * 2); ctx.fill()
    // rays: 12 tapered wedges, alternating long/short
    ctx.fillStyle = col; ctx.shadowBlur = 18; ctx.shadowColor = col
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * Math.PI * 2 + 0.2, L = R * (i % 2 ? 1.25 : 1.9), wd = 0.13
      ctx.beginPath(); ctx.moveTo(fx + Math.cos(a - wd) * R * 0.25, fy + Math.sin(a - wd) * R * 0.25)
      ctx.lineTo(fx + Math.cos(a) * L, fy + Math.sin(a) * L)
      ctx.lineTo(fx + Math.cos(a + wd) * R * 0.25, fy + Math.sin(a + wd) * R * 0.25); ctx.closePath(); ctx.fill()
    }
    // the torn layer: curled flecks of skin flung out
    ctx.strokeStyle = '#fff1d8'; ctx.lineWidth = 2.4 * zs; ctx.lineCap = 'round'; ctx.shadowBlur = 10
    for (let i = 0; i < 9; i++) {
      const a = (i / 9) * Math.PI * 2 + i * 0.7, r0 = R * (0.7 + 0.9 * e)
      const cx = fx + Math.cos(a) * r0, cy = fy + Math.sin(a) * r0
      ctx.beginPath(); ctx.arc(cx, cy, 5 * zs, a, a + Math.PI * 0.9); ctx.stroke()
    }
    ctx.restore()
  }
  ctx.globalAlpha = 1; ctx.shadowBlur = 0

  // ── power-up feedback ─────────────────────────────────────────────────────────
  const pl = w.wyrms.find((s) => s.isPlayer && s.alive)
  if (pl) {
    if (pl.magnetT > 0) {
      // a faint pull-ring around your head showing the magnet's reach
      const hx = toX(pl.trail[0]), hy = toY(pl.trail[1])
      ctx.strokeStyle = MAGNET_COL; ctx.globalAlpha = 0.16 + 0.1 * Math.sin(t * 5)
      ctx.lineWidth = 2; ctx.setLineDash([5, 7])
      ctx.beginPath(); ctx.arc(hx, hy, magnetReach(w, pl) * zoom, 0, Math.PI * 2); ctx.stroke() // M559: the mote pull widens it
      ctx.setLineDash([]); ctx.globalAlpha = 1
    }
    // the void-edge cue: the ring is 6400 across, and at zoom ~1 a small worm can be a screen from the
    // edge with no warning. A dashed arc glows on the screen edge facing the void, brightening as
    // it nears (from VOID_WARN units out), so the edge kill stops being a surprise.
    const dEdge = w.radius - Math.hypot(pl.x, pl.y)
    if (dEdge < VOID_WARN) {
      const k = 1 - Math.max(0, dEdge) / VOID_WARN // 0 far → 1 at the edge
      const ang = Math.atan2(pl.y, pl.x) // outward, toward the void
      const hx = toX(pl.x), hy = toY(pl.y)
      const R = Math.min(cw, ch) * 0.46
      ctx.strokeStyle = caverns ? '#b9a6d6' : VOID_EDGE; ctx.shadowBlur = 14 + 10 * k; ctx.shadowColor = caverns ? '#6b4f8f' : VOID_EDGE // caverns: the Ancient's breath
      ctx.globalAlpha = (0.18 + 0.55 * k) * (0.8 + 0.2 * Math.sin(t * (4 + 6 * k)))
      ctx.lineWidth = 2 + 2 * k; ctx.setLineDash([6, 8])
      ctx.beginPath(); ctx.arc(hx, hy, R, ang - 0.5 - 0.4 * k, ang + 0.5 + 0.4 * k); ctx.stroke()
      ctx.setLineDash([]); ctx.shadowBlur = 0; ctx.globalAlpha = 1
    }
    // active-effect badges (screen-fixed, top-left) with a live countdown
    let by = 22
    const badge = (kind: 'magnet' | 'stasis', label: string, col: string) => {
      ctx.shadowBlur = 6; ctx.shadowColor = col
      if (kind === 'magnet') magnet(ctx, 18, by - 4, 5, col); else infinity(ctx, 18, by - 4, 5.5, col)
      ctx.font = '600 11px ui-monospace, monospace'; ctx.textAlign = 'left'
      ctx.fillStyle = col
      ctx.fillText(label, 30, by); ctx.shadowBlur = 0; by += 17
    }
    if (pl.stasisT > 0) badge('stasis', 'STASIS ' + Math.ceil(pl.stasisT) + 's', STASIS_COL)
    if (pl.magnetT > 0) badge('magnet', 'MAGNET ' + Math.ceil(pl.magnetT) + 's', MAGNET_COL)
    if (afkLeft !== null) {
      const sec = Math.ceil(afkLeft)
      ctx.shadowBlur = 6; ctx.shadowColor = ATHER
      ctx.font = '600 11px ui-monospace, monospace'; ctx.textAlign = 'left'; ctx.fillStyle = ATHER
      ctx.fillText('AFK ' + Math.floor(sec / 60) + ':' + String(sec % 60).padStart(2, '0'), 12, by); ctx.shadowBlur = 0; by += 17
    }
  }
}

// the same four glyphs as the canvas draws, for the intro legend (SVG so they sit in the HTML overlay)
function Glyph({ kind }: { kind: 'seed' | 'mote' | 'magnet' | 'stasis' }) {
  const col = kind === 'seed' ? BLANK : kind === 'mote' ? ATHER : kind === 'magnet' ? MAGNET_COL : STASIS_COL
  return (
    <svg width="14" height="14" viewBox="-8 -8 16 16" aria-hidden="true" style={{ filter: `drop-shadow(0 0 3px ${col})` }}>
      {kind === 'seed' && <path d="M0 -6 L6 0 L0 6 L-6 0 Z" fill={col} />}
      {kind === 'mote' && <path d="M0 -6 L1.8 -1.8 L6 0 L1.8 1.8 L0 6 L-1.8 1.8 L-6 0 L-1.8 -1.8 Z" fill={col} />}
      {kind === 'magnet' && (
        <g fill="none" stroke={col} strokeWidth="3">
          <path d="M-4.5 -1 A4.5 4.5 0 0 1 4.5 -1 M-4.5 -1 V3.5 M4.5 -1 V3.5" />
          <path d="M-4.5 4.5 V6 M4.5 4.5 V6" stroke={HOT} strokeWidth="3.4" />
        </g>
      )}
      {kind === 'stasis' && <path d="M0 0 C2 -4 6.5 -4 6.5 0 C6.5 4 2 4 0 0 C-2 -4 -6.5 -4 -6.5 0 C-6.5 4 -2 4 0 0 Z" fill="none" stroke={col} strokeWidth="1.8" />}
    </svg>
  )
}

function dot(ctx: CanvasRenderingContext2D, x: number, y: number, r: number) {
  ctx.beginPath(); ctx.arc(x, y, Math.max(0.5, r), 0, Math.PI * 2); ctx.fill()
}

// ── the slither ──────────────────────────────────────────────────────────────────
// The sim's trail is a breadcrumb of head positions, so the body already follows the path you
// steered — but a polyline through it is a ribbon, not a snake. The render adds a lateral wave that
// travels BACKWARD along the body at the worm's own speed (phase = dist travelled − distance from
// the head), which is what a snake's undulation looks like from above; it grows from nothing at the
// neck (the head goes where you aim) to SLITHER_AMP of the radius, and the beads taper to the tail.
// Render-only: the sim's collision reads the unwaved trail, and the offset stays inside the body.
const SLITHER_AMP = 0.28 // of body radius
const SLITHER_LAMBDA = 9 // wavelength, in body radii
const SLITHER_NECK = 5 // radii over which the wave ramps in from the head
const BEAD_STEP = 0.55 // bead spacing, in body radii
const TAIL_TAPER = 0.3 // last fraction of the body that thins
const WAVE = new WeakMap<object, { phase: number; dist: number }>() // per-wyrm slither phase, carried frame to frame
const SWALLOW_W = (br: number) => Math.max(14, br * 2.2) // half-width of a swallow bulge, world units
// M557 s2: the spare skin's rim, drawn UNDER the body: an own-colour glow disc per bead, then a dark gap inside it, so the body
// on top wears a bright outline set off by a dark seam (a separate layer, readable at play zoom where the body is ~10 px wide)
function drawSpareSkinRim(ctx: CanvasRenderingContext2D, pts: number[], col: string, t: number) {
  ctx.save()
  const pulse = 0.85 + 0.15 * Math.sin(t * 3)
  ctx.fillStyle = col; ctx.shadowBlur = 16; ctx.shadowColor = col; ctx.globalAlpha = pulse
  ctx.beginPath()
  for (let i = 0; i < pts.length; i += 3) { const r = pts[i + 2] * 1.5 + 4.5; ctx.moveTo(pts[i] + r, pts[i + 1]); ctx.arc(pts[i], pts[i + 1], r, 0, Math.PI * 2) }
  ctx.fill()
  ctx.shadowBlur = 0; ctx.globalAlpha = 0.9; ctx.fillStyle = '#05040a'
  ctx.beginPath()
  for (let i = 0; i < pts.length; i += 3) { const r = pts[i + 2] * 1.5 + 2.2; ctx.moveTo(pts[i] + r, pts[i + 1]); ctx.arc(pts[i], pts[i + 1], r, 0, Math.PI * 2) }
  ctx.fill()
  ctx.restore()
}
// M557: the spare skin = a thin outer layer just off the body (a shed come too soon): a pale sheath ring on every other bead
function drawSpareSkin(ctx: CanvasRenderingContext2D, pts: number[], col: string, t: number) {
  ctx.save()
  ctx.strokeStyle = col; ctx.shadowBlur = 8; ctx.shadowColor = col
  ctx.lineWidth = 1.6
  ctx.globalAlpha = 0.66 + 0.14 * Math.sin(t * 3)
  ctx.beginPath()
  for (let i = 0; i < pts.length; i += 6) { const r = pts[i + 2] * 1.32 + 1.5; ctx.moveTo(pts[i] + r, pts[i + 1]); ctx.arc(pts[i], pts[i + 1], r, 0, Math.PI * 2) }
  ctx.stroke()
  ctx.strokeStyle = '#fff1d8'; ctx.globalAlpha = 0.28; ctx.lineWidth = 0.8; ctx.shadowBlur = 0
  ctx.stroke()
  ctx.restore()
}

function slitherPoints(
  s: { trail: number[]; dist: number; boosting: boolean; boost: number; swallows: number[] },
  br: number, zoom: number,
  toX: (x: number) => number, toY: (y: number) => number, cw: number, ch: number,
): number[] {
  // Resample the spine (live head + samples) at an EXACT arc-length step, continuous in the radius.
  // Stepping by trail INDEX lumps twice over: the head→first-sample gap breathes 0→6 units as the
  // worm moves, and a rounded index step pops between 1 and 2 as the worm grows. Walking the
  // polyline by distance makes bead spacing, the wave's phase and the taper all true arc length.
  const tr = s.trail
  const n = tr.length / 2
  // arc length of the spine
  let total = 0
  for (let i = 1; i < n; i++) total += Math.hypot(tr[i * 2] - tr[i * 2 - 2], tr[i * 2 + 1] - tr[i * 2 - 1])
  const stepLen = Math.max(1.5, BEAD_STEP * br)
  const lambda = Math.max(48, SLITHER_LAMBDA * br)
  const k = (Math.PI * 2) / lambda
  // carry the wave's phase by distance moved (k*dist would jump on every growth step); the fallen pass dist 0 = phase 0
  let ph = 0
  const wv = WAVE.get(s)
  if (wv) { ph = advanceWave(wv.phase, s.dist - wv.dist, lambda); wv.phase = ph; wv.dist = s.dist }
  else if (s.dist > 0) { ph = (s.dist * k) % (Math.PI * 2); WAVE.set(s, { phase: ph, dist: s.dist }) }
  const pts: number[] = [] // world-space [x, y, d] along the spine at even d
  let seg = 1, segStart = 0
  let sx = tr[0], sy = tr[1], ex = tr[2] ?? tr[0], ey = tr[3] ?? tr[1]
  let segLen = Math.hypot(ex - sx, ey - sy)
  for (let d = 0; d <= total; d += stepLen) {
    while (seg < n - 1 && d > segStart + segLen) {
      segStart += segLen; seg++
      sx = ex; sy = ey; ex = tr[seg * 2]; ey = tr[seg * 2 + 1]
      segLen = Math.hypot(ex - sx, ey - sy)
    }
    const u = segLen > 0 ? Math.min(1, (d - segStart) / segLen) : 0
    pts.push(sx + (ex - sx) * u, sy + (ey - sy) * u, d)
  }
  const out: number[] = []
  const m = pts.length / 3
  for (let i = 0; i < m; i++) {
    const x = pts[i * 3], y = pts[i * 3 + 1], d = pts[i * 3 + 2]
    // tangent from the resampled neighbours (they are evenly spaced, so this is smooth)
    const a = Math.max(0, i - 1), b = Math.min(m - 1, i + 1)
    let tx = pts[b * 3] - pts[a * 3], ty = pts[b * 3 + 1] - pts[a * 3 + 1]
    const tl = Math.hypot(tx, ty) || 1
    tx /= tl; ty /= tl
    const ramp = Math.min(1, d / (SLITHER_NECK * br))
    const amp = SLITHER_AMP * br * ramp * Math.sin(ph - k * d)
    const taper = total > 0 ? Math.min(1, 0.3 + 0.7 * ((total - d) / (TAIL_TAPER * total))) : 1
    // the swallow bulges: each meal is a lump riding down the body (a parabolic bump ~2 radii wide)
    let bulge = 0
    for (let j = 0; j < s.swallows.length; j += 2) {
      const u = Math.abs(d - s.swallows[j]) / SWALLOW_W(br)
      if (u < 1) bulge += s.swallows[j + 1] * (1 - u * u)
    }
    const swell = 1 + Math.min(0.6, SWALLOW_BULGE * bulge)
    out.push(toX(x - ty * amp), toY(y + tx * amp), Math.max(1.2, br * zoom * taper * swell))
  }
  return out
}

// ── glyphs (phosphor vector, house look) ──────────────────────────────────────────
// a four-point spark — the energy mote
function spark(ctx: CanvasRenderingContext2D, x: number, y: number, r: number, rot: number) {
  ctx.beginPath()
  for (let i = 0; i < 8; i++) {
    const a = rot + (i * Math.PI) / 4
    const rr = i % 2 === 0 ? r : r * 0.32
    const px = x + Math.cos(a) * rr, py = y + Math.sin(a) * rr
    if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py)
  }
  ctx.closePath(); ctx.fill()
}
// a horseshoe magnet, open at the bottom, hot tips — it PULLS
function magnet(ctx: CanvasRenderingContext2D, x: number, y: number, r: number, col: string) {
  ctx.strokeStyle = col; ctx.lineWidth = r * 0.55; ctx.lineCap = 'butt'
  ctx.beginPath(); ctx.arc(x, y - r * 0.15, r * 0.7, Math.PI, 0); ctx.stroke()
  ctx.beginPath()
  ctx.moveTo(x - r * 0.7, y - r * 0.15); ctx.lineTo(x - r * 0.7, y + r * 0.55)
  ctx.moveTo(x + r * 0.7, y - r * 0.15); ctx.lineTo(x + r * 0.7, y + r * 0.55)
  ctx.stroke()
  ctx.fillStyle = HOT
  ctx.fillRect(x - r * 0.7 - r * 0.275, y + r * 0.55, r * 0.55, r * 0.3)
  ctx.fillRect(x + r * 0.7 - r * 0.275, y + r * 0.55, r * 0.55, r * 0.3)
  ctx.lineCap = 'round'
}
// a lemniscate — stasis, the infinity: your points stop draining
function infinity(ctx: CanvasRenderingContext2D, x: number, y: number, r: number, col: string) {
  ctx.strokeStyle = col; ctx.lineWidth = Math.max(1.2, r * 0.3)
  ctx.beginPath()
  for (let i = 0; i <= 40; i++) {
    const t = (i / 40) * Math.PI * 2
    const den = 1 + Math.sin(t) * Math.sin(t)
    const px = x + (r * Math.cos(t)) / den, py = y + (r * Math.sin(t) * Math.cos(t)) / den
    if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py)
  }
  ctx.closePath(); ctx.stroke()
}
function diamond(ctx: CanvasRenderingContext2D, x: number, y: number, r: number) {
  ctx.beginPath(); ctx.moveTo(x, y - r); ctx.lineTo(x + r, y); ctx.lineTo(x, y + r); ctx.lineTo(x - r, y); ctx.closePath(); ctx.fill()
}
