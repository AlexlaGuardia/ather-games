// M544 s3b: the unsigned placeholder labels never pose as signed words (no key or value shared with LINES).
import { LINES } from './lines'
import { PENDING } from './lines-pending'

let pass = 0, fail = 0
const ok = (m: string, c: boolean) => { if (c) pass++; else { fail++; console.log(`  XX ${m}`) } }
const signedVals = new Set<string>(Object.values(LINES))
for (const [k, v] of Object.entries(PENDING)) {
  ok(`${k} is not a signed key`, !(k in LINES))
  ok(`${k} value is not a signed value`, !signedVals.has(v))
  ok(`${k} has no em dash or semicolon`, !/[—;]/.test(v))
}
console.log(`lines-pending: ${pass} passed, ${fail} failed`)
if (fail) process.exit(1)
