// VORANYX life game (M544 s3b) UNSIGNED PLACEHOLDER labels. NOT canon, NOT in lines.ts on purpose.
// A first-time-player clarity pass (reviewer FAIL on s3) needed labels no signed batch has. @lark owes every row here
// (asked via Magii 12-11, row M544 s3b). When a signed batch lands, move the signed value into lines.ts (its test reads
// the canon file) and delete the row here. Shown only behind ?lives=1.
// lines-pending.test.ts keeps every key out of LINES, so a placeholder can never pass as a signed word.

export const PENDING = {
  'voranyx.ui.points': 'points', // beside the diamond on a slot and in the run HUD
  'voranyx.ui.banks': 'banks', // the cue beside the return chip: `banks 3 <diamond>`
  'voranyx.ui.sink': 'returning, still hittable', // the label over the 3 s sink bar
  'voranyx.ui.back': 'back', // the memorial card's button (was a bare arrow)
  'voranyx.ui.name': 'name', // the hatch name field's placeholder
  'voranyx.help.points': 'points come from growing in a run. return to keep them. a fall loses them.',
  'voranyx.help.return': 'return opens after 60 s of a run.',
  'voranyx.help.sheds': 'sheds: how many of its five sheds a serpent reached.',
  'voranyx.help.stage': 'the word in the chip is the stage its last shed gave it.',
  'voranyx.help.legacy': 'legacy: free points every new hatch starts with, from the sheds of the fallen.',
} as const

export type PendingKey = keyof typeof PENDING
export const pending = (k: PendingKey): string => PENDING[k]
