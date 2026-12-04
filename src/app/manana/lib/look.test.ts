// M416 s4 look hook — run: npx tsx src/app/manana/lib/look.test.ts
import { W, H, idx, gem, puffCell, collarCell, isPuff, isCollared, type Cell } from './match3'
import { showcaseSpecials, wantsSpecialsShowcase, SHOWCASE_KINDS } from './look'
import { iconOfKind, MARK_ANIM } from '../specials'

let ok = 0, bad = 0
const chk = (n: string, c: boolean, x = '') => { c ? ok++ : (bad++, console.error('  FAIL:', n, x)) }
const filler = (): Cell[] => Array.from({ length: W * H }, (_, i) => gem((((i % W) + 2 * Math.floor(i / W)) % 6)))

{
  const b = filler()
  const out = showcaseSpecials(b)
  for (const k of SHOWCASE_KINDS) chk(`showcase places a ${k}`, out.filter((c) => c.kind === k).length === 1)
  chk('showcase changes kinds only, never colours', out.every((c, i) => c.color === b[i].color))
  chk('showcase does not mutate its input', b.every((c) => c.kind === 'none'))
  chk('exactly 5 specials', out.filter((c) => c.kind !== 'none').length === 5)
}
{
  const b = filler()
  b[idx(1, 2)] = puffCell(); b[idx(4, 2)] = collarCell(2)
  const out = showcaseSpecials(b)
  chk('a puff in a showcase slot stays a puff', isPuff(out[idx(1, 2)]) && out[idx(1, 2)].kind === 'none')
  chk('a collar in a showcase slot stays plain', isCollared(out[idx(4, 2)]) && out[idx(4, 2)].kind === 'none')
  for (const k of SHOWCASE_KINDS) chk(`still places a ${k} past a blocked slot`, out.filter((c) => c.kind === k).length === 1)
}
chk('hook reads ?look=specials', wantsSpecialsShowcase('?look=specials') && wantsSpecialsShowcase('?x=1&look=specials'))
chk('hook off by default', !wantsSpecialsShowcase('') && !wantsSpecialsShowcase('?look=other'))
chk('every special kind has a living mark', (['surgeH', 'surgeV', 'prism', 'star', 'burst'] as const).every((k) => { const ic = iconOfKind(k); return !!ic && !!MARK_ANIM[ic] }))
chk('a plain orb has no mark', iconOfKind('none') === null)

console.log(`look.test: ${ok} ok, ${bad} fail`)
if (bad) process.exit(1)
