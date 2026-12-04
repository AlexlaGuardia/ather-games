// BETA M424: the spine timeline's rows (owner dev tool, open/shared/spine-timeline.tsx + _components/SpineSandboxBar.tsx).
// One row per act of the tutorial spine (open/shared/spine.ts ACTS, plan docs/plans/tutorial-spine-2026-12-03.md). Plain
// owner-only labels (listed for @lark in the M424 report); the place names are the spine's own (spine.ts header).
export interface SpineActRow { act: number; title: string; beats: string }
export const SPINE_ACT_ROWS: readonly SpineActRow[] = [
  { act: 1, title: 'Station course', beats: "Veyra's desk, the timed course, a run under par" },
  { act: 2, title: "Kael's shipyard", beats: "the mailbox, Kael's note, the broken ship" },
  { act: 3, title: 'Drive back', beats: 'the Courser keys, the drive to the Station' },
  { act: 4, title: 'Rune Hold gate', beats: "the gate, the Glade, Greg's split" },
  { act: 5, title: 'Brightstead tower', beats: "Greg's ask, the tower, the champion" },
  { act: 6, title: 'Garden fold', beats: "Greg's gifts, the fold, the garden pieces" },
  { act: 7, title: 'Lingston', beats: 'the ATC garden, the Exchange' },
]
export const spineActRow = (act: number): SpineActRow | null => SPINE_ACT_ROWS.find(r => r.act === act) ?? null
