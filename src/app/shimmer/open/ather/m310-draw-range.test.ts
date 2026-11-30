// BETA M310 s2: draw distance is a quality lever. npx tsx src/app/shimmer/open/ather/m310-draw-range.test.ts
import { readFileSync } from 'fs'
import { LEVERS } from '../shared/quality'
import { DAY, NIGHT } from '../shared/sky-palette'
import { DRAW_R, fogFarOf, drawROf, groundBuildROf, groundDropROf, drawR, drawMul, nearOf } from './draw-range'
import { TREE_DRAW_R, GROUND_BUILD_R, GROUND_DROP_R, groundReach } from './wilds-scene'
let fails = 0
const ok = (c: boolean, m: string) => { if (!c) fails++; console.log(c ? '  ok  ' : '  FAIL', m) }

// 1. LOW = the old module constants, exactly
ok(LEVERS.low.drawMul === 1, 'Low: drawMul 1')
ok(fogFarOf('low') === DAY.fogFar, `Low fog far = DAY.fogFar (${DAY.fogFar})`)
ok(drawROf('low') === DRAW_R && drawROf('low') === TREE_DRAW_R, `Low draw ring = DRAW_R = TREE_DRAW_R (${DRAW_R})`)
ok(groundBuildROf('low') === GROUND_BUILD_R && groundDropROf('low') === GROUND_DROP_R, `Low ground rings = the constants (${GROUND_BUILD_R}/${GROUND_DROP_R})`)
ok(drawR() === DRAW_R && drawMul() === 1, 'no window (server): the Low ring')
for (const [d, r] of [[0, 10], [GROUND_BUILD_R + 9, 10], [GROUND_BUILD_R + 11, 10], [GROUND_DROP_R + 11, 10]] as const)
  ok(groundReach(d, r) === groundReach(d, r, groundBuildROf('low'), groundDropROf('low')), `groundReach(${d}) default = Low's rings`)
const items = [{ x: 0, z: 0 }, { x: DRAW_R - 1, z: 0 }, { x: DRAW_R + 1, z: 0 }]
ok(nearOf(items, 0, 0).length === 2, 'nearOf default = the Low ring with no window')

// 2. HIGH: longer, and the rings keep their order
ok(LEVERS.high.drawMul > 1 && LEVERS.high.drawMul <= 2, `High: drawMul ${LEVERS.high.drawMul} (> 1, <= 2: the camera far is 900)`)
for (const t of ['low', 'high'] as const) {
  const F = fogFarOf(t), R = drawROf(t), B = groundBuildROf(t), D = groundDropROf(t)
  ok(R > F && R > NIGHT.fogFar * LEVERS[t].drawMul, `${t}: the draw ring (${R}) is past the fog by day and night (${F})`)
  ok(B > R && D > B + 60, `${t}: build ${B} > draw ${R}; drop ${D} leaves a hysteresis gap`)
  ok(D * 2 < 1000 + 1, `${t}: the drop ring stays inside the loaded ring of 1 km tiles`)
}
ok(drawROf('high') > drawROf('low') + 50, `High sees further (${drawROf('low')} -> ${drawROf('high')} m)`)
// a mid-session High -> Low never drops what Low still draws, Low -> High never drops what High draws
ok(groundDropROf('low') > drawROf('high') && groundDropROf('high') > drawROf('high'), 'a piece High built for its view is kept on a step to Low (no churn) and Low drops nothing it draws')

// 3. a mid-session switch on the ground ring (the Ground loop's rule: build nearest-first in the build ring, drop past the drop ring,
//    show within the draw ring). After each switch settles, every piece the tier draws is built: no holes; and on the way back
//    down nothing inside the Low ring was ever dropped.
{
  const S = 30, pieces: { x: number; z: number; r: number }[] = []
  for (let x = -600; x <= 600; x += S) for (let z = -600; z <= 600; z += S) pieces.push({ x, z, r: S * 0.71 })
  const built = new Set<number>()
  let dropInsideDraw = 0
  const frame = (t: 'low' | 'high', perFrame: number) => {
    const R = drawROf(t), B = groundBuildROf(t), D = groundDropROf(t)
    for (let n = 0; n < perFrame; n++) {
      let best = -1, bd = Infinity
      pieces.forEach((p, i) => { if (built.has(i)) return; const d = Math.hypot(p.x, p.z); if (d < bd) { bd = d; best = i } })
      if (best < 0 || groundReach(bd, pieces[best].r, B, D) !== 'build') break
      built.add(best)
    }
    pieces.forEach((p, i) => { if (!built.has(i)) return; const d = Math.hypot(p.x, p.z)
      if (groundReach(d, p.r, B, D) === 'drop') { if (d - p.r < R) dropInsideDraw++; built.delete(i) } })
  }
  const holes = (t: 'low' | 'high') => pieces.filter((p, i) => Math.hypot(p.x, p.z) - p.r < drawROf(t) && !built.has(i)).length
  const settle = (t: 'low' | 'high') => { for (let f = 0; f < 400; f++) frame(t, 4) }
  settle('low'); const lowN = built.size
  ok(holes('low') === 0, `Low settled: no holes (${lowN} pieces built)`)
  frame('high', 4); ok(holes('high') > 0, 'the frame after Low -> High: the new outer band is still pending (the probe waits on it)')
  settle('high'); const highN = built.size
  ok(holes('high') === 0 && highN > lowN, `High settled: no holes, the ring grew (${lowN} -> ${highN})`)
  settle('low')
  ok(holes('low') === 0 && built.size <= highN, `back to Low: no holes, nothing built past High's ring (${built.size})`)
  ok(dropInsideDraw === 0, 'no piece inside the current draw ring was ever dropped')
}

// 4. the wiring (source reads): every former constant reader reads the tier
const src = (p: string) => readFileSync(new URL(p, import.meta.url), 'utf8')
const ws = src('./wilds-scene.tsx')
ok(/const t = qualityTier\(\), R = drawROf\(t\), B = groundBuildROf\(t\), D = groundDropROf\(t\)/.test(ws) && /groundReach\(d, k\.r, B, D\) === 'drop'/.test(ws) && /m\.visible = d - k\.r < R \}/.test(ws), 'Ground: build / drop / show read the tier every frame')
ok(/const drawR = drawROf\(tier\)/.test(ws) && /R2 = drawR \* drawR/.test(ws) && /\[trees, frev, L, nearR, drawR\]/.test(ws), 'trees: the draw ring is the tier\'s, and a change re-lays')
ok(!/[^_]TREE_DRAW_R \* TREE_DRAW_R|< TREE_DRAW_R/.test(ws), 'no frame-loop reader of the TREE_DRAW_R constant is left')
ok(/la\.r === r && /.test(src('./crystal-nodes.tsx')), 'crystal nodes re-pick when the ring moves')
ok(/la\.r === R && /.test(src('./scenery-view.tsx')) && /typeof drawR === 'function' \? drawR\(\) : drawR/.test(src('./scenery-view.tsx')), 'decor re-packs when the ring moves')
const page = src('./page.tsx')
ok(/<SceneryView items=\{wildsDecor\} drawR=\{drawR\} \/>/.test(page) && /farMul=\{drawMul\}/.test(page), 'page: decor gets the live ring, the Ather fog the tier\'s reach')
ok(/\(farMul \? farMul\(\) : 1\)/.test(src('../shared/day-night.tsx')), 'the fog reach is x farMul, every frame (1 when omitted: other pages unchanged)')
ok(/DAY\.fogFar \* LEVERS\[qualityTier\(\)\]\.drawMul/.test(src('../shared/fog-cull-group.tsx')), 'the fog cull reaches the tier\'s fog')

console.log(fails ? `${fails} FAIL` : 'm310-draw-range: all ok')
process.exit(fails ? 1 : 0)
