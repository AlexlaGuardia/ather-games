'use client'

// VORANYX life game (M544 s4, desktop, behind ?lives=1): the WHEEL screen for one serpent. Alex 12-11 style: diegetic (D),
// the T2 warm amber den (lit by dross in the floor cracks, no sky light); the wheel is CUT into the Silt floor
// (concept docs/looks/m544-concepts-2026-12-11 "Wheel cut v1"). Element marks = v1 light glyphs in a seed diamond
// (placeholders, not canon sigils); shed badges = v2 curled coil that bulks + lights per stage.
// Layout + node states: lib/wheel-view.ts (tested). Rules + prices: lib/wheel.ts. Portrait column (the wheel) + a side panel;
// the phone shell (s6) stacks the panel under the column.
// Words: signed lark (lib/lines.ts) except WHEEL_UI below, plain functional labels owed to @lark.
import { useMemo, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { ELEMENTS, type Element } from './lib/voranyx'
import { ELEM_COLOR, BLANK } from './lib/serpent'
import { line, shedsLine, type LineKey } from './lib/lines'
import { PAIR_KEY, ADJ, NODES, SHEDS, levelOf, maxLevel, otherOf, pairElements, quote, shedsOf, stageKey, JUNCTION_SEEDS, type WheelNode, type WheelState, type BuyRefusal } from './lib/wheel'
import { layout, nodeState, nextCost, legacyRefused, NODE_R, R_RIM, R_NICHE, type NodeState, type Pt } from './lib/wheel-view'

// [lark] UNSIGNED plain UI labels (s4). Owed to lark; replace with the signed words when the batch lands.
export const WHEEL_UI = {
  open: 'wheel',
  buy: 'buy',
  full: 'full',
  why: {
    locked: 'not on this serpent\'s wheel',
    max: 'full',
    unreachable: 'needs a bought neighbour',
    'shed-order': 'needs the shed before it',
    seeds: 'needs 150 seeds of that color',
    'sheds-done': 'no shed left to show it',
    'junction-inner': 'needs second color at 2',
    points: 'not enough points',
  } as Record<BuyRefusal, string>,
  legacyShed: 'legacy can\'t buy a shed',
} as const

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
  }
}

const STROKE: Record<NodeState, string> = {
  niche: AMBER, owned: AMBER, max: AMBER, open: '#ffd9a0', short: '#c48a4a', gated: '#9a6a3a', far: '#6e4a2a', locked: '#3e2814',
}

function Node({ n, p, w, st, sel, onPick }: { n: WheelNode; p: Pt; w: WheelState; st: NodeState; sel: boolean; onPick: (id: string) => void }) {
  const lvl = levelOf(w, n.id)
  const ml = maxLevel(n)
  const col = n.kind === 'junction' ? ELEM_COLOR[pairElements(n.pair!)[0]] : ELEM_COLOR[n.el]
  const col2 = n.kind === 'junction' ? ELEM_COLOR[pairElements(n.pair!)[1]] : col
  const lit = lvl > 0 || st === 'niche'
  const r = n.kind === 'niche' ? 20 : NODE_R
  const cost = nextCost(w, n)
  // cost label sits outward along the radius (inward for the ring nodes' neighbours would crowd the cut)
  const out = (r + 13) / Math.max(1, p.r)
  const cx = p.x * (1 + out), cy = p.y * (1 + out)
  const dim = st === 'locked' ? 0.32 : st === 'far' ? 0.6 : 1
  return (
    <g data-vx-node={n.id} data-state={st} data-level={lvl} transform={`translate(${p.x.toFixed(1)} ${p.y.toFixed(1)})`}
      onClick={(e) => { e.stopPropagation(); onPick(n.id) }} style={{ cursor: 'pointer' }} opacity={dim}>
      <title>{nodeName(n)}</title>
      {/* the hollow: a dark cup, its rim lit from the dross below */}
      <circle r={r + 3} fill="#050201" />
      <circle r={r} fill={lit ? '#1b0f06' : '#0d0704'} stroke={STROKE[st]} strokeWidth={st === 'open' ? 2.4 : 1.6}
        strokeDasharray={st === 'gated' ? '3 3' : st === 'locked' ? '1 4' : undefined} />
      {st === 'open' && <circle r={r + 5} fill="none" stroke="#ffd9a0" strokeWidth={1} opacity={0.6}>
        <animate attributeName="opacity" values="0.15;0.75;0.15" dur="1.8s" repeatCount="indefinite" />
      </circle>}
      {sel && <circle r={r + 8} fill="none" stroke="#fff1d8" strokeWidth={1.4} strokeDasharray="4 3" />}
      {/* light pooled in the cup: the element (two halves for a second color) */}
      {lit && n.kind === 'shed' && <circle r={r - 2} fill={col} opacity={0.12 + 0.12 * lvl} filter="url(#vxw-glow)" />}
      {lit && n.kind !== 'niche' && n.kind !== 'shed' && (
        n.kind === 'junction'
          ? <g filter="url(#vxw-glow)"><path d={`M0,${-r + 3} A${r - 3},${r - 3} 0 0 0 0,${r - 3} Z`} fill={col} opacity={0.4 + 0.3 * lvl} /><path d={`M0,${-r + 3} A${r - 3},${r - 3} 0 0 1 0,${r - 3} Z`} fill={col2} opacity={0.4 + 0.3 * lvl} /></g>
          : <circle r={r - 3} fill={col} opacity={0.25 + (0.6 * lvl) / ml} filter="url(#vxw-glow)" />
      )}
      {n.kind === 'niche' && <ElementMark el={n.el} size={15} lit={st === 'niche'} />}
      {n.kind === 'shed' && <CoilBadge tier={n.tier!} col={ELEM_COLOR[n.el]} lit={lvl >= 3} />}
      {n.kind === 'feed' && !lit && <circle r={2.6} fill={col} opacity={0.55} />}
      {n.kind === 'perk' && !lit && <circle r={4} fill="none" stroke={col} strokeWidth={1.2} opacity={0.55} />}
      {n.kind === 'coil' && <path d="M-5,4 C-5,-4 5,4 5,-4" fill="none" stroke={lit ? '#fff1d8' : col} strokeWidth={1.6} opacity={lit ? 1 : 0.6} strokeLinecap="round" />}
      {n.kind === 'junction' && !lit && <><circle cx={-3} r={2.4} fill={col} opacity={0.6} /><circle cx={3} r={2.4} fill={col2} opacity={0.6} /></>}
      {/* levels: pips under the cup */}
      {n.kind !== 'niche' && st !== 'locked' && Array.from({ length: ml }, (_, i) => (
        <rect key={i} x={(i - (ml - 1) / 2) * 6 - 2} y={r + 3} width={4} height={4} transform={`rotate(45 ${(i - (ml - 1) / 2) * 6} ${r + 5})`}
          fill={i < lvl ? AMBER : 'none'} stroke={AMBER} strokeWidth={0.8} opacity={i < lvl ? 1 : 0.5} />
      ))}
      {/* the next level's price */}
      {cost !== null && st !== 'far' && (
        <text x={cx - p.x} y={cy - p.y + 3} textAnchor="middle" fontSize={10} fontFamily="ui-monospace,monospace"
          fill={st === 'open' || (st === 'owned' && quote(w, n.id).ok) ? '#fff1d8' : '#9a7650'}>{cost}</text>
      )}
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
  const legacyNo = selNode && q && !q.ok ? legacyRefused(w, selNode, q.why) : false
  const selCost = selNode ? nextCost(w, selNode) : null
  const whyText = !selNode || !q || q.ok ? '' : legacyNo ? WHEEL_UI.legacyShed
    : q.why === 'seeds' && selNode.pair ? `${WHEEL_UI.why.seeds} (${w.ateSeeds[otherOf(selNode.pair, w.niche)]} / ${JUNCTION_SEEDS})` : WHEEL_UI.why[q.why!]

  const onWheel = (e: React.WheelEvent) => {
    const z = Math.max(0.8, Math.min(2.6, view.z * (e.deltaY < 0 ? 1.12 : 1 / 1.12)))
    setView((v) => ({ ...v, z }))
  }
  const toSvg = (dx: number) => { const s = svgRef.current; return s ? (dx * 760) / s.getBoundingClientRect().width : dx }

  // a portal: the cabinet chrome is transformed, which would pin a fixed overlay inside it
  if (typeof document === 'undefined') return null
  return createPortal(
    <div data-vx-wheel={w.niche} className="fixed inset-0 z-[200] flex flex-wrap items-center justify-center gap-4 overflow-auto p-3"
      style={{ background: 'radial-gradient(ellipse at 50% 58%, #2b1a0b 0%, #170d06 50%, #080403 100%)' }}>
      {/* the portrait column: the serpent over its wheel */}
      <div className="flex flex-col items-center h-full max-h-[880px] min-h-[560px]" style={{ aspectRatio: '0.78' }}>
        <div className="flex flex-col items-center pt-2 pb-1">
          <div className="text-[9px] tracking-[0.45em] uppercase font-serif text-[#c48a4a]/60">Voranyx Caverns</div>
          <div className="flex items-center gap-3 mt-1">
            <svg width={30} height={30} viewBox="-15 -15 30 30"><ElementMark el={w.niche} size={12} /></svg>
            <div data-vx-wheel-name className="font-serif text-[30px] tracking-[0.18em] text-[#ffd9a0]" style={{ textShadow: `0 0 14px ${EMBER}` }}>{name}</div>
            <svg width={30} height={30} viewBox="-15 -15 30 30"><CoilBadge tier={Math.max(1, sheds)} col={niCol} lit={sheds > 0} size={11} /></svg>
          </div>
          <div className="font-serif text-[12px] tracking-[0.2em] text-[#e0a868]">
            {w.niche}{stage ? <> · <span data-vx-wheel-stage>{line(stage as LineKey)}</span></> : null}
          </div>
          <div data-vx-wheel-sheds={sheds} className="flex gap-1.5 mt-1">{Array.from({ length: SHEDS }, (_, i) => (
            <span key={i} className="inline-block w-2.5 h-2.5 rotate-45 border" style={{ borderColor: AMBER, background: i < sheds ? AMBER : 'transparent', boxShadow: i < sheds ? `0 0 6px ${EMBER}` : 'none' }} />
          ))}</div>
          <div title={line('voranyx.help.sheds')} className="mt-0.5 font-mono text-[10px] text-[#c49a6a]/70">{shedsLine(sheds)}</div>
        </div>
        <div className="relative flex-1 w-full min-h-0">
          <svg ref={svgRef} data-vx-wheel-cut viewBox="-380 -380 760 760" overflow="visible" className="absolute inset-0 w-full h-full select-none touch-none"
            onWheel={onWheel}
            onPointerDown={(e) => { drag.current = { x: e.clientX, y: e.clientY, vx: view.x, vy: view.y } }}
            onPointerMove={(e) => { const d = drag.current; if (d && e.buttons) setView((v) => ({ ...v, x: d.vx + toSvg(e.clientX - d.x), y: d.vy + toSvg(e.clientY - d.y) })) }}
            onPointerUp={() => { drag.current = null }} onPointerLeave={() => { drag.current = null }}
            onClick={() => setSel(null)}>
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
              <circle r={R_RIM} fill="none" stroke="#050201" strokeWidth={10} />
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
              {[...NODES.values()].map((n) => <Node key={n.id} n={n} p={L.get(n.id)!} w={w} st={nodeState(w, n.id)} sel={sel === n.id} onPick={setSel} />)}
            </g>
          </svg>
        </div>
      </div>

      {/* the side panel: points, the picked node, buy, back */}
      <div className="relative z-10 w-[250px] flex flex-col gap-3 font-mono text-[11px] text-[#e0b888]">
        <div className="flex flex-col gap-1 rounded-sm border border-[#ffa94a]/25 bg-[#120a05]/90 px-3 py-2">
          <div data-vx-wheel-points={w.points} title={line('voranyx.help.points')} className="flex items-center gap-2 cursor-help">
            <span className="inline-block w-2.5 h-2.5 rotate-45" style={{ background: AMBER, boxShadow: `0 0 8px ${AMBER}` }} />
            <span className="text-[16px] text-[#fff1d8]">{w.points}</span> {line('voranyx.ui.points')}
          </div>
          <div data-vx-wheel-legacy={w.legacy} title={line('voranyx.help.legacy')} className="flex items-center gap-2 cursor-help text-[#c49a6a]">
            <span className="inline-block w-2.5 h-2.5 rotate-45 border" style={{ borderColor: AMBER }} />
            <span className="text-[14px] text-[#ffe0b8]">{w.legacy}</span> {line('voranyx.legacy.label')}
          </div>
        </div>
        <div data-vx-wheel-sel={sel ?? ''} className="min-h-[150px] flex flex-col gap-1.5 rounded-sm border border-[#ffa94a]/25 bg-[#120a05]/90 px-3 py-2">
          {selNode ? (
            <>
              <div className="flex items-center gap-2">
                <span className="inline-block w-2.5 h-2.5 rounded-full" style={{ background: ELEM_COLOR[selNode.el], boxShadow: `0 0 6px ${ELEM_COLOR[selNode.el]}` }} />
                <span className="text-[14px] text-[#fff1d8]">{nodeName(selNode)}</span>
              </div>
              {selNode.pair && <div className="text-[10px] text-[#c49a6a]">{line(PAIR_KEY[selNode.pair] as LineKey)}</div>}
              {selNode.kind !== 'niche' && (
                <div className="flex items-center gap-1">
                  {Array.from({ length: maxLevel(selNode) }, (_, i) => (
                    <span key={i} className="inline-block w-2 h-2 rotate-45 border" style={{ borderColor: AMBER, background: i < levelOf(w, selNode.id) ? AMBER : 'transparent' }} />
                  ))}
                  {selCost !== null && <span className="ml-2 text-[#fff1d8]">{selCost} <span className="text-[#c49a6a]">{line('voranyx.ui.points')}</span></span>}
                </div>
              )}
              {selNode.kind !== 'niche' && (selCost === null && !(q && !q.ok && q.why === 'locked')
                ? <div className="text-[#c49a6a]">{WHEEL_UI.full}</div>
                : <>
                    <button data-vx-buy={selNode.id} data-why={q && !q.ok ? (legacyNo ? 'legacy' : q.why) : ''} disabled={!q?.ok}
                      onClick={() => q?.ok && onBuy(selNode.id)}
                      className={`mt-1 gx-label !normal-case text-[12px] px-4 py-1.5 rounded-[2px] ${q?.ok ? 'text-[#1a0d04] bg-[#ffa94a] hover:bg-[#ffc27a]' : 'text-[#ffa94a]/35 border border-[#ffa94a]/20 cursor-not-allowed'}`}
                      style={q?.ok ? { boxShadow: `0 0 14px ${EMBER}90` } : undefined}>{WHEEL_UI.buy}</button>
                    {whyText && <div data-vx-why className="text-[10px] text-[#e8a070]">{whyText}</div>}
                    {q?.ok && q.fromLegacy > 0 && <div className="text-[10px] text-[#c49a6a]">{line('voranyx.legacy.label')} {q.fromLegacy}</div>}
                  </>)}
            </>
          ) : (
            <div className="text-[10px] text-[#c49a6a]/70 leading-snug">{line('voranyx.help.sheds')}<br />{line('voranyx.help.legacy')}</div>
          )}
        </div>
        <button data-vx-wheel-back onClick={onBack} className="self-start gx-label !normal-case text-[12px] text-[#ffa94a]/80 border border-[#ffa94a]/40 hover:text-[#ffc27a] hover:border-[#ffc27a] px-5 py-1.5 rounded-[2px]">{line('voranyx.ui.back')}</button>
      </div>
    </div>,
    document.body,
  )
}
