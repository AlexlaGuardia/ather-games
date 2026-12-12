// M544 s6a: the portrait touch HUD's pure parts (stick zone, floating stick read, when the HUD shows).
// Run: npx tsx src/app/voranyx/lib/touch-hud.test.ts
import * as T from './touch-hud'
import { readFileSync } from 'node:fs'

let pass = 0, fail = 0
const ok = (name: string, c: boolean) => { if (c) pass++; else { fail++; console.log('FAIL', name) } }
const near = (a: number | null, b: number) => a !== null && Math.abs(a - b) < 1e-9

// plan §5 numbers
ok('stick zone = left 60%', T.STICK_FRAC === 0.6)
ok('dead zone 10 px', T.STICK_DEAD === 10)
ok('boost button 72 px', T.BOOST_PX === 72)
ok('camera eased out ~15%', T.TOUCH_ZOOM > 0.8 && T.TOUCH_ZOOM < 0.9)
ok('portrait: taller than wide', T.PORTRAIT_H > 1)

// zone
ok('left edge in', T.inStickZone(0, 390))
ok('233 px of 390 in (59.7%)', T.inStickZone(233, 390))
ok('234 px of 390 out (60%)', !T.inStickZone(234, 390))
ok('right side out', !T.inStickZone(380, 390))
ok('off the left out', !T.inStickZone(-1, 390))
ok('zero-width screen: nothing', !T.inStickZone(0, 0))

// the floating stick
ok('no drag: no heading', T.stickRead(100, 100, 100, 100).heading === null)
ok('9 px: inside the dead zone', T.stickRead(100, 100, 109, 100).heading === null)
ok('10 px right: heading 0', near(T.stickRead(100, 100, 110, 100).heading, 0))
ok('drag down: heading +pi/2 (screen y down = world y down)', near(T.stickRead(50, 50, 50, 90).heading, Math.PI / 2))
ok('drag up: heading -pi/2', near(T.stickRead(50, 50, 50, 10).heading, -Math.PI / 2))
ok('drag left: heading pi', near(T.stickRead(50, 50, 0, 50).heading, Math.PI))
ok('diagonal up-right', near(T.stickRead(0, 0, 30, -30).heading, -Math.PI / 4))
const far = T.stickRead(0, 0, 300, 400)
ok('knob clamped to STICK_R', Math.abs(Math.hypot(far.kx, far.ky) - T.STICK_R) < 1e-9)
ok('clamped knob keeps the direction', Math.abs(Math.atan2(far.ky, far.kx) - Math.atan2(400, 300)) < 1e-9)
const short = T.stickRead(0, 0, 20, 0)
ok('a short drag: knob follows 1:1', short.kx === 20 && short.ky === 0)

// when it shows
ok('arcade (no flag): never, even on a phone', !T.touchHudOn(false, true, true, true))
ok('lives + mouse desktop: off', !T.touchHudOn(true, false, false, false))
ok('lives + coarse pointer: on', T.touchHudOn(true, true, false, false))
ok('lives + a touch seen: on', T.touchHudOn(true, false, true, false))
ok('lives + ?touch=1: on', T.touchHudOn(true, false, false, true))

// s6b: fill the phone height. s6a at 390x844: housing 576, screen 328x492 -> gaps 134 each
const h1 = T.fillScreenH(844, 576, 492, 328)
ok('fill: grows the screen into the dead space', h1 > 492)
ok('fill: gap above the housing = FILL_GAP after growing', Math.abs((844 - (576 + h1 - 492)) / 2 - T.FILL_GAP) < 1)
ok('fill: stable (a second pass keeps the height)', T.fillScreenH(844, 576 + h1 - 492, h1, 328) === h1)
ok('fill: never shorter than the s6a portrait', T.fillScreenH(600, 576, 492, 328) === Math.round(328 * T.PORTRAIT_H))
ok('fill: capped on a very tall view', T.fillScreenH(3000, 576, 492, 328) === Math.round(328 * T.PORTRAIT_MAX))
ok('fill: no width = unchanged', T.fillScreenH(844, 576, 492, 0) === 492)

// s6b: the first-run steer hint, once per device
const mem = () => { const m = new Map<string, string>(); return { getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => { m.set(k, v) } } }
const st = mem()
ok('hint: due on a fresh device', T.steerHintDue(st))
T.markSteerHint(st)
ok('hint: not due once marked', !T.steerHintDue(st))
ok('hint: key is voranyx-scoped', T.STEER_HINT_KEY.startsWith('voranyx.'))
ok('hint: no storage = never shown', !T.steerHintDue(null))
{
  const canon = readFileSync('/root/athernyx/CANON/game/shimmer-lines-batch-2026-12-12b.md', 'utf8')
  const row = canon.split('\n').find((l) => l.includes('`STEER_HINT_TEXT`')) ?? ''
  const main = row.split('|')[4]?.match(/`([^`]+)`/)?.[1]
  ok('hint: batch 12-12b is SIGNED', /^\*\*SIGNED/.test(canon))
  ok(`hint: the signed MAIN word for word (${main})`, !!main && T.STEER_HINT_TEXT === main)
}

console.log(`touch-hud: ${pass}/${pass + fail}`)
if (fail) process.exit(1)
