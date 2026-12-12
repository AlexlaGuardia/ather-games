// M562 s4 (Alex 12-12: "the tilt, is more of a flat turn.. the roll is a virticle flip.. and we are still missing the horizontal
// roll"): what each glove rotation slider DOES on screen, measured (rotWord), and the new REST_YAW (Rest's missing roll):
// default 0 keeps the 12-11 look exactly; moving it spins the glove about the view's forward axis (camera Z) and nothing else.
// Run: npx tsx src/app/shimmer/open/shared/fp-hands-axes.test.ts
import { FP, FP_DEFAULTS, newFpState, stepFpHands, eulerQ, angleQ, rotAxis, rotWord, type FpInput, type Quat } from './fp-hands-pose'
let fails = 0
const check = (name: string, ok: boolean, detail = '') => { if (!ok) fails++; console.log(ok ? 'ok  ' : 'FAIL', name, detail) }
const IN: FpInput = { now: 1e6, speed: 0, airborne: false, hidden: false, castAt: -Infinity, working: false }
const settle = (i: Partial<FpInput> = {}) => { const s = newFpState(); let r = stepFpHands(s, { ...IN, ...i }, 0.05); for (let n = 0; n < 400; n++) r = stepFpHands(s, { ...IN, ...i }, 0.05); return { R: { ...r.R }, L: { ...r.L } } }
const mul = (a: Quat, b: Quat): Quat => [a[3] * b[0] + a[0] * b[3] + a[1] * b[2] - a[2] * b[1], a[3] * b[1] - a[0] * b[2] + a[1] * b[3] + a[2] * b[0], a[3] * b[2] + a[0] * b[1] - a[1] * b[0] + a[2] * b[3], a[3] * b[3] - a[0] * b[0] - a[1] * b[1] - a[2] * b[2]]
/** the camera-space axis a -> b turns about (unit) */
const axisOf = (a: Quat, b: Quat) => { let d = mul(b, [-a[0], -a[1], -a[2], a[3]]); if (d[3] < 0) d = d.map(v => -v) as Quat; const n = Math.hypot(d[0], d[1], d[2]) || 1; return [d[0] / n, d[1] / n, d[2] / n] }
const f = (v: number[]) => v.map(x => x.toFixed(3)).join(',')

// 1. REST_YAW ships at 0 and the rest glove is the 12-11 attitude exactly
check('REST_YAW default is 0', FP_DEFAULTS.REST_YAW === 0)
const base = settle()
check('rest R at default = eulerQ(PITCH, 0, ROLL) (the 12-11 look)', angleQ(base.R.q, eulerQ(FP.PITCH, 0, FP.ROLL)) < 1e-6)
check('rest L at default = eulerQ(PITCH, 0, -ROLL)', angleQ(base.L.q, eulerQ(FP.PITCH, 0, -FP.ROLL)) < 1e-6)

// 2. moving REST_YAW rolls the glove about the view's forward axis; the other two axes stay put, the position too
FP.REST_YAW = 0.3
const yawed = settle()
FP.REST_YAW = 0
const aR = axisOf(base.R.q, yawed.R.q), aL = axisOf(base.L.q, yawed.L.q)
check('REST_YAW: the right glove turns about camera Z (forward)', Math.abs(aR[2]) > 0.99 && Math.abs(aR[0]) < 0.01 && Math.abs(aR[1]) < 0.12, f(aR))
check('REST_YAW: by the amount moved', Math.abs(angleQ(base.R.q, yawed.R.q) - 0.3) < 1e-3, angleQ(base.R.q, yawed.R.q).toFixed(4))
check('REST_YAW: the left glove mirrors it (opposite way round the same axis)', Math.abs(aL[2]) > 0.99 && Math.sign(aL[2]) === -Math.sign(aR[2]), f(aL))
check('REST_YAW: the gloves do not move', ['x', 'y', 'z'].every(k => Math.abs((base.R as any)[k] - (yawed.R as any)[k]) < 1e-9 && Math.abs((base.L as any)[k] - (yawed.L as any)[k]) < 1e-9))
// and the Hold pose it blends to is untouched at REST_YAW 0 (HOLD_YAW stays absolute)
const held = settle({ holding: true, holdW: 1 })
check('hold attitude unchanged (= eulerQ(HOLD_PITCH, HOLD_YAW, HOLD_ROLL))', angleQ(held.R.q, eulerQ(FP.HOLD_PITCH, FP.HOLD_YAW, FP.HOLD_ROLL)) < 1e-6)

// 3. rotWord measures the slider, not its name: at the shipped tune PITCH = flip, ROLL = turn (Alex: 'tilt' and 'roll' read
//    wrong), REST_YAW = roll; Hold's three are flip / roll / turn; a jump / cast PITCH offset is a flip
const word = (e: [number, number, number], w: 'x' | 'y' | 'z') => rotWord(e[0], e[1], e[2], w)
const R0: [number, number, number] = [FP.PITCH, 0, FP.ROLL], H0: [number, number, number] = [FP.HOLD_PITCH, FP.HOLD_YAW, FP.HOLD_ROLL]
check('rest PITCH = flip', word(R0, 'x') === 'flip')
check('rest ROLL = turn', word(R0, 'z') === 'turn', f(rotAxis(...R0, 'z')))
check('rest REST_YAW = roll', word(R0, 'y') === 'roll', f(rotAxis(...R0, 'y')))
check('hold PITCH / YAW / ROLL = flip / roll / turn', word(H0, 'x') === 'flip' && word(H0, 'y') === 'roll' && word(H0, 'z') === 'turn')
check('a glove with no pitch: Z is a roll, Y a turn (the words follow the attitude)', word([0, 0, 0], 'z') === 'roll' && word([0, 0, 0], 'y') === 'turn' && word([0, 0, 0], 'x') === 'flip')
// rotWord agrees with the rig: the measured axis of a real ROLL nudge in the stepper is the one rotAxis names
FP.ROLL += 0.01; const nudged = settle(); FP.ROLL -= 0.01
const ra = axisOf(base.R.q, nudged.R.q), pa = rotAxis(...R0, 'z')
check('rotAxis = the stepper\'s own turn axis (ROLL nudge)', Math.abs(Math.abs(ra[0] * pa[0] + ra[1] * pa[1] + ra[2] * pa[2]) - 1) < 1e-3, `${f(ra)} vs ${f(pa)}`)
// a parent turns the axis: under a quarter-turn about X, a Z change becomes a camera Y (turn)
check('rotAxis with a parent turns the axis by it', rotWord(0, 0, 0, 'z', eulerQ(-Math.PI / 2, 0, 0)) === 'turn')

console.log(fails ? `${fails} FAILED` : 'all ok')
process.exit(fails ? 1 : 0)
