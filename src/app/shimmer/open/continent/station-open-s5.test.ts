// Run: npx tsx src/app/shimmer/open/continent/station-open-s5.test.ts   (BETA M432 s5: settle, the menu hold, key caps, talking)
import { freshOpen, stepOpen, held, talking, capParts, readS, OPEN_LINE, SETTLE_S, HOLD_S, MENU_MIN_S, type OpenState, type OpenInput, type OpenStep } from './station-open'
import { moveCardKeys, MENU_CARD, MOVE_CARD_PAD } from '../shared/station-open-lines'
let pass = 0, fail = 0
const ok = (c: unknown, m: string) => { if (c) pass++; else { fail++; console.log('FAIL', m) } }
const idle: OpenInput = { dt: 0.1, moved: 0, turn: 0, o: false, home: false }
const run = (s: OpenState, n: number, i: Partial<OpenInput> = {}) => { for (let k = 0; k < n; k++) s = stepOpen(s, { ...idle, ...i }); return s }
const at = (step: OpenStep, t = 0): OpenState => ({ step, t, walked: 0, turned: 0, hold: 0 })

// F9: open-1 waits for the arrival to settle (nothing ages, no line shows)
let s = freshOpen()
ok(held(s) && s.hold === SETTLE_S, 'a fresh opening is held for the settle')
s = run(s, Math.floor(SETTLE_S / 0.1) - 1)
ok(s.step === 'open-1' && held(s) && s.t === 0, `still settling, open-1 not aged (${s.hold.toFixed(2)})`)
s = run(s, 3)
ok(s.step === 'open-1' && !held(s), 'settled: open-1 shows')
s = run(s, Math.ceil(readS(OPEN_LINE['open-1']!.line) / 0.1) - 2)
ok(s.step === 'open-1', 'open-1 reads its full time after the settle')

// F3: O on Morel's step: the next line (open-repeater since s6 (12-09a), then the briefing) is held while the menu is open, then a beat after it closes
s = at('menu', MENU_MIN_S + 0.1)
s = stepOpen(s, { ...idle, o: true })   // the press frame: the panel is not open yet (React opens it a frame later)
ok(s.step === 'repeater' && held(s), `O moves on to repeater, held (${s.step} hold ${s.hold})`)
s = run(s, 300, { menu: true })   // 30 s with Options open
ok(s.step === 'repeater' && held(s) && s.t === 0, `repeater never shows or ages while Options is open (${s.step} t ${s.t})`)
s = run(s, Math.floor(HOLD_S / 0.1) - 1)
ok(s.step === 'repeater' && held(s), 'just closed: still the beat')
s = run(s, 3)
ok(s.step === 'repeater' && !held(s), 'the beat over: repeater shows')
// the press frame with the panel already open counts the same
s = stepOpen(at('menu', MENU_MIN_S + 0.1), { ...idle, o: true, menu: true })
ok(s.step === 'repeater' && held(s), 'O pressed with the panel already open: on to repeater, held')
// an early O (before Morel's line has been up) does not skip
s = stepOpen(at('menu', 0.1), { ...idle, o: true })
ok(s.step === 'menu', 'an O before MENU_MIN_S does not skip')
// the menu card's own timeout (no O) moves on unheld
s = run(at('menu'), Math.ceil(Math.max(7, readS(OPEN_LINE.menu!.line)) / 0.1) + 1)
ok(s.step === 'repeater' && !held(s), 'no O: the card times out to repeater, not held')
// any line is frozen while a menu is open, and is not cut short when it closes
s = at('glove', 1)
s = run(s, 100, { menu: true })
ok(s.step === 'glove' && s.t === 1 && held(s), 'a line mid-read is frozen under the menu')
s = run(s, Math.ceil(HOLD_S / 0.1) + 1)
ok(s.step === 'glove' && s.t < 1.2, 'and resumes where it was after the beat')
// her walk is not held by a menu
s = run(at('walk'), 5, { menu: true, home: true })
ok(s.step === 'done', 'the walk ends at home even with a menu open')

// F1: talking = a line still to come
ok(talking(at('exit-2')) && talking(at('open-1')) && talking(at('menu')), 'talking through exit-2')
ok(!talking(at('walk')) && !talking(at('done')), 'not talking once she walks')

// F14: key caps
const mv = capParts(moveCardKeys('W', 'A', 'S', 'D'))
ok(mv.filter(p => p.cap).map(p => p.text).join() === 'W,A,S,D', `move card caps W A S D (${JSON.stringify(mv)})`)
ok(!mv.some(p => p.text.includes('"')), 'no quote marks left on screen')
ok(mv.map(p => (p.cap ? `"${p.text}"` : p.text)).join('') === moveCardKeys('W', 'A', 'S', 'D'), 'the signed text read straight through is unchanged')
ok(capParts(MENU_CARD).filter(p => p.cap).map(p => p.text).join() === 'O', 'the O card: one cap')
ok(capParts(MOVE_CARD_PAD).filter(p => p.cap).map(p => p.text).join() === 'Left Stick', 'a stick is one cap')
ok(capParts('no caps').length === 1 && !capParts('no caps')[0].cap, 'plain text stays plain')

console.log(`station-open s5: ${pass} pass, ${fail} fail`)
if (fail) process.exit(1)
