// Run: npx tsx src/app/shimmer/open/reset-wilds-text.test.ts
// lark 12-04d A4: the owner Reset Wilds lines are the batch MAIN word for word (UNSIGNED, built on MAIN).
import { existsSync, readFileSync } from 'fs'
import { RESET_WILDS_TEXT as T } from './reset-wilds-text'
let pass = 0, fail = 0
const ok = (c: unknown, m: string) => { if (c) pass++; else { fail++; console.log('FAIL', m) } }
ok(T.dry(3, false) === '3 parts to reset' && T.done('Alex', 3, false) === 'reset Alex: 3 parts', 'no cluster: no cluster clause')
ok(!/\+/.test(T.dry(3, true) + T.done('Alex', 3, true)), 'no + sign left (12-04d A4)')
const BATCH = '/root/athernyx/CANON/game/shimmer-lines-batch-2026-12-04d.md'
if (existsSync(BATCH)) {
  const md = readFileSync(BATCH, 'utf8')
  const main = (key: string) => md.match(new RegExp('^\\| `' + key.replace(/\./g, '\\.') + '` \\|[^|]*\\|[^|]*\\| `([^`]+)`', 'm'))?.[1]
  ok(main('owner.reset.dry') === T.dry(3, true), `owner.reset.dry = batch MAIN (${main('owner.reset.dry')} vs ${T.dry(3, true)})`)
  ok(main('owner.reset.done') === T.done('Alex', 3, true), `owner.reset.done = batch MAIN (${main('owner.reset.done')} vs ${T.done('Alex', 3, true)})`)
} else console.log('(lark 12-04d batch not on this box: word check skipped)')
console.log(`reset-wilds-text: ${pass} pass, ${fail} fail`)
if (fail) process.exit(1)
