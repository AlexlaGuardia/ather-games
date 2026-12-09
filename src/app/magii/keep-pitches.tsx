'use client'

// BETA M503 s7: the keep-playing pitches on hub b (?keep=1|2|3), MOCKS for Alex to pick by look. See lib/keep.ts.
// Styled with hub b's CSS kit (mh-panel / mh-bar / mh-out / mh-btn / mh-badge); no new art. Nothing renders without the flag.
import { useEffect, useState } from 'react'
import { KEEP_COPY, parseKeep, mockStreakDay, streakTiles, trackFilled, nextTrackReward, TRACK_STEPS, TRACK_REWARDS, tavernGoals, type KeepPitch, type Reward } from './lib/keep'
import { fill, hms } from './lib/home'
import type { TavernView } from '@/lib/magi-taverns'

/** the flag, read after mount (the server render and the first client render both show nothing: no hydration diff) */
export function useKeepPitch(): KeepPitch | null {
  const [k, setK] = useState<KeepPitch | null>(null)
  useEffect(() => { setK(parseKeep(new URLSearchParams(window.location.search).get('keep'))) }, [])
  return k
}

const CSS = `
.mk-pack{position:relative;display:inline-block;width:18px;height:24px;border:2px solid #1b0f06;border-radius:4px;
  background:linear-gradient(135deg,#c7a2f0,#6c40b2 60%,#55308f);box-shadow:inset 0 2px 0 rgba(255,255,255,.4)}
.mk-pack::after{content:'';position:absolute;left:2px;right:2px;top:5px;height:3px;border-radius:2px;background:rgba(255,224,138,.9)}
.mk-pack--big{width:22px;height:28px;background:linear-gradient(135deg,#ffe08a,#e0a21f 60%,#b87508)}
.mk-pack--big::after{background:#fff}
.mk-glow{animation:mk-pulse 1.6s ease-in-out infinite}
@keyframes mk-pulse{0%,100%{box-shadow:0 0 0 0 rgba(255,224,138,.0),inset 0 2px 0 rgba(255,255,255,.4)}50%{box-shadow:0 0 14px 3px rgba(255,224,138,.75),inset 0 2px 0 rgba(255,255,255,.4)}}
.mk-node{width:22px;height:22px;border:2px solid #1b0f06;border-radius:50%;display:flex;align-items:center;justify-content:center;flex:none}
@media (prefers-reduced-motion:reduce){.mk-glow{animation:none}}
`

function RewardIcon({ r, small }: { r: Reward; small?: boolean }) {
  if (r.kind === 'packet') return <i className={`mk-pack ${r.big ? 'mk-pack--big' : ''}`} style={small ? { transform: 'scale(.8)' } : undefined} aria-hidden />
  return <span className="mh-out text-[#ffe08a] text-[12px] font-black whitespace-nowrap">⬡{r.n}</span>
}

// ── 1 · daily packet + streak ────────────────────────────────────────────────────────────────────────────────────────
function DailyPitch({ games, dayKey, left }: { games: number; dayKey: string | null; left: number | null }) {
  const [claimed, setClaimed] = useState(false)
  const day = mockStreakDay(dayKey ?? '', games)
  const tiles = streakTiles(day, claimed)
  return (
    <div className="mh-panel mt-2 px-2.5 py-2 shrink-0" data-home-keep="1" data-keep-day={day}>
      <div className="flex items-center gap-2.5">
        <button onClick={() => setClaimed(true)} disabled={claimed} data-keep-claim
          className="mh-btn h-[46px] px-3 text-[15px] shrink-0">
          <i className={`mk-pack ${claimed ? '' : 'mk-glow'}`} aria-hidden />
          <span className="mh-out text-white">{claimed ? KEEP_COPY.claimed : KEEP_COPY.claim}</span>
          {!claimed && <span className="mh-badge">1</span>}
        </button>
        <div className="flex-1 min-w-0 text-left">
          <p className="mh-out text-white text-[15px] font-extrabold leading-tight truncate">{KEEP_COPY.dailyTitle}</p>
          <p className="text-[11px] text-white/75 font-bold leading-tight">
            {fill(KEEP_COPY.streak, { n: day })} · {left === null ? '…' : fill(KEEP_COPY.nextIn, { t: hms(left) })}
          </p>
        </div>
      </div>
      <div className="grid grid-cols-7 gap-1 mt-2" data-keep-streak>
        {tiles.map(t => (
          <div key={t.n} data-keep-tile={t.state}
            className="relative h-[34px] rounded-md border-2 border-[#1b0f06] flex items-center justify-center"
            style={{ background: t.state === 'done' ? 'linear-gradient(#2fb3a2,#136f63)' : t.state === 'today' ? 'linear-gradient(#ffe08a,#d88f14)' : 'linear-gradient(#3b2a4f,#24183a)',
              opacity: t.state === 'later' ? 0.8 : 1 }}>
            <RewardIcon r={t.reward} small />
            <span className="absolute -top-[7px] left-1/2 -translate-x-1/2 mh-out text-white text-[9px] font-black leading-none">{t.n}</span>
            {t.state === 'done' && <span className="absolute -bottom-[3px] right-[1px] text-[11px] font-black text-white mh-out leading-none">✓</span>}
          </div>
        ))}
      </div>
    </div>
  )
}

// ── 2 · match track ─────────────────────────────────────────────────────────────────────────────────────────────────
function TrackPitch({ games }: { games: number }) {
  const filled = trackFilled(games)
  const nextR = nextTrackReward(filled)
  return (
    <div className="mh-panel mt-2 px-3 pt-1.5 pb-2 shrink-0" data-home-keep="2" data-keep-filled={filled}>
      <div className="flex items-baseline justify-between">
        <p className="mh-out text-white text-[14px] font-extrabold">{KEEP_COPY.trackTitle}</p>
        <p className="mh-out text-[#ffe08a] text-[12px] font-extrabold">{fill(KEEP_COPY.trackOf, { n: filled, t: TRACK_STEPS })}</p>
      </div>
      <div className="relative mt-1.5 h-[30px]" data-keep-track>
        <div className="mh-bar absolute left-[11px] right-[11px] top-[8px]"><i style={{ width: `${Math.round((filled / TRACK_STEPS) * 100)}%` }} /></div>
        {Array.from({ length: TRACK_STEPS }, (_, i) => i + 1).map(s => {
          const r = TRACK_REWARDS[s], done = s <= filled
          const left = `calc(11px + (100% - 22px) * ${s / TRACK_STEPS})`
          return r ? (
            <div key={s} className="absolute top-[-2px] -translate-x-1/2 flex flex-col items-center" style={{ left }} data-keep-reward={s}>
              <div className="mk-node" style={{ width: 30, height: 30, background: done ? 'linear-gradient(#2fb3a2,#136f63)' : s === nextR ? 'linear-gradient(#ffe08a,#d88f14)' : 'linear-gradient(#6c5a86,#3b2a4f)' }}>
                <RewardIcon r={r} small />
              </div>
            </div>
          ) : (
            <i key={s} className="absolute top-[11px] -translate-x-1/2 w-[6px] h-[6px] rounded-full border border-[#1b0f06]"
              style={{ left, background: done ? '#ffe08a' : '#6c5a86' }} aria-hidden />
          )
        })}
      </div>
      <p className="text-[10px] text-white/70 font-bold text-center leading-tight">{KEEP_COPY.trackHint}</p>
    </div>
  )
}

// ── 3 · tavern goals ────────────────────────────────────────────────────────────────────────────────────────────────
function GoalsPitch({ tavern, games, wins }: { tavern: TavernView; games: number; wins: number }) {
  const goals = tavernGoals(tavern, games, wins)
  const [got, setGot] = useState<string[]>([])
  const done = goals.filter(g => g.have >= g.need).length
  return (
    <div className="mh-panel mt-2 px-3 py-1.5 shrink-0" data-home-keep="3" data-keep-tavern={tavern.id}>
      <div className="flex items-baseline justify-between gap-2">
        <p className="mh-out text-white text-[14px] font-extrabold truncate">{fill(KEEP_COPY.goalsTitle, { tavern: tavern.label })}</p>
        <p className="mh-out text-[#ffe08a] text-[12px] font-extrabold shrink-0">{fill(KEEP_COPY.goalsOf, { n: done, t: goals.length })}</p>
      </div>
      <div className="flex flex-col gap-1 mt-1" data-keep-goals>
        {goals.map(g => {
          const full = g.have >= g.need, taken = got.includes(g.id)
          return (
            <div key={g.id} className="flex items-center gap-2 h-[24px]" data-keep-goal={g.id}>
              <span className="w-[42%] text-left text-[12px] text-white font-bold truncate">{g.text}</span>
              <div className="mh-bar flex-1 !h-[12px]"><i style={{ width: `${Math.round((g.have / g.need) * 100)}%` }} /></div>
              <span className="text-[11px] text-white/75 font-bold w-[26px] text-right">{g.have}/{g.need}</span>
              {full && !taken ? (
                <button onClick={() => setGot(x => [...x, g.id])} className="mh-btn mh-btn--teal h-[24px] px-1.5 text-[11px] !border-2 !rounded-lg w-[52px]"><RewardIcon r={g.reward} small /></button>
              ) : (
                <span className="w-[52px] flex justify-center" style={{ opacity: taken ? 0.4 : 1 }}>{taken ? <span className="mh-out text-white text-[12px] font-black">✓</span> : <RewardIcon r={g.reward} small />}</span>
              )}
            </div>
          )
        })}
      </div>
    </div>
  )
}

export function KeepPitch({ k, games, wins, dayKey, left, tavern }: {
  k: KeepPitch; games: number; wins: number; dayKey: string | null; left: number | null; tavern: TavernView
}) {
  return (
    <>
      <style>{CSS}</style>
      {k === 1 && <DailyPitch games={games} dayKey={dayKey} left={left} />}
      {k === 2 && <TrackPitch games={games} />}
      {k === 3 && <GoalsPitch tavern={tavern} games={games} wins={wins} />}
    </>
  )
}
