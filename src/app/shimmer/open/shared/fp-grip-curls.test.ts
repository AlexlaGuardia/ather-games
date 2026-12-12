// M562 s4 (Alex 12-12: the finger curls "only when gripping"): the right mitt wears the GRIP_CURL_* set while the rinstick is in it
// (held-rod.tsx counts fpGrip.rod), the open CURL_* set otherwise; the left mitt always the open set.
// Run: npx tsx src/app/shimmer/open/shared/fp-grip-curls.test.ts
import { FP, FP_DEFAULTS, fpGrip } from './fp-hands-pose'
import { fpCurls } from './open-hands'
let fails = 0
const check = (name: string, ok: boolean, detail = '') => { if (!ok) fails++; console.log(ok ? 'ok  ' : 'FAIL', name, detail) }
const grip = { index: FP_DEFAULTS.GRIP_CURL_INDEX, middle: FP_DEFAULTS.GRIP_CURL_MIDDLE, flipper: FP_DEFAULTS.GRIP_CURL_FLIPPER, thumb: FP_DEFAULTS.GRIP_CURL_THUMB }
const open = { index: FP_DEFAULTS.CURL_INDEX, middle: FP_DEFAULTS.CURL_MIDDLE, flipper: FP_DEFAULTS.CURL_FLIPPER, thumb: FP_DEFAULTS.CURL_THUMB }
const eq = (a: object, b: object) => JSON.stringify(a) === JSON.stringify(b)
check('no rod: right mitt open (Rest / Run / Jump / Cast)', fpGrip.rod === 0 && eq(fpCurls(1), open), JSON.stringify(fpCurls(1)))
fpGrip.rod = 1
check('rod in the mitt: right mitt closed round it (12-12 grip curls)', eq(fpCurls(1), grip) && grip.index === 1 && grip.thumb === 0.45, JSON.stringify(fpCurls(1)))
check('rod in the mitt: the left stays open', eq(fpCurls(-1), open))
FP.GRIP_CURL_THUMB = 0.2
check('the grip sliders drive the gripping mitt live', fpCurls(1).thumb === 0.2)
FP.GRIP_CURL_THUMB = FP_DEFAULTS.GRIP_CURL_THUMB; fpGrip.rod = 0
check('rod put away: open again', eq(fpCurls(1), open))
console.log(fails ? `${fails} FAILED` : 'all ok')
process.exit(fails ? 1 : 0)
