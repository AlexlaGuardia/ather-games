// Run: npx tsx src/app/shimmer/open/shared/lines-12-11c.test.ts   (M549 s2: lark 12-11c, SIGNED by Alex 2026-12-11 ALL MAIN, athernyx 020f6ec)
// Greg's NOT-DONE branch (a goodbye before the Ather ask). Every MAIN cell is read from the canon file and matched against what the
// game shows: (a) no T13 scene on the branch · (b) glade:stay-no after 'Another time.' · (c) the re-talk opener. The done-path lines stay.
import { existsSync, readFileSync } from 'node:fs'
import { AGAIN_OPENER, STAY_NO_PARTED, T13_SCENE_PARTED, T13_SCENE, STAY_NO_LINE, T12, SPLIT_MAIN, SPLIT_ASK, STAY_NO, T13 } from './spine-gate-lines'
import { spineGregNode, type SGregActs } from '../ather/spine-greg'
let pass = 0, fail = 0
const ok = (c: unknown, m: string) => { if (c) pass++; else { fail++; console.log('FAIL', m) } }
const F = '/root/athernyx/CANON/game/shimmer-lines-batch-2026-12-11c.md'
if (!existsSync(F)) { console.log('(lark 12-11c not on this box: skipped)'); process.exit(0) }
const B = readFileSync(F, 'utf8')
ok(/^\*\*SIGNED by Alex 2026-12-11[^*]*: ALL MAIN\.?\*\*/.test(B), '12-11c: signed, all MAIN')
const secOf = (head: string, next: string) => B.slice(B.indexOf(head), B.indexOf(next))
const mainCell = (sec: string) => {
  const l = sec.split('\n').find(x => x.startsWith('| MAIN |'))
  if (!l) throw new Error('no MAIN row')
  return l.split('|').slice(1, -1).map(c => c.trim())[1]
}
const a = mainCell(secOf('## (a)', '## (b)'))
ok(a === '(no scene on this branch)' && T13_SCENE_PARTED === null, `(a) no T13 scene on the branch ("${a}")`)
const b = mainCell(secOf('## (b)', '## (c)'))
ok(b === `GREG: ${STAY_NO_PARTED}`, `(b) stay-no = MAIN ("${b}")`)
const c = mainCell(secOf('## (c)', '## Counts'))
ok(c === `GREG: ${AGAIN_OPENER}`, `(c) re-talk opener = MAIN ("${c}")`)
ok([STAY_NO_PARTED, AGAIN_OPENER].every(l => !/gate|arch|pond|glow|—|;/i.test(l)), 'no gate / arch / pond / glow, no em dash, no semicolon')
// the game shows them: the branch's nodes
const act: SGregActs = { go: () => {}, split: () => {}, hub: () => {}, hubLabels: { a: '', b: '' } }
const again = spineGregNode({ seg: 'again', i: 0 }, act)
ok(again.line === AGAIN_OPENER && !again.scene && again.options.map(o => o.label).join('|') === [SPLIT_MAIN, SPLIT_ASK].join('|'), 're-talk node: opener + THE SPLIT, no scene')
ok(again.line !== T12[1], 're-talk no longer replays T12')
const t13 = spineGregNode({ seg: 'main', i: T13.length - 1 }, act)
ok(t13.line === T13[T13.length - 1] && !t13.scene, 'Take care. on the branch: T13 last line, no scene')
ok(spineGregNode({ seg: 'stay-no', i: 0 }, act).line === STAY_NO_PARTED, `${STAY_NO} -> the branch stay-no`)
// the done-path lines are untouched (12-03i / 12-11a)
ok(T13_SCENE === 'The arch brightens. Past it, the way on.' && STAY_NO_LINE === 'Of course. The gate is past the pond.', 'done-path T13_SCENE / STAY_NO_LINE kept')
console.log(`lines-12-11c: ${pass} pass, ${fail} fail`)
process.exit(fail ? 1 : 0)
