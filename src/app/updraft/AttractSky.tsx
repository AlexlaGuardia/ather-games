// M475 (arcade lineup look #8): Updraft's title screen gets a scene instead of a near-black field.
// Code-built and abstract: a spark of Ather riding a column of rising light, the four airs' colours as
// faint light columns, motes drifting up through them, the cabinet accent (#ff5d9e) as the warm source
// glow at the floor. No landmarks, no lore. ONE animation (the columns breathe); reduced motion = still.
// A soft dark well sits behind the title + tagline so their contrast holds.
// Ready screen only: the play field (canvas) is never drawn over once a run starts.

import { VW, VH, GROUND_Y } from './lib/updraft'

const ACCENT = '#ff5d9e' // the cabinet accent (games.ts)
const ATHER = '#37e6ff'
const HOT = '#e8feff'
// the four airs' accent colours (page.tsx AIR_GATE): open, gates, thermal, churn
const AIRS = ['#7fb8ff', '#c86bff', '#ffb066', '#4ce0c8']

// deterministic columns + motes (same scene every load; no hydration mismatch)
const rng = (seed: number) => {
  let s = seed
  return () => ((s = (s * 1103515245 + 12345) & 0x7fffffff) / 0x7fffffff)
}
const COLUMNS = (() => {
  const r = rng(0x0d1f7)
  const xs = [34, 88, 142, 258, 312, 366]
  return xs.map((x, i) => ({ x: x + (r() - 0.5) * 14, w: 26 + r() * 30, o: 0.3 + r() * 0.2, a: i % AIRS.length }))
})()
const MOTES = (() => {
  const r = rng(0x5eed7)
  return Array.from({ length: 54 }, (_, i) => ({
    x: r() * VW,
    y: 10 + r() * (GROUND_Y - 20),
    r: 0.6 + r() * 1.3,
    o: 0.3 + r() * 0.5,
    c: i % 3 === 0 ? HOT : i % 3 === 1 ? ATHER : AIRS[i % AIRS.length],
  }))
})()
const CX = VW / 2
const SPARK_Y = GROUND_Y - 70

export default function AttractSky() {
  return (
    <svg
      data-ud-sky
      aria-hidden="true"
      viewBox={`0 0 ${VW} ${VH}`}
      preserveAspectRatio="xMidYMid slice"
      className="absolute inset-0 -z-10 h-full w-full"
    >
      <defs>
        <linearGradient id="ud-sky-base" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#0c1236" />
          <stop offset="0.5" stopColor="#0a0a22" />
          <stop offset="0.85" stopColor="#1a0a24" />
          <stop offset="1" stopColor="#2c0c26" />
        </linearGradient>
        <radialGradient id="ud-floor-glow" cx="0.5" cy="1" r="0.7">
          <stop offset="0" stopColor={ACCENT} stopOpacity="0.55" />
          <stop offset="0.35" stopColor={AIRS[2]} stopOpacity="0.16" />
          <stop offset="1" stopColor="#000" stopOpacity="0" />
        </radialGradient>
        <radialGradient id="ud-crown" cx="0.5" cy="0" r="0.6">
          <stop offset="0" stopColor={ATHER} stopOpacity="0.28" />
          <stop offset="1" stopColor={ATHER} stopOpacity="0" />
        </radialGradient>
        {/* a light column: bright at the floor, fading as it rises */}
        <linearGradient id="ud-col" x1="0" y1="1" x2="0" y2="0">
          <stop offset="0" stopColor="#fff" stopOpacity="1" />
          <stop offset="0.6" stopColor="#fff" stopOpacity="0.55" />
          <stop offset="1" stopColor="#fff" stopOpacity="0.2" />
        </linearGradient>
        {AIRS.map((c, i) => (
          <linearGradient key={c} id={`ud-air-${i}`} x1="0" y1="0" x2="1" y2="0">
            <stop offset="0" stopColor={c} stopOpacity="0" />
            <stop offset="0.5" stopColor={c} stopOpacity="1" />
            <stop offset="1" stopColor={c} stopOpacity="0" />
          </linearGradient>
        ))}
        <mask id="ud-col-mask">
          <rect width={VW} height={VH} fill="url(#ud-col)" />
        </mask>
        <linearGradient id="ud-ride" x1="0" y1="1" x2="0" y2="0">
          <stop offset="0" stopColor={ACCENT} stopOpacity="0.7" />
          <stop offset="0.35" stopColor={ATHER} stopOpacity="0.5" />
          <stop offset="1" stopColor={ATHER} stopOpacity="0" />
        </linearGradient>
        <radialGradient id="ud-spark" cx="0.5" cy="0.5" r="0.5">
          <stop offset="0" stopColor={HOT} stopOpacity="1" />
          <stop offset="0.25" stopColor={ATHER} stopOpacity="0.9" />
          <stop offset="1" stopColor={ATHER} stopOpacity="0" />
        </radialGradient>
        {/* the dark well behind the title + tagline (keeps their contrast) */}
        <radialGradient id="ud-well" cx="0.5" cy="0.5" r="0.5">
          <stop offset="0" stopColor="#04040a" stopOpacity="0.82" />
          <stop offset="0.6" stopColor="#04040a" stopOpacity="0.55" />
          <stop offset="1" stopColor="#04040a" stopOpacity="0" />
        </radialGradient>
      </defs>
      <rect width={VW} height={VH} fill="url(#ud-sky-base)" />
      <rect width={VW} height={VH} fill="url(#ud-crown)" />
      <rect width={VW} height={VH} fill="url(#ud-floor-glow)" />
      {/* the airs as rising light columns */}
      <g className="ud-cols" mask="url(#ud-col-mask)">
        {COLUMNS.map((c, i) => (
          <rect key={i} x={c.x - c.w / 2} y={0} width={c.w} height={GROUND_Y} fill={`url(#ud-air-${c.a})`} opacity={c.o} />
        ))}
      </g>
      {/* the column the spark rides */}
      <rect x={CX - 9} y={0} width={18} height={SPARK_Y} fill="url(#ud-ride)" opacity={0.55} />
      <rect x={CX - 1} y={SPARK_Y - 90} width={2} height={90} fill="url(#ud-ride)" />
      {MOTES.map((m, i) => (
        <circle key={i} cx={m.x} cy={m.y} r={m.r} fill={m.c} opacity={m.o} />
      ))}
      <ellipse cx={CX} cy={VH * 0.47} rx={170} ry={92} fill="url(#ud-well)" />
      {/* the spark of Ather */}
      <circle cx={CX} cy={SPARK_Y} r={26} fill="url(#ud-spark)" />
      <circle cx={CX} cy={SPARK_Y} r={2.6} fill={HOT} />
      {/* the floor the light rises from */}
      <line x1="0" y1={GROUND_Y} x2={VW} y2={GROUND_Y} stroke={ACCENT} strokeOpacity="0.45" strokeWidth="1.4" />
      <style>{`
        .ud-cols { animation: ud-cols-breathe 8s ease-in-out infinite; }
        @keyframes ud-cols-breathe { 0%, 100% { opacity: 0.7; } 50% { opacity: 1; } }
        @media (prefers-reduced-motion: reduce) { .ud-cols { animation: none; } }
      `}</style>
    </svg>
  )
}
