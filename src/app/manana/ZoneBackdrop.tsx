'use client'

// M416 s6: one painted-soft backdrop per garden zone behind the board. Code-built (static SVG, no raster art),
// dark and LOW contrast so orbs and specials still read; the board keeps its own panel on top. Motifs from
// canon (CANON/game/shimmer-geography.md): Moonwell = cool silver + the well's pool, Mycelial Path = a misty
// corridor of glowing threads, Mana Springs = mineral terraces + rising mana over water, Spirit Meadows = open
// rolling ground under open sky, Gloview = a lived-in village's lit windows, The Outfields = the frayed, greying
// edge, Voranyx Caverns = dark violet rock + the sealed door, Ather Winds = pale wind streaks at the sealed gate.
// Each scene runs at most ONE transform/opacity animation; prefers-reduced-motion holds it still and skips the
// crossfade. A zone change crossfades (~600 ms): the new scene fades in over the old, then the old is dropped.

import { useEffect, useRef, useState, type ReactNode } from 'react'
import { ZONES } from './lib/zones'

const FADE_MS = 600

// a soft radial glow
const glow = (id: string, c: string, a: number) => (
  <radialGradient id={id} cx="50%" cy="50%" r="50%">
    <stop offset="0%" stopColor={c} stopOpacity={a} />
    <stop offset="100%" stopColor={c} stopOpacity={0} />
  </radialGradient>
)
const sky = (id: string, top: string, bot: string) => (
  <linearGradient id={id} x1="0" y1="0" x2="0" y2="1">
    <stop offset="0%" stopColor={top} />
    <stop offset="100%" stopColor={bot} />
  </linearGradient>
)

// deterministic point scatter (SSR + client agree)
const dots = (seed: number, n: number) => {
  let s = seed >>> 0
  const r = () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296 }
  return Array.from({ length: n }, () => ({ x: r() * 1600, y: r() * 1000, k: r() }))
}

const SCENES: Record<string, () => ReactNode> = {
  moonwell: () => (
    <>
      <defs>{sky('mw-s', '#141a36', '#0b0c1c')}{glow('mw-m', '#cfdcff', 0.32)}{glow('mw-p', '#a9c4ff', 0.36)}</defs>
      <rect width="1600" height="1000" fill="url(#mw-s)" />
      <circle cx="1240" cy="170" r="300" fill="url(#mw-m)" />
      <circle cx="1240" cy="170" r="46" fill="#dfe7ff" opacity="0.18" />
      {dots(11, 40).map((d, i) => <circle key={i} cx={d.x} cy={d.y * 0.6} r={1 + d.k * 1.6} fill="#dfe7ff" opacity={0.12 + d.k * 0.22} />)}
      <path d="M0 760 Q400 700 800 740 T1600 720 V1000 H0Z" fill="#0d1328" />
      <ellipse cx="800" cy="860" rx="420" ry="70" fill="#1a2650" opacity="0.7" />
      <g className="mz-anim" style={{ animation: 'mz-breathe 7s ease-in-out infinite alternate' }}>
        <ellipse cx="800" cy="860" rx="380" ry="56" fill="url(#mw-p)" />
      </g>
      <path d="M0 1000 V900 Q160 860 300 900 T600 930 V1000Z M1000 1000 V930 Q1200 870 1400 900 T1600 880 V1000Z" fill="#080a18" />
    </>
  ),
  mycelial: () => (
    <>
      <defs>{sky('my-s', '#0f1d1a', '#08100e')}{glow('my-g', '#7fd6a0', 0.3)}</defs>
      <rect width="1600" height="1000" fill="url(#my-s)" />
      <circle cx="800" cy="420" r="380" fill="url(#my-g)" opacity="0.35" />
      {[60, 220, 1340, 1500].map((x, i) => <rect key={i} x={x} y="0" width={70 + (i % 2) * 40} height="1000" rx="30" fill="#07110e" opacity="0.9" />)}
      <g fill="none" stroke="#7fd6a0" strokeWidth="2" opacity="0.22">
        <path d="M0 880 C200 820 360 940 560 870 S920 820 1100 900 S1400 860 1600 890" />
        <path d="M120 1000 C200 920 320 950 420 880 M900 1000 C960 930 1080 940 1160 870 M1420 1000 C1440 940 1500 930 1560 900" />
        <path d="M0 950 C300 910 500 990 800 940 S1300 930 1600 960" opacity="0.6" />
      </g>
      {[[330, 860, 34], [470, 890, 22], [1180, 875, 30], [1290, 900, 20], [760, 930, 18]].map(([x, y, r], i) => (
        <g key={i} opacity="0.5"><rect x={x - 4} y={y} width="8" height={r} fill="#2c4a3c" /><ellipse cx={x} cy={y} rx={r} ry={r * 0.45} fill="#5fbf8a" opacity="0.55" /></g>
      ))}
      <g className="mz-anim" style={{ animation: 'mz-drift 18s ease-in-out infinite alternate' }}>
        <rect x="-200" y="600" width="2000" height="180" rx="90" fill="#9fe3c0" opacity="0.06" />
        <rect x="-100" y="720" width="1800" height="120" rx="60" fill="#9fe3c0" opacity="0.05" />
      </g>
    </>
  ),
  springs: () => (
    <>
      <defs>{sky('sp-s', '#0c2026', '#071216')}{glow('sp-g', '#5fe0d0', 0.14)}</defs>
      <rect width="1600" height="1000" fill="url(#sp-s)" />
      <circle cx="800" cy="300" r="460" fill="url(#sp-g)" />
      {[0, 1, 2, 3].map(i => (
        <g key={i}>
          <rect x={-60 + i * 50} y={600 + i * 100} width={1720 - i * 100} height="120" rx="50" fill={['#10303a', '#0e2a33', '#0c242c', '#0a1e25'][i]} />
          <rect x={40 + i * 80} y={606 + i * 100} width={1520 - i * 160} height="14" rx="7" fill="#5fe0d0" opacity={0.13 - i * 0.02} />
        </g>
      ))}
      {dots(23, 26).map((d, i) => <rect key={i} x={d.x} y={612 + Math.floor(d.k * 4) * 100} width={10 + d.k * 18} height="2" rx="1" fill="#c9fff6" opacity={0.18 + d.k * 0.2} />)}
      <g className="mz-anim" style={{ animation: 'mz-rise 9s ease-in-out infinite alternate' }}>
        {[260, 560, 1050, 1340].map((x, i) => <path key={i} d={`M${x} 620 c-30 -60 30 -110 0 -170 s30 -110 0 -170`} fill="none" stroke="#bff5ec" strokeWidth="18" strokeLinecap="round" opacity="0.05" />)}
      </g>
    </>
  ),
  meadows: () => (
    <>
      <defs>{sky('me-s', '#221a3c', '#16122a')}{glow('me-g', '#ffd9a0', 0.15)}</defs>
      <rect width="1600" height="1000" fill="url(#me-s)" />
      <circle cx="420" cy="560" r="420" fill="url(#me-g)" />
      <g className="mz-anim" style={{ animation: 'mz-drift 24s ease-in-out infinite alternate' }}>
        <ellipse cx="400" cy="200" rx="260" ry="34" fill="#e9dcff" opacity="0.07" />
        <ellipse cx="1150" cy="140" rx="320" ry="40" fill="#e9dcff" opacity="0.06" />
        <ellipse cx="900" cy="300" rx="200" ry="26" fill="#e9dcff" opacity="0.05" />
      </g>
      <path d="M0 640 Q300 560 640 620 T1300 590 T1600 610 V1000 H0Z" fill="#2a2148" />
      <path d="M0 740 Q400 660 820 730 T1600 700 V1000 H0Z" fill="#221b3b" />
      <path d="M0 860 Q500 790 1000 850 T1600 830 V1000 H0Z" fill="#1a1530" />
      <g stroke="#c79bff" strokeWidth="2" opacity="0.18">
        {dots(41, 40).map((d, i) => <path key={i} d={`M${d.x} ${880 + d.k * 100} l${-4 + d.k * 8} -${10 + d.k * 12}`} />)}
      </g>
    </>
  ),
  gloview: () => (
    <>
      <defs>{sky('gv-s', '#2a1a22', '#140d14')}{glow('gv-g', '#ffcf7a', 0.16)}</defs>
      <rect width="1600" height="1000" fill="url(#gv-s)" />
      <circle cx="800" cy="760" r="560" fill="url(#gv-g)" />
      <path d="M0 760 L80 700 L160 760 L200 690 L260 650 L320 690 L360 740 L460 670 L560 740 L620 700 L700 760 L900 760 L960 700 L1040 650 L1120 700 L1180 740 L1260 680 L1340 720 L1400 660 L1480 720 L1600 690 V1000 H0Z" fill="#120b12" />
      <rect x="0" y="880" width="1600" height="120" fill="#0d080d" />
      <g className="mz-anim" style={{ animation: 'mz-breathe 5s ease-in-out infinite alternate' }}>
        {[[110, 730], [240, 700], [300, 712], [470, 715], [600, 735], [990, 712], [1060, 690], [1150, 722], [1290, 712], [1420, 700], [1520, 730]].map(([x, y], i) => (
          <rect key={i} x={x} y={y} width="14" height="16" rx="2" fill="#ffcf7a" opacity="0.35" />
        ))}
      </g>
      {dots(57, 18).map((d, i) => <circle key={i} cx={d.x} cy={d.y * 0.55} r={1 + d.k} fill="#ffe6b8" opacity={0.1 + d.k * 0.15} />)}
    </>
  ),
  outfields: () => (
    <>
      <defs>{sky('of-s', '#221c1c', '#121010')}{glow('of-g', '#ff9f6a', 0.16)}</defs>
      <rect width="1600" height="1000" fill="url(#of-s)" />
      <circle cx="1200" cy="620" r="460" fill="url(#of-g)" />
      <path d="M0 700 Q500 660 900 700 T1600 680 V1000 H0Z" fill="#1d1918" />
      <path d="M0 820 Q600 780 1100 820 T1600 810 V1000 H0Z" fill="#161312" />
      <g stroke="#6e625c" strokeWidth="6" opacity="0.45">
        {[140, 300, 470, 650, 1010, 1190, 1360, 1520].map((x, i) => <path key={i} d={`M${x} ${760 + (i % 3) * 8} v-${60 - (i % 2) * 18}`} />)}
        <path d="M140 722 L300 730 L470 726 M1010 728 L1190 720 L1360 734" strokeWidth="2" />
      </g>
      {dots(71, 14).map((d, i) => <circle key={i} cx={d.x} cy={d.y * 0.6} r={1 + d.k} fill="#d8c6b8" opacity={0.06 + d.k * 0.08} />)}
      <g className="mz-anim" style={{ animation: 'mz-drift 20s ease-in-out infinite alternate' }}>
        <rect x="-200" y="640" width="2000" height="140" rx="70" fill="#a8a09a" opacity="0.06" />
      </g>
    </>
  ),
  caverns: () => (
    <>
      <defs>{sky('cv-s', '#140f26', '#0a0814')}{glow('cv-d', '#9a8cff', 0.3)}</defs>
      <rect width="1600" height="1000" fill="url(#cv-s)" />
      <g className="mz-anim" style={{ animation: 'mz-breathe 6s ease-in-out infinite alternate' }}>
        <ellipse cx="800" cy="640" rx="300" ry="340" fill="url(#cv-d)" />
      </g>
      <path d="M680 940 V600 Q800 470 920 600 V940Z" fill="#0c0918" stroke="#9a8cff" strokeWidth="3" strokeOpacity="0.22" />
      <path d="M0 0 H1600 V120 L1540 220 L1490 130 L1430 260 L1360 140 L1300 200 L1220 120 L1150 300 L1080 130 L1000 190 L940 110 L860 160 L780 100 L700 210 L620 120 L540 280 L470 130 L400 190 L320 120 L250 300 L180 140 L100 230 L40 130 L0 180Z" fill="#0d0a1a" />
      <path d="M0 1000 V860 L60 800 L120 870 L200 760 L280 880 L360 820 L440 900 L560 940 H1040 L1160 900 L1240 820 L1320 880 L1400 770 L1480 860 L1540 800 L1600 850 V1000Z" fill="#0b0816" />
      {dots(83, 22).map((d, i) => <circle key={i} cx={d.x} cy={300 + d.y * 0.5} r={1 + d.k * 1.4} fill="#b8adff" opacity={0.08 + d.k * 0.16} />)}
    </>
  ),
  winds: () => (
    <>
      <defs>{sky('wd-s', '#2e2a42', '#17151f')}{glow('wd-g', '#ffe9a8', 0.13)}</defs>
      <rect width="1600" height="1000" fill="url(#wd-s)" />
      <circle cx="800" cy="520" r="520" fill="url(#wd-g)" />
      <g className="mz-anim" style={{ animation: 'mz-drift 12s ease-in-out infinite alternate' }}>
        {dots(97, 16).map((d, i) => <rect key={i} x={d.x - 300} y={80 + d.y * 0.62} width={180 + d.k * 380} height={2 + d.k * 3} rx="2" fill="#f3eedc" opacity={0.06 + d.k * 0.1} />)}
      </g>
      <path d="M560 1000 V560 Q800 330 1040 560 V1000 H980 V590 Q800 420 620 590 V1000Z" fill="#191626" opacity="0.9" />
      <path d="M0 880 Q400 840 800 870 T1600 860 V1000 H0Z" fill="#15131f" />
    </>
  ),
}

function Scene({ zone, fadeIn }: { zone: number; fadeIn: boolean }) {
  const z = ZONES[zone]
  return (
    <div className={`absolute inset-0${fadeIn ? ' mz-in' : ''}`} data-scene={z.id}>
      <svg className="absolute inset-0 w-full h-full" viewBox="0 0 1600 1000" preserveAspectRatio="xMidYMid slice" aria-hidden>
        {SCENES[z.id]()}
      </svg>
    </div>
  )
}

export default function ZoneBackdrop({ zone }: { zone: number }) {
  // the stack of scenes: the newest on top; older ones are dropped once the fade is done
  const [layers, setLayers] = useState<{ zone: number; key: number; fadeIn: boolean }[]>([{ zone, key: 0, fadeIn: false }])
  const keyRef = useRef(0)
  useEffect(() => {
    setLayers((ls) => (ls[ls.length - 1].zone === zone ? ls : [...ls, { zone, key: ++keyRef.current, fadeIn: true }]))
    const t = window.setTimeout(() => setLayers((ls) => (ls.length > 1 ? [ls[ls.length - 1]] : ls)), FADE_MS + 80)
    return () => window.clearTimeout(t)
  }, [zone])

  return (
    <div className="absolute inset-0 z-0 overflow-hidden pointer-events-none" aria-hidden data-zone={ZONES[zone].id} data-zone-layers={layers.length}>
      <style>{`
        @keyframes mz-in { from{opacity:0} to{opacity:1} }
        @keyframes mz-breathe { from{opacity:.55} to{opacity:1} }
        @keyframes mz-drift { from{transform:translateX(-60px)} to{transform:translateX(60px)} }
        @keyframes mz-rise { from{transform:translateY(20px);opacity:.5} to{transform:translateY(-40px);opacity:1} }
        .mz-in{ animation: mz-in ${FADE_MS}ms ease-out both }
        @media (prefers-reduced-motion: reduce){ .mz-in,.mz-anim{ animation:none !important } }
      `}</style>
      {layers.map((l) => <Scene key={l.key} zone={l.zone} fadeIn={l.fadeIn} />)}
      {/* a soft calm over the centre column, so the board area stays quiet whatever the scene */}
      <div className="absolute inset-0" style={{ background: 'radial-gradient(60% 70% at 50% 52%, rgba(6,5,14,.42), rgba(6,5,14,.12) 70%, rgba(6,5,14,.25))' }} />
    </div>
  )
}
