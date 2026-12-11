// ── BACK AT THE STATION, the spine's act 3 lines (BETA M402 s3) ───────────────────────────────────────────────────────
// ★ SIGNED by Alex 12-03 eve: CANON/game/shimmer-lines-batch-2026-12-03i.md (lark 12-03i, athernyx 08f25d8), WORD FOR WORD,
// every line MAIN. Rulings athernyx 45a85bc / af389ff: G1 Gale Haven = PARTS FOR THE SHIP (the Sky Port sells them); the
// Rune Hold gate = the square's Ather gate, a travelers' shortcut. Scene boxes go through spine.ts › sceneFor (the keeper's
// chosen name for 'the Player'). `reply` = the Player's own word (the script's `>` line), shown as the answer button.
// ★ M523 s3: the two [SCENE:] lines are lark 12-10a F2 MAIN (SIGNED Alex 12-10, athernyx d8a63b3): printed as narration to the
// keeper, never 'the Player'. Test: shared/spine.test.ts reads 03i, shared/act4-hollis-lines.test.ts reads 12-10a.
import type { CourseLine } from './station-course-lines'

export interface StationLine extends CourseLine { reply?: string }

/** T9 Veyra, after the yard [trigger: station:veyra-return + station:veyra-ship] the Player talks to her after the yard */
export const T9_RETURN: readonly StationLine[] = [
  { scene: 'She sees you coming and puts the pen down.', line: 'Did he say where?', reply: 'No.' },
  { line: 'No. He wouldn\'t. Not to me.' },
  { line: 'And the ship? Don\'t answer. I know the state of it.' },   // lark 12-10d D2 re-sign (no em dash)
  { line: 'It needs a part. Parts need hands. Hollis keeps the manatech shop here in Rune Hold.' },
  { line: 'Go and ask him.' },
]
/** T10 The gate in the square [trigger: station:veyra-gate] fires after T9; then the map opens, Gale Haven is uncovered */
// lark 12-10d D1 re-sign (SIGNED Alex 12-10, MAIN): Veyra points, Hollis explains (his 12-10c lines keep the Sky Port and the
// gate route), Veyra owns the gate's warning. T10.2 is cut; the signed scene stays between the first line and the warning.
export const T10_GATE: readonly StationLine[] = [
  { line: 'Hollis will tell you what it needs. The parts are in Gale Haven.' },
  { scene: "She taps the map on her desk, once, at a spot you can't make out.", line: "Nobody asks what's on the other side of the old gate. I'd not make a habit of it." },
]
/** T10 [trigger: map:unlock-galehaven] the map opens */
export const T10_MAP = 'Map updated. Gale Haven.'
/** T10 [trigger: station:veyra-bark] the Player talks to Veyra again after T10 */
export const T10_BARK = 'Hollis. Then the gate. Go on.'

/** the continent place T10 uncovers on the map (towns/gale-haven.ts) */
export const GALE_HAVEN_ID = 'gale-haven'
