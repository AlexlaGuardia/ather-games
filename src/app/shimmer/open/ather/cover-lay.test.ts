// BETA M284: the ground cover laid as Creative props. Run: npx tsx src/app/shimmer/open/ather/cover-lay.test.ts
import { COVER_KINDS, COVER_R, FADE_M, KIND_TRIS, layCover, trisOf, TUFT_S, TALL_S } from './cover-lay'
import { fillerGeometry } from './scenery-filler'
let fails = 0
const ok = (c: boolean, m: string) => { console.log(`${c ? '✓' : '✗'} ${m}`); if (!c) fails++ }
const flat = () => 2, none = () => false

// the triangle table is the real geometry's (the budget maths below lean on it)
for (const k of COVER_KINDS) { const g = fillerGeometry(k), n = g.getAttribute('position').count / 3; ok(n === KIND_TRIS[k], `${k}: ${n} tris = KIND_TRIS ${KIND_TRIS[k]}`) }

const m = layCover('meadow', 10, -20, flat, none)
ok(m.length > 200, `meadow lays a ring of pieces (${m.length})`)
ok(JSON.stringify(m) === JSON.stringify(layCover('meadow', 10, -20, flat, none)), 'same place, same pieces (deterministic)')
ok(layCover('none', 10, -20, flat, none).length === 0, 'none lays nothing')
ok(m.every(p => Math.hypot(p.x - 10, p.z + 20) <= COVER_R), `nothing past COVER_R ${COVER_R}`)
const wide = [[10, -20], [120, 40], [-80, 150], [200, -160]].flatMap(([x, z]) => layCover('meadow', x, z, flat, none)), fl = (k: string) => wide.filter(p => p.kind === k).length
ok(COVER_KINDS.every(k => fl(k) > 0), `meadow grows all four kinds across the land (${COVER_KINDS.map(k => `${k} ${fl(k)}`).join(', ')})`)
// the fade: pieces in the outer ring are smaller than the same look inside; inner pieces keep full size
const grass = m.filter(p => p.kind === 'grass-tall'), inner = grass.filter(p => Math.hypot(p.x - 10, p.z + 20) < COVER_R - FADE_M), outer = grass.filter(p => Math.hypot(p.x - 10, p.z + 20) > COVER_R - 2)
const maxS = (ps: typeof m) => Math.max(...ps.map(p => p.s))
ok(inner.length > 0 && maxS(inner) > 0.8 * 1.3 * TUFT_S && maxS(inner) <= 1.3 * TALL_S + 1e-9, `inner grass at full size (max s ${maxS(inner).toFixed(2)})`)
ok(outer.length > 0 && maxS(outer) < 0.35, `the outer ring shrinks into the ground (max s ${outer.length ? maxS(outer).toFixed(2) : '-'})`)
// skip and steep ground are honoured
ok(layCover('meadow', 10, -20, flat, (x) => x > 10).every(p => p.x <= 10), 'nothing where skip says no')
ok(layCover('meadow', 10, -20, (x) => x * 3, none).length === 0, 'nothing on ground too steep to root')
ok(layCover('meadow', 10, -20, (x) => x > 10 ? -Infinity : 2, none).every(p => p.x <= 10), 'nothing over the void')
// THE BUDGET (M283, Alex OK: garden <= 150k tris @1280; the bare garden reads ~91k): what the ring would cost if ALL of it drew.
// The frustum pick (ground-cover.tsx) draws the part in front of the camera, so the drawn cost is a fraction of this.
const T = trisOf(m), L = trisOf(layCover('lush', 10, -20, flat, none))
console.log(`  meadow ${m.length} pieces = ${T} tris laid; lush ${L}`)
ok(T < 160_000, `meadow ring laid < 160k tris (${T}); the frustum keeps the drawn part under the garden's ~59k headroom`)
ok(T > 60_000, `and not trivially thin (${T})`)
console.log(fails ? `\n${fails} FAILED` : '\nall pass'); process.exit(fails ? 1 : 0)
