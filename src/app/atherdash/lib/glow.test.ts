// M483 glow sprite slicing — run with: npx tsx src/app/atherdash/lib/glow.test.ts
import { sliceAxis, qBlur, backingDpr, BACKING_MAX_DPR } from './glow'
import { canvasDpr } from '../../../lib/arcade/fit'
import { VW, VH } from './atherdash'

let fails = 0
const ok = (c: boolean, m: string) => { if (!c) { fails++; console.error('FAIL', m) } else console.log('ok  ', m) }
const near = (a: number, b: number) => Math.abs(a - b) < 1e-9

for (const [pad, S] of [[10, 20], [37, 74], [4, 8]]) {
  const W = 2 * pad + S
  for (const D of [0, 0.5, 3, S - 0.01, S, S + 0.3, 3 * S + 7.25, 900]) {
    const parts = sliceAxis(D, pad, S)
    // the stamp covers exactly the core plus its pad either side, with no gap or overlap
    ok(near(parts[0][2], -pad), `pad ${pad} D ${D}: starts at -pad`)
    const last = parts[parts.length - 1]
    ok(near(last[2] + last[3], D + pad), `pad ${pad} D ${D}: ends at D+pad`)
    for (let i = 1; i < parts.length; i++) ok(near(parts[i - 1][2] + parts[i - 1][3], parts[i][2]), `pad ${pad} D ${D}: piece ${i} abuts`)
    // every source rect lies inside the sprite
    ok(parts.every(([s0, sl]) => s0 >= -1e-9 && s0 + sl <= W + 1e-9), `pad ${pad} D ${D}: sources inside the sprite`)
    // caps keep 1:1 scale (only the middle stretches)
    ok(near(parts[0][1], parts[0][3]) && near(last[1], last[3]), `pad ${pad} D ${D}: caps unscaled`)
    ok(parts.length === (D >= S ? (D - S > 0.01 ? 3 : 2) : 2), `pad ${pad} D ${D}: piece count`)
  }
}
ok(qBlur(0) === 0 && qBlur(-1) === 0, 'no blur -> no glow')
ok(qBlur(0.01) === 0.25, 'a tiny blur still draws (Chrome draws a hard shadow copy)')
ok(qBlur(7.3) === 7.5 && qBlur(14.4) === 14 && qBlur(1.1) === 1 && qBlur(2.1) === 2, 'blur quantised by size')
// M483 s2: backing store capped at the 1280@1 size (600x900); css widths are the --desk readings (canvas-dpr-truth 12-06)
for (const [label, css, dpr] of [['1280@1', 477, 1], ['1920@1', 664, 1], ['1920@2', 664, 2], ['1280@2', 477, 2], ['2560@1', 900, 1]] as const) {
  const d = backingDpr(canvasDpr(css, VW, dpr))
  ok(VW * d <= 600 && VH * d <= 900, `${label}: backing ${VW * d}x${VH * d} within 600x900`)
  ok(Number.isInteger(VW * d) && Number.isInteger(VH * d), `${label}: whole-pixel backing`)
}
ok(backingDpr(canvasDpr(477, VW, 1)) === canvasDpr(477, VW, 1) && VW * BACKING_MAX_DPR === 600, '1280@1 unchanged (already 600x900)')
ok(backingDpr(1) === 1, 'an under-cap screen keeps its own scale')
ok(backingDpr(3, Infinity) === 3, '?dprcap=off lifts the cap')
console.log(fails ? `${fails} FAILED` : 'ALL PASS')
process.exit(fails ? 1 : 0)
