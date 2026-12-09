'use client'
// ── M520 s1 (Alex 12-09): THE CRUCIBLE, IN THE UNIVERSAL CHORD LOBBY. Ship -> Franky's card = a destination picker -> Crucible ->
// the M411 lobby (LobbyShell + LandingStage) opens in the Crucible dressing (mock B: dark band, four tall seats, an open seat = a
// bot): the chord stands on the stage, LAUNCH / LAUNCH NOW / ABORT beside it. Behind ?crucibleq=1, in place of s7b's card.
// The queue is s7/s7b's, unchanged in shape (api/crucible/queue: invite the chord, host + the ones who said yes = ONE unit): after
// Launch the line searches up to SEARCH_CAP_S (300 s) for other teams, then bots fill; Launch now (until beta) = bots at once
// (join with now: true); Abort leaves the line (searching) or shuts the lobby (before Launch). The phases are lobby-launch.ts.
// The chord here is the game's own (useChordBox, OpenSocial's socket: its members carry their dress since M411 s4): no new socket.
// Words: placeholders (LOBBY_LAUNCH_UI / CRU_INVITE_UI / CRU_QUEUE_UI), dotted, for @lark.
import { useEffect, useMemo, useReducer, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import dynamic from 'next/dynamic'
import { useChordBox } from '../shared/chord'
import { getLook } from '../shared/look-store'
import { unpackLook, type Look } from '../shared/keeper-look'
import { decodeTrio, type TrioEntry } from './spirit-share'
import { CRU_QUEUE_UI as T, matchUrl, type CruTicket } from './crucible-queue'
import { CRU_INVITE_UI as I, type HostView } from './crucible-invite'
import { post, probe, expose, walk } from './crucible-queue-view'
import { myTrio } from '@/app/_components/LandingLobby'
import { LobbyShell } from '@/app/_components/LobbyShell'
import { CRUCIBLE_DRESSING } from '@/app/_components/lobby-dressing'
import { chordMates, stageSeats, type StageMember } from '@/app/_components/landing-lobby-model'
import { launchStep, LAUNCH_START, LAUNCH_NOW_UNTIL_BETA, SEARCH_CAP_S, BAR_SEGMENTS, LOBBY_LAUNCH_UI as W, searchLeftS, barLit, clock } from '@/app/_components/lobby-launch'
import type { Seat } from '@/app/_components/LandingStage'

const LandingStage = dynamic(() => import('@/app/_components/LandingStage'), { ssr: false })
const POLL_MS = 1_500
const D = CRUCIBLE_DRESSING
const LOOKS = new Map<string, Look | null>()
const lookOf = (pack: unknown): Look | null => {
  if (typeof pack !== 'string') return null
  if (!LOOKS.has(pack)) LOOKS.set(pack, unpackLook(pack))
  return LOOKS.get(pack) ?? null
}
const dotted = 'underline decoration-dotted underline-offset-4'

/** the read-only probe the M520 check reads (window.__cruLobby) */
const lobbyProbe = { open: false, phase: 'open' as string, rush: false, seats: 0, mates: 0, dressing: D.id as string, secs: null as number | null }
const exposeLobby = () => { if (typeof window !== 'undefined') (window as unknown as { __cruLobby?: () => typeof lobbyProbe }).__cruLobby = () => ({ ...lobbyProbe }) }

/** the pyramid on the title band (mock B), the chord's chamber lit */
function Pyramid() {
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

/** Franky's card on the ship: the destinations (Crucible = the lobby). ?crucibleq=1 only (ShipMenu decides). */
export function CrucibleDestinations() {
  const [open, setOpen] = useState(false)
  return (
    <div data-cru-dest className="flex flex-col gap-2 mt-3 text-[13px]">
      <button type="button" data-cru-open onClick={() => setOpen(true)}
        className="rounded-lg px-3 py-2 text-left font-semibold transition hover:brightness-110"
        style={{ background: '#17100f', color: '#f1e6d2', boxShadow: 'inset 0 0 0 1px #d65c3a88' }}>
        {D.title}
      </button>
      {open && typeof document !== 'undefined' && createPortal(<CrucibleLobby onClose={() => setOpen(false)} />, document.body)}
    </div>
  )
}

export function CrucibleLobby({ onClose }: { onClose: () => void }) {
  const chord = useChordBox()
  const [st, send] = useReducer(launchStep, LAUNCH_START)
  const [party, setParty] = useState<HostView | null>(null)
  const [ticket, setTicket] = useState<CruTicket | null>(null)
  const [going, setGoing] = useState<string | null>(null)
  const [selected, setSelected] = useState<string | null>(null)
  const ids = useRef({ chord: chord.code, me: chord.me }); ids.current = { chord: chord.code, me: chord.me }
  const rush = useRef(false); rush.current = st.rush
  useEffect(() => { expose(); exposeLobby(); lobbyProbe.open = true; return () => { lobbyProbe.open = false } }, [])
  useEffect(() => { lobbyProbe.phase = st.phase; lobbyProbe.rush = st.rush; if (st.phase === 'closed') onClose() }, [st, onClose])

  const mateList = chord.members.filter(m => m.look && m.look !== chord.me)
  const seats = useMemo((): Seat[] => {
    const meName = chord.members.find(m => m.look === chord.me)?.name || W.you
    const mates = chordMates<Look, TrioEntry>(chord.members.map(m => ({ id: m.look, name: m.name, look: m.look, dress: m.dress ?? null })),
      { id: chord.me || null, browser: chord.me || null }, lookOf, t => decodeTrio({ t }))
    return stageSeats<Look, TrioEntry>({ id: chord.me || 'you', name: meName, look: getLook(), trio: myTrio(), you: true }, mates as StageMember<Look, TrioEntry>[]).slice(0, D.seats)
  }, [chord])
  useEffect(() => { lobbyProbe.seats = seats.filter(s => s.member).length; lobbyProbe.mates = mateList.length }, [seats, mateList.length])
  const tags = useMemo(() => {
    const t: Record<string, string> = {}
    const meId = seats.find(s => s.member?.you)?.member?.id
    if (meId) t[meId] = party ? W.host : ''
    for (const m of party?.mates ?? []) t[m.id] = m.state === 'yes' ? I.yes : m.state === 'no' ? I.no : I.asked
    return t
  }, [seats, party])

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') { e.stopPropagation(); abort() } }
    document.addEventListener('keydown', onKey, true)
    return () => document.removeEventListener('keydown', onKey, true)
  })

  // before Launch: keep the invite alive and read the answers
  useEffect(() => {
    if (!party || st.phase !== 'open') return
    const t = setInterval(async () => {
      const r = await post<{ party: HostView | null }>({ op: 'party', ...ids.current })
      if (r) { setParty(r.party); probe.party = r.party }
    }, POLL_MS)
    return () => clearInterval(t)
  }, [!!party, st.phase])   // eslint-disable-line react-hooks/exhaustive-deps

  // searching: poll the line (the host's poll carries the chord: the server takes the launch's size); rush rides every poll
  useEffect(() => {
    if (st.phase !== 'searching' || going) return
    let stop = false, timer: ReturnType<typeof setTimeout>
    const poll = async () => {
      const t = await post<CruTicket>({ op: 'join', ...(party ? ids.current : {}), ...(rush.current ? { now: true } : {}) })
      if (stop) return
      if (t) { setTicket(t); probe.ticket = t }
      if (t?.state === 'matched') { send({ type: 'matched' }); walk(matchUrl(t.code, t.sqs[0], 0, t.squads), setGoing); return }
      if (t?.state === 'left') { send({ type: 'left' }); return }
      if (party) { const r = await post<{ party: HostView | null }>({ op: 'party', ...ids.current }); if (r?.party) { setParty(r.party); probe.party = r.party } }
      timer = setTimeout(poll, POLL_MS)
    }
    timer = setTimeout(poll, 0)
    return () => { stop = true; clearTimeout(timer) }
  }, [st.phase, st.rush, going])   // eslint-disable-line react-hooks/exhaustive-deps

  const doInvite = async () => {
    if (!chord.code || !mateList.length) return
    const me = chord.members.find(m => m.look === chord.me)
    const r = await post<{ party: HostView | null }>({ op: 'invite', ...ids.current, name: me?.name ?? '', mates: mateList.map(m => ({ id: m.look, name: m.name })) })
    if (r?.party) { setParty(r.party); probe.party = r.party }
  }
  const go = async (now: boolean) => {
    if (st.phase === 'open' && party) { const r = await post<{ party: HostView | null }>({ op: 'launch', ...ids.current }); if (r?.party) { setParty(r.party); probe.party = r.party } }
    probe.queued = true
    send({ type: now ? 'launchNow' : 'launch' })
  }
  function abort() {
    if (going) return
    if (st.phase === 'searching' || party) void post({ op: 'leave', ...ids.current })
    if (st.phase === 'searching') { setTicket(null); probe.ticket = null; probe.queued = false }
    else { setParty(null); probe.party = null }
    send({ type: 'abort' })
  }

  const t = ticket?.state === 'waiting' ? ticket : null
  const secs = st.phase === 'searching' ? (t ? searchLeftS(t.waited, t.waitMs) : SEARCH_CAP_S) : SEARCH_CAP_S
  const lit = t ? barLit(t.waited, t.waitMs) : 0
  useEffect(() => { lobbyProbe.secs = st.phase === 'searching' && t ? secs : null }, [secs, st.phase, t])
  const searching = st.phase === 'searching'
  const btn = 'font-[family-name:var(--font-game)] rounded-md uppercase font-bold transition hover:brightness-110 disabled:opacity-40'

  return (
    <LobbyShell dressing={D} onClose={abort} testid="cru-lobby" title={<Pyramid />}
      stage={<LandingStage seats={seats} selected={selected} onPick={setSelected} dressing={D} tags={tags} />}>
      <div data-cru-lobby-bar data-phase={st.phase} data-rush={st.rush ? '1' : '0'}
        className="relative mb-10 flex w-full max-w-5xl items-center gap-6 rounded-xl px-6 py-4"
        style={{ background: 'rgba(14,10,11,.88)', boxShadow: 'inset 0 0 0 1px #d65c3a55', color: '#f1e6d2' }}>
        <div className="flex min-w-[220px] flex-col gap-1">
          <div className="flex items-baseline gap-3">
            <span data-cru-clock className="font-[family-name:var(--font-game)] text-4xl font-bold tabular-nums">{clock(secs)}</span>
            <span className={`text-[12px] tracking-[0.18em] uppercase opacity-80 ${dotted}`}>{going ? T.going : searching ? (st.rush ? W.rush : W.searching) : T.waiting}</span>
          </div>
          <div className="flex gap-1" aria-hidden>
            {Array.from({ length: BAR_SEGMENTS }, (_, i) => <span key={i} data-seg={i < lit ? 'on' : 'off'} className="h-2 w-4 rounded-sm" style={{ background: i < lit ? '#d65c3a' : '#2a2224' }} />)}
          </div>
          <div className="flex justify-between gap-3 text-[12px] opacity-75">
            {searching && t && <span className={dotted}>{W.fill.replace('{s}', clock(secs))}</span>}
            {searching && t && <span className={dotted}>{T.inLine.replace('{n}', String(t.inLine))}</span>}
          </div>
        </div>
        <div className="flex flex-1 flex-col items-start gap-1 text-[12px]">
          {chord.code && st.phase === 'open' && mateList.length > 0 && (
            <button type="button" data-cru-invite-go onClick={doInvite} className={`rounded-full px-4 py-1.5 ${dotted}`} style={{ boxShadow: 'inset 0 0 0 1px #c9a27a88' }}>{party ? I.invited : I.invite}</button>
          )}
          {party && party.order && party.order.length > 1 && <span className={`opacity-80 ${dotted}`}>{T.chord.replace('{n}', String(party.order.length))}</span>}
        </div>
        <div className="flex items-center gap-3">
          <button type="button" data-cru-launch onClick={() => go(false)} disabled={st.phase !== 'open'}
            className={`${btn} px-10 py-4 text-lg tracking-[0.3em] text-[#0b0a0d] shadow-[0_0_36px_rgba(224,112,63,0.45)] ${dotted}`} style={{ background: D.accent }}>
            {D.goLabel}
          </button>
          {LAUNCH_NOW_UNTIL_BETA && (
            <button type="button" data-cru-launch-now onClick={() => go(true)} disabled={!!going || st.rush}
              className={`${btn} px-4 py-3 text-[13px] tracking-[0.18em] ${dotted}`} style={{ boxShadow: `inset 0 0 0 1.5px ${D.accent}`, color: '#f1e6d2' }}>
              {W.launchNow}
            </button>
          )}
          <button type="button" data-cru-abort onClick={abort} disabled={!!going}
            className={`${btn} px-4 py-3 text-[13px] tracking-[0.18em] ${dotted}`} style={{ boxShadow: 'inset 0 0 0 1.5px #8a7a72', color: '#d8cfc8' }}>
            {W.abort}
          </button>
        </div>
      </div>
    </LobbyShell>
  )
}
