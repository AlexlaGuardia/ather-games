// M543 s2 table chat. run: npx tsx src/app/magii/lib/table-chat.test.ts
import { readFileSync } from 'node:fs'
import { CHAT_PHRASES, CHAT_EMOJI, CHAT_MUTE, chatText, freshBubbles, bubbleVisible, readMuted, writeMuted, MUTE_KEY, isEmojiId } from './table-chat'

let fail = 0
const check = (m: string, c: boolean, d = '') => { if (!c) { fail++; console.log(`FAIL ${m} ${d}`) } }

// ── the words are the SIGNED canon, verbatim (lark 12-10d section G, Alex signed all MAIN, athernyx a269611) ──
const canon = readFileSync('/root/athernyx/CANON/game/shimmer-lines-batch-2026-12-10d.md', 'utf8')
const g = canon.slice(canon.indexOf('## G. M543 s2 Magi table chat'), canon.indexOf('## Counts and notes'))
check('canon section G found', g.length > 200)
const rows = new Map<string, string[]>()
for (const line of g.split('\n')) {
  const cells = line.split('|').slice(1, -1).map(c => c.trim())
  if (cells.length === 4) rows.set(cells[0], cells)
}
check('ten phrase rows in G', CHAT_PHRASES.length === 10, String(CHAT_PHRASES.length))
for (const p of CHAT_PHRASES) {
  const r = rows.get(p.id)
  check(`${p.id} is G MAIN verbatim`, !!r && r[2] === p.text, `${p.text} vs ${r?.[2]}`)
}
const mute = new Map<string, string>()
for (const line of g.split('\n')) {
  const cells = line.split('|').slice(1, -1).map(c => c.trim())
  if (cells.length === 3) mute.set(cells[0], cells[1])
}
check('mute label verbatim', mute.get('label') === CHAT_MUTE.label, mute.get('label'))
check('mute sub-line verbatim', mute.get('sub-line') === CHAT_MUTE.sub, mute.get('sub-line'))
check('mute on-state verbatim', mute.get('state, on') === CHAT_MUTE.on, mute.get('state, on'))
check('no em dash or semicolon in any line', [...CHAT_PHRASES, CHAT_MUTE.label, CHAT_MUTE.sub, CHAT_MUTE.on].every(l => !/[—;]/.test(typeof l === 'string' ? l : l.text)))

// ── emoji: a small fixed set, no letters (no new words) ──
check('emoji set small', CHAT_EMOJI.length >= 4 && CHAT_EMOJI.length <= 10)
check('emoji carry no letters', CHAT_EMOJI.every(e => !/[A-Za-z]/.test(e.text)))
check('emoji ids', CHAT_EMOJI.every(e => isEmojiId(e.id)) && !isEmojiId('G1') && !isEmojiId('e99'))

// ── the wire: only known ids show, never raw text ──
check('known id', chatText('G4') === 'Good game.' && chatText('e6') === '👏')
check('unknown id shows nothing', chatText('G99') === null && chatText('hello there') === null && chatText(3) === null && chatText(undefined) === null)

// ── live vs history ──
const log = [
  { seq: 1, seat: 1, move: { kind: 'draw-deck' } },
  { seq: 2, seat: 1, move: { kind: 'chat', say: 'G1' } },
  { seq: 3, seat: 2, move: { kind: 'chat', say: 'free text injection' } },
  { seq: 4, seat: 0, move: { kind: 'chat', say: 'e2' } },
  { seq: 5, seat: 1, move: { kind: 'chat', say: 'G4' } },
]
const all = freshBubbles(log, 0)
check('new high-water', all.seen === 5)
check('latest line per seat wins', all.bubbles.find(b => b.seat === 1)?.text === 'Good game.')
check('unknown says dropped', !all.bubbles.some(b => b.seat === 2))
check('two seats talking', all.bubbles.length === 2, JSON.stringify(all.bubbles))
const hist = freshBubbles(log, 5)
check('replayed history raises nothing', hist.bubbles.length === 0 && hist.seen === 5)
const part = freshBubbles(log, 4)
check('only the live tail', part.bubbles.length === 1 && part.bubbles[0].key === 5)

// ── mute ──
check('muted hides others', !bubbleVisible(1, 0, true) && bubbleVisible(1, 0, false))
check('muted never hides your own', bubbleVisible(2, 2, true))
const mem = new Map<string, string>()
const store = { getItem: (k: string) => mem.get(k) ?? null, setItem: (k: string, v: string) => void mem.set(k, v), removeItem: (k: string) => void mem.delete(k) }
check('default unmuted', readMuted(store) === false)
writeMuted(store, true)
check('mute persists', readMuted(store) === true && mem.get(MUTE_KEY) === '1')
writeMuted(store, false)
check('unmute clears', readMuted(store) === false && !mem.has(MUTE_KEY))
check('blocked storage = unmuted, no throw', readMuted({ getItem: () => { throw new Error('blocked') } }) === false)

console.log(fail ? `${fail} FAILED` : 'table-chat: all pass')
process.exit(fail ? 1 : 0)
