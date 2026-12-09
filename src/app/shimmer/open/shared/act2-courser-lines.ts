// ── BETA M522 (Alex 12-09, ruled athernyx 2bb64f6): THE COURSER WAITS AT THE STATION, act 2 = the drive to the yard ──────────
// ★ lark 12-09c, SIGNED by Alex 12-09 (via the Jin hub; athernyx a92fee1 + pad hint 0f3fc6e,
// CANON/game/shimmer-lines-batch-2026-12-09c.md), MAIN, WORD FOR WORD. Test: continent/station-courser.test.ts reads the canon file.
import type { PadKind } from '@/lib/input/gamepad'
import { padName } from '@/lib/input/hints'
import type { CourseLine } from './station-course-lines'

/** station:keys-hand: directly after T2_DONE ('The berth's yours.'); the Courser keys enter the pack here */
export const KEYS_HAND: CourseLine = { scene: 'She slides a ring of keys across the counter.', line: "Keys to your own courser. It's waiting outside." }
/** act2:quest-go: set the moment the pass talk ends, held until yard:arrive (the HUD draws 'QUEST: ' itself) */
export const ACT2_QUEST_DRIVE = 'Drive to the yard.'
/** courser:board-card (keyboard): keys worn, the keeper within reach of the Courser, first time; clears when they get in */
export const BOARD_CARD = 'Press "E" to get in'
/** courser:board-card-pad (controller): X = use, named by the padName map (Xbox X, PlayStation Square) */
export const boardCardPad = (kind: PadKind) => `Press "${padName('X', kind)}" to get in`
/** drive.hint-pad: first time at the wheel, controller (left stick = drive and steer, A = handbrake, X = get in and out) */
export const driveHintPad = (kind: PadKind) => `"Left Stick" drive and steer · "${padName('A', kind)}" handbrake · "${padName('X', kind)}" get out`
/** T6_SCENE replacement (the mailbox no longer holds keys) */
export const T6_SCENE_NO_KEYS = 'A charred rifle and a folded note with a name on it in a square hand.'
/** item.keys.blurb replacement */
export const KEYS_BLURB = 'Keys to your own courser.'
