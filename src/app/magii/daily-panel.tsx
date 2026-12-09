'use client'

// BETA M503 s8: the DAILY PACKET + 7-DAY STREAK on hub b (Alex picked s7 pitch 1, ruled the ladder 12-09). REAL: the state is
// the server's (/api/magi/daily), Claim asks the server, which grants through the store's own packet / Marks paths and
// refuses a second claim the same store day. Signed out: the panel shows the ladder at day 1 with a sign-in line, no Claim.
// s9 (review): day 7 = the BIG day (wider glowing gold tile, two packets drawn fanned = the truth, a ribbon label); signed
// out the button reads Sign in and opens the hub's own Google sign-in (useAccount().signIn); day numbers sit inside the
// tile's top-left corner, clear of the border.
// Styled with hub b's CSS kit (mh-panel / mh-btn / mh-badge). The ladder + words: lib/keep.ts.
import { useCallback, useEffect, useState } from 'react'
import { KEEP_COPY, streakTiles, type Reward } from './lib/keep'
import { fill, hms } from './lib/home'
import { PacketReveal } from './packets-panel'
import type { Pulled } from './lib/packets'
import type { CollectionView } from '@/lib/accounts/magi-collection'
import { useAccount } from '@/lib/accounts/use-account'

const CSS = `
.mk-pack{position:relative;display:inline-block;width:18px;height:24px;border:2px solid #1b0f06;border-radius:4px;
  background:linear-gradient(135deg,#c7a2f0,#6c40b2 60%,#55308f);box-shadow:inset 0 2px 0 rgba(255,255,255,.4)}
.mk-pack::after{content:'';position:absolute;left:2px;right:2px;top:5px;height:3px;border-radius:2px;background:rgba(255,224,138,.9)}
.mk-pack--big{width:22px;height:28px;background:linear-gradient(135deg,#ffe08a,#e0a21f 60%,#b87508)}
.mk-pack--big::after{background:#fff}
.mk-glow{animation:mk-pulse 1.6s ease-in-out infinite}
@keyframes mk-pulse{0%,100%{box-shadow:0 0 0 0 rgba(255,224,138,.0),inset 0 2px 0 rgba(255,255,255,.4)}50%{box-shadow:0 0 14px 3px rgba(255,224,138,.75),inset 0 2px 0 rgba(255,255,255,.4)}}
@keyframes mk-big{0%,100%{box-shadow:0 0 4px 1px rgba(255,224,138,.45)}50%{box-shadow:0 0 12px 3px rgba(255,224,138,.9)}}
.mk-bigday{border-color:#ffe08a!important;animation:mk-big 2s ease-in-out infinite}
@media (prefers-reduced-motion:reduce){.mk-glow,.mk-bigday{animation:none}}
`

function RewardIcon({ r }: { r: Reward }) {
  if (r.kind === 'packet' && r.n > 1) return (
    // the big day: draw every packet it grants (fanned), so the tile says "two packets", not "x2"
    <span className="relative inline-flex mt-[2px]" style={{ transform: 'scale(.8)' }} data-keep-packs={r.n}>
      {Array.from({ length: r.n }, (_, i) => (
        <i key={i} className="mk-pack mk-pack--big" aria-hidden
          style={{ flexShrink: 0, marginLeft: i ? -9 : 0, transform: `rotate(${(i - (r.n - 1) / 2) * 14}deg)`, zIndex: i }} />
      ))}
    </span>
  )
  if (r.kind === 'packet') return (
    <span className="relative inline-flex" style={{ transform: 'scale(.8)' }} data-keep-packs={1}>
      <i className="mk-pack" aria-hidden />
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
  const { signIn } = useAccount()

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
  const signedOut = !!d && !signedIn
  return (
    <div className="mh-panel mt-2 px-2.5 py-2 shrink-0" data-home-keep="1" data-keep-day={ladder} data-keep-claimed={claimed ? 1 : 0}
      data-keep-signed={d ? (signedIn ? 1 : 0) : ''}>
      <style>{CSS}</style>
      <div className="flex items-center gap-2.5">
        <button onClick={() => { if (signedOut) signIn(); else void claim() }} disabled={!canClaim && !signedOut} data-keep-claim
          data-keep-action={signedOut ? 'signin' : 'claim'}
          className="mh-btn h-[46px] px-3 text-[15px] shrink-0">
          <i className={`mk-pack ${canClaim ? 'mk-glow' : ''}`} aria-hidden />
          <span className="mh-out text-white">{signedOut ? KEEP_COPY.signInBtn : claimed ? KEEP_COPY.claimed : KEEP_COPY.claim}</span>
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
      <div className="grid gap-1 mt-2 mb-1" style={{ gridTemplateColumns: 'repeat(6,minmax(0,1fr)) minmax(0,1.7fr)' }} data-keep-streak>
        {tiles.map(t => {
          const big = t.n === tiles.length
          return (
          <div key={t.n} data-keep-tile={t.state} data-keep-big={big ? 1 : undefined}
            className={`relative h-[38px] rounded-md border-2 border-[#1b0f06] flex items-center justify-center ${big && t.state !== 'done' ? 'mk-bigday' : ''}`}
            style={{ background: t.state === 'done' ? 'linear-gradient(#2fb3a2,#136f63)' : t.state === 'today' ? 'linear-gradient(#ffe08a,#d88f14)'
                : big ? 'linear-gradient(#6a4a1c,#3a2410)' : 'linear-gradient(#3b2a4f,#24183a)',
              opacity: t.state === 'later' && !big ? 0.8 : 1 }}>
            <RewardIcon r={t.reward} />
            <span className="absolute top-[2px] left-[3px] mh-out text-white text-[9px] font-black leading-none" data-keep-daynum>{t.n}</span>
            {big && <span className="absolute -bottom-[7px] left-1/2 -translate-x-1/2 whitespace-nowrap rounded-sm px-1 bg-[#b8321f] border border-[#1b0f06] mh-out text-white text-[8px] font-black leading-[10px] uppercase" data-keep-bigday>{KEEP_COPY.bigDay}</span>}
            {t.state === 'done' && <span className="absolute -bottom-[3px] right-[1px] text-[11px] font-black text-white mh-out leading-none">✓</span>}
          </div>
        )})}
      </div>
      {reveal && <PacketReveal cards={reveal} onDone={() => setReveal(null)} />}
    </div>
  )
}
