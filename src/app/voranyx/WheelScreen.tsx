'use client'

// VORANYX life game (M544 s4, desktop, behind ?lives=1): the WHEEL screen for one serpent. Alex 12-11 style: diegetic (D),
// the T2 warm amber den (lit by dross in the floor cracks, no sky light); the wheel is CUT into the Silt floor
// (concept docs/looks/m544-concepts-2026-12-11 "Wheel cut v1"). Element marks = v1 light glyphs in a seed diamond
// (placeholders, not canon sigils); shed badges = v2 curled coil that bulks + lights per stage.
// Layout + node states: lib/wheel-view.ts (tested). Rules + prices: lib/wheel.ts. Portrait column (the wheel) + a side panel;
// the phone shell (s6) stacks the panel under the column.
// Words: signed lark (lib/lines.ts, 12-11f for the wheel; 12-11g legend chips in lib/wheel-view.ts).
import { useEffect, useMemo, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { ELEMENTS, type Element } from './lib/voranyx'
import { ELEM_COLOR, BLANK } from './lib/serpent'
import { line, shedsLine, junctionFxKey, type LineKey } from './lib/lines'
import { PAIR_KEY, ADJ, NODES, SHEDS, levelOf, maxLevel, otherOf, pairElements, quote, shedsOf, stageKey, JUNCTION_SEEDS, type WheelNode, type WheelState, type BuyRefusal } from './lib/wheel'
import { layout, nodeState, nextCost, refusalCodes, payWith, levelText, unboughtFrac, nearestNode, TAP_REACH_PX, labelSpots, LEGEND_WORDS, FACE, HIT_R, SEL_PIP_Y, selCostDist, R_RIM, R_NICHE, type NodeState, type NodeFace, type Pt, type WhyCode } from './lib/wheel-view'

// Signed lark 12-11f (lib/lines.ts) for the chrome + refusals; 12-11g for the legend chips.
export const WHEEL_UI = {
  open: line('voranyx.ui.wheel'),
  buy: line('voranyx.ui.buy'),
  full: line('voranyx.ui.full'),
  why: {
    locked: line('voranyx.why.locked'),
    max: line('voranyx.why.max'),
    unreachable: line('voranyx.why.unreachable'),
    'shed-order': line('voranyx.why.shedorder'),
    seeds: line('voranyx.why.seeds'),
    'sheds-done': line('voranyx.why.shedsdone'),
    'junction-inner': line('voranyx.why.junctioninner'),
    points: line('voranyx.why.points'),
  } as Record<BuyRefusal, string>,
  legacyShed: line('voranyx.why.legacyshed'),
  // legend chips: lark 12-11g SIGNED ALL MAIN (lib/wheel-view.ts LEGEND_WORDS, diffed in wheel-view.test); short = the signed refusal
  legend: { ...LEGEND_WORDS, short: line('voranyx.why.points') },
} as const
export const LEGEND_STATES = ['owned', 'open', 'short', 'gated', 'far', 'locked'] as const

const AMBER = '#ffa94a'
const EMBER = '#ff7a1a'

// ---- a tiny seeded rng so the floor reads the same every open ----
function rng(seed: number) { let s = seed >>> 0; return () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296 } }

function useFloor() {
  return useMemo(() => {
    const r = rng(544)
    const billows = Array.from({ length: 70 }, () => ({ x: (r() - 0.5) * 1000, y: (r() - 0.5) * 1000, rx: 30 + r() * 70, ry: 8 + r() * 16, o: 0.15 + r() * 0.3 }))
    const cracks = Array.from({ length: 14 }, () => {
      let a = (-Math.PI / 2) + (50 / 180) * Math.PI + r() * (260 / 180) * Math.PI, rad = R_RIM + 20 + r() * 120
      let x = Math.cos(a) * rad, y = Math.sin(a) * rad
      const pts = [[x, y]]
      for (let k = 0; k < 4 + Math.floor(r() * 4); k++) { a += (r() - 0.5) * 1.6; x += Math.cos(a) * (14 + r() * 26); y += Math.sin(a) * (14 + r() * 26); pts.push([x, y]) }
      return pts.map((p) => p.map((v) => v.toFixed(1)).join(',')).join(' ')
    })
    const motes = Array.from({ length: 26 }, (_, i) => {
      const t = i / 26, a = t * Math.PI * 5 + r() * 0.4, rad = 17 + t * 20
      return { x: Math.cos(a) * rad, y: Math.sin(a) * rad, el: ELEMENTS[i % 4], o: 0.35 + 0.6 * (1 - t), s: 1 + (1 - t) * 1.4 }
    })
    return { billows, cracks, motes }
  }, [])
}

// v1 element light glyph in a seed diamond (placeholder marks, not canon sigils)
export function ElementMark({ el, size = 18, lit = true }: { el: Element; size?: number; lit?: boolean }) {
  const c = ELEM_COLOR[el]
  const s = size
  const glyph = {
    mana: `M0,${-s * 0.5} L${s * 0.12},${-s * 0.12} L${s * 0.5},0 L${s * 0.12},${s * 0.12} L0,${s * 0.5} L${-s * 0.12},${s * 0.12} L${-s * 0.5},0 L${-s * 0.12},${-s * 0.12} Z`,
    storm: `M${s * 0.12},${-s * 0.5} L${-s * 0.22},${s * 0.04} L${s * 0.04},${s * 0.04} L${-s * 0.12},${s * 0.5} L${s * 0.24},${-s * 0.08} L${-s * 0.02},${-s * 0.08} Z`,
    earth: `M${-s * 0.42},${s * 0.3} L${-s * 0.1},${-s * 0.25} L${s * 0.06},${s * 0.02} L${s * 0.18},${-s * 0.12} L${s * 0.42},${s * 0.3} Z`,
    water: `M${-s * 0.4},${-s * 0.12} q${s * 0.2},${-s * 0.18} ${s * 0.4},0 t${s * 0.4},0 M${-s * 0.4},${s * 0.16} q${s * 0.2},${-s * 0.18} ${s * 0.4},0 t${s * 0.4},0`,
  }[el]
  const d = s * 0.95
  return (
    <g opacity={lit ? 1 : 0.45}>
      <path d={`M0,${-d} L${d},0 L0,${d} L${-d},0 Z`} fill="#0b0604" stroke={c} strokeWidth={1.6} filter={lit ? 'url(#vxw-glow)' : undefined} />
      <path d={glyph} fill={el === 'water' ? 'none' : c} stroke={el === 'water' ? c : 'none'} strokeWidth={el === 'water' ? 1.8 : 0} strokeLinecap="round" />
    </g>
  )
}

// v2 shed badge: a curled coil that bulks + lights per stage (tier 1..5)
export function CoilBadge({ tier, col, lit, size = 9 }: { tier: number; col: string; lit: boolean; size?: number }) {
  const turns = 1.2 + tier * 0.25
  const pts: string[] = []
  const N = 40
  for (let i = 0; i <= N; i++) {
    const t = i / N, a = t * turns * Math.PI * 2, r = size * (0.15 + 0.85 * (1 - t))
    pts.push(`${(Math.cos(a) * r).toFixed(2)},${(Math.sin(a) * r).toFixed(2)}`)
  }
  return <polyline points={pts.join(' ')} fill="none" stroke={lit ? col : '#8a6a48'} strokeWidth={0.8 + tier * 0.45} strokeLinecap="round" opacity={lit ? 1 : 0.7} filter={lit && tier >= 4 ? 'url(#vxw-glow)' : undefined} />
}

export function nodeName(n: WheelNode): string {
  switch (n.kind) {
    case 'niche': return `${line('voranyx.node.niche')} · ${n.el}`
    case 'shed': return `${line('voranyx.node.shed')} ${n.tier}`
    case 'coil': return line(n.tier === 2 ? 'voranyx.node.coil.deep' : 'voranyx.node.coil')
    case 'feed': return line(`voranyx.node.forage.${n.el}` as LineKey)
    case 'perk': return line(`voranyx.node.perk.${n.el}` as LineKey)
    case 'junction': return line(n.ring === 'outer' ? 'voranyx.node.junction.outer' : 'voranyx.node.junction')
    case 'skin': return line('voranyx.node.barrier')
  }
}

// signed lark 12-11f C: what a node does in play
// lark 12-11m (M559 s3): past radiant a junction's line reads `at once` (junctionFxKey)
export function nodeEffect(n: WheelNode, radiant = false): string {
  switch (n.kind) {
    case 'niche': return line('voranyx.fx.niche')
    case 'shed': return line('voranyx.fx.shed')
    case 'coil': return line(n.tier === 2 ? 'voranyx.fx.coil.deep' : 'voranyx.fx.coil')
    case 'feed': return line(`voranyx.fx.feed.${n.el}` as LineKey)
    case 'perk': return line(`voranyx.fx.perk.${n.el}` as LineKey)
    case 'junction': return line(junctionFxKey(n.ring === 'outer', radiant))
    case 'skin': return line('voranyx.fx.barrier')
  }
}

const COST_FILL = { bright: '#fff1d8', dim: '#a07a54', faint: '#7a5a3c' } as const

// the unbought part of a cup: the pie from `done` (0..1 of a turn, clockwise from the top) round to the top again
function wedge(r: number, done: number): string {
  const a = -Math.PI / 2 + done * 2 * Math.PI
  const x = r * Math.cos(a), y = r * Math.sin(a)
  const large = 1 - done > 0.5 ? 1 : 0
  return `M0,0 L${x.toFixed(2)},${y.toFixed(2)} A${r},${r} 0 ${large} 1 0,${-r} Z`
}

// a hollow legacy diamond (the panel's legacy mark), drawn before a legacy-paid price
const LegacyMark = ({ x, y, s }: { x: number; y: number; s: number }) => (
  <rect data-vx-legacy-mark x={x - s / 2} y={y - s / 2} width={s} height={s} transform={`rotate(45 ${x} ${y})`} fill="#050201" stroke="#ffe0b8" strokeWidth={Math.max(1.2, s * 0.18)} style={{ pointerEvents: 'none' }} />
)

// one node's cup by state (s4b: SHAPE + fill, see FACE in lib/wheel-view.ts). Shared by the wheel and the legend.
export function NodeCup({ st, col, col2, lvl = 0, ml = 1, junction = false }: { st: Exclude<NodeState, 'niche'>; col: string; col2?: string; lvl?: number; ml?: number; junction?: boolean }) {
  const f: NodeFace = FACE[st]
  const r = f.r
  const filled = f.fill === 'element'
  const fillOp = st === 'max' ? 0.95 : 0.6 + (0.35 * Math.max(1, lvl)) / Math.max(1, ml)
  return (
    <>
      <circle r={r + 3} fill={f.fill === 'none' ? 'none' : '#050201'} />
      <circle data-face={st} r={r} fill={f.fill === 'none' ? 'none' : filled ? '#1b0f06' : '#0d0704'} stroke={f.stroke} strokeWidth={f.width}
        strokeDasharray={f.dash ?? undefined} style={{ pointerEvents: 'all' }} />
      {filled && (junction && col2
        ? <g filter="url(#vxw-glow)"><path d={`M0,${-r + 2} A${r - 2},${r - 2} 0 0 0 0,${r - 2} Z`} fill={col} opacity={fillOp} /><path d={`M0,${-r + 2} A${r - 2},${r - 2} 0 0 1 0,${r - 2} Z`} fill={col2} opacity={fillOp} /></g>
        : <circle r={r - 2} fill={col} opacity={fillOp} filter="url(#vxw-glow)" />)}
      {/* s4d: a partly bought cup shows the share still to buy as a dark wedge (clockwise from the top) */}
      {st === 'owned' && lvl > 0 && lvl < ml && <path data-vx-wedge={`${lvl}/${ml}`} d={wedge(r - 1.5, 1 - unboughtFrac(lvl, ml))} fill="#0d0704" opacity={0.88} />}
      {st === 'max' && <circle r={r + 2.5} fill="none" stroke="#ffa94a" strokeWidth={1} />}
      {f.pulse && <>
        <circle r={4} fill={col} opacity={0.9} />
        <circle r={r + 5} fill="none" stroke="#fff1d8" strokeWidth={2} opacity={0.6}>
          <animate attributeName="r" values={`${r + 3};${r + 8};${r + 3}`} dur="1.6s" repeatCount="indefinite" />
          <animate attributeName="opacity" values="0.8;0.1;0.8" dur="1.6s" repeatCount="indefinite" />
        </circle>
      </>}
      {(st === 'short' || st === 'gated') && <circle r={3} fill={col} opacity={st === 'short' ? 0.75 : 0.4} />}
      {f.cut && <path d={`M${-r + 1.5},${r - 1.5} L${r - 1.5},${-r + 1.5}`} stroke="#6e4a2a" strokeWidth={1.6} strokeLinecap="round" />}
    </>
  )
}

// s4f: the picked-node marker: four square corner brackets in the panel's amber, drawn over every cup (distinct from the
// can-buy face, which is a ring + pulse); the filled halo under it is drawn before the nodes
const PANEL = '#ffa94a'
const SEL_R = (id: string) => (NODES.get(id)!.kind === 'niche' ? 20 : 12)
// M544 smalls (review s4f: a level pip sat on the lower brackets' legs): when the node shows its level pips the lower
// pair drops to SEL_PIP_Y (wheel-view), below the pips, so the brackets frame cup + pips and never touch them; the
// picked node's price moves out past them (selCostDist)
function SelMark({ id, p, r, pips }: { id: string; p: Pt; r: number; pips: boolean }) {
  const c = r * 0.55
  return (
    <g data-vx-sel-mark={id} data-shape="bracket" data-pips={pips ? '1' : undefined} transform={`translate(${p.x.toFixed(1)} ${p.y.toFixed(1)})`} filter="url(#vxw-glow)" style={{ pointerEvents: 'none' }}>
      {[[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([sx, sy]) => {
        const y = sy > 0 && pips ? SEL_PIP_Y : r
        return <path key={`${sx}${sy}`} d={`M${sx * r},${sy * (y - c)} L${sx * r},${sy * y} L${sx * (r - c)},${sy * y}`} fill="none" stroke={PANEL} strokeWidth={3} strokeLinecap="square" />
      })}
    </g>
  )
}

function Node({ n, p, w, st, sel, fs, onPick }: { n: WheelNode; p: Pt; w: WheelState; st: NodeState; sel: boolean; fs: number; onPick: (id: string) => void }) {
  const lvl = levelOf(w, n.id)
  const ml = maxLevel(n)
  const col = n.kind === 'junction' ? ELEM_COLOR[pairElements(n.pair!)[0]] : ELEM_COLOR[n.el]
  const col2 = n.kind === 'junction' ? ELEM_COLOR[pairElements(n.pair!)[1]] : col
  const f = st === 'niche' ? null : FACE[st]
  const r = n.kind === 'niche' ? 20 : f!.r
  const cost = nextCost(w, n)
  const tone = f ? (st === 'owned' && !quote(w, n.id).ok ? 'dim' : f.costTone) : null
  const pay = n.kind === 'niche' ? null : payWith(w, n.id) // s4d: 'legacy' = legacy pays (some of) the next level
  // the cost sits outward along the radius, past the level pips
  const out = (sel ? selCostDist(p, fs, st !== 'locked' && st !== 'far') : r + 9 + fs * 0.55) / Math.max(1, p.r)
  const cx = p.x * out, cy = p.y * out
  return (
    <g data-vx-node={n.id} data-state={st} data-level={lvl} data-max-level={ml} data-pay={pay ?? ''} data-sel={sel ? '1' : undefined} className={`vx-node vx-node--${st}`} transform={`translate(${p.x.toFixed(1)} ${p.y.toFixed(1)})`}
      onClick={(e) => { e.stopPropagation(); onPick(n.id) }} style={{ cursor: 'pointer' }} opacity={st === 'far' ? 0.8 : st === 'locked' ? 0.55 : 1}>
      <title>{nodeName(n)}</title>
      {n.kind === 'niche'
        ? <><circle r={r + 3} fill="#050201" /><circle r={r} fill={st === 'niche' ? '#1b0f06' : '#0d0704'} stroke={st === 'niche' ? AMBER : '#3e2814'} strokeWidth={1.6} /><ElementMark el={n.el} size={15} lit={st === 'niche'} /></>
        : <NodeCup st={st as Exclude<NodeState, 'niche'>} col={col} col2={col2} lvl={lvl} ml={ml} junction={n.kind === 'junction'} />}
      {n.kind === 'shed' && st !== 'locked' && st !== 'far' && <CoilBadge tier={n.tier!} col={lvl >= 3 ? '#fff1d8' : ELEM_COLOR[n.el]} lit={lvl >= 3} size={7} />}
      {n.kind === 'skin' && st !== 'locked' && <circle data-vx-skin-ring r={r + 4.5} fill="none" stroke={col} strokeWidth={1.6} opacity={lvl >= 3 ? 1 : 0.75} pointerEvents="none" style={{ filter: `drop-shadow(0 0 3px ${col})` }} />}
      {n.kind === 'skin' && st !== 'locked' && <path data-vx-skin-mark d="M-6,3 A6.5,6.5 0 0 1 6,3 M-4,5 A4.5,4.5 0 0 1 4,5" fill="none" stroke={lvl >= 3 ? '#fff1d8' : col} strokeWidth={1.6} opacity={lvl > 0 ? 1 : 0.7} strokeLinecap="round" />}
      {n.kind === 'coil' && st !== 'locked' && <path d="M-5,4 C-5,-4 5,4 5,-4" fill="none" stroke={lvl > 0 ? '#fff1d8' : col} strokeWidth={1.8} opacity={lvl > 0 ? 1 : 0.7} strokeLinecap="round" />}
      {/* levels: diamonds under the cup, big enough to count: bought = lit amber, to buy = dark with a dim edge */}
      {n.kind !== 'niche' && st !== 'locked' && st !== 'far' && Array.from({ length: ml }, (_, i) => {
        const x = (i - (ml - 1) / 2) * 10
        return <rect key={i} data-vx-pip={i < lvl ? 'on' : 'off'} x={x - 3.5} y={r + 4} width={7} height={7} transform={`rotate(45 ${x} ${r + 7.5})`}
          fill={i < lvl ? '#ffc27a' : '#0b0604'} stroke={i < lvl ? '#fff1d8' : '#a07a54'} strokeWidth={i < lvl ? 1.3 : 1}
          filter={i < lvl ? 'url(#vxw-glow)' : undefined} />
      })}
      {/* the next level's price: bold, with a dark halo so it reads on the floor */}
      {cost !== null && tone && (
        <text data-vx-cost={tone} x={cx} y={cy + fs * 0.35} textAnchor="middle" fontSize={fs} fontWeight={700} fontFamily="ui-monospace,monospace"
          fill={COST_FILL[tone]} stroke="#050201" strokeWidth={fs * 0.28} paintOrder="stroke" style={{ pointerEvents: 'none' }}>{cost}</text>
      )}
      {cost !== null && tone && pay === 'legacy' && <LegacyMark x={cx - fs * (String(cost).length * 0.3 + 0.55)} y={cy} s={fs * 0.5} />}
      {/* s4d: a transparent hit disc so every node is a >= 24 px tap target at the opening zoom */}
      <circle data-vx-hit r={HIT_R} fill="transparent" style={{ pointerEvents: 'all' }} />
    </g>
  )
}

export default function WheelScreen({ name, w, onBuy, onBack }: {
  name: string
  w: WheelState
  onBuy: (id: string) => void
  onBack: () => void
}) {
  const floor = useFloor()
  const L = useMemo(() => layout(w.niche), [w.niche])
  const [sel, setSel] = useState<string | null>(null)
  const [view, setView] = useState({ z: 1, x: 0, y: 0 })
  const drag = useRef<{ x: number; y: number; vx: number; vy: number } | null>(null)
  const svgRef = useRef<SVGSVGElement>(null)
  // s4b: price text sized so it lands at >= ~12.5 px on screen at any viewport (svg units per px from the cut's real size)
  const [k, setK] = useState(0.8)
  // s7b: the wheel opens WHOLE at every size (s4d's phone zoom on the own spoke cut the root off at 390x700); a tap that
  // misses every hit disc picks the nearest node within TAP_REACH_PX (lib/wheel-view nearestNode). A drag never picks.
  const dragged = useRef(false)
  useEffect(() => {
    const el = svgRef.current
    if (!el || typeof ResizeObserver === 'undefined') return
    const ro = new ResizeObserver(() => {
      const b = el.getBoundingClientRect()
      if (b.width > 0 && b.height > 0) { const kk = Math.min(b.width, b.height) / 760; setK(kk) }
    })
    ro.observe(el)
    return () => ro.disconnect()
  }, [])
  const fs = Math.max(15, Math.min(40, 12.5 / (k * view.z)))
  // s4f: the own feed + coils are named OFF their cups, in the nearest clear floor, with a leader (lib/wheel-view labelSpots)
  const spots = useMemo(() => labelSpots(w.niche, Math.round(fs), (id) => nodeName(NODES.get(id)!)), [w.niche, fs])
  // pinch (two pointers) + drag (one)
  const ptrs = useRef(new Map<number, { x: number; y: number }>())
  const pinch = useRef<{ d: number; z: number } | null>(null)
  const zoomBy = (f: number) => { setView((v) => { const z = Math.max(0.8, Math.min(3, v.z * f)); return { z, x: (v.x * z) / v.z, y: (v.y * z) / v.z } }) }
  const sheds = shedsOf(w)
  const stage = stageKey(w)
  const niCol = ELEM_COLOR[w.niche]

  // grooves: every wheel edge once
  const edges = useMemo(() => {
    const out: { a: string; b: string; d: string }[] = []
    const seen = new Set<string>()
    for (const [a, ns] of ADJ) for (const b of ns) {
      const k = a < b ? `${a}|${b}` : `${b}|${a}`
      if (seen.has(k)) continue
      seen.add(k)
      const p = L.get(a)!, q = L.get(b)!
      const ring = NODES.get(a)!.kind !== 'shed' || NODES.get(b)!.kind !== 'shed' ? Math.abs(p.r - q.r) < 1 : false
      // ring neighbours on one radius: an arc; everything else a straight cut
      const d = ring ? `M${p.x.toFixed(1)},${p.y.toFixed(1)} A${p.r},${p.r} 0 0 1 ${q.x.toFixed(1)},${q.y.toFixed(1)}` : `M${p.x.toFixed(1)},${p.y.toFixed(1)} L${q.x.toFixed(1)},${q.y.toFixed(1)}`
      // arcs run clockwise; flip the pair if b sits counter-clockwise of a
      const cross = p.x * q.y - p.y * q.x
      out.push({ a, b, d: ring && cross < 0 ? `M${q.x.toFixed(1)},${q.y.toFixed(1)} A${p.r},${p.r} 0 0 1 ${p.x.toFixed(1)},${p.y.toFixed(1)}` : d })
    }
    // the hub: each niche to the blank thread at the centre
    for (const el of ELEMENTS) { const p = L.get(`niche:${el}`)!; out.push({ a: '', b: `niche:${el}`, d: `M0,0 L${p.x.toFixed(1)},${p.y.toFixed(1)}` }) }
    return out
  }, [L])

  const owned = (id: string) => id === '' || levelOf(w, id) > 0
  const selNode = sel ? NODES.get(sel)! : null
  const q = selNode ? quote(w, selNode.id) : null
  const whys: WhyCode[] = selNode ? refusalCodes(w, selNode) : []
  const selCost = selNode ? nextCost(w, selNode) : null
  const selQ = q && !q.ok ? q.why : null
  const whyLine = (c: WhyCode) => c === 'legacy' ? WHEEL_UI.legacyShed
    : c === 'seeds' && selNode?.pair ? `${WHEEL_UI.why.seeds} (${w.ateSeeds[otherOf(selNode.pair, w.niche)]} / ${JUNCTION_SEEDS})` : WHEEL_UI.why[c]

  const onWheel = (e: React.WheelEvent) => zoomBy(e.deltaY < 0 ? 1.12 : 1 / 1.12)
  const onDown = (e: React.PointerEvent) => {
    // a primary pointer starts a new gesture: drop any pointer whose up/cancel never reached us (a stale one turned the
    // next tap into a 'pinch' and swallowed it)
    if (e.isPrimary) { ptrs.current.clear(); pinch.current = null; dragged.current = false }
    ptrs.current.set(e.pointerId, { x: e.clientX, y: e.clientY })
    if (ptrs.current.size === 2) {
      const [a, b] = [...ptrs.current.values()]
      pinch.current = { d: Math.hypot(a.x - b.x, a.y - b.y), z: view.z }
      drag.current = null
    } else drag.current = { x: e.clientX, y: e.clientY, vx: view.x, vy: view.y }
  }
  const onMove = (e: React.PointerEvent) => {
    if (!ptrs.current.has(e.pointerId)) return
    ptrs.current.set(e.pointerId, { x: e.clientX, y: e.clientY })
    const pc = pinch.current
    if (pc && ptrs.current.size >= 2) {
      const [a, b] = [...ptrs.current.values()]
      const d = Math.hypot(a.x - b.x, a.y - b.y)
      if (pc.d > 0) { dragged.current = true; setView((v) => { const z = Math.max(0.8, Math.min(3, (pc.z * d) / pc.d)); return { z, x: (v.x * z) / v.z, y: (v.y * z) / v.z } }) }
      return
    }
    const dr = drag.current
    if (dr && (e.buttons || e.pointerType === 'touch')) {
      const dx = e.clientX - dr.x, dy = e.clientY - dr.y
      if (Math.abs(dx) + Math.abs(dy) > 3) dragged.current = true
      setView((v) => ({ ...v, x: dr.vx + toSvg(dx), y: dr.vy + toSvg(dy) }))
    }
  }
  const onUp = (e: React.PointerEvent) => { ptrs.current.delete(e.pointerId); if (ptrs.current.size < 2) pinch.current = null; if (!ptrs.current.size) drag.current = null }
  // a tap on the floor: the nearest node within reach (svg units = TAP_REACH_PX over px per unit), else deselect
  const onFloorTap = (e: React.MouseEvent) => {
    const s = svgRef.current, m = s?.getScreenCTM()
    if (dragged.current) return
    if (!s || !m) { setSel(null); return }
    const pt = new DOMPoint(e.clientX, e.clientY).matrixTransform(m.inverse())
    setSel(nearestNode(L, (pt.x - view.x) / view.z, (pt.y - view.y) / view.z, TAP_REACH_PX / (m.a * view.z)))
  }
  const toSvg = (dx: number) => { const s = svgRef.current; return s ? (dx * 760) / s.getBoundingClientRect().width : dx }

  // a portal: the cabinet chrome is transformed, which would pin a fixed overlay inside it
  if (typeof document === 'undefined') return null
  return createPortal(
    <div data-vx-wheel={w.niche} className="fixed inset-0 z-[200] flex max-md:flex-col max-md:items-center max-md:justify-start max-md:gap-2 md:flex-wrap md:items-center md:justify-center md:gap-4 overflow-auto max-md:p-2 md:p-3"
      style={{ background: 'radial-gradient(ellipse at 50% 58%, #2b1a0b 0%, #170d06 50%, #080403 100%)' }}>
      {/* the portrait column: the serpent over its wheel */}
      <div className="flex flex-col items-center w-full max-w-[560px] md:max-w-none md:w-auto md:h-full md:max-h-[880px] md:min-h-[560px] max-md:flex-1 max-md:min-h-[260px] md:aspect-[0.78]">
        <div className="flex flex-col items-center md:pt-2 pb-1">
          <div className="max-md:hidden text-[12px] tracking-[0.4em] uppercase font-serif text-[#c48a4a]/70">Voranyx Caverns</div>
          <div className="flex items-center gap-3 mt-1">
            <svg width={30} height={30} viewBox="-15 -15 30 30"><ElementMark el={w.niche} size={12} /></svg>
            <div data-vx-wheel-name className="font-serif text-[24px] md:text-[30px] tracking-[0.18em] text-[#ffd9a0]" style={{ textShadow: `0 0 14px ${EMBER}` }}>{name}</div>
            <svg width={30} height={30} viewBox="-15 -15 30 30"><CoilBadge tier={Math.max(1, sheds)} col={niCol} lit={sheds > 0} size={11} /></svg>
          </div>
          <div className="font-serif text-[14px] tracking-[0.2em] text-[#e0a868]">
            {w.niche}{stage ? <> · <span data-vx-wheel-stage>{line(stage as LineKey)}</span></> : null}
          </div>
          <div data-vx-wheel-sheds={sheds} className="flex gap-1.5 mt-1">{Array.from({ length: SHEDS }, (_, i) => (
            <span key={i} className="inline-block w-2.5 h-2.5 rotate-45 border" style={{ borderColor: AMBER, background: i < sheds ? AMBER : 'transparent', boxShadow: i < sheds ? `0 0 6px ${EMBER}` : 'none' }} />
          ))}</div>
          <div title={line('voranyx.help.sheds')} className="mt-0.5 font-mono text-[12px] text-[#c49a6a]/80">{shedsLine(sheds)}</div>
        </div>
        <div className="relative flex-1 w-full min-h-0 overflow-hidden">
          <svg ref={svgRef} data-vx-wheel-cut data-vx-zoom={view.z.toFixed(2)} viewBox="-380 -380 760 760" overflow="hidden" className="absolute inset-0 w-full h-full select-none touch-none"
            onWheel={onWheel} onPointerDown={onDown} onPointerMove={onMove} onPointerUp={onUp} onPointerCancel={onUp} onPointerLeave={onUp}
            onClick={onFloorTap}>
            <defs>
              <filter id="vxw-glow" x="-60%" y="-60%" width="220%" height="220%"><feGaussianBlur stdDeviation="2.2" result="b" /><feMerge><feMergeNode in="b" /><feMergeNode in="SourceGraphic" /></feMerge></filter>
              <filter id="vxw-crack" x="-20%" y="-20%" width="140%" height="140%"><feGaussianBlur stdDeviation="3" result="b" /><feMerge><feMergeNode in="b" /><feMergeNode in="b" /><feMergeNode in="SourceGraphic" /></feMerge></filter>
              <radialGradient id="vxw-niche"><stop offset="0" stopColor={niCol} stopOpacity="0.35" /><stop offset="1" stopColor={niCol} stopOpacity="0" /></radialGradient>
            </defs>
            <g transform={`translate(${view.x} ${view.y}) scale(${view.z})`}>
              {/* the Silt floor: pressed billows + dross cracks glowing amber */}
              {floor.billows.map((b, i) => <ellipse key={i} cx={b.x} cy={b.y} rx={b.rx} ry={b.ry} fill="#0a0503" opacity={b.o} />)}
              {floor.cracks.map((c, i) => <polyline key={i} points={c} fill="none" stroke={EMBER} strokeWidth={1.4} opacity={0.75} filter="url(#vxw-crack)" />)}
              {/* the cut: the rim, the grooves (dark floor, a dross line in the bottom), lit where the serpent owns both ends */}
              <circle data-vx-rim r={R_RIM} fill="none" stroke="#050201" strokeWidth={10} />
              <circle r={R_RIM} fill="none" stroke="#3a2210" strokeWidth={5} />
              <circle r={R_RIM - 3} fill="none" stroke={AMBER} strokeWidth={0.8} opacity={0.35} />
              {edges.map((e, i) => <path key={`d${i}`} d={e.d} fill="none" stroke="#050201" strokeWidth={13} strokeLinecap="round" />)}
              {edges.map((e, i) => <path key={`f${i}`} d={e.d} fill="none" stroke="#2c180a" strokeWidth={8} strokeLinecap="round" />)}
              {edges.map((e, i) => {
                const lit = owned(e.a) && owned(e.b) && (e.a !== '' || e.b === `niche:${w.niche}`)
                return <path key={`l${i}`} d={e.d} fill="none" stroke={lit ? niCol : EMBER} strokeWidth={lit ? 2.6 : 1} opacity={lit ? 0.95 : 0.35} filter={lit ? 'url(#vxw-glow)' : undefined} />
              })}
              {/* the hub: the blank thread, the serpent's own niche lit */}
              <circle r={R_NICHE + 40} fill="url(#vxw-niche)" transform={`translate(0 ${-R_NICHE})`} />
              <g className="vxw-draught">{floor.motes.map((m, i) => <circle key={i} cx={m.x} cy={m.y} r={m.s} fill={ELEM_COLOR[m.el]} opacity={m.o} />)}
                <animateTransform attributeName="transform" type="rotate" from="0" to="360" dur="24s" repeatCount="indefinite" /></g>
              <circle r={14} fill="#0b0604" stroke={AMBER} strokeWidth={1.2} />
              <path d="M0,0 m-6,0 a6,6 0 1,1 6,6 a4,4 0 1,1 -4,-4" fill="none" stroke={BLANK} strokeWidth={1.4} opacity={0.8} />
              {/* s4f: the picked node = a FILLED panel-amber halo under it + square corner brackets over it (no ring: rings are
                  the can-buy face) */}
              {sel && L.get(sel) && <circle data-vx-sel-halo={sel} cx={L.get(sel)!.x} cy={L.get(sel)!.y} r={SEL_R(sel) + 10} fill={PANEL} opacity={0.3} filter="url(#vxw-glow)" style={{ pointerEvents: 'none' }} />}
              {[...NODES.values()].map((n) => <Node key={n.id} n={n} p={L.get(n.id)!} w={w} st={nodeState(w, n.id)} sel={sel === n.id} fs={fs} onPick={setSel} />)}
              {spots.map((s) => (
                <g key={s.id} data-vx-label={s.id} style={{ pointerEvents: 'none' }}>
                  <line x1={s.lead[0]} y1={s.lead[1]} x2={s.lead[2]} y2={s.lead[3]} stroke="#c48a4a" strokeWidth={1.1} opacity={0.75} />
                  <text data-vx-label-text x={s.x} y={s.y} textAnchor="middle" fontSize={s.fl} fontFamily="ui-serif,Georgia,serif"
                    fill="#f0c898" stroke="#050201" strokeWidth={s.fl * 0.3} paintOrder="stroke">{s.text}</text>
                </g>
              ))}
              {sel && L.get(sel) && <SelMark id={sel} p={L.get(sel)!} r={SEL_R(sel) + 8} pips={NODES.get(sel)!.kind !== 'niche' && !['locked', 'far'].includes(nodeState(w, sel))} />}
            </g>
          </svg>
          {/* s4d: zoom buttons (pinch + the mouse wheel zoom too) */}
          <div className="absolute right-1 bottom-1 z-10 flex flex-col gap-1">
            {([['+', 1.25], ['−', 0.8]] as const).map(([t, f]) => (
              <button key={t} data-vx-zoom-btn={t} title={line(t === '+' ? 'voranyx.zoom.in' : 'voranyx.zoom.out')} aria-label={line(t === '+' ? 'voranyx.zoom.in' : 'voranyx.zoom.out')} onClick={() => zoomBy(f)} className="w-8 h-8 rounded-[2px] border border-[#ffa94a]/40 bg-[#120a05]/85 text-[16px] font-mono text-[#ffd9a0] hover:border-[#ffc27a]">{t}</button>
            ))}
          </div>
        </div>
      </div>

      {/* the side panel: points, the picked node, buy, back */}
      <div className="max-md:contents relative z-10 w-full max-w-[360px] md:w-[280px] flex flex-col gap-3 font-mono text-[13px] text-[#e0b888]">
        <div className="flex flex-col gap-1 max-md:flex-row max-md:items-center max-md:gap-4 rounded-sm border border-[#ffa94a]/25 bg-[#120a05]/90 px-3 py-2 max-md:py-0 max-md:h-[34px] relative max-md:absolute max-md:top-2 max-md:right-2 z-10">
          <div data-vx-wheel-points={w.points} title={line('voranyx.help.points')} className="flex items-center gap-2 cursor-help">
            <span className="inline-block w-2.5 h-2.5 rotate-45" style={{ background: AMBER, boxShadow: `0 0 8px ${AMBER}` }} />
            <span className="text-[20px] font-bold text-[#fff1d8]">{w.points}</span> {line('voranyx.ui.points')}
          </div>
          <div data-vx-wheel-legacy={w.legacy} title={line('voranyx.help.legacy')} className="flex items-center gap-2 cursor-help text-[#c49a6a]">
            <span className="inline-block w-2.5 h-2.5 rotate-45 border" style={{ borderColor: AMBER }} />
            <span className="text-[17px] font-bold text-[#ffe0b8]">{w.legacy}</span> {line('voranyx.legacy.label')}
          </div>
        </div>
        <div data-vx-wheel-sel={sel ?? ''} className={`max-md:order-2 max-md:shrink-0 max-md:w-full max-md:max-w-[560px] relative z-10 min-h-[150px] max-md:min-h-0 ${sel ? 'max-md:h-[204px]' : 'max-md:h-[96px]'} max-md:overflow-y-auto flex flex-col gap-1.5 max-md:gap-1 rounded-sm border border-[#ffa94a]/25 bg-[#120a05]/90 px-3 py-2 max-md:py-1.5`}>
          {selNode ? (
            <>
              <div className="flex items-center gap-2">
                <span className="inline-block w-2.5 h-2.5 rounded-full" style={{ background: ELEM_COLOR[selNode.el], boxShadow: `0 0 6px ${ELEM_COLOR[selNode.el]}` }} />
                <span className="text-[16px] text-[#fff1d8]">{nodeName(selNode)}</span>
              </div>
              <div data-vx-fx className="text-[13px] leading-snug text-[#f0c898]">{nodeEffect(selNode, sheds >= SHEDS)}</div>
              {selNode.pair && <div className="text-[12px] text-[#c49a6a]">{line(PAIR_KEY[selNode.pair] as LineKey)}</div>}
              {selNode.kind !== 'niche' && selQ !== 'locked' && (
                <div className="flex items-center gap-1 flex-wrap">
                  {Array.from({ length: maxLevel(selNode) }, (_, i) => (
                    <span key={i} className="inline-block w-3 h-3 rotate-45 border" style={{ borderColor: AMBER, background: i < levelOf(w, selNode.id) ? AMBER : 'transparent' }} />
                  ))}
                  {/* s4d: the level in words-free form, so a bought cup with a refusal reads as "L1 of 3 bought, L2 is what's refused" */}
                  <span data-vx-sel-level={`${levelOf(w, selNode.id)}/${maxLevel(selNode)}`} className="ml-2 text-[14px] font-bold text-[#ffd9a0]">{levelText(levelOf(w, selNode.id), maxLevel(selNode))}</span>
                  {selCost !== null && <span data-vx-sel-cost className="ml-2 text-[18px] font-bold text-[#fff1d8]">{selCost} <span className="text-[13px] font-normal" ><span className="text-[#c49a6a]">{line('voranyx.ui.points')}</span></span></span>}
                </div>
              )}
              {selNode.kind !== 'niche' && (selCost === null && !(q && !q.ok && q.why === 'locked')
                ? <div data-vx-sel-full className="text-[15px] font-bold text-[#fff1d8]">{WHEEL_UI.full}</div>
                : <>
                    <button data-vx-buy={selNode.id} data-why={whys.join(' ')} disabled={!q?.ok}
                      onClick={() => q?.ok && onBuy(selNode.id)}
                      className={`mt-1 gx-label !normal-case text-[12px] px-4 py-1.5 rounded-[2px] ${q?.ok ? 'text-[#1a0d04] bg-[#ffa94a] hover:bg-[#ffc27a]' : 'text-[#ffa94a]/35 border border-[#ffa94a]/20 cursor-not-allowed'}`}
                      style={q?.ok ? { boxShadow: `0 0 14px ${EMBER}90` } : undefined}>{WHEEL_UI.buy}</button>
                    {whys.length > 0 && <div data-vx-why className="flex flex-col gap-0.5 text-[13px] text-[#ffb080]">
                      {whys.map((c) => <div key={c} data-vx-why-line={c}>{whyLine(c)}</div>)}
                    </div>}
                    {q?.ok && q.fromLegacy > 0 && <div className="text-[12px] text-[#c49a6a]">{line('voranyx.legacy.label')} {q.fromLegacy}</div>}
                  </>)}
            </>
          ) : (
            <div className="text-[12px] text-[#c49a6a]/80 leading-snug">{line('voranyx.help.sheds')}<br />{line('voranyx.help.legacy')}</div>
          )}
        </div>
        <div data-vx-legend className={`relative z-10 w-full max-md:max-w-[560px] max-md:order-1 max-md:shrink-0 ${sel ? 'max-md:hidden' : 'max-md:h-[100px] max-md:content-center'} grid grid-cols-3 md:grid-cols-2 gap-x-2 md:gap-x-3 gap-y-1 md:gap-y-1.5 rounded-sm border border-[#ffa94a]/25 bg-[#120a05]/90 px-2 md:px-3 py-1.5 md:py-2 text-[11px] md:text-[12px]`}>
          {LEGEND_STATES.map((st) => (
            <div key={st} data-vx-legend-item={st} className="flex items-center gap-1.5 md:gap-2 min-w-0">
              <svg viewBox="-17 -17 34 34" className="shrink-0 w-[22px] h-[22px] md:w-[30px] md:h-[30px]" overflow="visible">
                <NodeCup st={st} col={niCol} lvl={1} ml={1} />
              </svg>
              <span className="leading-tight">{WHEEL_UI.legend[st]}</span>
            </div>
          ))}
          {/* s4f: a hollow diamond before a price = legacy pays it (lark 12-11h SIGNED `legacy pays it`, no `=`) */}
          <div data-vx-legend-legacy className="col-span-3 md:col-span-2 flex items-center gap-1.5 md:gap-2 text-[#ffe0b8]">
            <span className="inline-block w-2.5 h-2.5 ml-1.5 rotate-45 border" style={{ borderColor: '#ffe0b8' }} />
            <span className="font-bold">2</span><span data-vx-legend-legacy-text>{line('voranyx.legend.legacy')}</span>
          </div>
        </div>
        <button data-vx-wheel-back onClick={onBack} className="max-md:order-first max-md:shrink-0 relative z-10 self-start gx-label !normal-case text-[12px] max-md:py-2 text-[#ffa94a]/80 border border-[#ffa94a]/40 hover:text-[#ffc27a] hover:border-[#ffc27a] px-5 py-1.5 rounded-[2px]">{line('voranyx.ui.back')}</button>
      </div>
    </div>,
    document.body,
  )
}
