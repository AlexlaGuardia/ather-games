// M402 spine-carry. Run: npx tsx src/app/_components/spine-carry.test.ts
import { carrySpine } from './spine-carry'

let pass = 0
const fails: string[] = []
const eq = (a: string, b: string, m: string) => { if (a === b) pass++; else fails.push(`${m}: ${a} !== ${b}`) }
const P = '/shimmer/open/ather'
eq(carrySpine(P, '?spine=1'), `${P}?spine=1`, 'spine=1 rides into the game')
eq(carrySpine(P, '?spine=1&spinejump=6'), `${P}?spine=1&spinejump=6`, 'spinejump rides too')
eq(carrySpine(P, '?spine=0'), `${P}?spine=0`, 'the off switch rides too')
eq(carrySpine(P, ''), P, 'no flag: the href is untouched')
eq(carrySpine(P, '?ref=x&hour=13'), P, 'other root params are not carried')
eq(carrySpine(P, '?spine=1&ref=x'), `${P}?spine=1`, 'only spine params ride')
eq(carrySpine('/arcade/all', '?spine=1'), '/arcade/all', 'non-game links untouched')
eq(carrySpine('#devlog', '?spine=1'), '#devlog', 'anchors untouched')
eq(carrySpine(`${P}?hour=13#x`, '?spine=1'), `${P}?hour=13&spine=1#x`, 'existing query + hash kept')
eq(carrySpine(`${P}?spine=0`, '?spine=1'), `${P}?spine=0`, 'an explicit link param wins')
console.log(`spine-carry: ${pass} pass, ${fails.length} fail`)
for (const f of fails) console.log('  ✗', f)
if (fails.length) process.exit(1)
