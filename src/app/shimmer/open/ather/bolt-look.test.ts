// M442 s2: npx tsx src/app/shimmer/open/ather/bolt-look.test.ts
import { boltColourOf, BOLT_FALLBACK } from './bolt-look'
import { RUNES, ELEMENTS } from '../../play3d/birth/runes.data'
let pass = 0, fail = 0
const ok = (c: unknown, m: string) => { if (c) pass++; else { fail++; console.log('FAIL', m) } }
const none = () => null
const lightning = RUNES.find(r => r.id === 'lightning')!, storm = ELEMENTS.find(e => e.id === lightning.element)!
// 1. the real Forked Bolt with no saved look: Lightning's glow inside Storm's accent
const fb = boltColourOf('forked-bolt', none)
ok(fb.core === lightning.glow && fb.halo === storm.accent, `forked-bolt = lightning glow in storm accent (${JSON.stringify(fb)})`)
ok(fb.core !== BOLT_FALLBACK.core, 'forked-bolt is not the pale fallback')
// 2. a saved look's birth colour wins, core and halo
const saved = (k: string) => k === 'keeper:forked-bolt' ? ({ fx: { color: ['#33ccff', '#ffffff'] } } as never) : null
const sv = boltColourOf('forked-bolt', saved)
ok(sv.core === '#33ccff' && sv.halo === '#33ccff', `saved look wins (${JSON.stringify(sv)})`)
// 3. a malformed saved colour falls through to the rune
ok(boltColourOf('forked-bolt', () => ({ fx: { color: ['red', 'x'] } } as never)).core === lightning.glow, 'bad hex falls through')
// 4. the first rune that exists: an unknown rune is skipped
ok(boltColourOf('x', none, () => ['nope', 'lightning']).core === lightning.glow, 'first known rune')
// 5. no move, no runes: the fallback
ok(boltColourOf('no-such-move', none).core === BOLT_FALLBACK.core, 'unknown move = fallback')
ok(boltColourOf('x', none, () => []).halo === BOLT_FALLBACK.halo, 'no runes = fallback')
// 6. every live projectile move gets its own colour, never the fallback
for (const id of ['forked-bolt', 'tidal-arms', 'flame-barrage']) ok(boltColourOf(id, none).core !== BOLT_FALLBACK.core, `${id} has its own colour (${JSON.stringify(boltColourOf(id, none))})`)
console.log(`bolt-look: ${pass} pass, ${fail} fail`); process.exit(fail ? 1 : 0)
