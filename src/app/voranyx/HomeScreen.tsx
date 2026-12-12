'use client'

// VORANYX life game HOME (M544 home, desktop, behind ?lives=1): replaces the s3 hall's look. Alex-locked 12-11:
// docs/looks/m544-final-2026-12-11/home-t3.jpg. The T2 warm amber den (lit by dross in the floor cracks, no sky light),
// the selected serpent's name written in light on the floor (element mark v1 left, coil badge v2 right), its status line,
// the 3 live slots (the awake serpent in the centre hollow, sleepers in silt hollows, an empty slot = the hatch spot),
// Dive = the DRAUGHT tunnel, the Wheel = the cut in the floor, the Memorial = five stones (a ranked board), the gear
// pebble = settings (the signed explainer). Tap a sleeper = it wakes. Canon: athernyx world/voranyx.md Habitat.
// Drawing: lib/home-draw.ts. Pure parts (pick, placement, ranking, layout): lib/home.ts (tested).
// Words: signed lark (lib/lines.ts); HOME_LARK = lark 12-11i SIGNED ALL MAIN (athernyx 2513e82), via lines.ts.
import { useEffect, useMemo, useRef, useState } from 'react'
import { ELEMENTS, type Element } from './lib/voranyx'
import { ELEM_COLOR } from './lib/serpent'
import { line, shedsLine, titleCase, type LineKey } from './lib/lines'
import { CAUSE_KEY, legacyGrant, validName, type Account, type Life, type MemorialCard } from './lib/lives'
import { shedsOf, stageKey, SHEDS } from './lib/wheel'
import { pickSelected, placeSlots, rankMemorial, homeLayout, type HomeLayout, type Spot } from './lib/home'
import * as D from './lib/home-draw'
import { lifeLook } from './lib/stage-looks'
import { fmtScore } from '@/lib/arcade/format'

// lark 12-11i SIGNED ALL MAIN: chip register lowercase (tabs/buttons); the memorial board's TITLE capitalises in code (titleCase)
export const HOME_LARK = {
  caverns: line('voranyx.home.caverns'),
  memorial: line('voranyx.home.memorial'),
  nest: line('voranyx.home.nest'),
  settings: line('voranyx.home.settings'),
  el: { mana: line('voranyx.home.el.mana'), storm: line('voranyx.home.el.storm'), earth: line('voranyx.home.el.earth'), water: line('voranyx.home.el.water') } as Record<Element, string>,
}

const GOLD = '#ffd29a', GLOW = '#ff9d3a'
const day = (ms: number) => { const d = new Date(ms); return `${d.getMonth() + 1}-${d.getDate()}` }
const dur = (s: number) => { const m = Math.floor(s / 60); return m >= 60 ? `${Math.floor(m / 60)} h ${m % 60} m` : `${m} m ${Math.floor(s % 60)} s` }
const hash = (s: string) => { let h = 7; for (let i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) >>> 0; return h }
const lit = (px: number, el?: string): React.CSSProperties => ({ fontSize: px, textShadow: `0 0 ${Math.round(px * 0.6)}px ${el ?? GLOW}, 0 0 2px #000` })

function coilOf(l: Life, x: number, y: number, awake: boolean): D.Coil {
  const sh = shedsOf(l.wheel), h = hash(l.name), look = lifeLook(l.wheel) // M544 s4c: its shed stage + second colour
  return awake
    ? { x, y, el: l.wheel.niche, R: 40 + sh * 2.4, rb: 8 + sh * 0.4, turns: 1.9, rot: 0.3, awake: true, look }
    : { x, y, el: l.wheel.niche, R: 28 + sh * 2, rb: 6.2 + sh * 0.35, turns: 1.7, rot: (h % 628) / 100, dir: h % 2 ? 1 : -1, look }
}

// a small canvas mark drawn once (memorial rows, the hatch picker)
function Mark({ w, h, draw, className }: { w: number; h: number; draw: (ctx: CanvasRenderingContext2D) => void; className?: string }) {
  const ref = useRef<HTMLCanvasElement>(null)
  useEffect(() => {
    const cv = ref.current; if (!cv) return
    const r = Math.min(2, window.devicePixelRatio || 1)
    cv.width = Math.round(w * r); cv.height = Math.round(h * r)
    const ctx = cv.getContext('2d'); if (!ctx) return
    ctx.setTransform(r, 0, 0, r, 0, 0); ctx.clearRect(0, 0, w, h); draw(ctx)
  })
  return <canvas ref={ref} aria-hidden="true" className={className} style={{ width: w, height: h }} />
}

// the static den for the nest view (everything that does not move), drawn into an offscreen canvas
function paintNest(ctx: CanvasRenderingContext2D, L: HomeLayout, acct: Account, sel: number | null, place: Spot[]) {
  const { W, H } = L
  D.silt(ctx, W, H, L.wallBot)
  const awake = sel !== null ? acct.slots[sel] : null
  for (let i = 0; i < acct.slots.length; i++) {
    const P = L.spot[place[i]], l = acct.slots[i]
    D.hollow(ctx, P.x, P.y, P.rx, l && i === sel ? ELEM_COLOR[l.wheel.niche] : undefined)
  }
  D.tunnel(ctx, L.dive.x, L.dive.y, L.dive.rx)
  acct.slots.forEach((l, i) => {
    const P = L.spot[place[i]]
    if (!l) { ctx.save(); ctx.translate(P.x, P.y); D.hatchCup(ctx, Math.min(80, P.rx * 1.1)); ctx.restore(); return }
    if (i === sel) return
    D.drawCoil(ctx, coilOf(l, P.x, P.y, false), W, H)
    const sh = shedsOf(l.wheel), ry = P.rx * D.TILT * 0.62
    D.flat(ctx, P.x - (sh ? 16 : 0), P.y + ry + 10, () => D.elementMark(ctx, 26, l.wheel.niche))
    if (sh) D.flat(ctx, P.x + 16, P.y + ry + 10, () => D.shedBadge(ctx, 26, sh, l.wheel.niche))
  })
  if (awake && sel !== null) {
    const P = L.spot.center
    D.drawCoil(ctx, coilOf(awake, P.x, P.y, true), W, H)
    // the name in light on the floor, flanked by its element mark + coil badge (no badge before the first shed)
    let px = L.portrait ? 40 : 38
    ctx.save(); ctx.font = `600 ${px}px Georgia, serif`
    const wOf = (p: number) => { ctx.font = `600 ${p}px Georgia, serif`; return ctx.measureText(awake.name).width + awake.name.length * p / 5 }
    while (px > 18 && wOf(px) > W * 0.58) px -= 2
    const half = wOf(px) / 2; ctx.restore()
    D.floorName(ctx, awake.name, P.x, L.name, px)
    const sh = shedsOf(awake.wheel)
    D.flat(ctx, P.x - half - 32, L.name, () => D.elementMark(ctx, 44, awake.wheel.niche))
    if (sh) D.flat(ctx, P.x + half + 32, L.name, () => D.shedBadge(ctx, 44, sh, awake.wheel.niche))
  }
  ctx.save(); ctx.translate(L.wheel.x, L.wheel.y); D.wheelCut(ctx, 76); ctx.restore()
  const fallen = rankMemorial(acct.memorial).slice(0, 5).map((c) => c.niche as Element | null)
  while (fallen.length < 5) fallen.push(null)
  ctx.save(); ctx.translate(L.mem.x, L.mem.y); D.memorialStones(ctx, 96, fallen); ctx.restore()
  D.overhead(ctx, W, H)
  D.vignette(ctx, W, H)
  // s4f: the gear sits in the top corner the vignette darkens most: paint it over the vignette so it reads (with its glint)
  ctx.save(); ctx.translate(L.gear.x, L.gear.y); D.gearPebble(ctx, 42); ctx.restore()
}
function paintMemorial(ctx: CanvasRenderingContext2D, L: HomeLayout) {
  D.silt(ctx, L.W, L.H, L.portrait ? 96 : 70); D.overhead(ctx, L.W, L.H)
  ctx.fillStyle = 'rgba(0,0,0,0.22)'; ctx.fillRect(0, 0, L.W, L.H)
  D.vignette(ctx, L.W, L.H, 0.6)
}

function MemorialRow({ c, rank, open, onTap }: { c: MemorialCard; rank: number; open: boolean; onTap: () => void }) {
  const col = ELEM_COLOR[c.niche], hh = Math.max(34, 60 - rank * 4)
  return (
    <button data-vx-card={c.name} data-cause={c.cause} data-sheds={c.sheds} data-peak={c.peak} data-vx-rank={rank} aria-expanded={open} onClick={onTap}
      className="relative w-full flex items-start gap-3 text-left py-1.5 pr-2">
      <span className="w-5 pt-1 text-center text-[12px]" style={{ color: `${GOLD}90`, fontFamily: 'Georgia, serif' }}>{rank}</span>
      <span className="shrink-0 -mt-1 rounded-full" style={{ background: open ? `radial-gradient(closest-side, ${col}40, ${col}00)` : undefined }}>
        <Mark w={52} h={64} draw={(ctx) => D.memStone(ctx, 26, 60, hh, c.niche, open, false)} />
      </span>
      <Mark w={26} h={26} draw={(ctx) => D.flat(ctx, 13, 13, () => D.elementMark(ctx, 24, c.niche))} className="shrink-0 mt-1" />
      <span className="flex-1 min-w-0">
        <span className="block tracking-[3px]" style={{ fontFamily: 'Georgia, serif', fontSize: rank === 1 ? 23 : 20, color: `color-mix(in srgb, ${col} 50%, white)`, textShadow: open ? `0 0 8px ${col}, 0 0 20px ${col}, 0 0 36px ${col}` : `0 0 8px ${col}, 0 0 18px ${col}80` }}>{c.name}</span>
        <span className="block mt-0.5 font-mono text-[11px]" style={{ color: '#f0dcc4b0' }}>{line('voranyx.card.peak')} {fmtScore(c.peak)} &nbsp; <span style={{ color: '#f0dcc480' }}>{shedsLine(c.sheds)}</span></span>
        {open && (
          // M544 smalls: the card runs on under the shed badge (the name column alone is ~200 px at 1280) and each fact is one
          // unbroken line (review s4f: 'how it fell struck a sleeping / giant', 'runs / survived 2' wrapped mid-phrase)
          <span data-vx-mem-card className="block mt-2 pl-2.5 pt-1 text-[12px] leading-[1.7] whitespace-nowrap" style={{ marginRight: c.sheds >= 1 ? -48 : 0, borderLeft: `1px solid ${GLOW}88`, color: '#f0dcc4c8', fontFamily: 'Georgia, serif', textShadow: `0 0 6px ${GLOW}55` }}>
            {c.stage && <span className="block tracking-[2px]" style={{ color: '#fff1de' }}>{line(c.stage as LineKey)}</span>}
            <span className="block"><span className="opacity-60">{line('voranyx.card.cause')}</span> <span data-vx-cause style={{ color: '#ffe2b8' }}>{line(CAUSE_KEY[c.cause] as LineKey)}</span></span>
            <span className="block">{line('voranyx.card.time')} {dur(c.timeAlive)}</span>
            <span className="block">{line('voranyx.card.runs')} {c.runs}</span>
            <span className="block opacity-60">{line('voranyx.card.dates')} {day(c.hatched)} / {day(c.fell)}</span>
          </span>
        )}
      </span>
      {c.sheds >= 1 && <Mark w={36} h={30} draw={(ctx) => D.flat(ctx, 18, 15, () => D.shedBadge(ctx, 34, c.sheds, c.niche))} className="shrink-0 mt-1" />}
    </button>
  )
}

export default function HomeScreen({ acct, onHatch, onDive, onWheel }: {
  acct: Account
  onHatch: (slot: number, name: string, niche: Element) => boolean
  onDive: (slot: number) => void
  onWheel?: (slot: number) => void
}) {
  const boxRef = useRef<HTMLDivElement>(null)
  const cvRef = useRef<HTMLCanvasElement>(null)
  const [size, setSize] = useState({ cw: 0, ch: 0 })
  const [selPick, setSel] = useState<number | null>(null)
  const sel = pickSelected(acct.slots, selPick)
  const [view, setView] = useState<'nest' | 'memorial'>('nest')
  const [gear, setGear] = useState(false)
  const [openCard, setOpenCard] = useState<number | null>(null)
  const [hatching, setHatching] = useState<number | null>(null)
  const [name, setName] = useState('')
  const [niche, setNiche] = useState<Element | null>(null)
  const [diveHot, setDiveHot] = useState(false)
  const ready = validName(name) && niche !== null
  const hatchNow = (i: number) => {
    if (ready && onHatch(i, name, niche!)) { setHatching(null); setName(''); setNiche(null); setSel(i) }
  }

  useEffect(() => {
    const el = boxRef.current; if (!el) return
    const ro = new ResizeObserver(() => setSize({ cw: el.clientWidth, ch: el.clientHeight }))
    ro.observe(el); setSize({ cw: el.clientWidth, ch: el.clientHeight })
    return () => ro.disconnect()
  }, [])
  const L = useMemo(() => homeLayout(size.cw || 1, size.ch || 1), [size])
  const place = useMemo(() => placeSlots(acct.slots.length, sel), [acct.slots.length, sel])
  const ranked = useMemo(() => rankMemorial(acct.memorial), [acct.memorial])

  // static layer (offscreen), rebuilt when the den changes; the live layer (tunnel halo + draught, breathing ring) per frame
  const cache = useMemo(() => {
    if (!size.cw || typeof document === 'undefined') return null
    const r = Math.min(2, window.devicePixelRatio || 1)
    const cv = document.createElement('canvas'); cv.width = Math.round(size.cw * r); cv.height = Math.round(size.ch * r)
    const ctx = cv.getContext('2d'); if (!ctx) return null
    ctx.setTransform(L.k * r, 0, 0, L.k * r, 0, 0)
    if (view === 'nest') paintNest(ctx, L, acct, sel, place); else paintMemorial(ctx, L)
    return cv
  }, [size, L, acct, sel, place, view])
  const hotRef = useRef(false); hotRef.current = diveHot
  useEffect(() => {
    const cv = cvRef.current; if (!cv || !cache) return
    cv.width = cache.width; cv.height = cache.height
    const ctx = cv.getContext('2d'); if (!ctx) return
    const r = cache.width / Math.max(1, size.cw)
    const awake = sel !== null ? acct.slots[sel] : null
    let raf = 0, last = -1
    const frame = (ms: number) => {
      raf = requestAnimationFrame(frame)
      if (ms - last < 33) return // ~30 fps is plenty for drifting motes
      last = ms
      const t = ms / 1000
      ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.drawImage(cache, 0, 0)
      if (view !== 'nest') return
      ctx.setTransform(L.k * r, 0, 0, L.k * r, 0, 0)
      if (awake) D.breathRing(ctx, L.spot.center.x, L.spot.center.y, coilOf(awake, 0, 0, true).R, awake.wheel.niche, t)
      D.tunnelLive(ctx, L.dive.x, L.dive.y, L.dive.rx, t, hotRef.current)
    }
    raf = requestAnimationFrame(frame)
    return () => cancelAnimationFrame(raf)
  }, [cache, L, view, sel, acct, size.cw])

  const k = L.k
  const px = (v: number) => Math.round(v * k * 10) / 10
  const awake = sel !== null ? acct.slots[sel] : null
  const sh = awake ? shedsOf(awake.wheel) : 0
  const sk = awake ? stageKey(awake.wheel) : null
  const centred = (y: number): React.CSSProperties => ({ position: 'absolute', left: 0, right: 0, top: px(y), textAlign: 'center' })
  const legacy = `${line('voranyx.legacy.label')} ${legacyGrant(acct)}`

  return (
    <div data-vx-hall data-vx-home={view} ref={boxRef} className="absolute inset-0 overflow-hidden rounded-md select-none" style={{ background: D.AMBER.void, color: GOLD, fontFamily: 'Georgia, serif' }}>
      <canvas ref={cvRef} aria-hidden="true" className="absolute inset-0 w-full h-full" />

      {/* ── the nest ── */}
      <div className="absolute inset-0" style={{ display: view === 'nest' ? undefined : 'none' }}>
        <div data-vx-caverns style={{ ...centred(L.caverns), ...lit(px(10)), letterSpacing: px(4), opacity: 0.5, textTransform: 'uppercase' }}>{HOME_LARK.caverns}</div>
        {awake && <div data-vx-awake={awake.name} className="sr-only">{awake.name}</div>}
        {awake && (
          <div data-vx-status-el style={{ ...centred(L.r1), ...lit(px(12)), letterSpacing: px(2) }}>
            <span style={{ color: ELEM_COLOR[awake.wheel.niche] }}>{HOME_LARK.el[awake.wheel.niche]}</span>
            {sk && <> &middot; <span data-vx-status-stage>{line(sk as LineKey)}</span></>}
          </div>
        )}
        {awake && (
          <div data-vx-shed-pips={sh} title={line('voranyx.help.sheds')} className="flex justify-center" style={{ position: 'absolute', left: 0, right: 0, top: px(L.pips), gap: px(9) }}>
            {Array.from({ length: SHEDS }, (_, i) => <i key={i} className="inline-block rotate-45" style={{ width: px(9), height: px(9), border: `1px solid ${GLOW}`, background: i < sh ? GOLD : 'transparent', boxShadow: i < sh ? `0 0 8px ${GLOW}` : 'none' }} />)}
          </div>
        )}
        <div data-vx-status className="font-mono" style={{ ...centred(L.r2), fontSize: px(10.5), opacity: 0.8, textShadow: '0 0 4px #000' }}>
          {awake && <><span title={line('voranyx.help.sheds')}>{shedsLine(sh)}</span> &nbsp; <span data-vx-status-peak>{line('voranyx.card.peak')} {fmtScore(awake.peak)}</span> &nbsp; </>}
          <span data-vx-legacy={acct.legacy} title={line('voranyx.help.legacy')}>{legacy}</span>
        </div>

        {acct.slots.map((l, i) => {
          const P = L.spot[place[i]], ry = P.rx * D.TILT * 0.62, isAwake = l && i === sel
          if (!l) {
            // s6b: a side cup can sit half off the screen; centre '+ hatch' on the cup's VISIBLE part (was clipped at 390)
            const bw = px(P.rx * 2), bl = px(P.x) - bw / 2
            const vl = Math.max(bl, 4), vr = Math.min(bl + bw, size.cw - 4), lw = Math.max(vr - vl, 96)
            const ll = Math.min(Math.max((vl + vr) / 2 - lw / 2, 4), size.cw - 4 - lw)
            const inL = ll - bl, inR = bl + bw - (ll + lw)
            return (
              <div key={i} data-vx-slot={i} data-life="" data-spot={place[i]}>
                <button data-vx-open={i} onClick={() => { setHatching(i); setName(''); setNiche(null); setGear(false) }}
                  className="absolute -translate-x-1/2 hover:brightness-125" style={{ left: px(P.x), top: px(P.y - ry - 6), width: px(P.rx * 2), height: px(ry * 2 + 40), ...lit(px(12)), letterSpacing: px(2) }}>
                  <span data-vx-open-label className="absolute whitespace-nowrap" style={{ bottom: 0, left: inL, right: inR }}>+ {line('voranyx.life.hatch')}</span>
                </button>
              </div>
            )
          }
          const top = isAwake ? P.y - P.rx * 0.95 - 30 : P.y - ry - 18
          return (
            <button key={i} data-vx-slot={i} data-life={l.name} data-spot={place[i]} data-awake={isAwake ? '1' : '0'} aria-pressed={!!isAwake} aria-label={l.name}
              onClick={() => { if (!isAwake) setSel(i) }}
              className={`absolute -translate-x-1/2 ${isAwake ? 'cursor-default' : 'hover:brightness-125'}`}
              style={{ left: px(P.x), top: px(top), width: px(P.rx * 2), height: px(P.y - top + ry + (isAwake ? 16 : 54)) }}>
              <span className="absolute left-0 right-0 flex flex-col items-center leading-tight" style={{ bottom: 0 }}>
                {!isAwake && <span style={{ ...lit(px(12), ELEM_COLOR[l.wheel.niche]), color: '#fff1de', letterSpacing: px(1.5) }}>{l.name}</span>}
                <span data-vx-points={l.wheel.points} title={line('voranyx.help.points')} className="font-mono flex items-center" style={{ fontSize: px(10), gap: px(4), color: isAwake ? '#fff1de' : `${GOLD}b0`, textShadow: '0 0 4px #000' }}>
                  <i className="inline-block rotate-45" style={{ width: px(6), height: px(6), background: GOLD, boxShadow: `0 0 5px ${GLOW}` }} />
                  {l.wheel.points} <span data-vx-points-label>{line('voranyx.ui.points')}</span>
                </span>
              </span>
            </button>
          )
        })}

        {awake && sel !== null && (
          <button data-vx-dive={sel} onClick={() => onDive(sel)} onPointerEnter={() => setDiveHot(true)} onPointerLeave={() => setDiveHot(false)}
            className="absolute -translate-x-1/2 -translate-y-1/2 rounded-[50%]"
            style={{ left: px(L.dive.x), top: px(L.dive.y), width: px(L.dive.rx * 2.9), height: px(L.dive.rx * 0.6 * 2.9), fontSize: px(23), fontWeight: 600, letterSpacing: px(8), color: '#fff4e2', textShadow: `0 0 8px ${GLOW}, 0 0 22px ${GLOW}, 0 0 3px #000` }}>
            {line('voranyx.life.dive')}
          </button>
        )}
        {awake && sel !== null && onWheel && (
          <button data-vx-wheel-open={sel} onClick={() => onWheel(sel)} className="absolute -translate-x-1/2 hover:brightness-125"
            style={{ left: px(L.wheel.x), top: px(L.wheel.y - 34), width: px(110), height: px(L.labels - L.wheel.y + 50) }}>
            <span className="absolute left-0 right-0 bottom-0" style={{ ...lit(px(12)), letterSpacing: px(2) }}>{line('voranyx.ui.wheel')}</span>
          </button>
        )}
        <button data-vx-mem-open onClick={() => { setView('memorial'); setGear(false); setHatching(null) }} className="absolute -translate-x-1/2 hover:brightness-125"
          style={{ left: px(L.mem.x), top: px(L.mem.y - 44), width: px(120), height: px(L.labels - L.mem.y + 60) }}>
          <span className="absolute left-0 right-0 bottom-0" style={{ ...lit(px(12)), letterSpacing: px(2) }}>{HOME_LARK.memorial}</span>
        </button>
        <button data-vx-gear aria-label={HOME_LARK.settings} onClick={() => { setGear((g) => !g); setHatching(null) }} className="absolute -translate-x-1/2 -translate-y-1/2 rounded-full hover:brightness-150"
          style={{ left: px(L.gear.x), top: px(L.gear.y), width: px(48), height: px(40) }} />
      </div>

      {/* ── the hatch: name + niche, over the den ── */}
      {hatching !== null && view === 'nest' && (
        <div data-vx-hatch-panel={hatching} className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 flex flex-col items-center gap-2 px-5 py-4 rounded-md"
          style={{ background: 'rgba(14,8,6,0.92)', border: `1px solid ${GLOW}55`, boxShadow: `0 0 30px #000, 0 0 14px ${GLOW}30`, width: 240 }}>
          <input data-vx-name autoFocus value={name} placeholder={line('voranyx.ui.name')} aria-label={line('voranyx.ui.name')} maxLength={14} onChange={(e) => setName(e.target.value)}
            onKeyDown={(e) => { e.stopPropagation(); if (e.key === 'Enter') hatchNow(hatching); if (e.key === 'Escape') setHatching(null) }}
            className="w-full bg-black/50 rounded-sm px-2 py-1 text-[15px] text-center tracking-[2px] outline-none" style={{ border: `1px solid ${GLOW}55`, color: '#fff1de', fontFamily: 'Georgia, serif' }} />
          <div data-vx-niche-label className="text-[11px] tracking-[2px] opacity-70">{line('voranyx.node.niche')}</div>
          <div className="flex gap-2">
            {ELEMENTS.map((el) => (
              <button key={el} data-vx-niche={el} aria-label={HOME_LARK.el[el]} aria-pressed={niche === el} onClick={() => setNiche(el)}
                className="rounded-sm transition-transform" style={{ transform: niche === el ? 'scale(1.18)' : 'none', outline: niche === el ? `1px solid ${ELEM_COLOR[el]}` : 'none', opacity: niche && niche !== el ? 0.55 : 1 }}>
                <Mark w={34} h={34} draw={(ctx) => { ctx.translate(17, 17); D.elementMark(ctx, 32, el) }} />
              </button>
            ))}
          </div>
          <div className="flex gap-2 mt-1">
            <button data-vx-hatch-back onClick={() => setHatching(null)} className="text-[12px] tracking-[2px] px-3 py-1 rounded-[2px]" style={{ border: `1px solid ${GLOW}40`, color: `${GOLD}b0` }}>{line('voranyx.ui.back')}</button>
            <button data-vx-hatch={hatching} disabled={!ready} onClick={() => hatchNow(hatching)} className="text-[13px] tracking-[3px] px-4 py-1 rounded-[2px]"
              style={ready ? { background: GOLD, color: '#1a0e08', boxShadow: `0 0 14px ${GLOW}90` } : { border: `1px solid ${GLOW}30`, color: `${GOLD}50`, cursor: 'not-allowed' }}>{line('voranyx.life.hatch')}</button>
          </div>
        </div>
      )}

      {/* ── the gear: the signed explainer (12-11e) ── */}
      <div data-vx-settings className="absolute left-1/2 -translate-x-1/2 flex flex-col gap-1 px-4 py-3 rounded-md text-[11px] leading-snug"
        style={{ display: gear && view === 'nest' ? undefined : 'none', top: px(L.gear.y + 28), width: 'min(92%, 360px)', background: 'rgba(14,8,6,0.94)', border: `1px solid ${GLOW}55`, color: '#f0dcc4d0' }}>
        <div data-vx-help className="flex flex-col gap-1">
          <div>{line('voranyx.help.points')}</div>
          <div>{line('voranyx.help.points2')} {line('voranyx.help.return')}</div>
          <div>{line('voranyx.help.sheds')} {line('voranyx.help.stage')}</div>
          <div>{line('voranyx.help.legacy')}</div>
        </div>
        <button data-vx-gear-back onClick={() => setGear(false)} className="self-end mt-1 text-[11px] tracking-[2px] px-3 py-0.5 rounded-[2px]" style={{ border: `1px solid ${GLOW}40`, color: `${GOLD}b0` }}>{line('voranyx.ui.back')}</button>
      </div>

      {/* ── the memorial: your fallen, ranked by peak length then sheds; tap a row = its card ── */}
      <div data-vx-memorial={acct.memorial.length} className="absolute inset-0 flex flex-col" style={{ display: view === 'memorial' ? undefined : 'none' }}>
        <div className="shrink-0 text-center pt-5 pb-2" style={{ fontSize: 24, fontWeight: 600, letterSpacing: 6, color: '#ffe2b8', textShadow: `0 0 10px ${GLOW}, 0 0 26px ${GLOW}88` }} data-vx-mem-title>{titleCase(HOME_LARK.memorial)}</div>
        <div className="flex-1 min-h-0 overflow-y-auto px-4 mx-auto w-full" style={{ maxWidth: 440 }}>
          {ranked.map((c, i) => <MemorialRow key={`${c.name}-${c.fell}`} c={c} rank={i + 1} open={openCard === i} onTap={() => setOpenCard(openCard === i ? null : i)} />)}
        </div>
        <button data-vx-mem-back onClick={() => { setView('nest'); setOpenCard(null) }} className="shrink-0 self-start m-3 text-[13px] tracking-[2px] hover:brightness-125" style={{ color: `${GOLD}c0`, textShadow: `0 0 8px ${GLOW}` }}>&larr; {HOME_LARK.nest}</button>
      </div>
    </div>
  )
}
