'use client'

// MANA'NANA — Story roadmap. A winding board-game trail through Gregory's garden.
// Layout: ONE canon region per row (a "leg" of the journey), legs alternating
// left/right so the path meanders. Each region owns its row, so its header never
// collides with a neighbour's. Pitstops are quest levels (names already canon-
// settled in lib/quests). Region names cite the garden's real canon geography in
// canon order (CANON/game/shimmer-geography.md), home→edge. The level→zone map is
// a soft design layering (easy to re-tune / ratify via Magii); nothing invented.

import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { LEVELS } from './lib/quests'
import { LABELS } from './lib/feel'
import { ZONES } from './lib/zones'
import { LockIcon, FlagIcon, PawIcon } from './icons'

// zone names, level split and accents live in lib/zones (shared with the board backdrops, M416 s6)
const NOTES = ['the tended heart', 'the corridor west', 'the ascent begins', 'the first hold', 'the free village', "the garden's frayed edge", 'the eastern deep', 'the sealed gate']
const BANDS: { zone: string; note: string; levels: number[]; accent: string }[] = ZONES.map((z, i) => ({ zone: z.name, note: NOTES[i], levels: z.levels, accent: z.accent }))

const ROW_GAP = 142
const TOP_PAD = 62
// M416 s3 #10 desktop trail (>= DESK_MIN_W): a wider column, nodes x1.3, and each zone's name
// sits BESIDE its row (on the side the path leans away from) instead of above it.
const DESK_MIN_W = 1024
const DESK_SCALE = 1.3
const DESK_COL_W = 760

interface RoadmapProps {
  current: number
  onPlay: (i: number) => void
  onHome: () => void
  advancedFrom?: number | null
  stars?: Record<string, number> // M416 s8: best stars per level id (1-3 small stars under a cleared node)
}

export default function Roadmap({ current, onPlay, onHome, advancedFrom, stars = {} }: RoadmapProps) {
  const colRef = useRef<HTMLDivElement>(null)
  const nodeRefs = useRef<(HTMLButtonElement | null)[]>([])
  const scrollRef = useRef<HTMLDivElement>(null)
  const [w, setW] = useState(0)
  const [desk, setDesk] = useState(false)
  const k = desk ? DESK_SCALE : 1
  const rowGap = ROW_GAP * k

  useLayoutEffect(() => {
    const el = colRef.current
    if (!el) return
    const measure = () => { setW(el.clientWidth); setDesk(window.innerWidth >= DESK_MIN_W) }
    measure()
    const ro = new ResizeObserver(measure)
    ro.observe(el)
    window.addEventListener('resize', measure)
    return () => { ro.disconnect(); window.removeEventListener('resize', measure) }
  }, [])

  // one region per row; legs lean left/right by parity for the meander.
  const nodes = useMemo(() => {
    const out: { i: number; lv: typeof LEVELS[number]; x: number; y: number; region: number }[] = new Array(LEVELS.length)
    BANDS.forEach((b, r) => {
      const side = r % 2 // 0 = lean left, 1 = lean right
      const y = TOP_PAD + r * rowGap
      const lanes = desk
        ? (b.levels.length === 1 ? [side ? 0.6 : 0.4] : side ? [0.5, 0.68] : [0.32, 0.5]) // path stays central; the zone name gets the far side
        : b.levels.length === 1 ? [side ? 0.66 : 0.34] : side ? [0.5, 0.74] : [0.26, 0.5]
      b.levels.forEach((li, j) => { out[li] = { i: li, lv: LEVELS[li], x: lanes[j] * w, y, region: r } })
    })
    return out
  }, [w, desk, rowGap])
  // the trail ends at a finish-line marker below the last pitstop — Ather Winds'
  // "sealed gate". It sits at the foot of the path; the token crosses it on the
  // full-ladder clear. posFor maps a token index past the last level onto it.
  const height = TOP_PAD + BANDS.length * rowGap + 118
  const finishX = w * 0.5
  const finishY = TOP_PAD + BANDS.length * rowGap - 16
  const posFor = (i: number) => (i >= LEVELS.length ? { x: finishX, y: finishY } : { x: nodes[i].x, y: nodes[i].y })

  const [tokenAt, setTokenAt] = useState(advancedFrom ?? current)
  const [landing, setLanding] = useState(false)
  useEffect(() => {
    if (advancedFrom != null && advancedFrom !== current) {
      const hop = setTimeout(() => { setTokenAt(current); setLanding(true) }, 420)
      const end = setTimeout(() => setLanding(false), 420 + 460)
      return () => { clearTimeout(hop); clearTimeout(end) }
    }
    setTokenAt(current)
  }, [current, advancedFrom])

  const finishRef = useRef<HTMLDivElement>(null)
  const done = current >= LEVELS.length
  // centre the current pitstop (or the finish) in the trail's own scroller. Set scrollTop on the
  // scroller rather than scrollIntoView, which also scrolls the (overflow-hidden) page itself.
  useEffect(() => {
    const sc = scrollRef.current
    if (!sc || !w) return
    const ty = done ? finishY : nodes[Math.min(current, LEVELS.length - 1)].y
    sc.scrollTop = Math.max(0, ty - sc.clientHeight / 2)
  }, [current, w, done, desk, nodes, finishY])

  return (
    <div className="flex h-full w-full flex-col" style={{ background: 'radial-gradient(130% 90% at 50% -5%,#33244c 0%,#1c1430 50%,#100b1a 100%)', color: '#f4ecdf' }}>
      <div className="flex items-center gap-3 px-4 py-3 shrink-0 border-b border-white/5">
        <button onClick={onHome} className="rounded-lg border border-white/15 bg-white/5 px-3 py-1.5 text-sm active:scale-95" aria-label="Home">‹ Home</button>
        <div className="flex-1 min-w-0">
          <div className="text-lg font-black tracking-wide truncate">The Long Meander</div>
          <div className="text-[11px] uppercase tracking-widest text-amber-200/50 truncate">Story · Gregory&apos;s Garden</div>
        </div>
        <div className="text-right text-xs text-slate-300/70 tabular-nums shrink-0">Lv {Math.min(current + 1, LEVELS.length)}<span className="text-slate-500"> / {LEVELS.length}</span></div>
      </div>

      {/* overflow-x clipped: the zone glows run ~4 px past a phone edge and made the trail pannable sideways (M416 s4 bug) */}
      <div ref={scrollRef} data-trail-scroll className="relative flex-1 overflow-y-auto overflow-x-hidden">
        <div ref={colRef} data-trail-col className="relative mx-auto" style={{ height, maxWidth: desk ? DESK_COL_W : 460 }}>
          {/* per-region ambient glow — the atmosphere of each canon place */}
          {w > 0 && BANDS.map((b) => {
            const ns = b.levels.map((i) => nodes[i])
            const xs = ns.map((n) => n.x)
            const cx = (Math.min(...xs) + Math.max(...xs)) / 2
            const cy = ns[0].y
            const rw = (Math.max(...xs) - Math.min(...xs) + 210) * k
            return (
              <div key={b.zone} className="pointer-events-none absolute z-[1]"
                style={{ left: cx, top: cy, width: rw, height: 150 * k, transform: 'translate(-50%,-50%)', background: `radial-gradient(ellipse at center, ${b.accent}30, transparent 66%)`, filter: 'blur(28px)', mixBlendMode: 'screen', opacity: 0.5 }} />
            )
          })}

          {/* curved connectors — travelled path glows gold */}
          {w > 0 && (
            <svg className="pointer-events-none absolute inset-0 z-[2]" width={w} height={height} style={{ overflow: 'visible' }}>
              {nodes.slice(1).map((n, k) => {
                const p = nodes[k]
                const my = (p.y + n.y) / 2
                const travelled = n.i <= current
                return (
                  <path key={n.i} d={`M ${p.x} ${p.y} C ${p.x} ${my}, ${n.x} ${my}, ${n.x} ${n.y}`} fill="none"
                    stroke={travelled ? '#ffd884' : '#463c5e'} strokeWidth={travelled ? 6 : 4}
                    strokeLinecap="round" strokeDasharray={travelled ? undefined : '1 13'} opacity={travelled ? 0.85 : 0.55}
                    style={travelled ? { filter: 'drop-shadow(0 0 5px rgba(255,200,110,.55))' } : undefined} />
                )
              })}
              {/* the last stretch of path into the finish line */}
              {(() => {
                const last = nodes[LEVELS.length - 1]
                const my = (last.y + finishY) / 2
                return (
                  <path d={`M ${last.x} ${last.y} C ${last.x} ${my}, ${finishX} ${my}, ${finishX} ${finishY}`} fill="none"
                    stroke={done ? '#ffd884' : '#463c5e'} strokeWidth={done ? 6 : 4}
                    strokeLinecap="round" strokeDasharray={done ? undefined : '1 13'} opacity={done ? 0.85 : 0.55}
                    style={done ? { filter: 'drop-shadow(0 0 5px rgba(255,200,110,.55))' } : undefined} />
                )
              })()}
            </svg>
          )}

          {/* region headers — one per row, centered over its pitstops; can't collide */}
          {w > 0 && BANDS.map((b, r) => {
            const ns = b.levels.map((i) => nodes[i])
            const cx = ns.reduce((s, n) => s + n.x, 0) / ns.length
            if (desk) {
              // beside the row: path leans left (r even) -> name on the right, and vice versa
              const right = r % 2 === 0
              const edge = right ? Math.max(...ns.map((n) => n.x)) + 70 : Math.min(...ns.map((n) => n.x)) - 70
              return (
                <div key={b.zone} data-zone-label className={`pointer-events-none absolute z-[5] whitespace-nowrap ${right ? 'text-left' : 'text-right'}`}
                  style={{ left: right ? edge : undefined, right: right ? undefined : w - edge, top: ns[0].y, transform: 'translateY(-50%)' }}>
                  <div className="text-[15px] font-bold uppercase tracking-wider" style={{ color: b.accent }}>{b.zone}</div>
                  <div className="text-[12px] italic text-slate-300/55 leading-tight">{b.note}</div>
                </div>
              )
            }
            return (
              <div key={b.zone} className="pointer-events-none absolute z-[5] whitespace-nowrap text-center"
                style={{ left: cx, top: ns[0].y - 52, transform: 'translateX(-50%)' }}>
                <div className="text-[11px] font-bold uppercase tracking-wider" style={{ color: b.accent }}>{b.zone}</div>
                <div className="text-[9px] italic text-slate-300/50 leading-tight">{b.note}</div>
              </div>
            )
          })}

          {/* pitstops */}
          {w > 0 && nodes.map((n) => {
            const b = BANDS[n.region]
            const state = n.i < current ? 'cleared' : n.i === current ? 'here' : 'locked'
            const playable = state !== 'locked'
            return (
              <button key={n.i} ref={(el) => { nodeRefs.current[n.i] = el }} data-pitstop={n.i} data-here={state === 'here' ? '1' : undefined}
                onClick={() => playable && onPlay(n.i)} disabled={!playable}
                className="absolute z-[6] -translate-x-1/2 -translate-y-1/2 transition-transform active:scale-90"
                style={{ left: n.x, top: n.y, cursor: playable ? 'pointer' : 'default' }}
                aria-label={`${n.lv.name}${playable ? '' : ' (locked)'}`}>
                <div className="relative flex items-center justify-center rounded-full font-black" style={{ width: 54 * k, height: 54 * k, fontSize: desk ? 18 : 14 }}>
                <div className="flex h-full w-full items-center justify-center rounded-full"
                  style={
                    state === 'cleared' ? { background: 'radial-gradient(circle at 35% 28%,#ffe6a8,#dfa646)', color: '#5a3d10', boxShadow: `0 2px 10px rgba(224,169,75,.4), 0 0 0 2px ${b.accent}44` }
                    : state === 'here' ? { background: 'radial-gradient(circle at 35% 28%,#fff2cf,#ffb020)', color: '#5a3d10', boxShadow: `0 0 0 4px ${b.accent}55, 0 0 22px rgba(255,176,32,.7)`, animation: 'manana-pit-pulse 1.6s ease-in-out infinite' }
                    : { background: 'rgba(255,255,255,.05)', color: '#6b6480', border: `1px dashed ${b.accent}3a` }
                  }>
                  {state === 'cleared' ? '✓' : n.lv.id}
                </div>
                {(stars[n.lv.id] ?? 0) > 0 && (
                  <div data-node-stars={stars[n.lv.id]} aria-label={`${stars[n.lv.id]} of 3 stars`}
                    className="pointer-events-none absolute left-1/2 -translate-x-1/2 flex gap-[2px] leading-none" style={{ top: 56 * k, fontSize: desk ? 16 : 13 }}>
                    {[1, 2, 3].map((s) => <span key={s} style={{ color: s <= (stars[n.lv.id] ?? 0) ? '#ffd884' : 'rgba(255,255,255,0.25)', textShadow: s <= (stars[n.lv.id] ?? 0) ? '0 0 4px #ffb020, 0 1px 2px #000' : '0 1px 2px #000' }}>★</span>)}
                  </div>
                )}
                </div>
                <div style={{ top: (stars[n.lv.id] ? 74 : 58) * k, width: 86 * k, fontSize: desk ? 12 : 9 }} className={`absolute left-1/2 -translate-x-1/2 text-center leading-tight ${state === 'locked' ? 'text-slate-500' : 'text-slate-100/85'}`}>
                  {state === 'locked' ? <LockIcon size={desk ? 14 : 11} /> : n.lv.name}
                </div>
              </button>
            )
          })}

          {/* finish line — the foot of the trail. Dim + sealed until the ladder's
              walked, then it lights gold and the token crosses it. */}
          {w > 0 && (
            <div ref={finishRef} className="pointer-events-none absolute z-[6] -translate-x-1/2 -translate-y-1/2 flex flex-col items-center"
              style={{ left: finishX, top: finishY }}>
              <div className="flex h-[46px] w-[74px] items-center justify-center rounded-lg text-2xl transition-all"
                style={done
                  ? { background: 'linear-gradient(180deg,#fff2cf,#ffb020)', boxShadow: '0 0 0 3px #ffe9a855, 0 0 26px rgba(255,176,32,.75)', animation: 'manana-finish-glow 1.8s ease-in-out infinite' }
                  : { background: 'rgba(255,255,255,.04)', border: '1px dashed #ffe9a83a', filter: 'grayscale(.4) opacity(.8)' }}>
                <FlagIcon size={26} className={done ? 'text-[#5a3d10]' : 'text-[#8a7fa6]'} />
              </div>
              <div className="mt-1.5 text-center leading-tight">
                <div className="text-[11px] font-black uppercase tracking-wider" style={{ color: done ? '#ffe9a8' : '#8a7fa6' }}>{done ? 'Journey’s End' : 'The Gate'}</div>
                <div className="text-[9px] italic text-slate-300/50">{done ? 'the whole garden, walked ✦' : 'walk the trail to reach it'}</div>
              </div>
            </div>
          )}

          {/* game-piece token — hops to the current pitstop, idles with a gentle bob,
              pops on landing. TODO(art): swap the paw icon for Alex's bonded-Mana'mal
              sprite (Momo/Duskpuff) — the wrapper already carries motion + ground-shadow. */}
          {w > 0 && (() => {
            const t = posFor(Math.min(tokenAt, LEVELS.length))
            return (
              <div className="pointer-events-none absolute z-10"
                style={{ left: t.x, top: t.y - 36 * k, transform: 'translate(-50%,-50%)', transition: 'left .55s cubic-bezier(.5,0,.3,1), top .55s cubic-bezier(.34,1.5,.5,1)' }}>
                <div style={{ animation: landing ? 'manana-token-land .5s ease-out' : 'manana-token-idle 2.6s ease-in-out infinite' }}>
                  <div className="text-2xl leading-none text-[#ffe9c4]" style={{ filter: 'drop-shadow(0 3px 3px rgba(0,0,0,.55))' }}><PawIcon size={26} /></div>
                  <div className="mx-auto mt-[1px] h-[5px] w-[18px] rounded-full" style={{ background: 'radial-gradient(ellipse at center, rgba(255,216,132,.55), transparent 72%)', filter: 'blur(1px)' }} />
                </div>
              </div>
            )
          })()}
        </div>
      </div>

      <div className="shrink-0 px-4 py-2 text-center text-[11px] text-slate-400/70 border-t border-white/5">
        <span data-trail-footer>{done ? 'The whole garden, walked ✦' : desk ? LABELS.trailFooterDesk : LABELS.trailFooterPhone}</span>
      </div>

      <style>{`
        @keyframes manana-pit-pulse{0%,100%{filter:brightness(1)}50%{filter:brightness(1.15)}}
        @keyframes manana-finish-glow{0%,100%{filter:brightness(1);box-shadow:0 0 0 3px #ffe9a855,0 0 22px rgba(255,176,32,.6)}50%{filter:brightness(1.12);box-shadow:0 0 0 4px #ffe9a877,0 0 32px rgba(255,176,32,.9)}}
        @keyframes manana-token-idle{0%,100%{transform:translateY(0)}50%{transform:translateY(-4px)}}
        @keyframes manana-token-land{0%{transform:translateY(0) scale(1)}30%{transform:translateY(-12px) scale(1.26)}60%{transform:translateY(0) scale(.94)}100%{transform:translateY(0) scale(1)}}
      `}</style>
    </div>
  )
}
