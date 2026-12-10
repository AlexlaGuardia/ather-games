/**
 * BETA M523 F7: the keeper's dot never sits on a town's name on the continent map.
 * Run: `npx tsx src/app/shimmer/ui/map-label-lift.test.ts`
 * Walk 3 (12-10): the dot at Rune Hold read "R•sage Hold". liftLabel moves a touched name to just above the dot.
 */
import { liftLabel, type LabelBox } from './map-kit'
let fails = 0
const ok = (c: boolean, m: string) => { console.log(c ? '  ok  ' : '  FAIL', m); if (!c) fails++ }
const over = (b: LabelBox, kx: number, ky: number, R: number) => kx + R > b.x && kx - R < b.x + b.w && ky + R > b.y - b.h / 2 && ky - R < b.y + b.h / 2
const name: LabelBox = { x: 107, y: 200, w: 90, h: 17.6 }   // a 16 px city name drawn 7 px right of its town at (100,200)
const r = 5, pad = 2
// the walk-3 case: the dot a few px right of the town, on the first letters
const y1 = liftLabel(name, 112, 198, r, pad)
ok(y1 !== null, 'a dot on the first letters lifts the name')
ok(y1 !== null && !over({ ...name, y: y1 }, 112, 198, r), `the lifted name clears the dot (centre ${y1})`)
ok(y1 !== null && y1 < 198, 'the name goes ABOVE the dot')
ok(y1 !== null && 198 - y1 < r + pad + name.h, `it stays right by the dot (${y1 !== null ? (198 - y1).toFixed(1) : '-'} px up)`)
// the dot at the end of the name, and just touching its bottom edge
ok(liftLabel(name, 195, 205, r, pad) !== null, 'a dot on the last letters lifts it too')
ok(liftLabel(name, 150, 200 + name.h / 2 + r + pad - 0.5, r, pad) !== null, 'a dot just touching the bottom edge lifts it')
// clear of it: left of the town dot, far below, far right
ok(liftLabel(name, 95, 200, r, pad) === null, 'the dot ON the town point (left of the name) leaves it')
ok(liftLabel(name, 150, 230, r, pad) === null, 'a dot below the name leaves it')
ok(liftLabel(name, 210, 200, r, pad) === null, 'a dot past the name leaves it')
console.log(fails ? `FAIL (${fails})` : 'ALL PASS'); process.exit(fails ? 1 : 0)
