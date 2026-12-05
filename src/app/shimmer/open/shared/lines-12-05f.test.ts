// Run: npx tsx src/app/shimmer/open/shared/lines-12-05f.test.ts   (lark 12-05f: M432 menu card, pad form)
// SIGNED by Alex 2026-12-05, MAIN (athernyx 3a164bb). The MAIN cells are read from the canon file and matched against what the
// game shows: the keyboard card unchanged, the pad card "Menu" on an Xbox / generic pad, "Options" on a PlayStation pad (the
// signed line with the control name swapped through the pad name map, as the batch's note asks), and Start is the O key.
import { existsSync, readFileSync } from 'node:fs'
import * as L from './station-open-lines'
import { OPEN_CODE } from './pad'
import { DEFAULTS } from '@/lib/input/actions'
let pass = 0, fail = 0
const ok = (c: unknown, m: string) => { if (c) pass++; else { fail++; console.log('FAIL', m) } }
const F = '/root/athernyx/CANON/game/shimmer-lines-batch-2026-12-05f.md'
if (!existsSync(F)) { console.log('(lark 12-05f not on this box: skipped)'); process.exit(0) }
const B = readFileSync(F, 'utf8')
ok(/^\*\*SIGNED by Alex 2026-12-05[^\n]*MAIN/.test(B), '12-05f: signed, MAIN')
const l = B.split('\n').find(x => x.startsWith('| `station:open-menu-card` |'))
if (!l) throw new Error('no row station:open-menu-card')
const cells = l.split('|').slice(1, -1).map(c => c.trim())
const tick = (c: string) => /`([^`]+)`/.exec(c)?.[1]
ok(tick(cells[2]) === L.MENU_CARD, `keyboard card "${L.MENU_CARD}" vs canon "${tick(cells[2])}"`)
ok(L.MENU_CARD === 'Press "O" to open the menu', 'keyboard card unchanged')
const padLine = tick(cells[3])
ok(padLine === 'Press "Menu" to open the menu', `canon pad cell "${padLine}"`)
ok(L.menuCardPad('xbox') === padLine, `xbox pad card "${L.menuCardPad('xbox')}"`)
ok(L.menuCardPad('generic') === padLine, `generic pad card "${L.menuCardPad('generic')}"`)
ok(L.menuCardPad('playstation') === padLine!.replace('"Menu"', '"Options"'), `playstation pad card "${L.menuCardPad('playstation')}"`)
ok(/PlayStation pad/.test(B) && /"Options"/.test(B), 'the batch names "Options" for the PlayStation pad')
// Start is the button that sends O (so a Start press clears the card exactly as O does)
const startAction = (Object.keys(DEFAULTS) as (keyof typeof DEFAULTS)[]).find(a => (DEFAULTS[a] as { pad?: string[] }).pad?.includes('START'))
ok(startAction && OPEN_CODE[startAction] === 'KeyO', `START → ${String(startAction)} → ${startAction && OPEN_CODE[startAction]}`)
// the view shows the pad card by the active device
const view = readFileSync(new URL('../continent/station-open-view.tsx', import.meta.url), 'utf8')
ok(/ui\.card === 'menu' \? \(pad \? menuCardPad\(pad\) : MENU_CARD\)/.test(view), 'view: menu card by device')
console.log(`lines-12-05f: ${pass} pass, ${fail} fail`)
if (fail) process.exit(1)
