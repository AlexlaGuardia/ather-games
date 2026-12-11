// ── M543 s2 MAGI TABLE CHAT (Alex 12-10 eve) ─────────────────────────────────────────────────────────────────────
//
// A player at the card table says a SET phrase or an emoji; it shows as a bubble by their seat for a few seconds.
// Never typed text: the wire carries an id ('G3', 'e2'), and a client only ever shows the text it already holds for
// that id, so nothing a stranger sends can put words on your screen.
//
// Words: lark batch 12-10d section G, signed by Alex (athernyx a269611, all MAIN), used verbatim. table-chat.test.ts
// reads the canon file and fails if a line here drifts from it. The regulars (bots) stay silent: section G keys every
// phrase to the player's own tray, and gives the regulars no lines.
//
// Networked tables: a chat line rides the existing table channel as a move of kind 'chat' (the shimmer-server relays
// moves as opaque blobs; reduceMove already skips a kind it does not know), so there is no new server system.
// The mute is per device (localStorage), and it hides OTHER players' bubbles only; your own always shows.

export interface ChatLine { id: string; text: string }

/** Section G, MAIN column, G1..G10 in order. */
export const CHAT_PHRASES: readonly ChatLine[] = [
  { id: 'G1', text: 'Evening. Deal me in.' },
  { id: 'G2', text: 'Hello, table.' },
  { id: 'G3', text: 'Nicely played.' },
  { id: 'G4', text: 'Good game.' },
  { id: 'G5', text: 'One moment.' },
  { id: 'G6', text: 'Oops. That was not the plan.' },
  { id: 'G7', text: 'One more hand?' },
  { id: 'G8', text: 'Ouch. Well played.' },
  { id: 'G9', text: 'Bold. I like it.' },
  { id: 'G10', text: "Thanks for the game. I'll go now." },
]

/** A small fixed set for a warm tavern table: faces, a wave, a clap, a candle, a sparkle. No words. */
export const CHAT_EMOJI: readonly ChatLine[] = [
  { id: 'e1', text: '👋' },
  { id: 'e2', text: '🙂' },
  { id: 'e3', text: '😄' },
  { id: 'e4', text: '😮' },
  { id: 'e5', text: '😅' },
  { id: 'e6', text: '👏' },
  { id: 'e7', text: '✨' },
  { id: 'e8', text: '🕯️' },
]

/** The mute toggle (section G, MAIN). */
export const CHAT_MUTE = {
  label: 'Mute chat',
  sub: "stops the other players' phrases from showing",
  on: 'Chat muted.',
} as const

const BY_ID = new Map([...CHAT_PHRASES, ...CHAT_EMOJI].map(l => [l.id, l]))

/** The text for a wire id, or null for anything this client does not hold (an old or a hostile client). */
export function chatText(id: unknown): string | null {
  return typeof id === 'string' ? BY_ID.get(id)?.text ?? null : null
}
export const isEmojiId = (id: string) => /^e\d+$/.test(id) && BY_ID.has(id)

export const CHAT = {
  /** how long a bubble stays up, the fade included */
  BUBBLE_MS: 3600,
  /** the fade at the end of it */
  FADE_MS: 700,
  /** the least gap between two of your own lines (the relay log is shared; keep it calm) */
  COOLDOWN_MS: 1500,
} as const

export const MUTE_KEY = 'ather:magii:chat-muted'

export function readMuted(store: Pick<Storage, 'getItem'> | null): boolean {
  try { return store?.getItem(MUTE_KEY) === '1' } catch { return false }
}
export function writeMuted(store: Pick<Storage, 'setItem' | 'removeItem'> | null, on: boolean): void {
  try { if (on) store?.setItem(MUTE_KEY, '1'); else store?.removeItem(MUTE_KEY) } catch { /* private mode: the mute lasts this visit */ }
}

/** Whether a bubble from `seat` shows for the player in `mySeat`. Muted hides everyone but you. */
export function bubbleVisible(seat: number, mySeat: number, muted: boolean): boolean {
  return seat === mySeat || !muted
}

export interface ChatStamp { seq: number; seat: number; move: { kind: string; say?: unknown } }
export interface Bubble { seat: number; id: string; text: string; key: number }

/**
 * The bubbles to raise from a move log, given the last seq already looked at. A chat move at or below `seenSeq` is
 * history (a replay on join or reconnect) and never raises a bubble; only the moves that arrive live do. Returns the
 * new high-water mark too. Latest line per seat wins.
 */
export function freshBubbles(moves: readonly ChatStamp[], seenSeq: number): { bubbles: Bubble[]; seen: number } {
  const bySeat = new Map<number, Bubble>()
  let seen = seenSeq
  for (const m of moves) {
    if (m.seq <= seenSeq) continue
    seen = Math.max(seen, m.seq)
    if (m.move.kind !== 'chat') continue
    const text = chatText(m.move.say)
    if (text === null) continue
    bySeat.set(m.seat, { seat: m.seat, id: m.move.say as string, text, key: m.seq })
  }
  return { bubbles: [...bySeat.values()], seen }
}
