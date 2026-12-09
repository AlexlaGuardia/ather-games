'use client'

// BETA M503 s8: the DAILY PACKET + 7-DAY STREAK on hub b (Alex picked s7 pitch 1, ruled the ladder 12-09). REAL: the state is
// the server's (/api/magi/daily), Claim asks the server, which grants through the store's own packet / Marks paths and
// refuses a second claim the same store day. Signed out: the panel shows the ladder at day 1 with a sign-in line, no Claim.
// Styled with hub b's CSS kit (mh-panel / mh-btn / mh-badge). The ladder + words: lib/keep.ts.
import { useCallback, useEffect, useState } from 'react'
import { KEEP_COPY, streakTiles, type Reward } from './lib/keep'
import { fill, hms } from './lib/home'
import { PacketReveal } from './packets-panel'
import type { Pulled } from './lib/packets'
import type { CollectionView } from '@/lib/accounts/magi-collection'

const CSS = `
.mk-pack{position:relative;display:inline-block;width:18px;height:24px;border:2px solid #1b0f06;border-radius:4px;
  background:linear-gradient(135deg,#c7a2f0,#6c40b2 60%,#55308f);box-shadow:inset 0 2px 0 rgba(255,255,255,.4)}
.mk-pack::after{content:'';position:absolute;left:2px;right:2px;top:5px;height:3px;border-radius:2px;background:rgba(255,224,138,.9)}
.mk-pack--big{width:22px;height:28px;background:linear-gradient(135deg,#ffe08a,#e0a21f 60%,#b87508)}
.mk-pack--big::after{background:#fff}
.mk-glow{animation:mk-pulse 1.6s ease-in-out infinite}
@keyframes mk-pulse{0%,100%{box-shadow:0 0 0 0 rgba(255,224,138,.0),inset 0 2px 0 rgba(255,255,255,.4)}50%{box-shadow:0 0 14px 3px rgba(255,224,138,.75),inset 0 2px 0 rgba(255,255,255,.4)}}
@media (prefers-reduced-motion:reduce){.mk-glow{animation:none}}
`

function RewardIcon({ r }: { r: Reward }) {
  if (r.kind === 'packet') return (
    <span className="relative inline-flex" style={{ transform: 'scale(.8)' }}>
      <i className={`mk-pack ${r.n > 1 ? 'mk-pack--big' : ''}`} aria-hidden />
      {r.n > 1 && <span className="absolute -right-[9px] -bottom-[4px] mh-out text-white text-[11px] font-black leading-none">×{r.n}</span>}
    </span>
  )
  return <span className="mh-out text-[#ffe08a] text-[12px] font-black whitespace-nowrap">⬡{r.n}</span>
}

interface Daily { signedIn: boolean; day: string; ladder: number; claimed: boolean }

export function DailyPanel({ real, left, onMarks }: { real: boolean; left: number | null; onMarks?: (m: number) => void }) {
  const [d, setD] = useState<Daily | null>(null)
  const [busy, setBusy] = useState(false)
  const [reveal, setReveal] = useState<Pulled[] | null>(null)
  const [note, setNote] = useState<string | null>(null)

  const load = useCallback(() => {
    fetch('/api/magi/daily', { cache: 'no-store' }).then(r => (r.ok ? r.json() : null)).then(j => { if (j?.day) setD(j as Daily) }).catch(() => {})
  }, [])
  useEffect(() => { load() }, [load, real])
  // the store day rolled over while the screen sat open: ask again
  useEffect(() => { if (left !== null && left < 1000) { const t = setTimeout(load, 2000); return () => clearTimeout(t) } }, [left, load])

  const claim = useCallback(async () => {
    if (!d || busy || !d.signedIn || d.claimed) return
    setBusy(true); setNote(null)
    try {
      const r = await fetch('/api/magi/daily', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ op: 'claim', day: d.day }) })
      const j = await r.json().catch(() => ({})) as { marks?: number; cards?: Pulled[]; collection?: CollectionView; daily?: Omit<Daily, 'signedIn'>; error?: string }
      if (typeof j.marks === 'number') onMarks?.(j.marks)
      if (j.daily) setD({ signedIn: true, ...j.daily })
      if (!r.ok) { setNote(j.error ?? null); return }
      if (j.collection) window.dispatchEvent(new CustomEvent('magi:collection', { detail: j.collection }))
      if (j.cards?.length) setReveal(j.cards)
    } finally { setBusy(false) }
  }, [d, busy, onMarks])

  const signedIn = !!d?.signedIn
  const ladder = d?.ladder ?? 1, claimed = !!d?.claimed
  const tiles = streakTiles(ladder, claimed)
  const canClaim = signedIn && !claimed && !busy
  return (
    <div className="mh-panel mt-2 px-2.5 py-2 shrink-0" data-home-keep="1" data-keep-day={ladder} data-keep-claimed={claimed ? 1 : 0}
      data-keep-signed={d ? (signedIn ? 1 : 0) : ''}>
      <style>{CSS}</style>
      <div className="flex items-center gap-2.5">
        <button onClick={() => { void claim() }} disabled={!canClaim} data-keep-claim
          className="mh-btn h-[46px] px-3 text-[15px] shrink-0">
          <i className={`mk-pack ${canClaim ? 'mk-glow' : ''}`} aria-hidden />
          <span className="mh-out text-white">{claimed ? KEEP_COPY.claimed : KEEP_COPY.claim}</span>
          {canClaim && <span className="mh-badge">1</span>}
        </button>
        <div className="flex-1 min-w-0 text-left">
          <p className="mh-out text-white text-[15px] font-extrabold leading-tight truncate">{KEEP_COPY.dailyTitle}</p>
          <p className="text-[11px] text-white/75 font-bold leading-tight truncate" data-keep-sub>
            {d && !signedIn ? <span data-keep-signin>{KEEP_COPY.signIn}</span>
              : <>{fill(KEEP_COPY.streak, { n: ladder })} · {left === null ? '…' : fill(KEEP_COPY.nextIn, { t: hms(left) })}</>}
          </p>
          {note && <p className="text-[10px] text-red-300/90 font-bold leading-tight truncate" data-keep-note>{note}</p>}
        </div>
      </div>
      <div className="grid grid-cols-7 gap-1 mt-2" data-keep-streak>
        {tiles.map(t => (
          <div key={t.n} data-keep-tile={t.state}
            className="relative h-[34px] rounded-md border-2 border-[#1b0f06] flex items-center justify-center"
            style={{ background: t.state === 'done' ? 'linear-gradient(#2fb3a2,#136f63)' : t.state === 'today' ? 'linear-gradient(#ffe08a,#d88f14)' : 'linear-gradient(#3b2a4f,#24183a)',
              opacity: t.state === 'later' ? 0.8 : 1 }}>
            <RewardIcon r={t.reward} />
            <span className="absolute -top-[7px] left-1/2 -translate-x-1/2 mh-out text-white text-[9px] font-black leading-none">{t.n}</span>
            {t.state === 'done' && <span className="absolute -bottom-[3px] right-[1px] text-[11px] font-black text-white mh-out leading-none">✓</span>}
          </div>
        ))}
      </div>
      {reveal && <PacketReveal cards={reveal} onDone={() => setReveal(null)} />}
    </div>
  )
}
