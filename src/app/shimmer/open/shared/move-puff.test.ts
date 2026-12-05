// Run: npx tsx src/app/shimmer/open/shared/move-puff.test.ts
// BETA M443 THE PUFF FAMILY (Alex 12-05 at the Move Bench, on Hush): one set of puff knobs, declared ONCE (move-shape-core
// PUFF_PARAMS), carried by every shape that draws puffs; defaults = Alex's current Hush look; PUFF + LINE lays the cloud along a
// LINE wall. The GPU layer (move-shape.ts) is driven here too (three builds its meshes without a GL context).
import { readFileSync } from 'node:fs'
import {
  cleanShape, domeAlpha, puffAlpha, puffDiameter, puffLineSeat, puffSeat, lineReach, DOME_MAX_PUFFS, PUFF_DEFAULTS, PUFF_PARAMS, PUFF_SHAPES,
  SHAPE_DEFAULTS, SHAPE_PARAMS, type DomeShape,
} from './move-shape-core'
import { cleanEntry, puffLineOf, savedMoveFx, lineOf } from './move-fx'
import { inWallLine, lineAngleAcross } from './wall-line'
import { ShapeLayer } from './move-shape'
import SAVED_JSON from './move-fx.json'

let pass = 0
const fails: string[] = []
const ok = (c: unknown, m: string) => { if (c) pass++; else fails.push(m) }
const near = (a: number, b: number, e = 1e-9) => Math.abs(a - b) <= e

// ── A. declared once, carried by every puff shape ──
const KEYS = ['puffSize', 'puffRange', 'rise', 'bob', 'drift', 'fadeIn', 'fadeOut', 'softness']
ok(PUFF_PARAMS.map(p => p.key).join() === KEYS.join(), `the puff knob set: ${PUFF_PARAMS.map(p => p.key)}`)
ok(PUFF_SHAPES.length > 0 && PUFF_SHAPES.includes('dome'), 'the dome draws puffs')
for (const k of PUFF_SHAPES) {
  ok(PUFF_PARAMS.every(p => SHAPE_PARAMS[k].includes(p)), `${k}: carries every PUFF_PARAMS declaration (the same objects, not copies)`)
  ok(SHAPE_PARAMS[k].some(p => p.key === 'density'), `${k}: keeps its puff count`)
  for (const p of PUFF_PARAMS) ok((SHAPE_DEFAULTS[k] as unknown as Record<string, number>)[p.key] === PUFF_DEFAULTS[p.key as keyof typeof PUFF_DEFAULTS], `${k}.${p.key}: default = PUFF_DEFAULTS`)
}
ok(!SHAPE_PARAMS.ring.some(p => PUFF_PARAMS.includes(p as never)), 'the ring draws no puffs: no puff knobs')
for (const p of PUFF_PARAMS) {
  const d = PUFF_DEFAULTS[p.key as keyof typeof PUFF_DEFAULTS]
  ok(d >= p.min && d <= p.max, `${p.key}: default ${d} inside [${p.min}, ${p.max}]`)
  ok(p.label.startsWith('puff '), `${p.key}: its slider says it is a puff knob ("${p.label}")`)
}
// the cleaner: puff knobs clamp to their bounds, bad ones keep the default
const C = cleanShape({ kind: 'dome', puffSize: 99, puffRange: -1, rise: 'x', bob: NaN, drift: 0.3, fadeIn: 9, fadeOut: 0, softness: 2 }) as DomeShape
ok(C.puffSize === 3 && C.puffRange === 0 && C.rise === PUFF_DEFAULTS.rise && C.bob === PUFF_DEFAULTS.bob && C.drift === 0.3 && C.fadeIn === 3 && C.fadeOut === 0.05 && C.softness === 2, 'puff knobs clamp, bad fields keep defaults')
ok(JSON.stringify(cleanShape(JSON.parse(JSON.stringify(C)))) === JSON.stringify(C), 're-clean is identical')

// ── B. ★ defaults == Alex's Hush, exactly ──
const raw = (SAVED_JSON as Record<string, { shape?: Record<string, unknown> }>)['keeper:hush'].shape!
const hush = savedMoveFx('keeper:hush')!.shape as DomeShape
ok(hush.kind === 'dome', 'Hush is a cloud')
for (const k of Object.keys(raw)) ok(hush[k as keyof DomeShape] === raw[k], `Hush ${k} = ${raw[k]} as Alex saved it`)
ok(raw.radius === 5 && raw.density === 12 && raw.churn === 0.35 && raw.opacity === 0.45, 'Hush as Alex tuned it (radius 5, 12 puffs, churn 0.35, opacity 0.45)')
ok(KEYS.every(k => !(k in raw)), 'Alex\'s saved Hush carries no puff keys yet: it plays the defaults')
ok(KEYS.every(k => hush[k as keyof DomeShape] === PUFF_DEFAULTS[k as keyof typeof PUFF_DEFAULTS]), 'the game reads Hush with the puff defaults')
// the old hard-coded formulas, reproduced: envelope 0.35 in / 0.8 out, size reach x (0.9 + 0.15 sin(0.9t + 1.7i))
const oldAlpha = (s: DomeShape, t: number) => (t < 0 || t > s.duration) ? 0 : Math.min(Math.min(1, t / 0.35), Math.min(1, (s.duration - t) / 0.8)) * s.opacity
let envSame = true, sizeSame = true
for (let t = -0.5; t <= hush.duration + 0.5; t += 0.05) {
  if (!near(puffAlpha(hush, t), oldAlpha(hush, t)) || !near(domeAlpha(hush, t), oldAlpha(hush, t))) envSame = false
  for (let i = 0; i < 12; i++) if (!near(puffDiameter(hush, 5, t, i), 5 * (0.9 + 0.15 * Math.sin(t * 0.9 + i * 1.7)))) sizeSame = false
}
ok(envSame, 'Hush fades in and out exactly as before (0.35 s / 0.8 s)')
ok(sizeSame, 'Hush puffs are exactly the old size (0.9 +/- 0.15 x radius)')
// the shader: its uniform defaults are PUFF_DEFAULTS and the falloff at softness 1 is the old (1-d^2)^2
const SRC = readFileSync(new URL('./move-shape.ts', import.meta.url), 'utf8')
const uni = (u: string) => Number(SRC.match(new RegExp(`${u}: \\{ value: ([0-9.]+) \\}`))?.[1])
ok(uni('uSize') === PUFF_DEFAULTS.puffSize && uni('uRange') === PUFF_DEFAULTS.puffRange && uni('uBob') === PUFF_DEFAULTS.bob && uni('uRise') === 0 && uni('uDrift') === 0 && uni('uSoft') === 1, 'shader uniforms start at the puff defaults')
ok(SRC.includes('pow(1.0 - d * d, 2.0 * uSoft)') && SRC.includes('uSize + uRange * sin(t * 0.9 + i * 1.7)') && SRC.includes('uBob * uRef * sin(t * 1.3 + i)'), 'shader runs the declared knobs (softness 1 = (1-d^2)^2)')

// ── C. the GPU layer: a dome sits where it always did; the knobs reach the shader ──
const L = new ShapeLayer()
L.play(hush, 0, 0, 0, 5, 0)
const seat = () => L.dome.geometry.getAttribute('aSeat').array as Float32Array
let domeSame = true
for (let i = 0; i < 12; i++) { const p = puffSeat(i, 12); for (let a = 0; a < 3; a++) if (!near(seat()[i * 3 + a], p[a] * 5, 1e-5)) domeSame = false }
ok(domeSame && L.dome.count === 12, 'Hush: 12 puffs at the old dome seats (unit seat x radius)')
ok(L.puffNow.line === null && L.puffNow.reach === 5 && L.puffNow.size === 0.9 && L.puffNow.soft === 1, 'a dome: reach = radius, default knobs on the GPU')
L.play({ ...hush, puffSize: 1.6, rise: 0.4, drift: 0.2, softness: 2 }, 0, 0, 0, 5, 0)
ok(L.puffNow.size === 1.6 && L.puffNow.rise === 0.4 && L.puffNow.drift === 0.2 && L.puffNow.soft === 2, 'a tuned puff reaches the shader (size, rise, drift, softness)')

// ── D. ★ PUFF + LINE: the cloud laid along a LINE wall ──
const len = 9, w = 1.8, n = 12
const S = Array.from({ length: n }, (_, i) => puffLineSeat(i, n, len, w))
ok(S.every(([al, up, ac]) => Math.abs(al) < len / 2 && up > 0 && Math.abs(ac) <= w / 2), 'line seats: inside the line, above the ground')
ok(S.every((s, i) => i === 0 || s[0] > S[i - 1][0]) && near(S[0][0], -S[n - 1][0], 1e-9), 'line seats run end to end, evenly, centred')
ok(near(S[1][0] - S[0][0], len / n, 1e-9), 'one puff every len/n m')
ok(lineReach(w) === w / 2, 'a line\'s reach is half its width')
const ang = lineAngleAcross(0.6, -0.8), cx = 3, cz = -2
L.play({ ...hush, density: 16 }, cx, 0, cz, 5, 0, { ang, len, w })
const A = seat()
let onLine = true
for (let i = 0; i < 16; i++) if (!inWallLine(cx, cz, { ang, len, w }, cx + A[i * 3], cz + A[i * 3 + 2])) onLine = false
let frame = true
for (let i = 0; i < 16; i++) {
  const [al, , ac] = puffLineSeat(i, 16, len, w, hush.puffSize), ux = Math.cos(ang), uz = Math.sin(ang), dx = A[i * 3], dz = A[i * 3 + 2]
  if (!near(dx * ux + dz * uz, al, 1e-5) || !near(dx * uz - dz * ux, ac, 1e-5)) frame = false
}
ok(frame, 'each puff sits at its own seat in the line\'s frame (along + across, wall-line.ts axes)')
ok(onLine && L.dome.count === 16, 'the GPU lays every puff on the line wall (wall-line inWallLine), at the line\'s angle')
const far = Math.max(...Array.from({ length: 16 }, (_, i) => Math.hypot(A[i * 3], A[i * 3 + 2])))
ok(far > len / 2 - len / 16 - 0.5, 'the puffs reach the line\'s ends (not a dome in the middle)')
ok(L.puffNow.line?.len === len && L.puffNow.reach === w / 2, 'a line: reach = half its width')
ok(DOME_MAX_PUFFS === 24 && (cleanShape({ kind: 'dome', density: 30 }) as DomeShape).density === 24, 'up to 24 puffs (a long mist line)')
// which moves get it: a cloud saved as a LOCATION with the Line shape
const base = cleanEntry({ base: 'puff', shape: { kind: 'dome' } }, 'keeper:hush')
ok(puffLineOf('keeper:hush', base) === null, 'Hush as saved: a dome, not a line')
const asLine = cleanEntry({ base: 'puff', shape: { kind: 'dome' }, targeting: 'location', wallShape: 'line', lineLen: 12, lineWidth: 2 }, 'keeper:hush')
ok(JSON.stringify(puffLineOf('keeper:hush', asLine)) === JSON.stringify({ len: 12, w: 2 }) && JSON.stringify(puffLineOf('keeper:hush', asLine)) === JSON.stringify(lineOf('keeper:hush', asLine)), 'puff + Line: the cloud takes the saved line (12 m x 2 m)')
ok(puffLineOf('keeper:hush', { ...asLine, wallShape: 'disc' }) === null, 'puff + Disc: a dome')
ok(puffLineOf('keeper:hush', { ...asLine, targeting: 'self' }) === null, 'not a location: a dome')
ok(puffLineOf('keeper:firewall', cleanEntry({ base: 'puff', shape: { kind: 'ring' }, targeting: 'location', wallShape: 'line' }, 'keeper:firewall')) === null, 'a ring on a line: no puffs')
// the game + the bench pass the line through (source pins: both hosts call play with puffLineOf)
const VIEW = readFileSync(new URL('./move-fx-view.ts', import.meta.url), 'utf8')
const BENCH = readFileSync(new URL('../../dev/editors/moves-bench/MoveBench.tsx', import.meta.url), 'utf8')
const COMBAT = readFileSync(new URL('../ather/combat-layer.tsx', import.meta.url), 'utf8')
ok(/const PL = puffLineOf\(key, e\)[\s\S]{0,200}l\.play\(e\.shape, g\.x, g\.y, g\.z, r, undefined, PL \? \{ ang: lineAngleAcross\(fwd\.x, fwd\.z\), \.\.\.PL \} : null\)/.test(VIEW), 'the Wilds cast lays the cloud along its line, across the aim')
ok(/const PL = puffLineOf\(sel\.current, e\)[\s\S]{0,200}layer\.play\(sh, [^\n]*EPOCH, PL \?/.test(BENCH), 'the bench lays it too')
ok(COMBAT.includes('play(s, hf.x, hf.y, hf.z, hf.r, undefined, hf.line ?? null)'), 'a held line field\'s cloud lies along it')
L.dispose()

if (fails.length) { for (const f of fails) console.log('FAIL', f); console.log(`move-puff: ${pass} passed, ${fails.length} failed`); process.exit(1) }
console.log(`move-puff: ${pass} passed, 0 failed`)
