'use client'

import { useEffect, useState } from 'react'
import { tavernsFor, lockedLine, getTavern, tavernLine, tavernMid, type TavernView } from '@/lib/magi-taverns'

// MAGI TAVERNS (BETA M392 s1). The lobby's tavern list: each tavern a named room with its table and its buy-ins, found by
// playing (lib/magi-taverns.ts = the one unlock rule; the server purse refuses a hidden tavern's buy-in). Signed in, the games
// count is the server's (/api/magi/tavern); signed out, the card save's gamesPlayed.
// Player-read words: the tavern names are canon (RULED 12-03, athernyx e035880); every label is the SIGNED lark batch 12-03m
// MAIN (TAVERN_LINES in lib/magi-taverns.ts, by line id). Still unsigned here: the stake chips ('Free' / '⬡ n'), 'Buy-in'.
// s2: Sit down = wait in the tavern's SHARED room (same tavern + buy-in = same table; see app/magii/lib/quick-match.ts).

export function TavernsPanel({ real, localGames, busy, refusal, onSit }: {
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
    if (!t.open) { setPick(null); setLockedNote(lockedLine(getTavern(t.id)!, games)); return }
    setLockedNote(null)
    setPick(p => (p === t.id ? null : t.id))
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
        const st = stake[t.id] ?? t.stakes[0]
        return (
          <div className="mt-3 flex flex-col items-center gap-2" data-tavern-room={t.id}>
            <div className="flex items-center justify-center gap-1.5">
              <span className="text-[10px] font-display text-text-faint/60 mr-1">Buy-in</span>
              {t.stakes.map(s => (
                <button key={s} onClick={() => setStake(m => ({ ...m, [t.id]: s }))} data-tavern-stake={s}
                  className={`px-2.5 py-1 rounded font-display text-[11px] border ${st === s ? 'border-gold text-[#d4a843] bg-gold/10' : 'border-white/10 text-text-faint'}`}>
                  {s === 0 ? 'Free' : `⬡ ${s}`}
                </button>
              ))}
            </div>
            <button disabled={busy} onClick={() => onSit(t.id, st, games)} data-tavern-sit={t.id}
              className="w-full sm:w-auto px-6 py-2.5 rounded-lg text-black font-display font-semibold text-base hover:brightness-110 transition-all disabled:opacity-50"
              style={{ background: t.accent }}>
              {tavernLine('tavern.sit', { tavern: tavernMid(getTavern(t.id)!) })}
            </button>
            {refusal && <p className="text-[11px] text-red-400/70 font-display" data-tavern-seat-refused>{refusal}</p>}
          </div>
        )
      })()}
    </div>
  )
}
