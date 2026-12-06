// M472 (arcade lineup look #8): the title screen's empty upper third gets a sky.
// Code-built, abstract and elemental: the four element colours as a star field and
// faint arcs over the vanishing point, the cabinet accent (#ff5d6c) as a low aurora.
// No landmarks, no lore. ONE animation (the aurora breathes); reduced motion = still.
// Ready screen only: the play field's sky stays black so gates and doors keep their read.

import { ELEMENTS } from './lib/atherdash'

const ACCENT = '#ff5d6c'
const ATHER = '#37e6ff'

// deterministic star field (same sky every load; no hydration mismatch)
const STARS = (() => {
  let s = 0x5eed
  const rnd = () => ((s = (s * 1103515245 + 12345) & 0x7fffffff) / 0x7fffffff)
  return Array.from({ length: 46 }, (_, i) => ({
    x: rnd() * 400,
    y: 6 + rnd() * 150,
    r: 0.5 + rnd() * 1.1,
    o: 0.35 + rnd() * 0.5,
    c: i % 3 === 0 ? '#e8feff' : ELEMENTS[i % ELEMENTS.length].light,
  }))
})()

export default function AttractSky() {
  return (
    <svg
      data-ad-sky
      aria-hidden="true"
      viewBox="0 0 400 200"
      preserveAspectRatio="xMidYMax slice"
      className="absolute inset-x-0 top-0 -z-10 h-[34%] w-full"
      style={{
        WebkitMaskImage: 'linear-gradient(to bottom, #000 0%, #000 62%, transparent 100%)',
        maskImage: 'linear-gradient(to bottom, #000 0%, #000 62%, transparent 100%)',
      }}
    >
      <defs>
        <linearGradient id="ad-sky-base" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#0b0620" />
          <stop offset="0.7" stopColor="#1a0a26" />
          <stop offset="1" stopColor="#2a0e22" />
        </linearGradient>
        <radialGradient id="ad-sky-dawn" cx="0.5" cy="1" r="0.62">
          <stop offset="0" stopColor={ACCENT} stopOpacity="0.5" />
          <stop offset="0.45" stopColor={ELEMENTS[3].base} stopOpacity="0.2" />
          <stop offset="1" stopColor="#000" stopOpacity="0" />
        </radialGradient>
        <linearGradient id="ad-aurora" x1="0" y1="0" x2="1" y2="0">
          <stop offset="0" stopColor={ELEMENTS[0].base} stopOpacity="0" />
          <stop offset="0.3" stopColor={ACCENT} stopOpacity="0.55" />
          <stop offset="0.6" stopColor={ELEMENTS[3].base} stopOpacity="0.45" />
          <stop offset="1" stopColor={ELEMENTS[2].base} stopOpacity="0" />
        </linearGradient>
      </defs>
      <rect width="400" height="200" fill="url(#ad-sky-base)" />
      <rect width="400" height="200" fill="url(#ad-sky-dawn)" />
      {/* four element arcs over the vanishing point (water outermost, mana innermost) */}
      {ELEMENTS.map((el, i) => (
        <path
          key={el.id}
          d={`M ${200 - (150 - i * 26)} 200 A ${150 - i * 26} ${120 - i * 22} 0 0 1 ${200 + (150 - i * 26)} 200`}
          fill="none"
          stroke={el.base}
          strokeOpacity={0.28}
          strokeWidth={1.4}
        />
      ))}
      <g className="ad-aurora">
        <path d="M -20 70 C 60 30, 140 96, 220 58 S 360 34, 420 64 L 420 92 C 340 70, 260 104, 200 92 S 60 70, -20 104 Z" fill="url(#ad-aurora)" />
        <path d="M -20 118 C 80 96, 170 140, 260 112 S 380 104, 420 118 L 420 130 C 330 122, 250 150, 170 134 S 40 120, -20 138 Z" fill="url(#ad-aurora)" opacity="0.6" />
      </g>
      {STARS.map((st, i) => (
        <circle key={i} cx={st.x} cy={st.y} r={st.r} fill={st.c} opacity={st.o} />
      ))}
      {/* the horizon the lanes run toward */}
      <line x1="0" y1="199" x2="400" y2="199" stroke={ATHER} strokeOpacity="0.35" strokeWidth="1.2" />
      <style>{`
        .ad-aurora { animation: ad-aurora-breathe 9s ease-in-out infinite; transform-origin: 50% 50%; }
        @keyframes ad-aurora-breathe {
          0%, 100% { opacity: 0.75; transform: translateX(0); }
          50% { opacity: 1; transform: translateX(-10px); }
        }
        @media (prefers-reduced-motion: reduce) { .ad-aurora { animation: none; } }
      `}</style>
    </svg>
  )
}
