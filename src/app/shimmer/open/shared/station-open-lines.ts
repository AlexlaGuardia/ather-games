// ── THE GAME OPENING (BETA M432): Veyra mid-conversation on the course, move + look, the glove, Morel's menu line, she goes in ──
// ★ SIGNED by Alex 12-05: CANON/game/shimmer-lines-batch-2026-12-05c.md (lark 12-05c REVISED, athernyx 6499d21), all MAIN, WORD FOR WORD.
// The four T1 station:course-intro rows (station-course-lines.ts) are RETIRED by this batch: open-1/open-2 and open-exit-1/2 replace them.
// ★ The course's Repeater HUD line: SIGNED lark 12-05e (athernyx 0023eda), MAIN, by the active device.
// Test: shared/lines-12-05c.test.ts reads both canon files.
// ★ M432 s6: lark 12-09a SIGNED by Alex 12-09 (CANON/game/shimmer-lines-batch-2026-12-09a.md, athernyx 2056657), all MAIN, WORD FOR
// WORD: open-2, open-look-done, open-menu and open-exit-2 CHANGED; open-harbor, the glove cards, open-repeater, open-exit-3 NEW.
// Test: shared/lines-12-09a.test.ts reads the canon file.

import { padName } from '@/lib/input/hints'
import type { PadKind } from '@/lib/input/gamepad'

/** station:open-1 — the first frame after character creation, Veyra already talking */
export const OPEN_1 = '...and the berths are always full. Nobody gets one for the asking.'
/** station:open-2 — directly after open-1 */
export const OPEN_2 = "There you are, Kael's grandchild. Your grandfather never stood still either. Walk about."
/** station:open-move-done — the Player walked a few steps */
export const OPEN_MOVE_DONE = 'Good. Now look about you.'
/** station:open-look-done — the view turned */
export const OPEN_LOOK_DONE = 'This is the Travelers Station. Everything that flies out of Rune Hold leaves from here.'
/** station:open-harbor (12-09a) — directly after open-look-done: who she is, what a berth is */
export const OPEN_HARBOR = "I'm the harbor-master. The berths are mine to give."
/** station:open-glove — she points at the glove */
export const OPEN_GLOVE = 'That glove of yours. Listen to it more.'
/** station:open-hand — the hand-off */
export const OPEN_HAND = 'Go on. It knows the rest.'
/** station:open-menu — MOREL, the voice from the keeper's own glove (no figure, no portrait) */
export const OPEN_MENU = 'Right. Anything you want to change lives in the menu. Sound, controls, the rest.'
/** station:open-repeater (12-09a) — after the menu closes, before the briefing. [SCENE: She holds out the Repeater, grip first.] */
export const OPEN_REPEATER = 'Here. A Repeater. Point it at the targets and nothing else.'
/** station:open-exit-1 — her last words before she walks */
export const OPEN_EXIT_1 = 'Three stops on the path. Targets at each, and some of them move.'
/** station:open-exit-2 (12-09a, REPLACED) — directly after open-exit-1: the clock and par */
export const OPEN_EXIT_2 = 'The clock starts at the buzzer. Par is 0:45.'
/** station:open-exit-3 (12-09a, NEW) — as she turns for the door */
export const OPEN_EXIT_3 = "I'll be at the counter."

/** the speaker of station:open-menu (canon: Morel, the gem's voice, world/network.md) */
export const MOREL_NAME = 'Morel'

// ── the cards (01d card rule: the BOUND key quoted; the mouse and sticks keep the quoted-control style) ──
/** station:open-move (keyboard): the four bound move keys, forward / left / back / right */
export const moveCardKeys = (forward: string, left: string, back: string, right: string) => `Press "${forward}" "${left}" "${back}" "${right}" to move`
/** station:open-move (controller) */
export const MOVE_CARD_PAD = 'Push "Left Stick" to move'
/** station:open-look (keyboard + mouse) */
export const LOOK_CARD_KEY = 'Move the mouse to look around'
/** station:open-look (controller) */
export const LOOK_CARD_PAD = 'Push "Right Stick" to look around'
/** station:open-menu-card */
export const MENU_CARD = 'Press "O" to open the menu'
/** station:open-glove-card (12-09a): the BOUND signature key quoted (keymap: KeyX, "X") */
export const gloveCardKey = (key: string) => `Press "${key}" to cast`
/** station:open-glove-card-pad (12-09a): the signature chord (pad.ts: RB + LB), named by the pad's family as every pad card */
export const gloveCardPad = (kind: PadKind | null) => {
  const k = kind === 'playstation' ? 'playstation' : 'xbox'
  return `Press "${padName('RB', k)}" and "${padName('LB', k)}" together to cast`
}
/** station:open-menu-card (controller), lark 12-05f SIGNED (athernyx 3a164bb): the Start button (pad.ts START = KeyO), named by the
 *  pad's family through the same name map as every pad hint: "Menu" on an Xbox pad (the signed line), "Options" on a PlayStation pad.
 *  A generic pad reads the signed "Menu" too (its fallback name, "Start", is not the signed word). */
export const menuCardPad = (kind: PadKind | null) => `Press "${padName('START', kind === 'playstation' ? 'playstation' : 'xbox')}" to open the menu`

// ── lark 12-05e: station:course-repeater-hud (the run starts, the Repeater goes in hand), by the active device ──
export const REPEATER_HUD_MOUSE = 'Repeater · click fires, right click aims'
export const REPEATER_HUD_PAD = 'Repeater · "Right Trigger" fires, "Left Trigger" aims'
/** lark 12-06a §2 MAIN (SIGNED 12-10, athernyx 5e08f0d): the PlayStation form; every other controller keeps the signed Xbox line */
export const REPEATER_HUD_PAD_PS = 'Repeater · "R2" fires, "L2" aims'
export const repeaterHudPad = (kind: PadKind | null) => kind === 'playstation' ? REPEATER_HUD_PAD_PS : REPEATER_HUD_PAD
/** seconds the Repeater line stays up (an instruction; the item line's own 1.8 s is for a slot name, gone before it is read) */
export const REPEATER_HUD_TTL = 6
