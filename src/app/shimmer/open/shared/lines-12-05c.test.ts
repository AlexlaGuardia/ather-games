// Run: npx tsx src/app/shimmer/open/shared/lines-12-05c.test.ts   (lark 12-05c REVISED: M432 game opening; lark 12-05e: M433 Repeater HUD)
// SIGNED by Alex 2026-12-05, all MAIN: 12-05c = athernyx 6499d21, 12-05e = athernyx 0023eda. Every MAIN cell is read from the canon
// file and matched against the string the game shows; the four retired T1 course-intro rows are gone from the code.
import { existsSync, readFileSync } from 'node:fs'
import * as L from './station-open-lines'
import * as C from './station-course-lines'
import { OPEN_LINE, OPEN_ORDER } from '../continent/station-open'
let pass = 0, fail = 0
const ok = (c: unknown, m: string) => { if (c) pass++; else { fail++; console.log('FAIL', m) } }
const F = '/root/athernyx/CANON/game/shimmer-lines-batch-2026-12-05c.md', E = '/root/athernyx/CANON/game/shimmer-lines-batch-2026-12-05e.md'
if (!existsSync(F) || !existsSync(E)) { console.log('(lark 12-05c / 12-05e not on this box: skipped)'); process.exit(0) }
const B = readFileSync(F, 'utf8'), BE = readFileSync(E, 'utf8')
ok(/^\*\*SIGNED by Alex 2026-12-05[^\n]*REVISED[^\n]*all MAIN/.test(B), '12-05c revised: signed, all MAIN')
ok(/^\*\*SIGNED/.test(BE), '12-05e: signed')
const rowOf = (md: string, key: string) => {
  const l = md.split('\n').find(x => x.startsWith(`| \`${key}\` |`))
  if (!l) throw new Error(`no row ${key}`)
  return l.split('|').slice(1, -1).map(c => c.trim())
}
const row = (key: string) => rowOf(B, key)
const ticks = (c: string) => [...c.matchAll(/`([^`]+)`/g)].map(m => m[1])
/** a spoken MAIN cell: 'VEYRA: line' / 'MOREL: line' */
const said = (key: string) => { const m = /^(VEYRA|MOREL): (.+)$/.exec(row(key)[2]); if (!m) throw new Error(`no speaker in ${key}`); return { who: m[1].toLowerCase(), line: m[2] } }

// ── the spoken lines, word for word, each on its step, with its speaker
const SPOKEN: [string, string, string][] = [['station:open-1', 'open-1', L.OPEN_1], ['station:open-2', 'open-2', L.OPEN_2], ['station:open-move-done', 'move-done', L.OPEN_MOVE_DONE],
  ['station:open-look-done', 'look-done', L.OPEN_LOOK_DONE], ['station:open-glove', 'glove', L.OPEN_GLOVE], ['station:open-hand', 'hand', L.OPEN_HAND],
  ['station:open-menu', 'menu', L.OPEN_MENU], ['station:open-exit-1', 'exit-1', L.OPEN_EXIT_1], ['station:open-exit-2', 'exit-2', L.OPEN_EXIT_2]]
// M432 s6: lark 12-09a (SIGNED 12-09, athernyx 2056657) supersedes four of these rows; their words are asserted against 12-09a in
// lines-12-09a.test.ts, so here they are only checked to still be ROWS of 12-05c (the rest stay word for word)
const SUPERSEDED_12_09A = new Set(['station:open-2', 'station:open-look-done', 'station:open-menu', 'station:open-exit-2'])
for (const [key, step, line] of SPOKEN) {
  if (SUPERSEDED_12_09A.has(key)) { ok(!!row(key), `${key}: a 12-05c row (words now 12-09a)`); continue }
  const s = said(key)
  ok(s.line === line, `${key}: MAIN "${s.line}" vs game "${line}"`)
  const o = OPEN_LINE[step as keyof typeof OPEN_LINE]
  ok(o?.line === s.line && o.who === s.who, `${key}: on step ${step}, said by ${s.who} (${JSON.stringify(o)})`)
}
ok(said('station:open-menu').who === 'morel' && L.MOREL_NAME === 'Morel', 'open-menu is MOREL')
// the signed order: open, move, look, the glove, Morel, the exit (s6: 12-09a puts harbor / repeater / exit-3 between them; the
// 12-05c steps keep their order: the full order is asserted in lines-12-09a.test.ts)
ok(OPEN_ORDER.filter(x => !['harbor', 'repeater', 'exit-3'].includes(x)).join() === 'open-1,open-2,move,move-done,look,look-done,glove,hand,menu,exit-1,exit-2,walk,done', `order ${OPEN_ORDER.join()}`)

// ── the cards (keyboard / controller)
const mv = row('station:open-move'), lk = row('station:open-look')
ok(ticks(mv[2])[0] === L.moveCardKeys('{forward}', '{left}', '{back}', '{right}'), `move card (keyboard) "${ticks(mv[2])[0]}"`)
ok(L.moveCardKeys('W', 'A', 'S', 'D') === 'Press "W" "A" "S" "D" to move', 'move card: W A S D by default')
ok(ticks(mv[3])[0] === L.MOVE_CARD_PAD, `move card (pad) "${ticks(mv[3])[0]}"`)
ok(ticks(lk[2])[0] === L.LOOK_CARD_KEY, `look card (mouse) "${ticks(lk[2])[0]}"`)
ok(ticks(lk[3])[0] === L.LOOK_CARD_PAD, `look card (pad) "${ticks(lk[3])[0]}"`)
ok(ticks(row('station:open-menu-card')[2])[0] === L.MENU_CARD, `O card "${L.MENU_CARD}"`)

// ── the retired T1 course-intro rows: gone from the game; course-start + course-bark kept
ok(!('T1_INTRO' in C), 'T1_INTRO retired')
const src = (p: string) => readFileSync(new URL(p, import.meta.url), 'utf8')
const code = src('./station-course-lines.ts') + src('../continent/page.tsx')
ok(!/Berths are full\. They're always full\.|Kael's grandchild\. Of course\.|You want a berth here, you earn it/.test(code), 'no retired T1 line left in the code')
ok(C.T1_START === "Clock's running." && C.T1_BARK === "I'm not going to hold your hand. Go.", 'course-start + course-bark kept')

// ── 12-05e: the Repeater HUD line by device (MAIN keyboard+mouse col 3, pad col 4)
const rp = rowOf(BE, 'station:course-repeater-hud')
ok(ticks(rp[3])[0] === L.REPEATER_HUD_MOUSE, `repeater HUD (mouse) "${ticks(rp[3])[0]}"`)
ok(ticks(rp[4])[0] === L.REPEATER_HUD_PAD, `repeater HUD (pad) "${ticks(rp[4])[0]}"`)
ok(!/'Repeater · click fires'/.test(src('../continent/station-course-view.tsx')), 'the old placeholder HUD line is gone')
// M432 fix: the line is said for REPEATER_HUD_TTL (a readable instruction), not the item line's 1.8 s
ok(L.REPEATER_HUD_TTL >= 5, `the Repeater line lives ${L.REPEATER_HUD_TTL} s (>= 5)`)
// M432 s5 F7 (the M510 newborn walk): the line moved to the course's run HUD, up from the gate arming for the WHOLE first run
// (it was an item line said at the run's start for REPEATER_HUD_TTL); the words are the same signed lines, by device
// M528 (lark 12-06a §2): the pad form now goes by family (repeaterHudPad: PlayStation R2/L2, else the signed Xbox line, still REPEATER_HUD_PAD)
ok(/hint: s\.runs === 0 \? \(padKindNow\(\) \? repeaterHudPad\(padKindNow\(\)\) : REPEATER_HUD_MOUSE\) : null/.test(src('../continent/station-course-view.tsx')), 'the course shows it on the run HUD for the whole first run')
ok(L.repeaterHudPad('xbox') === L.REPEATER_HUD_PAD && L.repeaterHudPad(null) === L.REPEATER_HUD_PAD, 'a non-PlayStation pad keeps the signed 12-05e line')

console.log(`lines-12-05c: ${pass} pass, ${fail} fail`)
if (fail) process.exit(1)
