// BETA M525: npx tsx src/app/shimmer/open/ather/ground-paint-keepout.test.ts
import { pathKeepOut, WILDS_PATH_MARGIN, gpKey, GP_CELL, type GroundPaint } from './ground-paint'
import { readFileSync } from 'node:fs'
let fails = 0
const ok = (c: boolean, m: string) => { console.log(`${c ? '✓' : '✗'} ${m}`); if (!c) fails++ }

// one painted path cell (path code 1 in the high nibble) at cell (10, 10) = world x,z in [20, 22)
const gp: GroundPaint = { [gpKey(10, 10)]: 1 << 4, [gpKey(30, 30)]: 6 }   // + a TERRAIN-only cell (sand), which is no path
const base = (x: number, z: number) => x > 1000
const ko = pathKeepOut(() => gp, base)!
ok(WILDS_PATH_MARGIN === 1.5, 'margin is 1.5 m (Alex 12-10 brief)')
ok(ko(21, 21), 'a point ON a painted path cell is kept out')
ok(ko(20 - 1.4, 21) && ko(22 + 1.4, 21) && ko(21, 22 + 1.4), 'within 1.5 m of the cell edge is kept out (w, e, s)')
ok(!ko(20 - 1.7, 21) && !ko(22 + 1.7, 21), 'just past 1.5 m grows (no tree removed elsewhere)')
ok(!ko(61, 61), 'a terrain-only painted cell (no path code) is NOT a path')
ok(ko(2000, 0) && !ko(500, 500), 'the base keep-out (zones / lots) still holds, and nothing else is added')
ok(pathKeepOut(() => ({}), base) === base && pathKeepOut(() => ({ [gpKey(30, 30)]: 6 }), base) === base, 'no painted path = base handed back untouched')
ok(pathKeepOut(() => gp)!(21, 21) && !pathKeepOut(() => gp)!(100, 100), 'no base: the path keep-out alone')
// the Wilds page wires it into the parse-time keep-out (every tile's trees, a regrow keeps its own spot)
const page = readFileSync(new URL('./page.tsx', import.meta.url), 'utf8')
ok(/w\.keepOut = pathKeepOut\(groundPaintLive, w\.keepOut\)/.test(page), 'ather/page.tsx composes the painted paths into w.keepOut')
ok(page.indexOf('pathKeepOut(groundPaintLive') < page.indexOf('await stream(w, GREG_WAYMARK.x'), '...before the first tile streams')
void GP_CELL
console.log(fails ? `FAIL ${fails}` : 'ALL PASS'); process.exit(fails ? 1 : 0)
