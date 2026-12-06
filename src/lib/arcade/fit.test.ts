// M473: arcade screen sizing helpers (desktop side panel + crisp canvas scale).
// Run: npx tsx src/lib/arcade/fit.test.ts
import assert from 'node:assert/strict'
import { screenMaxW, cabinetMaxW, parseFitDims, isSideCabinet, canvasDpr, DECK_RESERVE, DPAD_RESERVE } from './fit'

let n = 0
const t = (name: string, f: () => void) => { f(); n++; console.log(`ok ${name}`) }

t('parseFitDims reads back cabinetMaxW / screenMaxW', () => {
  assert.deepEqual(parseFitDims(cabinetMaxW(400, 600)), { vw: 400, vh: 600, reserve: DECK_RESERVE })
  assert.deepEqual(parseFitDims(screenMaxW(480, 270)), { vw: 480, vh: 270, reserve: DECK_RESERVE })
  assert.deepEqual(parseFitDims(cabinetMaxW(390, 442, DPAD_RESERVE)), { vw: 390, vh: 442, reserve: DPAD_RESERVE })
  assert.deepEqual(parseFitDims(cabinetMaxW(440, 440 * 10 / 8)), { vw: 440, vh: 550, reserve: DECK_RESERVE })
  assert.equal(parseFitDims(400), null)
  assert.equal(parseFitDims(undefined), null)
  assert.equal(parseFitDims('min(400px, 90vw)'), null)
})

t('side panel only for portrait / square screens', () => {
  assert.equal(isSideCabinet(parseFitDims(cabinetMaxW(400, 600))), true)   // updraft / atherdash / seedfall
  assert.equal(isSideCabinet(parseFitDims(cabinetMaxW(320, 320))), true)   // rekindle (square)
  assert.equal(isSideCabinet(parseFitDims(cabinetMaxW(480, 270))), false)  // vault (landscape keeps the column)
  assert.equal(isSideCabinet(null), false)
})

t('canvasDpr: phones and unscaled screens keep the old min(2, dpr) exactly', () => {
  for (const dpr of [1, 1.25, 2, 2.625, 3]) {
    const old = Math.min(2, dpr)
    assert.equal(canvasDpr(358, 420, dpr), old)   // 390 phone, screen narrower than native
    assert.equal(canvasDpr(420, 420, dpr), old)   // exactly native
    assert.equal(canvasDpr(0, 420, dpr), old)     // not laid out yet
  }
})

t('canvasDpr: a scaled-up desktop screen gets a whole-pixel, capped, never-lower backing scale', () => {
  assert.equal(canvasDpr(493, 420, 1), 1.5)       // 1.17x on a DPR 1 monitor -> 1.5
  assert.equal(canvasDpr(1138, 480, 1), 2.5)      // vault 2.37x -> 2.5
  assert.equal(canvasDpr(1138, 480, 2), 3)        // capped at 3
  assert.equal(canvasDpr(430, 400, 2), 2.5)       // DPR 2 monitor, 1.075x -> 2.5 (never below the old 2)
  for (const [vw, vh] of [[480, 270], [390, 442], [420, 620], [400, 600], [480, 600], [320, 320]]) {
    for (const css of [vw + 1, vw * 1.3, vw * 2.4, vw * 4]) {
      const d = canvasDpr(css, vw, 1)
      assert.ok(Number.isInteger(vw * d) && Number.isInteger(vh * d), `${vw}x${vh} @${d} must be whole px`)
    }
  }
})

console.log(`fit.test: ${n} passed`)
