'use client'

// MANA'NANA — home / front door. Three ways in (Story · Endless · Daily) + records.
// The arrival the game was missing; keeps gameplay one tap away, not in-your-face.

import { LABELS } from './lib/feel'
import { PIECES, orbBackground } from './pieces'
import { RuneMark } from './runes'
import { SpecialMark, SPECIAL_CSS, type SpecialIcon } from './specials'
import { fmtScore } from '@/lib/arcade/format'

// M416 s4 #9: an idle orb cluster above the title (the game's own orbs, two of them charged
// specials), each bobbing on its own beat. CSS only; holds still under prefers-reduced-motion.
// [piece index, size px, x offset px, y offset px, bob delay s, special?]
const CLUSTER: [number, number, number, number, number, SpecialIcon | null][] = [
  [2, 46, -112, 22, 0.0, null],
  [0, 58, -60, -6, 0.6, 'surge'],
  [5, 50, 0, 18, 1.3, null],
  [1, 62, 58, -10, 0.3, 'star'],
  [4, 44, 112, 20, 0.9, null],
  [3, 38, -20, -40, 1.7, null],
]
const HOME_CSS = `
@keyframes manana-orb-bob { 0%,100%{ transform:translateY(0) } 50%{ transform:translateY(-7px) } }
.manana-orb-bob{ animation:manana-orb-bob 3.2s ease-in-out infinite }
@media (prefers-reduced-motion: reduce){ .manana-orb-bob{ animation:none } }
${SPECIAL_CSS}`

function OrbCluster() {
  return (
    <div data-home-orbs aria-hidden className="pointer-events-none relative mb-6 h-[96px] w-[300px]">
      {CLUSTER.map(([pi, size, x, y, delay, special], n) => {
        const p = PIECES[pi]
        return (
          <span key={n} className="manana-orb-bob absolute" style={{ left: `calc(50% + ${x - size / 2}px)`, top: 30 + y, width: size, height: size, animationDelay: `${delay}s` }}>
            <span data-orb className="absolute inset-0 flex items-center justify-center rounded-full"
              style={{ background: orbBackground(p), boxShadow: `inset 0 -3px 6px ${p.edge}88, 0 0 ${special ? 14 : 8}px ${p.light}${special ? 'cc' : '55'}, 0 4px 10px rgba(0,0,0,.45)` }}>
              <span className="absolute rounded-full" style={{ top: '14%', left: '20%', width: '32%', height: '24%', background: 'rgba(255,255,255,0.55)', filter: 'blur(2px)' }} />
              {special && <SpecialMark icon={special} light={p.light} ink={p.mark} />}
              <span className="relative flex"><RuneMark rune={p.rune} color={p.mark} size={Math.round(size * 0.42)} /></span>
            </span>
          </span>
        )
      })}
    </div>
  )
}

interface HomeProps {
  best: number
  dailyBest: number
  onStory: () => void
  onEndless: () => void
  onDaily: () => void
}

export default function Home({ best, dailyBest, onStory, onEndless, onDaily }: HomeProps) {
  return (
    <div className="relative flex h-full w-full flex-col items-center justify-center px-6"
      style={{ background: 'radial-gradient(130% 100% at 50% 15%,#33224a 0%,#1c1430 55%,#120c1c 100%)', color: '#f4ecdf' }}>
      {/* no home mute (M416 s4 #9): SiteNav carries sound; the old button sat under its MENU */}
      <style>{HOME_CSS}</style>
      <OrbCluster />

      <div className="mb-1 text-4xl font-black tracking-wide" style={{ textShadow: '0 0 20px rgba(255,176,32,.4)' }}>Mana&apos;nana</div>
      <div className="mb-10 text-xs uppercase tracking-[0.3em] text-amber-200/50">match the ather</div>

      <div className="flex w-full max-w-[300px] flex-col gap-3">
        <button onClick={onStory}
          className="rounded-2xl px-5 py-4 text-left font-bold active:scale-[0.98] transition-transform"
          style={{ background: 'linear-gradient(135deg,#ffd884,#e0a94b)', color: '#4a3110', boxShadow: '0 4px 18px rgba(224,169,75,.35)' }}>
          <div className="text-lg">Story ›</div>
          <div className="text-[11px] font-medium opacity-70">walk the garden, pitstop by pitstop</div>
        </button>
        <button onClick={onEndless}
          className="rounded-2xl border border-white/12 bg-white/6 px-5 py-3.5 text-left font-bold active:scale-[0.98] transition-transform">
          <div className="flex items-center justify-between text-base">Endless <span className="text-xs font-medium text-amber-200/70">best {fmtScore(best)}</span></div>
          <div className="text-[11px] font-medium text-slate-400">{LABELS.homeEndless}</div>
        </button>
        <button onClick={onDaily}
          className="rounded-2xl border border-white/12 bg-white/6 px-5 py-3.5 text-left font-bold active:scale-[0.98] transition-transform">
          <div className="flex items-center justify-between text-base">Daily <span className="text-xs font-medium text-amber-200/70">{dailyBest ? `best ${fmtScore(dailyBest)}` : 'new'}</span></div>
          <div className="text-[11px] font-medium text-slate-400">one board, everyone, today</div>
        </button>
      </div>
    </div>
  )
}
