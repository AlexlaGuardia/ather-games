// BETA M523 s1 (walk 3, /root/cortex/watch/m510-walk3-2026-12-10.md): F1 the act-3 marker lost at the Station, F6 the get-in key cap.
// npx tsx src/app/shimmer/open/continent/m523-walk3.test.ts
import { readFileSync } from 'node:fs'
import { setSpineSpot, setSpineSpotOver, spineSpot, spotIn } from '../shared/spine-store'
import { capParts } from '../shared/key-caps'
import { BOARD_CARD, boardCardPad, driveHintPad } from '../shared/act2-courser-lines'

let pass = 0
const fails: string[] = []
const ok = (c: boolean, m: string) => { if (c) pass++; else fails.push(m) }
const here = (f: string) => readFileSync(new URL(f, import.meta.url), 'utf8')

// ── F1: the opening (its own React root, inside the Canvas) unmounts AFTER the page re-set 'veyra' (walk 3 r1) ──
{
  const desk = { zone: 'continent' as const, x: 230, z: -13 }, fig = { zone: 'continent' as const, x: 228, z: -10 }
  setSpineSpot('veyra', desk)                      // the page: Veyra's counter
  setSpineSpotOver('veyra', fig)                   // the opening's walking figure, each frame
  ok(spineSpot('veyra')?.x === fig.x, 'F1 while the opening walks her, the marker follows the figure')
  setSpineSpot('veyra', null); setSpineSpot('veyra', desk)   // opening -> false: the page's effect re-runs (cleanup + set) FIRST
  setSpineSpotOver('veyra', null)                  // ... and THEN the Canvas root's unmount cleanup
  ok(spineSpot('veyra')?.x === desk.x && spineSpot('veyra')?.z === desk.z, `F1 the r1 order: the opening's late cleanup leaves the counter's spot (${JSON.stringify(spineSpot('veyra'))})`)
  ok(spotIn('veyra', 'continent')?.x === desk.x, 'F1 spotIn (the guide) reads the same spot')
  setSpineSpot('veyra', null)
  ok(spineSpot('veyra') === null, 'F1 the page leaving clears it')
  const view = here('./station-open-view.tsx')
  ok(!/setSpineSpot\('veyra'/.test(view) && (view.match(/setSpineSpotOver\('veyra'/g) ?? []).length === 2, 'F1 the opening writes Veyra only through the overlay (frame + cleanup)')
}

// ── F6: the courser hints draw each quoted control as a key cap (signed text unchanged) ──
{
  const p = capParts(BOARD_CARD)
  ok(p.filter(q => q.cap).map(q => q.text).join() === 'E' && p.map(q => (q.cap ? `"${q.text}"` : q.text)).join('') === BOARD_CARD, `F6 'Press "E" to get in' = text + an E cap (${JSON.stringify(p)})`)
  ok(capParts(boardCardPad('playstation')).filter(q => q.cap).map(q => q.text).join() === '□', 'F6 the pad card: the pad button as a cap')
  ok(capParts(driveHintPad('xbox')).filter(q => q.cap).length === 3, 'F6 the pad drive hint: three caps')
  const hud = here('../shared/game-hud.tsx')
  ok(/l\.kind === 'item' \? <CapText text=\{l\.text\} \/>/.test(hud), 'F6 the HUD message line draws item lines (the hints) through CapText')
  ok(/<CapText text=\{card\} \/>/.test(here('./station-open-view.tsx')), 'F6 the opening cards use the same cap')
}

console.log(fails.length ? `m523-walk3: ${fails.length} FAILED\n - ${fails.join('\n - ')}` : `m523-walk3: ${pass} passed`)
process.exit(fails.length ? 1 : 0)
