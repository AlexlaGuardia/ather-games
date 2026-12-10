'use client'
// ── M520 s2 (Alex 12-09 "Next lobby slice"): THE CHORDMATE'S SIDE OF THE UNIVERSAL CHORD LOBBY. s1 opened the Crucible lobby for the
// HOST only; a mate who said yes got a one-line toast. Now a mate who accepts the host's invite stands in the SAME lobby (LobbyShell +
// LandingStage, the Crucible dressing): the chord on the stage, the host tagged Host, the line's clock + bar read from the host's unit
// (mateView › search: the same waited / waitMs / in-line the host's ticket reads). The mate has no Launch: the host launches.
// Abort (or ×, or Esc) = 'Not now' (crucible-invite.ts answer no: out of the unit, the rest queue on) and the lobby shuts.
// The shared seat build + the read-only probe (window.__cruLobby) live here so both sides draw the chord the same way.
// Behind ?crucibleq=1 (CrucibleQueue mounts this only then). Words: placeholders (LOBBY_LAUNCH_UI / CRU_INVITE_UI), dotted, for @lark.
import { useEffect, useMemo, useState } from 'react'
import dynamic from 'next/dynamic'
import { useChordBox } from '../shared/chord'
import { useInterior } from '../shared/interior-mode'
import { getLook } from '../shared/look-store'
import { unpackLook, type Look } from '../shared/keeper-look'
import { decodeTrio, type TrioEntry } from './spirit-share'
import { CRU_QUEUE_UI as T } from './crucible-queue'
import { CRU_INVITE_UI as I, type InviteView } from './crucible-invite'
import { myTrio } from '@/app/_components/LandingLobby'
import { LobbyShell } from '@/app/_components/LobbyShell'
import { CRUCIBLE_DRESSING } from '@/app/_components/lobby-dressing'
import { chordMates, stageSeats, type StageMember } from '@/app/_components/landing-lobby-model'
import { SEARCH_CAP_S, BAR_SEGMENTS, LOBBY_LAUNCH_UI as W, searchLeftS, barLit, clock } from '@/app/_components/lobby-launch'
import type { Seat } from '@/app/_components/LandingStage'

const LandingStage = dynamic(() => import('@/app/_components/LandingStage'), { ssr: false })
const D = CRUCIBLE_DRESSING
const LOOKS = new Map<string, Look | null>()
const lookOf = (pack: unknown): Look | null => {
  if (typeof pack !== 'string') return null
  if (!LOOKS.has(pack)) LOOKS.set(pack, unpackLook(pack))
  return LOOKS.get(pack) ?? null
}
export const dotted = 'underline decoration-dotted underline-offset-4'
export const lobbyBtn = 'font-[family-name:var(--font-game)] rounded-md uppercase font-bold transition hover:brightness-110 disabled:opacity-40'

/** the read-only probe the M520 check reads (window.__cruLobby); role = whose lobby (s2: 'mate') */
export const lobbyProbe = { open: false, role: 'host' as 'host' | 'mate', phase: 'open' as string, rush: false, seats: 0, mates: 0, dressing: D.id as string, secs: null as number | null }
export const exposeLobby = () => { if (typeof window !== 'undefined') (window as unknown as { __cruLobby?: () => typeof lobbyProbe }).__cruLobby = () => ({ ...lobbyProbe }) }

/** the chord on the stage: you + the chord box's members (their dress), at most the dressing's seats */
export function useChordSeats(chord: ReturnType<typeof useChordBox>) {
  const mateList = chord.members.filter(m => m.look && m.look !== chord.me)
  const seats = useMemo((): Seat[] => {
    const meName = chord.members.find(m => m.look === chord.me)?.name || W.you
    const mates = chordMates<Look, TrioEntry>(chord.members.map(m => ({ id: m.look, name: m.name, look: m.look, dress: m.dress ?? null })),
      { id: chord.me || null, browser: chord.me || null }, lookOf, t => decodeTrio({ t }))
    return stageSeats<Look, TrioEntry>({ id: chord.me || 'you', name: meName, look: getLook(), trio: myTrio(), you: true }, mates as StageMember<Look, TrioEntry>[]).slice(0, D.seats)
  }, [chord])
  useEffect(() => { lobbyProbe.seats = seats.filter(s => s.member).length; lobbyProbe.mates = mateList.length }, [seats, mateList.length])
  return { seats, mateList }
}

/** the pyramid on the title band (mock B), the chord's chamber lit */
export function Pyramid() {
  return (
    <svg width="64" height="44" viewBox="0 0 64 44" fill="none" aria-hidden>
      <path d="M32 2 62 42H2Z" stroke="#c9a27a" strokeWidth="1.5" />
      <path d="M17 22h30M9 32h46" stroke="#c9a27a" strokeOpacity=".6" />
      <path d="M32 2v10" stroke="#e0703f" strokeWidth="1.5" />
      <rect x="10" y="34" width="10" height="6" fill="#e0703f" />
      <rect x="23" y="34" width="9" height="6" stroke="#c9a27a" strokeOpacity=".5" />
      <rect x="35" y="34" width="9" height="6" stroke="#c9a27a" strokeOpacity=".5" />
      <rect x="47" y="34" width="8" height="6" stroke="#c9a27a" strokeOpacity=".5" />
    </svg>
  )
}

/** the mate's phase from its invite view: going (walking in) / searching (the host launched) / open (waiting on the host) */
export function matePhase(view: InviteView, going: boolean): 'going' | 'searching' | 'open' {
  if (going || view.state === 'go') return 'going'
  return view.state === 'yes' && view.queued ? 'searching' : 'open'
}

export function MateLobby({ view, going, onLeave }: { view: InviteView; going: boolean; onLeave: () => void }) {
  const chord = useChordBox()
  const [selected, setSelected] = useState<string | null>(null)
  const { seats } = useChordSeats(chord)
  const phase = matePhase(view, going)
  const yes = view.state === 'yes' ? view : null
  const search = yes?.search ?? null
  const rush = !!search?.rush
  const hostName = yes ? (yes.hostName || yes.host.slice(0, 6)) : ''
  // M520 s2b: the world sleeps under the lobby (it covers the screen): on the EliteDesk the stage's first frames over a live world
  // blocked the page 53 s in one task, past the accepted mate's 30 s poll window (run m520-lobby-check-world-1210-010334-1973440)
  useInterior('cru-lobby')
  useEffect(() => { exposeLobby(); lobbyProbe.open = true; lobbyProbe.role = 'mate'; return () => { lobbyProbe.open = false; lobbyProbe.role = 'host' } }, [])
  const secs = phase === 'searching' && search ? searchLeftS(search.waited, search.waitMs) : SEARCH_CAP_S
  const lit = search ? barLit(search.waited, search.waitMs) : 0
  useEffect(() => { lobbyProbe.phase = phase; lobbyProbe.rush = rush; lobbyProbe.secs = phase === 'searching' && search ? secs : null }, [phase, rush, secs, search])
  const tags = useMemo(() => {
    const t: Record<string, string> = {}
    if (yes) t[yes.host] = W.host
    const meId = seats.find(s => s.member?.you)?.member?.id
    if (meId) t[meId] = I.yes
    return t
  }, [seats, yes])
  const leave = () => { if (!going) onLeave() }
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') { e.stopPropagation(); leave() } }
    document.addEventListener('keydown', onKey, true)
    return () => document.removeEventListener('keydown', onKey, true)
  })
  const status = phase === 'going' ? T.going : phase === 'searching' ? (rush ? W.rush : W.searching) : I.joined.replace('{name}', hostName)

  return (
    <LobbyShell dressing={D} onClose={leave} testid="cru-lobby" title={<Pyramid />}
      stage={<LandingStage seats={seats} selected={selected} onPick={setSelected} dressing={D} tags={tags} />}>
      <div data-cru-lobby-bar data-role="mate" data-phase={phase} data-rush={rush ? '1' : '0'}
        className="relative mb-10 flex w-full max-w-5xl items-center gap-6 rounded-xl px-6 py-4"
        style={{ background: 'rgba(14,10,11,.88)', boxShadow: 'inset 0 0 0 1px #d65c3a55', color: '#f1e6d2' }}>
        <div className="flex min-w-[220px] flex-col gap-1">
          <div className="flex items-baseline gap-3">
            <span data-cru-clock className="font-[family-name:var(--font-game)] text-4xl font-bold tabular-nums">{clock(secs)}</span>
            <span data-cru-status className={`text-[12px] tracking-[0.18em] uppercase opacity-80 ${dotted}`}>{status}</span>
          </div>
          <div className="flex gap-1" aria-hidden>
            {Array.from({ length: BAR_SEGMENTS }, (_, i) => <span key={i} data-seg={i < lit ? 'on' : 'off'} className="h-2 w-4 rounded-sm" style={{ background: i < lit ? '#d65c3a' : '#2a2224' }} />)}
          </div>
          <div className="flex justify-between gap-3 text-[12px] opacity-75">
            {phase === 'searching' && search && <span className={dotted}>{W.fill.replace('{s}', clock(secs))}</span>}
            {phase === 'searching' && search && <span className={dotted}>{T.inLine.replace('{n}', String(search.inLine))}</span>}
          </div>
        </div>
        <div className="flex flex-1 flex-col items-start gap-1 text-[12px]">
          {yes?.queued && <span data-cru-mate-with className={`opacity-80 ${dotted}`}>{I.queuedWith.replace('{name}', hostName)}</span>}
        </div>
        <div className="flex items-center gap-3">
          <button type="button" data-cru-abort onClick={leave} disabled={going}
            className={`${lobbyBtn} px-6 py-4 text-[13px] tracking-[0.18em] ${dotted}`} style={{ boxShadow: 'inset 0 0 0 1.5px #8a7a72', color: '#d8cfc8' }}>
            {W.abort}
          </button>
        </div>
      </div>
    </LobbyShell>
  )
}
