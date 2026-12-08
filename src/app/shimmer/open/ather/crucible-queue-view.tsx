'use client'
// ── BETA M493 s7: the Crucible QUEUE panel (rules: crucible-queue.ts). Shown with ?crucibleq=1 only (v1 entry, not on the HUD), to
// every keeper. Solo: Queue = POST /api/crucible/queue and keep polling (Magi's quick-client shape) until matched, then walk into s6's
// match room (matchUrl). In a chord: the Fair's event lobby (fair-lobby-net.ts) lists the chordmates with this panel open; Queue =
// ready; the LOBBY HOST polls for every ready mate as one unit and relays the answer ('go', QUEUE_KIND); each mate walks in on it.
// Graybox: plain placeholder words (CRU_QUEUE_UI, @lark).
import { useEffect, useMemo, useRef, useState } from 'react'
import { useFairLobby } from './fair-lobby-net'
import { openNet } from '../shared/open-mp'
import { QUEUE_KIND, QUEUE_TENT, CRU_QUEUE_UI as T, decodeGo, goFor, matchUrl, queueAsked, type CruTicket } from './crucible-queue'
import { matchCode } from './crucible-match'

const POLL_MS = 1_500
const GUEST_KEY = 'ather:cru-guest'
function guestId(): string {
  try {
    let g = sessionStorage.getItem(GUEST_KEY)
    if (!g) { g = Array.from(crypto.getRandomValues(new Uint8Array(12)), b => (b % 36).toString(36)).join(''); sessionStorage.setItem(GUEST_KEY, g) }
    return g
  } catch { return 'tab' + Math.random().toString(36).slice(2, 14) }
}
async function post(body: Record<string, unknown>): Promise<CruTicket | null> {
  try {
    const r = await fetch('/api/crucible/queue', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ guest: guestId(), ...body }) })
    return r.ok ? (await r.json()) as CruTicket : null
  } catch { return null }
}

/** read-only probe for the prod check (scripts/m493-queue-check.mts) */
type Probe = { queued: boolean; ticket: CruTicket | null; lobby: number; host: boolean; going: string | null }
const probe: Probe = { queued: false, ticket: null, lobby: 0, host: false, going: null }

export function CrucibleQueue() {
  const [on] = useState(() => typeof location !== 'undefined' && queueAsked(location.search) && !matchCode(location.search))
  return on ? <QueuePanel /> : null
}

function QueuePanel() {
  const [queued, setQueued] = useState(false)
  const [ticket, setTicket] = useState<CruTicket | null>(null)
  const [going, setGoing] = useState<string | null>(null)
  const lobby = useFairLobby(QUEUE_TENT, null, queued)
  const inChord = lobby.list.length >= 2
  const takers = useMemo(() => (inChord ? lobby.list.filter(p => p.ready).map(p => p.id) : []), [inChord, lobby.list])
  // who posts: a solo for itself; in a chord only the lobby host, for every ready mate (one unit; nobody else asks the line)
  const size = inChord ? takers.length : queued ? 1 : 0
  const poster = inChord ? lobby.isHost && size > 0 : queued
  const sizeRef = useRef(size); sizeRef.current = size
  const takersRef = useRef(takers); takersRef.current = takers

  const walk = (url: string) => { if (probe.going) return; probe.going = url; setGoing(url); setTimeout(() => window.location.assign(url), 600) }

  useEffect(() => {
    if (!poster || going) return
    let stop = false, timer: ReturnType<typeof setTimeout>
    const poll = async () => {
      const t = await post({ op: 'join', size: sizeRef.current })
      if (stop) return
      if (t) { setTicket(t); probe.ticket = t }
      if (t?.state === 'matched') {
        if (!inChord) { walk(matchUrl(t.code, t.sqs[0], 0, t.squads)); return }
        const ids = takersRef.current, go = goFor(t.code, ids, t.sqs), net = openNet()
        for (let i = 0; i < 3; i++) setTimeout(() => net?.relay(QUEUE_KIND, go), i * 250)   // said three times: a dropped word costs a match
        const me = ids.indexOf(lobby.me)
        if (me >= 0) walk(matchUrl(t.code, t.sqs[me], me, t.squads))
        else void post({ op: 'leave' })   // the host queued for its mates only: let the match go
        return
      }
      timer = setTimeout(poll, POLL_MS)
    }
    timer = setTimeout(poll, 0)
    return () => { stop = true; clearTimeout(timer) }
  }, [poster, inChord, going])   // eslint-disable-line react-hooks/exhaustive-deps

  // a chordmate: hear the host's 'go'
  useEffect(() => {
    const net = openNet(); if (!net || !queued) return
    return net.onRelay(m => {
      if (m.kind !== QUEUE_KIND) return
      const g = decodeGo(m.data); if (!g) return
      const sq = g.at[net.self]; if (sq === undefined) return
      walk(matchUrl(g.code, sq, Object.keys(g.at).indexOf(net.self)))
    })
  }, [queued, lobby.me])   // eslint-disable-line react-hooks/exhaustive-deps

  const leave = () => { setQueued(false); setTicket(null); probe.ticket = null; void post({ op: 'leave' }) }
  useEffect(() => { if (!poster && ticket) { setTicket(null); void post({ op: 'leave' }) } }, [poster])   // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { probe.queued = queued; probe.lobby = lobby.list.length; probe.host = lobby.isHost }, [queued, lobby.list.length, lobby.isHost])
  useEffect(() => { (window as unknown as { __cruQueue?: () => Probe }).__cruQueue = () => ({ ...probe }) }, [])

  const t = ticket?.state === 'waiting' ? ticket : null
  const secs = t ? Math.max(0, Math.ceil((t.waitMs - t.waited) / 1000)) : null
  return (
    <div data-cru-queue style={{ position: 'absolute', top: 64, left: '50%', transform: 'translateX(-50%)', zIndex: 30, padding: '10px 14px', borderRadius: 8,
      background: 'rgba(20,16,12,0.82)', color: '#f1e6d2', font: '14px system-ui, sans-serif', textAlign: 'center', minWidth: 240 }}>
      {going ? <div>{T.going}</div>
        : !queued ? <button data-cru-queue-go onClick={() => setQueued(true)} style={{ padding: '6px 12px', cursor: 'pointer' }}>{T.queue}</button>
        : <>
            <div>{inChord && !lobby.isHost ? T.chordWait : T.waiting}</div>
            {inChord && <div style={{ opacity: 0.8 }}>{T.chord.replace('{n}', String(takers.length))}</div>}
            {t && <div style={{ opacity: 0.8 }}>{T.inLine.replace('{n}', String(t.inLine))}</div>}
            {secs !== null && <div style={{ opacity: 0.8 }}>{T.fill.replace('{s}', String(secs))}</div>}
            <button data-cru-queue-leave onClick={leave} style={{ marginTop: 6, padding: '4px 10px', cursor: 'pointer' }}>{T.leave}</button>
          </>}
    </div>
  )
}
