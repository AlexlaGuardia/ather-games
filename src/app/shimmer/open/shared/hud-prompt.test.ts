// BETA M218: the world prompt never enters the centre box (the middle 30% of the screen, both axes).
//   1. PLACEMENT: promptPlace at the screens we ship to, 1 and 2 lines, short and long text → no overlap with centreBox.
//   2. WIRING: no open-world page draws its own prompt at a centre-band % any more; they hand `prompts` to <GameHud>.
// Run: npx tsx src/app/shimmer/open/shared/hud-prompt.test.ts

import { readFileSync } from 'fs'
import { join } from 'path'
import { promptPlace, promptRect, overlapsCentre, centreBox, PROMPT_DESK_BOTTOM, objectiveLift, OBJECTIVE_BOTTOM, OBJECTIVE_H } from './hud-prompt'
import type { HudSize } from '../../ui/hud-flag'

let pass = 0, fail = 0
const ok = (c: boolean, m: string) => { if (c) pass++; else { fail++; console.log('  FAIL', m) } }

// ── 1. placement ──
const screens: [HudSize, number, number][] = [
  ['wide', 1920, 1080], ['wide', 2560, 1440], ['wide', 1440, 900], ['compact', 1366, 768], ['compact', 1280, 720], ['compact', 1024, 640],
  ['phone', 390, 844], ['phone', 360, 780], ['phone', 430, 932], ['phone', 375, 667], ['phone', 844, 390], ['phone', 932, 430], ['phone', 667, 375],
]
for (const [size, vw, vh] of screens) {
  const p = promptPlace(size, vw, vh)
  for (const lines of [1, 2]) for (const w of [120, 260, 600]) {
    const r = promptRect(p, vw, vh, lines, w)
    ok(!overlapsCentre(r, vw, vh), `${size} ${vw}x${vh} ${lines} line(s) w${w}: ${JSON.stringify(r)} clears ${JSON.stringify(centreBox(vw, vh).map(Math.round))}`)
    ok(r.x >= 0 && r.x + r.w <= vw && r.y >= 0 && r.y + r.h <= vh, `${size} ${vw}x${vh} ${lines}/${w}: on screen ${JSON.stringify(r)}`)
  }
}
// desktop: bottom-centre, the free slot; the phone never centres (bottom-centre is the hotbar + the near pills)
ok(promptPlace('wide', 1920, 1080).align === 'center' && promptPlace('wide', 1920, 1080).bottom === PROMPT_DESK_BOTTOM, 'desktop: bottom-centre')
ok(PROMPT_DESK_BOTTOM > 16 + 90, 'desktop: above the continent MPH readout (bottom 16, ~90 tall)')
ok(promptPlace('phone', 390, 844).align === 'left' && promptPlace('phone', 844, 390).align === 'left', 'phone: left edge, both orientations')
// the model itself: a rect dead in the middle overlaps, one in a corner does not (else every assert above is vacuous)
ok(overlapsCentre({ x: 900, y: 500, w: 120, h: 30 }, 1920, 1080), 'model: a centred rect overlaps')
ok(overlapsCentre({ x: 135, y: 489, w: 120, h: 30 }, 390, 844), 'model: the OLD 58% prompt at 390x844 overlaps')
ok(!overlapsCentre({ x: 10, y: 10, w: 120, h: 30 }, 1920, 1080), 'model: a corner rect clears')

// ── 2. wiring ──
const root = join(__dirname, '..')
for (const page of ['ather/page.tsx', 'continent/page.tsx']) {
  const src = readFileSync(join(root, page), 'utf8')
  ok(/\bprompts=\{\[/.test(src), `${page}: hands its prompts to <GameHud>`)
  ok(!/padPrompt\([^)]*\)[^\n]*<\/div>/.test(src), `${page}: no prompt drawn in a page div`)
  const centred = [...src.matchAll(/top: '(\d+)%'/g)].map(m => +m[1]).filter(n => n >= 35 && n <= 65 && n !== 50)
  // 42% = "Click to resume" (pointer released: the game is paused, the centre is the right place), allowed by name only
  const allowed = [...src.matchAll(/top: '42%'[^\n]*Click to resume/g)].length
  ok(centred.length === allowed, `${page}: nothing else pinned in the centre band (${centred.join(',') || 'none'}; resume pills ${allowed})`)
}
const hud = readFileSync(join(__dirname, 'game-hud.tsx'), 'utf8')
ok((hud.match(/<HudPrompts lines=\{allPrompts\}/g) ?? []).length === 2, 'game-hud: the slot is drawn in both layouts (phone + desktop)')
// M194: the slot carries the page's prompts plus the tutorial's tool beat (never the beat alone)
ok(/allPrompts[^\n]*=[^\n]*\n?[^\n]*\[\.\.\.prompts, \{ text: toolBeatLine/.test(hud) && /: prompts\n/.test(hud), 'game-hud: allPrompts = the page prompts (+ the M194 beat line)')

// BETA M402 s8d: the continent's objective line (trade-ui, bottom OBJECTIVE_BOTTOM) under the prompt stack: lifted clear of it
for (const [vw, vh] of [[1280, 800], [1920, 1080], [1366, 768]] as const) {
  const p = promptPlace('wide', vw, vh, objectiveLift()), r = promptRect(p, vw, vh, 2, 300)
  ok(vh - r.y - r.h >= OBJECTIVE_BOTTOM + OBJECTIVE_H, `${vw}x${vh}: 'E · Get in' sits above the quest line (stack bottom ${vh - r.y - r.h} >= ${OBJECTIVE_BOTTOM + OBJECTIVE_H})`)
  ok(!overlapsCentre(r, vw, vh), `${vw}x${vh}: lifted, still out of the centre box`)
}
ok(promptPlace('wide', 1280, 800).bottom === PROMPT_DESK_BOTTOM && promptPlace('wide', 1280, 800, 0).bottom === PROMPT_DESK_BOTTOM, 'no objective: the stack where it was')
ok(readFileSync(join(__dirname, '../trade-ui.tsx'), 'utf8').includes('bottom: OBJECTIVE_BOTTOM,'), 'trade-ui draws the objective line at OBJECTIVE_BOTTOM')
ok(/promptLift=\{objective \? objectiveLift\(\) : 0\}/.test(readFileSync(join(__dirname, '../continent/page.tsx'), 'utf8')), 'the continent lifts the prompts while its objective line is up')
ok((hud.match(/<HudPrompts lines=\{allPrompts\} size=\{size\} vw=\{vw\} vh=\{vh\} lift=\{promptLift\} \/>/g) ?? []).length === 2, 'game-hud passes the lift in both layouts')

console.log(`hud-prompt: ${pass} pass, ${fail} fail`)
process.exit(fail ? 1 : 0)
