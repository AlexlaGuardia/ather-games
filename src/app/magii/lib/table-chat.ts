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

// ── M560 s4 SPIRIT EMOTES (Alex 12-11): the phone emoji row is replaced by our own spirits, one short loop each ──
// Set ruled by Magii 6a55a98 + confirmed by Alex 8becf87; motions approved by Alex 12-11 (M560 s3, 2797f4a8).
// Strips: public/open/spirits/emotes/<slot>-40.png / -80.png, 12 frames at 12 fps, square frames side by side.
// The wire id is 'em:<slot>' (new ids: an older client holds none of them and shows nothing).
// M560 s5: the words are lark batch 12-11n, SIGNED by Alex (Magii e4a8bc0), verbatim: `label` = MAIN (the small word
// under the spirit, keys table.emote.<slot>), `tip` = ALT (tooltip + aria-label). table-chat.test.ts reads the canon file.
export type EmoteSlot = 'happy' | 'laugh' | 'sad' | 'angry' | 'wow' | 'gg' | 'thanks' | 'oops'
export interface ChatEmote { id: string; slot: EmoteSlot; label: string; tip: string; peak: number }
export const EMOTE_SLOTS: readonly EmoteSlot[] = ['happy', 'laugh', 'sad', 'angry', 'wow', 'gg', 'thanks', 'oops']
const EMOTE_WORDS: Record<EmoteSlot, { label: string; tip: string }> = {
  happy: { label: 'happy', tip: 'Manalotl is happy' },
  laugh: { label: 'haha', tip: 'Croakling laughs' },
  sad: { label: 'aw', tip: 'Lepara is sad' },
  angry: { label: 'hmph', tip: 'Noctyx is cross' },
  wow: { label: 'wow', tip: 'Athowl is amazed' },
  gg: { label: 'good game', tip: 'Vulnyx says well played' },
  thanks: { label: 'thank you', tip: 'Shellmere says thanks' },
  oops: { label: 'oops', tip: 'Dewbear says oops' },
}
/** M560 s5: the strip frame that carries the feeling (the peak pose, picked by eye), shown still on a tray chip. */
export const EMOTE_PEAK: Record<EmoteSlot, number> = { happy: 3, laugh: 3, sad: 6, angry: 6, wow: 2, gg: 7, thanks: 6, oops: 4 }
export const CHAT_EMOTES: readonly ChatEmote[] = EMOTE_SLOTS.map(slot => ({ id: `em:${slot}`, slot, ...EMOTE_WORDS[slot], peak: EMOTE_PEAK[slot] }))
export const EMOTE_STRIP = { frames: 12, fps: 12 } as const
export const emoteStrip = (slot: EmoteSlot, px: 40 | 80) => `/open/spirits/emotes/${slot}-${px}.png`

/**
 * The sound each emote plays: Alex's pick by ear (M561, 12-11 night), the LEVELLED copy (sfx/level/, -16 LUFS,
 * tools/art/magii/m560_level_sfx.py levels every take). null = not picked yet, the emote plays silent.
 * Dropping a pick in is this one line: every take already has its levelled copy.
 */
export const EMOTE_SOUND: Record<EmoteSlot, string | null> = {
  happy: 'happy-2',
  laugh: 'laugh-1',
  sad: 'sad-3',
  angry: 'angry-1',
  wow: 'wow-2',
  gg: null,
  thanks: null,
  oops: null,
}
export const emoteSoundUrl = (slot: EmoteSlot): string | null =>
  EMOTE_SOUND[slot] ? `/open/spirits/emotes/sfx/level/${EMOTE_SOUND[slot]}.mp3` : null

const EMOTE_BY_ID = new Map(CHAT_EMOTES.map(e => [e.id, e]))
/** The emote for a wire id, or null. */
export const emoteOf = (id: unknown): ChatEmote | null => typeof id === 'string' ? EMOTE_BY_ID.get(id) ?? null : null
export const isEmoteId = (id: string) => EMOTE_BY_ID.has(id)

/** The mute toggle (section G, MAIN). */
export const CHAT_MUTE = {
  label: 'Mute chat',
  sub: "stops the other players' phrases from showing",
  on: 'Chat muted.',
} as const

const BY_ID = new Map(CHAT_PHRASES.map(l => [l.id, l]))

/**
 * The text for a wire id, or null for anything this client does not hold (an old or a hostile client).
 * An emote is known and drawn as its spirit (+ its word, see CHAT_EMOTES): its text is ''.
 */
export function chatText(id: unknown): string | null {
  if (typeof id !== 'string') return null
  if (EMOTE_BY_ID.has(id)) return ''
  return BY_ID.get(id)?.text ?? null
}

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
