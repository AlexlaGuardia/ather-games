// M402 spine-carry. Run: npx tsx src/app/_components/spine-carry.test.ts
import { carrySpine, rememberSpineFlag, SPINE_FLAG_KEY } from './spine-carry'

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
// the root remembers the flag on load (so a nav jump / typed URL off the front door keeps it)
const store = () => { const m = new Map<string, string>(); return { m, setItem: (k: string, v: string) => void m.set(k, v), removeItem: (k: string) => void m.delete(k) } }
{ const s = store(); rememberSpineFlag('?spine=1', s); eq(s.m.get(SPINE_FLAG_KEY) ?? '', '1', 'root ?spine=1 sets the device flag') }
{ const s = store(); s.m.set(SPINE_FLAG_KEY, '1'); rememberSpineFlag('?spine=0', s); eq(s.m.get(SPINE_FLAG_KEY) ?? '', '0', 'root ?spine=0 sets an explicit OFF (M457: no key = auto, on for every newborn)') }
{ const s = store(); s.m.set(SPINE_FLAG_KEY, '1'); rememberSpineFlag('?ref=x', s); eq(s.m.get(SPINE_FLAG_KEY) ?? '', '1', 'no spine param: flag untouched') }
{ const s = store(); rememberSpineFlag('?spinejump=6', s); eq(String(s.m.size), '0', 'spinejump alone is not remembered') }
eq(SPINE_FLAG_KEY, 'open.spine.flag', 'the same key spine-store reads')
console.log(`spine-carry: ${pass} pass, ${fails.length} fail`)
for (const f of fails) console.log('  ✗', f)
if (fails.length) process.exit(1)
