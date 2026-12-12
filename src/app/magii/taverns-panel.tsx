'use client'

import { useEffect, useState } from 'react'
import { tavernsFor, lockedLine, getTavern, tavernLine, tavernMid, type TavernView } from '@/lib/magi-taverns'
import { HOME_COPY, fill, tavernProgress, heroSrc } from './lib/home'

// MAGI TAVERNS (BETA M392 s1). The lobby's tavern list: each tavern a named room with its table and its buy-ins, found by
// playing (lib/magi-taverns.ts = the one unlock rule; the server purse refuses a hidden tavern's buy-in). Signed in, the games
// count is the server's (/api/magi/tavern); signed out, the card save's gamesPlayed.
// Player-read words: the tavern names are canon (RULED 12-03, athernyx e035880); every label is the SIGNED lark batch 12-03m
// MAIN (TAVERN_LINES in lib/magi-taverns.ts, by line id). Still unsigned here: the stake chips ('Free' / '⬡ n'), 'Buy-in'.
// s2: Sit down = wait in the tavern's SHARED room (same tavern + buy-in = same table; see app/magii/lib/quick-match.ts).

export function TavernsPanel({ real, localGames, busy, refusal, onSit, look }: {
  /** M571: 'hub' = the main screen's Taverns TAB (hub b kit: one big card per tavern with its hero art). Same rule, same data. */
  look?: 'hub'
  real: boolean
  localGames: number
  busy: boolean
  refusal: string | null
  onSit: (tavernId: string, stake: number, games: number) => void
}) {
  const [serverGames, setServerGames] = useState<number | null>(null)
  const [pick, setPick] = useState<string | null>(null)
  const [stake, setStake] = useState<Record<string, number>>({})
  const [lockedNote, setLockedNote] = useState<string | null>(null)
  const [lockedFor, setLockedFor] = useState<string | null>(null)   // M571: the hub card that shows the locked line

  useEffect(() => {
    if (!real) { setServerGames(null); return }
    let alive = true
    fetch('/api/magi/tavern', { cache: 'no-store' }).then(r => r.ok ? r.json() : null).then(j => {
      if (alive && typeof j?.games === 'number') setServerGames(j.games)
    }).catch(() => {})
    return () => { alive = false }
  }, [real])

  const games = real && serverGames !== null ? serverGames : localGames
  const taverns = tavernsFor(games)
  // probe for the m392 check
  useEffect(() => {
    (window as unknown as { __magiTaverns?: unknown }).__magiTaverns = { games, open: taverns.filter(t => t.open).map(t => t.id) }
  })

  const tap = (t: TavernView) => {
    if (!t.open) { setPick(null); setLockedFor(t.id); setLockedNote(lockedLine(getTavern(t.id)!, games)); return }
    setLockedNote(null)
    setPick(p => (p === t.id ? null : t.id))
  }

  const room = (t: TavernView, hubLook: boolean) => {
    const st = stake[t.id] ?? t.stakes[0]
    return (
      <div className="mt-3 flex flex-col items-center gap-2" data-tavern-room={t.id}>
        <div className="flex items-center justify-center gap-1.5">
          <span className={hubLook ? 'mh-out text-white/80 text-[12px] font-extrabold mr-1' : 'text-[10px] font-display text-text-faint/60 mr-1'}>Buy-in</span>
          {t.stakes.map(s => (
            <button key={s} onClick={e => { e.stopPropagation(); setStake(m => ({ ...m, [t.id]: s })) }} data-tavern-stake={s}
              className={hubLook
                ? `h-9 px-3 rounded-full font-extrabold text-[13px] border-2 ${st === s ? 'border-[#f2b632] text-[#ffe08a] bg-[#f2b632]/20' : 'border-white/20 text-white/70'}`
                : `px-2.5 py-1 rounded font-display text-[11px] border ${st === s ? 'border-gold text-[#d4a843] bg-gold/10' : 'border-white/10 text-text-faint'}`}>
              {s === 0 ? 'Free' : `⬡ ${s}`}
            </button>
          ))}
        </div>
        {hubLook
          ? <button disabled={busy} onClick={e => { e.stopPropagation(); onSit(t.id, st, games) }} data-tavern-sit={t.id} className="mh-btn w-full h-[52px] text-[17px]">
              <span className="mh-out text-white">{tavernLine('tavern.sit', { tavern: tavernMid(getTavern(t.id)!) })}</span>
            </button>
          : <button disabled={busy} onClick={() => onSit(t.id, st, games)} data-tavern-sit={t.id}
              className="w-full sm:w-auto px-6 py-2.5 rounded-lg text-black font-display font-semibold text-base hover:brightness-110 transition-all disabled:opacity-50"
              style={{ background: t.accent }}>
              {tavernLine('tavern.sit', { tavern: tavernMid(getTavern(t.id)!) })}
            </button>}
        {refusal && <p className={hubLook ? 'text-[12px] text-[#ff9a8a] font-bold' : 'text-[11px] text-red-400/70 font-display'} data-tavern-seat-refused>{refusal}</p>}
      </div>
    )
  }

  // ── M571: the hub's Taverns TAB. What is real, laid out to fill a tall phone: the road (games played, taverns found, the
  // bar to the next one), then one card per tavern with its rendered hero (M503 s2 art; a hidden one shows only as a dark
  // silhouette), its town, Found + buy-ins or Locked + games left and its own bar. Tap a found one = its room (buy-in + Sit).
  // Words: all signed (TAVERN_LINES) or already shipped (HOME_COPY.nextTavern / allFound / tavernsFound). No new copy.
  if (look === 'hub') {
    const prog = tavernProgress(games)
    return (
      <div className="flex flex-col gap-2.5 text-left" data-magi-taverns data-taverns-look="hub">
        <div className="mh-panel px-3.5 py-3" data-taverns-road>
          <div className="flex items-baseline justify-between">
            <span className="mh-out text-white text-[15px] font-extrabold">{prog.next ? fill(HOME_COPY.nextTavern, { tavern: prog.next.label }) : HOME_COPY.allFound}</span>
            <span className="mh-out text-[#ffe08a] text-[13px] font-extrabold">{fill(HOME_COPY.tavernsFound, { n: prog.found, t: prog.total })}</span>
          </div>
          <div className="mh-bar mt-2"><i style={{ width: `${Math.round(prog.pct * 100)}%` }} /></div>
          <p className="text-[12px] text-white/70 font-bold mt-1.5" data-tavern-games={games}>{tavernLine('tavern.played', { n: games })}</p>
        </div>
        {taverns.map(t => {
          const chosen = pick === t.id
          const pct = t.open ? 1 : Math.min(1, Math.max(0, games / Math.max(1, t.unlockGames)))
          return (
            <div key={t.id} role="button" tabIndex={0} onClick={() => tap(t)} onKeyDown={e => { if (e.key === 'Enter') tap(t) }}
              data-tavern={t.id} data-tavern-open={t.open ? '1' : '0'} data-placeholder={t.placeholder ? '1' : '0'} data-tavern-card
              className="mh-panel mh-plate relative px-3 py-2.5 cursor-pointer" style={{ ['--acc' as string]: t.open ? t.accent : '#3a3140', outline: chosen ? `3px solid ${t.accent}` : undefined }}>
              <div className="flex items-center gap-3">
                <div className="relative shrink-0 w-[132px] h-[132px]" aria-hidden>
                  <div className="absolute inset-2 rounded-full" style={{ background: `radial-gradient(closest-side, ${t.open ? t.accent : '#000'}aa, transparent)` }} />
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={heroSrc(t.id)} alt="" draggable={false} data-tavern-art={t.id}
                    className="absolute inset-0 w-full h-full object-contain select-none pointer-events-none"
                    style={{ filter: t.open ? 'drop-shadow(0 6px 8px rgba(0,0,0,.45))' : `brightness(0) drop-shadow(0 0 6px ${t.accent})`, opacity: t.open ? 1 : 0.85 }} />
                  {!t.open && (
                    <svg viewBox="0 0 24 24" width={30} height={30} className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2" data-tavern-lock>
                      <path d="M7 11 V8 Q7 3.5 12 3.5 Q17 3.5 17 8 V11" fill="none" stroke="#1b0f06" strokeWidth={4.5} />
                      <path d="M7 11 V8 Q7 3.5 12 3.5 Q17 3.5 17 8 V11" fill="none" stroke="#cfc3d8" strokeWidth={2.2} />
                      <rect x="5" y="10.5" width="14" height="10" rx="2" fill="#f2b632" stroke="#1b0f06" strokeWidth={2} />
                    </svg>
                  )}
                </div>
                <div className="flex-1 min-w-0">
                  <p className="mh-out text-white text-[18px] font-black leading-tight">{t.label}</p>
                  <p className="mh-out text-white/85 text-[12px] font-bold leading-tight mt-0.5">{t.town}</p>
                  {t.open
                    ? <p className="text-[12px] font-extrabold text-[#ffe08a] mt-1.5">{tavernLine('tavern.found')} · {t.stakes.map(s => (s === 0 ? 'Free' : `⬡ ${s}`)).join(' / ')}</p>
                    : <p className="text-[12px] font-extrabold text-[#ffb3a8] mt-1.5" data-tavern-locked>{tavernLine('tavern.locked', { n: t.gamesLeft })}</p>}
                  {!t.open && <div className="mh-bar mt-1.5 !h-[10px]"><i style={{ width: `${Math.round(pct * 100)}%` }} /></div>}
                </div>
              </div>
              {chosen && t.open && room(t, true)}
              {!t.open && lockedNote && pick === null && lockedFor === t.id && <p className="text-[12px] text-[#ffb3a8] font-bold mt-2" data-tavern-refused>{lockedNote}</p>}
            </div>
          )
        })}
        {!pick && !lockedNote && refusal && <p className="text-[12px] text-[#ff9a8a] font-bold" data-tavern-seat-refused>{refusal}</p>}
      </div>
    )
  }

  return (
    <div className="bg-black/20 rounded-xl p-3 sm:p-4 border border-white/5 mb-4 text-left" data-magi-taverns>
      <div className="flex items-baseline justify-between mb-2">
        <p className="font-display font-semibold text-text text-sm">{tavernLine('tavern.title')}</p>
        <p className="text-[10px] font-display text-text-faint/60" data-tavern-games={games}>{tavernLine('tavern.played', { n: games })}</p>
      </div>
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
        {taverns.map(t => {
          const chosen = pick === t.id
          return (
            <button key={t.id} onClick={() => tap(t)}
              data-tavern={t.id} data-tavern-open={t.open ? '1' : '0'} data-placeholder={t.placeholder ? '1' : '0'}
              className={`relative text-left rounded-lg p-3 border transition-all ${chosen ? 'bg-gold/10 shadow-md shadow-gold/20' : 'bg-black/25 border-white/8 hover:border-gold/30'} ${t.open ? '' : 'opacity-50'}`}
              style={chosen ? { borderColor: t.accent } : undefined}>
              <div className="flex items-center gap-1.5 mb-1">
                <span className="w-2 h-2 rounded-full shrink-0" style={{ background: t.open ? t.accent : '#555' }} />
                <span className="font-display text-[12px] font-semibold text-text leading-tight">{t.label}</span>
              </div>
              <p className="text-[10px] text-text-faint leading-snug mb-1.5">{t.town}</p>
              {t.open
                ? <span className="text-[10px] font-display text-text-dim">{tavernLine('tavern.found')} · {t.stakes.map(s => (s === 0 ? 'Free' : `⬡ ${s}`)).join(' / ')}</span>
                : <span className="text-[10px] font-display text-red-400/70" data-tavern-locked>{tavernLine('tavern.locked', { n: t.gamesLeft })}</span>}
            </button>
          )
        })}
      </div>
      {lockedNote && <p className="text-[11px] text-red-400/70 font-display mt-2" data-tavern-refused>{lockedNote}</p>}
      {/* s2: the line's refusal (server: hidden tavern / wrong buy-in) lands after the panel remounts with no room open */}
      {!pick && !lockedNote && refusal && <p className="text-[11px] text-red-400/70 font-display mt-2" data-tavern-seat-refused>{refusal}</p>}
      {pick && (() => {
        const t = taverns.find(x => x.id === pick)
        if (!t || !t.open) return null
        return room(t, false)
      })()}
    </div>
  )
}
