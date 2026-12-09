// npx tsx src/app/shimmer/open/shared/esc-options.test.ts
import { escAtKey, escOpensAfterWait } from './esc-options'
let fails = 0
const eq = (a: unknown, b: unknown, m: string) => { const ok = JSON.stringify(a) === JSON.stringify(b); console.log(`${ok ? '✓' : '✗'} ${m}`); if (!ok) fails++ }
const k = (o: Partial<Parameters<typeof escAtKey>[0]>) => escAtKey({ optionsOpen: false, busy: false, locked: false, ...o })
const w = (o: Partial<Parameters<typeof escOpensAfterWait>[0]>) => escOpensAfterWait({ busy: false, locked: false, unlockedNear: false, optionsOpen: false, ...o })
eq(k({}), 'wait', 'nothing open, mouse free: wait, then open')
eq(k({ optionsOpen: true }), 'close', 'the menu is up: Esc closes it')
eq(k({ optionsOpen: true, busy: true }), 'close', 'the menu over a talk: Esc closes the menu first')
eq(k({ busy: true }), 'ignore', 'a talk / panel is open: Esc is theirs (closes the talk only)')
eq(k({ locked: true }), 'ignore', 'the mouse is held: this Esc frees it')
eq(w({}), true, 'the wait ends with nothing open: the menu opens')
eq(w({ busy: true }), false, 'something opened during the wait (a talk): no menu over it')
eq(w({ locked: true }), false, 'the mouse was taken back: no menu')
eq(w({ unlockedNear: true }), false, 'this Esc freed the mouse: no menu')
eq(w({ optionsOpen: true }), false, 'already open: nothing to do')
eq(w({ spent: true }), false, 'M521: a panel / talk closed on this very Esc (Kael\'s note, a talk): no menu under it')
eq(w({ spent: false }), true, 'M521: an unspent Esc with nothing open still opens the menu')
console.log(fails ? `esc-options.test: ${fails} FAIL` : 'esc-options.test: PASS'); process.exit(fails ? 1 : 0)
