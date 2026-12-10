/**
 * BETA M523 F7: the keeper's dot never sits on a town's name on the continent map.
 * Run: `npx tsx src/app/shimmer/ui/map-label-lift.test.ts`
 * Walk 3 (12-10): the dot at Rune Hold read "R•sage Hold". liftLabel moves a touched name to just above the dot.
 */
import { liftLabel, layLabels, type LabelBox } from './map-kit'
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
// ── layLabels: home is two names on one spot (walk 3: Passage printed over Rune Hold = "R•sage Hold") ──
const clash = (ls: LabelBox[], ys: number[]) => { for (let i = 0; i < ls.length; i++) for (let j = i + 1; j < ls.length; j++) if (ls[i].x < ls[j].x + ls[j].w && ls[j].x < ls[i].x + ls[i].w && Math.abs(ys[i] - ys[j]) < (ls[i].h + ls[j].h) / 2 - 0.01) return true; return false }
const rune: LabelBox = { x: 107, y: 200, w: 80, h: 17.6 }, pass: LabelBox = { x: 103, y: 201, w: 58, h: 14.3 }, far: LabelBox = { x: 400, y: 100, w: 60, h: 14.3 }
const home = [rune, pass, far]
const y0 = layLabels(home, null, pad)
ok(!clash(home, y0), `no dot: the two home names do not overprint (${y0.map(v => v.toFixed(1))})`)
ok(y0[0] === 200 && y0[2] === 100, 'no dot: the first name and a far name stay put')
const k = { x: 110, y: 200, r }
const y1s = layLabels(home, k, pad)
ok(home.every((l, i) => liftLabel({ ...l, y: y1s[i] }, k.x, k.y, r, pad - 0.01) === null), `dot at home: no name under it (${y1s.map(v => v.toFixed(1))})`)
ok(!clash(home, y1s), 'dot at home: the stacked names do not overprint')
ok(y1s[0] < 200 && y1s[1] < 200 && y1s[2] === 100, 'dot at home: both home names go above the dot, the far name stays')
ok(Math.max(200 - y1s[0], 200 - y1s[1]) < r + pad + rune.h + pass.h + 1, 'dot at home: the stack sits right by the dot')
console.log(fails ? `FAIL (${fails})` : 'ALL PASS'); process.exit(fails ? 1 : 0)
