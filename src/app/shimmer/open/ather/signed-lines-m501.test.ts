// SIGNED LINES, WORD FOR WORD (BETA M501 s5, batch 12-08a, all MAIN): Prospecting "Learn the Trade". § A LEARN_TEXT + learnName('dewl'),
// § B Otto's four milestone lines (TEACHER_LINE, speaker TEACHER), § C the ladder kind labels + the skills panel back label (all kept).
// athernyx CANON/game/shimmer-lines-batch-2026-12-08a.md, SIGNED 12-08. "(kept) X" = X.
// Needs /root/athernyx; elsewhere SKIP.   npx tsx src/app/shimmer/open/ather/signed-lines-m501.test.ts
import { existsSync, readFileSync } from 'node:fs'
import { LEARN_TEXT, TEACHER, TEACHER_LINE, TEACHER_MILESTONES, learnName } from './prospect-learn'
import { RUNG_KIND_LABEL } from '../shared/skill-ladder'
const BATCH = '/root/athernyx/CANON/game/shimmer-lines-batch-2026-12-08a.md'
if (!existsSync(BATCH)) { console.log('SKIP: athernyx canon not on this machine'); process.exit(0) }
let fails = 0, n = 0
const ok = (c: boolean, m: string) => { n++; if (!c) { fails++; console.log(`✗ ${m}`) } }
const src = readFileSync(BATCH, 'utf8')
ok(/^\*\*✅ SIGNED 2026-12-08 by Alex: all MAIN\.\*\*/m.test(src), 'the batch is SIGNED, all MAIN')
// every table row: | `key` | placeholder | **MAIN** | ALT |   ("(kept) X" -> X; "{names}" stays a token)
const main: Record<string, string> = {}
for (const m of src.matchAll(/^\| `([^`]+)`[^|]*\| [^|]*? \| \*\*(.+?)\*\* \| [^|]*\|$/gm)) main[m[1]] = m[2].replace(/^\(kept\) /, '').trim()
const want: [string, string][] = [
  ['unknownAsk', LEARN_TEXT.unknownAsk],
  ['unknownBroke', LEARN_TEXT.unknownBroke],
  ['learned', LEARN_TEXT.learned(['{names}'])],
  ['noteLabel', LEARN_TEXT.noteLabel],
  ...TEACHER_MILESTONES.map(m => [`TEACHER_LINE[${m}]`, TEACHER_LINE[m] ?? ''] as [string, string]),
  ['RUNG_KIND_LABEL.tool', RUNG_KIND_LABEL.tool], ['RUNG_KIND_LABEL.catch', RUNG_KIND_LABEL.catch],
  ['RUNG_KIND_LABEL.potion', RUNG_KIND_LABEL.potion], ['RUNG_KIND_LABEL.swimmer', RUNG_KIND_LABEL.swimmer],
]
ok(want.every(([k]) => k in main), `every wired key has a canon MAIN row (missing: ${want.filter(([k]) => !(k in main)).map(([k]) => k).join(', ')})`)
for (const [k, g] of want) ok(main[k] === g, `${k}: game "${g}" vs canon MAIN "${main[k]}"`)
// the field-note rung label is LEARN_TEXT.noteLabel
ok(RUNG_KIND_LABEL.note === LEARN_TEXT.noteLabel, 'the note rung label is the signed noteLabel')
// the dewl find name: "Keep `Dewls`"
ok(/Keep `Dewls`/.test(src) && learnName('dewl') === 'Dewls', `learnName('dewl') = "${learnName('dewl')}" (signed: Dewls)`)
// § B speaker: OTTO
ok(/Speaker: \*\*OTTO\*\*/.test(src) && TEACHER === 'Otto', `the teacher is Otto (${TEACHER})`)
// § C the skills panel back label (kept) ‹ Skills, read from the panel source
const back = src.match(/^\| Skills panel back button[^|]*\| [^|]*? \| \*\*\(kept\) (.+?)\*\* \|/m)?.[1]
const panel = readFileSync(new URL('../skills-panel.tsx', import.meta.url), 'utf8')
ok(!!back && panel.includes(`data-ladder-back`) && new RegExp(`>${back}</button>`).test(panel), `skills panel back label is the signed "${back}"`)
console.log(fails ? `FAIL ${fails}/${n}` : `PASS ${n}/${n}`); process.exit(fails ? 1 : 0)
