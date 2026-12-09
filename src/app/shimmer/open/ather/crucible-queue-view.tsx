'use client'
// ── BETA M493 s7 / s7b: the Crucible QUEUE (rules: crucible-queue.ts + crucible-invite.ts). Behind ?crucibleq=1 only (every keeper).
// s7b (Alex 12-08): the Crucible is queued FROM THE SHIP. Two pieces:
//   (M520 s1: the ship's card is now crucible-lobby.tsx, the chord lobby in the Crucible dressing; was CrucibleShipQueue:) the ship's Season Crucible card (business/shop-panel.tsx › ShipMenu, at Franky): Invite your chord (every
//                      chordmate the roster lists, any zone), see who is coming, Queue = host + the ones who said yes as ONE unit
//                      (alone = a solo). Polls POST /api/crucible/queue (Magi's quick-client shape) until matched, then walks into
//                      s6's match room (matchUrl).
//   CrucibleQueue      every open-world page (ather + continent): a chordmate's invite prompt (Join / Not now); once the host's
//                      unit is matched it walks in with the host's code and squad. (s7's same-zone Fair-lobby panel is gone.)
// Graybox: plain placeholder words (CRU_QUEUE_UI / CRU_INVITE_UI, @lark).
import { useEffect, useRef, useState } from 'react'
import { useChordBox } from '../shared/chord'
import { CRU_QUEUE_UI as T, matchUrl, queueAsked, type CruTicket } from './crucible-queue'
import { CRU_INVITE_UI as I, type HostView, type InviteView } from './crucible-invite'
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
export async function post<R>(body: Record<string, unknown>): Promise<R | null> {
  try {
    const r = await fetch('/api/crucible/queue', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ guest: guestId(), ...body }) })
    return r.ok ? (await r.json()) as R : null
  } catch { return null }
}
const flagOn = () => typeof location !== 'undefined' && queueAsked(location.search) && !matchCode(location.search)

/** read-only probe for the prod check (scripts/m493-queue-check.mts) */
export type Probe = { queued: boolean; ticket: CruTicket | null; party: HostView | null; invite: InviteView | null; mates: number; going: string | null }
export const probe: Probe = { queued: false, ticket: null, party: null, invite: null, mates: 0, going: null }
export const expose = () => { if (typeof window !== 'undefined') (window as unknown as { __cruQueue?: () => Probe }).__cruQueue = () => ({ ...probe }) }
export function walk(url: string, set: (u: string) => void) { if (probe.going) return; probe.going = url; set(url); setTimeout(() => window.location.assign(url), 600) }

const box: React.CSSProperties = { borderRadius: 8, padding: '6px 12px', cursor: 'pointer' }

// ── the ship's card: M520 s1 moved it into the universal chord lobby (crucible-lobby.tsx › CrucibleDestinations / CrucibleLobby) ──

// ── a chordmate's invite prompt (every open-world page) ──
export function CrucibleQueue() {
  const [on] = useState(flagOn)
  return on ? <InvitePrompt /> : null
}

function InvitePrompt() {
  const chord = useChordBox()
  const [view, setView] = useState<InviteView | null>(null)
  const [going, setGoing] = useState<string | null>(null)
  const ids = useRef({ chord: chord.code, me: chord.me }); ids.current = { chord: chord.code, me: chord.me }
  useEffect(expose, [])
  const live = !!chord.code && !!chord.me
  useEffect(() => {
    if (!live || going) return
    let stop = false, timer: ReturnType<typeof setTimeout>
    const poll = async () => {
      const v = await post<InviteView>({ op: 'invites', ...ids.current })
      if (stop) return
      if (v) { setView(v); probe.invite = v }
      if (v?.state === 'go') { walk(matchUrl(v.code, v.sq, v.i, v.squads), setGoing); return }
      timer = setTimeout(poll, POLL_MS)
    }
    timer = setTimeout(poll, 0)
    return () => { stop = true; clearTimeout(timer) }
  }, [live, going])   // eslint-disable-line react-hooks/exhaustive-deps
  const say = async (yes: boolean) => { const v = await post<InviteView>({ op: 'answer', ...ids.current, yes }); if (v) { setView(v); probe.invite = v } }

  if (!view || (view.state !== 'asked' && view.state !== 'yes' && view.state !== 'go')) return null
  const host = view.state === 'go' ? '' : view.hostName || view.host.slice(0, 6)
  return (
    <div data-cru-invite={view.state} style={{ position: 'absolute', top: 64, left: '50%', transform: 'translateX(-50%)', zIndex: 130, padding: '10px 14px', borderRadius: 8,
      background: 'rgba(20,16,12,0.86)', color: '#f1e6d2', font: '14px system-ui, sans-serif', textAlign: 'center', minWidth: 260 }}>
      {going || view.state === 'go' ? <div>{T.going}</div>
        : view.state === 'asked' ? <>
            <div>{I.prompt.replace('{name}', host)}</div>
            <div style={{ display: 'flex', gap: 8, justifyContent: 'center', marginTop: 8 }}>
              <button data-cru-invite-yes onClick={() => say(true)} style={box}>{I.accept}</button>
              <button data-cru-invite-no onClick={() => say(false)} style={box}>{I.decline}</button>
            </div>
          </>
        : <>
            <div>{(view.queued ? I.queuedWith : I.joined).replace('{name}', host)}</div>
            <button data-cru-invite-no onClick={() => say(false)} style={{ ...box, marginTop: 6 }}>{T.leave}</button>
          </>}
    </div>
  )
}
