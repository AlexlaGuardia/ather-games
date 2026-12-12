// M543 s2 table chat. run: npx tsx src/app/magii/lib/table-chat.test.ts
import { readFileSync } from 'node:fs'
import { existsSync } from 'node:fs'
import { CHAT_PHRASES, CHAT_EMOTES, CHAT_MUTE, EMOTE_SOUND, EMOTE_SLOTS, chatText, emoteOf, emoteSoundUrl, emoteStrip, freshBubbles, bubbleVisible, readMuted, writeMuted, MUTE_KEY, isEmoteId } from './table-chat'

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

// ── M560 s4 spirit emotes: the 8 approved slots, a strip each, Alex's picked sound (levelled copy) or silent ──
check('eight emotes in the approved order', CHAT_EMOTES.map(e => e.slot).join() === 'happy,laugh,sad,angry,wow,gg,thanks,oops')
check('emote ids', CHAT_EMOTES.every(e => isEmoteId(e.id) && e.id === `em:${e.slot}`) && !isEmoteId('G1') && !isEmoteId('e1') && !isEmoteId('em:hello'))
check('emotes carry no words on the wire (drawn from the id)', CHAT_EMOTES.every(e => chatText(e.id) === ''))
// M560 s5: the emote words are lark 12-11n, SIGNED by Alex (Magii e4a8bc0): MAIN = chip word, ALT = tooltip/aria
const n11 = readFileSync('/root/athernyx/CANON/game/shimmer-lines-batch-2026-12-11n.md', 'utf8')
check('12-11n is signed', /^\*\*SIGNED by Alex/.test(n11))
const emRows = new Map<string, string[]>()
for (const line of n11.split('\n')) {
  const cells = line.split('|').slice(1, -1).map(c => c.trim().replace(/^`|`$/g, ''))
  if (cells.length === 5 && cells[0].startsWith('table.emote.')) emRows.set(cells[0].slice('table.emote.'.length), cells)
}
check('eight emote rows in 12-11n', emRows.size === 8, String(emRows.size))
for (const e of CHAT_EMOTES) {
  const r = emRows.get(e.slot)
  check(`${e.slot} MAIN verbatim`, !!r && r[3] === e.label, `${e.label} vs ${r?.[3]}`)
  check(`${e.slot} ALT verbatim`, !!r && r[4] === e.tip, `${e.tip} vs ${r?.[4]}`)
  check(`${e.slot} peak frame inside the strip, not the rest pose`, e.peak > 0 && e.peak < 12, String(e.peak))
}
for (const s of EMOTE_SLOTS) for (const px of [40, 80] as const) check(`strip ${s}-${px} on disk`, existsSync(`public${emoteStrip(s, px)}`))
check('Alex picks wired (M561 12-11 night)', EMOTE_SOUND.happy === 'happy-2' && EMOTE_SOUND.laugh === 'laugh-1' && EMOTE_SOUND.sad === 'sad-3' && EMOTE_SOUND.angry === 'angry-1' && EMOTE_SOUND.wow === 'wow-2')
check('unpicked slots silent', emoteSoundUrl('gg') === null && emoteSoundUrl('thanks') === null && emoteSoundUrl('oops') === null)
for (const s of EMOTE_SLOTS) { const u = emoteSoundUrl(s); if (u) check(`${s} sound is a levelled copy on disk`, u.includes('/sfx/level/') && existsSync(`public${u}`), u) }
check('emoteOf', emoteOf('em:wow')?.slot === 'wow' && emoteOf('G1') === null && emoteOf(7) === null)

// ── the wire: only known ids show, never raw text ──
check('known id', chatText('G4') === 'Good game.' && chatText('em:gg') === '' && chatText('e6') === null)
check('unknown id shows nothing', chatText('G99') === null && chatText('hello there') === null && chatText(3) === null && chatText(undefined) === null)

// ── live vs history ──
const log = [
  { seq: 1, seat: 1, move: { kind: 'draw-deck' } },
  { seq: 2, seat: 1, move: { kind: 'chat', say: 'G1' } },
  { seq: 3, seat: 2, move: { kind: 'chat', say: 'free text injection' } },
  { seq: 4, seat: 0, move: { kind: 'chat', say: 'em:happy' } },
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
