'use client'

// ── M543 s2 MAGI TABLE CHAT: the tray, the bubbles by each seat, the per-device mute ─────────────────────────────
// Words + rules: lib/table-chat.ts (lark 12-10d section G, signed). Solo, your line shows at once; at a networked table
// it is sent as a 'chat' move and shows on the echo, like every move (lib/table.ts). The button sits in the table's
// top-right corner, clear of the hand and the draw pile; it is placed off the live table's box, so the phone table and
// the desktop board both get it with no change to either.

import { useCallback, useEffect, useRef, useState } from 'react'
import {
  CHAT, CHAT_EMOTES, CHAT_MUTE, CHAT_PHRASES, EMOTE_STRIP, bubbleVisible, chatText, emoteOf, emoteSoundUrl, emoteStrip,
  freshBubbles, readMuted, writeMuted, type Bubble, type ChatStamp, type EmoteSlot,
} from './lib/table-chat'
import { getMagiiAudio } from './lib/audio'

// M560 s4: a spirit emote = one frame of its strip (the 80 px art drawn at `px`, crisp on a phone), or its loop playing.
// s5: a still emote shows its PEAK frame (the pose that carries the feeling, not the rest pose); a tray chip plays the
// loop while hovered / pressed (.m560-chip CSS below). `rim` = a soft dark edge so a pale spirit separates from cream.
function EmoteArt({ slot, px, play, frame = 0, rim }: { slot: EmoteSlot; px: number; play?: boolean; frame?: number; rim?: boolean }) {
  const { frames, fps } = EMOTE_STRIP
  return (
    <span aria-hidden data-emote-art={slot} data-playing={play ? '1' : undefined} data-frame={play ? undefined : frame}
      className="block shrink-0"
      style={{
        width: px, height: px, backgroundImage: `url(${emoteStrip(slot, 80)})`, backgroundRepeat: 'no-repeat',
        backgroundSize: `${px * frames}px ${px}px`, backgroundPosition: `-${px * frame}px 0`,
        ['--emote-run' as string]: `-${px * frames}px`, ['--emote-dur' as string]: `${frames / fps}s`,
        ...(rim ? { filter: 'drop-shadow(0 0 0.8px rgba(74,46,22,0.95)) drop-shadow(0 0 2px rgba(74,46,22,0.5))' } : {}),
        ...(play ? { animation: `m560-emote ${frames / fps}s steps(${frames}) 0s ${CHAT_EMOTE_LOOPS}` } : {}),
      }} />
  )
}
/** M560 s5: the bubble's backing disc behind the spirit (a warm tan, so the pale spirits lift off the cream) */
const EMOTE_DISC = 'radial-gradient(circle at 50% 45%, #dcc79f 0%, #cdb184 70%, #c4a676 100%)'
/** how many times the loop plays in a bubble (the bubble lasts CHAT.BUBBLE_MS) */
const CHAT_EMOTE_LOOPS = 3

interface Props {
  mySeat: number
  /** networked: the relayed moves, the replay high-water mark and the deal's generation. null = solo. */
  net: { moves: readonly ChatStamp[]; historySeq: number; gen: number } | null
  /** networked: send the line as a move. Solo: never called. */
  sendChat: (id: string) => void
}

type Live = Bubble & { born: number }
type Box = { left: number; top: number; right: number; bottom: number }

const boxOf = (sel: string): Box | null => {
  const el = document.querySelector(sel)
  if (!el) return null
  const r = el.getBoundingClientRect()
  return r.width || r.height ? { left: r.left, top: r.top, right: r.right, bottom: r.bottom } : null
}
const seatBox = (seat: number, mySeat: number) => seat === mySeat
  ? boxOf('[data-testid="magii-my-discard"]')
  : boxOf(`[data-testid="m376-seat-discard"][data-seat="${seat}"]`)

export function TableChat({ mySeat, net, sendChat }: Props) {
  const [open, setOpen] = useState(false)
  const [muted, setMuted] = useState(false)
  const [live, setLive] = useState<Live[]>([])
  const [now, setNow] = useState(0)
  const [btn, setBtn] = useState<{ left: number; top: number; phone: boolean } | null>(null)
  const lastSent = useRef(0)
  const sounds = useRef<string[]>([])
  const view = useRef({ mySeat, muted })
  view.current = { mySeat, muted }

  useEffect(() => { setMuted(readMuted(window.localStorage)) }, [])

  const raise = useCallback((bs: Bubble[]) => {
    if (!bs.length) return
    const t = performance.now()
    // M560 s4: an emote that SHOWS plays its sound (the chat mute hides + silences others; the tavern mute silences all)
    for (const b of bs) {
      const em = emoteOf(b.id), url = em && emoteSoundUrl(em.slot)
      if (url && bubbleVisible(b.seat, view.current.mySeat, view.current.muted) && getMagiiAudio().playUrl(url)) sounds.current = [...sounds.current, url].slice(-8)
    }
    setLive(prev => [...prev.filter(p => !bs.some(b => b.seat === p.seat)), ...bs.map(b => ({ ...b, born: t }))])
  }, [])

  // networked: only the lines that arrive LIVE raise a bubble; the welcome replay and a reconnect are history
  const seen = useRef<{ gen: number; seq: number } | null>(null)
  useEffect(() => {
    if (!net) { seen.current = null; return }
    if (!seen.current || seen.current.gen !== net.gen) seen.current = { gen: net.gen, seq: 0 }
    const { bubbles, seen: hi } = freshBubbles(net.moves, Math.max(seen.current.seq, net.historySeq))
    seen.current.seq = hi
    raise(bubbles)
  }, [net, raise])

  // the clock that ages bubbles out and keeps the button on the table's corner
  useEffect(() => {
    const tick = () => {
      setNow(performance.now())
      const t = boxOf('.magii-table')
      const phone = window.innerWidth < 768
      setBtn(t ? { left: t.right - (phone ? 100 : 54), top: t.top + (phone ? 12 : 14), phone } : null)
      setLive(prev => { const keep = prev.filter(b => performance.now() - b.born < CHAT.BUBBLE_MS); return keep.length === prev.length ? prev : keep })
    }
    tick()
    const id = setInterval(tick, 200)
    return () => clearInterval(id)
  }, [])

  const say = (id: string) => {
    const t = performance.now()
    if (t - lastSent.current < CHAT.COOLDOWN_MS || chatText(id) === null) return
    lastSent.current = t
    setOpen(false)
    if (net) sendChat(id)
    else raise([{ seat: mySeat, id, text: chatText(id)!, key: Math.round(t) }])
  }
  const toggleMute = () => setMuted(m => { writeMuted(window.localStorage, !m); return !m })

  const shown = live.filter(b => bubbleVisible(b.seat, mySeat, muted))
  // a probe for the m543 chat check (what is on screen, and the mute), never saved
  useEffect(() => {
    (window as unknown as { __magiChat?: unknown }).__magiChat = { muted, mySeat, shown: shown.map(b => ({ seat: b.seat, id: b.id })), sounds: sounds.current, live: live.map(b => ({ seat: b.seat, id: b.id })) }
  })

  if (!btn) return null
  const cool = now - lastSent.current < CHAT.COOLDOWN_MS

  return (
    <>
      <style>{'@keyframes m560-emote { from { background-position: 0 0 } to { background-position: var(--emote-run) 0 } }'
        + ' .m560-chip:hover [data-emote-art], .m560-chip:active [data-emote-art] { animation: m560-emote var(--emote-dur) steps(12) 0s infinite }'}</style>
      <button type="button" onClick={() => setOpen(o => !o)} aria-label="Table chat" aria-expanded={open}
        data-testid="m543-chat" data-muted={muted ? '1' : undefined}
        className="fixed z-[60] w-10 h-10 rounded-md bg-black/40 border border-white/10 hover:border-gold/40 flex items-center justify-center"
        style={{ left: btn.left, top: btn.top }}>
        <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" className="text-text-dim" aria-hidden>
          <path d="M4 5h16v10H9l-4 4v-4H4z" strokeLinejoin="round" />
          {muted && <path d="M3 3l18 18" strokeLinecap="round" className="text-gold/80" />}
        </svg>
      </button>

      {open && (
        <div data-testid="m543-chat-tray" onPointerDown={e => e.stopPropagation()}
          className="fixed z-[61] w-[236px] rounded-lg bg-[#13111d]/95 backdrop-blur-sm border border-white/10 p-2.5 flex flex-col gap-2 shadow-xl"
          style={{ left: Math.max(8, btn.left + 40 - 236), top: btn.top + 46 }}>
          <div className="grid grid-cols-2 gap-1">
            {CHAT_PHRASES.map(p => (
              <button key={p.id} type="button" data-chat-say={p.id} disabled={cool} onClick={() => say(p.id)}
                className="text-left text-[11px] leading-tight font-display text-text-dim px-2 py-1.5 rounded bg-white/[0.04] hover:bg-white/[0.09] disabled:opacity-40">
                {p.text}
              </button>
            ))}
          </div>
          <div className="grid grid-cols-4 gap-1" data-testid="m560-emote-row">
            {CHAT_EMOTES.map(e => (
              <button key={e.id} type="button" data-chat-say={e.id} aria-label={e.tip} title={e.tip} disabled={cool} onClick={() => say(e.id)}
                className="m560-chip pt-0.5 pb-1 rounded bg-[#f3e6c8]/[0.10] hover:bg-[#f3e6c8]/[0.18] flex flex-col items-center disabled:opacity-40">
                <EmoteArt slot={e.slot} px={38} frame={e.peak} />
                <span aria-hidden data-emote-word={e.slot} className="text-[10px] leading-none font-display text-text-dim whitespace-nowrap">{e.label}</span>
              </button>
            ))}
          </div>
          <button type="button" onClick={toggleMute} data-testid="m543-chat-mute" aria-pressed={muted}
            className="flex items-center justify-between gap-2 text-left px-1.5 pt-1.5 border-t border-white/10">
            <span className="flex flex-col">
              <span className="text-[12px] font-display text-text-dim">{CHAT_MUTE.label}</span>
              <span className="text-[10px] text-text-faint/70">{CHAT_MUTE.sub}</span>
            </span>
            <span className={`shrink-0 w-8 h-[18px] rounded-full relative transition-colors ${muted ? 'bg-gold/70' : 'bg-white/15'}`}>
              <span className={`absolute top-[2px] w-[14px] h-[14px] rounded-full bg-[#13111d] transition-all ${muted ? 'left-[16px]' : 'left-[2px]'}`} />
            </span>
          </button>
          {muted && <span className="text-[10px] font-display text-gold/70 px-1.5" data-testid="m543-chat-muted-note">{CHAT_MUTE.on}</span>}
        </div>
      )}

      {shown.map(b => {
        const box = seatBox(b.seat, mySeat)
        if (!box) return null
        const age = now - b.born
        const fade = Math.max(0, Math.min(1, (CHAT.BUBBLE_MS - age) / CHAT.FADE_MS))
        const cx = Math.max(70, Math.min(window.innerWidth - 70, (box.left + box.right) / 2))
        const top = Math.max(6, box.top - 10)
        const em = emoteOf(b.id)
        return (
          <div key={`${b.seat}:${b.key}`} data-testid="m543-chat-bubble" data-seat={b.seat} data-say={b.id} role="status" aria-label={em?.tip}
            className="fixed z-[55] pointer-events-none"
            style={{ left: cx, top, transform: 'translate(-50%, -100%)', opacity: fade, transition: 'opacity 150ms linear' }}>
            <div className={`relative rounded-xl bg-[#f3e6c8] text-[#2a1d10] shadow-lg border border-[#d4a843]/60 ${em ? 'px-1.5 pt-1.5 pb-2.5' : 'px-3 py-1.5 text-[12px] font-display max-w-[180px] text-center leading-snug'}`}>
              {em ? (
                <span className="flex flex-col items-center gap-0.5" data-emote-bubble={em.slot}>
                  <span className="block rounded-full p-0.5" style={{ background: EMOTE_DISC }} data-emote-disc>
                    <EmoteArt slot={em.slot} px={40} play rim />
                  </span>
                  <span aria-hidden data-emote-word={em.slot} className="text-[10px] leading-none font-display text-[#5a3f22] whitespace-nowrap">{em.label}</span>
                </span>
              ) : b.text}
              <span className="absolute left-1/2 -bottom-[6px] -translate-x-1/2 w-3 h-3 rotate-45 bg-[#f3e6c8] border-r border-b border-[#d4a843]/60" />
            </div>
          </div>
        )
      })}
    </>
  )
}
